// src/recommendations/community-popular.service.ts
//
// "Populares no MyLibrary": os livros que mais leitores do app adicionaram nos
// últimos dias. Não depende do Google Books (rápido e sem limite de cota), então
// serve tanto como vitrine para usuário novo quanto como plano B quando o Google
// estiver fora.
//
// Privacidade: só devolve título/autor/capa agregados, e só de livros que estão
// na estante de pelo menos COMMUNITY_MIN_OWNERS leitores diferentes. Nada diz
// quem tem o livro.
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Book } from '../books/schema/books.schema';

export type CommunityPopularItem = {
  googleId: string;
  title: string;
  authors: string[];
  thumbnail: string;
  categories: string[];
  description?: string;
  publishedDate?: string;
  isbn?: string;
  page_count?: number;
  readers: number;
  readingNow: number;
  reason: string;
  score: number;
  source: 'community';
};

function norm(s: string) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const toHttps = (u?: string) => (u ? String(u).trim().replace('http://', 'https://') : '');

@Injectable()
export class CommunityPopularService {
  private readonly logger = new Logger(CommunityPopularService.name);
  private cache: { exp: number; items: CommunityPopularItem[] } | null = null;

  constructor(@InjectModel(Book.name) private readonly bookModel: Model<Book>) {}

  private get cacheMs() {
    return Number(process.env.COMMUNITY_POPULAR_CACHE_MS || 30 * 60 * 1000);
  }

  /** Lista global (cacheada). */
  private async loadGlobal(): Promise<CommunityPopularItem[]> {
    const now = Date.now();
    if (this.cache && this.cache.exp > now) return this.cache.items;

    const days = Number(process.env.COMMUNITY_POPULAR_DAYS || 120);
    const minOwners = Math.max(1, Number(process.env.COMMUNITY_MIN_OWNERS || 2));
    const since = new Date(now - days * 24 * 60 * 60 * 1000);

    const pipeline = (match: any) => [
      { $match: match },
      {
        $group: {
          _id: { t: { $toLower: '$title' }, a: { $toLower: '$author' } },
          title: { $first: '$title' },
          author: { $first: '$author' },
          owners: { $addToSet: '$owner_id' },
          readingNow: { $sum: { $cond: [{ $eq: ['$status', 'lendo'] }, 1, 0] } },
          images: { $addToSet: '$image_url' },
          isbn: { $first: '$isbn' },
          genre: { $first: '$genre' },
          description: { $first: '$description' },
          publishedDate: { $first: '$publishedDate' },
          page_count: { $max: '$page_count' },
          volumeId: { $first: '$source.volumeId' },
          lastAdded: { $max: '$createdAt' },
        },
      },
      { $addFields: { readers: { $size: '$owners' } } },
      { $match: { readers: { $gte: minOwners } } },
      { $sort: { readers: -1, readingNow: -1, lastAdded: -1 } },
      { $limit: 150 },
      { $project: { owners: 0 } },
    ];

    const baseMatch = {
      title: { $nin: [null, '', 'Título Desconhecido'] },
      author: { $nin: [null, ''] },
      book_format: { $ne: 'pdf' },
    };

    try {
      let rows: any[] = await this.bookModel
        .aggregate(pipeline({ ...baseMatch, createdAt: { $gte: since } }) as any[])
        .exec();

      // Base pequena: se o período recente não tiver nada, usa todo o histórico.
      if (rows.length < 10) {
        rows = await this.bookModel.aggregate(pipeline(baseMatch) as any[]).exec();
      }

      const items: CommunityPopularItem[] = rows.map((r) => {
        const thumb = (r.images || []).find((u: string) => u && String(u).trim()) || '';
        const readers = Number(r.readers || 0);
        const readingNow = Number(r.readingNow || 0);
        return {
          googleId: r.volumeId || `community:${norm(r.title)}|${norm(r.author)}`,
          title: r.title,
          authors: r.author && r.author !== 'Autor Desconhecido' ? [r.author] : [],
          thumbnail: toHttps(thumb),
          categories: r.genre && r.genre !== 'Outro' ? [r.genre] : [],
          description: r.description && r.description !== 'Sem descrição' ? r.description : undefined,
          publishedDate: r.publishedDate && r.publishedDate !== 'N/A' ? r.publishedDate : undefined,
          isbn: r.isbn && r.isbn !== 'N/A' ? r.isbn : undefined,
          page_count: r.page_count || undefined,
          readers,
          readingNow,
          reason:
            readingNow > 0
              ? `${readers} leitores do MyLibrary têm este livro, ${readingNow} lendo agora.`
              : `${readers} leitores do MyLibrary têm este livro na estante.`,
          score: Number(Math.min(1, Math.log10(readers + 1) / 2).toFixed(4)),
          source: 'community',
        };
      });

      // Prioriza itens com capa (vitrine bonita), mas mantém os outros no fim.
      items.sort((a, b) => Number(!!b.thumbnail) - Number(!!a.thumbnail));

      this.cache = { exp: now + this.cacheMs, items };
      this.logger.log(`community popular refreshed items=${items.length} minOwners=${minOwners}`);
      return items;
    } catch (e: any) {
      this.logger.warn(`community popular failed: ${e?.message}`);
      return this.cache?.items || [];
    }
  }

  /**
   * Populares para um usuário: tira o que ele já tem e, se houver gêneros
   * preferidos, sobe os livros desses gêneros.
   */
  async forUser(ownedBooks: Array<{ title?: string; author?: string }>, favoriteGenres: string[] = [], limit = 20) {
    const owned = new Set((ownedBooks || []).map((b) => `${norm(b.title || '')}|${norm(b.author || '')}`));
    const fav = new Set((favoriteGenres || []).map(norm));

    const all = await this.loadGlobal();
    const filtered = all.filter((it) => !owned.has(`${norm(it.title)}|${norm(it.authors[0] || '')}`));

    if (fav.size) {
      filtered.sort((a, b) => {
        const fa = a.categories.some((c) => fav.has(norm(c))) ? 1 : 0;
        const fb = b.categories.some((c) => fav.has(norm(c))) ? 1 : 0;
        return fb - fa;
      });
    }

    return filtered.slice(0, Math.max(1, Math.min(limit, 50)));
  }
}
