import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { NotificationDocument } from './schemas/notifications.schema';
import { CreateNotificationDto } from './dto/CreateNotificationDto';
import { ConnectionsService } from '../connections/connections.service';
import { PushTokensService } from '../push/push.service';
import { FcmService } from '../push/fcm.service';
import { pushT } from '../common/push-i18n';

type RichNotification = {
  _id: any;
  recipient_id: string;
  created_at: Date;
  user_id: any;
  messageType: string;
  message?: string;
  challenge_id?: string | null;

  senderName?: string | null;
  senderPhotoUrl?: string | null;

  bookTitle?: string | null;
  bookCoverUrl?: string | null;

  challengeTitle?: string | null;
  communityName?: string | null;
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
  ) {}

  // ─── Tipos que usam deduplicação ──────────────────────────────────────────
  private shouldDeduplicate(messageType: string): boolean {
    return [
      'newFollower',
      'loanRequest',
      'loanApproved',
      'returnReminder',
      'challengeInvite',
      'challengeInviteAccepted',
      'challengeInviteDeclined',
      'communityInvite',
      'communityModerator',
      'communityModeratorRemoved',
    ].includes(messageType);
  }

  // ─── Tipos de post — sempre inserção nova, nunca deduplica ───────────────
  private isPostType(messageType: string): boolean {
    return ['challengePost', 'communityPost'].includes(messageType);
  }

  // ─── Helpers para detectar tipo de notificação ────────────────────────────
  private isCommunityType(messageType: string): boolean {
    return [
      'communityInvite',
      'communityModerator',
      'communityModeratorRemoved',
      'communityPost',
    ].includes(messageType);
  }

  private isChallengeType(messageType: string): boolean {
    return [
      'challengeInvite',
      'challengeInviteAccepted',
      'challengeInviteDeclined',
      'challengePost',
    ].includes(messageType);
  }

  // ─── Texto do push por tipo ───────────────────────────────────────────────
  private buildPushText(
    messageType: string,
    ctx: {
      senderName?: string;
      bookTitle?: string;
      challengeTitle?: string;
      communityName?: string;
      customMessage?: string;
    },
    lang?: string | null,
  ) {
    const T = (pt: string, vars: Record<string, string> = {}) => pushT(lang, pt, vars);
    const sender    = ctx.senderName     || T('Alguém');
    const book      = ctx.bookTitle      ? `"${ctx.bookTitle}"`      : T('um livro');
    const challenge = ctx.challengeTitle ? `"${ctx.challengeTitle}"` : T('um desafio');
    const community = ctx.communityName  ? `"${ctx.communityName}"` : T('uma comunidade');

    switch (messageType) {
      case 'newFollower':
        return { title: T('Novo seguidor'), body: T('{sender} começou a te seguir 👋', { sender }) };

      case 'loanRequest': {
        const body = ctx.bookTitle
          ? T('{sender} tem interesse em "{book}"', { sender, book: String(ctx.bookTitle) })
          : T('{sender} tem interesse em um dos seus livros 📚', { sender });
        return { title: T('Interesse em Empréstimo'), body };
      }

      case 'loanApproved':
        return {
          title: T('Empréstimo aprovado'),
          body: T('{sender} aprovou o empréstimo de {book}', { sender, book }),
        };

      case 'returnReminder':
        return { title: T('Lembrete de devolução'), body: T('Hora de devolver {book} ⏰', { book }) };

      case 'challengeInvite':
        return {
          title: T('Novo convite de desafio'),
          body: ctx.customMessage || T('{sender} convidou você para participar de {challenge}', { sender, challenge }),
        };

      case 'challengeInviteAccepted':
        return {
          title: T('Convite aceito'),
          body: ctx.customMessage || T('{sender} aceitou participar de {challenge}', { sender, challenge }),
        };

      case 'challengeInviteDeclined':
        return {
          title: T('Convite recusado'),
          body: ctx.customMessage || T('{sender} recusou participar de {challenge}', { sender, challenge }),
        };

      case 'challengePost':
        return {
          title: T('📖 Novidade em {challenge}', { challenge }),
          body: ctx.customMessage || T('{sender} fez uma nova publicação em {challenge}', { sender, challenge }),
        };

      case 'communityPost':
        return {
          title: T('👥 Novidade em {community}', { community }),
          body: ctx.customMessage || T('{sender} fez uma nova publicação em {community}', { sender, community }),
        };

      case 'communityInvite':
        return {
          title: T('👥 Convite para comunidade'),
          body: ctx.customMessage || T('{sender} convidou você para participar de {community}', { sender, community }),
        };

      case 'communityJoined':
        return {
          title: T('👥 Novo membro'),
          body: ctx.customMessage || T('{sender} entrou na comunidade {community}', { sender, community }),
        };

      case 'communityJoinRequest':
        return {
          title: T('👥 Solicitação de entrada'),
          body: ctx.customMessage || T('{sender} solicitou entrar em {community}', { sender, community }),
        };

      case 'communityJoinApproved':
        return {
          title: T('✅ Solicitação aprovada'),
          body: ctx.customMessage || T('Sua entrada em {community} foi aprovada!', { community }),
        };

      case 'communityJoinRejected':
        return {
          title: T('Solicitação recusada'),
          body: ctx.customMessage || T('Sua entrada em {community} não foi aprovada.', { community }),
        };

      case 'communityModerator':
        return {
          title: T('Você é moderador! 🎉'),
          body: ctx.customMessage || T('{sender} te promoveu a moderador de {community}', { sender, community }),
        };

      case 'communityModeratorRemoved':
        return {
          title: T('Moderação removida'),
          body: ctx.customMessage || T('Você não é mais moderador de {community}', { community }),
        };

      case 'communityMemberRemoved':
        return {
          title: T('Removido da comunidade'),
          body: ctx.customMessage || T('Você foi removido de {community}', { community }),
        };

      case 'communityPostComment':
        return {
          title: T('💬 Novo comentário'),
          body: ctx.customMessage || T('{sender} comentou no seu post em {community}', { sender, community }),
        };

      case 'referralJoined':
        return {
          title: T('🎉 Seu convite deu certo'),
          body: ctx.customMessage || T('{sender} entrou no MyLibrary com o seu convite!', { sender }),
        };

      default:
        return {
          title: 'Bibliotech',
          body: ctx.customMessage || T('Você tem uma nova notificação'),
        };
    }
  }

  // ─── Busca notificação enriquecida com joins ───────────────────────────────
  private async getRichNotificationById(id: string): Promise<RichNotification | null> {
    const _id = new Types.ObjectId(id);

    const [n] = await this.notificationModel.aggregate([
      { $match: { _id } },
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
          challenge_id_obj: {
            $cond: [
              { $and: [{ $ne: ['$challenge_id', null] }, { $ne: ['$challenge_id', ''] }] },
              { $toObjectId: '$challenge_id' },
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
      {
        $lookup: {
          from: 'readingchallenges',
          localField: 'challenge_id_obj',
          foreignField: '_id',
          as: 'challenge_info',
        },
      },
      {
        $lookup: {
          from: 'communities',
          localField: 'challenge_id_obj',
          foreignField: '_id',
          as: 'community_info',
        },
      },
      { $unwind: { path: '$user_info',      preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$book_info',      preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$challenge_info', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$community_info', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          recipient_id: 1,
          created_at: 1,
          user_id: 1,
          messageType: 1,
          message: 1,
          challenge_id: 1,

          senderName:     { $ifNull: ['$user_info.nome_completo', null] },
          senderPhotoUrl: { $ifNull: ['$user_info.foto_perfil',   null] },

          bookTitle:    { $ifNull: ['$book_info.title',     null] },
          bookCoverUrl: { $ifNull: ['$book_info.image_url', null] },

          challengeTitle: { $ifNull: ['$challenge_info.title', null] },
          communityName:  { $ifNull: ['$community_info.name',  null] },
        },
      },
    ]);

    return (n as RichNotification) || null;
  }

  // ─── Idioma do destinatário (para traduzir o push) ───────────────────────
  private async getRecipientLanguage(recipientId: string): Promise<string | null> {
    try {
      if (!Types.ObjectId.isValid(recipientId)) return null;
      const u: any = await this.notificationModel.db
        .collection('users')
        .findOne({ _id: new Types.ObjectId(recipientId) }, { projection: { language: 1 } });
      return u?.language ?? null;
    } catch {
      return null;
    }
  }

  // ─── Envio de push ────────────────────────────────────────────────────────
  private async sendPush(
    saved: NotificationDocument,
    messageType: string,
    recipient_id: string,
    user_id: string,
    book_id: string | null,
    challenge_id: string | null,
    message: string,
  ): Promise<void> {
    try {
      if (String(recipient_id) === 'allFriends') {
        this.logger.log('[PUSH] SKIP recipient=allFriends');
        return;
      }

      const rawTokens = await this.pushTokens.getTokensByUser(String(recipient_id));
      const tokens    = (rawTokens || []).filter(Boolean);

      this.logger.log(`[PUSH] tokens encontrados=${tokens.length} recipient=${recipient_id}`);
      if (!tokens.length) return;

      const rich = await this.getRichNotificationById(String(saved._id));
      const lang = await this.getRecipientLanguage(String(recipient_id));

      const txt = this.buildPushText(messageType, {
        senderName:     rich?.senderName     ?? undefined,
        bookTitle:      rich?.bookTitle      ?? undefined,
        challengeTitle: rich?.challengeTitle ?? undefined,
        communityName:  rich?.communityName  ?? undefined,
        customMessage:  message              || undefined,
      }, lang);

      // ── Determina tela de destino ao tocar na notificação ─────────────────
      let screen   = 'Notifications';
      let screenId = '';

      if (this.isCommunityType(messageType) && challenge_id) {
        screen   = 'CommunityDetail';
        screenId = String(challenge_id);
      } else if (this.isChallengeType(messageType) && challenge_id) {
        screen   = 'ChallengeDetail';
        screenId = String(challenge_id);
      }

      const data: Record<string, string> = {
        title:   String(txt.title),
        body:    String(txt.body),

        notificationId: String(saved._id),
        messageType:    String(messageType),
        recipient_id:   String(recipient_id),
        user_id:        String(user_id),
        book_id:        book_id      ? String(book_id)      : '',
        challenge_id:   challenge_id ? String(challenge_id) : '',

        senderPhotoUrl: String(rich?.senderPhotoUrl ?? ''),
        bookCoverUrl:   String(rich?.bookCoverUrl    ?? ''),
        challengeTitle: String(rich?.challengeTitle  ?? ''),
        communityName:  String(rich?.communityName   ?? ''),

        screen,
        screenId,

        challengeId: this.isChallengeType(messageType) && challenge_id
          ? String(challenge_id)
          : '',
        communityId: this.isCommunityType(messageType) && challenge_id
          ? String(challenge_id)
          : '',
      };

      const result = await this.fcm.sendToTokens({
        tokens,
        title: txt.title,
        body:  txt.body,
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
  }

  // ─── Criação de notificação ───────────────────────────────────────────────
  async create(createNotificationDto: CreateNotificationDto): Promise<NotificationDocument> {
    const {
      recipient_id,
      user_id,
      messageType,
      book_id      = null,
      challenge_id = null,
      message      = '',
      status       = 'unread',
      read_at      = null,
    } = createNotificationDto;

    // ── Deduplicação para tipos que não devem se repetir ─────────────────────
    if (this.shouldDeduplicate(messageType)) {
      const existing = await this.notificationModel.findOne({
        recipient_id,
        messageType,
        book_id,
        challenge_id,
        user_id,
      });

      if (existing) {
        this.logger.warn(
          `[CREATE] DUPLICADA -> update sem push. id=${existing._id} recipient=${recipient_id} type=${messageType}`,
        );
        existing.message = message;
        existing.status  = status;
        existing.read_at = read_at;
        return existing.save();
      }
    }

    // ── Posts e todos os demais tipos — sempre inserção nova + push ───────────
    // challengePost e communityPost nunca deduplicam pois cada post
    // é um evento distinto que o usuário precisa ser notificado.
    this.logger.log(
      `[CREATE] recipient=${recipient_id} from=${user_id} type=${messageType} challenge=${challenge_id ?? '-'} book=${book_id ?? '-'}`,
    );

    const saved = await new this.notificationModel({
      recipient_id,
      user_id,
      book_id,
      challenge_id,
      messageType,
      message,
      status,
      read_at,
    }).save();

    this.logger.log(`[CREATE] NOVA salva id=${saved._id}`);

    await this.sendPush(saved, messageType, recipient_id, user_id, book_id, challenge_id, message);

    return saved;
  }

  // ─── Queries ──────────────────────────────────────────────────────────────
  async findAll(recipient_id: string): Promise<NotificationDocument[]> {
    return this.notificationModel.find({ recipient_id }).sort({ created_at: -1 }).exec();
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
          challenge_id_obj: {
            $cond: [
              { $and: [{ $ne: ['$challenge_id', null] }, { $ne: ['$challenge_id', ''] }] },
              { $toObjectId: '$challenge_id' },
              null,
            ],
          },
        },
      },
      {
        $lookup: { from: 'users',             localField: 'user_id',          foreignField: '_id', as: 'user_info'      },
      },
      {
        $lookup: { from: 'books',             localField: 'book_id',          foreignField: '_id', as: 'book_info'      },
      },
      {
        $lookup: { from: 'readingchallenges', localField: 'challenge_id_obj', foreignField: '_id', as: 'challenge_info' },
      },
      {
        $lookup: { from: 'communities',       localField: 'challenge_id_obj', foreignField: '_id', as: 'community_info' },
      },
      { $unwind: { path: '$user_info',      preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$book_info',      preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$challenge_info', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$community_info', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1, recipient_id: 1, created_at: 1,
          user_id: 1, messageType: 1, message: 1,
          challenge_id: 1, status: 1, read_at: 1,

          sender_image_url: { $ifNull: ['$user_info.foto_perfil',   null] },
          nome_completo:    { $ifNull: ['$user_info.nome_completo', null] },
          foto_perfil:      { $ifNull: ['$user_info.foto_perfil',   null] },

          titleBook:  { $ifNull: ['$book_info.title',     null] },
          imageBook:  { $ifNull: ['$book_info.image_url', null] },

          titleChallenge: { $ifNull: ['$challenge_info.title', null] },
          titleCommunity: { $ifNull: ['$community_info.name',  null] },
        },
      },
      { $sort: { created_at: -1 } },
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
      .find({ user_id: { $in: friendIds } })
      .exec();
  }

  async findAllFriendsNotifications(userId: string) {
    return this.notificationModel.aggregate([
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
          challenge_id_obj: {
            $cond: [
              { $and: [{ $ne: ['$challenge_id', null] }, { $ne: ['$challenge_id', ''] }] },
              { $toObjectId: '$challenge_id' },
              null,
            ],
          },
        },
      },
      {
        $lookup: { from: 'users',             localField: 'user_id',          foreignField: '_id', as: 'user_info'      },
      },
      {
        $lookup: { from: 'books',             localField: 'book_id',          foreignField: '_id', as: 'book_info'      },
      },
      {
        $lookup: { from: 'readingchallenges', localField: 'challenge_id_obj', foreignField: '_id', as: 'challenge_info' },
      },
      {
        $lookup: { from: 'communities',       localField: 'challenge_id_obj', foreignField: '_id', as: 'community_info' },
      },
      { $unwind: '$user_info' },
      { $unwind: { path: '$book_info',      preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$challenge_info', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$community_info', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          recipient_id: 1, book_id: 1, challenge_id: 1,
          created_at: 1, user_id: 1, messageType: 1, message: 1,
          status: 1, read_at: 1,

          nome_completo: '$user_info.nome_completo',
          foto_perfil:   '$user_info.foto_perfil',

          titleBook:  { $ifNull: ['$book_info.title',     null] },
          imageBook:  { $ifNull: ['$book_info.image_url', null] },

          titleChallenge: { $ifNull: ['$challenge_info.title', null] },
          titleCommunity: { $ifNull: ['$community_info.name',  null] },
        },
      },
      { $sort: { created_at: -1 } },
    ]);
  }

  async deleteNotification(followerId: string, followingId: string): Promise<void> {
    await this.notificationModel.deleteMany({
      recipient_id: followingId,
      sender_id:    followerId,
      user_id:      followerId,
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