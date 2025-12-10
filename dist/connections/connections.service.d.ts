import { Model } from 'mongoose';
import { Connections } from './schema/connections.schema';
import { Users } from '../user/schema/users.schema';
import { NotificationDocument } from '../notifications/schemas/notifications.schema';
export declare class ConnectionsService {
    private connectionsModel;
    private userModel;
    private notificationModel;
    constructor(connectionsModel: Model<Connections>, userModel: Model<Users>, notificationModel: Model<NotificationDocument>);
    createConnection(follower: string, following: string): Promise<Connections>;
    getFollowers(userId: string): Promise<Connections[]>;
    isFollowing(followerId: string, followingId: string): Promise<boolean>;
    getFollowStatus(userId: string, friendId: string): Promise<{
        isFollowing: boolean;
        isFollowedBack: boolean;
    }>;
    getFriendsNotifications(userId: string): Promise<any[]>;
    getFollowing(userId: string): Promise<Connections[]>;
    getMutualFriendIds(userId: string): Promise<{
        friendId: string;
        connectionDate: Date;
    }[]>;
    getFollowersWithStatus(userId: string): Promise<Array<{
        user: {
            _id: string;
            nome_completo: string;
            foto_perfil?: string;
            visibilidade_biblioteca?: string;
            isFollowing: boolean;
            isFollowedByMe: boolean;
            isMutual: boolean;
        };
    }>>;
    deleteConnection(follower: string, following: string): Promise<void>;
    cleanupOrphanConnections(): Promise<{
        deletedCount: number;
    }>;
}
