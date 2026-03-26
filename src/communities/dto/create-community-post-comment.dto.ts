// src/communities/dto/create-community-post-comment.dto.ts

import { IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCommunityPostCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content!: string;

  // ID do comentário pai (para replies)
  @IsOptional()
  @IsMongoId()
  parentId?: string;

  // fallback sem JWT
  @IsOptional()
  @IsString()
  userId?: string;
}