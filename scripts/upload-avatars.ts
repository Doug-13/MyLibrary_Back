// scripts/upload-avatars.ts
//
// Envia os avatares de assets/avatars/*.png para o R2 em avatars/<id>.png.
// Rode de novo sempre que adicionar ou mudar um avatar.
//
//   npx ts-node scripts/upload-avatars.ts
import * as dotenv from 'dotenv';
dotenv.config();

import * as fs from 'fs';
import * as path from 'path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { AVATAR_IDS } from '../src/storage/storage.service';

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Falta a variável ${name} no .env`);
    process.exit(1);
  }
  return v;
}

async function main() {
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

  const dir = path.resolve(__dirname, '..', 'assets', 'avatars');
  for (const id of AVATAR_IDS) {
    const file = path.join(dir, `${id}.png`);
    if (!fs.existsSync(file)) {
      console.warn(`[faltando] ${file}`);
      continue;
    }
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: `avatars/${id}.png`,
        Body: fs.readFileSync(file),
        ContentType: 'image/png',
        CacheControl: 'public, max-age=86400',
      }),
    );
    console.log(`OK ${publicBase}/avatars/${id}.png`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
