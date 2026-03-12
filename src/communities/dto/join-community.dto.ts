import { IsArray, IsOptional, IsString } from 'class-validator';

export class JoinCommunityDto {
  @IsOptional()
  @IsArray()
  answers?: string[];

  @IsOptional()
  @IsString()
  inviteCode?: string;
}