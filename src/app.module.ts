import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import * as dotenv from 'dotenv';

import { UsersModule } from './user/users.module';
import { BooksModule } from './books/books.module';
import { LoansModule } from './loans/loans.module';
import { ConnectionsModule } from './connections/connections.module';
import { NotificationsModule } from './notifications/notifications.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { GamificationModule } from './gamification/gamification.module';
import { ReadingProgressModule } from './reading-progress/reading-progress.module';
import { ChallengesModule } from './challenges/challenges.module';
import { CommunitiesModule } from './communities/communities.module';
import { BadgesModule } from './badges/badges.module';
import { ReadingJournalModule } from './readingjournal/readingjournal.module';
import { AuthModule } from './auth/auth.module';
import { EngagementModule } from './engagement/engagement.module';
import { StorageModule } from './storage/storage.module';
import { LibrariesModule } from './libraries/libraries.module';

dotenv.config();

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI!),
    AuthModule,
    UsersModule,
    BooksModule,
    LoansModule,
    ConnectionsModule,
    NotificationsModule,
    RecommendationsModule,
    GamificationModule,
    ReadingProgressModule,
    ChallengesModule,
    CommunitiesModule,
    BadgesModule,
    ReadingJournalModule,
    EngagementModule,
    StorageModule,
    LibrariesModule,
  ],
})
export class AppModule {}
