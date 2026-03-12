import { IsEnum, IsMongoId, IsOptional, IsString, MinLength } from 'class-validator';
import { CommunityPostType } from '../schemas/community-post.schema';

export class CreateCommunityPostDto {
  @IsMongoId()
  userId!: string;

  @IsEnum(CommunityPostType)
  type!: CommunityPostType;

  @IsString()
  @MinLength(1)
  content!: string;

  @IsOptional()
  @IsMongoId()
  bookId?: string;
}