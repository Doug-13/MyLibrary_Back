import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery } from 'mongoose';
import {
  CreateUserDTO,
  UpdateUserPrefsDTO,
  LibraryVisibility,
  ThemePref,
  LanguagePref,
  NotificationsDTO,
} from './dto/users.dto';

import { Users, UserDocument } from './schema/users.schema';

@Injectable()
export class UserService {
  constructor(
    @InjectModel(Users.name) private userModel: Model<UserDocument>,
  ) { }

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
      .select('_id idFirebase nome_completo username email foto_perfil')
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
      ...(dto.nome_completo !== undefined ? { nome_completo: dto.nome_completo } : {}),
      ...(dto.email !== undefined ? { email: dto.email } : {}),
      ...(dto.foto_perfil !== undefined ? { foto_perfil: dto.foto_perfil } : {}),
      // Se você quiser permitir atualizar theme/language via Google:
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
      .findOneAndUpdate(
        { idFirebase },
        { $set: dto },
        { new: true },
      )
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
      // você pode setar o objeto inteiro
      set['notifications'] = dto.notifications;
      // ou usar dot-notation se preferir granular
      // set['notifications.push'] = dto.notifications.push;
      // ...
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
      .findByIdAndUpdate(userId, { $set: dto }, { new: true })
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
}
