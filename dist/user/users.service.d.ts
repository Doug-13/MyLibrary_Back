import { Model } from 'mongoose';
import { CreateUserDTO } from './dto/users.dto';
import { Users } from './schema/users.schema';
export declare class UserService {
    private userModel;
    constructor(userModel: Model<Users>);
    findAll(): Promise<(import("mongoose").Document<unknown, {}, Users, {}> & Users & Required<{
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
        visibility: string;
    }>;
    findByFirebaseId(idFirebase: string): Promise<import("mongoose").Document<unknown, {}, Users, {}> & Users & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    findFirst30Users(): Promise<Users[]>;
    create(createUserDTO: CreateUserDTO): Promise<import("mongoose").Document<unknown, {}, Users, {}> & Users & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    update(idFirebase: string, updateUserDTO: Partial<CreateUserDTO>): Promise<(import("mongoose").Document<unknown, {}, Users, {}> & Users & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    remove(id: string): Promise<void>;
}
