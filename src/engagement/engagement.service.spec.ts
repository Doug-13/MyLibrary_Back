import { EngagementService } from './engagement.service';

// Mocks mínimos no formato que o service usa (find().select().lean(), etc.)
const chain = (value: any) => {
  const q: any = {
    select: () => q,
    sort: () => q,
    lean: () => Promise.resolve(value),
    then: (res: any, rej: any) => Promise.resolve(value).then(res, rej),
    catch: (rej: any) => Promise.resolve(value).catch(rej),
  };
  return q;
};

const ID = (n: number) => String(n).padStart(24, 'a');
const NOW = new Date('2026-12-12T20:00:00-03:00'); // sábado 20h em Brasília
const DAY = 86400000;

function makeService(state: { users: any[]; books?: any[]; progress?: any[] }) {
  const users = state.users;
  const userModel: any = {
    findById: (id: string) => chain(users.find((u) => u._id === String(id)) || null),
    findOne: (q: any) => chain(users.find((u) => u.referral_code === q.referral_code) || null),
    updateOne: jest.fn(async (filter: any, update: any) => {
      const u = users.find((x) => x._id === String(filter._id));
      if (!u) return { matchedCount: 0, modifiedCount: 0 };
      if (filter.$or && u.referred_by) return { matchedCount: 1, modifiedCount: 0 };
      Object.assign(u, update.$set || {});
      for (const [k, v] of Object.entries(update.$inc || {})) u[k] = (u[k] || 0) + (v as number);
      return { matchedCount: 1, modifiedCount: 1 };
    }),
  };
  const bookModel: any = { find: (q: any) => chain((state.books || []).filter((b) => b.owner_id === q.owner_id)) };
  const progressModel: any = {
    find: (q: any) => chain((state.progress || []).filter((p) => !q.userId || p.userId === q.userId)),
    findOne: (q: any) => chain((state.progress || []).filter((p) => p.bookId === q.bookId).sort((a, b) => b.readAt - a.readAt)[0] || null),
  };
  const connectionModel: any = { updateOne: jest.fn(() => ({ catch: () => undefined })) };
  const notifications: any = { create: jest.fn(() => Promise.resolve({})) };
  const gamification: any = { rebuildUserStats: jest.fn(() => Promise.resolve({})) };
  const svc = new EngagementService(
    userModel, bookModel, connectionModel, progressModel, {} as any,
    gamification, notifications, {} as any, {} as any,
  );
  return { svc, userModel, notifications, gamification, connectionModel };
}

describe('Convites', () => {
  const inviter = () => ({ _id: ID(1), nome_completo: 'Ana Souza', referral_code: 'ABC234', referral_count: 0 });
  const newbie = (extra: any = {}) => ({ _id: ID(2), nome_completo: 'Bruno Lima', data_cadastro: new Date(), referred_by: null, ...extra });

  it('liga os dois, soma no contador e avisa quem convidou', async () => {
    const users = [inviter(), newbie()];
    const { svc, notifications, connectionModel } = makeService({ users });
    const out = await svc.redeemReferral(ID(2), ' abc-234 ');
    expect(out.ok).toBe(true);
    expect(users[1].referred_by).toBe(ID(1));
    expect(users[0].referral_count).toBe(1);
    expect(connectionModel.updateOne).toHaveBeenCalledTimes(2);
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ recipient_id: ID(1), messageType: 'referralJoined' }));
  });

  it('não aceita o próprio código', async () => {
    const users = [inviter()];
    users[0] = { ...users[0], data_cadastro: new Date(), referred_by: null } as any;
    const { svc } = makeService({ users });
    await expect(svc.redeemReferral(ID(1), 'ABC234')).rejects.toThrow(/próprio/);
  });

  it('não aceita usar dois códigos', async () => {
    const { svc } = makeService({ users: [inviter(), newbie({ referred_by: ID(9) })] });
    await expect(svc.redeemReferral(ID(2), 'ABC234')).rejects.toThrow(/já usou/);
  });

  it('não aceita conta antiga', async () => {
    const { svc } = makeService({ users: [inviter(), newbie({ data_cadastro: new Date(Date.now() - 60 * DAY) })] });
    await expect(svc.redeemReferral(ID(2), 'ABC234')).rejects.toThrow(/30 dias/);
  });
});

