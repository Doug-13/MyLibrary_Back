// src/communities/communities.controller.ts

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

import { CommunitiesService }                    from './communities.service';
import { CreateCommunityDto }                    from './dto/create-community.dto';
import { UpdateCommunityDto }                    from './dto/update-community.dto';
import { JoinCommunityDto }                      from './dto/join-community.dto';
import { ReviewJoinRequestDto }                  from './dto/review-join-request.dto';
import { CreateCommunityPostDto }                from './dto/create-community-post.dto';
import { UpdateCommunityMemberRoleDto }          from './dto/update-community-member-role.dto';
import { CreateCommunityPostCommentDto }         from './dto/create-community-post-comment.dto';
import { VotePollDto }                           from './dto/vote-poll.dto';

@Controller('communities')
export class CommunitiesController {
  constructor(private readonly communitiesService: CommunitiesService) {}

  // ── Criar comunidade ──────────────────────────────────────────────────────
  @Post()
  create(@Body() dto: CreateCommunityDto, @Req() req: any) {
    const userId = req.user?.id || req.user?._id || dto.ownerId;
    return this.communitiesService.create(dto, userId);
  }

  // ── Listar comunidades ────────────────────────────────────────────────────
  @Get()
  findAll(
    @Query('search')   search?:   string,
    @Query('category') category?: string,
    @Query('page')     page?:     number,
    @Query('limit')    limit?:    number,
    @Query('userId')   userId?:   string,
  ) {
    return this.communitiesService.findAll(search, category, page, limit, userId);
  }

