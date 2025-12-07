import { Model } from 'mongoose';
import { CreateUserDTO, UpdateUserPrefsDTO } from './dto/users.dto';
import { Users, UserDocument } from './schema/users.schema';
export declare class UserService {
    private userModel;
    constructor(userModel: Model<UserDocument>);
    findAll(): Promise<(import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    })[]>;
    findById(id: string): Promise<{
        id: unknown;
        name: string;
        bio: string;
        preferences: string[];
        photos: string;
        visibility: "public" | "friends" | "private";
    }>;
    findByIdRaw(id: string): Promise<import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    findByFirebaseId(idFirebase: string): Promise<(import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    findByFirebaseIdOrThrow(idFirebase: string): Promise<import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    findFirst30Users(): Promise<Users[]>;
    registerUser(dto: CreateUserDTO): Promise<import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    create(dto: CreateUserDTO): Promise<import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    createStrict(dto: CreateUserDTO): Promise<import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    upsertByFirebase(dto: Partial<CreateUserDTO>): Promise<import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    updatePrefs(idFirebase: string, dto: Partial<UpdateUserPrefsDTO>): Promise<(import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    update(idFirebase: string, dto: Partial<CreateUserDTO>): Promise<(import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    updateById(userId: string, dto: Partial<CreateUserDTO>): Promise<(import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    updatePrefsById(userId: string, dto: Partial<UpdateUserPrefsDTO>): Promise<(import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    remove(id: string): Promise<import("mongoose").Document<unknown, {}, UserDocument, {}> & Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
}
