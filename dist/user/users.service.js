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
exports.UserService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const users_schema_1 = require("./schema/users.schema");
let UserService = class UserService {
    constructor(userModel) {
        this.userModel = userModel;
    }
    async findAll() {
        return this.userModel.find().exec();
    }
    async findById(id) {
        const user = await this.userModel.findById(id).exec();
        if (!user) {
            throw new common_1.NotFoundException(`User with ID ${id} not found`);
        }
        return {
            id: user._id,
            name: user.nome_completo,
            bio: user.sobremim,
            preferences: user.generos_favoritos,
            photos: user.foto_perfil,
            visibility: user.visibilidade_biblioteca,
        };
    }
    async findByFirebaseId(idFirebase) {
        const user = await this.userModel.findOne({ idFirebase }).exec();
        if (!user) {
            throw new common_1.NotFoundException(`User with Firebase ID ${idFirebase} not found`);
        }
        return user;
    }
    async findFirst30Users() {
        return this.userModel.find().limit(30).exec();
    }
    async create(createUserDTO) {
        const newUser = new this.userModel(createUserDTO);
        return newUser.save();
    }
    async update(idFirebase, updateUserDTO) {
        const user = await this.findByFirebaseId(idFirebase);
        if (!user) {
            throw new common_1.NotFoundException(`User with Firebase ID ${idFirebase} not found`);
        }
        return this.userModel
            .findOneAndUpdate({ idFirebase }, updateUserDTO, { new: true })
            .exec();
    }
    async remove(id) {
        const result = await this.userModel.findByIdAndDelete(id).exec();
        if (!result) {
            throw new common_1.NotFoundException(`User with ID ${id} not found`);
        }
    }
};
exports.UserService = UserService;
exports.UserService = UserService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(users_schema_1.Users.name)),
    __metadata("design:paramtypes", [mongoose_2.Model])
], UserService);
//# sourceMappingURL=users.service.js.map