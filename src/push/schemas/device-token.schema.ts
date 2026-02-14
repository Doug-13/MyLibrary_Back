import { Schema, Document } from 'mongoose';

export const DeviceTokenSchema = new Schema(
  {
    user_id: { type: String, required: true, index: true },
    token: { type: String, required: true, unique: true, index: true },
    platform: { type: String, enum: ['android', 'ios'], required: true },
    updated_at: { type: Date, default: Date.now },
  },
  { collection: 'device_tokens' }
);

export interface DeviceToken {
  user_id: string;
  token: string;
  platform: 'android' | 'ios';
  updated_at: Date;
}

export type DeviceTokenDocument = DeviceToken & Document;
