import { ArrayMinSize, IsArray, IsMongoId } from 'class-validator';

export class InviteParticipantsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsMongoId({ each: true })
  userIds!: string[];
}