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
  constructor(private readonly communitiesService: CommunitiesService) { }

  @Post()
  create(@Body() createCommunityDto: CreateCommunityDto, @Req() req: any) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.create(createCommunityDto, userId);
  }

  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('userId') userId?: string, // 👈
  ) {
    return this.communitiesService.findAll(search, category, page, limit, userId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() req: any,
    @Query('userId') queryUserId?: string, // 👈
  ) {
    const userId = req.user?.id || req.user?._id || queryUserId || null;
    return this.communitiesService.findOne(id, userId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateCommunityDto: UpdateCommunityDto,
    @Req() req: any,
  ) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.update(id, updateCommunityDto, userId);
  }


  @Delete(':id')
  remove(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { userId?: string },
  ) {
    const userId = req.user?.id || req.user?._id || body?.userId || null;
    return this.communitiesService.remove(id, userId);
  }

  @Post(':id/join')
  join(
    @Param('id') id: string,
    @Body() joinCommunityDto: JoinCommunityDto,
    @Req() req: any,
    @Body('userId') bodyUserId?: string,  // 👈
  ) {
    const userId = req.user?.id || req.user?._id || bodyUserId;
    return this.communitiesService.join(id, userId, joinCommunityDto);
  }

  @Post(':id/leave')
  leave(@Param('id') id: string, @Req() req: any) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.leave(id, userId);
  }

  @Get(':id/members')
  listMembers(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.communitiesService.listMembers(id, page, limit);
  }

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

  @Delete(':id/members/:targetUserId')
  removeMember(
    @Param('id') id: string,
    @Param('targetUserId') targetUserId: string,
    @Req() req: any,
  ) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.removeMember(id, targetUserId, userId);
  }

  @Get(':id/requests/pending')
  listPendingRequests(@Param('id') id: string, @Req() req: any) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.listPendingRequests(id, userId);
  }

  @Patch(':id/requests/:requestId/review')
  reviewJoinRequest(
    @Param('id') id: string,
    @Param('requestId') requestId: string,
    @Body() reviewJoinRequestDto: ReviewJoinRequestDto,
    @Req() req: any,
  ) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.reviewJoinRequest(
      id,
      requestId,
      reviewJoinRequestDto,
      userId,
    );
  }

  @Get(':id/posts')
  listPosts(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.communitiesService.listPosts(id, page, limit);
  }

  @Post(':id/posts')
  createPost(
    @Param('id') id: string,
    @Body() createCommunityPostDto: CreateCommunityPostDto,
    @Req() req: any,
  ) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.createPost(id, createCommunityPostDto, userId);
  }

  @Delete(':id/posts/:postId')
  removePost(
    @Param('id') id: string,
    @Param('postId') postId: string,
    @Req() req: any,
  ) {
    const userId = req.user?.id || req.user?._id;
    return this.communitiesService.removePost(id, postId, userId);
  }
}