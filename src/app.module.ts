import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import * as dotenv from 'dotenv';

import { UsersModule } from './user/users.module';
import { BooksModule } from './books/books.module';
import { LoansModule } from './loans/loans.module';
import { ConnectionsModule } from './connections/connections.module';
import { NotificationsModule } from './notifications/notifications.module';
import { RecommendationsModule } from './recommendations/recommendations.module';

dotenv.config();

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI!),

    UsersModule,
    BooksModule,
    LoansModule,
    ConnectionsModule,
    NotificationsModule,

    RecommendationsModule,
  ],
})
export class AppModule {}
