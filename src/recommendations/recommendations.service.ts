// src/recommendations/recommendations.service.ts
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { GoogleBooksService } from './google-books.service';
import { STARTER_GENRES_PT, subjectsForGenre } from './genre-subjects';

type OwnedBook = {
  title?: string;
  author?: string;
  isbn?: string;
  genre?: string;
  categories?: string[];
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

type RecoOptions = {
  limit?: number; // quantos itens retornar (default 30)
};

// -------------------- Price types --------------------
type Money = {
  amount: number;
  currencyCode: string;
  display: string;
};

type PriceInfo = {
  country?: string;
  saleability?: string; // FOR_SALE | NOT_FOR_SALE | FREE | etc
  isEbook?: boolean;
  buyLink?: string;
  listPrice?: Money | null;
  retailPrice?: Money | null;
};

// -------------------- Utils --------------------
function clamp(n: number, min: number, max: number) {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(n, max));
}

function norm(s: string) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toHttps(u?: string) {
  return u ? String(u).trim().replace('http://', 'https://') : '';
}

function pickTop(map: Map<string, number>, n: number) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k);
}

function cacheValid(updatedAtISO?: string, hours = 24) {
  if (!updatedAtISO) return false;
  const dt = new Date(updatedAtISO).getTime();
  const diffH = (Date.now() - dt) / (1000 * 60 * 60);
  return diffH < hours;
}

function libraryFingerprint(books: OwnedBook[], favoriteGenres: string[] = []) {
  const len = books?.length || 0;
  let max = 0;
  for (const b of books || []) {
    const t = new Date((b.updatedAt as any) || (b.createdAt as any) || 0).getTime();
    if (t > max) max = t;
  }
  // ✅ gêneros favoritos entram na impressão digital: trocou os gêneros
  // (ex.: onboarding), o cache de indicações é refeito na hora.
  const g = [...(favoriteGenres || [])].map((x) => norm(String(x))).sort().join(',');
  return g ? `${len}-${max}-g:${g}` : `${len}-${max}`;
}

// Valores padrão do cadastro: não dizem nada sobre o gosto da pessoa.
const EMPTY_GENRES = ['', 'outro', 'outros', 'geral', 'n/a', 'sem genero'];
const EMPTY_AUTHORS = ['', 'n/a', 'desconhecido', 'autor desconhecido', 'varios autores'];
const isRealGenre = (g?: string) => !EMPTY_GENRES.includes(norm(String(g || '')));
const isRealAuthor = (a?: string) => !EMPTY_AUTHORS.includes(norm(String(a || '')));

// Coletâneas com dezenas de autores quase sempre casam por um nome igual, não pelo autor.
const MAX_COAUTHORS = 4;
function matchedAuthor(topAuthors: string[] | undefined, authors: string[] | undefined): string | undefined {
  if (!authors?.length || authors.length > MAX_COAUTHORS) return undefined;
  return (topAuthors || []).find((a) => authors.some((x) => norm(x) === norm(a)));
}

// Mude quando a regra de escolha mudar, para refazer as listas já guardadas.
const RANKING_VERSION = 'v2';

function safeFirst<T>(arr?: T[]): T | undefined {
  return Array.isArray(arr) && arr.length ? arr[0] : undefined;
}

// -------------------- Idioma --------------------
function resolveUserLang(user: any, fallback = 'pt') {
  const raw =
    user?.idioma ||
    user?.language ||
    user?.profile?.language ||
    user?.settings?.language ||
    user?.ai_profile?.language ||
    fallback;

  const s = String(raw || '').trim().toLowerCase();
  const base = s.split(/[-_]/)[0] || fallback;

  if (base === 'pt') return 'pt';
  if (base === 'en') return 'en';
  if (base === 'es') return 'es';
  if (base === 'fr') return 'fr';
  if (base === 'de') return 'de';
  if (base === 'it') return 'it';

  return base || fallback;
}

