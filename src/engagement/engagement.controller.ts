// src/engagement/engagement.controller.ts
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { Public } from '../auth/decorators';
import { EngagementService } from './engagement.service';

@Controller('engagement')
export class EngagementController {
  constructor(private readonly engagement: EngagementService) {}

  /** Dados privados: com token, só o próprio usuário. */
  private assertSelf(req: any, userId: string) {
    if (req.user?.id && req.user.id !== String(userId)) {
      throw new ForbiddenException('Acesso negado');
    }
  }

  // GET /engagement/:userId/home
  @Get(':userId/home')
  async home(@Param('userId') userId: string, @Req() req: any) {
    this.assertSelf(req, userId);
    return this.engagement.getHome(userId);
  }

  // GET /engagement/:userId/similar-readers?limit=20
  @Get(':userId/similar-readers')
  async similarReaders(@Param('userId') userId: string, @Query('limit') limit: string, @Req() req: any) {
    this.assertSelf(req, userId);
    return this.engagement.getSimilarReaders(userId, Number(limit) || 20);
  }

  // POST /engagement/:userId/goal { target }
  @Post(':userId/goal')
  async goal(@Param('userId') userId: string, @Body() body: { target: number }) {
    return this.engagement.setGoal(userId, Number(body?.target));
  }

  // GET /engagement/:userId/referral
  @Get(':userId/referral')
  async referral(@Param('userId') userId: string, @Req() req: any) {
    this.assertSelf(req, userId);
    return this.engagement.getReferral(userId);
  }

  // POST /engagement/:userId/referral/redeem { code }
  @Post(':userId/referral/redeem')
  async redeem(@Param('userId') userId: string, @Body() body: { code: string }) {
    return this.engagement.redeemReferral(userId, body?.code);
  }

  // POST /engagement/:userId/import/goodreads { csv }
  @Post(':userId/import/goodreads')
  async importGoodreads(@Param('userId') userId: string, @Body() body: { csv: string }) {
    return this.engagement.importGoodreads(userId, body?.csv);
  }

  // POST /engagement/run  (cron externo; header x-cron-secret = CRON_SECRET)
  @Public()
  @Post('run')
  async run(@Headers('x-cron-secret') secret: string, @Query('dry') dry?: string) {
    const expected = (process.env.CRON_SECRET || '').trim();
    if (!expected || secret !== expected) throw new UnauthorizedException();
    return this.engagement.runEngagement({ dry: dry === '1' || dry === 'true' });
  }
}
