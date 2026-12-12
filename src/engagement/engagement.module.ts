import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { EngagementController } from './engagement.controller';
import { EngagementService } from './engagement.service';

import { Users, UserSchema } from '../user/schema/users.schema';
import { Book, BookSchema } from '../books/schema/books.schema';
import { Connections, ConnectionsSchema } from '../connections/schema/connections.schema';
import { ReadingProgress, ReadingProgressSchema } from '../reading-progress/schemas/reading-progress.schema';
import { DeviceTokenSchema } from '../push/schemas/device-token.schema';

import { GamificationModule } from '../gamification/gamification.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PushModule } from '../push/push.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Users.name, schema: UserSchema },
      { name: Book.name, schema: BookSchema },
      { name: Connections.name, schema: ConnectionsSchema },
      { name: ReadingProgress.name, schema: ReadingProgressSchema },
      { name: 'DeviceToken', schema: DeviceTokenSchema },
    ]),
    forwardRef(() => GamificationModule),
    NotificationsModule,
    PushModule,
  ],
  controllers: [EngagementController],
  providers: [EngagementService],
})
export class EngagementModule {}
