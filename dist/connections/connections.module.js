"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConnectionsModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const connections_service_1 = require("./connections.service");
const connections_controller_1 = require("./connections.controller");
const connections_schema_1 = require("./schema/connections.schema");
const users_module_1 = require("../user/users.module");
const notifications_module_1 = require("../notifications/notifications.module");
const common_2 = require("@nestjs/common");
let ConnectionsModule = class ConnectionsModule {
};
exports.ConnectionsModule = ConnectionsModule;
exports.ConnectionsModule = ConnectionsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([{ name: 'Connections', schema: connections_schema_1.ConnectionsSchema }]),
            (0, common_2.forwardRef)(() => users_module_1.UsersModule),
            (0, common_2.forwardRef)(() => notifications_module_1.NotificationsModule),
        ],
        providers: [connections_service_1.ConnectionsService],
        controllers: [connections_controller_1.ConnectionsController],
        exports: [connections_service_1.ConnectionsService],
    })
], ConnectionsModule);
//# sourceMappingURL=connections.module.js.map