// src/recommendations/openlibrary.service.ts
import { Injectable } from '@nestjs/common';

type OpenLibrarySearchParams = {
  q?: string;
  title?: string;
  author?: string;
  subject?: string;
  isbn?: string;
  lang?: string; // ex: 'pt'
  limit?: number;
  offset?: number;
};

@Injectable()
export class OpenLibraryService {
  private readonly base = 'https://openlibrary.org';

  private buildUrl(params: OpenLibrarySearchParams) {
    const sp = new URLSearchParams();

    if (params.q) sp.set('q', params.q);
    if (params.title) sp.set('title', params.title);
    if (params.author) sp.set('author', params.author);
    if (params.subject) sp.set('subject', params.subject);
    if (params.isbn) sp.set('isbn', params.isbn);

    // OpenLibrary usa "language" em alguns casos; na Search API nem sempre filtra bem.
    // Mesmo assim, deixamos como "language" quando existir:
    if (params.lang) sp.set('language', params.lang);

    sp.set('limit', String(params.limit ?? 40));
    sp.set('offset', String(params.offset ?? 0));

    // fields enxuto (mais rápido)
    sp.set(
      'fields',
      [
        'key',
        'title',
        'author_name',
        'isbn',
        'cover_i',
        'first_publish_year',
        'language',
        'subject',
        'publisher',
      ].join(','),
    );

    return `${this.base}/search.json?${sp.toString()}`;
  }

  async search(params: OpenLibrarySearchParams): Promise<any[]> {
    const url = this.buildUrl(params);

    const res = await fetch(url);
    if (!res.ok) throw new Error(`OpenLibrary error: ${res.status}`);

    const data = await res.json();
    const docs = Array.isArray(data?.docs) ? data.docs : [];
    return docs;
  }

  // opcional: buscar o work json (para descrição/capas melhores)
  async getWork(workKeyOrPath: string) {
    if (!workKeyOrPath) return null;

    const path = workKeyOrPath.startsWith('/works/')
      ? workKeyOrPath
      : workKeyOrPath.startsWith('/')
        ? workKeyOrPath
        : `/works/${workKeyOrPath}`;

    const url = `${this.base}${path}.json`;

    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  }
}
