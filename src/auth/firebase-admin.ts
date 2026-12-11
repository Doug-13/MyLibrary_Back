// src/auth/firebase-admin.ts
// Inicializa o firebase-admin uma única vez (mesmas variáveis usadas pelo FcmService).
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';
import { Logger } from '@nestjs/common';

const logger = new Logger('FirebaseAdmin');

export function getFirebaseAdmin(): typeof admin | null {
  if (admin.apps.length) return admin;

  try {
    let serviceAccount: any = null;
    const filePathEnv = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

    if (filePathEnv) {
      const resolved = path.isAbsolute(filePathEnv)
        ? filePathEnv
        : path.resolve(process.cwd(), filePathEnv);
      if (fs.existsSync(resolved)) {
        serviceAccount = JSON.parse(fs.readFileSync(resolved, 'utf8'));
      }
    }
    if (!serviceAccount && raw) serviceAccount = JSON.parse(raw);

    if (!serviceAccount) {
      logger.error('Sem credencial do Firebase: não é possível validar tokens.');
      return null;
    }

    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    logger.log('firebase-admin inicializado (auth)');
    return admin;
  } catch (e: any) {
    logger.error(`Falha ao inicializar firebase-admin: ${e?.message || e}`);
    return null;
  }
}
