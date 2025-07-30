import { Schema, Document } from 'mongoose';

// Definição do schema com índice único
export const NotificationSchema = new Schema({
  recipient_id: { type: String, required: true },
  book_id: { type: String, required: false },
  created_at: { type: Date, default: Date.now },
  user_id: { type: String, required: true },
  messageType: { type: String, required: true }, // Campo atualizado
});

NotificationSchema.index(
  { recipient_id: 1, user_id: 1, book_id: 1, messageType: 1 },
  { unique: true, name: 'unique_notification_constraint' }
);

// Definição da interface
export interface Notification {
  recipient_id: string;
  book_id?: string;
  created_at: Date;
  user_id: string;
  messageType: string;

}

// Tipo do documento para o Mongoose
export type NotificationDocument = Notification & Document;
