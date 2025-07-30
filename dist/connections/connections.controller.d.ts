import { ConnectionsService } from './connections.service';
export declare class ConnectionsController {
    private readonly connectionsService;
    constructor(connectionsService: ConnectionsService);
    createConnection(follower: string, following: string): Promise<import("./schema/connections.schema").Connections>;
    getFollowers(userId: string): Promise<import("./schema/connections.schema").Connections[]>;
    getFollowStatus(userId: string, friendId: string): Promise<{
        isFollowing: boolean;
        isFollowedBack: boolean;
    }>;
    getMutualFriendIds(userId: string): Promise<{
        friendId: string;
        connectionDate: Date;
    }[]>;
    getFollowing(userId: string): Promise<import("./schema/connections.schema").Connections[]>;
    deleteConnection(followerId: string, followingId: string): Promise<void>;
}
