// src/communities/dto/create-community-post.dto.ts

import {
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CommunityPostType } from '../schemas/community-post.schema';

export class CreateCommunityPostDto {
  @IsMongoId()
  userId!: string;

  @IsEnum(CommunityPostType)
  type!: CommunityPostType;

  // Texto principal: conteúdo (text/book), pergunta (poll), comentário (progress)
  @IsString()
  @MinLength(0)
  @MaxLength(5000)
  content!: string;

  // ── Tipo: book ──────────────────────────────────────────────────────────
  @IsOptional()
  @IsMongoId()
  bookId?: string;

  // ── Tipo: poll ──────────────────────────────────────────────────────────
  // Textos das opções (mín. 2, máx. 5) — o back converte para { id, text, votes }
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  pollOptions?: string[];

  // '1d' | '3d' | '7d' | 'none'
  @IsOptional()
  @IsString()
  pollDuration?: string;

  // ── Tipo: progress ──────────────────────────────────────────────────────
  @IsOptional()
  @IsInt()
  @Min(1)
  currentPage?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  totalPages?: number;
}