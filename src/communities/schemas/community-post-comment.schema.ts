// src/communities/schemas/community-post-comment.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CommunityPostCommentDocument = CommunityPostComment & Document;

@Schema({ timestamps: true })
export class CommunityPostComment {
  @Prop({ type: Types.ObjectId, ref: 'CommunityPost', required: true, index: true })
  postId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Community', required: true, index: true })
  communityId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  authorId!: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true, maxlength: 1000 })
  content!: string;

  // Suporte a respostas (reply) — opcional
  @Prop({ type: Types.ObjectId, ref: 'CommunityPostComment', default: null })
  parentId!: Types.ObjectId | null;

  @Prop({ type: Boolean, default: true })
  isActive!: boolean;
}

export const CommunityPostCommentSchema = SchemaFactory.createForClass(CommunityPostComment);
CommunityPostCommentSchema.index({ postId: 1, createdAt: -1 });