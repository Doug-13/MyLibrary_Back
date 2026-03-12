import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConnectionsService } from './connections.service';
import { ConnectionsController } from './connections.controller';
import { Connections, ConnectionsSchema } from './schema/connections.schema';
import { UsersModule } from '../user/users.module'; // Importe o UsersModule
import { NotificationsModule } from '../notifications/notifications.module';
import { forwardRef } from '@nestjs/common';
import { GamificationModule } from '../gamification/gamification.module'


@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'Connections', schema: ConnectionsSchema }]),
    forwardRef(() => UsersModule), // Certifique-se de que UsersModule é importado
    forwardRef(() => GamificationModule),
    forwardRef(() => NotificationsModule),
  ],
  providers: [ConnectionsService],
  controllers: [ConnectionsController],
  exports: [ConnectionsService],
})
export class ConnectionsModule {}
