import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Connections } from './schema/connections.schema';
import { Users } from '../user/schema/users.schema'; // Corrija a importação para o modelo User
import { NotificationDocument } from '../notifications/schemas/notifications.schema';

@Injectable()
export class ConnectionsService {
  constructor(
    @InjectModel(Connections.name) private connectionsModel: Model<Connections>,
    @InjectModel(Users.name) private userModel: Model<Users>,
    @InjectModel('Notification') private notificationModel: Model<NotificationDocument>, // Adicione esta linha
  ) { }

  async createConnection(follower: string, following: string): Promise<Connections> {
    const connection = new this.connectionsModel({ follower, following });
    return connection.save();
  }

  async getFollowers(userId: string): Promise<Connections[]> {
    return this.connectionsModel.find({ following: userId }).populate('follower').exec();
  }

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const connection = await this.connectionsModel.findOne({
      follower: followerId,
      following: followingId,
    });
    return !!connection; // Returns true if the connection exists
  }

  async getFollowStatus(userId: string, friendId: string): Promise<{ isFollowing: boolean; isFollowedBack: boolean }> {
    const isFollowing = await this.isFollowing(userId, friendId);
    const isFollowedBack = await this.isFollowing(friendId, userId);
    return { isFollowing, isFollowedBack };
  }

  async getFriendsNotifications(userId: string): Promise<any[]> {
    // Obtenha os IDs de amigos mútuos
    const mutualFriendIds = await this.getMutualFriendIds(userId);

    if (mutualFriendIds.length === 0) {
      return []; // Retorna vazio caso não tenha amigos mútuos
    }

    // Obtenha notificações relacionadas aos amigos mútuos
    const notifications = await this.notificationModel
      .find({ recipient_id: { $in: mutualFriendIds } }) // Busca notificações com recipient_id dos amigos mútuos
      .exec();

    return notifications;
  }

  async getFollowing(userId: string): Promise<Connections[]> {
    return this.connectionsModel.find({ follower: userId }).populate('following').exec();
  }

  async getMutualFriendIds(userId: string): Promise<{ friendId: string; connectionDate: Date }[]> {
    // Busca as conexões onde o usuário é o seguidor
    const followingConnections = await this.connectionsModel.find({ follower: userId }).exec();

    // Busca as conexões onde o usuário é seguido
    const followerConnections = await this.connectionsModel.find({ following: userId }).exec();

    // Mapeia os IDs e datas de conexão
    const followingMap = new Map(
      followingConnections.map(conn => [conn.following.toString(), conn.connectionDate]),
    );
    const mutualFriends = followerConnections
      .filter(conn => {
        const date = followingMap.get(conn.follower.toString());
        return !!date; // Garante que existe uma data
      })
      .map(conn => ({
        friendId: conn.follower.toString(),
        connectionDate: followingMap.get(conn.follower.toString()) as Date, // agora o TS sabe que não é undefined
      }));
    return mutualFriends;
  }

  async getFollowersWithStatus(userId: string): Promise<Array<{
    user: {
      _id: string;
      nome_completo: string;
      foto_perfil?: string;
      visibilidade_biblioteca?: string;
      isFollowing: boolean;      // eu -> ele(a)
      isFollowedByMe: boolean;   // ele(a) -> eu
      isMutual: boolean;         // ambos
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

    // Conjuntos para checagem O(1)
    const followersSet = new Set<string>(followers.map(c => c.follower._id.toString()));   // eles -> eu
    const followingSet = new Set<string>(following.map(c => c.following._id.toString()));  // eu -> eles

    // Mapa unificado por usuário
    const map = new Map<string, any>();

    // Helper para inserir/atualizar
    const upsert = (u: any, partial: { isFollowing?: boolean; isFollowedByMe?: boolean }) => {
      const id = u._id.toString();
      const prev = map.get(id) || {
        user: {
          _id: id,
          nome_completo: u.nome_completo,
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
    for (const conn of followers) {
      const u = conn.follower as any;
      upsert(u, {
        isFollowedByMe: true,
        isFollowing: followingSet.has(u._id.toString()),
      });
    }

    // 4) Adiciona seguidos (eu -> eles)
    for (const conn of following) {
      const u = conn.following as any;
      upsert(u, {
        isFollowing: true,
        isFollowedByMe: followersSet.has(u._id.toString()),
      });
    }

    // 5) Resultado ordenado opcionalmente por nome
    return Array.from(map.values()).sort((a, b) =>
      (a.user.nome_completo || '').localeCompare(b.user.nome_completo || '', 'pt-BR')
    );
  }

  async deleteConnection(follower: string, following: string): Promise<void> {
    await this.connectionsModel.deleteOne({ follower, following }).exec();
  }

}

