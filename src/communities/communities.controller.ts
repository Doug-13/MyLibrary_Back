// communities.controller.ts
// Todas as rotas agora aceitam userId do body/query como fallback (sem JWT)
// e disparam notificações automáticas nas ações relevantes.

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';

import { CommunitiesService } from './communities.service';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { JoinCommunityDto } from './dto/join-community.dto';
import { ReviewJoinRequestDto } from './dto/review-join-request.dto';
import { CreateCommunityPostDto } from './dto/create-community-post.dto';
import { UpdateCommunityMemberRoleDto } from './dto/update-community-member-role.dto';

@Controller('communities')
export class CommunitiesController {
  constructor(private readonly communitiesService: CommunitiesService) {}

  // ── Criar comunidade ──────────────────────────────────────────────────────
  @Post()
  create(
    @Body() createCommunityDto: CreateCommunityDto,
    @Req() req: any,
  ) {
    // ✅ Fallback: sem JWT, lê ownerId do body
    const userId =
      req.user?.id ||
      req.user?._id ||
      createCommunityDto.ownerId;
    return this.communitiesService.create(createCommunityDto, userId);
  }

  // ── Listar comunidades ────────────────────────────────────────────────────
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('userId') userId?: string,
  ) {
    return this.communitiesService.findAll(search, category, page, limit, userId);
  }

  // ── Detalhe de uma comunidade ─────────────────────────────────────────────
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() req: any,
    @Query('userId') queryUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || queryUserId || null;
    return this.communitiesService.findOne(id, userId);
  }

  // ── Editar comunidade ─────────────────────────────────────────────────────
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateCommunityDto: UpdateCommunityDto,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.update(id, updateCommunityDto, userId);
  }

  // ── Excluir comunidade ────────────────────────────────────────────────────
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { userId?: string },
  ) {
    const userId = req.user?.id || req.user?._id || body?.userId || null;
    return this.communitiesService.remove(id, userId);
  }

  // ── Entrar na comunidade ──────────────────────────────────────────────────
  // Notificação: avisa o dono que alguém entrou (open) ou solicitou (closed/private)
  @Post(':id/join')
  join(
    @Param('id') id: string,
    @Body() joinCommunityDto: JoinCommunityDto,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.join(id, userId, joinCommunityDto);
  }

  // ── Sair da comunidade ────────────────────────────────────────────────────
  @Post(':id/leave')
  leave(
    @Param('id') id: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string, // ✅ fallback adicionado
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.leave(id, userId);
  }

  // ── Listar membros ────────────────────────────────────────────────────────
  @Get(':id/members')
  listMembers(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.communitiesService.listMembers(id, page, limit);
  }

  // ── Alterar papel de membro ───────────────────────────────────────────────
  // Notificação: já implementada no service (communityModerator / communityModeratorRemoved)
  @Patch(':id/members/:targetUserId/role')
  updateMemberRole(
    @Param('id') id: string,
    @Param('targetUserId') targetUserId: string,
    @Body() updateCommunityMemberRoleDto: UpdateCommunityMemberRoleDto,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.updateMemberRole(
      id,
      targetUserId,
      updateCommunityMemberRoleDto,
      userId,
    );
  }

  // ── Remover membro ────────────────────────────────────────────────────────
  @Delete(':id/members/:targetUserId')
  removeMember(
    @Param('id') id: string,
    @Param('targetUserId') targetUserId: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string, // ✅ fallback adicionado
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.removeMember(id, targetUserId, userId);
  }

  // ── Listar solicitações pendentes ─────────────────────────────────────────
  @Get(':id/requests/pending')
  listPendingRequests(
    @Param('id') id: string,
    @Req() req: any,
    @Query('userId') queryUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || queryUserId;
    return this.communitiesService.listPendingRequests(id, userId);
  }

  // ── Revisar solicitação de entrada ────────────────────────────────────────
  // Notificação: avisa o solicitante se foi aprovado ou rejeitado
  @Patch(':id/requests/:requestId/review')
  reviewJoinRequest(
    @Param('id') id: string,
    @Param('requestId') requestId: string,
    @Body() reviewJoinRequestDto: ReviewJoinRequestDto,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.reviewJoinRequest(
      id,
      requestId,
      reviewJoinRequestDto,
      userId,
    );
  }

  // ── Listar posts ──────────────────────────────────────────────────────────
  @Get(':id/posts')
  listPosts(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.communitiesService.listPosts(id, page, limit);
  }

  // ── Criar post ────────────────────────────────────────────────────────────
  // Notificação: avisa todos os membros que há novo post
  @Post(':id/posts')
  createPost(
    @Param('id') id: string,
    @Body() createCommunityPostDto: CreateCommunityPostDto,
    @Req() req: any,
    @Body('userId') bodyUserId?: string, // ✅ fallback adicionado
  ) {
    const userId =
      req.user?.id ||
      req.user?._id ||
      bodyUserId ||
      createCommunityPostDto.userId;
    return this.communitiesService.createPost(id, createCommunityPostDto, userId);
  }

  // ── Remover post ──────────────────────────────────────────────────────────
  @Delete(':id/posts/:postId')
  removePost(
    @Param('id') id: string,
    @Param('postId') postId: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.removePost(id, postId, userId);
  }

  // ── Convidar usuário para a comunidade ────────────────────────────────────
  // Rota dedicada para convites internos via app
  @Post(':id/invite')
  invite(
    @Param('id') id: string,
    @Body('userId') inviterId: string,
    @Body('targetUserId') targetUserId: string,
  ) {
    return this.communitiesService.invite(id, inviterId, targetUserId);
  }
}