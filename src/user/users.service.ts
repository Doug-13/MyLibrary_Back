import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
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
  constructor(@InjectModel(Users.name) private userModel: Model<UserDocument>) { }

  async findAll() {
    return this.userModel.find().exec();
  }

  // Retorna um "resumo mapeado" por _id
  async findById(id: string) {
    const user = await this.userModel.findById(id).exec();
    if (!user) throw new NotFoundException(`User with ID ${id} not found`);
    return {
      id: user._id,
      name: user.nome_completo,
      bio: user.sobremim,
      preferences: user.generos_favoritos,
      photos: user.foto_perfil,
      visibility: user.visibilidade_biblioteca,
    };
  }

  // ===== Bruto por _id =====
  async findByIdRaw(id: string) {
    const user = await this.userModel.findById(id).exec();
    if (!user) throw new NotFoundException(`User with ID ${id} not found`);
    return user;
  }

  async findByFirebaseId(idFirebase: string) {
    return this.userModel.findOne({ idFirebase }).exec();
  }

  async findByFirebaseIdOrThrow(idFirebase: string) {
    const user = await this.findByFirebaseId(idFirebase);
    if (!user) throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
    return user;
  }

  async findFirst30Users(): Promise<Users[]> {
    return this.userModel.find().limit(30).exec();
  }

  // ================================================================
  // registerUser: usado pelo controller POST /users/register
  // Se já existir retorna o existente; se não existir cria novo.
  // ================================================================
  async registerUser(dto: CreateUserDTO) {
    if (!dto?.idFirebase) throw new NotFoundException('idFirebase é obrigatório');

    const exists = await this.findByFirebaseId(dto.idFirebase);
    if (exists) {
      // Retorna o existente para evitar erro de duplicidade quando frontend reenviar
      return exists;
    }

    // Cria com valores padrão onde apropriado
    const toCreate: Partial<CreateUserDTO> = {
      ...dto,
      visibilidade_biblioteca: dto.visibilidade_biblioteca ?? LibraryVisibility.FRIENDS,
      generos_favoritos: dto.generos_favoritos ?? [],
      sobremim: dto.sobremim ?? '',
      telefone: dto.telefone ?? '',
      notifications: dto.notifications ?? {},
      theme: dto.theme ?? ThemePref.SYSTEM,
      language: dto.language ?? LanguagePref.PT_BR,
    };

    const newUser = new this.userModel(toCreate);
    return newUser.save();
  }

  // ================================================================
  // create básico (internal)
  // ================================================================
  async create(dto: CreateUserDTO) {
    const newUser = new this.userModel(dto);
    return newUser.save();
  }

  // ================================================================
  // create com proteção (evita duplicata por idFirebase)
  // ================================================================
  async createStrict(dto: CreateUserDTO) {
    const exists = await this.findByFirebaseId(dto.idFirebase);
    if (exists) throw new ConflictException('idFirebase já cadastrado');

    try {
      return await this.create(dto);
    } catch (e: any) {
      if (e?.code === 11000) throw new ConflictException('idFirebase duplicado');
      throw e;
    }
  }

  // ================================================================
  // UPSERT: usado no Google Login (mantive upsertByFirebase por compat)
  // ================================================================
