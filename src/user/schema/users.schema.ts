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

  @Prop({ type: String, enum: ['pt-BR', 'en-US', 'es-ES'], default: 'pt-BR' })
  language!: 'pt-BR' | 'en-US' | 'es-ES';

  // ====== Convites (indique um amigo) ======
  @Prop({ type: String, unique: true, sparse: true, index: true })
  referral_code?: string;

  /** Mongo _id de quem convidou. */
  @Prop({ type: String, default: null })
  referred_by?: string | null;

  @Prop({ type: Date, default: null })
  referred_at?: Date | null;

  @Prop({ default: 0 })
  referral_count!: number;

  // ====== Meta anual de leitura ======
  @Prop({ type: Object, default: null })
  reading_goal?: { year: number; target: number } | null;

  // ====== Controle dos pushes de reengajamento ======
  @Prop({ type: Object, default: () => ({}) })
  engagement?: {
    last_push_at?: Date;
    last_push_type?: string;
    sent?: Record<string, Date>;
  };

  // ====== Cache das indicações ======
  // Antes estes campos não existiam no schema e o Mongoose descartava o cache
  // no save(): toda abertura da Home ia ao Google Books (e batia no limite 429).
  @Prop({ type: Object, default: undefined })
  ai_profile?: any;

  @Prop({ type: Object, default: undefined })
  recommendations_cache?: any;

  @Prop({ type: Object, default: undefined })
  missing_cache?: any;
}

export const UserSchema = SchemaFactory.createForClass(Users);
export type UserDocument = Users & Document;