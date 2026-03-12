import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CommunityDocument = HydratedDocument<Community>;

export enum CommunityType {
  OPEN = 'open',
  CLOSED = 'closed',
  PRIVATE = 'private',
}

export enum CommunityVisibility {
  PUBLIC = 'public',
  HIDDEN = 'hidden',
}

@Schema({ timestamps: true })
export class Community {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug!: string;

  @Prop({ default: '' })
  description!: string;

  @Prop({ default: '' })
  coverImage!: string;

  @Prop({ default: '' })
  avatar!: string;

  @Prop({
    type: String,
    enum: Object.values(CommunityType),
    default: CommunityType.OPEN,
  })
  type!: CommunityType;

  @Prop({
    type: String,
    enum: Object.values(CommunityVisibility),
    default: CommunityVisibility.PUBLIC,
  })
  visibility!: CommunityVisibility;

  @Prop({ default: '' })
  category!: string;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ type: [String], default: [] })
  rules!: string[];

  @Prop({ type: [String], default: [] })
  joinQuestions!: string[];

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true, index: true })
  ownerId!: Types.ObjectId;

  @Prop({ default: 1 })
  memberCount!: number;

  @Prop({ default: 0 })
  postCount!: number;

  @Prop({ default: true })
  isActive!: boolean;
}

export const CommunitySchema = SchemaFactory.createForClass(Community);

CommunitySchema.index({
  name: 'text',
  description: 'text',
  category: 'text',
  tags: 'text',
});