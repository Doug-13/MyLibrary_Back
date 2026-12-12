// src/recommendations/recommendations.controller.ts
import {
  Controller,
  Get,
  Param,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
  BadRequestException,
  InternalServerErrorException,
  Headers,
  Logger,
} from '@nestjs/common';
import { RecommendationsFacadeService } from './recommendations.facade.service';

@Controller('recommendations')
export class RecommendationsController {
  private readonly logger = new Logger(RecommendationsController.name);

  constructor(private readonly facade: RecommendationsFacadeService) {}

  // GET /recommendations/user/:userId?limit=30
  @Get('user/:userId')
  async getReco(
    @Param('userId') userId: string,
    @Query('limit', new DefaultValuePipe(30), ParseIntPipe) limit: number,
    @Headers('x-request-id') reqId?: string,
  ) {
    const safeLimit = Math.min(Math.max(limit || 30, 5), 80);
    const rid = reqId || `srv-${Date.now()}`;

    const startedAt = Date.now();
    this.logger.log(`[${rid}] getReco start userId=${userId} limit=${safeLimit}`);

    try {
      const out = await this.facade.getRecommendationsForUser(userId, safeLimit);
      const elapsed = Date.now() - startedAt;

      const count = Array.isArray((out as any)?.recommendations)
        ? (out as any).recommendations.length
        : Array.isArray((out as any)?.items)
          ? (out as any).items.length
          : undefined;

      this.logger.log(`[${rid}] getReco ok elapsed=${elapsed}ms items=${count}`);
      return out;
    } catch (e: any) {
      const elapsed = Date.now() - startedAt;

      // se for erro esperado (HttpException), apenas repassa
      if (e?.getStatus?.()) {
        this.logger.warn(`[${rid}] getReco httpException elapsed=${elapsed}ms status=${e.getStatus?.()} msg=${e?.message}`);
        throw e;
      }

      if (e?.name === 'BadRequestException') {
        this.logger.warn(`[${rid}] getReco badRequest elapsed=${elapsed}ms msg=${e?.message}`);
        throw new BadRequestException('Parâmetro "limit" inválido.');
      }

      this.logger.error(
        `[${rid}] getReco FAIL elapsed=${elapsed}ms msg=${e?.message}`,
        e?.stack,
      );

      throw new InternalServerErrorException(
        e?.message || 'Falha ao carregar recomendações.',
      );
    }
  }

  // GET /recommendations/user/:userId/community?limit=20
  // "Populares no MyLibrary": não usa o Google Books, responde rápido.
  @Get('user/:userId/community')
  async getCommunity(
    @Param('userId') userId: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    const safeLimit = Math.min(Math.max(limit || 20, 5), 50);
    try {
      return await this.facade.getCommunityPopularForUser(userId, safeLimit);
    } catch (e: any) {
      if (e?.getStatus?.()) throw e;
      this.logger.error(`getCommunity FAIL msg=${e?.message}`, e?.stack);
      throw new InternalServerErrorException('Falha ao carregar populares.');
    }
  }

  // GET /recommendations/user/:userId/missing (opcional)
  @Get('user/:userId/missing')
  async getMissing(@Param('userId') userId: string, @Headers('x-request-id') reqId?: string) {
    const rid = reqId || `srv-${Date.now()}`;
    const startedAt = Date.now();

    this.logger.log(`[${rid}] getMissing start userId=${userId}`);

    try {
      const out = await this.facade.getMissingForUser(userId);
      const elapsed = Date.now() - startedAt;
      this.logger.log(`[${rid}] getMissing ok elapsed=${elapsed}ms`);
      return out;
    } catch (e: any) {
      const elapsed = Date.now() - startedAt;

      if (e?.getStatus?.()) {
        this.logger.warn(`[${rid}] getMissing httpException elapsed=${elapsed}ms status=${e.getStatus?.()} msg=${e?.message}`);
        throw e;
      }

      this.logger.error(
        `[${rid}] getMissing FAIL elapsed=${elapsed}ms msg=${e?.message}`,
        e?.stack,
      );

      throw new InternalServerErrorException(
        e?.message || 'Falha ao carregar faltantes.',
      );
    }
  }
}