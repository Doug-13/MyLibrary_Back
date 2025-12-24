import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Connections } from './schema/connections.schema';
import { Users } from '../user/schema/users.schema';
import { NotificationDocument } from '../notifications/schemas/notifications.schema';

@Injectable()
export class ConnectionsService {
  constructor(
    @InjectModel(Connections.name) private connectionsModel: Model<Connections>,
    @InjectModel(Users.name) private userModel: Model<Users>,
    @InjectModel('Notification') private notificationModel: Model<NotificationDocument>,
  ) { }

  async createConnection(follower: string, following: string): Promise<Connections> {
    const connection = new this.connectionsModel({ follower, following });
    return connection.save();
  }

  async getFollowers(userId: string): Promise<Connections[]> {
    // Popula follower; pode retornar follower null se referência inexistente
    return this.connectionsModel.find({ following: userId }).populate('follower').exec();
  }

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const connection = await this.connectionsModel.findOne({
      follower: followerId,
      following: followingId,
    });
    return !!connection;
  }

  async getFollowStatus(userId: string, friendId: string): Promise<{ isFollowing: boolean; isFollowedBack: boolean }> {
    const isFollowing = await this.isFollowing(userId, friendId);
    const isFollowedBack = await this.isFollowing(friendId, userId);
    return { isFollowing, isFollowedBack };
  }

  async getFriendsNotifications(userId: string): Promise<any[]> {
    const mutualFriendIds = await this.getMutualFriendIds(userId);

    if (mutualFriendIds.length === 0) {
      return [];
    }

    const ids = mutualFriendIds.map(m => m.friendId);

    const notifications = await this.notificationModel
      .find({ recipient_id: { $in: ids } })
      .exec();

    return notifications;
  }

  async getFollowing(userId: string): Promise<Connections[]> {
    return this.connectionsModel.find({ follower: userId }).populate('following').exec();
  }

  async getMutualFriendIds(userId: string): Promise<{ friendId: string; connectionDate: Date }[]> {
    const followingConnections = await this.connectionsModel.find({ follower: userId }).exec();
    const followerConnections = await this.connectionsModel.find({ following: userId }).exec();

    // Cria mapa de following: key = followingId (string) -> connectionDate
    const followingMap = new Map<string, Date | undefined>(
      followingConnections
        .map(conn => {
          const key = conn.following ? conn.following.toString() : null;
          return key ? [key, conn.connectionDate] : null;
        })
        .filter(Boolean) as [string, Date | undefined][],
    );

    const mutualFriends = followerConnections
      .map(conn => {
        const followerId = conn.follower ? conn.follower.toString() : null;
        if (!followerId) return null;
        const date = followingMap.get(followerId);
        if (!date) return null;
        return {
          friendId: followerId,
          connectionDate: date as Date,
        };
      })
      .filter(Boolean) as { friendId: string; connectionDate: Date }[];

    return mutualFriends;
  }

  async getFollowersWithStatus(userId: string): Promise<Array<{
    user: {
      _id: string;
      nome_completo: string;
      foto_perfil?: string;
      visibilidade_biblioteca?: string;
      isFollowing: boolean;
      isFollowedByMe: boolean;
      isMutual: boolean;
    }
  }>> {
    // 1) Quem ME SEGUE
    const followers = await this.connectionsModel
      .find({ following: userId })
      .populate('follower', '_id nome_completo foto_perfil visibilidade_biblioteca')
      .lean();

    // 2) Quem EU SIGO
    const following = await this.connectionsModel
      .find({ follower: userId })
      .populate('following', '_id nome_completo foto_perfil visibilidade_biblioteca')
      .lean();

    // Filtra conexões onde populate resultou em null (referência apagada no banco)
    const validFollowers = (followers as any[]).filter(c => {
      if (!c.follower) {
        console.warn(`ConnectionscvcvcService: connection ${c._id} has null follower (following=${userId})`);
        return false;
      }
      // c.follower pode ser objeto populado (com _id) ou ObjectId string
      const id = (c.follower as any)._id ? (c.follower as any)._id : c.follower;
      return !!id;
    });

    const validFollowing = (following as any[]).filter(c => {
      if (!c.following) {
        console.warn(`ConnectionsServvcvice: connection ${c._id} has null following (follower=${userId})`);
        return false;
      }
      const id = (c.following as any)._id ? (c.following as any)._id : c.following;
      return !!id;
    });

    // Cria sets com segurança
    const followersSet = new Set<string>(
      validFollowers.map(c => {
        const u = c.follower as any;
        const id = u._id ? u._id.toString() : u.toString();
        return id;
      })
    );

    const followingSet = new Set<string>(
      validFollowing.map(c => {
        const u = c.following as any;
        const id = u._id ? u._id.toString() : u.toString();
        return id;
      })
    );

    const map = new Map<string, any>();

    const upsert = (u: any, partial: { isFollowing?: boolean; isFollowedByMe?: boolean }) => {
      if (!u) return;
      const id = u._id ? u._id.toString() : (typeof u === 'string' ? u : null);
      if (!id) return;
      const prev = map.get(id) || {
        user: {
          _id: id,
          nome_completo: u.nome_completo || '',
          foto_perfil: u.foto_perfil,
          visibilidade_biblioteca: u.visibilidade_biblioteca,
          isFollowing: false,
          isFollowedByMe: false,
          isMutual: false,
        }
      };
      const next = {
        user: {
          ...prev.user,
          ...partial,
        }
      };
      next.user.isMutual = !!(next.user.isFollowing && next.user.isFollowedByMe);
      map.set(id, next);
    };

    // 3) Adiciona seguidores (eles -> eu)
    for (const conn of validFollowers) {
      const u = conn.follower as any;
      const id = u._id ? u._id.toString() : u.toString();
      upsert(u, {
        isFollowedByMe: true,
        isFollowing: followingSet.has(id),
      });
    }

    // 4) Adiciona seguidos (eu -> eles)
    for (const conn of validFollowing) {
      const u = conn.following as any;
      const id = u._id ? u._id.toString() : u.toString();
      upsert(u, {
        isFollowing: true,
        isFollowedByMe: followersSet.has(id),
      });
    }

    // 5) Resultado ordenado por nome (pt-BR)
    return Array.from(map.values()).sort((a, b) =>
      (a.user.nome_completo || '').localeCompare(b.user.nome_completo || '', 'pt-BR')
    );
  }

  async deleteConnection(follower: string, following: string): Promise<void> {
    await this.connectionsModel.deleteOne({ follower, following }).exec();
  }

  /**
   * Opcional: remove conexões órfãs (onde follower ou following é null).
   * Use com cautela e backup antes de executar em produção.
   */
  async cleanupOrphanConnections(): Promise<{ deletedCount: number }> {
    const res = await this.connectionsModel.deleteMany({ $or: [{ follower: null }, { following: null }] }).exec();
    console.warn(`ConnectionsService: cleaned orphan connections, deletedCount=${res.deletedCount}`);
    return { deletedCount: res.deletedCount ?? 0 };
  }
}
