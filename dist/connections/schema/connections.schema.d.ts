import { Document, Types } from 'mongoose';
export declare class Connections extends Document {
    follower: Types.ObjectId;
    following: Types.ObjectId;
    connectionDate: Date;
}
export declare const ConnectionsSchema: import("mongoose").Schema<Connections, import("mongoose").Model<Connections, any, any, any, Document<unknown, any, Connections, any> & Connections & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Connections, Document<unknown, {}, import("mongoose").FlatRecord<Connections>, {}> & import("mongoose").FlatRecord<Connections> & Required<{
    _id: unknown;
}> & {
    __v: number;
}>;
export type ConnectionDocument = Connections & Document;
