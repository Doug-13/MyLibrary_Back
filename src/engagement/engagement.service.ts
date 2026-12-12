// src/engagement/engagement.service.ts
//
// Tudo que faz o usuário voltar ao app:
//  - resumo da Home (streak, meta do ano, lendo agora, primeiros passos)
//  - meta anual de leitura
//  - convites com código (XP para quem convida e para quem entra)
//  - importação do Goodreads
//  - pushes de reengajamento (no máximo 1 por dia por usuário)
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Users } from '../user/schema/users.schema';
import { Book } from '../books/schema/books.schema';
import { Connections } from '../connections/schema/connections.schema';
import { ReadingProgress } from '../reading-progress/schemas/reading-progress.schema';
import { GamificationService, REFERRAL_XP, REFERRED_XP } from '../gamification/gamification.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FcmService } from '../push/fcm.service';
import { PushTokensService } from '../push/push.service';
import { computeStreak, dayKey, DEFAULT_TZ, localClock } from '../gamification/streak';
import { parseGoodreads } from './goodreads-csv';
import { pushT } from '../common/push-i18n';

const DAY = 24 * 60 * 60 * 1000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O/1/I
const REFERRAL_WINDOW_DAYS = 30; // só conta convite para contas com até 30 dias
const REFERRAL_XP_CAP = 50; // XP por convite conta até 50 amigos

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.doug.MyLibrary';

export type EngagementType = 'streak_risk' | 'stalled_book' | 'new_no_books' | 'weekly_summary' | 'invite_nudge';

type PushPlan = {
  userId: string;
  type: EngagementType;
  key: string; // chave no engagement.sent (ex.: stalled_book:<bookId>)
  title: string;
  body: string;
  screen: string;
  screenId?: string;
};

const norm = (s: string) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

