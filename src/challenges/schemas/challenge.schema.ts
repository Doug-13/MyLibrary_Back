import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ReadingChallengeDocument = HydratedDocument<ReadingChallenge>;

export enum ReadingChallengeType {
  GROUP_READING = 'group_reading',
  BOOKS_PER_MONTH = 'books_per_month',
}

export enum ReadingChallengeMode {
  COMPETITIVE = 'competitive',
  COLLABORATIVE = 'collaborative',
}

export enum ReadingChallengeStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  FINISHED = 'finished',
  CANCELLED = 'cancelled',
}

@Schema({
  timestamps: true,
  collection: 'reading_challenges',
})
export class ReadingChallenge {
  @Prop({ required: true })
  title!: string;

  @Prop()
  description?: string;

  @Prop({ required: true, enum: Object.values(ReadingChallengeType) })
  type!: ReadingChallengeType;

  @Prop({
    required: true,
    enum: Object.values(ReadingChallengeMode),
    default: ReadingChallengeMode.COMPETITIVE,
  })
  mode!: ReadingChallengeMode;

  @Prop({ default: 'private' })
  visibility!: 'private';

  @Prop({ type: Types.ObjectId, required: true, ref: 'User' })
  creatorId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Book' })
  bookId?: Types.ObjectId;

  @Prop()
  targetValue?: number;

  @Prop()
  targetUnit?: 'books' | 'pages';

  @Prop({ required: true })
  startDate!: Date;

  @Prop({ required: true })
  endDate!: Date;

  @Prop({
    enum: Object.values(ReadingChallengeStatus),
    default: ReadingChallengeStatus.ACTIVE,
  })
  status!: ReadingChallengeStatus;
}

export const ReadingChallengeSchema =
  SchemaFactory.createForClass(ReadingChallenge);