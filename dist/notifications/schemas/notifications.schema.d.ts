import { Schema, Document } from 'mongoose';
export declare const NotificationSchema: Schema<any, import("mongoose").Model<any, any, any, any, any, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, {
    recipient_id: string;
    created_at: NativeDate;
    user_id: string;
    messageType: string;
    book_id?: string | null | undefined;
}, Document<unknown, {}, import("mongoose").FlatRecord<{
    recipient_id: string;
    created_at: NativeDate;
    user_id: string;
    messageType: string;
    book_id?: string | null | undefined;
}>, {}> & import("mongoose").FlatRecord<{
    recipient_id: string;
    created_at: NativeDate;
    user_id: string;
    messageType: string;
    book_id?: string | null | undefined;
}> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
export interface Notification {
    recipient_id: string;
    book_id?: string;
    created_at: Date;
    user_id: string;
    messageType: string;
}
export type NotificationDocument = Notification & Document;
