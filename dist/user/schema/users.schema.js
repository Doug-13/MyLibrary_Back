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
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserSchema = exports.Users = exports.NotificationPrefsSchema = exports.NotificationPrefs = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
let NotificationPrefs = class NotificationPrefs {
};
exports.NotificationPrefs = NotificationPrefs;
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], NotificationPrefs.prototype, "push", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], NotificationPrefs.prototype, "email", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], NotificationPrefs.prototype, "loanRequests", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], NotificationPrefs.prototype, "returns", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], NotificationPrefs.prototype, "friends", void 0);
exports.NotificationPrefs = NotificationPrefs = __decorate([
    (0, mongoose_1.Schema)({ _id: false })
], NotificationPrefs);
exports.NotificationPrefsSchema = mongoose_1.SchemaFactory.createForClass(NotificationPrefs);
let Users = class Users extends mongoose_2.Document {
};
exports.Users = Users;
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Users.prototype, "nome_completo", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "username", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true, index: true }),
    __metadata("design:type", String)
], Users.prototype, "idFirebase", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, lowercase: true, index: true }),
    __metadata("design:type", String)
], Users.prototype, "email", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "sobremim", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "telefone", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "foto_perfil", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "endereco", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "data_nascimento", void 0);
__decorate([
    (0, mongoose_1.Prop)({
        type: String,
        enum: ['public', 'friends', 'private']
    }),
    __metadata("design:type", String)
], Users.prototype, "visibilidade_biblioteca", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], Users.prototype, "generos_favoritos", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "cod_usuario", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Users.prototype, "expoPushToken", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: exports.NotificationPrefsSchema, default: () => ({}) }),
    __metadata("design:type", NotificationPrefs)
], Users.prototype, "notifications", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['light', 'dark', 'system'], default: 'system' }),
    __metadata("design:type", String)
], Users.prototype, "theme", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: String, enum: ['pt-BR', 'en-US'], default: 'pt-BR' }),
    __metadata("design:type", String)
], Users.prototype, "language", void 0);
exports.Users = Users = __decorate([
    (0, mongoose_1.Schema)({ timestamps: { createdAt: 'data_cadastro', updatedAt: 'data_atualizacao' } })
], Users);
exports.UserSchema = mongoose_1.SchemaFactory.createForClass(Users);
//# sourceMappingURL=users.schema.js.map