import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsMongoId,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CommunityType, CommunityVisibility } from '../schemas/community.schema';

export class CreateCommunityDto {
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  name!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  description!: string;

  @IsOptional()
  @IsString()
  coverImage?: string;

  @IsOptional()
  @IsString()
  avatar?: string;

  @IsEnum(CommunityType)
  type!: CommunityType;

  @IsOptional()
  @IsEnum(CommunityVisibility)
  visibility?: CommunityVisibility;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsArray()
  tags?: string[];

  @IsOptional()
  @IsArray()
  rules?: string[];

  @IsOptional()
  @IsArray()
  joinQuestions?: string[];

  @IsMongoId()
  ownerId?: string;
}