function langMatches(volumeLang: string | undefined, targetLang: string) {
  if (!volumeLang) return true;
  const v = String(volumeLang).toLowerCase().split(/[-_]/)[0];
  const t = String(targetLang).toLowerCase().split(/[-_]/)[0];
  return v === t;
}

// -------------------- Price helpers (Google Books saleInfo) --------------------
function moneyFromAny(x: any): { amount: number; currencyCode: string } | null {
  if (!x) return null;

  const cc = String(x.currencyCode || x.currency || '').trim() || 'USD';

  if (typeof x.amount === 'number' && Number.isFinite(x.amount)) {
    return { amount: x.amount, currencyCode: cc };
  }

  // offers às vezes vêm em micros
  if (typeof x.amountInMicros === 'number' && Number.isFinite(x.amountInMicros)) {
    return { amount: x.amountInMicros / 1_000_000, currencyCode: cc };
  }

  return null;
}

function formatMoney(amount: number, currencyCode: string, lang: string) {
  try {
    const locale =
      lang === 'pt'
        ? 'pt-BR'
        : lang === 'en'
          ? 'en-US'
          : lang === 'es'
            ? 'es-ES'
            : lang === 'fr'
              ? 'fr-FR'
              : lang === 'de'
                ? 'de-DE'
                : lang === 'it'
                  ? 'it-IT'
                  : 'en-US';

    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
    }).format(amount);
  } catch {
    return `${currencyCode} ${Number(amount).toFixed(2)}`;
  }
}

function extractPriceInfo(item: any, lang: string): PriceInfo {
  const sale = item?.saleInfo || {};
  const offers = Array.isArray(sale?.offers) ? sale.offers : [];

  // 1) saleInfo.listPrice / retailPrice
  let list = moneyFromAny(sale?.listPrice);
  let retail = moneyFromAny(sale?.retailPrice);

  // 2) fallback: offers[0].listPrice / retailPrice
  if (!list && offers[0]?.listPrice) list = moneyFromAny(offers[0].listPrice);
  if (!retail && offers[0]?.retailPrice) retail = moneyFromAny(offers[0].retailPrice);

  const toMoney = (m: { amount: number; currencyCode: string } | null): Money | null => {
    if (!m) return null;
    return {
      amount: m.amount,
      currencyCode: m.currencyCode,
      display: formatMoney(m.amount, m.currencyCode, lang),
    };
  };

  return {
    country: sale?.country,
    saleability: sale?.saleability,
    isEbook: !!sale?.isEbook,
    buyLink: sale?.buyLink,
    listPrice: toMoney(list),
    retailPrice: toMoney(retail),
  };
}

// -------------------- Séries / Volume --------------------
function romanToInt(roman: string): number | null {
  const m: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
  const s = norm(roman).replace(/[^ivxlcdm]/g, '');
  if (!s) return null;

  let total = 0;
  let prev = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    const val = m[s[i]] || 0;
    total += val < prev ? -val : val;
    prev = val;
  }
  return total || null;
}

