"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const connections_service_1 = require("../connections/connections.service");
let NotificationsService = class NotificationsService {
    constructor(notificationModel, connectionsService) {
        this.notificationModel = notificationModel;
        this.connectionsService = connectionsService;
    }
    async create(createNotificationDto) {
        const { recipient_id, user_id, messageType, book_id } = createNotificationDto;
        console.log('Tentando criar notificação com os dados:', createNotificationDto);
        const existingNotification = await this.notificationModel.findOne({
            recipient_id,
            messageType,
            book_id,
            user_id,
        });
        if (existingNotification) {
            console.log('Notificação existente encontrada:', existingNotification);
            Object.assign(existingNotification, createNotificationDto);
            console.log('Notificação existente atualizada:', existingNotification);
            return existingNotification.save();
        }
        console.log('Nenhuma notificação existente encontrada, criando uma nova.');
        const newNotification = new this.notificationModel(createNotificationDto);
        try {
            const savedNotification = await newNotification.save();
            console.log('Nova notificação salva com sucesso:', savedNotification);
            return savedNotification;
        }
        catch (error) {
            console.error('Erro ao salvar nova notificação:', error);
            throw error;
        }
    }
    async findAll(recipient_id) {
        return this.notificationModel.find({ recipient_id }).exec();
    }
    async findNotificationsWithUserAndBook(userId) {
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
    async getMutualFriendIdsWithDate(userId) {
        return this.connectionsService.getMutualFriendIds(userId);
    }
    async findNotificationsByRecipient(recipientId) {
        return this.notificationModel.find({ recipient_id: recipientId }).exec();
    }
    async findNotificationsForFriends(friendIds) {
        return this.notificationModel
            .find({
            user_id: { $in: friendIds },
        })
            .exec();
    }
    async findAllFriendsNotifications(userId) {
        const notifications = await this.notificationModel.aggregate([
            {
                $match: {
                    user_id: userId
                },
            },
            {
                $addFields: {
                    user_id: { $toObjectId: '$user_id' },
                    book_id: { $toObjectId: '$book_id' }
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
                $unwind: '$user_info'
            },
            {
                $unwind: '$book_info'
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
    async deleteNotification(followerId, followingId) {
        await this.notificationModel.deleteMany({
            recipient_id: followingId,
            sender_id: followerId,
            user_id: followerId,
        });
    }
    async markAsRead(id) {
        return this.notificationModel.findByIdAndUpdate(id, { status: 'read', read_at: new Date() }, { new: true });
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)('Notification')),
    __metadata("design:paramtypes", [mongoose_2.Model,
        connections_service_1.ConnectionsService])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map