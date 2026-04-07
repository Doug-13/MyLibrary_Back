import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { ChallengesService } from './challenges.service';
import { CreateChallengeDto } from './dto/create-challenge.dto';
import { InviteParticipantsDto } from './dto/invite-participants.dto';
import { CreateChallengePostDto } from './dto/create-challenge-post.dto';
import { UpdateChallengeDto } from './dto/update-challenge.dto';
// import { Put } from '@nestjs/common';   
import { Put, Delete, Patch } from '@nestjs/common';
import { UpdateChallengePostDto } from './dto/update-challenge-post.dto';

@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challengesService: ChallengesService) { }

  private getUserId(req: any, queryUserId?: string, bodyUserId?: string) {
    const userId = req?.user?.id || queryUserId || bodyUserId;
    if (!userId) throw new BadRequestException('userId não informado');
    return userId;
  }

  @Post()
  create(
    @Req() req: any,
    @Body() dto: CreateChallengeDto,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.create(userId, dto);
  }

  @Get('my')
  findAllMy(@Req() req: any, @Query('userId') queryUserId?: string) {
    const userId = this.getUserId(req, queryUserId);
    return this.challengesService.findAllMy(userId);
  }

  @Get('invites')
  findInvites(@Req() req: any, @Query('userId') queryUserId?: string) {
    const userId = this.getUserId(req, queryUserId);
    return this.challengesService.findInvites(userId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() req: any,
    @Query('userId') queryUserId?: string,
  ) {
    const userId = this.getUserId(req, queryUserId);
    return this.challengesService.findOne(id, userId);
  }

  @Post(':id/invite')
  inviteParticipants(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: InviteParticipantsDto,
  ) {
    const userId = this.getUserId(req, undefined, dto.userId);
    return this.challengesService.inviteParticipants(id, userId, dto);
  }

  /**
   * Endpoint unificado aceitar/recusar — chamado pelo frontend como:
   * POST /challenges/:id/invite/respond
   * body: { userId: string, accept: boolean }
   *
   * IMPORTANTE: esta rota deve vir ANTES de @Get(':id') e @Post(':id/...')
   * para o NestJS não confundir 'invite' como um :id param.
   */
  @Post(':id/invite/respond')
  respondInvite(
    @Param('id') id: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
    @Body('accept') accept?: boolean,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);

    if (accept === undefined || accept === null) {
      throw new BadRequestException('O campo "accept" (boolean) é obrigatório');
    }

    // Garante booleano mesmo se vier como string no body
    const shouldAccept =
      accept === true || (accept as unknown as string) === 'true';

    return this.challengesService.respondInvite(id, userId, shouldAccept);
  }

  @Post(':id/accept')
  acceptInvite(
    @Param('id') id: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.acceptInvite(id, userId);
  }

  @Post(':id/decline')
  declineInvite(
    @Param('id') id: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.declineInvite(id, userId);
  }

  @Post(':id/leave')
  leaveChallenge(
    @Param('id') id: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.leaveChallenge(id, userId);
  }

  @Get(':id/posts')
  getPosts(
    @Param('id') id: string,
    @Req() req: any,
    @Query('userId') queryUserId?: string,
  ) {
    const userId = this.getUserId(req, queryUserId);
    return this.challengesService.getPosts(id, userId);
  }

  @Post(':id/posts')
  createPost(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: CreateChallengePostDto,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.createPost(id, userId, dto);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: UpdateChallengeDto,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.update(id, userId, dto);
  }

  @Get(':id/ranking')
  getRanking(
    @Param('id') id: string,
    @Req() req: any,
    @Query('userId') queryUserId?: string,
  ) {
    const userId = this.getUserId(req, queryUserId);
    return this.challengesService.getRanking(id, userId);
  }


  // Dentro da classe ChallengesController:

  @Patch(':id/posts/:postId')
  updatePost(
    @Param('id') id: string,
    @Param('postId') postId: string,
    @Req() req: any,
    @Body() dto: UpdateChallengePostDto,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.updatePost(id, postId, userId, dto);
  }

  @Delete(':id/posts/:postId')
  removePost(
    @Param('id') id: string,
    @Param('postId') postId: string,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,
  ) {
    const userId = this.getUserId(req, undefined, bodyUserId);
    return this.challengesService.removePost(id, postId, userId);
  }

}