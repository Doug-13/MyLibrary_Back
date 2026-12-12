import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  CreateUserDTO,
  UpdateUserPrefsDTO,
  LibraryVisibility,
  ThemePref,
  LanguagePref,
  NotificationsDTO,
} from './dto/users.dto';

import { Users, UserDocument } from './schema/users.schema';
import { Connections } from '../connections/schema/connections.schema';

// Campos controlados pelo servidor: o PATCH do perfil não pode alterá-los
// (ex.: inflar referral_count para ganhar XP).
const PROTECTED_FIELDS = [
  'referral_code',
  'referred_by',
  'referred_at',
  'referral_count',
  'engagement',
  'ai_profile',
  'recommendations_cache',
  'missing_cache',
  'idFirebase',
];
function stripProtected<T extends Record<string, any>>(dto: T): T {
  const out: any = { ...(dto || {}) };
  for (const f of PROTECTED_FIELDS) delete out[f];
  return out;
}

@Injectable()
export class UserService {
  constructor(
    @InjectModel(Users.name) private userModel: Model<UserDocument>,
    @InjectModel(Connections.name) private connectionsModel: Model<Connections>,
  ) {}

  // ============================================================
  // LISTAGEM
  // ============================================================
  async findAll() {
    return this.userModel.find().exec();
  }

  async findFirst30Users(): Promise<Users[]> {
    return this.userModel.find().limit(30).exec();
  }

