import { Document, Types } from 'mongoose';
export type ConnectionDocument = Connections & Document;
export declare class Connections {
    follower: Types.ObjectId;
    following: Types.ObjectId;
    connectionDate: Date;
}
export declare const ConnectionsSchema: import("mongoose").Schema<Connections, import("mongoose").Model<Connections, any, any, any, Document<unknown, any, Connections, any> & Connections & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Connections, Document<unknown, {}, import("mongoose").FlatRecord<Connections>, {}> & import("mongoose").FlatRecord<Connections> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
