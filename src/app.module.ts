// import { Module } from '@nestjs/common';
// import { AppController } from './app.controller';
// import { AppService } from './app.service';
// import { MongooseModule } from '@nestjs/mongoose';
// import { UserController } from './user/users.controller';
// import { UserService } from './user/users.service';
// import { UsersModule } from './user/users.module';
// import { Users, UserSchema } from './user/schema/users.schema';
// import { BooksService } from './books/books.service';
// import { BooksController } from './books/books.controller';
// import { BooksModule } from './books/books.module';
// import { Book, BookSchema } from './books/schema/books.schema';
// import { LoansModule } from './loans/loans.module';
// import { Loan, LoanSchema } from './loans/schemas/loan.schema/loan.schema';
// import { LoansService } from './loans/loans.service';
// import { LoansController } from './loans/loans.controller';
// import { ConnectionsModule } from './connections/connections.module';
// import { Connections, ConnectionsSchema } from './connections/schema/connections.schema';
// import { ConnectionsService } from './connections/connections.service';
// import { ConnectionsController } from './connections/connections.controller';
// import { NotificationsModule } from './notifications/notifications.module';

// @Module({
//   imports: [
    
//     MongooseModule.forRoot('mongodb://localhost:27017/bibliotech',),
//     MongooseModule.forFeature([{ name: Users.name, schema: UserSchema }]),
//     MongooseModule.forFeature([{ name: Book.name, schema: BookSchema }]),
//     MongooseModule.forFeature([{ name: Loan.name, schema: LoanSchema }]),
//     MongooseModule.forFeature([{ name: Connections.name, schema: ConnectionsSchema }]),
//     BooksModule,
//     LoansModule,
//     ConnectionsModule,
//     UsersModule,
//     NotificationsModule
//   ],
//   providers: [UserService, BooksService, LoansService, ConnectionsService],
//   controllers: [UserController, BooksController, LoansController, ConnectionsController],
// })
// export class AppModule {}
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import * as dotenv from 'dotenv';
dotenv.config();
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserController } from './user/users.controller';
import { UserService } from './user/users.service';
import { UsersModule } from './user/users.module';
import { Users, UserSchema } from './user/schema/users.schema';
import { BooksService } from './books/books.service';
import { BooksController } from './books/books.controller';
import { BooksModule } from './books/books.module';
import { Book, BookSchema } from './books/schema/books.schema';
import { LoansModule } from './loans/loans.module';
import { Loan, LoanSchema } from './loans/schemas/loan.schema/loan.schema';
import { LoansService } from './loans/loans.service';
import { LoansController } from './loans/loans.controller';
import { ConnectionsModule } from './connections/connections.module';
import { Connections, ConnectionsSchema } from './connections/schema/connections.schema';
import { ConnectionsService } from './connections/connections.service';
import { ConnectionsController } from './connections/connections.controller';
import { NotificationsModule } from './notifications/notifications.module';

// Seus imports e schemas continuam iguais...

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://localhost:27017/mydb'),
    MongooseModule.forFeature([{ name: Users.name, schema: UserSchema }]),
    MongooseModule.forFeature([{ name: Book.name, schema: BookSchema }]),
    MongooseModule.forFeature([{ name: Loan.name, schema: LoanSchema }]),
    MongooseModule.forFeature([{ name: Connections.name, schema: ConnectionsSchema }]),
    BooksModule,
    LoansModule,
    ConnectionsModule,
    UsersModule,
    NotificationsModule
  ],
  providers: [UserService, BooksService, LoansService, ConnectionsService],
  controllers: [UserController, BooksController, LoansController, ConnectionsController],
})
export class AppModule {}
