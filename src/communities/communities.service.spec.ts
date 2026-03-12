import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { CommunitiesService } from './communities.service';
import { Community } from './schemas/community.schema';
import { CommunityMember } from './schemas/community-member.schema';
import { CommunityJoinRequest } from './schemas/community-join-request.schema';
import { CommunityPost } from './schemas/community-post.schema';

describe('CommunitiesService', () => {
  let service: CommunitiesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunitiesService,
        {
          provide: getModelToken(Community.name),
          useValue: {},
        },
        {
          provide: getModelToken(CommunityMember.name),
          useValue: {},
        },
        {
          provide: getModelToken(CommunityJoinRequest.name),
          useValue: {},
        },
        {
          provide: getModelToken(CommunityPost.name),
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<CommunitiesService>(CommunitiesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});