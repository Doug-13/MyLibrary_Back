import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum ChallengePostType {
  SYSTEM = 'system',
  REVIEW = 'review',
  COMMENTARY = 'commentary',
  PROGRESS = 'progress',
}

export class CreateChallengePostDto {
  @IsString()
  content!: string;

  @IsOptional()
  @IsEnum(ChallengePostType)
  type?: ChallengePostType;
}