import { Controller, Get, Post, Param, Body, Put, Delete } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { CreateNotificationDto } from './dto/CreateNotificationDto';
import { NotificationDocument } from './schemas/notifications.schema';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) { }

  @Post()
  async create(@Body() createNotificationDto: CreateNotificationDto): Promise<NotificationDocument> {
    return this.notificationsService.create(createNotificationDto);
  }

  @Get(':recipient_id')
  async findAll(@Param('recipient_id') recipient_id: string): Promise<NotificationDocument[]> {
    return this.notificationsService.findAll(recipient_id);
  }

  @Get(':recipient_id/users-and-books')
  async findUsersAndBooks(@Param('recipient_id') recipient_id: string) {
    return this.notificationsService.findNotificationsWithUserAndBook(recipient_id);
  }

  @Get(':recipient_id/Following')
  async findUsersFollowing(@Param('recipient_id') recipient_id: string) {
    return this.notificationsService.findNotificationsWithUserAndBook(recipient_id);
  }

  @Get(':userId/all-friends-notifications')
  async findAllFriendsNotifications(@Param('userId') userId: string) {
    // Busca amigos mútuos
    const mutualFriends = await this.notificationsService.getMutualFriendIdsWithDate(userId);
    const friendIds = mutualFriends.map(friend => friend.friendId);

    // Busca notificações relevantes (diretas e de 'allFriends')
    const allNotifications = await this.notificationsService.findNotificationsWithUserAndBook(userId);

    // Filtra notificações de "allFriends" para incluir apenas as enviadas por amigos
    const filteredNotifications = allNotifications.filter(notification =>
      notification.recipient_id !== 'allFriends' || friendIds.includes(String(notification.user_id))
    );

    // Mapeia os dados para o formato esperado
    return filteredNotifications.map(notification => ({
      _id: notification._id,
      recipient_id: notification.recipient_id,
      created_at: notification.created_at,
      user_id: notification.user_id,
      messageType: notification.messageType,
      sender_image_url: notification.sender_image_url,
      nome_completo: notification.nome_completo,
      foto_perfil: notification.foto_perfil,
      titleBook: notification.titleBook,
      imageBook: notification.imageBook,
    }));
  }


  @Delete(':followerId/:followingId')
  async deleteNotification(
    @Param('followerId') followerId: string,
    @Param('followingId') followingId: string,
  ): Promise<void> {
    return this.notificationsService.deleteNotification(followerId, followingId);
  }

  @Put(':id/read')
  async markAsRead(@Param('id') id: string): Promise<NotificationDocument | null> {
    return this.notificationsService.markAsRead(id);
  }
}