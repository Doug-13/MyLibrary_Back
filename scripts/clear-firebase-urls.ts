// scripts/clear-firebase-urls.ts
//
// O Firebase Storage foi bloqueado (HTTP 402) e os arquivos antigos não podem
// mais ser baixados. Este script tira do Mongo as URLs que apontam para lá:
//
//   - books.image_url: troca pela capa do Google Books (por ISBN ou título + autor);
//     se não achar, deixa vazio (o app mostra a capa padrão).
//   - books.pdf_url: limpa o PDF e marca o livro como físico (o dono pode reenviar o PDF).
//   - users.foto_perfil, communities.coverImage, communities.avatar: deixa vazio.
//
//   npx ts-node scripts/clear-firebase-urls.ts --dry-run   (só mostra o que faria)
//   npx ts-node scripts/clear-firebase-urls.ts             (altera o banco)
//
// Usa MONGO_URI e GOOGLE_BOOKS_API_KEY (opcional) do .env.
import * as dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';

const DRY_RUN = process.argv.includes('--dry-run');
const FIREBASE_REGEX = '^https://firebasestorage\\.googleapis\\.com/';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function googleCover(book: any): Promise<string> {
  const key = (process.env.GOOGLE_BOOKS_API_KEY || '').trim();
  const isbn = String(book.isbn || '').replace(/[^0-9Xx]/g, '');
  const queries: string[] = [];
  if (isbn.length === 10 || isbn.length === 13) queries.push(`isbn:${isbn}`);
  if (book.title) {
    const author = book.author && book.author !== 'N/A' ? `+inauthor:${book.author}` : '';
    queries.push(`intitle:${book.title}${author}`);
  }

  for (const q of queries) {
    const url =
      `https://www.googleapis.com/books/v1/volumes?maxResults=5&printType=books&q=${encodeURIComponent(q)}` +
      (key ? `&key=${encodeURIComponent(key)}` : '');
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.warn(`  Google Books HTTP ${res.status} (${q})`);
        continue;
      }
      const data: any = await res.json();
      for (const item of data?.items || []) {
        const links = item?.volumeInfo?.imageLinks;
        const thumb = links?.thumbnail || links?.smallThumbnail;
        if (thumb) return String(thumb).replace(/^http:\/\//i, 'https://');
      }
    } catch (e: any) {
      console.warn(`  Google Books falhou (${q}): ${e?.message || e}`);
    } finally {
      await sleep(300);
    }
  }
  return '';
}

async function main() {
  if (!process.env.MONGO_URI) {
    console.error('Falta MONGO_URI no .env');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db!;
  console.log(DRY_RUN ? '== SIMULAÇÃO (nada será alterado) ==' : '== LIMPANDO ==');

  const stats = { covers: 0, coversFound: 0, pdfs: 0, cleared: 0 };
  const books = db.collection('books');

  // 1) Capas de livros -> Google Books
  for await (const b of books.find({ image_url: { $regex: FIREBASE_REGEX } })) {
    stats.covers++;
    const cover = await googleCover(b);
    if (cover) stats.coversFound++;
    console.log(`books.image_url ${b._id} "${b.title}": ${cover || '(sem capa)'}`);
    if (!DRY_RUN) {
      await books.updateOne({ _id: b._id, image_url: b.image_url }, { $set: { image_url: cover } });
    }
  }

  // 2) PDFs -> livro físico, sem arquivo
  for await (const b of books.find({ pdf_url: { $regex: FIREBASE_REGEX } })) {
    stats.pdfs++;
    console.log(`books.pdf_url ${b._id} "${b.title}": PDF removido, livro passa a físico`);
    if (!DRY_RUN) {
      await books.updateOne(
        { _id: b._id, pdf_url: b.pdf_url },
        { $set: { pdf_url: '', pdf_storage_path: '', book_format: 'physical' } },
      );
    }
  }

  // 3) Fotos de perfil e imagens de comunidade -> vazio
  const simple: { collection: string; field: string }[] = [
    { collection: 'users', field: 'foto_perfil' },
    { collection: 'communities', field: 'coverImage' },
    { collection: 'communities', field: 'avatar' },
  ];
  for (const t of simple) {
    const filter = { [t.field]: { $regex: FIREBASE_REGEX } };
    const n = await db.collection(t.collection).countDocuments(filter);
    console.log(`${t.collection}.${t.field}: ${n} para limpar`);
    stats.cleared += n;
    if (!DRY_RUN && n) await db.collection(t.collection).updateMany(filter, { $set: { [t.field]: '' } });
  }

  console.log(
    `Capas: ${stats.covers} (${stats.coversFound} achadas no Google Books) | PDFs: ${stats.pdfs} | fotos/imagens limpas: ${stats.cleared}`,
  );
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