function extractVolumeNumber(title: string): number | null {
  const t = norm(title);

  // Vol 2 / Livro 3 / Tomo 1 / Parte 4 / Pt 5
  let m = t.match(/\b(vol(ume)?|livro|book|tomo|parte|pt)\.?\s*([0-9]+)\b/);
  if (m?.[3]) return Number(m[3]);

  // Vol II / Tomo IV (romanos)
  m = t.match(/\b(vol(ume)?|livro|book|tomo|parte|pt)\.?\s*([ivxlcdm]+)\b/);
  if (m?.[3]) return romanToInt(m[3]);

  // #2
  m = t.match(/#\s*([0-9]+)\b/);
  if (m?.[1]) return Number(m[1]);

  return null;
}

function stripVolumePart(title: string) {
  const t = norm(title);
  return t
    .replace(/\b(vol(ume)?|livro|book|tomo|parte|pt)\.?\s*([0-9]+|[ivxlcdm]+)\b/g, '')
    .replace(/\b#\s*([0-9]+)\b/g, '')
    .replace(/\s*[-–:]\s*(vol(ume)?|livro|book|tomo|parte|pt)\b.*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(private readonly google: GoogleBooksService) { }

  /**
   * Recomendações “descoberta”
   * - busca mais profunda
   * - respeita idioma do usuário (quando o volume informa)
   * - cache por fingerprint da biblioteca
   * - ✅ inclui price (saleInfo) do Google Books quando existir
   */
  async fromOwnedBooks(user: any, ownedBooks: OwnedBook[], options?: RecoOptions) {
    const lang = resolveUserLang(user, 'pt');
    const cacheHours = Number(process.env.RECO_CACHE_HOURS || 24);
    const fp = `${RANKING_VERSION}-${libraryFingerprint(ownedBooks, user?.generos_favoritos)}`;

    const limit = clamp(Number(options?.limit ?? 30), 1, 60);

    this.logger.log(`fromOwnedBooks start user=${user?._id || 'n/a'} owned=${ownedBooks?.length || 0} lang=${lang} fp=${fp} limit=${limit}`);

    if (
      user?.recommendations_cache &&
      user.recommendations_cache.libraryFingerprint === fp &&
      // Lista montada com o Google limitado vale só 1 hora.
      cacheValid(user.recommendations_cache.updatedAt, user.recommendations_cache.partial ? 1 : cacheHours) &&
      Array.isArray(user.recommendations_cache.items)
    ) {
      this.logger.log(`fromOwnedBooks cache-hit items=${user.recommendations_cache.items.length}`);
      return {
        profile: user.ai_profile,
        items: user.recommendations_cache.items.slice(0, limit),
        cachedAt: user.recommendations_cache.updatedAt,
      };
    }

    const features = this.buildFeatures(user, ownedBooks);

    // ✅ Usuário novo (sem livros e sem gêneros): usa gêneros “de vitrine”
    // para não devolver erro/lista vazia logo na primeira abertura do app.
    const coldStart =
      !features.topGenres.length && !features.topAuthors.length && !features.topCategories.length;
    if (coldStart) {
      features.topGenres = [...STARTER_GENRES_PT];
      (features as any).coldStart = true;
    }

    const { candidates, partial } = await this.fetchCandidatesDeep(features, lang);

    // ✅ Se o Google/fornecedor falhou total (ex: 429) e não há candidatos,
    // não sobrescreva o cache com vazio. Degradação: retorna cache anterior.
    if (!Array.isArray(candidates) || candidates.length === 0) {
      const hasOld =
        Array.isArray(user?.recommendations_cache?.items) &&
        user.recommendations_cache.items.length > 0;

      if (hasOld) {
        this.logger.warn(
          `fromOwnedBooks degraded: provider unavailable -> returning previous cache items=${user.recommendations_cache.items.length}`,
        );

        return {
          profile: user.ai_profile,
          items: user.recommendations_cache.items.slice(0, limit),
          cachedAt: user.recommendations_cache.updatedAt,
          degraded: true,
        } as any;
      }

      throw new ServiceUnavailableException(
        'Indicações temporariamente indisponíveis (limite do provedor). Tente novamente em alguns minutos.',
      );
    }

    const ranked = this.rankAndExplain(features, ownedBooks, candidates, lang);

    // ✅ Se não conseguiu ranquear nada, não cacheie vazio (mantém cache anterior se existir)
    if (!ranked.length) {
      const hasOld =
        Array.isArray(user?.recommendations_cache?.items) &&
        user.recommendations_cache.items.length > 0;

      if (hasOld) {
        this.logger.warn(`fromOwnedBooks ranked=0 -> returning previous cache`);
        return {
          profile: user.ai_profile,
          items: user.recommendations_cache.items.slice(0, limit),
          cachedAt: user.recommendations_cache.updatedAt,
          degraded: true,
        } as any;
      }

      throw new ServiceUnavailableException(
        'Sem indicações disponíveis no momento. Tente novamente em alguns minutos.',
      );
    }

    const storeMax = clamp(Number(process.env.RECO_STORE_MAX || 80), 15, 150);
    const itemsToStore = ranked.slice(0, storeMax);

    this.logger.log(`fromOwnedBooks ranked=${ranked.length} storeMax=${storeMax} storing=${itemsToStore.length}`);

    const profile = {
      headline: this.makeHeadline(user, features),
      coldStart,
      topGenres: coldStart ? [] : features.topGenres,
      topAuthors: features.topAuthors,
      topCategories: features.topCategories,
      language: lang,
      updatedAt: new Date().toISOString(),
    };

    user.ai_profile = profile;
    user.recommendations_cache = {
      items: itemsToStore,
      updatedAt: new Date().toISOString(),
      libraryFingerprint: fp,
      partial,
    };

    if (typeof user.save === 'function') await user.save();

    return {
      profile,
      items: itemsToStore.slice(0, limit),
      cachedAt: user.recommendations_cache.updatedAt,
    };
  }

  /**
   * “Faltantes” (sem IA): séries/volumes + autores
   * ✅ inclui price (saleInfo) do Google Books quando existir
   */
  async missingFromOwnedBooks(user: any, ownedBooks: OwnedBook[]) {
    const lang = resolveUserLang(user, 'pt');
    const cacheHours = Number(process.env.MISSING_CACHE_HOURS || 24);
    const fp = libraryFingerprint(ownedBooks);

    if (
      user?.missing_cache &&
      user.missing_cache.libraryFingerprint === fp &&
      cacheValid(user.missing_cache.updatedAt, cacheHours)
    ) {
      return {
        items: user.missing_cache.items,
        cachedAt: user.missing_cache.updatedAt,
      };
    }

    const features = this.buildFeatures(user, ownedBooks);
    const ownedIndex = this.buildOwnedIndex(ownedBooks);

    const missingSeries = await this.findMissingSeries(ownedBooks, ownedIndex, lang);
    const missingFromAuthors = await this.findMissingFromAuthors(features, ownedIndex, lang);

    const items = {
      missingSeries,
      missingFromAuthors,
      language: lang,
      updatedAt: new Date().toISOString(),
    };

    user.missing_cache = {
      items,
      updatedAt: new Date().toISOString(),
      libraryFingerprint: fp,
    };

    if (typeof user.save === 'function') await user.save();
    return { items, cachedAt: user.missing_cache.updatedAt };
  }

  // -------------------- Features --------------------
  private buildFeatures(user: any, books: OwnedBook[]) {
    const authorCount = new Map<string, number>();
    const genreCount = new Map<string, number>();
    const catCount = new Map<string, number>();

    (user.generos_favoritos || []).forEach((g: string) => {
      const gg = String(g || '').trim();
      if (isRealGenre(gg)) genreCount.set(gg, (genreCount.get(gg) || 0) + 3);
    });

    for (const b of books || []) {
      if (b.author && isRealAuthor(b.author)) {
        authorCount.set(b.author, (authorCount.get(b.author) || 0) + 1);
      }

      if (b.genre && isRealGenre(b.genre)) {
        genreCount.set(b.genre, (genreCount.get(b.genre) || 0) + 1);
      }

      (b.categories || []).forEach((c: string) => {
        const cc = String(c || '').trim();
        if (!isRealGenre(cc)) return;
        catCount.set(cc, (catCount.get(cc) || 0) + 1);
      });
    }

    return {
      topAuthors: pickTop(authorCount, 8),
      topGenres: pickTop(genreCount, 8),
      topCategories: pickTop(catCount, 10),
    };
  }

  private complementTopics(genres: string[], lang: string) {
    const g = (genres || []).map(norm);
    const out = new Set<string>();

    const isPt = resolveUserLang({ idioma: lang }, 'pt') === 'pt';

    if (g.some((x) => x.includes('romance'))) {
      out.add(isPt ? 'Drama' : 'Drama');
      out.add(isPt ? 'Relacionamentos' : 'Relationships');
      out.add(isPt ? 'Literatura' : 'Literature');
    }
    if (g.some((x) => x.includes('ficcao') || x.includes('ficção') || x.includes('fiction'))) {
      out.add(isPt ? 'Mistério' : 'Mystery');
      out.add('Thriller');
      out.add(isPt ? 'Fantasia' : 'Fantasy');
      out.add(isPt ? 'Aventura' : 'Adventure');
    }
    if (g.some((x) => x.includes('crist') || x.includes('relig'))) {
      out.add(isPt ? 'Vida cristã' : 'Christian life');
      out.add(isPt ? 'Teologia' : 'Theology');
      out.add(isPt ? 'Espiritualidade' : 'Spirituality');
    }

    return [...out].slice(0, 6);
  }

  private async fetchCandidatesDeep(features: any, lang: string) {
    const queries: string[] = [];

    const topGenres = (features.topGenres || []).slice(0, 4);
    const topCats = (features.topCategories || []).slice(0, 4);
    const topAuthors = (features.topAuthors || []).slice(0, 4);
    const extraTopics = this.complementTopics(features.topGenres || [], lang);

    // ✅ gênero em PT -> assunto em inglês do Google (ex.: Fantasia -> Fantasy)
    for (const g of topGenres) {
      const subs = subjectsForGenre(g);
      queries.push(`subject:"${subs[1] || subs[0]}"`);
    }
    for (const c of topCats) queries.push(`subject:"${c}"`);
    for (const a of topAuthors) queries.push(`inauthor:"${a}"`);

    for (const a of topAuthors.slice(0, 2)) {
      for (const g of topGenres.slice(0, 2)) queries.push(`inauthor:"${a}" subject:"${g}"`);
    }

    for (const t of extraTopics) queries.push(`subject:"${t}"`);

    // ✅ reduz o volume (evita tempestade)
    const uniq = [...new Set(queries)].slice(0, Number(process.env.RECO_QUERY_LIMIT || 10));

    const maxResults = clamp(Number(process.env.RECO_GOOGLE_MAX_RESULTS || 20), 10, 40);
    this.logger.log(`fetchCandidatesDeep queries=${uniq.length} lang=${lang} maxResults=${maxResults}`);

    const map = new Map<string, any>();
    // A busca do Google devolve categorias resumidas ("Fiction"), então guardamos
    // também quem veio de uma busca pelos assuntos da pessoa.
    const bySubject = new Set<string>();
    features.bySubject = bySubject;

    // ✅ execução controlada (pool pequeno) + stop se bater 429
    const pool = clamp(Number(process.env.RECO_GOOGLE_POOL || 2), 1, 3);
    let pending = uniq;
    let idx = 0;
    let stop = false;
    let fail429 = 0;
    let otherFail = 0;

    const worker = async () => {
      while (!stop) {
        const q = pending[idx++];
        if (!q) return;

        try {
          const arr = await this.google.search({ q, lang, maxResults });
          for (const it of arr || []) {
            if (!it?.id) continue;
            if (!map.has(it.id)) map.set(it.id, it);
            if (q.startsWith('subject:')) bySubject.add(it.id);
          }
        } catch (e: any) {
          const status = e?.response?.status || e?.status;

          if (status === 429) {
            fail429++;
            stop = true; // ✅ para cedo (circuit breaker já está no GoogleBooksService)
            return;
          }

          otherFail++;
        }
      }
    };

    await Promise.all(Array.from({ length: pool }, worker));

    // Os assuntos dos outros livros dos autores que a pessoa lê mostram o gosto dela
    // mesmo quando a estante não tem gênero preenchido.
    const related = new Map<string, number>();
    for (const { volumeInfo: v = {} } of map.values()) {
      if (!matchedAuthor(topAuthors, v.authors)) continue;
      for (const c of v.categories || []) if (isRealGenre(c)) related.set(c, (related.get(c) || 0) + 1);
    }
    features.relatedCategories = pickTop(related, 3);
    pending = features.relatedCategories.map((c: string) => `subject:"${c}"`).filter((q: string) => !uniq.includes(q));
    idx = 0;
    if (!stop && pending.length) await Promise.all(Array.from({ length: pool }, worker));

    this.logger.log(
      `fetchCandidatesDeep done unique=${map.size} fail429=${fail429} otherFail=${otherFail} stopped=${stop}`,
    );

    return { candidates: [...map.values()], partial: stop };
  }
  // -------------------- Owned index --------------------
  private buildOwnedIndex(ownedBooks: OwnedBook[]) {
    const ownedIsbn = new Set<string>();
    const ownedTitleAuthor = new Set<string>();

    for (const b of ownedBooks || []) {
      if (b.isbn && b.isbn !== 'N/A') ownedIsbn.add(norm(b.isbn));
      ownedTitleAuthor.add(`${norm(b.title || '')}|${norm(b.author || '')}`);
    }

    return { ownedIsbn, ownedTitleAuthor };
  }

  // -------------------- Rank/Explain (descoberta) --------------------
  private rankAndExplain(features: any, ownedBooks: OwnedBook[], candidates: any[], lang: string) {
    const { ownedIsbn, ownedTitleAuthor } = this.buildOwnedIndex(ownedBooks);

    const scored: any[] = [];

    for (const it of candidates || []) {
      const v = it.volumeInfo || {};

      if (!langMatches(v.language, lang)) continue;

      const title = v.title || 'Título desconhecido';
      const authors = v.authors || [];
      const categories = v.categories || [];
      const thumb = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '';

      if (!thumb) continue;

      const identifiers = v.industryIdentifiers || [];
      const isbn = identifiers.find((x: any) => String(x.type || '').includes('ISBN'))?.identifier;

      if (isbn && ownedIsbn.has(norm(isbn))) continue;
      if (ownedTitleAuthor.has(`${norm(title)}|${norm(safeFirst(authors) || '')}`)) continue;

      let score = 0;

      for (const g of features.topGenres || []) {
        const subs = subjectsForGenre(g).map(norm);
        if (categories.some((c: string) => subs.some((s) => norm(c).includes(s)))) score += 0.25;
      }

      for (const c of features.topCategories || []) {
        if (categories.some((x: string) => norm(x).includes(norm(c)))) score += 0.15;
      }

      for (const c of features.relatedCategories || []) {
        if (categories.some((x: string) => norm(x) === norm(c))) score += 0.2;
      }

      if (features.bySubject?.has(it.id)) score += 0.1;

      if (matchedAuthor(features.topAuthors, authors)) score += 0.6;

      // Nada em comum com o que a pessoa lê: não é indicação, é preenchimento.
      if (score === 0) continue;

      const avg = Number(v.averageRating || 0);
      const cnt = Number(v.ratingsCount || 0);
      score += Math.min(avg / 10, 0.4);
      score += Math.min(Math.log10(cnt + 1) / 10, 0.25);

      const reason = this.makeReason(features, authors, categories);
      const price = extractPriceInfo(it, lang); // ✅

      scored.push({
        googleId: it.id,
        title,
        authors,
        thumbnail: thumb ? toHttps(thumb) : '',
        categories,
        description: v.description,
        publishedDate: v.publishedDate,
        isbn,
        reason,
        price, // ✅
        score: Number(score.toFixed(4)),
      });
    }

    const byId = new Map<string, any>();
    for (const s of scored) {
      const id = String(s.googleId || '');
      if (!id) continue;
      const prev = byId.get(id);
      if (!prev || (s.score ?? 0) > (prev.score ?? 0)) byId.set(id, s);
    }

    const unique = [...byId.values()];
    unique.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

    const maxPerAuthor = clamp(Number(process.env.RECO_MAX_PER_AUTHOR || 3), 1, 6);

    const used = new Map<string, number>();
    const final: any[] = [];
    const editions = new Set<string>();

    for (const s of unique) {
      const a0 = norm(safeFirst(s.authors) || '');
      // Outra edição do mesmo livro já entrou.
      const edition = `${norm(s.title)}|${a0}`;
      if (editions.has(edition)) continue;
      editions.add(edition);

      const count = used.get(a0) || 0;
      if (a0 && count >= maxPerAuthor) continue;

      used.set(a0, count + 1);
      final.push(s);

      if (final.length >= 150) break;
    }

    return final;
  }

  private makeReason(features: any, authors: string[], categories: string[]) {
    if (features?.coldStart) {
      const g = (features.topGenres || []).find((x: string) =>
        (categories || []).some((c) => subjectsForGenre(x).some((s) => norm(c).includes(norm(s)))),
      );
      return g ? `Bem avaliado em ${g}. Um bom começo para sua estante.` : 'Bem avaliado por leitores. Um bom começo para sua estante.';
    }

    const aMatch = matchedAuthor(features.topAuthors, authors);
    if (aMatch) return `Você já lê ${aMatch}. Esse livro mantém o mesmo estilo/autoria.`;

    const gMatch = (features.topGenres || []).find((g: string) =>
      (categories || []).some((c) => subjectsForGenre(g).some((s) => norm(c).includes(norm(s)))),
    );
    if (gMatch) return `Sugestão alinhada ao seu gosto por ${gMatch}.`;

    return `Complementa sua biblioteca com um tema próximo aos seus livros atuais.`;
  }

  private makeHeadline(user: any, features: any) {
    if (features?.coldStart) return 'Livros populares para começar';
    const g1 = features.topGenres?.[0];
    if (g1) return `Leitor(a) com preferência por ${g1}`;
    if (user?.sobremim) return 'Sugestões baseadas no seu perfil';
    return 'Sugestões personalizadas para você';
  }

  // -------------------- Missing: Séries/Volumes --------------------
  private async findMissingSeries(
    ownedBooks: OwnedBook[],
    ownedIndex: ReturnType<RecommendationsService['buildOwnedIndex']>,
    lang: string,
  ) {
    const groups = new Map<
      string,
      {
        baseTitle: string;
        author: string;
        ownedVolumes: Set<number>;
        examples: { title: string; volume: number | null }[];
      }
    >();

    for (const b of ownedBooks || []) {
      const title = b.title || '';
      const author = b.author || '';
      if (!title || !author) continue;

      const volume = extractVolumeNumber(title);
      const baseTitle = stripVolumePart(title);
      if (!baseTitle) continue;

      const key = `${norm(author)}|${norm(baseTitle)}`;
      if (!groups.has(key)) {
        groups.set(key, {
          baseTitle,
          author,
          ownedVolumes: new Set<number>(),
          examples: [],
        });
      }

      const g = groups.get(key)!;
      if (volume != null) g.ownedVolumes.add(volume);
      g.examples.push({ title, volume });
    }

    const seriesGroups = [...groups.values()]
      .filter((g) => g.ownedVolumes.size > 0 || g.examples.length >= 2)
      .slice(0, 10);

    const results: any[] = [];
    const maxResults = clamp(Number(process.env.MISSING_GOOGLE_MAX_RESULTS || 40), 20, 40);

    for (const g of seriesGroups) {
      const q = `intitle:"${g.baseTitle}" inauthor:"${g.author}"`;
      const candidates = await this.google.search({ q, lang, maxResults });

      const byVol = new Map<number, any>();

      for (const it of candidates || []) {
        const v = it.volumeInfo || {};

        if (!langMatches(v.language, lang)) continue;

        const title = v.title || '';
        const authors = v.authors || [];
        const thumb = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '';

        if (!title) continue;

        const identifiers = v.industryIdentifiers || [];
        const isbn = identifiers.find((x: any) => String(x.type || '').includes('ISBN'))?.identifier;

        if (isbn && ownedIndex.ownedIsbn.has(norm(isbn))) continue;
        if (ownedIndex.ownedTitleAuthor.has(`${norm(title)}|${norm(safeFirst(authors) || '')}`))
          continue;

        const vol = extractVolumeNumber(title);
        if (vol == null) continue;
        if (g.ownedVolumes.has(vol)) continue;

        const avg = Number(v.averageRating || 0);
        const cnt = Number(v.ratingsCount || 0);
        const score = Math.min(avg / 5, 1) * 0.6 + Math.min(Math.log10(cnt + 1) / 4, 1) * 0.4;

        const price = extractPriceInfo(it, lang); // ✅

        const prev = byVol.get(vol);
        if (!prev || score > prev._score) {
          byVol.set(vol, {
            googleId: it.id,
            title: v.title,
            authors,
            thumbnail: thumb ? toHttps(thumb) : '',
            publishedDate: v.publishedDate,
            categories: v.categories || [],
            description: v.description,
            isbn,
            price, // ✅
            volume: vol,
            _score: score,
          });
        }
      }

      const missingVolumes = [...byVol.values()]
        .sort((a, b) => a.volume - b.volume)
        .slice(0, 10)
        .map(({ _score, ...rest }) => rest);

      if (missingVolumes.length) {
        results.push({
          baseTitle: g.baseTitle,
          author: g.author,
          ownedVolumes: [...g.ownedVolumes].sort((a, b) => a - b),
          missingVolumes,
        });
      }
    }

    return results.slice(0, 10);
  }

  // -------------------- Missing: Autores --------------------
  private async findMissingFromAuthors(
    features: any,
    ownedIndex: ReturnType<RecommendationsService['buildOwnedIndex']>,
    lang: string,
  ) {
    const out: any[] = [];

    const authors = (features.topAuthors || []).slice(0, 8);
    const maxResults = clamp(Number(process.env.MISSING_GOOGLE_MAX_RESULTS || 40), 20, 40);

    for (const a of authors) {
      const q = `inauthor:"${a}"`;
      const candidates = await this.google.search({ q, lang, maxResults });

      const items: any[] = [];

      for (const it of candidates || []) {
        const v = it.volumeInfo || {};

        if (!langMatches(v.language, lang)) continue;

        const title = v.title || '';
        const authors = v.authors || [];
        const thumb = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '';

        if (!title) continue;

        const identifiers = v.industryIdentifiers || [];
        const isbn = identifiers.find((x: any) => String(x.type || '').includes('ISBN'))?.identifier;

        if (isbn && ownedIndex.ownedIsbn.has(norm(isbn))) continue;
        if (ownedIndex.ownedTitleAuthor.has(`${norm(title)}|${norm(safeFirst(authors) || '')}`))
          continue;

        const avg = Number(v.averageRating || 0);
        const cnt = Number(v.ratingsCount || 0);
        const score = Math.min(avg / 5, 1) * 0.6 + Math.min(Math.log10(cnt + 1) / 4, 1) * 0.4;

        const price = extractPriceInfo(it, lang); // ✅

        items.push({
          googleId: it.id,
          title,
          authors,
          thumbnail: thumb ? toHttps(thumb) : '',
          publishedDate: v.publishedDate,
          categories: v.categories || [],
          description: v.description,
          isbn,
          price,
          score: Number(score.toFixed(4)),
        });
      }

      items.sort((x, y) => (y.score ?? 0) - (x.score ?? 0));

      if (items.length) {
        out.push({
          author: a,
          items: items.slice(0, 15),
        });
      }
    }

    return out.slice(0, 8);
  }
}