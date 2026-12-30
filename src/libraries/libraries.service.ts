import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { getFirebaseAdmin } from '../auth/firebase-admin';
import { GoogleBooksService } from '../recommendations/google-books.service';
import { UserDocument, Users } from '../user/schema/users.schema';
import { addDays, isRealDay, lastMonths, today } from './dates';
import {
  AddCopiesDto,
  AddMemberDto,
  CreateLibraryDto,
  CreateLibraryLoanDto,
  CreateTitleDto,
  ReaderDto,
  UpdateCopyDto,
  UpdateLibraryDto,
  UpdateReaderDto,
  UpdateTitleDto,
} from './dto/libraries.dto';
import {
  Library,
  LibraryCopy,
  LibraryLoan,
  LibraryMember,
  LibraryReader,
  LibraryTitle,
} from './schemas/library.schemas';

const PAGE_SIZE = 30;

const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 200) : '');
const pageOf = (v: unknown) => Math.min(Math.max(Math.trunc(Number(v)) || 1, 1), 10_000);
const contains = (q: string) => new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
const isDuplicate = (e: any) => e?.code === 11000;

/** Copia só os campos permitidos (o ValidationPipe pode estar sem whitelist). */
function pick<T extends object>(dto: T, keys: (keyof T)[]): Partial<T> {
  const out: Partial<T> = {};
  for (const k of keys) if (dto[k] !== undefined) out[k] = dto[k];
  return out;
}
const TITLE_KEYS: (keyof UpdateTitleDto)[] = [
  'title', 'author', 'isbn', 'publisher', 'publishedDate', 'category', 'description', 'image_url',
];
const READER_KEYS: (keyof UpdateReaderDto)[] = ['name', 'code', 'email', 'phone', 'notes', 'blocked'];

@Injectable()
export class LibrariesService {
  constructor(
    @InjectModel(Library.name) private readonly libraries: Model<Library>,
    @InjectModel(LibraryMember.name) private readonly members: Model<LibraryMember>,
    @InjectModel(LibraryTitle.name) private readonly titles: Model<LibraryTitle>,
    @InjectModel(LibraryCopy.name) private readonly copies: Model<LibraryCopy>,
    @InjectModel(LibraryReader.name) private readonly readers: Model<LibraryReader>,
    @InjectModel(LibraryLoan.name) private readonly loans: Model<LibraryLoan>,
    @InjectModel(Users.name) private readonly users: Model<UserDocument>,
    private readonly google: GoogleBooksService,
  ) {}

  // ===== Biblioteca =====

  async mine(userId: string) {
    const memberships = await this.members.find({ userId }).lean().exec();
    const libs = await this.libraries
      .find({ _id: { $in: memberships.map((m) => m.libraryId) } })
      .sort({ name: 1 })
      .lean()
      .exec();
    return libs.map((l) => ({
      ...l,
      role: memberships.find((m) => m.libraryId === String(l._id))!.role,
    }));
  }

  async create(userId: string, dto: CreateLibraryDto) {
    const lib = await this.libraries.create({
      ...pick(dto, ['name', 'city', 'state', 'address', 'phone', 'email', 'settings']),
      createdBy: userId,
    });
    try {
      await this.members.create({ libraryId: String(lib._id), userId, role: 'admin' });
    } catch (e) {
      await this.libraries.deleteOne({ _id: lib._id });
      throw e;
    }
    return { ...lib.toObject(), role: 'admin' };
  }

  async get(libraryId: string) {
    const lib = await this.libraries.findById(libraryId).lean().exec();
    if (!lib) throw new NotFoundException('Biblioteca não encontrada');
    return lib;
  }

  async update(libraryId: string, dto: UpdateLibraryDto) {
    const set: Record<string, unknown> = pick(dto, ['name', 'city', 'state', 'address', 'phone', 'email']);
    const settings = pick(dto.settings ?? {}, [
      'loanDays', 'maxLoansPerReader', 'maxRenewals', 'blockOverdue',
    ]);
    for (const [k, v] of Object.entries(settings)) set[`settings.${k}`] = v;
    return this.libraries.findByIdAndUpdate(libraryId, { $set: set }, { new: true }).lean().exec();
  }

