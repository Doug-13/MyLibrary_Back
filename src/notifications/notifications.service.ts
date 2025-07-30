import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { NotificationDocument } from './schemas/notifications.schema';
import { CreateNotificationDto } from './dto/CreateNotificationDto';
import { ConnectionsService } from '../connections/connections.service'; // Importa o serviço de conexões


// import { UserBookDto } from './dto/UserBookDto';
// import { UserDocument } from 'src/user/schema/users.schema';  // Corrigindo a importação do UserDocument
// import { BookDocument } from 'src/books/schema/books.schema';  // Corrigindo a importação do BookDocument

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel('Notification') private readonly notificationModel: Model<NotificationDocument>,
    private readonly connectionsService: ConnectionsService,
    // @InjectModel('users') private readonly userModel: Model<UserDocument>,  // Alterado para 'users'
    // @InjectModel('Book') private readonly bookModel: Model<BookDocument>,  // Injeção do modelo Book
  ) { }

  // Método para criar uma nova notificação
  async create(createNotificationDto: CreateNotificationDto): Promise<NotificationDocument> {
    const { recipient_id, user_id, messageType, book_id } = createNotificationDto;

    // Log para verificar os valores que estão sendo passados para a criação
    console.log('Tentando criar notificação com os dados:', createNotificationDto);

    // Tente encontrar uma notificação existente com os mesmos campos principais
    const existingNotification = await this.notificationModel.findOne({
      recipient_id,
      messageType,
      book_id,
      user_id,
    });

    // Log para verificar se encontramos uma notificação existente
    if (existingNotification) {
      console.log('Notificação existente encontrada:', existingNotification);

      // Sobrescreve os campos atualizados na notificação existente
      Object.assign(existingNotification, createNotificationDto);
      console.log('Notificação existente atualizada:', existingNotification);

      return existingNotification.save();
    }

    // Log para verificar que não encontramos uma notificação existente
    console.log('Nenhuma notificação existente encontrada, criando uma nova.');

    // Se não existir, cria uma nova notificação
    const newNotification = new this.notificationModel(createNotificationDto);

    try {
      const savedNotification = await newNotification.save();
      console.log('Nova notificação salva com sucesso:', savedNotification);
      return savedNotification;
    } catch (error) {
      console.error('Erro ao salvar nova notificação:', error);
      throw error; // Repassa o erro para que possa ser tratado ou logado em outro lugar
    }
  }

  // Método para buscar todas as notificações de um destinatário específico
  async findAll(recipient_id: string): Promise<NotificationDocument[]> {
    return this.notificationModel.find({ recipient_id }).exec();
  }

  async findNotificationsWithUserAndBook(userId: string): Promise<any[]> {
    return this.notificationModel.aggregate([
      {
        $match: {
          $or: [
            { recipient_id: userId },
            { recipient_id: 'allFriends' }
          ]
        }
      },
      {
        $addFields: {
          user_id: { $toObjectId: "$user_id" },
          book_id: { $toObjectId: { $ifNull: ["$book_id", null] } }
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "user_id",
          foreignField: "_id",
          as: "user_info"
        }
      },
      {
        $lookup: {
          from: "books",
          localField: "book_id",
          foreignField: "_id",
          as: "book_info"
        }
      },
      { $unwind: { path: "$user_info", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$book_info", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          recipient_id: 1,
          created_at: 1,
          user_id: 1,
          messageType: 1,
          sender_image_url: { $ifNull: ["$user_info.foto_perfil", null] },
          nome_completo: { $ifNull: ["$user_info.nome_completo", null] },
          foto_perfil: { $ifNull: ["$user_info.foto_perfil", null] },
          titleBook: { $ifNull: ["$book_info.title", null] },
          imageBook: { $ifNull: ["$book_info.image_url", null] }
        }
      }
    ]);
  }
  

  async getMutualFriendIdsWithDate(userId: string): Promise<{ friendId: string; connectionDate: Date }[]> {
    return this.connectionsService.getMutualFriendIds(userId);
  }

  async findNotificationsByRecipient(recipientId: string): Promise<any[]> {
    return this.notificationModel.find({ recipient_id: recipientId }).exec();
  }

  async findNotificationsForFriends(friendIds: string[]): Promise<NotificationDocument[]> {
    return this.notificationModel
      .find({
        user_id: { $in: friendIds }, // Busca notificações relacionadas aos amigos mútuos
      })
      .exec();
  }
  async findAllFriendsNotifications(userId: string) {
    const notifications = await this.notificationModel.aggregate([
      {
        $match: {
          // recipient_id: 'allFriends',  // Este valor pode ser um string ou ObjectId
          user_id: userId  // Verifique se 'userId' está correto e no formato desejado
        },
      },
      {
        $addFields: {
          user_id: { $toObjectId: '$user_id' },  // Transforma 'user_id' para ObjectId
          book_id: { $toObjectId: '$book_id' }  // Transforma 'book_id' para ObjectId
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user_info'
        },
      },
      {
        $lookup: {
          from: 'books',
          localField: 'book_id',
          foreignField: '_id',
          as: 'book_info'
        },
      },
      {
        $unwind: '$user_info'  // Desestrutura a informação do usuário
      },
      {
        $unwind: '$book_info'  // Desestrutura a informação do livro
      },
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
          titleBook: '$book_info.title',
          imageBook: '$book_info.image_url',
          status: 1,
          message: 1,
          read_at: 1,
        },
      }
    ]);

    return notifications;
  }


  async deleteNotification(followerId: string, followingId: string): Promise<void> {
    // Encontrar e excluir as notificações relacionadas ao usuário que deixou de seguir
    await this.notificationModel.deleteMany({
      recipient_id: followingId,
      sender_id: followerId,
      user_id: followerId,
    });
    // console.log(`Notificação de ${followerId} para ${followingId} deletada com sucesso`);
  }

  // Método para marcar uma notificação como lida
  async markAsRead(id: string): Promise<NotificationDocument | null> {
    return this.notificationModel.findByIdAndUpdate(
      id,
      { status: 'read', read_at: new Date() },
      { new: true }, // Retorna o documento atualizado
    );
  }
}
