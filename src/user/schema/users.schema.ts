import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ _id: false })
export class NotificationPrefs {
  @Prop({ default: true }) push!: boolean;
  @Prop({ default: false }) email!: boolean;
  @Prop({ default: true }) loanRequests!: boolean;
  @Prop({ default: true }) returns!: boolean;
  @Prop({ default: true }) friends!: boolean;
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

  // ✅ REMOVIDO O DEFAULT - será definido no upsert
  @Prop({ 
    type: String,
    enum: ['public', 'friends', 'private']
  })
  visibilidade_biblioteca!: 'public' | 'friends' | 'private';

  @Prop({ type: [String], default: [] })
  generos_favoritos!: string[];
  
  @Prop() cod_usuario!: string;
  @Prop() expoPushToken!: string;

  // Novos campos
  @Prop({ type: NotificationPrefsSchema, default: () => ({}) })
  notifications!: NotificationPrefs;

  @Prop({ type: String, enum: ['light', 'dark', 'system'], default: 'system' })
  theme!: 'light' | 'dark' | 'system';

  @Prop({ type: String, enum: ['pt-BR', 'en-US'], default: 'pt-BR' })
  language!: 'pt-BR' | 'en-US';
}

export const UserSchema = SchemaFactory.createForClass(Users);
export type UserDocument = Users & Document;