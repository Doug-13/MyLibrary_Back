// // users/users.service.ts
// import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
// import { InjectModel } from '@nestjs/mongoose';
// import { Model } from 'mongoose';
// import { CreateUserDTO } from './dto/users.dto';
// import { Users, UserDocument } from './schema/users.schema';

// @Injectable()
// export class UserService {
//   constructor(@InjectModel(Users.name) private userModel: Model<UserDocument>) {}

//   async findAll() {
//     return this.userModel.find().exec();
//   }

//   async findById(id: string) {
//     const user = await this.userModel.findById(id).exec();
//     if (!user) throw new NotFoundException(`User with ID ${id} not found`);
//     return {
//       id: user._id,
//       name: user.nome_completo,
//       bio: user.sobremim,
//       preferences: user.generos_favoritos,
//       photos: user.foto_perfil,
//       visibility: user.visibilidade_biblioteca,
//     };
//   }

//   async findByFirebaseId(idFirebase: string) {
//     return this.userModel.findOne({ idFirebase }).exec();
//   }

//   async findByFirebaseIdOrThrow(idFirebase: string) {
//     const user = await this.findByFirebaseId(idFirebase);
//     if (!user) throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
//     return user;
//   }

//   async findFirst30Users(): Promise<Users[]> {
//     return this.userModel.find().limit(30).exec();
//   }

//   /**
//    * create estrito: falha se já existir (útil para rotas administrativas).
//    */
//   async create(dto: CreateUserDTO) {
//     const newUser = new this.userModel(dto);
//     return newUser.save();
//   }

//   /**
//    * create com proteção: se já existir o idFirebase, lança 409.
//    * Use essa no POST /users se quiser evitar duplicata por contrato.
//    */
//   async createStrict(dto: CreateUserDTO) {
//     const exists = await this.findByFirebaseId(dto.idFirebase);
//     if (exists) throw new ConflictException('idFirebase já cadastrado');
//     try {
//       return await this.create(dto);
//     } catch (e: any) {
//       if (e?.code === 11000) throw new ConflictException('idFirebase duplicado');
//       throw e;
//     }
//   }

//   /**
//    * upsert idempotente para login: cria se não existe, atualiza se existe.
//    */
//   async upsertByFirebase(dto: Partial<CreateUserDTO>) {
//     const { idFirebase, nome_completo, email, foto_perfil } = dto;
//     if (!idFirebase || !nome_completo || !email) {
//       throw new NotFoundException('Campos obrigatórios: idFirebase, nome_completo, email');
//     }

//     const update = {
//       $setOnInsert: {
//         idFirebase,
//         visibilidade_biblioteca: dto.visibilidade_biblioteca ?? 'friends',
//         generos_favoritos: dto.generos_favoritos ?? [],
//         sobremim: dto.sobremim ?? '',
//         telefone: dto.telefone ?? '',
//       },
//       $set: {
//         nome_completo,
//         email,
//         foto_perfil: foto_perfil ?? null,
//       },
//     };

//     try {
//       const doc = await this.userModel
//         .findOneAndUpdate({ idFirebase }, update, { upsert: true, new: true })
//         .exec();
//       return doc;
//     } catch (e: any) {
//       if (e?.code === 11000) {
//         // corrida + índice único: retorna o existente
//         const existing = await this.findByFirebaseId(idFirebase);
//         if (existing) return existing;
//       }
//       throw e;
//     }
//   }

//   async update(idFirebase: string, dto: Partial<CreateUserDTO>) {
//     const user = await this.findByFirebaseId(idFirebase);
//     if (!user) throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
//     return this.userModel.findOneAndUpdate({ idFirebase }, dto, { new: true }).exec();
//   }

//   async remove(id: string) {
//     const result = await this.userModel.findByIdAndDelete(id).exec();
//     if (!result) throw new NotFoundException(`User with ID ${id} not found`);
//   }
// }


// users/users.service.ts
import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateUserDTO } from './dto/users.dto';
import { Users, UserDocument } from './schema/users.schema';
import type { UpdateUserPrefsDTO } from './dto/users.dto';

@Injectable()
export class UserService {
  constructor(@InjectModel(Users.name) private userModel: Model<UserDocument>) { }

  async findAll() {
    return this.userModel.find().exec();
  }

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

  /**
   * create estrito: falha se já existir (útil para rotas administrativas).
   */
  async create(dto: CreateUserDTO) {
    const newUser = new this.userModel(dto);
    return newUser.save();
  }

  /**
   * create com proteção: se já existir o idFirebase, lança 409.
   * Use essa no POST /users se quiser evitar duplicata por contrato.
   */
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

  /**
   * upsert idempotente para login: cria se não existe, atualiza se existe.
   */
  async upsertByFirebase(dto: Partial<CreateUserDTO>) {
    const { idFirebase, nome_completo, email, foto_perfil } = dto;
    if (!idFirebase || !nome_completo || !email) {
      throw new NotFoundException('Campos obrigatórios: idFirebase, nome_completo, email');
    }

    const update: any = {
      $setOnInsert: {
        idFirebase,
        visibilidade_biblioteca: dto.visibilidade_biblioteca ?? 'friends',
        generos_favoritos: dto.generos_favoritos ?? [],
        sobremim: dto.sobremim ?? '',
        telefone: dto.telefone ?? '',
        notifications: dto.notifications ?? {},       // usa defaults do schema
        theme: dto.theme ?? 'system',
        language: dto.language ?? 'pt-BR',
      },
      $set: {
        nome_completo,
        email,
        foto_perfil: foto_perfil ?? null,
        // permite atualizar preferências no login
        ...(dto.notifications && { notifications: dto.notifications }),
        ...(dto.theme && { theme: dto.theme }),
        ...(dto.language && { language: dto.language }),
        ...(dto.visibilidade_biblioteca && { visibilidade_biblioteca: dto.visibilidade_biblioteca }),
      },
    };

    try {
      return await this.userModel.findOneAndUpdate({ idFirebase }, update, { upsert: true, new: true }).exec();
    } catch (e: any) {
      if (e?.code === 11000) {
        const existing = await this.findByFirebaseId(idFirebase);
        if (existing) return existing;
      }
      throw e;
    }
  }

  async updatePrefs(idFirebase: string, dto: Partial<UpdateUserPrefsDTO>) {
    const user = await this.findByFirebaseId(idFirebase);
    if (!user) throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);

    const $set: any = {};
    if (dto.theme) $set.theme = dto.theme;
    if (dto.language) $set.language = dto.language;
    if (dto.visibilidade_biblioteca) $set.visibilidade_biblioteca = dto.visibilidade_biblioteca;
    if (dto.notifications) {
      for (const k of Object.keys(dto.notifications)) {
        $set[`notifications.${k}`] = (dto.notifications as any)[k];
      }
    }

    return this.userModel.findOneAndUpdate({ idFirebase }, { $set }, { new: true }).exec();
  }

  async update(idFirebase: string, dto: Partial<CreateUserDTO>) {
    const user = await this.findByFirebaseId(idFirebase);
    if (!user) throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
    return this.userModel.findOneAndUpdate({ idFirebase }, dto, { new: true }).exec();
  }

  async remove(id: string) {
    const result = await this.userModel.findByIdAndDelete(id).exec();
    if (!result) throw new NotFoundException(`User with ID ${id} not found`);
  }
}


