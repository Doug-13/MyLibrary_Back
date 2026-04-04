// src/communities/communities.module.ts

import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CommunitiesService }    from './communities.service';
import { CommunitiesController } from './communities.controller';

import { Community,            CommunitySchema }            from './schemas/community.schema';
import { CommunityMember,      CommunityMemberSchema }      from './schemas/community-member.schema';
import { CommunityJoinRequest, CommunityJoinRequestSchema } from './schemas/community-join-request.schema';
import { CommunityPost,        CommunityPostSchema }        from './schemas/community-post.schema';
import { CommunityPostLike,    CommunityPostLikeSchema }    from './schemas/community-post-like.schema';
import { CommunityPostComment, CommunityPostCommentSchema } from './schemas/community-post-comment.schema';
import { CommunityPostPollVote, CommunityPostPollVoteSchema } from './schemas/community-post-poll-vote.schema';

import { Users,  UserSchema }  from '../user/schema/users.schema';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Community.name,             schema: CommunitySchema },
      { name: CommunityMember.name,       schema: CommunityMemberSchema },
      { name: CommunityJoinRequest.name,  schema: CommunityJoinRequestSchema },
      { name: CommunityPost.name,         schema: CommunityPostSchema },
      { name: CommunityPostLike.name,     schema: CommunityPostLikeSchema },
      { name: CommunityPostComment.name,  schema: CommunityPostCommentSchema },
      // ✅ Novo: schema de votos de enquete
      { name: CommunityPostPollVote.name, schema: CommunityPostPollVoteSchema },
      { name: Users.name,                 schema: UserSchema },
    ]),
    forwardRef(() => NotificationsModule),
  ],
  controllers: [CommunitiesController],
  providers:   [CommunitiesService],
})
export class CommunitiesModule {}