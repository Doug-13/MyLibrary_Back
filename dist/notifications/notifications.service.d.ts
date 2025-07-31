import { Model } from 'mongoose';
import { NotificationDocument } from './schemas/notifications.schema';
import { CreateNotificationDto } from './dto/CreateNotificationDto';
import { ConnectionsService } from '../connections/connections.service';
export declare class NotificationsService {
    private readonly notificationModel;
    private readonly connectionsService;
    constructor(notificationModel: Model<NotificationDocument>, connectionsService: ConnectionsService);
    create(createNotificationDto: CreateNotificationDto): Promise<NotificationDocument>;
    findAll(recipient_id: string): Promise<NotificationDocument[]>;
    findNotificationsWithUserAndBook(userId: string): Promise<any[]>;
    getMutualFriendIdsWithDate(userId: string): Promise<{
        friendId: string;
        connectionDate: Date;
    }[]>;
    findNotificationsByRecipient(recipientId: string): Promise<any[]>;
    findNotificationsForFriends(friendIds: string[]): Promise<NotificationDocument[]>;
    findAllFriendsNotifications(userId: string): Promise<any[]>;
    deleteNotification(followerId: string, followingId: string): Promise<void>;
    markAsRead(id: string): Promise<NotificationDocument | null>;
}
