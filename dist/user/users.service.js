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
const users_dto_1 = require("./dto/users.dto");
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
        if (!user)
            throw new common_1.NotFoundException(`User with ID ${id} not found`);
        return {
            id: user._id,
            name: user.nome_completo,
            bio: user.sobremim,
            preferences: user.generos_favoritos,
            photos: user.foto_perfil,
            visibility: user.visibilidade_biblioteca,
        };
    }
    async findByIdRaw(id) {
        const user = await this.userModel.findById(id).exec();
        if (!user)
            throw new common_1.NotFoundException(`User with ID ${id} not found`);
        return user;
    }
    async findByFirebaseId(idFirebase) {
        return this.userModel.findOne({ idFirebase }).exec();
    }
    async findByFirebaseIdOrThrow(idFirebase) {
        const user = await this.findByFirebaseId(idFirebase);
        if (!user)
            throw new common_1.NotFoundException(`User with Firebase ID ${idFirebase} not found`);
        return user;
    }
    async findFirst30Users() {
        return this.userModel.find().limit(30).exec();
    }
    async registerUser(dto) {
        var _a, _b, _c, _d, _e, _f, _g;
        if (!(dto === null || dto === void 0 ? void 0 : dto.idFirebase))
            throw new common_1.NotFoundException('idFirebase é obrigatório');
        const exists = await this.findByFirebaseId(dto.idFirebase);
        if (exists) {
            return exists;
        }
        const toCreate = Object.assign(Object.assign({}, dto), { visibilidade_biblioteca: (_a = dto.visibilidade_biblioteca) !== null && _a !== void 0 ? _a : users_dto_1.LibraryVisibility.FRIENDS, generos_favoritos: (_b = dto.generos_favoritos) !== null && _b !== void 0 ? _b : [], sobremim: (_c = dto.sobremim) !== null && _c !== void 0 ? _c : '', telefone: (_d = dto.telefone) !== null && _d !== void 0 ? _d : '', notifications: (_e = dto.notifications) !== null && _e !== void 0 ? _e : {}, theme: (_f = dto.theme) !== null && _f !== void 0 ? _f : users_dto_1.ThemePref.SYSTEM, language: (_g = dto.language) !== null && _g !== void 0 ? _g : users_dto_1.LanguagePref.PT_BR });
        const newUser = new this.userModel(toCreate);
        return newUser.save();
    }
    async create(dto) {
        const newUser = new this.userModel(dto);
        return newUser.save();
    }
    async createStrict(dto) {
        const exists = await this.findByFirebaseId(dto.idFirebase);
        if (exists)
            throw new common_1.ConflictException('idFirebase já cadastrado');
        try {
            return await this.create(dto);
        }
        catch (e) {
            if ((e === null || e === void 0 ? void 0 : e.code) === 11000)
                throw new common_1.ConflictException('idFirebase duplicado');
            throw e;
        }
    }
    async upsertByFirebase(dto) {
        const { idFirebase, nome_completo, email, foto_perfil } = dto;
        if (!idFirebase || !nome_completo || !email) {
            throw new common_1.NotFoundException('Campos obrigatórios: idFirebase, nome_completo, email');
        }
        console.log('🔍 [upsertByFirebase] Iniciando para:', idFirebase);
        const setFields = {
            nome_completo,
            email,
        };
        if (foto_perfil) {
            setFields.foto_perfil = foto_perfil;
        }
        const setOnInsertFields = {
            idFirebase,
            visibilidade_biblioteca: users_dto_1.LibraryVisibility.FRIENDS,
            generos_favoritos: [],
            sobremim: '',
            telefone: '',
            notifications: {
                push: true,
                email: true,
                loanRequests: true,
                returns: true,
                friends: true,
            },
            theme: users_dto_1.ThemePref.SYSTEM,
            language: users_dto_1.LanguagePref.PT_BR,
            data_cadastro: new Date(),
        };
        const update = {
            $set: setFields,
            $setOnInsert: setOnInsertFields,
        };
        console.log('📝 Update object:', JSON.stringify(update, null, 2));
        try {
            const user = await this.userModel.findOneAndUpdate({ idFirebase }, update, {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true,
                runValidators: true,
            }).exec();
            console.log('✅ Usuário Google salvo/atualizado:', user._id);
            return user;
        }
        catch (e) {
            console.error('❌ Erro no upsertByFirebase:', e);
            if ((e === null || e === void 0 ? void 0 : e.code) === 11000) {
                const existing = await this.findByFirebaseId(idFirebase);
                if (existing) {
                    console.log('⚠️ Usuário já existe, retornando existente');
                    return existing;
                }
            }
            throw e;
        }
    }
    async updatePrefs(idFirebase, dto) {
        const user = await this.findByFirebaseId(idFirebase);
        if (!user) {
            throw new common_1.NotFoundException(`User with Firebase ID ${idFirebase} not found`);
        }
        const $set = {};
        if (dto.theme !== undefined) {
            $set.theme = dto.theme;
        }
        if (dto.language !== undefined) {
            $set.language = dto.language;
        }
        if (dto.visibilidade_biblioteca !== undefined) {
            $set.visibilidade_biblioteca = dto.visibilidade_biblioteca;
        }
        if (dto.notifications) {
            const notif = dto.notifications;
            const keys = Object.keys(notif);
            for (const key of keys) {
                if (notif[key] !== undefined) {
                    $set[`notifications.${key}`] = notif[key];
                }
            }
        }
        console.log('🔄 Atualizando preferências:', idFirebase, $set);
        return this.userModel.findOneAndUpdate({ idFirebase }, { $set }, { new: true, runValidators: true }).exec();
    }
    async update(idFirebase, dto) {
        const user = await this.findByFirebaseId(idFirebase);
        if (!user)
            throw new common_1.NotFoundException(`User with Firebase ID ${idFirebase} not found`);
        return this.userModel.findOneAndUpdate({ idFirebase }, dto, { new: true }).exec();
    }
    async updateById(userId, dto) {
        const exists = await this.userModel.exists({ _id: userId });
        if (!exists)
            throw new common_1.NotFoundException(`User with ID ${userId} not found`);
        return this.userModel.findByIdAndUpdate(userId, dto, { new: true }).exec();
    }
    async updatePrefsById(userId, dto) {
        var _a;
        const exists = await this.userModel.exists({ _id: userId });
        if (!exists)
            throw new common_1.NotFoundException(`User with ID ${userId} not found`);
        const $set = {};
        if (dto.theme !== undefined)
            $set.theme = dto.theme;
        if (dto.language !== undefined)
            $set.language = dto.language;
        if (dto.visibilidade_biblioteca !== undefined) {
            $set.visibilidade_biblioteca = dto.visibilidade_biblioteca;
        }
        if (dto.notifications) {
            const notif = dto.notifications;
            for (const key of Object.keys(notif)) {
                $set[`notifications.${key}`] = (_a = notif[key]) !== null && _a !== void 0 ? _a : undefined;
            }
        }
        return this.userModel.findByIdAndUpdate(userId, { $set }, { new: true }).exec();
    }
    async remove(id) {
        const result = await this.userModel.findByIdAndDelete(id).exec();
        if (!result)
            throw new common_1.NotFoundException(`User with ID ${id} not found`);
        return result;
    }
};
exports.UserService = UserService;
exports.UserService = UserService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(users_schema_1.Users.name)),
    __metadata("design:paramtypes", [mongoose_2.Model])
], UserService);
//# sourceMappingURL=users.service.js.map