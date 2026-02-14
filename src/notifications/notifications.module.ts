// notifications.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationSchema } from './schemas/notifications.schema';
import { forwardRef } from '@nestjs/common';
import { ConnectionsModule } from '../connections/connections.module';
import { PushModule } from '../push/push.module'; // ✅

@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Notification', schema: NotificationSchema }]),
    forwardRef(() => ConnectionsModule), // Forward ref to handle circular dependencies
    PushModule, // ✅ AQUI resolve o "?"
  ],
  providers: [NotificationsService],
  controllers: [NotificationsController],
  exports: [NotificationsService, MongooseModule], // Export MongooseModule and NotificationsService
})
export class NotificationsModule { }
