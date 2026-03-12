import { IsEnum } from 'class-validator';
import { JoinRequestStatus } from '../schemas/community-join-request.schema';

export class ReviewJoinRequestDto {
  @IsEnum(JoinRequestStatus)
  status!: JoinRequestStatus;
}