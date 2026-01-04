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
} from '@nestjs/common';
import { RecommendationsFacadeService } from './recommendations.facade.service';

@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly facade: RecommendationsFacadeService) {}

  // ✅ vai ficar: GET /recommendations/user/:userId?limit=30
  @Get('user/:userId')
  async getReco(
    @Param('userId') userId: string,
    @Query('limit', new DefaultValuePipe(30), ParseIntPipe) limit: number,
  ) {
    try {
      const safeLimit = Math.min(Math.max(limit || 30, 5), 80);
      return await this.facade.getRecommendationsForUser(userId, safeLimit);
    } catch (e: any) {
      // se for erro esperado (ex: NotFoundException), apenas repassa
      if (e?.getStatus?.()) throw e;

      // ParseIntPipe pode lançar BadRequest se vier "limit=abc"
      if (e?.name === 'BadRequestException') {
        throw new BadRequestException('Parâmetro "limit" inválido.');
      }

      throw new InternalServerErrorException(
        e?.message || 'Falha ao carregar recomendações.',
      );
    }
  }

  // (Opcional) endpoint de "faltantes"
  // GET /recommendations/user/:userId/missing
  @Get('user/:userId/missing')
  async getMissing(@Param('userId') userId: string) {
    try {
      return await this.facade.getMissingForUser(userId);
    } catch (e: any) {
      if (e?.getStatus?.()) throw e;
      throw new InternalServerErrorException(
        e?.message || 'Falha ao carregar faltantes.',
      );
    }
  }
}
