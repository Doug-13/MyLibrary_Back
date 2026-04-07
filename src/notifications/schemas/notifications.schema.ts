import { Schema, Document } from 'mongoose';

export const NotificationSchema = new Schema({
  recipient_id: { type: String, required: true },
  user_id: { type: String, required: true },

  book_id: { type: String, required: false, default: null },
  challenge_id: { type: String, required: false, default: null },

  created_at: { type: Date, default: Date.now },

  messageType: { type: String, required: true },
  message: { type: String, required: false, default: '' },

  status: {
    type: String,
    enum: ['unread', 'read'],
    default: 'unread',
  },
  read_at: { type: Date, required: false, default: null },
});

// Índice único PARCIAL — deduplica apenas tipos que não devem se repetir.
// Posts (challengePost, communityPost) ficam de fora e sempre geram novo documento.
NotificationSchema.index(
  {
    recipient_id: 1,
    user_id: 1,
    book_id: 1,
    challenge_id: 1,
    messageType: 1,
  },
  {
    unique: true,
    name: 'unique_notification_constraint',
    partialFilterExpression: {
      messageType: {
        $in: [
          'newFollower',
          'loanRequest',
          'loanApproved',
          'returnReminder',
          'challengeInvite',
          'challengeInviteAccepted',
          'challengeInviteDeclined',
          'communityInvite',
          'communityModerator',
          'communityModeratorRemoved',
        ],
      },
    },
  },
);

export interface Notification {
  recipient_id: string;
  user_id: string;

  book_id?: string | null;
  challenge_id?: string | null;

  created_at: Date;

  messageType: string;
  message?: string;

  status?: 'unread' | 'read';
  read_at?: Date | null;
}

export type NotificationDocument = Notification & Document;