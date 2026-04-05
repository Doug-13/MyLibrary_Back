import {
  Injectable,
  forwardRef,
  Inject,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Connections, ConnectionDocument } from './schema/connections.schema';
import { Users } from '../user/schema/users.schema';
import { NotificationDocument } from '../notifications/schemas/notifications.schema';
import { GamificationService } from '../gamification/gamification.service';

@Injectable()
export class ConnectionsService {
  constructor(
    @InjectModel(Connections.name)
    private readonly connectionsModel: Model<ConnectionDocument>,

    @InjectModel(Users.name)
    private readonly userModel: Model<Users>,

    @InjectModel('Notification')
    private readonly notificationModel: Model<NotificationDocument>,

    @Inject(forwardRef(() => GamificationService))
    private readonly gamificationService: GamificationService,
  ) { }

  private toIdString(value: unknown): string {
    if (!value) return '';

    if (typeof value === 'string') return value;

    if (value instanceof Types.ObjectId) return value.toString();

    if (
      typeof value === 'object' &&
      value !== null &&
      '_id' in value &&
      (value as { _id?: unknown })._id
    ) {
      return this.toIdString((value as { _id?: unknown })._id);
    }

    try {
      return String(value);
    } catch {
      return '';
    }
  }

  private dedupeStringIds(ids: string[]): string[] {
    return [...new Set(ids.filter((id) => !!id))];
  }

  async createConnection(
    follower: string,
    following: string,
  ): Promise<Connections> {
    if (!follower || !following) {
      throw new BadRequestException('Follower e following são obrigatórios.');
    }

    if (!Types.ObjectId.isValid(follower) || !Types.ObjectId.isValid(following)) {
      throw new BadRequestException('IDs de usuário inválidos.');
    }

    if (String(follower) === String(following)) {
      throw new BadRequestException('Um usuário não pode seguir a si mesmo.');
    }

    const existingConnection = await this.connectionsModel
      .findOne({ follower, following })
      .exec();

    if (existingConnection) {
      return existingConnection;
    }

    const connection = new this.connectionsModel({
      follower,
      following,
      connectionDate: new Date(),
    });

    const savedConnection = await connection.save();

    await this.gamificationService.rebuildUserStats(follower);

    return savedConnection;
  }

  async getFollowers(userId: string): Promise<Connections[]> {
    return this.connectionsModel
      .find({ following: userId })
      .populate('follower')
      .exec();
  }

  async getFollowing(userId: string): Promise<Connections[]> {
    return this.connectionsModel
      .find({ follower: userId })
      .populate('following')
      .exec();
  }

  async isFollowing(
    followerId: string,
    followingId: string,
  ): Promise<boolean> {
    const connection = await this.connectionsModel.findOne({
      follower: followerId,
      following: followingId,
    });

    return !!connection;
  }

  async getFollowStatus(
    userId: string,
    friendId: string,
  ): Promise<{ isFollowing: boolean; isFollowedBack: boolean }> {
    const isFollowing = await this.isFollowing(userId, friendId);
    const isFollowedBack = await this.isFollowing(friendId, userId);

    return { isFollowing, isFollowedBack };
  }

  async getMutualFriendIds(
    userId: string,
  ): Promise<{ friendId: string; connectionDate: Date }[]> {
    const followingConnections = await this.connectionsModel
      .find({ follower: userId })
      .select('following connectionDate')
      .lean();

    const followerConnections = await this.connectionsModel
      .find({ following: userId })
      .select('follower connectionDate')
      .lean();

    const followingMap = new Map<string, Date>();

    for (const conn of followingConnections) {
      const followingId = this.toIdString(conn.following);
      if (!followingId) continue;

      if (!followingMap.has(followingId)) {
        followingMap.set(
          followingId,
          conn.connectionDate ? new Date(conn.connectionDate) : new Date(),
        );
      }
    }

    const mutualMap = new Map<string, { friendId: string; connectionDate: Date }>();

    for (const conn of followerConnections) {
      const followerId = this.toIdString(conn.follower);
      if (!followerId) continue;

      const connectionDate = followingMap.get(followerId);
      if (!connectionDate) continue;

      if (!mutualMap.has(followerId)) {
        mutualMap.set(followerId, {
          friendId: followerId,
          connectionDate,
        });
      }
    }

    return Array.from(mutualMap.values()).sort(
      (a, b) => a.connectionDate.getTime() - b.connectionDate.getTime(),
    );
  }

