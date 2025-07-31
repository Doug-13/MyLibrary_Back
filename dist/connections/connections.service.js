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
    async getFollowing(userId) {
        return this.connectionsModel.find({ follower: userId }).populate('following').exec();
    }
    async getMutualFriendIds(userId) {
        const followingConnections = await this.connectionsModel.find({ follower: userId }).exec();
        const followerConnections = await this.connectionsModel.find({ following: userId }).exec();
        const followingMap = new Map(followingConnections.map(conn => [conn.following.toString(), conn.connectionDate]));
        const mutualFriends = followerConnections
            .filter(conn => {
            const date = followingMap.get(conn.follower.toString());
            return !!date;
        })
            .map(conn => ({
            friendId: conn.follower.toString(),
            connectionDate: followingMap.get(conn.follower.toString()),
        }));
        return mutualFriends;
    }
    async getFriendsNotifications(userId) {
        const mutualFriendIds = await this.getMutualFriendIds(userId);
        if (mutualFriendIds.length === 0) {
            return [];
        }
        const notifications = await this.notificationModel
            .find({ recipient_id: { $in: mutualFriendIds } })
            .exec();
        return notifications;
    }
    async deleteConnection(follower, following) {
        await this.connectionsModel.deleteOne({ follower, following }).exec();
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