import { IsIn, IsMongoId, IsOptional, IsString } from 'class-validator';

const POLL_OPTION_IDS = ['a', 'b', 'c', 'd', 'e'] as const;

export class VotePollDto {
  @IsString()
  @IsIn(POLL_OPTION_IDS, {
    message: 'optionId inválido. Use a, b, c, d ou e.',
  })
  optionId!: string;

  @IsOptional()
  @IsMongoId()
  userId?: string;
}