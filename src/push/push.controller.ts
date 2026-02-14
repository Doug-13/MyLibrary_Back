// src/push/push.controller.ts
import { Body, Controller, Post } from '@nestjs/common';
import { RegisterTokenDto } from './dto/register-token.dto';
import { PushTokensService } from './push.service';

@Controller('push')
export class PushController {
  constructor(private readonly pushTokens: PushTokensService) {}

  @Post('register')
  async register(@Body() dto: RegisterTokenDto) {
    return this.pushTokens.upsertToken(dto.user_id, dto.token, dto.platform);
  }
}
