import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export enum ChallengePostType {
  SYSTEM     = 'system',
  REVIEW     = 'review',
  COMMENTARY = 'commentary',
  PROGRESS   = 'progress',
}

export class CreateChallengePostDto {
  @IsString()
  content!: string;

  @IsOptional()
  @IsEnum(ChallengePostType)
  type?: ChallengePostType;

  // Obrigatório quando type === 'progress'. Ignorado nos demais tipos.
  @IsOptional()
  @IsNumber()
  @Min(1)
  progressValue?: number;
}