// scripts/migrate-firebase-to-r2.ts
//
// Copia para o Cloudflare R2 os arquivos que ainda estão no Firebase Storage e
// troca as URLs no Mongo. Pode rodar quantas vezes quiser: só mexe em campos
// que ainda apontam para firebasestorage.googleapis.com.
//
//   npx ts-node scripts/migrate-firebase-to-r2.ts --dry-run   (só mostra o que faria)
//   npx ts-node scripts/migrate-firebase-to-r2.ts             (copia e atualiza)
//
// Usa MONGO_URI e R2_* do .env. Os arquivos migrados ficam em legacy/<caminho no Firebase>.
import * as dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const DRY_RUN = process.argv.includes('--dry-run');

const TARGETS: { collection: string; field: string; pathField?: string }[] = [
  { collection: 'books', field: 'image_url' },
  { collection: 'books', field: 'pdf_url', pathField: 'pdf_storage_path' },
  { collection: 'users', field: 'foto_perfil' },
  { collection: 'communities', field: 'coverImage' },
  { collection: 'communities', field: 'avatar' },
];

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Falta a variável ${name} no .env`);
    process.exit(1);
  }
  return v;
}

/** https://firebasestorage.googleapis.com/v0/b/<bucket>/o/<caminho codificado>?alt=media&token=... */
function firebasePath(url: string): string | null {
  const m = url.match(/\/o\/([^?#]+)/);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

async function main() {
  const mongoUri = required('MONGO_URI');
  const bucket = required('R2_BUCKET');
  const publicBase = required('R2_PUBLIC_URL').replace(/\/+$/, '');
  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${required('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: required('R2_ACCESS_KEY_ID'),
      secretAccessKey: required('R2_SECRET_ACCESS_KEY'),
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
  });

  await mongoose.connect(mongoUri);
  const db = mongoose.connection.db!;
  console.log(DRY_RUN ? '== SIMULAÇÃO (nada será alterado) ==' : '== MIGRANDO ==');

  const copied = new Map<string, { url: string; key: string }>();
  const stats = { found: 0, copied: 0, updated: 0, failed: 0 };

  for (const t of TARGETS) {
    const col = db.collection(t.collection);
    const cursor = col.find(
      { [t.field]: { $regex: '^https://firebasestorage\\.googleapis\\.com/' } },
      { projection: { [t.field]: 1 } },
    );

    for await (const doc of cursor) {
      const oldUrl: string = doc[t.field];
      stats.found++;
      const path = firebasePath(oldUrl);
      if (!path) {
        console.warn(`[pulado] ${t.collection}.${t.field} ${doc._id}: URL não reconhecida`);
        stats.failed++;
        continue;
      }
      const key = `legacy/${path}`;

      if (DRY_RUN) {
        console.log(`${t.collection}.${t.field} ${doc._id}: ${path} -> ${publicBase}/${key}`);
        continue;
      }

      let target = copied.get(oldUrl);
      if (!target) {
        try {
          const res = await fetch(oldUrl);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const body = Buffer.from(await res.arrayBuffer());
          await s3.send(
            new PutObjectCommand({
              Bucket: bucket,
              Key: key,
              Body: body,
              ContentType: res.headers.get('content-type') || 'application/octet-stream',
              CacheControl: 'public, max-age=31536000, immutable',
            }),
          );
          target = { url: `${publicBase}/${key}`, key };
          copied.set(oldUrl, target);
          stats.copied++;
        } catch (e: any) {
          console.warn(`[falhou] ${t.collection}.${t.field} ${doc._id}: ${e?.message || e}`);
          stats.failed++;
          continue;
        }
      }

      const set: Record<string, string> = { [t.field]: target.url };
      if (t.pathField) set[t.pathField] = target.key;
      // Só troca se o campo não mudou enquanto o script rodava.
      const r = await col.updateOne({ _id: doc._id, [t.field]: oldUrl }, { $set: set });
      if (r.modifiedCount) stats.updated++;
    }
  }

  console.log(
    `Encontrados: ${stats.found} | arquivos copiados: ${stats.copied} | documentos atualizados: ${stats.updated} | falhas: ${stats.failed}`,
  );
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
