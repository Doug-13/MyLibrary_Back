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
exports.UserController = void 0;
const common_1 = require("@nestjs/common");
const users_service_1 = require("./users.service");
const users_dto_1 = require("./dto/users.dto");
const connections_service_1 = require("../connections/connections.service");
const books_service_1 = require("../books/books.service");
let UserController = class UserController {
    constructor(userService, connectionsService, booksService) {
        this.userService = userService;
        this.connectionsService = connectionsService;
        this.booksService = booksService;
    }
    async findAll() {
        return this.userService.findAll();
    }
    async findUserAndFriends(userId) {
        const user = await this.userService.findById(userId);
        const followers = await this.connectionsService.getFollowers(userId);
        const following = await this.connectionsService.getFollowing(userId);
        const books = await this.booksService.getBooksByUserId(userId);
        return {
            user,
            books,
            friends: [...followers.map((f) => f.follower), ...following.map((f) => f.following)],
        };
    }
    async findOne(idFirebase) {
        console.log('[GET /users/:idFirebase] idFirebase:', idFirebase);
        return this.userService.findByFirebaseId(idFirebase);
    }
    async findFirst30UsersWithFollowStatus(userId) {
        const users = await this.userService.findFirst30Users();
        const followingConnections = await this.connectionsService.getFollowing(userId);
        const followingIds = followingConnections.map((connection) => connection.following._id.toString());
        const usersWithStatus = users.map((user) => (Object.assign(Object.assign({}, user.toObject()), { isFollowing: followingIds.includes(user._id.toString()) })));
        return usersWithStatus;
    }
    async create(createUserDTO) {
        return this.userService.create(createUserDTO);
    }
    async update(idFirebase, updateUserDTO) {
        return this.userService.update(idFirebase, updateUserDTO);
    }
    async remove(id) {
        return this.userService.remove(id);
    }
};
exports.UserController = UserController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], UserController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':userId/friends'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UserController.prototype, "findUserAndFriends", null);
__decorate([
    (0, common_1.Get)(':idFirebase'),
    __param(0, (0, common_1.Param)('idFirebase')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UserController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':userId/first30-with-follow-status'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UserController.prototype, "findFirst30UsersWithFollowStatus", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [users_dto_1.CreateUserDTO]),
    __metadata("design:returntype", Promise)
], UserController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':idFirebase'),
    __param(0, (0, common_1.Param)('idFirebase')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], UserController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], UserController.prototype, "remove", null);
exports.UserController = UserController = __decorate([
    (0, common_1.Controller)('users'),
    __metadata("design:paramtypes", [users_service_1.UserService,
        connections_service_1.ConnectionsService,
        books_service_1.BooksService])
], UserController);
//# sourceMappingURL=users.controller.js.map