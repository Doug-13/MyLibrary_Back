import { Injectable, Logger } from '@nestjs/common';
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);

  constructor() {
    // já inicializado
    if (admin.apps.length) {
      this.logger.log('[FCM] firebase-admin já inicializado (apps.length>0)');
      return;
    }

    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const filePathEnv = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

    // ✅ logs sem vazar segredo
    this.logger.log(
      `[FCM] env JSON presente? ${!!raw} (len=${raw?.length ?? 0}) | env PATH presente? ${!!filePathEnv} (${filePathEnv ?? ''})`
    );

    try {
      let serviceAccount: any = null;

      // 1) Tenta carregar via arquivo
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

      // 2) Fallback: carrega via JSON env
      if (!serviceAccount && raw) {
        serviceAccount = JSON.parse(raw);
        this.logger.log('[FCM] service account carregado via FIREBASE_SERVICE_ACCOUNT_JSON');
      }

      // 3) Sem credencial
      if (!serviceAccount) {
        this.logger.warn('[FCM] Sem credencial (PATH/JSON). Push desativado.');
        return;
      }

      // ✅ valida mínima
      this.logger.log(
        `[FCM] project_id=${serviceAccount?.project_id} client_email=${serviceAccount?.client_email}`
      );

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });

      this.logger.log('[FCM] firebase-admin inicializado ✅');
    } catch (e: any) {
      this.logger.error(`[FCM] ERRO ao inicializar firebase-admin: ${e?.message || e}`, e?.stack);
    }
  }

  async sendToTokens(params: {
    tokens: string[];
    title: string;
    body: string;
    data?: Record<string, string>;
  }) {
    if (!admin.apps.length) {
      this.logger.warn('[FCM] firebase-admin NÃO inicializado');
      return { ok: false, reason: 'firebase_not_initialized' as const };
    }

    if (!params.tokens?.length) {
      this.logger.warn('[FCM] nenhum token recebido');
      return { ok: false, reason: 'no_tokens' as const };
    }

    // ✅ garante strings em data
    const data = Object.fromEntries(
      Object.entries(params.data ?? {}).map(([k, v]) => [k, String(v ?? '')])
    );

    this.logger.log(
      `[FCM] enviando para tokens=${params.tokens.length} title="${params.title}"`
    );

    const res = await admin.messaging().sendEachForMulticast({
      tokens: params.tokens,
      // ✅ exibe automaticamente no SO em background
      notification: { title: params.title, body: params.body },
      data,
      android: { priority: 'high' },
      apns: { headers: { 'apns-priority': '10' } },
    });

    const invalid: string[] = [];
    const errors = res.responses
      .map((r, idx) => {
        if (r.success) return null;
        const code = r.error?.code || 'unknown';
        const msg = r.error?.message || '';
        if (
          code.includes('registration-token-not-registered') ||
          code.includes('invalid-registration-token')
        ) {
          invalid.push(params.tokens[idx]);
        }
        return { tokenLast: params.tokens[idx]?.slice(-16), code, msg };
      })
      .filter(Boolean) as Array<{ tokenLast: string; code: string; msg: string }>;

    this.logger.log(`[FCM] success=${res.successCount} failure=${res.failureCount}`);
    if (errors.length) this.logger.warn(`[FCM] erros=${JSON.stringify(errors)}`);

    return {
      ok: true as const,
      invalid,
      successCount: res.successCount,
      failureCount: res.failureCount,
      errors,
    };
  }
}
