import { IsDateString, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';

export enum ChallengeType {
  GROUP_READING = 'group_reading',
  BOOKS_PER_MONTH = 'books_per_month',
}

export enum ChallengeMode {
  COMPETITIVE = 'competitive',
  COLLABORATIVE = 'collaborative',
}

export class CreateChallengeDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(ChallengeType)
  type!: ChallengeType;

  @IsOptional()
  @IsEnum(ChallengeMode)
  mode?: ChallengeMode;

  @IsOptional()
  @IsString()
  bookId?: string;

  @IsOptional()
  @IsNumber()
  targetValue?: number;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;
}