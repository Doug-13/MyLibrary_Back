export class CreateNotificationDto {
  recipient_id!: string;
  user_id!: string;
  book_id?: string;
  messageType!: string; // Campo obrigatório, marque com !
  created_at?: Date;
}
