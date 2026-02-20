// src/push/fcm.service.ts
import { Injectable, Logger } from '@nestjs/common';
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

type SendResult = {
  ok: true;
  invalid: string[];
  successCount: number;
  failureCount: number;
  errors: Array<{ tokenLast: string; tokenLen: number; code: string; msg: string }>;
};

type SendFail =
  | { ok: false; reason: 'firebase_not_initialized' }
  | { ok: false; reason: 'no_tokens' };

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);

  constructor() {
    if (admin.apps.length) {
      this.logger.log('[FCM] firebase-admin já inicializado (apps.length>0)');
      return;
    }

    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const filePathEnv = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

    this.logger.log(
      `[FCM] env JSON presente? ${!!raw} (len=${raw?.length ?? 0}) | env PATH presente? ${!!filePathEnv} (${filePathEnv ?? ''})`,
    );

    try {
      let serviceAccount: any = null;

      // 1) via arquivo (Render Secret File / local .env)
      if (filePathEnv) {
        const resolved = path.isAbsolute(filePathEnv)
          ? filePathEnv
          : path.resolve(process.cwd(), filePathEnv);

        if (fs.existsSync(resolved)) {
          const fileRaw = fs.readFileSync(resolved, 'utf8');
          serviceAccount = JSON.parse(fileRaw);
          this.logger.log(`[FCM] service account carregado via PATH: ${resolved}`);
        } else {
          this.logger.warn(`[FCM] FIREBASE_SERVICE_ACCOUNT_PATH não encontrado: ${resolved}`);
        }
      }

      // 2) fallback: JSON em env
      if (!serviceAccount && raw) {
        serviceAccount = JSON.parse(raw);
        this.logger.log('[FCM] service account carregado via FIREBASE_SERVICE_ACCOUNT_JSON');
      }

      // 3) sem credencial
      if (!serviceAccount) {
        this.logger.warn('[FCM] Sem credencial (PATH/JSON). Push desativado.');
        return;
      }

      this.logger.log(
        `[FCM] project_id=${serviceAccount?.project_id} client_email=${serviceAccount?.client_email}`,
      );

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });

      this.logger.log('[FCM] firebase-admin inicializado ✅');
    } catch (e: any) {
      this.logger.error(`[FCM] ERRO ao inicializar firebase-admin: ${e?.message || e}`, e?.stack);
    }
  }

  private chunk<T>(arr: T[], size: number) {
    const out: T[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  }

  async sendToTokens(params: {
    tokens: string[];
    title: string; // usado p/ log + você também replica em data (Notifee)
    body: string;  // usado p/ log + você também replica em data (Notifee)
    data?: Record<string, string>;
  }): Promise<SendResult | SendFail> {
    if (!admin.apps.length) {
      this.logger.warn('[FCM] firebase-admin NÃO inicializado');
      return { ok: false, reason: 'firebase_not_initialized' };
    }

    // normaliza + deduplica
    const tokens = Array.from(
      new Set((params.tokens || []).map((t) => String(t || '').trim()).filter(Boolean)),
    );

    if (!tokens.length) {
      this.logger.warn('[FCM] nenhum token recebido');
      return { ok: false, reason: 'no_tokens' };
    }

    // garante string em data
    const data = Object.fromEntries(
      Object.entries(params.data ?? {}).map(([k, v]) => [k, String(v ?? '')]),
    );

    // ✅ IMPORTANTE: DATA-ONLY (sem "notification")
    // Se você remover "notification", o Android NÃO vai exibir sozinho.
    // Quem exibe é o seu Notifee (via onMessage / background handler).
    this.logger.log(
      `[FCM] (DATA-ONLY) enviando para tokens=${tokens.length} title="${params.title}"`,
    );

    const batches = this.chunk(tokens, 500);

    let successCount = 0;
    let failureCount = 0;
    const invalid: string[] = [];
    const errors: Array<{ tokenLast: string; tokenLen: number; code: string; msg: string }> = [];

    for (const batch of batches) {
      const res = await admin.messaging().sendEachForMulticast({
        tokens: batch,
        data,
        android: { priority: 'high' },
      });

      successCount += res.successCount;
      failureCount += res.failureCount;

      res.responses.forEach((r, idx) => {
        if (r.success) return;

        const code = r.error?.code || 'unknown';
        const msg = r.error?.message || '';

        const mustInvalidate =
          code.includes('registration-token-not-registered') ||
          code.includes('invalid-registration-token') ||
          code.includes('invalid-argument') ||        // seu caso comum
          code.includes('mismatched-credential') ||   // token de outro projeto
          msg.toLowerCase().includes('not a valid fcm registration token');

        if (mustInvalidate) invalid.push(batch[idx]);

        errors.push({
          tokenLast: batch[idx]?.slice(-16),
          tokenLen: batch[idx]?.length ?? 0,
          code,
          msg,
        });
      });
    }

    // deduplica invalid
    const invalidUnique = Array.from(new Set(invalid));

    this.logger.log(`[FCM] success=${successCount} failure=${failureCount}`);
    if (errors.length) this.logger.warn(`[FCM] erros=${JSON.stringify(errors.slice(0, 30))}`);
    if (invalidUnique.length) this.logger.warn(`[FCM] tokens inválidos detectados=${invalidUnique.length}`);

    return {
      ok: true,
      invalid: invalidUnique,
      successCount,
      failureCount,
      errors,
    };
  }
}