  // ============================================================
  // SEARCH
  // ============================================================
  async searchUsers(q: string, limit = 50) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    return this.userModel
      .find({
        $or: [{ nome_completo: rx }, { username: rx }, { email: rx }],
      })
      .limit(Math.min(Math.max(limit || 50, 1), 100))
      .select('_id nome_completo username foto_perfil')
      .exec();
  }

  // ============================================================
  // GET POR FIREBASE UID
  // ============================================================
  async findByFirebaseId(idFirebase: string) {
    return this.userModel.findOne({ idFirebase }).exec();
  }

  async findByFirebaseIdOrThrow(idFirebase: string) {
    const user = await this.findByFirebaseId(idFirebase);
    if (!user) {
      throw new NotFoundException(
        `User with Firebase ID ${idFirebase} not found`,
      );
    }
    return user;
  }

  // ============================================================
  // GET POR MONGO ID
  // ============================================================
  async findByIdOrThrow(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return user;
  }

  // ============================================================
  // REGISTER (EMAIL/SENHA) - cria se não existir
  // ============================================================
  async registerUser(dto: CreateUserDTO) {
    const idFirebase = dto.idFirebase?.trim();
    const email = dto.email?.trim();

    if (!idFirebase || !email) {
      throw new BadRequestException('idFirebase e email são obrigatórios');
    }

    const existing = await this.userModel
      .findOne({ $or: [{ idFirebase }, { email }] })
      .exec();

    if (existing) throw new ConflictException('Usuário já cadastrado');

    const defaultNotifications: NotificationsDTO = {
      push: true,
      email: false,
      loanRequests: true,
      returns: true,
      friends: true,
    };

    const toCreate: Partial<CreateUserDTO> = {
      ...dto,
      idFirebase,
      email,
      visibilidade_biblioteca:
        dto.visibilidade_biblioteca ?? LibraryVisibility.FRIENDS,
      generos_favoritos: dto.generos_favoritos ?? [],
      theme: dto.theme ?? ThemePref.SYSTEM,
      language: dto.language ?? LanguagePref.PT_BR,
      notifications: dto.notifications ?? defaultNotifications,
    };

    const created = await this.userModel.create(toCreate);
    return created;
  }

  // ============================================================
  // GOOGLE LOGIN (UPSERT) - cria/atualiza e devolve doc
  // ============================================================
  async googleLoginUpsert(dto: Partial<CreateUserDTO>) {
    const idFirebase = dto.idFirebase?.trim();
    if (!idFirebase) throw new BadRequestException('idFirebase é obrigatório');

    const defaultNotifications: NotificationsDTO = {
      push: true,
      email: false,
      loanRequests: true,
      returns: true,
      friends: true,
    };

    const update: Partial<CreateUserDTO> = {
      ...(dto.nome_completo !== undefined
        ? { nome_completo: dto.nome_completo }
        : {}),
      ...(dto.email !== undefined ? { email: dto.email } : {}),
      ...(dto.foto_perfil !== undefined ? { foto_perfil: dto.foto_perfil } : {}),
      ...(dto.theme !== undefined ? { theme: dto.theme } : {}),
      ...(dto.language !== undefined ? { language: dto.language } : {}),
    };

    const setOnInsert: Partial<CreateUserDTO> = {
      idFirebase,
      nome_completo: dto.nome_completo ?? 'Usuário',
      email: dto.email,
      foto_perfil: dto.foto_perfil,
      visibilidade_biblioteca: LibraryVisibility.FRIENDS,
      generos_favoritos: [],
      sobremim: '',
      telefone: '',
      theme: ThemePref.SYSTEM,
      language: LanguagePref.PT_BR,
      notifications: dto.notifications ?? defaultNotifications,
    };

    // O MongoDB não aceita o mesmo campo em $set e $setOnInsert
    // ("Updating the path 'nome_completo' would create a conflict").
    // Tira do $setOnInsert tudo o que já vai no $set.
    for (const key of Object.keys(update)) {
      delete (setOnInsert as Record<string, unknown>)[key];
    }

    const user = await this.userModel
      .findOneAndUpdate(
        { idFirebase },
        { $set: update, $setOnInsert: setOnInsert },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      )
      .exec();

    return user;
  }

  // ============================================================
  // UPDATE POR FIREBASE UID
  // ============================================================
  async updateByFirebaseId(idFirebase: string, dto: Partial<CreateUserDTO>) {
    const user = await this.userModel
      .findOneAndUpdate({ idFirebase }, { $set: stripProtected(dto) }, { new: true })
      .exec();

    if (!user) {
      throw new NotFoundException(
        `User with Firebase ID ${idFirebase} not found`,
      );
    }
    return user;
  }

  // ============================================================
  // UPDATE PREFS POR FIREBASE UID (evita conflitos)
  // ============================================================
  async updatePrefsByFirebaseId(idFirebase: string, dto: UpdateUserPrefsDTO) {
    const set: Record<string, any> = {};

    if (dto.theme !== undefined) set['theme'] = dto.theme;
    if (dto.language !== undefined) set['language'] = dto.language;
    if (dto.visibilidade_biblioteca !== undefined)
      set['visibilidade_biblioteca'] = dto.visibilidade_biblioteca;

    if (dto.notifications !== undefined) {
      set['notifications'] = dto.notifications;
    }

    const user = await this.userModel
      .findOneAndUpdate({ idFirebase }, { $set: set }, { new: true })
      .exec();

    if (!user) {
      throw new NotFoundException(
        `User with Firebase ID ${idFirebase} not found`,
      );
    }
    return user;
  }

  // ============================================================
  // UPDATE POR MONGO ID
  // ============================================================
  async updateByMongoId(userId: string, dto: Partial<CreateUserDTO>) {
    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: stripProtected(dto) }, { new: true })
      .exec();

    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return user;
  }

  // ============================================================
  // DELETE POR MONGO ID
  // ============================================================
  async removeByMongoId(userId: string) {
    const user = await this.userModel.findByIdAndDelete(userId).exec();
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return { ok: true };
  }

  /**
   * Sugestões de amizade (sem mutual):
   * - NÃO pode ser eu
   * - NÃO pode ter conexão comigo (nem eu sigo, nem me segue)
   * - Deve ser:
   *    (A) amigo de um amigo: "seguido por alguém que eu sigo"
   *    OU
   *    (B) mesmos interesses: generos_favoritos em comum
   */
  async getFriendSuggestions(userId: string, limit = 30) {
    const me = await this.userModel
      .findById(userId)
      .select({ generos_favoritos: 1 })
      .lean();

    if (!me) throw new NotFoundException(`User ${userId} not found`);

    const myGenres: string[] = Array.isArray((me as any).generos_favoritos)
      ? (me as any).generos_favoritos
      : [];

    const meObj = new Types.ObjectId(userId);

    // 1) Excluir quem já tem conexão comigo (eu sigo OU me segue) + eu
    const [alreadyFollowing, alreadyFollowers] = await Promise.all([
      this.connectionsModel
        .find({ follower: userId })
        .select({ following: 1 })
        .lean(),
      this.connectionsModel
        .find({ following: userId })
        .select({ follower: 1 })
        .lean(),
    ]);

    const followingIds = alreadyFollowing
      .map((r: any) => r.following?.toString())
      .filter(Boolean);

    const followerIds = alreadyFollowers
      .map((r: any) => r.follower?.toString())
      .filter(Boolean);

    const excludedSet = new Set<string>([userId, ...followingIds, ...followerIds]);
    const excludedObjIds = Array.from(excludedSet)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));

    // 2) FOAF: eu sigo A -> A segue B => sugerir B
    const foaf = await this.connectionsModel.aggregate([
      { $match: { follower: meObj } }, // eu sigo A
      { $project: { following: 1 } },  // A
      {
        $lookup: {
          from: 'connections',
          localField: 'following',     // A
          foreignField: 'follower',    // A segue ...
          as: 'foafEdges',
        },
      },
      { $unwind: '$foafEdges' },
      {
        $group: {
          _id: '$foafEdges.following', // B
          mutualFollowingCount: { $sum: 1 },
        },
      },
      { $match: { _id: { $nin: excludedObjIds } } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          _id: '$user._id',
          nome_completo: '$user.nome_completo',
          username: '$user.username',
          email: '$user.email',
          foto_perfil: '$user.foto_perfil',
          visibilidade_biblioteca: '$user.visibilidade_biblioteca',
          generos_favoritos: '$user.generos_favoritos',
          mutualFollowingCount: 1,
        },
      },
      { $sort: { mutualFollowingCount: -1 } },
      { $limit: Math.max(limit * 2, 60) },
    ]);

    // 3) Interesses: gêneros em comum
    const interests =
      myGenres.length === 0
        ? []
        : await this.userModel.aggregate([
            {
              $match: {
                _id: { $nin: excludedObjIds },
                generos_favoritos: { $in: myGenres },
              },
            },
            {
              $addFields: {
                sharedGenres: { $setIntersection: ['$generos_favoritos', myGenres] },
              },
            },
            { $addFields: { sharedGenresCount: { $size: '$sharedGenres' } } },
            {
              $project: {
                _id: 1,
                nome_completo: 1,
                username: 1,
                email: 1,
                foto_perfil: 1,
                visibilidade_biblioteca: 1,
                generos_favoritos: 1,
                sharedGenresCount: 1,
              },
            },
            { $sort: { sharedGenresCount: -1 } },
            { $limit: Math.max(limit * 2, 60) },
          ]);

    // 4) Merge + score + reasons
    type Suggestion = {
      _id: string;
      nome_completo: string;
      username?: string;
      email?: string;
      foto_perfil?: string;
      visibilidade_biblioteca?: string;
      generos_favoritos?: string[];
      mutualFollowingCount: number;
      sharedGenresCount: number;
      reasons: Array<'friend_of_friend' | 'same_interests'>;
      score: number;
      isFollowing: boolean;
    };

    const map = new Map<string, Suggestion>();

    const upsert = (u: any, patch: Partial<Suggestion>) => {
      const id = u._id.toString();
      const prev = map.get(id);

      const base: Suggestion = prev ?? {
        _id: id,
        nome_completo: u.nome_completo ?? '',
        username: u.username,
        foto_perfil: u.foto_perfil,
        visibilidade_biblioteca: u.visibilidade_biblioteca,
        generos_favoritos: u.generos_favoritos ?? [],
        mutualFollowingCount: 0,
        sharedGenresCount: 0,
        reasons: [],
        score: 0,
        isFollowing: false,
      };

      const reasons = Array.from(
        new Set([...(base.reasons ?? []), ...(patch.reasons ?? [])]),
      ) as any;

      const mutualFollowingCount =
        patch.mutualFollowingCount ?? base.mutualFollowingCount;
      const sharedGenresCount = patch.sharedGenresCount ?? base.sharedGenresCount;

      const next: Suggestion = {
        ...base,
        ...patch,
        mutualFollowingCount,
        sharedGenresCount,
        reasons,
        score:
          (mutualFollowingCount || 0) * 10 +
          (sharedGenresCount || 0) * 5 +
          (reasons.includes('friend_of_friend') && reasons.includes('same_interests') ? 15 : 0),
        // como excluímos quem já sigo, isso deve ser false
        isFollowing: false,
      };

      map.set(id, next);
    };

    for (const row of foaf) {
      upsert(row, {
        mutualFollowingCount: row.mutualFollowingCount ?? 0,
        reasons: ['friend_of_friend'],
      });
    }

    for (const row of interests) {
      upsert(row, {
        sharedGenresCount: row.sharedGenresCount ?? 0,
        reasons: ['same_interests'],
      });
    }

    return Array.from(map.values())
      .filter((u) => !excludedSet.has(u._id))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
}