  async getMutualFriends(userId: string): Promise<any[]> {
    const mutuals = await this.getMutualFriendIds(userId);

    if (!mutuals.length) return [];

    const mutualIds = this.dedupeStringIds(mutuals.map((m) => m.friendId));

    if (!mutualIds.length) return [];

    const users = await this.userModel
      .find({ _id: { $in: mutualIds } })
      .select(
        '_id nome_completo username email foto_perfil foto_url visibilidade_biblioteca sobremim',
      )
      .lean();

    const uniqueUsersMap = new Map<string, any>();

    for (const user of users as any[]) {
      const id = this.toIdString(user._id);
      if (!id) continue;

      if (!uniqueUsersMap.has(id)) {
        uniqueUsersMap.set(id, {
          _id: id,
          nome_completo: user.nome_completo || user.username || 'Usuário',
          username: user.username || '',
          email: user.email || '',
          foto_perfil: user.foto_perfil || user.foto_url || null,
          visibilidade_biblioteca: user.visibilidade_biblioteca || 'friends',
          sobremim: user.sobremim || '',
        });
      }
    }

    return Array.from(uniqueUsersMap.values()).sort((a, b) =>
      String(a.nome_completo || '').localeCompare(
        String(b.nome_completo || ''),
        'pt-BR',
        { sensitivity: 'base' },
      ),
    );
  }

  async getFriendsNotifications(userId: string): Promise<any[]> {
    const mutualFriendIds = await this.getMutualFriendIds(userId);

    if (mutualFriendIds.length === 0) {
      return [];
    }

    const ids = mutualFriendIds.map((m) => m.friendId);

    const notifications = await this.notificationModel
      .find({ recipient_id: { $in: ids } })
      .exec();

    return notifications;
  }

  async getFollowersWithStatus(
    userId: string,
  ): Promise<
    Array<{
      user: {
        _id: string;
        nome_completo: string;
        foto_perfil?: string | null;
        visibilidade_biblioteca?: string;
        isFollowing: boolean;
        isFollowedByMe: boolean;
        isMutual: boolean;
      };
    }>
  > {
    if (!userId || !Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('ID de usuário inválido.');
    }

    const followerConnections = await this.connectionsModel
      .find({ following: userId })
      .populate(
        'follower',
        '_id nome_completo username email foto_perfil foto_url visibilidade_biblioteca sobremim',
      )
      .lean();

    if (!followerConnections.length) {
      return [];
    }

    const followingConnections = await this.connectionsModel
      .find({ follower: userId })
      .select('following')
      .lean();

    const followingSet = new Set(
      followingConnections
        .map((conn: any) => this.toIdString(conn.following))
        .filter(Boolean),
    );

    const results = new Map<
      string,
      {
        user: {
          _id: string;
          nome_completo: string;
          foto_perfil?: string | null;
          visibilidade_biblioteca?: string;
          isFollowing: boolean;
          isFollowedByMe: boolean;
          isMutual: boolean;
        };
      }
    >();

    for (const conn of followerConnections as any[]) {
      const followerUser = conn.follower;
      const followerId = this.toIdString(followerUser?._id ?? followerUser);

      if (!followerId || followerId === userId) continue;

      const isFollowedByMe = followingSet.has(followerId);

      if (!results.has(followerId)) {
        results.set(followerId, {
          user: {
            _id: followerId,
            nome_completo:
              followerUser?.nome_completo || followerUser?.username || 'Usuário',
            foto_perfil:
              followerUser?.foto_perfil || followerUser?.foto_url || null,
            visibilidade_biblioteca:
              followerUser?.visibilidade_biblioteca || 'friends',
            isFollowing: true,
            isFollowedByMe,
            isMutual: isFollowedByMe,
          },
        });
      }
    }

    return Array.from(results.values()).sort((a, b) =>
      String(a.user.nome_completo || '').localeCompare(
        String(b.user.nome_completo || ''),
        'pt-BR',
        { sensitivity: 'base' },
      ),
    );
  }

  async deleteConnection(follower: string, following: string): Promise<void> {
    await this.connectionsModel.deleteOne({ follower, following }).exec();
    await this.gamificationService.rebuildUserStats(follower);
  }

  async cleanupOrphanConnections(): Promise<{ deletedCount: number }> {
    const res = await this.connectionsModel
      .deleteMany({
        $or: [{ follower: null }, { following: null }],
      })
      .exec();

    console.warn(
      `ConnectionsService: cleaned orphan connections, deletedCount=${res.deletedCount}`,
    );

    return { deletedCount: res.deletedCount ?? 0 };
  }
}