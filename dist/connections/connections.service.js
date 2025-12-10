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
exports.ConnectionsService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const connections_schema_1 = require("./schema/connections.schema");
const users_schema_1 = require("../user/schema/users.schema");
let ConnectionsService = class ConnectionsService {
    constructor(connectionsModel, userModel, notificationModel) {
        this.connectionsModel = connectionsModel;
        this.userModel = userModel;
        this.notificationModel = notificationModel;
    }
    async createConnection(follower, following) {
        const connection = new this.connectionsModel({ follower, following });
        return connection.save();
    }
    async getFollowers(userId) {
        return this.connectionsModel.find({ following: userId }).populate('follower').exec();
    }
    async isFollowing(followerId, followingId) {
        const connection = await this.connectionsModel.findOne({
            follower: followerId,
            following: followingId,
        });
        return !!connection;
    }
    async getFollowStatus(userId, friendId) {
        const isFollowing = await this.isFollowing(userId, friendId);
        const isFollowedBack = await this.isFollowing(friendId, userId);
        return { isFollowing, isFollowedBack };
    }
    async getFriendsNotifications(userId) {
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
    async getFollowing(userId) {
        return this.connectionsModel.find({ follower: userId }).populate('following').exec();
    }
    async getMutualFriendIds(userId) {
        const followingConnections = await this.connectionsModel.find({ follower: userId }).exec();
        const followerConnections = await this.connectionsModel.find({ following: userId }).exec();
        const followingMap = new Map(followingConnections
            .map(conn => {
            const key = conn.following ? conn.following.toString() : null;
            return key ? [key, conn.connectionDate] : null;
        })
            .filter(Boolean));
        const mutualFriends = followerConnections
            .map(conn => {
            const followerId = conn.follower ? conn.follower.toString() : null;
            if (!followerId)
                return null;
            const date = followingMap.get(followerId);
            if (!date)
                return null;
            return {
                friendId: followerId,
                connectionDate: date,
            };
        })
            .filter(Boolean);
        return mutualFriends;
    }
    async getFollowersWithStatus(userId) {
        const followers = await this.connectionsModel
            .find({ following: userId })
            .populate('follower', '_id nome_completo foto_perfil visibilidade_biblioteca')
            .lean();
        const following = await this.connectionsModel
            .find({ follower: userId })
            .populate('following', '_id nome_completo foto_perfil visibilidade_biblioteca')
            .lean();
        const validFollowers = followers.filter(c => {
            if (!c.follower) {
                console.warn(`ConnectionsService: connection ${c._id} has null follower (following=${userId})`);
                return false;
            }
            const id = c.follower._id ? c.follower._id : c.follower;
            return !!id;
        });
        const validFollowing = following.filter(c => {
            if (!c.following) {
                console.warn(`ConnectionsService: connection ${c._id} has null following (follower=${userId})`);
                return false;
            }
            const id = c.following._id ? c.following._id : c.following;
            return !!id;
        });
        const followersSet = new Set(validFollowers.map(c => {
            const u = c.follower;
            const id = u._id ? u._id.toString() : u.toString();
            return id;
        }));
        const followingSet = new Set(validFollowing.map(c => {
            const u = c.following;
            const id = u._id ? u._id.toString() : u.toString();
            return id;
        }));
        const map = new Map();
        const upsert = (u, partial) => {
            if (!u)
                return;
            const id = u._id ? u._id.toString() : (typeof u === 'string' ? u : null);
            if (!id)
                return;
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
                user: Object.assign(Object.assign({}, prev.user), partial)
            };
            next.user.isMutual = !!(next.user.isFollowing && next.user.isFollowedByMe);
            map.set(id, next);
        };
        for (const conn of validFollowers) {
            const u = conn.follower;
            const id = u._id ? u._id.toString() : u.toString();
            upsert(u, {
                isFollowedByMe: true,
                isFollowing: followingSet.has(id),
            });
        }
        for (const conn of validFollowing) {
            const u = conn.following;
            const id = u._id ? u._id.toString() : u.toString();
            upsert(u, {
                isFollowing: true,
                isFollowedByMe: followersSet.has(id),
            });
        }
        return Array.from(map.values()).sort((a, b) => (a.user.nome_completo || '').localeCompare(b.user.nome_completo || '', 'pt-BR'));
    }
    async deleteConnection(follower, following) {
        await this.connectionsModel.deleteOne({ follower, following }).exec();
    }
    async cleanupOrphanConnections() {
        var _a;
        const res = await this.connectionsModel.deleteMany({ $or: [{ follower: null }, { following: null }] }).exec();
        console.warn(`ConnectionsService: cleaned orphan connections, deletedCount=${res.deletedCount}`);
        return { deletedCount: (_a = res.deletedCount) !== null && _a !== void 0 ? _a : 0 };
    }
};
exports.ConnectionsService = ConnectionsService;
exports.ConnectionsService = ConnectionsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(connections_schema_1.Connections.name)),
    __param(1, (0, mongoose_1.InjectModel)(users_schema_1.Users.name)),
    __param(2, (0, mongoose_1.InjectModel)('Notification')),
    __metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model])
], ConnectionsService);
//# sourceMappingURL=connections.service.js.map