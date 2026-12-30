// Exclusão de conta contra um MongoDB de TESTE.
// PowerShell: $env:TEST_MONGO_URI="mongodb://127.0.0.1:27017/teste"; npm run test:e2e -- account
import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Connection, Types } from 'mongoose';
import * as request from 'supertest';

// O "token" dos testes é o próprio UID.
jest.mock('../src/auth/firebase-admin', () => ({
  getFirebaseAdmin: () => ({ auth: () => ({ verifyIdToken: async (uid: string) => ({ uid }) }) }),
}));

const uri = process.env.TEST_MONGO_URI;
(uri ? describe : describe.skip)('Exclusão de conta (e2e)', () => {
  let app: INestApplication;
  let db: Connection;
  const user: Record<string, any> = {};
  const oid = (u: string) => new Types.ObjectId(String(user[u]._id));
  const id = (u: string) => String(user[u]._id);
  const count = (name: string, filter: any) => db.model(name).countDocuments(filter);

  beforeAll(async () => {
    const url = new URL(uri!);
    url.pathname = `/bibliotech_conta_${Date.now()}`;
    process.env.MONGO_URI = url.toString();
    process.env.ENGAGEMENT_CRON = 'off';
    for (const k of Object.keys(process.env)) if (k.startsWith('R2_')) delete process.env[k];
    const { AppModule } = await import('../src/app.module');
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    await app.init();
    db = app.get(getConnectionToken());
    if (!db.name.startsWith('bibliotech_conta_')) throw new Error(`Banco inesperado: ${db.name}`);
    for (const uid of ['sai', 'fica']) {
      user[uid] = await db.model('Users').create({ idFirebase: uid, nome_completo: uid, email: `${uid}@teste.com`, referral_code: uid });
    }
    for (const u of ['sai', 'fica']) {
      const book = await db.model('Book').create({ title: 'Livro', author: 'Autor', owner_id: id(u), book_id: `b-${u}` });
      await db.model('Loan').create({ idBook: String(book._id), borrowerName: 'Zé', loanDate: new Date(), returnDate: new Date() });
      await db.model('ReadingJournal').create({ bookId: book._id, userId: id(u), type: 'comment', content: 'oi' });
      await db.model('ReadingProgress').create({ userId: id(u), bookId: String(book._id), previousPage: 0, currentPage: 5, pagesRead: 5, readAt: new Date() });
    }
    await db.model('Connections').create([{ follower: oid('sai'), following: oid('fica') }, { follower: oid('fica'), following: oid('sai') }]);
    await db.model('Notification').create([{ recipient_id: id('fica'), user_id: id('sai'), messageType: 'newFollower' }]);
    // Uma biblioteca e uma comunidade só de quem sai, e outras divididas com quem fica.
    for (const name of ['só', 'dividida']) {
      const lib = await db.model('Library').create({ name, createdBy: id('sai') });
      await db.model('LibraryMember').create({ libraryId: String(lib._id), userId: id('sai'), role: 'admin' });
      await db.model('LibraryTitle').create({ libraryId: String(lib._id), title: name });
      const com = await db.model('Community').create({ name, slug: name, ownerId: oid('sai'), memberCount: name === 'só' ? 1 : 2 });
      await db.model('CommunityMember').create({ communityId: com._id, userId: oid('sai'), role: 'owner' });
      if (name === 'dividida') {
        await db.model('LibraryMember').create({ libraryId: String(lib._id), userId: id('fica'), role: 'librarian' });
        await db.model('CommunityMember').create({ communityId: com._id, userId: oid('fica'), role: 'member' });
      }
    }
  }, 30000);

  afterAll(async () => {
    if (db?.name.startsWith('bibliotech_conta_')) await db.dropDatabase();
    await app?.close();
  });

  it('ninguém exclui a conta de outra pessoa', async () => {
    await request(app.getHttpServer()).delete(`/users/id/${id('sai')}`).set('Authorization', 'Bearer fica').expect(403);
    expect(await count('Users', {})).toBe(2);
  });

  it('apaga os dados de quem sai e preserva os de quem fica', async () => {
    await request(app.getHttpServer()).delete(`/users/id/${id('sai')}`).set('Authorization', 'Bearer sai').expect(200);
    expect(await count('Users', { _id: id('sai') })).toBe(0);
    expect(await count('Users', { _id: id('fica') })).toBe(1);
    for (const name of ['Book', 'Loan', 'ReadingJournal', 'ReadingProgress']) expect([name, await count(name, {})]).toEqual([name, 1]);
    expect(await count('Book', { owner_id: id('fica') })).toBe(1);
    expect(await count('Connections', {})).toBe(0);
    expect(await count('Notification', {})).toBe(0);
  });

  it('biblioteca e comunidade divididas passam adiante; as sozinhas saem', async () => {
    const libs: any[] = await db.model('Library').find().lean();
    expect(libs.map((l) => [l.name, l.createdBy])).toEqual([['dividida', id('fica')]]);
    expect(await count('LibraryTitle', {})).toBe(1);
    expect(await count('LibraryMember', { userId: id('fica'), role: 'admin' })).toBe(1);
    expect(await count('LibraryMember', {})).toBe(1);
    const shared: any = await db.model('Community').findOne({ name: 'dividida' }).lean();
    expect([String(shared.ownerId), shared.memberCount, shared.isActive]).toEqual([id('fica'), 1, true]);
    expect(await count('CommunityMember', { userId: oid('fica'), role: 'owner' })).toBe(1);
    expect(await count('Community', { name: 'só', isActive: false })).toBe(1);
  });
});
