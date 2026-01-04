// src/recommendations/google-books.service.ts
import { Injectable } from '@nestjs/common';
import axios from 'axios';

@Injectable()
export class GoogleBooksService {
  private readonly baseUrl = 'https://www.googleapis.com/books/v1/volumes';
  private readonly key = process.env.GOOGLE_BOOKS_API_KEY;

  async search(opts: {
    q: string;
    lang?: string;
    maxResults?: number;
    startIndex?: number;
  }) {
    const {
      q,
      lang = 'pt',
      maxResults = 20,
      startIndex = 0,
    } = opts;

    const { data } = await axios.get(this.baseUrl, {
      params: {
        q,
        langRestrict: lang,
        printType: 'books',
        orderBy: 'relevance',
        maxResults,
        startIndex,
        key: this.key,
      },
      timeout: 15000,
    });

    return Array.isArray(data?.items) ? data.items : [];
  }
}
