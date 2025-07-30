import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateUserDTO } from './dto/users.dto';
import { Users } from './schema/users.schema';

@Injectable()
export class UserService {
  constructor(@InjectModel(Users.name) private userModel: Model<Users>) { }

  async findAll() {
    return this.userModel.find().exec();
  }

  async findById(id: string) {
    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return {
      id: user._id,
      name: user.nome_completo,
      bio: user.sobremim, // Exemplo de campo "sobre mim"
      preferences: user.generos_favoritos, // Preferências do usuário
      photos: user.foto_perfil, // Fotos do usuário
      visibility: user.visibilidade_biblioteca,
      // Adicione outros campos conforme necessário
    };
  }


  async findByFirebaseId(idFirebase: string) {
    const user = await this.userModel.findOne({ idFirebase }).exec();
    if (!user) {
      throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
    }
    return user;
  }


  // async findByFirebaseId(idFirebase: string) {
  //   const user = await this.userModel.findOne({ idFirebase }).exec();
  //   if (!user) {
  //     throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
  //   }
  //   return user;
  // }

  async findFirst30Users(): Promise<Users[]> {
    return this.userModel.find().limit(30).exec();
  }

  async create(createUserDTO: CreateUserDTO) {
    const newUser = new this.userModel(createUserDTO);
    return newUser.save();
  }

  async update(idFirebase: string, updateUserDTO: Partial<CreateUserDTO>) {
    const user = await this.findByFirebaseId(idFirebase);
    if (!user) {
      throw new NotFoundException(`User with Firebase ID ${idFirebase} not found`);
    }
    return this.userModel
      .findOneAndUpdate({ idFirebase }, updateUserDTO, { new: true })
      .exec();
  }

  async remove(id: string) {
    const result = await this.userModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
  }
}