describe('Pushes de reengajamento', () => {
  const base = { _id: ID(3), nome_completo: 'Carla', notifications: { push: true }, engagement: {}, data_cadastro: new Date(NOW.getTime() - 60 * DAY) };

  it('sequência em risco à noite', async () => {
    const progress = [1, 2, 3].map((d) => ({ userId: ID(3), readAt: new Date(NOW.getTime() - d * DAY), pagesRead: 10 }));
    const { svc } = makeService({ users: [{ ...base }], progress });
    const plan = await svc.planFor(ID(3), NOW, 20, 6);
    expect(plan?.type).toBe('streak_risk');
    expect(plan?.title).toContain('3 dias');
  });

  it('respeita push desligado e o limite de 1 por dia', async () => {
    const off = makeService({ users: [{ ...base, notifications: { push: false } }] });
    expect(await off.svc.planFor(ID(3), NOW, 20, 6)).toBeNull();
    const recent = makeService({ users: [{ ...base, engagement: { last_push_at: new Date(NOW.getTime() - 3600000) } }] });
    expect(await recent.svc.planFor(ID(3), NOW, 20, 6)).toBeNull();
  });

  it('livro parado há 3+ dias abre o livro', async () => {
    const books = [{ _id: 'b1', owner_id: ID(3), title: 'Duna', status: 'lendo', currentPage: 84, updatedAt: new Date(NOW.getTime() - 5 * DAY) }];
    const progress = [{ userId: ID(3), bookId: 'b1', readAt: new Date(NOW.getTime() - 5 * DAY), pagesRead: 20 }];
    const { svc } = makeService({ users: [{ ...base }], books, progress });
    const plan = await svc.planFor(ID(3), NOW, 15, 6);
    expect(plan?.type).toBe('stalled_book');
    expect(plan?.body).toContain('página 84');
    expect(plan?.screen).toBe('BooksView');
  });

  it('conta nova sem livros no dia seguinte', async () => {
    const { svc } = makeService({ users: [{ ...base, data_cadastro: new Date(NOW.getTime() - 1.5 * DAY), generos_favoritos: ['Fantasia'] }] });
    const plan = await svc.planFor(ID(3), NOW, 15, 6);
    expect(plan?.type).toBe('new_no_books');
    expect(plan?.title).toContain('Fantasia');
  });

  it('convite para quem já usa o app e nunca convidou', async () => {
    const books = [1, 2, 3].map((i) => ({ _id: `b${i}`, owner_id: ID(3), title: `L${i}`, status: 'não lido' }));
    const { svc } = makeService({ users: [{ ...base, referral_count: 0 }], books });
    const plan = await svc.planFor(ID(3), NOW, 19, 6);
    expect(plan?.type).toBe('invite_nudge');
    expect(plan?.screen).toBe('InviteFriends');
  });
});

describe('Leitores parecidos', () => {
  const me = ID(10);
  const ana = ID(11);
  const beto = ID(12);
  const caio = ID(13);

  function build(opts: { myGenres?: string[]; myBooks?: any[]; following?: string[] }) {
    const users: any[] = [
      { _id: me, generos_favoritos: opts.myGenres || [] },
      { _id: ana, nome_completo: 'Ana', generos_favoritos: ['Fantasia'] },
      { _id: beto, nome_completo: 'Beto', generos_favoritos: ['Negócios'] },
      { _id: caio, nome_completo: 'Caio', generos_favoritos: [] },
    ];
    const shelves = [
      { _id: ana, count: 3, titles: [{ t: 'Duna', a: 'Frank Herbert' }], genres: ['Ficção científica'], covers: ['http://x/1.jpg'] },
      { _id: caio, count: 40, titles: [{ t: 'Outro', a: 'Fulano' }], genres: ['Romance'], covers: [] },
    ];
    const userModel: any = {
      findById: (id: string) => chain(users.find((u) => u._id === id)),
      find: (q: any) => {
        let list = users;
        if (q?._id?.$in) list = users.filter((u) => q._id.$in.includes(u._id));
        if (q?.generos_favoritos?.$in) list = users.filter((u) => (u.generos_favoritos || []).some((g: string) => q.generos_favoritos.$in.includes(g)));
        const c = chain(list);
        c.limit = () => c;
        return c;
      },
    };
    const bookModel: any = {
      find: () => chain(opts.myBooks || []),
      aggregate: (pipe: any[]) => {
        const nin = pipe[0].$match.owner_id.$nin;
        return { exec: () => Promise.resolve(shelves.filter((s) => !nin.includes(s._id))) };
      },
    };
    const connectionModel: any = {
      find: (q: any) => chain(q.follower === me ? (opts.following || []).map((f) => ({ following: f })) : []),
    };
    return new EngagementService(userModel, bookModel, connectionModel, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  }

  it('prioriza livro e gênero em comum e explica o motivo', async () => {
    const svc = build({ myGenres: ['Fantasia'], myBooks: [{ title: 'Duna', author: 'Frank Herbert', genre: 'Ficção científica' }] });
    const out = await svc.getSimilarReaders(me, 10);
    expect(out.coldStart).toBe(false);
    expect(out.items[0]._id).toBe(ana);
    expect(out.items[0].reason).toContain('Duna');
    expect(out.items[0].covers[0]).toBe('https://x/1.jpg');
    expect(out.items.find((i: any) => i._id === me)).toBeUndefined();
  });

  it('conta nova sem gosto definido recebe leitores ativos', async () => {
    const svc = build({});
    const out = await svc.getSimilarReaders(me, 10);
    expect(out.coldStart).toBe(true);
    expect(out.items[0]._id).toBe(caio); // estante maior
    expect(out.items[0].reason).toMatch(/Leitor ativo/);
  });

  it('não sugere quem eu já sigo', async () => {
    const svc = build({ myGenres: ['Fantasia'], following: [ana] });
    const out = await svc.getSimilarReaders(me, 10);
    expect(out.items.map((i: any) => i._id)).not.toContain(ana);
  });
});
