// src/auth/firebase-auth.guard.ts
//
// Guard global: valida o ID token do Firebase (Authorization: Bearer <token>),
// carrega o usuário do Mongo e preenche req.user. Também impede que alguém
// envie o userId de OUTRA pessoa em body / query / params / x-user-id.
//
// AUTH_MODE=permissive (padrão): pedidos SEM token ainda passam (para não quebrar
//   versões antigas do app na Play Store). Pedidos COM token são validados.
// AUTH_MODE=enforce: todo pedido sem token recebe 401. Ative quando a maioria
//   dos usuários já estiver na versão nova do app.
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Users, UserDocument } from '../user/schema/users.schema';
import { getFirebaseAdmin } from './firebase-admin';
import { AuthUser, IS_ADMIN_KEY, IS_PUBLIC_KEY } from './decorators';

// Campos que, quando presentes, DEVEM ser o próprio usuário (Mongo _id).
const SELF_BODY_FIELDS = ['userId', 'user_id', 'ownerId', 'owner_id', 'follower', 'inviterId'];
const SELF_QUERY_FIELDS = ['userId'];
const SELF_PARAMS_ALWAYS = ['recipient_id'];          // notificações são privadas
const SELF_PARAMS_ON_WRITE = ['userId'];              // GET /x/:userId continua livre (ver perfil de amigos)
// Campos com o Firebase UID.
const SELF_FIREBASE_BODY = ['idFirebase'];
const SELF_FIREBASE_PARAMS_ON_WRITE = ['idFirebase'];

const CACHE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  private readonly logger = new Logger(FirebaseAuthGuard.name);
  private readonly cache = new Map<string, { id: string | null; exp: number }>();
  private warnedNoCredential = false;

  constructor(
    private readonly reflector: Reflector,
    @InjectModel(Users.name) private readonly userModel: Model<UserDocument>,
  ) {}

  private get enforce() {
    return (process.env.AUTH_MODE || 'permissive').toLowerCase() === 'enforce';
  }

  private get adminUids() {
    return (process.env.ADMIN_UIDS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets);
    const isAdmin = this.reflector.getAllAndOverride<boolean>(IS_ADMIN_KEY, targets);

    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers?.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

    if (!token) {
      if (isPublic) return true;
      if (isAdmin || this.enforce) throw new UnauthorizedException('Login necessário');
      return true; // modo permissivo: app antigo sem token
    }

    const fb = getFirebaseAdmin();
    if (!fb) {
      // Sem credencial do Firebase (ex.: back rodando local sem FIREBASE_SERVICE_ACCOUNT_*).
      // No modo permissivo trata como pedido sem token, para não derrubar o app inteiro.
      if (isAdmin || this.enforce) throw new UnauthorizedException('Autenticação indisponível');
      if (!this.warnedNoCredential) {
        this.warnedNoCredential = true;
        this.logger.warn(
          'Sem credencial do Firebase: tokens NÃO estão sendo validados (AUTH_MODE=permissive). ' +
            'Configure FIREBASE_SERVICE_ACCOUNT_PATH ou FIREBASE_SERVICE_ACCOUNT_JSON.',
        );
      }
      return true;
    }

    let decoded: { uid: string; email?: string };
    try {
      decoded = await fb.auth().verifyIdToken(token);
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }

    const mongoId = await this.resolveMongoId(decoded.uid);
    const user: AuthUser = {
      uid: decoded.uid,
      email: decoded.email,
      ...(mongoId ? { id: mongoId, _id: mongoId, userId: mongoId } : {}),
    };
    req.user = user;

    if (isAdmin) {
      if (!this.adminUids.includes(decoded.uid)) throw new ForbiddenException('Apenas administradores');
      return true;
    }
    if (isPublic) return true;

    this.assertIdentity(req, user);
    return true;
  }

  private async resolveMongoId(uid: string): Promise<string | null> {
    const hit = this.cache.get(uid);
    if (hit && hit.exp > Date.now()) return hit.id;

    const doc = await this.userModel.findOne({ idFirebase: uid }).select('_id').lean().exec();
    const id = doc?._id ? String(doc._id) : null;
    // Não guarda "não encontrado": o cadastro acontece logo depois do login e o
    // usuário novo precisa ser reconhecido já na chamada seguinte.
    if (id) this.cache.set(uid, { id, exp: Date.now() + CACHE_TTL_MS });
    return id;
  }

  private assertIdentity(req: any, user: AuthUser) {
    const isWrite = req.method !== 'GET' && req.method !== 'HEAD';
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const query = req.query || {};
    const params = req.params || {};

    const checkMongo = (value: unknown, where: string) => {
      if (value === undefined || value === null || value === '') return;
      if (!user.id || String(value) !== user.id) {
        this.logger.warn(`Identidade divergente em ${where} (${req.method} ${req.originalUrl}) uid=${user.uid}`);
        throw new ForbiddenException('Você não pode agir em nome de outro usuário');
      }
    };
    const checkUid = (value: unknown, where: string) => {
      if (value === undefined || value === null || value === '') return;
      if (String(value) !== user.uid) {
        this.logger.warn(`UID divergente em ${where} (${req.method} ${req.originalUrl})`);
        throw new ForbiddenException('Você não pode agir em nome de outro usuário');
      }
    };

    for (const f of SELF_BODY_FIELDS) checkMongo(body[f], `body.${f}`);
    for (const f of SELF_QUERY_FIELDS) checkMongo(query[f], `query.${f}`);
    for (const f of SELF_PARAMS_ALWAYS) checkMongo(params[f], `params.${f}`);
    for (const f of SELF_FIREBASE_BODY) checkUid(body[f], `body.${f}`);
    checkMongo(req.headers?.['x-user-id'], 'header.x-user-id');

    if (isWrite) {
      for (const f of SELF_PARAMS_ON_WRITE) checkMongo(params[f], `params.${f}`);
      for (const f of SELF_FIREBASE_PARAMS_ON_WRITE) checkUid(params[f], `params.${f}`);

      // DELETE /connections|notifications/:followerId/:followingId
      // -> deixar de seguir (eu sou o follower) ou remover seguidor (eu sou o following)
      if (params.followerId && params.followingId) {
        const mine = user.id && (params.followerId === user.id || params.followingId === user.id);
        if (!mine) throw new ForbiddenException('Você não pode alterar conexões de outro usuário');
      }
    }
  }
}
