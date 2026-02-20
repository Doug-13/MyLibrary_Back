import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { NotificationDocument } from './schemas/notifications.schema';
import { CreateNotificationDto } from './dto/CreateNotificationDto';
import { ConnectionsService } from '../connections/connections.service';

// ✅ PUSH
import { PushTokensService } from '../push/push.service';
import { FcmService } from '../push/fcm.service';

type RichNotification = {
  _id: any;
  recipient_id: string;
  created_at: Date;
  user_id: any;
  messageType: string;

  senderName?: string | null;
  senderPhotoUrl?: string | null;

  bookTitle?: string | null;
  bookCoverUrl?: string | null;
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectModel('Notification')
    private readonly notificationModel: Model<NotificationDocument>,

    private readonly connectionsService: ConnectionsService,

    private readonly pushTokens: PushTokensService,
    private readonly fcm: FcmService,
  ) { }

  private buildPushText(
    messageType: string,
    ctx: { senderName?: string; bookTitle?: string },
  ) {
    const sender = ctx.senderName || 'Alguém';
    const book = ctx.bookTitle ? `"${ctx.bookTitle}"` : 'um livro';

    switch (messageType) {
      case 'newFollower':
        return { title: 'Novo seguidor', body: `${sender} começou a te seguir 👋` };

      case 'loanRequest': {
        const body = ctx.bookTitle
          ? `${sender} tem interesse em "${ctx.bookTitle}"`
          : `${sender} tem interesse em um dos seus livros 📚`;
        return { title: 'Interesse em Empréstimo', body };
      }

      case 'loanApproved':
        return { title: 'Empréstimo aprovado', body: `${sender} aprovou o empréstimo de ${book}` };

      case 'returnReminder':
        return { title: 'Lembrete de devolução', body: `Hora de devolver ${book} ⏰` };

      default:
        return { title: 'Bibliotech', body: 'Você tem uma nova notificação' };
    }
  }

  private async getRichNotificationById(id: string): Promise<RichNotification | null> {
    const _id = new Types.ObjectId(id);

    const [n] = await this.notificationModel.aggregate([
      { $match: { _id } },
      {
        $addFields: {
          user_id: { $toObjectId: '$user_id' },

          // ✅ evita erro quando book_id é null/''/undefined
          book_id: {
            $cond: [
              {
                $and: [
                  { $ne: ['$book_id', null] },
                  { $ne: ['$book_id', ''] },
                ],
              },
              { $toObjectId: '$book_id' },
              null,
            ],
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user_info',
        },
      },
      {
        $lookup: {
          from: 'books',
          localField: 'book_id',
          foreignField: '_id',
          as: 'book_info',
        },
      },
      { $unwind: { path: '$user_info', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$book_info', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          recipient_id: 1,
          created_at: 1,
          user_id: 1,
          messageType: 1,

          senderName: { $ifNull: ['$user_info.nome_completo', null] },
          senderPhotoUrl: { $ifNull: ['$user_info.foto_perfil', null] },

          bookTitle: { $ifNull: ['$book_info.title', null] },
          bookCoverUrl: { $ifNull: ['$book_info.image_url', null] },
        },
      },
    ]);

    return (n as RichNotification) || null;
  }

  async create(createNotificationDto: CreateNotificationDto): Promise<NotificationDocument> {
    const { recipient_id, user_id, messageType, book_id } = createNotificationDto;

    // 1) evita duplicar
    const existing = await this.notificationModel.findOne({
      recipient_id,
      messageType,
      book_id,
      user_id,
    });

    if (existing) {
      this.logger.warn(
        `[CREATE] DUPLICADA -> update sem push. id=${existing._id} recipient=${recipient_id} type=${messageType}`,
      );
      Object.assign(existing, createNotificationDto);
      return existing.save();
    }

    // 2) salva
    this.logger.log(
      `[CREATE] recipient=${recipient_id} from=${user_id} type=${messageType} book=${book_id ?? '-'}`,
    );

    const saved = await new this.notificationModel(createNotificationDto).save();
    this.logger.log(`[CREATE] NOVA salva id=${saved._id}`);

    // 3) push (DATA-ONLY)
    try {
      if (String(recipient_id) === 'allFriends') {
        this.logger.log('[PUSH] SKIP recipient=allFriends');
        return saved;
      }

      const rawTokens = await this.pushTokens.getTokensByUser(String(recipient_id));

      // ✅ normaliza (string[] esperado)
      const tokens = (rawTokens || []).filter(Boolean);

      this.logger.log(`[PUSH] tokens encontrados=${tokens.length} recipient=${recipient_id}`);
      if (!tokens.length) return saved;

      const rich = await this.getRichNotificationById(String(saved._id));

      const txt = this.buildPushText(messageType, {
        senderName: rich?.senderName ?? undefined,
        bookTitle: rich?.bookTitle ?? undefined,
      });

      // ✅ DATA-ONLY: title/body também vão no data (Notifee vai ler daqui)
      const data: Record<string, string> = {
        // texto base
        title: String(txt.title),
        body: String(txt.body),

        // ids
        notificationId: String(saved._id),
        messageType: String(messageType),
        recipient_id: String(recipient_id),
        user_id: String(user_id),
        book_id: book_id ? String(book_id) : '',

        // imagens
        senderPhotoUrl: String(rich?.senderPhotoUrl ?? ''),
        bookCoverUrl: String(rich?.bookCoverUrl ?? ''),

        // navegação
        screen: 'Chat',
      };

      // ✅ aqui resolve o erro TS: agora envia title/body no topo
      const result = await this.fcm.sendToTokens({
        tokens,
        title: txt.title,
        body: txt.body,
        data,
      });

      this.logger.log(`[PUSH] FCM result=${JSON.stringify(result)}`);

      if (result && 'invalid' in result && result.invalid?.length) {
        await this.pushTokens.removeTokens(result.invalid);
        this.logger.warn(`[PUSH] removidos tokens inválidos=${result.invalid.length}`);
      }
    } catch (e: any) {
      this.logger.error(`[PUSH] Erro ao enviar push: ${e?.message || e}`, e?.stack);
    }

    return saved;
  }

  // ====== BUSCAS ======

  async findAll(recipient_id: string): Promise<NotificationDocument[]> {
    return this.notificationModel.find({ recipient_id }).exec();
  }

  async findNotificationsWithUserAndBook(userId: string): Promise<any[]> {
    return this.notificationModel.aggregate([
      {
        $match: {
          $or: [{ recipient_id: userId }, { recipient_id: 'allFriends' }],
        },
      },
      {
        $addFields: {
          user_id: { $toObjectId: '$user_id' },
          book_id: {
            $cond: [
              { $and: [{ $ne: ['$book_id', null] }, { $ne: ['$book_id', ''] }] },
              { $toObjectId: '$book_id' },
              null,
            ],
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user_info',
        },
      },
      {
        $lookup: {
          from: 'books',
          localField: 'book_id',
          foreignField: '_id',
          as: 'book_info',
        },
      },
      { $unwind: { path: '$user_info', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$book_info', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          recipient_id: 1,
          created_at: 1,
          user_id: 1,
          messageType: 1,
          sender_image_url: { $ifNull: ['$user_info.foto_perfil', null] },
          nome_completo: { $ifNull: ['$user_info.nome_completo', null] },
          foto_perfil: { $ifNull: ['$user_info.foto_perfil', null] },
          titleBook: { $ifNull: ['$book_info.title', null] },
          imageBook: { $ifNull: ['$book_info.image_url', null] },
        },
      },
    ]);
  }

  async getMutualFriendIdsWithDate(
    userId: string,
  ): Promise<{ friendId: string; connectionDate: Date }[]> {
    return this.connectionsService.getMutualFriendIds(userId);
  }

  async findNotificationsByRecipient(recipientId: string): Promise<any[]> {
    return this.notificationModel.find({ recipient_id: recipientId }).exec();
  }

  async findNotificationsForFriends(friendIds: string[]): Promise<NotificationDocument[]> {
    return this.notificationModel
      .find({
        user_id: { $in: friendIds },
      })
      .exec();
  }

  async findAllFriendsNotifications(userId: string) {
    const notifications = await this.notificationModel.aggregate([
      { $match: { user_id: userId } },
      {
        $addFields: {
          user_id: { $toObjectId: '$user_id' },
          book_id: {
            $cond: [
              { $and: [{ $ne: ['$book_id', null] }, { $ne: ['$book_id', ''] }] },
              { $toObjectId: '$book_id' },
              null,
            ],
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user_info',
        },
      },
      {
        $lookup: {
          from: 'books',
          localField: 'book_id',
          foreignField: '_id',
          as: 'book_info',
        },
      },
      { $unwind: '$user_info' },
      { $unwind: { path: '$book_info', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          recipient_id: 1,
          book_id: 1,
          created_at: 1,
          user_id: 1,
          messageType: 1,
          image_url: 1,
          nome_completo: '$user_info.nome_completo',
          foto_perfil: '$user_info.foto_perfil',
          titleBook: { $ifNull: ['$book_info.title', null] },
          imageBook: { $ifNull: ['$book_info.image_url', null] },
          status: 1,
          message: 1,
          read_at: 1,
        },
      },
    ]);

    return notifications;
  }

  // ====== DELETE / READ ======

  async deleteNotification(followerId: string, followingId: string): Promise<void> {
    await this.notificationModel.deleteMany({
      recipient_id: followingId,
      sender_id: followerId,
      user_id: followerId,
    });
  }

  async markAsRead(id: string): Promise<NotificationDocument | null> {
    return this.notificationModel.findByIdAndUpdate(
      id,
      { status: 'read', read_at: new Date() },
      { new: true },
    );
  }
}
