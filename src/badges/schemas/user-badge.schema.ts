import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserBadgeDocument = UserBadge & Document;

@Schema({
  timestamps: true,
  collection: 'user_badges',
})
export class UserBadge {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true, index: true })
  badgeCode!: string;

  @Prop({ default: 1, min: 1 })
  level!: number;

  @Prop({ type: Date, default: Date.now, index: true })
  earnedAt!: Date;

  @Prop({ default: 0, index: true })
  featuredScore!: number;

  @Prop({ default: false, index: true })
  isPrimary!: boolean;
}

export const UserBadgeSchema = SchemaFactory.createForClass(UserBadge);

UserBadgeSchema.index({ userId: 1, badgeCode: 1 }, { unique: true });