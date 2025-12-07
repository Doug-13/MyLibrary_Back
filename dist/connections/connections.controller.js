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
exports.ConnectionsController = void 0;
const common_1 = require("@nestjs/common");
const connections_service_1 = require("./connections.service");
let ConnectionsController = class ConnectionsController {
    constructor(connectionsService) {
        this.connectionsService = connectionsService;
    }
    async createConnection(follower, following) {
        return this.connectionsService.createConnection(follower, following);
    }
    async getFollowers(userId) {
        return this.connectionsService.getFollowers(userId);
    }
    async getFollowStatus(userId, friendId) {
        return this.connectionsService.getFollowStatus(userId, friendId);
    }
    async getMutualFriendIds(userId) {
        const mutualFriendIds = await this.connectionsService.getMutualFriendIds(userId);
        return mutualFriendIds;
    }
    async getFollowing(userId) {
        return this.connectionsService.getFollowing(userId);
    }
    async getFollowersWithStatus(userId) {
        return this.connectionsService.getFollowersWithStatus(userId);
    }
    async deleteConnection(followerId, followingId) {
        return this.connectionsService.deleteConnection(followerId, followingId);
    }
};
exports.ConnectionsController = ConnectionsController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)('follower')),
    __param(1, (0, common_1.Body)('following')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ConnectionsController.prototype, "createConnection", null);
__decorate([
    (0, common_1.Get)(':userId/followers'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ConnectionsController.prototype, "getFollowers", null);
__decorate([
    (0, common_1.Get)(':userId/follow-status/:friendId'),
    __param(0, (0, common_1.Param)('userId')),
    __param(1, (0, common_1.Param)('friendId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ConnectionsController.prototype, "getFollowStatus", null);
__decorate([
    (0, common_1.Get)(':userId/mutual-friend-ids'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ConnectionsController.prototype, "getMutualFriendIds", null);
__decorate([
    (0, common_1.Get)(':userId/following'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ConnectionsController.prototype, "getFollowing", null);
__decorate([
    (0, common_1.Get)(':userId/followers-with-status'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ConnectionsController.prototype, "getFollowersWithStatus", null);
__decorate([
    (0, common_1.Delete)(':followerId/:followingId'),
    __param(0, (0, common_1.Param)('followerId')),
    __param(1, (0, common_1.Param)('followingId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ConnectionsController.prototype, "deleteConnection", null);
exports.ConnectionsController = ConnectionsController = __decorate([
    (0, common_1.Controller)('connections'),
    __metadata("design:paramtypes", [connections_service_1.ConnectionsService])
], ConnectionsController);
//# sourceMappingURL=connections.controller.js.map