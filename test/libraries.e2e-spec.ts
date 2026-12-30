// Fluxo completo da gestão de bibliotecas contra um MongoDB de TESTE.
// PowerShell: $env:TEST_MONGO_URI="mongodb://127.0.0.1:27017/teste"; npm run test:e2e -- libraries
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { FirebaseAuthGuard } from '../src/auth/firebase-auth.guard';
import { addDays, today } from '../src/libraries/dates';
import { LibrariesModule } from '../src/libraries/libraries.module';
import { Users, UserSchema } from '../src/user/schema/users.schema';

// O "token" dos testes é o próprio UID.
jest.mock('../src/auth/firebase-admin', () => ({
  getFirebaseAdmin: () => ({
    auth: () => ({
      verifyIdToken: async (uid: string) => ({ uid }),
      getUserByEmail: async (email: string) => {
        if (!email.endsWith('@teste.com')) throw Object.assign(new Error(), { code: 'auth/user-not-found' });
        return { uid: email.split('@')[0] };
      },
    }),
  }),
}));

const uri = process.env.TEST_MONGO_URI;
(uri ? describe : describe.skip)('Gestão de bibliotecas (e2e)', () => {
  let app: INestApplication;
  let models: Record<string, any>;
  let lib: string;
  let title: any;
  let ana: any;

  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, uid: string | null, body?: any) => {
    const r = (request as any)(app.getHttpServer())[method](`/libraries${path}`);
    if (uid) r.set('Authorization', `Bearer ${uid}`);
    return body ? r.send(body) : r;
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(uri!, { dbName: `bibliotech_e2e_${Date.now()}` }),
        MongooseModule.forFeature([{ name: Users.name, schema: UserSchema }]),
        LibrariesModule,
      ],
      providers: [{ provide: APP_GUARD, useClass: FirebaseAuthGuard }],
    }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
    models = Object.fromEntries(
      ['Users', 'LibraryLoan', 'LibraryCopy'].map((n) => [n, app.get(getModelToken(n), { strict: false })]),
    );
    await Promise.all(['LibraryLoan', 'LibraryCopy'].map((n) => models[n].init()));
    for (const uid of ['dono', 'bibliotecaria', 'estranho']) {
      await models.Users.create({ idFirebase: uid, nome_completo: uid, email: `${uid}@teste.com`, referral_code: uid });
    }
  });

  afterAll(async () => {
    await models?.Users.db.dropDatabase();
    await app?.close();
  });

  it('exige login mesmo no modo permissivo', async () => {
    await call('get', '/mine', null).expect(401);
  });

  it('cria a biblioteca e quem criou vira administrador', async () => {
    const { body } = await call('post', '', 'dono', { name: 'Escola Azul', settings: { maxLoansPerReader: 2 } }).expect(201);
    expect(body).toMatchObject({ name: 'Escola Azul', role: 'admin', settings: { loanDays: 14, maxLoansPerReader: 2 } });
    lib = `/${body._id}`;
  });

  it('esconde a biblioteca de quem não é da equipe', async () => {
    for (const path of ['/dashboard', '/readers', '/loans', '/members', '/titles']) {
      await call('get', lib + path, 'estranho').expect(404);
    }
    await call('post', `${lib}/readers`, 'estranho', { name: 'x' }).expect(404);
  });

  it('equipe: bibliotecária opera, mas não administra', async () => {
    await call('post', `${lib}/members`, 'dono', { email: 'ninguem@fora.com', role: 'librarian' }).expect(404);
    const { body } = await call('post', `${lib}/members`, 'dono', { email: 'bibliotecaria@teste.com', role: 'librarian' }).expect(201);
    expect(body).toHaveLength(2);
    await call('post', `${lib}/members`, 'dono', { email: 'bibliotecaria@teste.com', role: 'admin' }).expect(409);
    await call('patch', lib, 'bibliotecaria', { name: 'Outra' }).expect(403);
    await call('post', `${lib}/members`, 'bibliotecaria', { email: 'estranho@teste.com', role: 'admin' }).expect(403);
    const creator = body.find((m: any) => m.isCreator);
    await call('delete', `${lib}/members/${creator.memberId}`, 'dono').expect(409);
  });

  it('cadastra livro com exemplares e tombos em sequência', async () => {
    const { body } = await call('post', `${lib}/titles`, 'bibliotecaria', {
      title: 'Dom Casmurro', author: 'Machado de Assis', copies: { quantity: 2, location: 'A1' },
    }).expect(201);
    title = body;
    expect(body.copies.map((c: any) => c.code)).toEqual(['00001', '00002']);
    await call('post', `${lib}/titles/${title._id}/copies`, 'dono', { quantity: 1, code: '00003' }).expect(201);
    await call('post', `${lib}/titles/${title._id}/copies`, 'dono', { quantity: 1, code: '00003' }).expect(409);
    // o gerador pula o 00003 digitado à mão
    const next = await call('post', `${lib}/titles/${title._id}/copies`, 'dono', { quantity: 1 }).expect(201);
    expect(next.body[0].code).toBe('00004');
    const list = await call('get', `${lib}/titles?q=00002`, 'dono').expect(200);
    expect(list.body.items[0]).toMatchObject({ title: 'Dom Casmurro', copies: 4, available: 4 });
  });

  it('dois balcões não emprestam o mesmo exemplar', async () => {
    ana = (await call('post', `${lib}/readers`, 'dono', { name: 'Ana', email: '' }).expect(201)).body;
    const bia = (await call('post', `${lib}/readers`, 'dono', { name: 'Bia' }).expect(201)).body;
    const copyId = title.copies[0]._id;
    const results = await Promise.all(
      [ana, bia, ana, bia].map((r) => call('post', `${lib}/loans`, 'dono', { copyId, readerId: r._id })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
    const loan = results.find((r) => r.status === 201).body;
    expect(loan.dueDate).toBe(addDays(today(), 14));
    await call('patch', `${lib}/copies/${copyId}`, 'dono', { status: 'available' }).expect(409);
    await call('delete', `${lib}/copies/${copyId}`, 'dono').expect(409);
    await call('delete', `${lib}/titles/${title._id}`, 'dono').expect(409);
    await call('post', `${lib}/loans/${loan._id}/return`, 'dono', {}).expect(200);
    await call('post', `${lib}/loans/${loan._id}/return`, 'dono', {}).expect(409);
  });

  it('respeita limite, renovação, atraso e bloqueio', async () => {
    const [c1, c2] = title.copies.map((c: any) => c._id);
    const third = (await models.LibraryCopy.findOne({ code: '00003' }))._id;
    const lend = (copyId: string, extra = {}) =>
      call('post', `${lib}/loans`, 'bibliotecaria', { copyId, readerId: ana._id, ...extra });

    await lend(c1, { dueDate: '2020-01-01' }).expect(400);
    await lend(c1, { dueDate: '2099-02-30' }).expect(400);
    const loan = (await lend(c1, { dueDate: today() }).expect(201)).body;
    await lend(c2).expect(201);
    await lend(third).expect(409); // limite de 2

    const renewed = await call('post', `${lib}/loans/${loan._id}/renew`, 'dono').expect(200);
    expect(renewed.body).toMatchObject({ dueDate: addDays(today(), 14), renewals: 1 });

    await models.LibraryLoan.updateOne({ _id: loan._id }, { dueDate: addDays(today(), -3) });
    const dash = (await call('get', `${lib}/dashboard`, 'dono').expect(200)).body;
    expect(dash).toMatchObject({ activeLoans: 2, overdue: 1, copies: { available: 2, loaned: 2 } });
    expect(dash.loansPerMonth[5].total).toBe(3);
    expect((await call('get', `${lib}/loans?status=overdue`, 'dono')).body.total).toBe(1);

    await call('patch', lib, 'dono', { settings: { maxLoansPerReader: 5 } }).expect(200);
    expect((await lend(third).expect(409)).body.message).toMatch(/atrasado/);
    await call('delete', `${lib}/readers/${ana._id}`, 'dono').expect(409);

    // devolução como perdido
    await call('post', `${lib}/loans/${loan._id}/return`, 'dono', { lost: true }).expect(200);
    expect((await models.LibraryCopy.findById(c1)).status).toBe('lost');
    await call('patch', `${lib}/readers/${ana._id}`, 'dono', { blocked: true }).expect(200);
    expect((await lend(third).expect(409)).body.message).toMatch(/bloqueado/);
  });

  it('excluir leitor apaga o nome do histórico', async () => {
    await models.LibraryLoan.updateMany({ readerId: ana._id }, { status: 'returned' });
    await call('delete', `${lib}/readers/${ana._id}`, 'dono').expect(200);
    const { body } = await call('get', `${lib}/loans?status=all`, 'dono').expect(200);
    expect(body.items.some((l: any) => l.readerName === 'Ana')).toBe(false);
  });

  it('não alcança registros de outra biblioteca', async () => {
    const other = `/${(await call('post', '', 'estranho', { name: 'Outra' }).expect(201)).body._id}`;
    await call('get', `${other}/titles/${title._id}`, 'estranho').expect(404);
    await call('patch', `${other}/titles/${title._id}`, 'estranho', { title: 'x' }).expect(404);
    await call('patch', `${other}/copies/${title.copies[1]._id}`, 'estranho', { location: 'x' }).expect(404);
    await call('delete', `${other}/titles/${title._id}`, 'estranho').expect(404);
    expect((await call('get', `${other}/titles?q[$ne]=1`, 'estranho').expect(200)).body.total).toBe(0);
    // campos fora do DTO são ignorados
    const r = await call('patch', other, 'estranho', { name: 'Nova', createdBy: 'x', copySeq: 99 }).expect(200);
    expect(r.body).toMatchObject({ name: 'Nova', copySeq: 0 });
  });
});
