import { UserService } from './users.service';
import { ConnectionsService } from '../connections/connections.service';
import { BooksService } from '../books/books.service';
import { UpdateUserPrefsDTO, CreateUserDTO } from './dto/users.dto';
export declare class UserController {
    private readonly userService;
    private readonly connectionsService;
    private readonly booksService;
    constructor(userService: UserService, connectionsService: ConnectionsService, booksService: BooksService);
    findAll(): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    })[]>;
    register(body: CreateUserDTO): Promise<import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    googleLogin(body: CreateUserDTO): Promise<import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    findByFirebase(idFirebase: string): Promise<import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    findOne(idFirebase: string): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    update(idFirebase: string, updateUserDTO: Partial<CreateUserDTO>): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    updatePrefs(idFirebase: string, dto: UpdateUserPrefsDTO): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    findOneByMongoId(userId: string): Promise<import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    updateByMongoId(userId: string, dto: Partial<CreateUserDTO>): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    updatePrefsByMongoId(userId: string, dto: UpdateUserPrefsDTO): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    findUserAndFriends(userId: string): Promise<{
        user: {
            id: unknown;
            name: string;
            bio: string;
            preferences: string[];
            photos: string;
            visibility: "public" | "friends" | "private";
        };
        books: import("../books/schema/books.schema").Book[];
        friends: import("mongoose").Types.ObjectId[];
    }>;
    findFirst30UsersWithFollowStatus(userId: string): Promise<any[]>;
    remove(id: string): Promise<import("mongoose").Document<unknown, {}, import("./schema/users.schema").UserDocument, {}> & import("./schema/users.schema").Users & import("mongoose").Document<unknown, any, any, Record<string, any>> & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
}
