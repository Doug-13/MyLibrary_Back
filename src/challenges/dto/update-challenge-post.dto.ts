import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateChallengePostDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  content!: string;

  @IsOptional()
  @IsString()
  userId?: string;
}