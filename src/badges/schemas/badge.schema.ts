import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type BadgeDocument = Badge & Document;

@Schema({
  timestamps: true,
  collection: 'badges',
})
export class Badge {
  @Prop({ required: true, unique: true, index: true })
  code!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({
    required: true,
    enum: ['identity', 'achievement', 'social', 'reading'],
    index: true,
  })
  category!: 'identity' | 'achievement' | 'social' | 'reading';

  @Prop({
    required: true,
    enum: ['common', 'rare', 'epic', 'legendary'],
    default: 'common',
    index: true,
  })
  rarity!: 'common' | 'rare' | 'epic' | 'legendary';

  @Prop({ default: '', trim: true })
  icon!: string;

  @Prop({ default: true, index: true })
  active!: boolean;
}

export const BadgeSchema = SchemaFactory.createForClass(Badge);