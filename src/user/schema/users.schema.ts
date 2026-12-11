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
// import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
// import { Document } from 'mongoose';

// @Schema({ timestamps: { createdAt: 'data_cadastro', updatedAt: 'data_atualizacao' } })
// export class Users extends Document {
//   @Prop({ required: true })
//   nome_completo!: string;

//   @Prop() username!: string;

//   @Prop({ required: true, unique: true, index: true })   // ⬅️ único + index
//   idFirebase!: string;

//   @Prop({ required: true, lowercase: true, index: true })
//   email!: string;

//   @Prop() sobremim!: string;
//   @Prop() telefone!: string;
//   @Prop() foto_perfil!: string;
//   @Prop() endereco!: string;
//   @Prop() data_nascimento!: string;

//   @Prop({ default: 'private' })
//   visibilidade_biblioteca!: string;

//   @Prop([String]) generos_favoritos!: string[];
//   @Prop() cod_usuario!: string;

//   // timestamps já cobrem data_cadastro, mas se quiser manter:
//   // @Prop({ default: Date.now })
//   // data_cadastro!: Date;

//   @Prop() expoPushToken!: string;
// }
// export const UserSchema = SchemaFactory.createForClass(Users);
// export type UserDocument = Users & Document;


// src/users/schema/users.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ _id: false })
export class NotificationPrefs {
  @Prop({ default: true }) push!: boolean;             // notificações push no app
  @Prop({ default: false }) email!: boolean;           // notificações por e-mail
  @Prop({ default: true }) loanRequests!: boolean;     // pedidos de empréstimo
  @Prop({ default: true }) returns!: boolean;          // devoluções
  @Prop({ default: true }) friends!: boolean;          // eventos sociais/amizades
}
export const NotificationPrefsSchema = SchemaFactory.createForClass(NotificationPrefs);

@Schema({ timestamps: { createdAt: 'data_cadastro', updatedAt: 'data_atualizacao' } })
export class Users extends Document {
  @Prop({ required: true }) nome_completo!: string;
  @Prop() username!: string;

  @Prop({ required: true, unique: true, index: true })
  idFirebase!: string;

  @Prop({ required: true, lowercase: true, index: true })
  email!: string;

  @Prop() sobremim!: string;
  @Prop() telefone!: string;
  @Prop() foto_perfil!: string;
  @Prop() endereco!: string;
  @Prop() data_nascimento!: string;

  @Prop({ default: 'private' })
  visibilidade_biblioteca!: 'public' | 'friends' | 'private';

  @Prop([String]) generos_favoritos!: string[];
  @Prop() cod_usuario!: string;

  @Prop() expoPushToken!: string;

  // 🔽 NOVOS CAMPOS
  @Prop({ type: NotificationPrefsSchema, default: () => ({}) })
  notifications!: NotificationPrefs;

  @Prop({ type: String, enum: ['light', 'dark', 'system'], default: 'system' })
  theme!: 'light' | 'dark' | 'system';

  @Prop({ type: String, enum: ['pt-BR', 'en-US'], default: 'pt-BR' })
  language!: 'pt-BR' | 'en-US';
}

export const UserSchema = SchemaFactory.createForClass(Users);
export type UserDocument = Users & Document;
