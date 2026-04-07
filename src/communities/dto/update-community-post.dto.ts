import {
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateCommunityPostDto {
  @IsOptional()
  @IsString()
  @IsIn(['text', 'book', 'poll', 'progress'])
  type?: 'text' | 'book' | 'poll' | 'progress';

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  content?: string;

  @IsOptional()
  @IsString()
  bookId?: string;

  @IsOptional()
  @IsArray()
  pollOptions?: string[];

  @IsOptional()
  @IsString()
  @IsIn(['1d', '3d', '7d', 'none'])
  pollDuration?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  currentPage?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  totalPages?: number;
}