export class RegisterTokenDto {
  user_id!: string;
  token!: string;
  platform!: 'android' | 'ios';
}
