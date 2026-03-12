import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserStatsDocument = UserStats & Document;

@Schema({ timestamps: true, collection: 'user_stats' })
export class UserStats {
  @Prop({ required: true, unique: true })
  userId!: string;

  @Prop({ default: 0 })
  totalPoints!: number;

  @Prop({ default: 0 })
  booksAdded!: number;

  @Prop({ default: 0 })
  booksCompleted!: number;

  @Prop({ default: 0 })
  pagesRead!: number;

  @Prop({ default: 0 })
  activeLoansCount!: number;

  @Prop({ default: 0 })
  completedLoansCount!: number;

  @Prop({ default: 0 })
  friendsCount!: number;

  @Prop({ default: 0 })
  challengesCompleted!: number;

  @Prop({ default: 0 })
  currentStreak!: number;

  @Prop({ default: 0 })
  longestStreak!: number;

  @Prop({ type: Date, default: null })
  lastReadingDate!: Date | null;
}

export const UserStatsSchema = SchemaFactory.createForClass(UserStats);