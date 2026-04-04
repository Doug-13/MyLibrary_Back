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

// Sub-documento de cada opção de enquete
export class PollOption {
  id!: string;    // 'a' | 'b' | 'c' | 'd' | 'e'
  text!: string;
  votes!: number;
}

@Schema({ timestamps: true })
export class CommunityPost {
  @Prop({ type: Types.ObjectId, ref: 'Community', required: true, index: true })
  communityId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true, index: true })
  authorId!: Types.ObjectId;

  @Prop({
    type:    String,
    enum:    Object.values(CommunityPostType),
    default: CommunityPostType.TEXT,
  })
  type!: CommunityPostType;

  // Texto: reflexão (text/book), pergunta (poll), comentário opcional (progress)
  @Prop({ trim: true, default: '' })
  content!: string;

  // ── Tipo: book ────────────────────────────────────────────────────────────
  @Prop({ type: Types.ObjectId, ref: 'Book', default: null })
  bookId?: Types.ObjectId;

  // ── Tipo: poll ────────────────────────────────────────────────────────────
  // Cada opção: { id: 'a', text: 'Texto da opção', votes: 0 }
  @Prop({
    type: [
      {
        id:    { type: String, required: true },
        text:  { type: String, required: true },
        votes: { type: Number, default: 0 },
      },
    ],
    default: undefined,
  })
  pollOptions?: PollOption[];

  // Duração configurada pelo autor: '1d' | '3d' | '7d' | 'none'
  @Prop({ type: String, default: null })
  pollDuration?: string;

  // Data calculada de encerramento da enquete (null = sem prazo)
  @Prop({ type: Date, default: null })
  pollEndsAt?: Date | null;

  // ── Tipo: progress ────────────────────────────────────────────────────────
  @Prop({ type: Number, default: null })
  currentPage?: number;

  @Prop({ type: Number, default: null })
  totalPages?: number;

  // ── Contadores gerais ─────────────────────────────────────────────────────
  @Prop({ type: Number, default: 0 })
  likesCount!: number;

  @Prop({ type: Number, default: 0 })
  commentsCount!: number;

  @Prop({ default: true })
  isActive!: boolean;
}

export const CommunityPostSchema = SchemaFactory.createForClass(CommunityPost);
CommunityPostSchema.index({ communityId: 1, createdAt: -1 });