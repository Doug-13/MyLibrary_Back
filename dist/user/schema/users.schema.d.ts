import { Document } from 'mongoose';
export declare class NotificationPrefs {
    push: boolean;
    email: boolean;
    loanRequests: boolean;
    returns: boolean;
    friends: boolean;
}
export declare const NotificationPrefsSchema: import("mongoose").Schema<NotificationPrefs, import("mongoose").Model<NotificationPrefs, any, any, any, Document<unknown, any, NotificationPrefs, any> & NotificationPrefs & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, NotificationPrefs, Document<unknown, {}, import("mongoose").FlatRecord<NotificationPrefs>, {}> & import("mongoose").FlatRecord<NotificationPrefs> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
export declare class Users extends Document {
    nome_completo: string;
    username: string;
    idFirebase: string;
    email: string;
    sobremim: string;
    telefone: string;
    foto_perfil: string;
    endereco: string;
    data_nascimento: string;
    visibilidade_biblioteca: 'public' | 'friends' | 'private';
    generos_favoritos: string[];
    cod_usuario: string;
    expoPushToken: string;
    notifications: NotificationPrefs;
    theme: 'light' | 'dark' | 'system';
    language: 'pt-BR' | 'en-US';
}
export declare const UserSchema: import("mongoose").Schema<Users, import("mongoose").Model<Users, any, any, any, Document<unknown, any, Users, any> & Users & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Users, Document<unknown, {}, import("mongoose").FlatRecord<Users>, {}> & import("mongoose").FlatRecord<Users> & Required<{
    _id: unknown;
}> & {
    __v: number;
}>;
export type UserDocument = Users & Document;
