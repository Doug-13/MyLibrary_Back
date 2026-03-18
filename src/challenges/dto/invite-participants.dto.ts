// invite-participants.dto.ts
import { ArrayMinSize, IsArray, IsMongoId, IsOptional, IsString } from 'class-validator';

export class InviteParticipantsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsMongoId({ each: true })
  userIds!: string[];

  @IsOptional()
  @IsString()
  userId?: string;
}