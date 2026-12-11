// src/auth/auth.module.ts
import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { Users, UserSchema } from '../user/schema/users.schema';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { Public } from './decorators';

@Controller('health')
class HealthController {
  @Public()
  @Get()
  ok() {
    return { ok: true };
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Users.name, schema: UserSchema }])],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: FirebaseAuthGuard }],
})
export class AuthModule {}
