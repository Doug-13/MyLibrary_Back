// src/storage/storage.service.ts
//
// Arquivos (capas, fotos de perfil, capas de comunidade e PDFs) ficam no
// Cloudflare R2. O app pede aqui uma URL assinada, envia o arquivo direto para
// o R2 (sem passar pelo servidor) e grava no Mongo a URL pública devolvida.
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomBytes } from 'crypto';

export type UploadKind = 'book-cover' | 'profile' | 'community-cover' | 'book-pdf';

export const UPLOAD_KINDS: UploadKind[] = ['book-cover', 'profile', 'community-cover', 'book-pdf'];

const KIND_PREFIX: Record<UploadKind, string> = {
  'book-cover': 'images/books',
  profile: 'images/users',
  'community-cover': 'images/communities',
  'book-pdf': 'pdfs',
};

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const PDF_TYPES: Record<string, string> = { 'application/pdf': 'pdf' };

const UPLOAD_URL_TTL_SECONDS = 10 * 60;

/**
 * Avatares prontos (assets/avatars/<id>.png, enviados ao R2 em avatars/<id>.png
 * pelo scripts/upload-avatars.ts). Para adicionar um, coloque o PNG na pasta,
 * inclua o id aqui e rode o script de novo.
 */
export const AVATAR_IDS = [
  'leitora-1',
  'leitor-1',
  'leitora-2',
  'leitor-2',
  'leitora-3',
  'leitor-3',
  'leitora-4',
  'leitor-4',
  'leitora-5',
  'leitor-5',
  'leitora-6',
  'leitor-6',
  'leitora-7',
  'leitor-7',
  'leitora-8',
  'leitor-8',
  'gato',
  'raposa',
  'coruja',
  'urso',
  'coelho',
  'panda',
  'pinguim',
  'sapo',
  'cachorro',
  'coala',
  'leao',
  'ratinho',
] as const;

export interface UploadTarget {
  uploadUrl: string;
  publicUrl: string;
  key: string;
  contentType: string;
  expiresIn: number;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private client: S3Client | null = null;

  private get bucket() {
    return process.env.R2_BUCKET || '';
  }

  /** URL pública do bucket (domínio próprio ou r2.dev), sem barra no final. */
  get publicBase() {
    return (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
  }

  get configured() {
    return Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        this.bucket &&
        this.publicBase,
    );
  }

  private s3(): S3Client {
    if (!this.configured) {
      throw new ServiceUnavailableException('Armazenamento de arquivos não configurado (R2_*)');
    }
    if (!this.client) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID!,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
        },
        // Sem isso o SDK põe um checksum do corpo vazio na URL assinada e o upload do app falha.
        requestChecksumCalculation: 'WHEN_REQUIRED',
      });
    }
    return this.client;
  }

  /** Monta a chave do objeto. O dono (Firebase UID) é sempre o 3º segmento: prefixo/uid/arquivo. */
  buildKey(kind: UploadKind, uid: string, contentType: string): string {
    const prefix = KIND_PREFIX[kind];
    if (!prefix) throw new BadRequestException('Tipo de upload inválido');
    const allowed = kind === 'book-pdf' ? PDF_TYPES : IMAGE_TYPES;
    const ext = allowed[contentType];
    if (!ext) throw new BadRequestException(`Tipo de arquivo não permitido: ${contentType}`);
    if (!uid || !/^[A-Za-z0-9_-]+$/.test(uid)) throw new BadRequestException('Usuário inválido');
    const name = `${Date.now()}-${randomBytes(6).toString('hex')}.${ext}`;
    return `${prefix}/${uid}/${name}`;
  }

  publicUrlFor(key: string) {
    return `${this.publicBase}/${key}`;
  }

  avatarUrl(id: string) {
    return this.publicUrlFor(`avatars/${id}.png`);
  }

  listAvatars() {
    if (!this.publicBase) return [];
    return AVATAR_IDS.map((id) => ({ id, url: this.avatarUrl(id) }));
  }

  async createUploadUrl(kind: UploadKind, uid: string, contentType: string): Promise<UploadTarget> {
    const key = this.buildKey(kind, uid, contentType);
    const uploadUrl = await getSignedUrl(
      this.s3(),
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
      // content-type assinado: o app precisa enviar exatamente o tipo pedido.
      { expiresIn: UPLOAD_URL_TTL_SECONDS, signableHeaders: new Set(['content-type']) },
    );
    return {
      uploadUrl,
      publicUrl: this.publicUrlFor(key),
      key,
      contentType,
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    };
  }

  /** Extrai a chave de uma URL pública do R2 (ou aceita a própria chave). Null se não for do R2. */
  keyFromUrlOrKey(value: string): string | null {
    const v = String(value || '').trim();
    if (!v) return null;
    let key: string;
    if (/^https?:\/\//i.test(v)) {
      if (!this.publicBase || !v.startsWith(`${this.publicBase}/`)) return null;
      key = v.slice(this.publicBase.length + 1).split(/[?#]/)[0];
      try {
        key = decodeURIComponent(key);
      } catch {
        return null;
      }
    } else {
      key = v;
    }
    if (key.includes('..') || key.startsWith('/')) return null;
    const isKnownPrefix = Object.values(KIND_PREFIX).some((p) => key.startsWith(`${p}/`));
    return isKnownPrefix ? key : null;
  }

  /** O usuário só pode apagar arquivos que estão na própria pasta. */
  assertOwner(key: string, uid: string) {
    const owner = key.split('/')[key.startsWith('pdfs/') ? 1 : 2];
    if (!owner || owner !== uid) {
      throw new ForbiddenException('Você não pode apagar arquivos de outro usuário');
    }
  }

  /**
   * Apaga um arquivo do R2. URLs antigas do Firebase (ou de qualquer outro lugar)
   * são ignoradas e devolvem deleted=false.
   */
  async deleteForUser(urlOrKey: string, uid: string): Promise<{ deleted: boolean }> {
    const key = this.keyFromUrlOrKey(urlOrKey);
    if (!key) return { deleted: false };
    this.assertOwner(key, uid);
    await this.s3().send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    this.logger.log(`Arquivo apagado: ${key}`);
    return { deleted: true };
  }

  /** Apaga todos os arquivos enviados pelo usuário (exclusão de conta). */
  async deleteAllForUser(uid: string): Promise<number> {
    if (!this.configured || !uid || !/^[A-Za-z0-9_-]+$/.test(uid)) return 0;
    let count = 0;
    for (const prefix of Object.values(KIND_PREFIX)) {
      let token: string | undefined;
      do {
        const page = await this.s3().send(
          new ListObjectsV2Command({ Bucket: this.bucket, Prefix: `${prefix}/${uid}/`, ContinuationToken: token }),
        );
        for (const { Key } of page.Contents ?? []) {
          await this.s3().send(new DeleteObjectCommand({ Bucket: this.bucket, Key }));
          count++;
        }
        token = page.NextContinuationToken;
      } while (token);
    }
    return count;
  }
}
