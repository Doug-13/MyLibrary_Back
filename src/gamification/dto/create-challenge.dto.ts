import { IsBoolean, IsDateString, IsIn, IsNumber, IsString } from 'class-validator';

export class CreateChallengeDto {
  @IsString()
  code!: string;

  @IsString()
  title!: string;

  @IsString()
  description!: string;

  @IsIn(['daily', 'weekly', 'monthly'])
  type!: 'daily' | 'weekly' | 'monthly';

  @IsIn(['pagesRead', 'booksCompleted', 'booksAdded', 'friendsAdded', 'loansCompleted'])
  metric!: 'pagesRead' | 'booksCompleted' | 'booksAdded' | 'friendsAdded' | 'loansCompleted';

  @IsNumber()
  goal!: number;

  @IsNumber()
  rewardXp!: number;

  @IsBoolean()
  active!: boolean;

  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;
}