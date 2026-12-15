// scripts/assign-avatars.ts
//
// Dá um avatar a cada usuário sem foto de perfil (campo vazio) ou com a foto
// antiga do Firebase (que não abre mais). O avatar é escolhido pelo _id, então
// rodar de novo não muda o de ninguém. Rode depois do upload-avatars.ts.
//
//   npx ts-node scripts/assign-avatars.ts --dry-run
//   npx ts-node scripts/assign-avatars.ts
import * as dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { AVATAR_IDS } from '../src/storage/storage.service';

const DRY_RUN = process.argv.includes('--dry-run');

function pick(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_IDS[h % AVATAR_IDS.length];
}

async function main() {
  const mongoUri = process.env.MONGO_URI;
  const publicBase = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
  if (!mongoUri || !publicBase) {
    console.error('Falta MONGO_URI ou R2_PUBLIC_URL no .env');
    process.exit(1);
  }
  await mongoose.connect(mongoUri);
  const users = mongoose.connection.db!.collection('users');
  console.log(DRY_RUN ? '== SIMULAÇÃO (nada será alterado) ==' : '== ATRIBUINDO AVATARES ==');

  const filter = {
    $or: [
      { foto_perfil: { $exists: false } },
      { foto_perfil: null },
      { foto_perfil: '' },
      { foto_perfil: { $regex: '^https://firebasestorage\\.googleapis\\.com/' } },
    ],
  };
  let n = 0;
  for await (const u of users.find(filter, { projection: { foto_perfil: 1, nome_completo: 1 } })) {
    const url = `${publicBase}/avatars/${pick(String(u._id))}.png`;
    n++;
    console.log(`${u._id} ${u.nome_completo || ''}: ${url}`);
    if (!DRY_RUN) {
      await users.updateOne({ _id: u._id, foto_perfil: u.foto_perfil }, { $set: { foto_perfil: url } });
    }
  }
  console.log(`Usuários com avatar novo: ${n}`);
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
