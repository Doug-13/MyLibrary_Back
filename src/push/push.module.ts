import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { PushController } from './push.controller';
import { PushTokensService } from './push.service';
import { FcmService } from './fcm.service';

import { DeviceTokenSchema } from './schemas/device-token.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'DeviceToken', schema: DeviceTokenSchema },
    ]),
  ],
  controllers: [PushController],
  providers: [PushTokensService, FcmService],
  exports: [PushTokensService, FcmService], // ✅ ESSENCIAL p/ NotificationsModule enxergar
})
export class PushModule {}
