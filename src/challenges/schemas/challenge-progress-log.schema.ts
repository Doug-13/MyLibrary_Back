import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ChallengeProgressLogDocument = HydratedDocument<ChallengeProgressLog>;

@Schema({ timestamps: true })
export class ChallengeProgressLog {
  @Prop({ type: Types.ObjectId, required: true, ref: 'Challenge' })
  challengeId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  value!: number;

  @Prop({ required: true, enum: ['book_progress', 'book_finished', 'manual'] })
  sourceType!: 'book_progress' | 'book_finished' | 'manual';

  @Prop({ type: Types.ObjectId, ref: 'Book' })
  bookId?: Types.ObjectId;
}

export const ChallengeProgressLogSchema =
  SchemaFactory.createForClass(ChallengeProgressLog);