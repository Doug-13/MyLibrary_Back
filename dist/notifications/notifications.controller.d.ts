import { NotificationsService } from './notifications.service';
import { CreateNotificationDto } from './dto/CreateNotificationDto';
import { NotificationDocument } from './schemas/notifications.schema';
export declare class NotificationsController {
    private readonly notificationsService;
    constructor(notificationsService: NotificationsService);
    create(createNotificationDto: CreateNotificationDto): Promise<NotificationDocument>;
    findAll(recipient_id: string): Promise<NotificationDocument[]>;
    findUsersAndBooks(recipient_id: string): Promise<any[]>;
    findUsersFollowing(recipient_id: string): Promise<any[]>;
    findAllFriendsNotifications(userId: string): Promise<{
        _id: any;
        recipient_id: any;
        created_at: any;
        user_id: any;
        messageType: any;
        sender_image_url: any;
        nome_completo: any;
        foto_perfil: any;
        titleBook: any;
        imageBook: any;
    }[]>;
    deleteNotification(followerId: string, followingId: string): Promise<void>;
    markAsRead(id: string): Promise<NotificationDocument | null>;
}
