export class CreateUserBadgeDto {
  userId!: string;
  badgeCode!: string;
  level?: number;
  featuredScore?: number;
  isPrimary?: boolean;
  earnedAt?: Date;
}