// src/recommendations/google-books.service.ts
import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosError } from 'axios';

type SearchArgs = {
  q: string;
  lang?: string;
  maxResults?: number;
};

type CacheEntry = { exp: number; data: any[] };

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function jitter(ms: number) {
  return Math.floor(ms * (0.7 + Math.random() * 0.6));
}

@Injectable()
export class GoogleBooksService {
  private readonly logger = new Logger(GoogleBooksService.name);

  // ✅ throttle
  private inflight = 0;
  private queue: Array<() => void> = [];
  private readonly MAX_CONCURRENCY = Number(process.env.GOOGLE_MAX_CONCURRENCY || 2);

  // ✅ cache em memória
  private cache = new Map<string, CacheEntry>();
  private readonly CACHE_MS = Number(process.env.GOOGLE_CACHE_MS || 10 * 60 * 1000); // 10min

  // ✅ circuit breaker (quando toma 429)
  private blockedUntil = 0;
  private lastBlockedReason = '';

  private isBlocked() {
    return Date.now() < this.blockedUntil;
  }

  private blockFrom429(e: AxiosError) {
    const hdr = (e.response?.headers as any) || {};
    const retryAfter = Number(hdr['retry-after']); // segundos (às vezes vem)
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 60_000;

    this.blockedUntil = Date.now() + waitMs;
    this.lastBlockedReason = `429 rate limit (cooldown ${Math.round(waitMs / 1000)}s)`;

    this.logger.warn(`GoogleBooks BLOCKED: ${this.lastBlockedReason}`);
  }

  private async acquire() {
    if (this.inflight < this.MAX_CONCURRENCY) {
      this.inflight++;
      return;
    }
    await new Promise<void>((resolve) => this.queue.push(resolve));
    this.inflight++;
  }

  private release() {
    this.inflight = Math.max(0, this.inflight - 1);
    const next = this.queue.shift();
    if (next) next();
  }

  private cacheKey(args: SearchArgs) {
    const lang = args.lang || 'pt';
    const max = args.maxResults || 30;
    return `${lang}|${max}|${args.q}`;
  }

  async search({ q, lang = 'pt', maxResults = 30 }: SearchArgs): Promise<any[]> {
    // ✅ se está bloqueado, falha rápido (não fica “tentando pra sempre”)
    if (this.isBlocked()) {
      const left = Math.max(0, this.blockedUntil - Date.now());
      const err: any = new Error(`Google Books limitado. Tente novamente em ${Math.ceil(left / 1000)}s.`);
      err.status = 429;
      err.code = 'GOOGLE_RATE_LIMITED';
      throw err;
    }

    const key = this.cacheKey({ q, lang, maxResults });
    const now = Date.now();

    const hit = this.cache.get(key);
    if (hit && hit.exp > now) return hit.data;

    await this.acquire();
    try {
      const apiKey = (process.env.GOOGLE_BOOKS_API_KEY || '').trim();
      const url = 'https://www.googleapis.com/books/v1/volumes';

      // ⚠️ importante: em 429 NÃO faz retry (só bloqueia e falha)
      const maxAttempts = Number(process.env.GOOGLE_RETRY_ATTEMPTS || 3);
      const timeoutMs = Number(process.env.GOOGLE_TIMEOUT_MS || 12000);

      let lastErr: any = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const res = await axios.get(url, {
            params: {
              q,
              langRestrict: lang,
              maxResults,
              printType: 'books',
              key: apiKey || undefined,
            },
            timeout: timeoutMs,
          });

          const items = Array.isArray(res.data?.items) ? res.data.items : [];
          this.cache.set(key, { exp: now + this.CACHE_MS, data: items });
          return items;
        } catch (err) {
          const e = err as AxiosError;
          lastErr = e;

          const status = e.response?.status;

          // ✅ 429: bloqueia e sai (SEM retry)
          if (status === 429) {
            this.blockFrom429(e);
            throw e;
          }

          // ✅ 5xx: retry com backoff
          const shouldRetry = status && status >= 500;

          if (!shouldRetry || attempt === maxAttempts) {
            throw e;
          }

          const base = 400 * Math.pow(2, attempt - 1);
          const wait = jitter(base);

          this.logger.warn(
            `GoogleBooks retry attempt=${attempt} status=${status} wait=${wait}ms q=${q.slice(0, 80)}`,
          );

          await sleep(wait);
        }
      }

      throw lastErr;
    } finally {
      this.release();
    }
  }
}