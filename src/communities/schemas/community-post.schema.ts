// src/communities/schemas/community-post.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CommunityPostDocument = HydratedDocument<CommunityPost>;

export enum CommunityPostType {
  TEXT     = 'text',
  BOOK     = 'book',
  POLL     = 'poll',
  PROGRESS = 'progress',
}

@Schema({ timestamps: true })
export class CommunityPost {
  @Prop({ type: Types.ObjectId, ref: 'Community', required: true, index: true })
  communityId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true, index: true })
  authorId!: Types.ObjectId;

  @Prop({
    type: String,
    enum: Object.values(CommunityPostType),
    default: CommunityPostType.TEXT,
  })
  type!: CommunityPostType;

  @Prop({ required: true, trim: true })
  content!: string;

  @Prop({ type: Types.ObjectId, ref: 'Book', default: null })
  bookId?: Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  likesCount!: number;

  @Prop({ type: Number, default: 0 })
  commentsCount!: number;

  @Prop({ default: true })
  isActive!: boolean;
}

export const CommunityPostSchema = SchemaFactory.createForClass(CommunityPost);
CommunityPostSchema.index({ communityId: 1, createdAt: -1 });