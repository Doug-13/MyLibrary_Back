export class UpdateBadgeDto {
  code?: string;
  name?: string;
  description?: string;
  category?: 'identity' | 'achievement' | 'social' | 'reading';
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
  icon?: string;
  active?: boolean;
}