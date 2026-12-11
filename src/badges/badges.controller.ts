import { Body, Controller, Get, Param, Patch, Post, Delete, Query } from '@nestjs/common';
import { BadgesService } from './badges.service';
import { CreateBadgeDto } from './dto/create-badge.dto';
import { UpdateBadgeDto } from './dto/update-badge.dto';
import { CreateUserBadgeDto } from './dto/create-user-badge.dto';
import { AdminOnly } from '../auth/decorators';

@Controller('badges')
export class BadgesController {
  constructor(private readonly badgesService: BadgesService) {}

  @AdminOnly()
  @Post()
  async create(@Body() createBadgeDto: CreateBadgeDto) {
    return this.badgesService.create(createBadgeDto);
  }

  @Get()
  async findAll() {
    return this.badgesService.findAll();
  }

  @Get('catalog')
  async findCatalog() {
    return this.badgesService.findCatalog();
  }

  @AdminOnly()
  @Patch(':code')
  async update(
    @Param('code') code: string,
    @Body() updateBadgeDto: UpdateBadgeDto,
  ) {
    return this.badgesService.update(code, updateBadgeDto);
  }

  @AdminOnly()
  @Delete(':code')
  async remove(@Param('code') code: string) {
    return this.badgesService.remove(code);
  }

  @AdminOnly()
  @Post('seed')
  async seed() {
    await this.badgesService.ensureSeed();
    return { ok: true };
  }

  @AdminOnly()
  @Post('user-badge')
  async createUserBadge(@Body() createUserBadgeDto: CreateUserBadgeDto) {
    return this.badgesService.createUserBadge(createUserBadgeDto);
  }

  @Post('user/:userId/rebuild')
  async rebuildUserBadges(@Param('userId') userId: string) {
    return this.badgesService.rebuildUserBadges(userId);
  }

  @Get('user/:userId/featured')
  async getFeaturedBadges(@Param('userId') userId: string) {
    return this.badgesService.getFeaturedBadges(userId);
  }

  @Get('user/:userId/all')
  async getAllUserBadges(@Param('userId') userId: string) {
    return this.badgesService.getAllUserBadges(userId);
  }

  @Get('user/:userId/progress')
  async getUserBadgesProgress(
    @Param('userId') userId: string,
    @Query('sortBy') sortBy?: 'closest' | 'rarity' | 'category',
  ) {
    return this.badgesService.getUserBadgesProgress(userId, sortBy || 'closest');
  }
}