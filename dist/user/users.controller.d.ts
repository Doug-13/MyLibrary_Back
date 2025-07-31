import { UserService } from './users.service';
import { CreateUserDTO } from './dto/users.dto';
import { ConnectionsService } from '../connections/connections.service';
import { BooksService } from '../books/books.service';
export declare class UserController {
    private readonly userService;
    private readonly connectionsService;
    private readonly booksService;
    constructor(userService: UserService, connectionsService: ConnectionsService, booksService: BooksService);
    findAll(): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").Users, {}> & import("./schema/users.schema").Users & Required<{
        _id: unknown;
    }> & {
        __v: number;
    })[]>;
    findUserAndFriends(userId: string): Promise<{
        user: {
            id: unknown;
            name: string;
            bio: string;
            preferences: string[];
            photos: string;
            visibility: string;
        };
        books: import("../books/schema/books.schema").Book[];
        friends: import("mongoose").Types.ObjectId[];
    }>;
    findOne(idFirebase: string): Promise<import("mongoose").Document<unknown, {}, import("./schema/users.schema").Users, {}> & import("./schema/users.schema").Users & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    findFirst30UsersWithFollowStatus(userId: string): Promise<any[]>;
    create(createUserDTO: CreateUserDTO): Promise<import("mongoose").Document<unknown, {}, import("./schema/users.schema").Users, {}> & import("./schema/users.schema").Users & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    update(idFirebase: string, updateUserDTO: Partial<CreateUserDTO>): Promise<(import("mongoose").Document<unknown, {}, import("./schema/users.schema").Users, {}> & import("./schema/users.schema").Users & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    remove(id: string): Promise<void>;
}
