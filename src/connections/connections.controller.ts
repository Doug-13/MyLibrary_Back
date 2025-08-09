import { Controller, Post, Get, Delete, Param, Body } from '@nestjs/common';
import { ConnectionsService } from './connections.service';

@Controller('connections')
export class ConnectionsController {
  constructor(private readonly connectionsService: ConnectionsService) { }

  @Post()
  async createConnection(@Body('follower') follower: string, @Body('following') following: string) {
    return this.connectionsService.createConnection(follower, following);
  }

  @Get(':userId/followers')
  async getFollowers(@Param('userId') userId: string) {
    return this.connectionsService.getFollowers(userId);
  }

  @Get(':userId/follow-status/:friendId')
  async getFollowStatus(
    @Param('userId') userId: string,
    @Param('friendId') friendId: string
  ) {
    return this.connectionsService.getFollowStatus(userId, friendId);
  }

  @Get(':userId/mutual-friend-ids')
  async getMutualFriendIds(@Param('userId') userId: string) {
    const mutualFriendIds = await this.connectionsService.getMutualFriendIds(userId);
    return mutualFriendIds;
  }


  @Get(':userId/following')
  async getFollowing(@Param('userId') userId: string) {
    return this.connectionsService.getFollowing(userId);
  }

  @Get(':userId/followers-with-status')
  async getFollowersWithStatus(@Param('userId') userId: string) {
    return this.connectionsService.getFollowersWithStatus(userId);
  } 

  @Delete(':followerId/:followingId')
  async deleteConnection(
    @Param('followerId') followerId: string,
    @Param('followingId') followingId: string
  ) {
    return this.connectionsService.deleteConnection(followerId, followingId);
  }
}