  // ── Detalhe ───────────────────────────────────────────────────────────────
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any, @Query('userId') queryUserId?: string) {
    const userId = req.user?.id || req.user?._id || queryUserId || null;
    return this.communitiesService.findOne(id, userId);
  }

  // ── Editar ────────────────────────────────────────────────────────────────
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCommunityDto, @Req() req: any, @Body('userId') bodyUserId?: string) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.update(id, dto, userId);
  }

  // ── Excluir ───────────────────────────────────────────────────────────────
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any, @Body() body: { userId?: string }) {
    const userId = req.user?.id || req.user?._id || body?.userId || null;
    return this.communitiesService.remove(id, userId);
  }

  // ── Entrar ────────────────────────────────────────────────────────────────
  @Post(':id/join')
  join(@Param('id') id: string, @Body() dto: JoinCommunityDto, @Req() req: any, @Body('userId') bodyUserId?: string) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.join(id, userId, dto);
  }

  // ── Sair ──────────────────────────────────────────────────────────────────
  @Post(':id/leave')
  leave(@Param('id') id: string, @Req() req: any, @Body('userId') bodyUserId?: string) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.leave(id, userId);
  }

  // ── Convidar ──────────────────────────────────────────────────────────────
  @Post(':id/invite')
  invite(@Param('id') id: string, @Body('userId') inviterId: string, @Body('targetUserId') targetUserId: string) {
    return this.communitiesService.invite(id, inviterId, targetUserId);
  }

  // ── Listar membros ────────────────────────────────────────────────────────
  @Get(':id/members')
  listMembers(@Param('id') id: string, @Query('page') page?: number, @Query('limit') limit?: number) {
    return this.communitiesService.listMembers(id, page, limit);
  }

  // ── Alterar papel de membro ───────────────────────────────────────────────
  @Patch(':id/members/:targetUserId/role')
  updateMemberRole(
    @Param('id')             id:             string,
    @Param('targetUserId')   targetUserId:   string,
    @Body()                  dto:            UpdateCommunityMemberRoleDto,
    @Req()                   req:            any,
    @Body('userId')          bodyUserId?:    string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.updateMemberRole(id, targetUserId, dto, userId);
  }

  // ── Remover membro ────────────────────────────────────────────────────────
  @Delete(':id/members/:targetUserId')
  removeMember(@Param('id') id: string, @Param('targetUserId') targetUserId: string, @Req() req: any, @Body('userId') bodyUserId?: string) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.removeMember(id, targetUserId, userId);
  }

  // ── Listar solicitações pendentes ─────────────────────────────────────────
  @Get(':id/requests/pending')
  listPendingRequests(@Param('id') id: string, @Req() req: any, @Query('userId') queryUserId?: string) {
    const userId = req.user?.id || req.user?._id || queryUserId;
    return this.communitiesService.listPendingRequests(id, userId);
  }

  // ── Revisar solicitação ───────────────────────────────────────────────────
  @Patch(':id/requests/:requestId/review')
  reviewJoinRequest(
    @Param('id')          id:          string,
    @Param('requestId')   requestId:   string,
    @Body()               dto:         ReviewJoinRequestDto,
    @Req()                req:         any,
    @Body('userId')       bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.reviewJoinRequest(id, requestId, dto, userId);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // POSTS
  // ─────────────────────────────────────────────────────────────────────────

  // ── Listar posts (aceita userId para retornar userVote nas enquetes) ───────
  @Get(':id/posts')
  listPosts(
    @Param('id')       id:          string,
    @Query('page')     page?:       number,
    @Query('limit')    limit?:      number,
    @Query('userId')   queryUserId?: string,
    @Req()             req?:        any,
  ) {
    const userId = req?.user?.id || req?.user?._id || queryUserId || undefined;
    return this.communitiesService.listPosts(id, page, limit, userId);
  }

  // ── Criar post ────────────────────────────────────────────────────────────
  @Post(':id/posts')
  createPost(@Param('id') id: string, @Body() dto: CreateCommunityPostDto, @Req() req: any, @Body('userId') bodyUserId?: string) {
    const userId = req.user?.id || req.user?._id || bodyUserId || dto.userId;
    return this.communitiesService.createPost(id, dto, userId);
  }

  // ── Remover post ──────────────────────────────────────────────────────────
  @Delete(':id/posts/:postId')
  removePost(@Param('id') id: string, @Param('postId') postId: string, @Req() req: any, @Body('userId') bodyUserId?: string) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.removePost(id, postId, userId);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ENQUETE — VOTAR / LISTAR VOTANTES
  // ─────────────────────────────────────────────────────────────────────────

  // ── Votar / trocar voto na enquete ────────────────────────────────────────
  @Post(':id/posts/:postId/poll/vote')
  votePoll(
    @Param('id')       communityId: string,
    @Param('postId')   postId:      string,
    @Body()            dto:         VotePollDto,
    @Req()             req:         any,
    @Body('userId')    bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId || dto.userId;
    return this.communitiesService.votePoll(communityId, postId, dto, userId);
  }

  // ── Listar votantes de uma opção ──────────────────────────────────────────
  @Get(':id/posts/:postId/poll/voters/:optionId')
  listPollVoters(
    @Param('id')         communityId: string,
    @Param('postId')     postId:      string,
    @Param('optionId')   optionId:    string,
    @Query('page')       page?:       number,
    @Query('limit')      limit?:      number,
  ) {
    return this.communitiesService.listPollVoters(communityId, postId, optionId, page, limit);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CURTIDAS
  // ─────────────────────────────────────────────────────────────────────────

  // ── Curtir / descurtir (toggle) ───────────────────────────────────────────
  @Post(':id/posts/:postId/like')
  toggleLike(@Param('id') communityId: string, @Param('postId') postId: string, @Req() req: any, @Body('userId') bodyUserId?: string) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.toggleLike(communityId, postId, userId);
  }

  // ── Status de curtida ─────────────────────────────────────────────────────
  @Get(':id/posts/:postId/like')
  getLikeStatus(@Param('id') communityId: string, @Param('postId') postId: string, @Req() req: any, @Query('userId') queryUserId?: string) {
    const userId = req.user?.id || req.user?._id || queryUserId;
    return this.communitiesService.getLikeStatus(postId, userId);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // COMENTÁRIOS
  // ─────────────────────────────────────────────────────────────────────────

  // ── Listar comentários ────────────────────────────────────────────────────
  @Get(':id/posts/:postId/comments')
  listComments(@Param('id') communityId: string, @Param('postId') postId: string, @Query('page') page?: number, @Query('limit') limit?: number) {
    return this.communitiesService.listComments(communityId, postId, page, limit);
  }

  // ── Criar comentário ──────────────────────────────────────────────────────
  @Post(':id/posts/:postId/comments')
  createComment(
    @Param('id')     communityId: string,
    @Param('postId') postId:      string,
    @Body()          dto:         CreateCommunityPostCommentDto,
    @Req()           req:         any,
    @Body('userId')  bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId || dto.userId;
    return this.communitiesService.createComment(communityId, postId, dto, userId);
  }

  // ── Excluir comentário ────────────────────────────────────────────────────
  @Delete(':id/posts/:postId/comments/:commentId')
  removeComment(
    @Param('id')          communityId: string,
    @Param('postId')      postId:      string,
    @Param('commentId')   commentId:   string,
    @Req()                req:         any,
    @Body('userId')       bodyUserId?: string,
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.removeComment(communityId, postId, commentId, userId);
  }
}