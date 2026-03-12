import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ChallengesService } from './challenges.service';
import { ReadingChallenge } from './schemas/challenge.schema';
import { ChallengeParticipant } from './schemas/challenge-participant.schema';
import { ChallengePost } from './schemas/challenge-post.schema';
import { Users } from '../user/schema/users.schema';
import { NotificationsService } from '../notifications/notifications.service';

describe('ChallengesService', () => {
  let service: ChallengesService;

  const mockModel = {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findById: jest.fn(),
    countDocuments: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    deleteMany: jest.fn(),
    sort: jest.fn(),
    lean: jest.fn(),
  };

  const mockNotificationsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findNotificationsWithUserAndBook: jest.fn(),
    getMutualFriendIdsWithDate: jest.fn(),
    findNotificationsByRecipient: jest.fn(),
    findNotificationsForFriends: jest.fn(),
    findAllFriendsNotifications: jest.fn(),
    deleteNotification: jest.fn(),
    markAsRead: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChallengesService,
        { provide: getModelToken(ReadingChallenge.name), useValue: mockModel },
        { provide: getModelToken(ChallengeParticipant.name), useValue: mockModel },
        { provide: getModelToken(ChallengePost.name), useValue: mockModel },
        { provide: getModelToken(Users.name), useValue: mockModel },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<ChallengesService>(ChallengesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});