  async dashboard(libraryId: string) {
    const now = today();
    const months = lastMonths(now, 6);
    const active = { libraryId, status: 'active' };
    const [titles, byStatus, readers, activeLoans, overdue, dueToday, nextDue, perMonth, top] =
      await Promise.all([
        this.titles.countDocuments({ libraryId }),
        this.copies.aggregate([{ $match: { libraryId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
        this.readers.countDocuments({ libraryId }),
        this.loans.countDocuments(active),
        this.loans.countDocuments({ ...active, dueDate: { $lt: now } }),
        this.loans.countDocuments({ ...active, dueDate: now }),
        this.loans.find(active).sort({ dueDate: 1 }).limit(8).lean().exec(),
        this.loans.aggregate([
          { $match: { libraryId, loanDate: { $gte: `${months[0]}-01` } } },
          { $group: { _id: { $substrBytes: ['$loanDate', 0, 7] }, n: { $sum: 1 } } },
        ]),
        this.loans.aggregate([
          { $match: { libraryId } },
          { $group: { _id: '$titleId', title: { $last: '$bookTitle' }, n: { $sum: 1 } } },
          { $sort: { n: -1, title: 1 } },
          { $limit: 5 },
        ]),
      ]);
    const copies: Record<string, number> = { available: 0, loaned: 0, maintenance: 0, lost: 0 };
    for (const s of byStatus) copies[s._id] = s.n;
    return {
      today: now,
      titles,
      copies,
      readers,
      activeLoans,
      overdue,
      dueToday,
      nextDue,
      loansPerMonth: months.map((m) => ({ month: m, total: perMonth.find((p) => p._id === m)?.n ?? 0 })),
      topTitles: top.map((t) => ({ titleId: t._id, title: t.title, total: t.n })),
    };
  }

  // ===== Acervo =====

  /** Busca no Google Books com a chave do servidor, para preencher o cadastro. */
  async searchCatalog(rawQuery: unknown) {
    const q = text(rawQuery);
    if (q.length < 3) return [];
    const digits = q.replace(/[-\s]/g, '');
    const query = /^(\d{9}[\dXx]|\d{13})$/.test(digits) ? `isbn:${digits}` : q;
    let items: any[];
    try {
      items = await this.google.search({ q: query, maxResults: 12 });
    } catch {
      throw new ServiceUnavailableException('Busca do Google Books indisponível no momento');
    }
    return items.map((item) => {
      const v = item.volumeInfo ?? {};
      const ids: any[] = v.industryIdentifiers ?? [];
      const isbn = ids.find((i) => i.type === 'ISBN_13') ?? ids.find((i) => i.type === 'ISBN_10');
      return {
        title: [v.title, v.subtitle].filter(Boolean).join(': '),
        author: (v.authors ?? []).join(', '),
        isbn: isbn?.identifier ?? '',
        publisher: v.publisher ?? '',
        publishedDate: v.publishedDate ?? '',
        category: v.categories?.[0] ?? '',
        description: v.description ?? '',
        image_url: (v.imageLinks?.thumbnail ?? '').replace(/^http:/, 'https:'),
        page_count: v.pageCount ?? 0,
      };
    });
  }

  async listTitles(libraryId: string, query: { q?: unknown; page?: unknown; available?: unknown }) {
    const q = text(query.q);
    const page = pageOf(query.page);
    const filter: Record<string, any> = { libraryId };
    if (q) {
      const rx = contains(q);
      const byCode = await this.copies.find({ libraryId, code: q }).select('titleId').lean().exec();
      filter.$or = [
        { title: rx }, { author: rx }, { isbn: rx }, { category: rx },
        { _id: { $in: byCode.map((c) => c.titleId) } },
      ];
    }
    if (query.available === 'true') {
      filter._id = { $in: await this.copies.distinct('titleId', { libraryId, status: 'available' }) };
    }
    const [items, total] = await Promise.all([
      this.titles
        .find(filter).select('-description')
        .sort({ title: 1, _id: 1 }).collation({ locale: 'pt', strength: 1 })
        .skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)
        .lean().exec(),
      this.titles.countDocuments(filter),
    ]);
    const counts = await this.copies.aggregate([
      { $match: { libraryId, titleId: { $in: items.map((t) => String(t._id)) } } },
      {
        $group: {
          _id: '$titleId',
          total: { $sum: 1 },
          available: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } },
        },
      },
    ]);
    return {
      page, pageSize: PAGE_SIZE, total,
      items: items.map((t) => {
        const c = counts.find((x) => x._id === String(t._id));
        return { ...t, copies: c?.total ?? 0, available: c?.available ?? 0 };
      }),
    };
  }

  async getTitle(libraryId: string, titleId: string) {
    const title = await this.titles.findOne({ _id: titleId, libraryId }).lean().exec();
    if (!title) throw new NotFoundException('Livro não encontrado');
    const [copies, loans] = await Promise.all([
      this.copies.find({ libraryId, titleId }).sort({ code: 1 }).lean().exec(),
      this.loans.find({ libraryId, titleId }).sort({ status: 1, createdAt: -1 }).limit(100).lean().exec(),
    ]);
    return { ...title, copies, loans };
  }

  async createTitle(libraryId: string, dto: CreateTitleDto) {
    const title = await this.titles.create({ ...pick(dto, TITLE_KEYS as (keyof CreateTitleDto)[]), libraryId });
    const titleId = String(title._id);
    if (dto.copies) {
      try {
        await this.addCopies(libraryId, titleId, dto.copies);
      } catch (e) {
        await this.copies.deleteMany({ libraryId, titleId });
        await this.titles.deleteOne({ _id: titleId });
        throw e;
      }
    }
    return this.getTitle(libraryId, titleId);
  }

  async updateTitle(libraryId: string, titleId: string, dto: UpdateTitleDto) {
    const r = await this.titles
      .findOneAndUpdate({ _id: titleId, libraryId }, { $set: pick(dto, TITLE_KEYS) }, { new: true })
      .lean().exec();
    if (!r) throw new NotFoundException('Livro não encontrado');
    return r;
  }

  async deleteTitle(libraryId: string, titleId: string) {
    if (await this.loans.exists({ libraryId, titleId, status: 'active' })) {
      throw new ConflictException('Há exemplares emprestados. Registre a devolução antes de excluir.');
    }
    const r = await this.titles.deleteOne({ _id: titleId, libraryId });
    if (!r.deletedCount) throw new NotFoundException('Livro não encontrado');
    await this.copies.deleteMany({ libraryId, titleId });
    return { ok: true };
  }

  private async nextCode(libraryId: string, field: 'copySeq' | 'readerSeq') {
    const model: Model<any> = field === 'copySeq' ? this.copies : this.readers;
    for (;;) {
      const lib = await this.libraries
        .findByIdAndUpdate(libraryId, { $inc: { [field]: 1 } }, { new: true }).lean().exec();
      if (!lib) throw new NotFoundException('Biblioteca não encontrada');
      const code = String(lib[field]).padStart(5, '0');
      // Pula números que já foram digitados à mão.
      if (!(await model.exists({ libraryId, code }))) return code;
    }
  }

  async addCopies(libraryId: string, titleId: string, dto: AddCopiesDto) {
    if (!(await this.titles.exists({ _id: titleId, libraryId }))) {
      throw new NotFoundException('Livro não encontrado');
    }
    const custom = text(dto.code);
    if (custom && dto.quantity !== 1) {
      throw new BadRequestException('Informe o tombo apenas ao incluir um exemplar por vez.');
    }
    const created: any[] = [];
    try {
      for (let i = 0; i < dto.quantity; i++) {
        const code = custom || (await this.nextCode(libraryId, 'copySeq'));
        created.push(await this.copies.create({ libraryId, titleId, code, location: text(dto.location) }));
      }
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException(`O tombo ${custom} já está em uso.`);
      throw e;
    }
    return created;
  }

  private async getCopy(libraryId: string, copyId: string) {
    const copy = await this.copies.findOne({ _id: copyId, libraryId }).lean().exec();
    if (!copy) throw new NotFoundException('Exemplar não encontrado');
    return copy;
  }

  async updateCopy(libraryId: string, copyId: string, dto: UpdateCopyDto) {
    const copy = await this.getCopy(libraryId, copyId);
    if (dto.status && (await this.loans.exists({ copyId, status: 'active' }))) {
      throw new ConflictException('Exemplar emprestado. Registre a devolução primeiro.');
    }
    try {
      // status no filtro: se alguém emprestou neste instante, não sobrescreve.
      const r = await this.copies
        .findOneAndUpdate(
          { _id: copyId, libraryId, status: copy.status },
          { $set: pick(dto, ['code', 'location', 'status']) },
          { new: true },
        )
        .lean().exec();
      if (!r) throw new ConflictException('O exemplar mudou de situação. Atualize a página.');
      return r;
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException(`O tombo ${dto.code} já está em uso.`);
      throw e;
    }
  }

  async deleteCopy(libraryId: string, copyId: string) {
    await this.getCopy(libraryId, copyId);
    const r = await this.copies.deleteOne({ _id: copyId, libraryId, status: { $ne: 'loaned' } });
    if (!r.deletedCount) throw new ConflictException('Exemplar emprestado. Registre a devolução primeiro.');
    return { ok: true };
  }

  /** Exemplares disponíveis, por tombo ou nome do livro (tela de empréstimo). */
  async findAvailableCopies(libraryId: string, rawQuery: unknown) {
    const q = text(rawQuery);
    if (!q) return [];
    const rx = contains(q);
    const titles = await this.titles
      .find({ libraryId, $or: [{ title: rx }, { author: rx }, { isbn: rx }] })
      .select('_id').limit(50).lean().exec();
    const copies = await this.copies
      .find({
        libraryId, status: 'available',
        $or: [{ code: q }, { titleId: { $in: titles.map((t) => String(t._id)) } }],
      })
      .sort({ code: 1 }).limit(20).lean().exec();
    const info = await this.titles
      .find({ libraryId, _id: { $in: copies.map((c) => c.titleId) } })
      .select('title author image_url').lean().exec();
    return copies
      .map((c) => {
        const t = info.find((x) => String(x._id) === c.titleId);
        return { ...c, title: t?.title ?? '', author: t?.author ?? '', image_url: t?.image_url ?? '' };
      })
      .sort((a, b) => Number(b.code === q) - Number(a.code === q));
  }

  // ===== Leitores =====

  async listReaders(libraryId: string, query: { q?: unknown; page?: unknown }) {
    const q = text(query.q);
    const page = pageOf(query.page);
    const filter: Record<string, any> = { libraryId };
    if (q) {
      const rx = contains(q);
      filter.$or = [{ name: rx }, { code: q }, { email: rx }, { phone: rx }];
    }
    const [items, total] = await Promise.all([
      this.readers
        .find(filter).sort({ name: 1, _id: 1 }).collation({ locale: 'pt', strength: 1 })
        .skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean().exec(),
      this.readers.countDocuments(filter),
    ]);
    const counts = await this.loans.aggregate([
      { $match: { libraryId, status: 'active', readerId: { $in: items.map((r) => String(r._id)) } } },
      {
        $group: {
          _id: '$readerId',
          active: { $sum: 1 },
          overdue: { $sum: { $cond: [{ $lt: ['$dueDate', today()] }, 1, 0] } },
        },
      },
    ]);
    return {
      page, pageSize: PAGE_SIZE, total,
      items: items.map((r) => {
        const c = counts.find((x) => x._id === String(r._id));
        return { ...r, activeLoans: c?.active ?? 0, overdueLoans: c?.overdue ?? 0 };
      }),
    };
  }

  async getReader(libraryId: string, readerId: string) {
    const reader = await this.readers.findOne({ _id: readerId, libraryId }).lean().exec();
    if (!reader) throw new NotFoundException('Leitor não encontrado');
    const loans = await this.loans
      .find({ libraryId, readerId }).sort({ status: 1, createdAt: -1 }).limit(200).lean().exec();
    return { ...reader, loans };
  }

  async createReader(libraryId: string, dto: ReaderDto) {
    const code = text(dto.code) || (await this.nextCode(libraryId, 'readerSeq'));
    try {
      return await this.readers.create({ ...pick(dto, READER_KEYS as (keyof ReaderDto)[]), code, libraryId });
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException(`A matrícula ${code} já está em uso.`);
      throw e;
    }
  }

  async updateReader(libraryId: string, readerId: string, dto: UpdateReaderDto) {
    const set = pick(dto, READER_KEYS);
    if (!text(set.code)) delete set.code; // matrícula em branco mantém a atual
    try {
      const r = await this.readers
        .findOneAndUpdate({ _id: readerId, libraryId }, { $set: set }, { new: true }).lean().exec();
      if (!r) throw new NotFoundException('Leitor não encontrado');
      if (set.name) {
        await this.loans.updateMany({ libraryId, readerId }, { $set: { readerName: r.name } });
      }
      return r;
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException(`A matrícula ${dto.code} já está em uso.`);
      throw e;
    }
  }

  async deleteReader(libraryId: string, readerId: string) {
    if (await this.loans.exists({ libraryId, readerId, status: 'active' })) {
      throw new ConflictException('O leitor ainda tem livros emprestados.');
    }
    const r = await this.readers.deleteOne({ _id: readerId, libraryId });
    if (!r.deletedCount) throw new NotFoundException('Leitor não encontrado');
    // LGPD: o histórico fica para as estatísticas, sem o nome da pessoa.
    await this.loans.updateMany({ libraryId, readerId }, { $set: { readerName: 'Leitor removido' } });
    return { ok: true };
  }

  // ===== Empréstimos =====

  async listLoans(libraryId: string, query: { status?: unknown; q?: unknown; page?: unknown }) {
    const page = pageOf(query.page);
    const q = text(query.q);
    const filter: Record<string, any> = { libraryId };
    if (query.status === 'overdue') Object.assign(filter, { status: 'active', dueDate: { $lt: today() } });
    else if (query.status === 'returned') filter.status = 'returned';
    else if (query.status !== 'all') filter.status = 'active';
    if (q) {
      const rx = contains(q);
      filter.$or = [{ bookTitle: rx }, { readerName: rx }, { copyCode: q }];
    }
    const sort: Record<string, 1 | -1> =
      filter.status === 'active' ? { dueDate: 1, _id: 1 } : { loanDate: -1, _id: -1 };
    const [items, total] = await Promise.all([
      this.loans.find(filter).sort(sort).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean().exec(),
      this.loans.countDocuments(filter),
    ]);
    return { page, pageSize: PAGE_SIZE, total, today: today(), items };
  }

  async createLoan(libraryId: string, userId: string, dto: CreateLibraryLoanDto) {
    const now = today();
    const { settings } = await this.get(libraryId);
    const reader = await this.readers.findOne({ _id: dto.readerId, libraryId }).lean().exec();
    if (!reader) throw new NotFoundException('Leitor não encontrado');
    if (reader.blocked) throw new ConflictException('Este leitor está bloqueado.');

    const dueDate = dto.dueDate || addDays(now, settings.loanDays);
    if (!isRealDay(dueDate) || dueDate < now) {
      throw new BadRequestException('A data de devolução precisa ser hoje ou depois.');
    }

    const open = await this.loans
      .find({ libraryId, readerId: dto.readerId, status: 'active' }).select('dueDate').lean().exec();
    if (settings.blockOverdue && open.some((l) => l.dueDate < now)) {
      throw new ConflictException('Este leitor tem livro atrasado e não pode pegar outro.');
    }
    if (open.length >= settings.maxLoansPerReader) {
      throw new ConflictException(`Este leitor já está com o limite de ${settings.maxLoansPerReader} livro(s).`);
    }

    // Reserva o exemplar numa única operação: dois balcões não emprestam o mesmo livro.
    const copy = await this.copies
      .findOneAndUpdate({ _id: dto.copyId, libraryId, status: 'available' }, { $set: { status: 'loaned' } })
      .lean().exec();
    if (!copy) throw new ConflictException('Este exemplar não está disponível.');
    try {
      const title = await this.titles.findOne({ _id: copy.titleId, libraryId }).lean().exec();
      if (!title) throw new NotFoundException('Livro não encontrado');
      return await this.loans.create({
        libraryId,
        copyId: String(copy._id),
        titleId: copy.titleId,
        readerId: String(reader._id),
        bookTitle: title.title,
        copyCode: copy.code,
        readerName: reader.name,
        loanDate: now,
        dueDate,
        issuedBy: userId,
      });
    } catch (e) {
      await this.copies.updateOne({ _id: copy._id, status: 'loaned' }, { $set: { status: 'available' } });
      throw e;
    }
  }

  async returnLoan(libraryId: string, loanId: string, userId: string, lost: boolean) {
    const loan = await this.loans
      .findOneAndUpdate(
        { _id: loanId, libraryId, status: 'active' },
        { $set: { status: 'returned', returnedDate: today(), receivedBy: userId } },
        { new: true },
      )
      .lean().exec();
    if (!loan) throw new ConflictException('Este empréstimo já foi encerrado ou não existe.');
    await this.copies.updateOne(
      { _id: loan.copyId, libraryId },
      { $set: { status: lost ? 'lost' : 'available' } },
    );
    return loan;
  }

  async renewLoan(libraryId: string, loanId: string) {
    const { settings } = await this.get(libraryId);
    const loan = await this.loans.findOne({ _id: loanId, libraryId, status: 'active' }).lean().exec();
    if (!loan) throw new ConflictException('Este empréstimo já foi encerrado ou não existe.');
    if (loan.renewals >= settings.maxRenewals) {
      throw new ConflictException(`Limite de ${settings.maxRenewals} renovação(ões) atingido.`);
    }
    // Conta a partir de hoje, mas nunca encurta o prazo que o leitor já tem.
    const next = addDays(today(), settings.loanDays);
    const dueDate = next > loan.dueDate ? next : loan.dueDate;
    if (dueDate === loan.dueDate) throw new ConflictException('O prazo atual já é igual ou maior que o da renovação.');
    const r = await this.loans
      .findOneAndUpdate(
        { _id: loanId, libraryId, status: 'active', renewals: loan.renewals },
        { $set: { dueDate }, $inc: { renewals: 1 } },
        { new: true },
      )
      .lean().exec();
    if (!r) throw new ConflictException('O empréstimo mudou. Atualize a página.');
    return r;
  }

  // ===== Equipe =====

  async listMembers(libraryId: string) {
    const [members, lib] = await Promise.all([
      this.members.find({ libraryId }).sort({ createdAt: 1 }).lean().exec(),
      this.get(libraryId),
    ]);
    const users = await this.users
      .find({ _id: { $in: members.map((m) => m.userId) } })
      .select('nome_completo email foto_perfil').lean().exec();
    return members.map((m) => {
      const u = users.find((x) => String(x._id) === m.userId);
      return {
        memberId: String(m._id),
        role: m.role,
        isCreator: m.userId === lib.createdBy,
        name: u?.nome_completo ?? 'Conta excluída',
        email: u?.email ?? '',
        photo: u?.foto_perfil ?? '',
      };
    });
  }

  /**
   * O e-mail é procurado no Firebase Auth, não no Mongo: o campo `email` do Mongo
   * vem do app e poderia ser preenchido com o e-mail de outra pessoa.
   */
  private async findUserByEmail(email: string) {
    const fb = getFirebaseAdmin();
    if (!fb) throw new ServiceUnavailableException('Autenticação indisponível');
    try {
      const { uid } = await fb.auth().getUserByEmail(email.trim().toLowerCase());
      return await this.users.findOne({ idFirebase: uid }).select('_id').lean().exec();
    } catch (e: any) {
      if (e?.code === 'auth/user-not-found') return null;
      throw e;
    }
  }

  async addMember(libraryId: string, dto: AddMemberDto) {
    const user = await this.findUserByEmail(dto.email);
    if (!user) {
      throw new NotFoundException('Nenhuma conta do Bibliotech usa este e-mail. Peça para a pessoa se cadastrar primeiro.');
    }
    try {
      await this.members.create({ libraryId, userId: String(user._id), role: dto.role });
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Esta pessoa já faz parte da equipe.');
      throw e;
    }
    return this.listMembers(libraryId);
  }

  async removeMember(libraryId: string, memberId: string) {
    const [member, lib] = await Promise.all([
      this.members.findOne({ _id: memberId, libraryId }).lean().exec(),
      this.get(libraryId),
    ]);
    if (!member) throw new NotFoundException('Pessoa não encontrada na equipe');
    if (member.userId === lib.createdBy) {
      throw new ConflictException('Quem criou a biblioteca não pode ser removido.');
    }
    await this.members.deleteOne({ _id: memberId });
    return this.listMembers(libraryId);
  }
}
