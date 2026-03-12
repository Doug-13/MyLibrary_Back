import { IsIn, IsOptional, IsString } from 'class-validator';

export class CreateNotificationDto {
  @IsString()
  recipient_id!: string;

  @IsString()
  user_id!: string;

  @IsOptional()
  @IsString()
  book_id?: string | null;

  @IsOptional()
  @IsString()
  challenge_id?: string | null;

  @IsString()
  messageType!: string;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsIn(['unread', 'read'])
  status?: 'unread' | 'read';

  @IsOptional()
  read_at?: Date | null;
}