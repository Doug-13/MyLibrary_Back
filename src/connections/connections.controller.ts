// connections.controller.ts — COMPLETO E REORDENADO
//
// REGRA DO NESTJS: rotas com segmentos ESTÁTICOS devem vir ANTES
// de rotas com parâmetros dinâmicos (:param) para evitar conflitos.
//
// Exemplo de conflito:
//   @Get(':userId/following')        ← captura "mutual-friends" como :userId
//   @Get(':userId/mutual-friends')   ← nunca é alcançada
//
// Solução: colocar todas as rotas estáticas antes das dinâmicas.

import { Controller, Post, Get, Delete, Param, Body } from '@nestjs/common';
import { ConnectionsService } from './connections.service';

@Controller('connections')
export class ConnectionsController {
  constructor(private readonly connectionsService: ConnectionsService) {}

  // ── POST ────────────────────────────────────────────────────────────────────
  @Post()
  async createConnection(
    @Body('follower') follower: string,
    @Body('following') following: string,
  ) {
    return this.connectionsService.createConnection(follower, following);
  }

  // ── GET — rotas com segmento ESTÁTICO no final (devem vir PRIMEIRO) ─────────

  @Get(':userId/followers')
  async getFollowers(@Param('userId') userId: string) {
    return this.connectionsService.getFollowers(userId);
  }

  @Get(':userId/following')
  async getFollowing(@Param('userId') userId: string) {
    return this.connectionsService.getFollowing(userId);
  }

  @Get(':userId/followers-with-status')
  async getFollowersWithStatus(@Param('userId') userId: string) {
    return this.connectionsService.getFollowersWithStatus(userId);
  }

  @Get(':userId/mutual-friend-ids')
  async getMutualFriendIds(@Param('userId') userId: string) {
    return this.connectionsService.getMutualFriendIds(userId);
  }

  /**
   * ✅ Novo endpoint — amigos mútuos com dados completos
   * Retorna: [{ _id, nome_completo, username, email, foto_perfil, visibilidade_biblioteca }]
   */
  @Get(':userId/mutual-friends')
  async getMutualFriends(@Param('userId') userId: string) {
    return this.connectionsService.getMutualFriends(userId);
  }

  // ── GET — rotas com DOIS parâmetros dinâmicos (devem vir DEPOIS) ────────────

  @Get(':userId/follow-status/:friendId')
  async getFollowStatus(
    @Param('userId') userId: string,
    @Param('friendId') friendId: string,
  ) {
    return this.connectionsService.getFollowStatus(userId, friendId);
  }

  // ── DELETE ──────────────────────────────────────────────────────────────────

  @Delete(':followerId/:followingId')
  async deleteConnection(
    @Param('followerId') followerId: string,
    @Param('followingId') followingId: string,
  ) {
    return this.connectionsService.deleteConnection(followerId, followingId);
  }
}