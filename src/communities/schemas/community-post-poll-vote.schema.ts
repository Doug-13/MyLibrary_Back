// src/communities/schemas/community-post-poll-vote.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CommunityPostPollVoteDocument = CommunityPostPollVote & Document;

@Schema({ timestamps: true })
export class CommunityPostPollVote {
  @Prop({ type: Types.ObjectId, ref: 'CommunityPost', required: true, index: true })
  postId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Community', required: true, index: true })
  communityId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true })
  userId!: Types.ObjectId;

  // ID da opção votada (corresponde ao campo `id` dentro de pollOptions)
  @Prop({ type: String, required: true })
  optionId!: string;
}

export const CommunityPostPollVoteSchema = SchemaFactory.createForClass(CommunityPostPollVote);

// Cada usuário só tem um voto por post (único — mas pode ser trocado via upsert)
CommunityPostPollVoteSchema.index({ postId: 1, userId: 1 }, { unique: true });
// Índice para listar votantes de uma opção específica
CommunityPostPollVoteSchema.index({ postId: 1, optionId: 1 });