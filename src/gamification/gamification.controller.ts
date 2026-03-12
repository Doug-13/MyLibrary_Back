import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { GamificationService } from './gamification.service';

@Controller('gamification')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('summary/:userId')
  async getSummary(@Param('userId') userId: string) {
    return this.gamificationService.getSummary(userId);
  }

  @Get('ranking/:userId')
  async getRanking(
    @Param('userId') userId: string,
    @Query('period') period: 'weekly' | 'monthly' | 'all' = 'monthly',
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Number(limit) : undefined;

    return this.gamificationService.getRanking(
      userId,
      period,
      Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    );
  }

  @Get('challenges/:userId')
  async getChallenges(@Param('userId') userId: string) {
    return this.gamificationService.getUserChallenges(userId);
  }

  @Get('user-breakdown/:targetUserId')
  async getUserBreakdown(@Param('targetUserId') targetUserId: string) {
    return this.gamificationService.getUserBreakdown(targetUserId);
  }

  @Post('rebuild/:userId')
  async rebuild(@Param('userId') userId: string) {
    return this.gamificationService.rebuildUserStats(userId);
  }
}