@Injectable()
export class EngagementService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EngagementService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    @InjectModel(Users.name) private readonly userModel: Model<Users>,
    @InjectModel(Book.name) private readonly bookModel: Model<Book>,
    @InjectModel(Connections.name) private readonly connectionModel: Model<Connections>,
    @InjectModel(ReadingProgress.name) private readonly progressModel: Model<ReadingProgress>,
    @InjectModel('DeviceToken') private readonly deviceTokenModel: Model<any>,
    private readonly gamification: GamificationService,
    private readonly notifications: NotificationsService,
    private readonly fcm: FcmService,
    private readonly pushTokens: PushTokensService,
  ) {}

  // ───────────────────────── agendador interno ─────────────────────────
  // Roda a cada hora enquanto o servidor estiver acordado. Em hospedagem que
  // "dorme" (ex.: Render free), o workflow do GitHub Actions chama
  // POST /engagement/run de hora em hora e acorda o servidor.
  onModuleInit() {
    if ((process.env.ENGAGEMENT_CRON || 'on').toLowerCase() === 'off') return;
    if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) return;
    this.timer = setInterval(() => {
      this.runEngagement().catch((e) => this.logger.error(`engagement cron: ${e?.message}`));
    }, 60 * 60 * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ───────────────────────── resumo da Home ─────────────────────────
  async getHome(userId: string) {
    const user: any = await this.userModel.findById(userId).lean();
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const now = new Date();
    const year = Number(dayKey(now).slice(0, 4));
    const weekAgo = new Date(now.getTime() - 7 * DAY);

    const [books, streak, weekRows, followCount, anyProgress] = await Promise.all([
      this.bookModel
        .find({ owner_id: String(userId) })
        .select({ title: 1, author: 1, image_url: 1, status: 1, currentPage: 1, page_count: 1, readingEndDate: 1, updatedAt: 1 })
        .lean(),
      this.gamification.getStreak(userId),
      this.progressModel
        .find({ userId: String(userId), readAt: { $gte: weekAgo }, pagesRead: { $gt: 0 } })
        .select({ readAt: 1, pagesRead: 1 })
        .lean(),
      this.connectionModel.countDocuments({ follower: userId }),
      this.progressModel.exists({ userId: String(userId), pagesRead: { $gt: 0 } }),
    ]);

    const todayKey = dayKey(now);
    const pagesToday = weekRows
      .filter((r: any) => dayKey(new Date(r.readAt)) === todayKey)
      .reduce((s: number, r: any) => s + Number(r.pagesRead || 0), 0);
    const pagesWeek = weekRows.reduce((s: number, r: any) => s + Number(r.pagesRead || 0), 0);

    const goal = user.reading_goal && Number(user.reading_goal.year) === year ? user.reading_goal : null;
    const completedThisYear = books.filter((b: any) => {
      if (b.status !== 'lido') return false;
      const d = b.readingEndDate || b.updatedAt;
      return d && Number(dayKey(new Date(d)).slice(0, 4)) === year;
    }).length;

    const reading = books
      .filter((b: any) => b.status === 'lendo')
      .sort((a: any, b: any) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
      .slice(0, 3)
      .map((b: any) => ({
        _id: String(b._id),
        title: b.title,
        author: b.author,
        image_url: b.image_url || '',
        currentPage: Number(b.currentPage || 0),
        page_count: Number(b.page_count || 0),
      }));

    const steps = [
      { key: 'genres', title: 'Escolher seus gêneros favoritos', done: (user.generos_favoritos || []).length > 0, action: 'genres' },
      { key: 'first_book', title: 'Colocar o primeiro livro na estante', done: books.length > 0, action: 'add_book' },
      { key: 'reading', title: 'Começar a ler um livro', done: books.some((b: any) => b.status === 'lendo' || b.status === 'lido'), action: 'library' },
      { key: 'progress', title: 'Registrar páginas lidas', done: !!anyProgress, action: 'library' },
      { key: 'goal', title: `Definir sua meta de ${year}`, done: !!goal, action: 'goal' },
      { key: 'follow', title: 'Seguir um leitor', done: followCount > 0, action: 'find_friends' },
      { key: 'invite', title: `Convidar um amigo (+${REFERRAL_XP} XP)`, done: Number(user.referral_count || 0) > 0, action: 'invite' },
    ];

    const stats: any = await this.gamification.getSummary(userId).catch(() => null);

    return {
      streak: {
        current: streak.current,
        longest: streak.longest,
        readToday: streak.readToday,
        atRisk: streak.atRisk,
      },
      pagesToday,
      pagesWeek,
      goal: goal ? { year, target: Number(goal.target), completed: completedThisYear } : null,
      year,
      completedThisYear,
      reading,
      points: Number(stats?.points || 0),
      gettingStarted: {
        steps,
        done: steps.filter((s) => s.done).length,
        total: steps.length,
      },
      referral: {
        code: user.referral_code || null,
        count: Number(user.referral_count || 0),
        canRedeem: this.canRedeem(user),
      },
    };
  }

  // ───────────────────────── leitores parecidos ─────────────────────────
  /**
   * Sugestões de amizade por gosto de leitura. Compara:
   *  - livros em comum (mesmo título + autor)  -> peso 8
   *  - autores em comum                         -> peso 4
   *  - gêneros em comum (favoritos e estante)   -> peso 3
   *  - amigo de amigo                           -> peso 5
   * Dos outros leitores só olha livros PÚBLICOS (não revela estante privada).
   * Conta nova sem gosto definido recebe os leitores mais ativos.
   */
  async getSimilarReaders(userId: string, limit = 20) {
    const me: any = await this.userModel.findById(userId).select({ generos_favoritos: 1 }).lean();
    if (!me) throw new NotFoundException('Usuário não encontrado');
    const lim = Math.max(1, Math.min(Number(limit) || 20, 50));

    const [myBooks, following, followers] = await Promise.all([
      this.bookModel.find({ owner_id: String(userId) }).select({ title: 1, author: 1, genre: 1 }).lean(),
      this.connectionModel.find({ follower: userId }).select({ following: 1 }).lean(),
      this.connectionModel.find({ following: userId }).select({ follower: 1 }).lean(),
    ]);

    const excluded = new Set<string>([
      String(userId),
      ...following.map((c: any) => String(c.following)),
      ...followers.map((c: any) => String(c.follower)),
    ]);

    const valid = (v: string) => !!v && v !== 'outro' && v !== 'outros' && v !== 'autor desconhecido';
    const myGenres = new Map<string, string>(); // norm -> label
    for (const g of me.generos_favoritos || []) if (valid(norm(g))) myGenres.set(norm(g), g);
    for (const b of myBooks) if (valid(norm(String(b.genre || "")))) myGenres.set(norm(String(b.genre || "")), String(b.genre || ""));
    const myAuthors = new Map<string, string>();
    for (const b of myBooks) if (valid(norm(b.author))) myAuthors.set(norm(b.author), b.author);
    const myKeys = new Set(myBooks.map((b: any) => `${norm(b.title)}|${norm(b.author)}`));
    const coldStart = !myGenres.size && !myAuthors.size;

    // amigo de amigo (quem as pessoas que eu sigo seguem)
    const followingIds = following.map((c: any) => c.following);
    const foafRows = followingIds.length
      ? await this.connectionModel.find({ follower: { $in: followingIds } }).select({ following: 1 }).lean()
      : [];
    const foaf = new Map<string, number>();
    for (const r of foafRows as any[]) {
      const id = String(r.following);
      if (!excluded.has(id)) foaf.set(id, (foaf.get(id) || 0) + 1);
    }

    // estantes públicas dos outros leitores, agrupadas por dono
    const shelves: any[] = await this.bookModel
      .aggregate([
        { $match: { visibility: 'public', owner_id: { $nin: [...excluded] } } },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: '$owner_id',
            count: { $sum: 1 },
            titles: { $push: { t: '$title', a: '$author' } },
            genres: { $addToSet: '$genre' },
            covers: { $push: '$image_url' },
            last: { $max: '$createdAt' },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 800 },
      ])
      .exec();
    const shelfByOwner = new Map<string, any>(shelves.map((s) => [String(s._id), s]));

    // candidatos: quem tem estante pública + quem tem gênero favorito em comum + amigos de amigos
    const favLabels = [...(me.generos_favoritos || [])];
    const byGenre: any[] = favLabels.length
      ? await this.userModel
          .find({ generos_favoritos: { $in: favLabels } })
          .select({ _id: 1 })
          .limit(300)
          .lean()
      : [];
    const candidateIds = new Set<string>([
      ...shelves.map((s) => String(s._id)),
      ...byGenre.map((u: any) => String(u._id)),
      ...foaf.keys(),
    ]);
    for (const id of excluded) candidateIds.delete(id);
    const ids = [...candidateIds].filter((id) => /^[a-f0-9]{24}$/i.test(id)).slice(0, 1000);
    if (!ids.length) return { coldStart, items: [] };

    const users: any[] = await this.userModel
      .find({ _id: { $in: ids } })
      .select({ nome_completo: 1, username: 1, foto_perfil: 1, generos_favoritos: 1, visibilidade_biblioteca: 1 })
      .lean();

    const items = users.map((u) => {
      const id = String(u._id);
      const shelf = shelfByOwner.get(id);
      const theirGenres = new Map<string, string>();
      for (const g of u.generos_favoritos || []) if (valid(norm(g))) theirGenres.set(norm(g), g);
      for (const g of shelf?.genres || []) if (valid(norm(g))) theirGenres.set(norm(g), g);

      const sharedGenres = [...theirGenres.keys()].filter((g) => myGenres.has(g)).map((g) => myGenres.get(g)!);
      const authorSet = new Set<string>();
      const sharedAuthors: string[] = [];
      let sharedBooks = 0;
      const sampleShared: string[] = [];
      for (const t of shelf?.titles || []) {
        const a = norm(t.a);
        if (myKeys.has(`${norm(t.t)}|${a}`)) {
          sharedBooks++;
          if (sampleShared.length < 2) sampleShared.push(t.t);
        }
        if (myAuthors.has(a) && !authorSet.has(a)) {
          authorSet.add(a);
          sharedAuthors.push(myAuthors.get(a)!);
        }
      }
      const mutual = foaf.get(id) || 0;
      const booksCount = Number(shelf?.count || 0);

      const score =
        sharedBooks * 8 +
        sharedAuthors.length * 4 +
        sharedGenres.length * 3 +
        mutual * 5 +
        Math.min(3, Math.log10(booksCount + 1) * 1.5) + // um pouco de peso para estantes cheias
        (u.foto_perfil ? 0.5 : 0);

      const parts: string[] = [];
      if (sharedBooks) parts.push(sharedBooks === 1 ? `Também tem "${sampleShared[0]}"` : `${sharedBooks} livros em comum`);
      if (sharedAuthors.length && parts.length < 2) parts.push(`Lê ${sharedAuthors.slice(0, 2).join(' e ')}`);
      if (sharedGenres.length && parts.length < 2) parts.push(`Curte ${sharedGenres.slice(0, 2).join(' e ')}`);
      if (mutual && parts.length < 2) parts.push(`${mutual} amigo${mutual > 1 ? 's' : ''} em comum`);
      if (!parts.length) parts.push(booksCount ? `Leitor ativo · ${booksCount} livros na estante` : 'Novo no MyLibrary');

      const covers = (shelf?.covers || []).filter((c: string) => c && String(c).trim()).slice(0, 3)
        .map((c: string) => String(c).replace('http://', 'https://'));

      return {
        _id: id,
        nome_completo: u.nome_completo || u.username || 'Leitor',
        username: u.username,
        foto_perfil: u.foto_perfil || '',
        visibilidade_biblioteca: u.visibilidade_biblioteca,
        generos_favoritos: (u.generos_favoritos || []).slice(0, 5),
        sharedGenres,
        sharedAuthors: sharedAuthors.slice(0, 3),
        sharedBooks,
        mutualFollowingCount: mutual,
        booksCount,
        covers,
        reason: parts.join(' · '),
        score: Number(score.toFixed(2)),
        isFollowing: false,
      };
    });

    items.sort((a, b) => b.score - a.score || b.booksCount - a.booksCount);
    // conta nova: sem afinidade, mostra leitores ativos (com estante) primeiro
    const out = coldStart ? items.filter((i) => i.booksCount > 0).concat(items.filter((i) => !i.booksCount)) : items;
    return { coldStart, items: out.slice(0, lim) };
  }

  // ───────────────────────── meta anual ─────────────────────────
  async setGoal(userId: string, target: number) {
    const t = Math.round(Number(target));
    if (!Number.isFinite(t) || t < 1 || t > 500) {
      throw new BadRequestException('A meta deve ser entre 1 e 500 livros.');
    }
    const year = Number(dayKey(new Date()).slice(0, 4));
    const res = await this.userModel.updateOne({ _id: userId }, { $set: { reading_goal: { year, target: t } } });
    if (!res.matchedCount) throw new NotFoundException('Usuário não encontrado');
    return { year, target: t };
  }

  // ───────────────────────── convites ─────────────────────────
  private canRedeem(user: any) {
    if (!user || user.referred_by) return false;
    const created = new Date(user.data_cadastro || user.createdAt || 0).getTime();
    return !created || Date.now() - created <= REFERRAL_WINDOW_DAYS * DAY;
  }

  private randomCode(len = 6) {
    let out = '';
    for (let i = 0; i < len; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    return out;
  }

  async getReferral(userId: string) {
    let user: any = await this.userModel.findById(userId).select({ referral_code: 1, referral_count: 1, nome_completo: 1, referred_by: 1, data_cadastro: 1 }).lean();
    if (!user) throw new NotFoundException('Usuário não encontrado');

    if (!user.referral_code) {
      for (let attempt = 0; attempt < 6 && !user.referral_code; attempt++) {
        const code = this.randomCode();
        try {
          const res = await this.userModel.updateOne(
            { _id: userId, $or: [{ referral_code: { $exists: false } }, { referral_code: null }] },
            { $set: { referral_code: code } },
          );
          user = await this.userModel.findById(userId).select({ referral_code: 1, referral_count: 1, nome_completo: 1, referred_by: 1, data_cadastro: 1 }).lean();
          if (!res.modifiedCount && !user?.referral_code) continue;
        } catch (e: any) {
          if (e?.code !== 11000) throw e; // 11000 = código repetido, tenta outro
        }
      }
    }

    const code = user.referral_code;
    const first = String(user.nome_completo || '').split(' ')[0] || 'Eu';
    const shareText =
      `📚 ${first} está te convidando para o MyLibrary: organize sua estante, acompanhe suas leituras e veja o que seus amigos estão lendo.\n\n` +
      `Baixe grátis e use o código ${code} no app para ganhar ${REFERRED_XP} XP de boas-vindas:\n${PLAY_STORE_URL}&referrer=utm_source%3Dinvite%26utm_content%3D${code}`;

    return {
      code,
      count: Number(user.referral_count || 0),
      rewardInviter: REFERRAL_XP,
      rewardInvited: REFERRED_XP,
      canRedeem: this.canRedeem(user),
      link: `${PLAY_STORE_URL}&referrer=utm_source%3Dinvite%26utm_content%3D${code}`,
      shareText,
    };
  }

  async redeemReferral(userId: string, rawCode: string) {
    const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) throw new BadRequestException('Código inválido.');

    const me: any = await this.userModel.findById(userId).lean();
    if (!me) throw new NotFoundException('Usuário não encontrado');
    if (me.referred_by) throw new BadRequestException('Você já usou um código de convite.');
    if (!this.canRedeem(me)) {
      throw new BadRequestException(`O código só vale nos primeiros ${REFERRAL_WINDOW_DAYS} dias de conta.`);
    }

    const inviter: any = await this.userModel.findOne({ referral_code: code }).select({ _id: 1, nome_completo: 1, referred_by: 1 }).lean();
    if (!inviter) throw new BadRequestException('Código não encontrado. Confira com quem te convidou.');
    const inviterId = String(inviter._id);
    if (inviterId === String(userId)) throw new ForbiddenException('Você não pode usar o seu próprio código.');
    if (String(inviter.referred_by || '') === String(userId)) {
      throw new BadRequestException('Vocês já estão ligados por convite.');
    }

    // atômico: só grava se ainda não tinha convite
    const res = await this.userModel.updateOne(
      { _id: userId, $or: [{ referred_by: null }, { referred_by: { $exists: false } }] },
      { $set: { referred_by: inviterId, referred_at: new Date() } },
    );
    if (!res.modifiedCount) throw new BadRequestException('Você já usou um código de convite.');

    await this.userModel.updateOne({ _id: inviterId }, { $inc: { referral_count: 1 } });

    // os dois passam a se seguir
    for (const [follower, following] of [
      [userId, inviterId],
      [inviterId, userId],
    ]) {
      await this.connectionModel
        .updateOne(
          { follower, following },
          { $setOnInsert: { follower, following, connectionDate: new Date() } },
          { upsert: true },
        )
        .catch(() => undefined);
    }

    const myFirst = String(me.nome_completo || '').split(' ')[0] || 'Seu amigo';
    await this.notifications
      .create({
        recipient_id: inviterId,
        user_id: String(userId),
        messageType: 'referralJoined',
        message: `${myFirst} entrou no MyLibrary com o seu convite! +${REFERRAL_XP} XP 🎉`,
      } as any)
      .catch((e: any) => this.logger.warn(`referral notification: ${e?.message}`));

    await Promise.all([
      this.gamification.rebuildUserStats(String(userId)).catch(() => undefined),
      this.gamification.rebuildUserStats(inviterId).catch(() => undefined),
    ]);

    return {
      ok: true,
      inviter: { _id: inviterId, nome_completo: inviter.nome_completo },
      xp: REFERRED_XP,
    };
  }

  // ───────────────────────── Goodreads ─────────────────────────
  async importGoodreads(userId: string, csv: string) {
    if (!csv || typeof csv !== 'string') throw new BadRequestException('Envie o conteúdo do CSV.');
    if (csv.length > 5 * 1024 * 1024) throw new BadRequestException('Arquivo grande demais (máx. 5 MB).');

    let rows;
    try {
      rows = parseGoodreads(csv);
    } catch (e: any) {
      throw new BadRequestException(e?.message || 'CSV inválido.');
    }
    if (!rows.length) throw new BadRequestException('Nenhum livro encontrado no arquivo.');
    rows = rows.slice(0, 3000);

    const existing = await this.bookModel.find({ owner_id: String(userId) }).select({ title: 1, author: 1 }).lean();
    const have = new Set(existing.map((b: any) => `${norm(b.title)}|${norm(b.author)}`));

    const shelfMap: Record<string, { status: string; prateleira: string }> = {
      read: { status: 'lido', prateleira: 'Lidos' },
      'currently-reading': { status: 'lendo', prateleira: 'Lendo agora' },
      'to-read': { status: 'não lido', prateleira: 'Quero ler' },
    };

    const now = Date.now();
    const docs: any[] = [];
    let skipped = 0;
    for (const [i, r] of rows.entries()) {
      const key = `${norm(r.title)}|${norm(r.author)}`;
      if (have.has(key)) {
        skipped++;
        continue;
      }
      have.add(key);
      const map = shelfMap[r.shelf] || { status: 'não lido', prateleira: 'Importados do Goodreads' };
      const readDate = r.dateRead ? new Date(r.dateRead.replace(/\//g, '-')) : null;
      docs.push({
        title: r.title.slice(0, 300),
        author: r.author.slice(0, 200),
        isbn: r.isbn || 'N/A',
        publisher: r.publisher || 'Desconhecido',
        publishedDate: r.year || 'N/A',
        image_url: r.isbn ? `https://covers.openlibrary.org/b/isbn/${r.isbn}-M.jpg` : '',
        page_count: r.pages || 0,
        status: map.status,
        prateleira: map.prateleira,
        rating: r.rating >= 1 && r.rating <= 5 ? r.rating : 0,
        currentPage: map.status === 'lido' ? r.pages || 0 : 0,
        readingEndDate: map.status === 'lido' && readDate && !isNaN(readDate.getTime()) ? readDate : null,
        review: r.review ? r.review.slice(0, 5000) : '',
        visibility: 'private',
        owner_id: String(userId),
        book_id: `book-${now}-${i}`,
        source: { provider: 'goodreads_import' },
      });
    }

    if (docs.length) await this.bookModel.insertMany(docs, { ordered: false });
    await this.gamification.rebuildUserStats(String(userId)).catch(() => undefined);

    return { imported: docs.length, skipped, total: rows.length };
  }

  // ───────────────────────── pushes de reengajamento ─────────────────────────
  /**
   * Decide e envia no máximo 1 push por usuário a cada 20h, só entre 9h e 21h
   * no horário de Brasília e só para quem deixou push ligado.
   * dry=true devolve o que seria enviado sem enviar (para testar).
   */
  async runEngagement(opts: { dry?: boolean; now?: Date } = {}) {
    if (this.running) return { skipped: 'already_running' };
    this.running = true;
    const now = opts.now || new Date();
    const plans: PushPlan[] = [];
    let sent = 0;

    try {
      const { hour, weekday } = localClock(now, DEFAULT_TZ);
      if (hour < 9 || hour > 21) return { sent: 0, plans: [], reason: 'fora do horário' };

      const userIds: string[] = (await this.deviceTokenModel.distinct('user_id')).map(String);
      const max = Number(process.env.ENGAGEMENT_MAX_PER_RUN || 500);

      for (const userId of userIds) {
        if (plans.length >= max) break;
        const plan = await this.planFor(userId, now, hour, weekday).catch((e) => {
          this.logger.warn(`planFor ${userId}: ${e?.message}`);
          return null;
        });
        if (plan) plans.push(plan);
      }

      if (opts.dry) return { sent: 0, plans };

      for (const p of plans) {
        const ok = await this.sendPlan(p);
        if (ok) sent++;
      }
      this.logger.log(`engagement run: candidates=${userIds.length} planned=${plans.length} sent=${sent}`);
      return { sent, planned: plans.length, byType: this.countBy(plans) };
    } finally {
      this.running = false;
    }
  }

  private countBy(plans: PushPlan[]) {
    return plans.reduce((acc: Record<string, number>, p) => {
      acc[p.type] = (acc[p.type] || 0) + 1;
      return acc;
    }, {});
  }

  /** Exportado para testes: escolhe o push mais relevante para o usuário agora. */
  async planFor(userId: string, now: Date, hour: number, weekday: number): Promise<PushPlan | null> {
    if (!/^[a-f0-9]{24}$/i.test(userId)) return null;
    const user: any = await this.userModel
      .findById(userId)
      .select({ nome_completo: 1, language: 1, notifications: 1, engagement: 1, data_cadastro: 1, generos_favoritos: 1, referral_count: 1 })
      .lean();
    if (!user) return null;
    if (user.notifications && user.notifications.push === false) return null;

    const eng = user.engagement || {};
    const sentMap: Record<string, Date> = eng.sent || {};
    const lastAt = eng.last_push_at ? new Date(eng.last_push_at).getTime() : 0;
    if (lastAt && now.getTime() - lastAt < 20 * 60 * 60 * 1000) return null;

    const sentWithin = (key: string, days: number) => {
      const t = sentMap[key] ? new Date(sentMap[key]).getTime() : 0;
      return t && now.getTime() - t < days * DAY;
    };

    const lang = user.language as string | undefined;
    const T = (pt: string, vars: Record<string, string | number> = {}) => pushT(lang, pt, vars);
    const first = String(user.nome_completo || '').split(' ')[0] || '';
    const hi = first ? `${first}, ` : '';

    // 1) sequência em risco (à noite)
    if (hour >= 19 && hour <= 21 && !sentWithin('streak_risk', 0.8)) {
      const rows = await this.progressModel
        .find({ userId, readAt: { $gte: new Date(now.getTime() - 120 * DAY) }, pagesRead: { $gt: 0 } })
        .select({ readAt: 1 })
        .lean();
      const s = computeStreak(rows.map((r: any) => r.readAt), now);
      if (s.atRisk && s.current >= 2) {
        return {
          userId,
          type: 'streak_risk',
          key: 'streak_risk',
          title: T('🔥 {days} dias seguidos!', { days: s.current }),
          body: T('{hi}sua sequência de leitura acaba hoje. Leia algumas páginas e registre no app para manter.', { hi }),
          screen: 'Home',
        };
      }
    }

    const books: any[] = await this.bookModel
      .find({ owner_id: userId })
      .select({ title: 1, status: 1, currentPage: 1, page_count: 1, updatedAt: 1 })
      .lean();

    // 2) livro parado há 3+ dias
    if (hour >= 10) {
      const reading = books.filter((b) => b.status === 'lendo');
      for (const b of reading) {
        const key = `stalled_book:${b._id}`;
        if (sentWithin(key, 7)) continue;
        const last: any = await this.progressModel.findOne({ bookId: String(b._id) }).sort({ readAt: -1 }).select({ readAt: 1 }).lean();
        const lastT = new Date(last?.readAt || b.updatedAt || 0).getTime();
        const idle = now.getTime() - lastT;
        if (idle >= 3 * DAY && idle <= 60 * DAY) {
          const page = Number(b.currentPage || 0);
          return {
            userId,
            type: 'stalled_book',
            key,
            title: `📖 ${b.title}`,
            body: page > 0
              ? T('{hi}você parou na página {page}. Que tal mais 10 páginas hoje?', { hi, page })
              : T('{hi}que tal começar hoje? 10 páginas já contam para sua sequência.', { hi }),
            screen: 'BooksView',
            screenId: String(b._id),
          };
        }
      }
    }

    // 3) conta nova sem livros
    const createdT = new Date(user.data_cadastro || 0).getTime();
    const age = createdT ? now.getTime() - createdT : Infinity;
    if (!books.length && age >= 20 * 60 * 60 * 1000 && age <= 7 * DAY && !sentMap.new_no_books) {
      const g = (user.generos_favoritos || [])[0];
      return {
        userId,
        type: 'new_no_books',
        key: 'new_no_books',
        title: g ? T('Separamos livros de {genre} para você', { genre: g }) : T('Sua estante está esperando 📚'),
        body: T('Toque em uma indicação e em "Quero ler": leva 5 segundos para colocar o primeiro livro na estante.'),
        screen: 'Home',
      };
    }

    // 4) resumo semanal (domingo de manhã)
    if (weekday === 0 && hour >= 10 && hour <= 12 && !sentWithin('weekly_summary', 6)) {
      const rows = await this.progressModel
        .find({ userId, readAt: { $gte: new Date(now.getTime() - 7 * DAY) }, pagesRead: { $gt: 0 } })
        .select({ pagesRead: 1 })
        .lean();
      const pages = rows.reduce((s: number, r: any) => s + Number(r.pagesRead || 0), 0);
      if (pages > 0) {
        return {
          userId,
          type: 'weekly_summary',
          key: 'weekly_summary',
          title: T('Sua semana: {pages} páginas 📈', { pages }),
          body: T('{hi}veja seu progresso, seus selos e o ranking entre amigos.', { hi }),
          screen: 'Home',
        };
      }
    }

    // 5) convite (quem já engajou e nunca convidou)
    if (
      hour >= 18 &&
      books.length >= 3 &&
      Number(user.referral_count || 0) === 0 &&
      age >= 5 * DAY &&
      !sentWithin('invite_nudge', 30)
    ) {
      return {
        userId,
        type: 'invite_nudge',
        key: 'invite_nudge',
        title: T('Ganhe {xp} XP por amigo 🎁', { xp: REFERRAL_XP }),
        body: T('Convide quem gosta de ler: vocês passam a se seguir e os dois ganham XP.'),
        screen: 'InviteFriends',
      };
    }

    return null;
  }

  private async sendPlan(p: PushPlan): Promise<boolean> {
    try {
      const tokens = (await this.pushTokens.getTokensByUser(p.userId)).filter(Boolean);
      if (!tokens.length) return false;

      const result = await this.fcm.sendToTokens({
        tokens,
        title: p.title,
        body: p.body,
        data: {
          title: p.title,
          body: p.body,
          messageType: `engagement_${p.type}`,
          screen: p.screen,
          screenId: p.screenId || '',
          recipient_id: p.userId,
        },
      });

      if (result && 'invalid' in result && result.invalid?.length) {
        await this.pushTokens.removeTokens(result.invalid);
      }

      const at = new Date();
      await this.userModel.updateOne(
        { _id: p.userId },
        {
          $set: {
            'engagement.last_push_at': at,
            'engagement.last_push_type': p.type,
            [`engagement.sent.${p.key}`]: at,
          },
        },
      );
      return !!(result as any)?.ok && (result as any).successCount > 0;
    } catch (e: any) {
      this.logger.warn(`sendPlan ${p.userId}/${p.type}: ${e?.message}`);
      return false;
    }
  }
}
