// import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
// import { Document } from 'mongoose';

// @Schema()
// export class Users extends Document {
//   @Prop({ required: true })
//   nome_completo!: string;

//   @Prop()
//   username!: string;

//   @Prop({ required: true })
//   idFirebase!: string;

//   @Prop({ required: true })
//   email!: string;

//   @Prop()
//   sobremim!: string;

//   @Prop()
//   telefone!: string;

//   @Prop()
//   foto_perfil!: string;

//   @Prop()
//   endereco!: string;

//   @Prop()
//   data_nascimento!: string;

//   @Prop({ default: 'private' })
//   visibilidade_biblioteca!: string;

//   @Prop([String])
//   generos_favoritos!: string[];

//   @Prop()
//   cod_usuario!: string;

//   @Prop({ default: Date.now })
//   data_cadastro!: Date;

//   @Prop()
//   expoPushToken!: string;
// }
// export const UserSchema = SchemaFactory.createForClass(Users);
// export type UserDocument = Users & Document;


// users/schema/users.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: { createdAt: 'data_cadastro', updatedAt: 'data_atualizacao' } })
export class Users extends Document {
  @Prop({ required: true })
  nome_completo!: string;

  @Prop() username!: string;

  @Prop({ required: true, unique: true, index: true })   // ⬅️ único + index
  idFirebase!: string;

  @Prop({ required: true, lowercase: true, index: true })
  email!: string;

  @Prop() sobremim!: string;
  @Prop() telefone!: string;
  @Prop() foto_perfil!: string;
  @Prop() endereco!: string;
  @Prop() data_nascimento!: string;

  @Prop({ default: 'private' })
  visibilidade_biblioteca!: string;

  @Prop([String]) generos_favoritos!: string[];
  @Prop() cod_usuario!: string;

  // timestamps já cobrem data_cadastro, mas se quiser manter:
  // @Prop({ default: Date.now })
  // data_cadastro!: Date;

  @Prop() expoPushToken!: string;
}
export const UserSchema = SchemaFactory.createForClass(Users);
export type UserDocument = Users & Document;
