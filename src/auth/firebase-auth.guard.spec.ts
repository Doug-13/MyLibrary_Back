import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FirebaseAuthGuard } from './firebase-auth.guard';

const verifyIdToken = jest.fn();
let mockNoCredential = false;
jest.mock('./firebase-admin', () => ({
  getFirebaseAdmin: () => (mockNoCredential ? null : { auth: () => ({ verifyIdToken }) }),
}));

const ME = '64b000000000000000000001';
const OTHER = '64b000000000000000000002';

function makeGuard(meta: { public?: boolean; admin?: boolean } = {}) {
  const reflector = {
    getAllAndOverride: (key: string) =>
      key === 'isPublic' ? !!meta.public : key === 'isAdmin' ? !!meta.admin : undefined,
  } as unknown as Reflector;
  const userModel: any = {
    findOne: () => ({ select: () => ({ lean: () => ({ exec: async () => ({ _id: ME }) }) }) }),
  };
  return new FirebaseAuthGuard(reflector, userModel);
}

function ctx(req: any) {
  const full = { headers: {}, body: {}, query: {}, params: {}, method: 'GET', originalUrl: '/x', ...req };
  return {
    req: full,
    c: {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({ getRequest: () => full }),
    } as any,
  };
}

const auth = { authorization: 'Bearer tok' };

describe('FirebaseAuthGuard', () => {
  beforeEach(() => {
    verifyIdToken.mockReset().mockResolvedValue({ uid: 'uid-me', email: 'a@b.c' });
    mockNoCredential = false;
    delete process.env.AUTH_MODE;
    process.env.ADMIN_UIDS = 'uid-admin';
  });

  it('modo permissivo deixa passar pedido sem token', async () => {
    const { c } = ctx({});
    await expect(makeGuard().canActivate(c)).resolves.toBe(true);
  });

  it('modo enforce bloqueia pedido sem token', async () => {
    process.env.AUTH_MODE = 'enforce';
    const { c } = ctx({});
    await expect(makeGuard().canActivate(c)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('token inválido -> 401', async () => {
    verifyIdToken.mockRejectedValue(new Error('bad'));
    const { c } = ctx({ headers: auth });
    await expect(makeGuard().canActivate(c)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('preenche req.user com o _id do Mongo', async () => {
    const { c, req } = ctx({ headers: auth });
    await makeGuard().canActivate(c);
    expect(req.user).toMatchObject({ uid: 'uid-me', id: ME, _id: ME, userId: ME });
  });

  it('bloqueia userId de outra pessoa no body', async () => {
    const { c } = ctx({ headers: auth, method: 'POST', body: { userId: OTHER } });
    await expect(makeGuard().canActivate(c)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('reconhece usuário recém-cadastrado na chamada seguinte (sem cache de "não encontrado")', async () => {
    let doc: any = null;
    const reflector = { getAllAndOverride: () => false } as unknown as Reflector;
    const userModel: any = {
      findOne: () => ({ select: () => ({ lean: () => ({ exec: async () => doc }) }) }),
    };
    const guard = new FirebaseAuthGuard(reflector, userModel);

    // 1) cadastro: o usuário ainda não existe no Mongo
    await guard.canActivate(ctx({ headers: auth, method: 'POST', body: { idFirebase: 'uid-me' } }).c);
    // 2) logo depois do cadastro ele já cria um livro
    doc = { _id: ME };
    const { c } = ctx({ headers: auth, method: 'POST', body: { owner_id: ME } });
    await expect(guard.canActivate(c)).resolves.toBe(true);
  });

  it('sem credencial do Firebase, modo permissivo deixa passar pedido com token', async () => {
    mockNoCredential = true;
    const { c, req } = ctx({ headers: auth });
    await expect(makeGuard().canActivate(c)).resolves.toBe(true);
    expect(req.user).toBeUndefined();
  });

  it('sem credencial do Firebase, modo enforce responde 401', async () => {
    mockNoCredential = true;
    process.env.AUTH_MODE = 'enforce';
    const { c } = ctx({ headers: auth });
    await expect(makeGuard().canActivate(c)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('aceita o próprio userId no body', async () => {
    const { c } = ctx({ headers: auth, method: 'POST', body: { userId: ME } });
    await expect(makeGuard().canActivate(c)).resolves.toBe(true);
  });

  it('GET de perfil de outra pessoa continua liberado', async () => {
    const { c } = ctx({ headers: auth, params: { userId: OTHER } });
    await expect(makeGuard().canActivate(c)).resolves.toBe(true);
  });

  it('DELETE com :userId de outra pessoa é bloqueado', async () => {
    const { c } = ctx({ headers: auth, method: 'DELETE', params: { userId: OTHER } });
    await expect(makeGuard().canActivate(c)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('idFirebase no body precisa ser o UID do token', async () => {
    const { c } = ctx({ headers: auth, method: 'POST', body: { idFirebase: 'uid-other' } });
    await expect(makeGuard().canActivate(c)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('deixar de seguir: aceita se eu for follower ou following', async () => {
    const g = makeGuard();
    const a = ctx({ headers: auth, method: 'DELETE', params: { followerId: ME, followingId: OTHER } });
    const b = ctx({ headers: auth, method: 'DELETE', params: { followerId: OTHER, followingId: 'x' } });
    await expect(g.canActivate(a.c)).resolves.toBe(true);
    await expect(g.canActivate(b.c)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rota admin exige UID em ADMIN_UIDS', async () => {
    const { c } = ctx({ headers: auth });
    await expect(makeGuard({ admin: true }).canActivate(c)).rejects.toBeInstanceOf(ForbiddenException);
    verifyIdToken.mockResolvedValue({ uid: 'uid-admin' });
    await expect(makeGuard({ admin: true }).canActivate(ctx({ headers: auth }).c)).resolves.toBe(true);
  });

  it('rota admin sem token é 401 mesmo no modo permissivo', async () => {
    await expect(makeGuard({ admin: true }).canActivate(ctx({}).c)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
