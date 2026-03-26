// src/communities/schemas/community-post-like.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CommunityPostLikeDocument = CommunityPostLike & Document;

@Schema({ timestamps: true })
export class CommunityPostLike {
  @Prop({ type: Types.ObjectId, ref: 'CommunityPost', required: true, index: true })
  postId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Community', required: true, index: true })
  communityId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  userId!: Types.ObjectId;
}

export const CommunityPostLikeSchema = SchemaFactory.createForClass(CommunityPostLike);

// Garante que cada usuário curte um post apenas uma vez
CommunityPostLikeSchema.index({ postId: 1, userId: 1 }, { unique: true });