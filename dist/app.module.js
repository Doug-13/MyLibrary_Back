"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const dotenv = require("dotenv");
dotenv.config();
const users_controller_1 = require("./user/users.controller");
const users_service_1 = require("./user/users.service");
const users_module_1 = require("./user/users.module");
const users_schema_1 = require("./user/schema/users.schema");
const books_service_1 = require("./books/books.service");
const books_controller_1 = require("./books/books.controller");
const books_module_1 = require("./books/books.module");
const books_schema_1 = require("./books/schema/books.schema");
const loans_module_1 = require("./loans/loans.module");
const loan_schema_1 = require("./loans/schemas/loan.schema/loan.schema");
const loans_service_1 = require("./loans/loans.service");
const loans_controller_1 = require("./loans/loans.controller");
const connections_module_1 = require("./connections/connections.module");
const connections_schema_1 = require("./connections/schema/connections.schema");
const connections_service_1 = require("./connections/connections.service");
const connections_controller_1 = require("./connections/connections.controller");
const notifications_module_1 = require("./notifications/notifications.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://localhost:27017/mydb'),
            mongoose_1.MongooseModule.forFeature([{ name: users_schema_1.Users.name, schema: users_schema_1.UserSchema }]),
            mongoose_1.MongooseModule.forFeature([{ name: books_schema_1.Book.name, schema: books_schema_1.BookSchema }]),
            mongoose_1.MongooseModule.forFeature([{ name: loan_schema_1.Loan.name, schema: loan_schema_1.LoanSchema }]),
            mongoose_1.MongooseModule.forFeature([{ name: connections_schema_1.Connections.name, schema: connections_schema_1.ConnectionsSchema }]),
            books_module_1.BooksModule,
            loans_module_1.LoansModule,
            connections_module_1.ConnectionsModule,
            users_module_1.UsersModule,
            notifications_module_1.NotificationsModule
        ],
        providers: [users_service_1.UserService, books_service_1.BooksService, loans_service_1.LoansService, connections_service_1.ConnectionsService],
        controllers: [users_controller_1.UserController, books_controller_1.BooksController, loans_controller_1.LoansController, connections_controller_1.ConnectionsController],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map