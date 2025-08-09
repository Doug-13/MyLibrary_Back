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

  async getFollowersWithStatus(userId: string): Promise<any[]> {
    const followers = await this.connectionsModel
      .find({ following: userId })
      .populate('follower')
      .exec();

    const result = await Promise.all(
      followers.map(async (conn) => {
        const followerUser = conn.follower as any;

        const isFollowing = await this.isFollowing(userId, followerUser._id.toString());
        const isFollowedByMe = await this.isFollowing(followerUser._id.toString(), userId);

        return {
          user: {
            _id: followerUser._id,
            nome_completo: followerUser.nome_completo,
            foto_perfil: followerUser.foto_perfil,
            isFollowing,
            isFollowedByMe,
            visibilidade_biblioteca:followerUser.visibilidade_biblioteca
          }
        };
      })
    );

    return result;
  }

  async deleteConnection(follower: string, following: string): Promise<void> {
    await this.connectionsModel.deleteOne({ follower, following }).exec();
  }

}

