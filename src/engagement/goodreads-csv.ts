// src/engagement/goodreads-csv.ts
//
// Lê o CSV exportado pelo Goodreads (My Books > Import and export > Export Library).

export type GoodreadsRow = {
  title: string;
  author: string;
  isbn: string;
  rating: number;
  pages: number;
  shelf: 'read' | 'currently-reading' | 'to-read' | string;
  dateRead: string;
  year: string;
  publisher: string;
  review: string;
};

/** Parser de CSV com aspas, vírgulas e quebras de linha dentro de campos. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = String(text || '').replace(/^﻿/, '');

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

// Goodreads escreve ISBN como ="9788535914849"
const cleanIsbn = (v: string) => String(v || '').replace(/[="\s-]/g, '');

export function parseGoodreads(text: string): GoodreadsRow[] {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);

  const iTitle = col('title');
  const iAuthor = col('author');
  if (iTitle < 0 || iAuthor < 0) {
    throw new Error('Arquivo não parece um export do Goodreads (faltam as colunas Title/Author).');
  }
  const iIsbn = col('isbn');
  const iIsbn13 = col('isbn13');
  const iRating = col('my rating');
  const iPages = col('number of pages');
  const iShelf = col('exclusive shelf');
  const iDateRead = col('date read');
  const iYear = col('original publication year') >= 0 ? col('original publication year') : col('year published');
  const iPublisher = col('publisher');
  const iReview = col('my review');

  const get = (r: string[], i: number) => (i >= 0 ? String(r[i] ?? '').trim() : '');

  return rows
    .slice(1)
    .map((r) => ({
      title: get(r, iTitle),
      author: get(r, iAuthor),
      isbn: cleanIsbn(get(r, iIsbn13)) || cleanIsbn(get(r, iIsbn)),
      rating: Number(get(r, iRating)) || 0,
      pages: Number(get(r, iPages)) || 0,
      shelf: get(r, iShelf) || 'to-read',
      dateRead: get(r, iDateRead),
      year: get(r, iYear),
      publisher: get(r, iPublisher),
      review: get(r, iReview),
    }))
    .filter((r) => r.title && r.author);
}
