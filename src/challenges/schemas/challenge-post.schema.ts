import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ChallengePostDocument = HydratedDocument<ChallengePost>;

export enum ChallengePostType {
  SYSTEM = 'system',
  REVIEW = 'review',
  COMMENTARY = 'commentary',
  PROGRESS = 'progress',
}

@Schema({ timestamps: true })
export class ChallengePost {
  @Prop({ type: Types.ObjectId, required: true, ref: 'Challenge' })
  challengeId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users' })
  userId?: Types.ObjectId;

  @Prop({ required: true, enum: Object.values(ChallengePostType) })
  type!: ChallengePostType;

  @Prop({ required: true })
  content!: string;

  // Campo adicionado: armazena o valor de progresso para posts do tipo 'progress'
  @Prop({ type: Number, default: null })
  progressValue?: number | null;

  @Prop({ type: Object })
  metadata?: Record<string, any>;
}

export const ChallengePostSchema = SchemaFactory.createForClass(ChallengePost);