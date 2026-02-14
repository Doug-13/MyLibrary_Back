import { Injectable, Logger } from '@nestjs/common';
import * as admin from 'firebase-admin';

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);

  constructor() {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) {
      this.logger.warn('FIREBASE_SERVICE_ACCOUNT_JSON não definido. Push desativado.');
      return;
    }

    if (!admin.apps.length) {
      const serviceAccount = JSON.parse(raw);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    }
  }

  async sendToTokens(params: {
    tokens: string[];
    title: string;
    body: string;
    data?: Record<string, string>;
  }) {
    if (!admin.apps.length) return { ok: false, reason: 'firebase_not_initialized' };
    if (!params.tokens?.length) return { ok: false, reason: 'no_tokens' };

    const res = await admin.messaging().sendEachForMulticast({
      tokens: params.tokens,
      // ✅ "notification" faz o SO exibir automaticamente quando app está em background/fechado
      notification: { title: params.title, body: params.body },
      data: params.data ?? {},
      android: { priority: 'high' },
      apns: { headers: { 'apns-priority': '10' } },
    });

    // ✅ limpar tokens inválidos
    const invalid: string[] = [];
    res.responses.forEach((r, idx) => {
      if (!r.success) {
        const code = r.error?.code || '';
        if (
          code.includes('registration-token-not-registered') ||
          code.includes('invalid-registration-token')
        ) {
          invalid.push(params.tokens[idx]);
        }
      }
    });

    return { ok: true, invalid, successCount: res.successCount, failureCount: res.failureCount };
  }
}
