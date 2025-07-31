"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const notifications_controller_1 = require("./notifications.controller");
const notifications_service_1 = require("./notifications.service");
const notifications_schema_1 = require("./schemas/notifications.schema");
const common_2 = require("@nestjs/common");
const connections_module_1 = require("../connections/connections.module");
let NotificationsModule = class NotificationsModule {
};
exports.NotificationsModule = NotificationsModule;
exports.NotificationsModule = NotificationsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([{ name: 'Notification', schema: notifications_schema_1.NotificationSchema }]),
            (0, common_2.forwardRef)(() => connections_module_1.ConnectionsModule),
        ],
        providers: [notifications_service_1.NotificationsService],
        controllers: [notifications_controller_1.NotificationsController],
        exports: [notifications_service_1.NotificationsService, mongoose_1.MongooseModule],
    })
], NotificationsModule);
//# sourceMappingURL=notifications.module.js.map