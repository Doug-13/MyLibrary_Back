import { IsEnum } from 'class-validator';

export class UpdateVisibilityDto {
  @IsEnum(['public', 'private'], {
    message: 'visibility deve ser: public ou private',
  })
  visibility!: 'public' | 'private';
}