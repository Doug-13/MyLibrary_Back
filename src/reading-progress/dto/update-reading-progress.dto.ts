import {
  IsInt,
  IsOptional,
  IsString,
  Min,
  IsIn,
  IsDateString,
} from 'class-validator';

export class UpdateReadingProgressDto {
  @IsInt()
  @Min(0)
  currentPage!: number;

  @IsOptional()
  @IsString()
  @IsIn(['lido', 'lendo', 'não lido'])
  status?: string;

  @IsOptional()
  @IsString()
  readingComment?: string;

  @IsOptional()
  @IsDateString()
  readingStartDate?: string;

  @IsOptional()
  @IsDateString()
  readingEndDate?: string;

  @IsOptional()
  @IsString()
  review?: string;
}