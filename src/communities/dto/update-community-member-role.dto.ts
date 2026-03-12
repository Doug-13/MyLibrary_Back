import { IsEnum } from 'class-validator';
import { CommunityMemberRole } from '../schemas/community-member.schema';

export class UpdateCommunityMemberRoleDto {
  @IsEnum(CommunityMemberRole)
  role!: CommunityMemberRole;
}