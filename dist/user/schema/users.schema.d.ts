import { Document } from 'mongoose';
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
    visibilidade_biblioteca: string;
    generos_favoritos: string[];
    cod_usuario: string;
    data_cadastro: Date;
    expoPushToken: string;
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