async upsertByFirebase(dto: Partial<CreateUserDTO>) {
  const { idFirebase, nome_completo, email, foto_perfil } = dto;

  if (!idFirebase || !nome_completo || !email) {
    throw new NotFoundException('Campos obrigatórios: idFirebase, nome_completo, email');
  }

  console.log('🔍 [upsertByFirebase] Iniciando para:', idFirebase);

  // ✅ Campos que SEMPRE atualizam (mesmo em logins subsequentes)
  const setFields: any = {
    nome_completo,
    email,
  };

  // Foto só atualiza se vier preenchida
  if (foto_perfil) {
    setFields.foto_perfil = foto_perfil;
  }

  // ✅ Campos que SÓ são definidos na PRIMEIRA vez (insert)
  const setOnInsertFields: any = {
    idFirebase, // Redundante mas seguro
    visibilidade_biblioteca: LibraryVisibility.FRIENDS,
    generos_favoritos: [],
    sobremim: '',
    telefone: '',
    notifications: {
      push: true,
      email: true,
      loanRequests: true,
      returns: true,
      friends: true,
    },
    theme: ThemePref.SYSTEM,
    language: LanguagePref.PT_BR,
    data_cadastro: new Date(),
  };

  // ⚠️ IMPORTANTE: NÃO inclua campos do $setOnInsert no $set
  const update = {
    $set: setFields,
    $setOnInsert: setOnInsertFields,
  };

  console.log('📝 Update object:', JSON.stringify(update, null, 2));

  try {
    const user = await this.userModel.findOneAndUpdate(
      { idFirebase },
      update,
      { 
        upsert: true, 
        new: true, 
        setDefaultsOnInsert: true,
        runValidators: true,
      },
    ).exec();

    console.log('✅ Usuário Google salvo/atualizado:', user._id);
    return user;

  } catch (e: any) {
    console.error('❌ Erro no upsertByFirebase:', e);
    
    // Tratamento de duplicidade
    if (e?.code === 11000) {
      const existing = await this.findByFirebaseId(idFirebase);
      if (existing) {
        console.log('⚠️ Usuário já existe, retornando existente');
        return existing;
      }
    }
    throw e;
  }
}

  // ================================================================
  // Preferências por idFirebase (com correção de tipagem notifications)
  // ================================================================
  async updatePrefs(idFirebase: string, dto: Partial<UpdateUserPrefsDTO>) {
  const user = await this.findByFirebaseId(idFirebase);
  if (!user) {
    throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
  }

  const $set: any = {};

  // ✅ Só adiciona se estiver definido no DTO
  if (dto.theme !== undefined) {
    $set.theme = dto.theme;
  }
  if (dto.language !== undefined) {
    $set.language = dto.language;
  }
  if (dto.visibilidade_biblioteca !== undefined) {
    $set.visibilidade_biblioteca = dto.visibilidade_biblioteca;
  }

  // Notificações: atualiza campo por campo
  if (dto.notifications) {
    const notif = dto.notifications;
    const keys = Object.keys(notif) as Array<keyof NotificationsDTO>;
    
    for (const key of keys) {
      if (notif[key] !== undefined) {
        $set[`notifications.${key}`] = notif[key];
      }
    }
  }

  console.log('🔄 Atualizando preferências:', idFirebase, $set);

  return this.userModel.findOneAndUpdate(
    { idFirebase },
    { $set },
    { new: true, runValidators: true },
  ).exec();
}

  // ================================================================
  // Atualização geral por idFirebase
  // ================================================================
  async update(idFirebase: string, dto: Partial<CreateUserDTO>) {
    const user = await this.findByFirebaseId(idFirebase);
    if (!user) throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);

    return this.userModel.findOneAndUpdate(
      { idFirebase },
      dto,
      { new: true },
    ).exec();
  }

  // ================================================================
  // Atualizações por Mongo _id
  // ================================================================
  async updateById(userId: string, dto: Partial<CreateUserDTO>) {
    const exists = await this.userModel.exists({ _id: userId });
    if (!exists) throw new NotFoundException(`User with ID ${userId} not found`);

    return this.userModel.findByIdAndUpdate(userId, dto, { new: true }).exec();
  }

  async updatePrefsById(userId: string, dto: Partial<UpdateUserPrefsDTO>) {
    const exists = await this.userModel.exists({ _id: userId });
    if (!exists) throw new NotFoundException(`User with ID ${userId} not found`);

    const $set: any = {};

    if (dto.theme !== undefined) $set.theme = dto.theme;
    if (dto.language !== undefined) $set.language = dto.language;
    if (dto.visibilidade_biblioteca !== undefined) {
      $set.visibilidade_biblioteca = dto.visibilidade_biblioteca;
    }

    if (dto.notifications) {
      const notif = dto.notifications;
      for (const key of Object.keys(notif) as Array<keyof NotificationsDTO>) {
        $set[`notifications.${key}`] = notif[key] ?? undefined;
      }
    }

    return this.userModel.findByIdAndUpdate(userId, { $set }, { new: true }).exec();
  }

  // ================================================================
  // Remoção por _id
  // ================================================================
  async remove(id: string) {
    const result = await this.userModel.findByIdAndDelete(id).exec();
    if (!result) throw new NotFoundException(`User with ID ${id} not found`);
    return result;
  }
}
