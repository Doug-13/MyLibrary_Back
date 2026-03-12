import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateChallengeDto } from './dto/create-challenge.dto';
import { InviteParticipantsDto } from './dto/invite-participants.dto';
import { CreateChallengePostDto } from './dto/create-challenge-post.dto';
import {
  ReadingChallenge,
  ReadingChallengeDocument,
  ReadingChallengeStatus,
} from './schemas/challenge.schema';
import {
  ChallengeParticipant,
  ChallengeParticipantDocument,
  InviteStatus,
} from './schemas/challenge-participant.schema';
import {
  ChallengePost,
  ChallengePostDocument,
  ChallengePostType,
} from './schemas/challenge-post.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { Users } from '../user/schema/users.schema';

@Injectable()
export class ChallengesService {
  constructor(
    @InjectModel(ReadingChallenge.name)
    private readonly challengeModel: Model<ReadingChallengeDocument>,

    @InjectModel(ChallengeParticipant.name)
    private readonly participantModel: Model<ChallengeParticipantDocument>,

    @InjectModel(ChallengePost.name)
    private readonly postModel: Model<ChallengePostDocument>,

    @InjectModel(Users.name)
    private readonly userModel: Model<Users>,

    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateChallengeDto) {
    const created = await this.challengeModel.create({
      ...dto,
      creatorId: new Types.ObjectId(userId),
      visibility: 'private',
      status: ReadingChallengeStatus.ACTIVE,
      bookId: dto.bookId ? new Types.ObjectId(dto.bookId) : undefined,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
    });

    await this.participantModel.create({
      challengeId: created._id,
      userId: new Types.ObjectId(userId),
      role: 'creator',
      inviteStatus: InviteStatus.ACCEPTED,
      joinedAt: new Date(),
      progressValue: 0,
    });

    await this.postModel.create({
      challengeId: created._id,
      type: ChallengePostType.SYSTEM,
      content: 'Desafio criado com sucesso.',
    });

    return created;
  }

  async findAllMy(userId: string) {
    const memberships = await this.participantModel.find({
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.ACCEPTED,
    });

    const challengeIds = memberships.map((item) => item.challengeId);

    return this.challengeModel
      .find({
        _id: { $in: challengeIds },
      })
      .sort({ createdAt: -1 });
  }

  async findInvites(userId: string) {
    const memberships = await this.participantModel.find({
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.PENDING,
    });

    const challengeIds = memberships.map((item) => item.challengeId);

    return this.challengeModel
      .find({
        _id: { $in: challengeIds },
      })
      .sort({ createdAt: -1 });
  }

  async findOne(id: string, userId: string) {
    await this.ensureMembership(id, userId);

    const challenge = await this.challengeModel.findById(id).lean();
    if (!challenge) {
      throw new NotFoundException('Desafio não encontrado');
    }

    const participants = await this.participantModel
      .find({
        challengeId: new Types.ObjectId(id),
        inviteStatus: InviteStatus.ACCEPTED,
      })
      .sort({ progressValue: -1 })
      .lean();

    return {
      ...challenge,
      participants,
    };
  }

  async inviteParticipants(
    challengeId: string,
    userId: string,
    dto: InviteParticipantsDto,
  ) {
    const challenge = await this.challengeModel.findById(challengeId);
    if (!challenge) {
      throw new NotFoundException('Desafio não encontrado');
    }

    if (String(challenge.creatorId) !== userId) {
      throw new ForbiddenException('Somente o criador pode convidar');
    }

    const creator = await this.userModel.findById(userId).lean();
    const creatorName = creator?.nome_completo || 'Alguém';

    for (const invitedUserId of dto.userIds) {
      const exists = await this.participantModel.findOne({
        challengeId: new Types.ObjectId(challengeId),
        userId: new Types.ObjectId(invitedUserId),
      });

      if (!exists) {
        await this.participantModel.create({
          challengeId: new Types.ObjectId(challengeId),
          userId: new Types.ObjectId(invitedUserId),
          role: 'participant',
          inviteStatus: InviteStatus.PENDING,
          progressValue: 0,
        });

        await this.notificationsService.create({
          recipient_id: String(invitedUserId),
          user_id: String(userId),
          challenge_id: String(challenge._id),
          messageType: 'challengeInvite',
          message: `${creatorName} convidou você para participar do desafio "${challenge.title}".`,
        });
      }
    }

    await this.postModel.create({
      challengeId: new Types.ObjectId(challengeId),
      type: ChallengePostType.SYSTEM,
      content: 'Novos participantes foram convidados.',
    });

    return { success: true };
  }

  async acceptInvite(challengeId: string, userId: string) {
    const participant = await this.participantModel.findOne({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.PENDING,
    });

    if (!participant) {
      throw new NotFoundException('Convite não encontrado');
    }

    const challenge = await this.challengeModel.findById(challengeId).lean();
    if (!challenge) {
      throw new NotFoundException('Desafio não encontrado');
    }

    const invitedUser = await this.userModel.findById(userId).lean();
    const invitedUserName = invitedUser?.nome_completo || 'Usuário';

    participant.inviteStatus = InviteStatus.ACCEPTED;
    participant.joinedAt = new Date();
    await participant.save();

    await this.postModel.create({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      type: ChallengePostType.SYSTEM,
      content: 'Entrou no desafio.',
    });

    await this.notificationsService.create({
      recipient_id: String(challenge.creatorId),
      user_id: String(userId),
      challenge_id: String(challenge._id),
      messageType: 'challengeInviteAccepted',
      message: `${invitedUserName} aceitou participar do desafio "${challenge.title}".`,
    });

    return { success: true };
  }

  async declineInvite(challengeId: string, userId: string) {
    const participant = await this.participantModel.findOne({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.PENDING,
    });

    if (!participant) {
      throw new NotFoundException('Convite não encontrado');
    }

    const challenge = await this.challengeModel.findById(challengeId).lean();
    if (!challenge) {
      throw new NotFoundException('Desafio não encontrado');
    }

    const invitedUser = await this.userModel.findById(userId).lean();
    const invitedUserName = invitedUser?.nome_completo || 'Usuário';

    participant.inviteStatus = InviteStatus.DECLINED;
    await participant.save();

    await this.notificationsService.create({
      recipient_id: String(challenge.creatorId),
      user_id: String(userId),
      challenge_id: String(challenge._id),
      messageType: 'challengeInviteDeclined',
      message: `${invitedUserName} recusou participar do desafio "${challenge.title}".`,
    });

    return { success: true };
  }

  async leaveChallenge(challengeId: string, userId: string) {
    const participant = await this.participantModel.findOne({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.ACCEPTED,
    });

    if (!participant) {
      throw new NotFoundException('Participação não encontrada');
    }

    if (participant.role === 'creator') {
      throw new BadRequestException('O criador não pode sair do desafio');
    }

    participant.inviteStatus = InviteStatus.LEFT;
    participant.leftAt = new Date();
    await participant.save();

    return { success: true };
  }

  async getPosts(challengeId: string, userId: string) {
    await this.ensureMembership(challengeId, userId);

    return this.postModel
      .find({ challengeId: new Types.ObjectId(challengeId) })
      .sort({ createdAt: -1 });
  }

  async createPost(
    challengeId: string,
    userId: string,
    dto: CreateChallengePostDto,
  ) {
    await this.ensureMembership(challengeId, userId);

    return this.postModel.create({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      type: dto.type || ChallengePostType.REVIEW,
      content: dto.content,
    });
  }

  async getRanking(challengeId: string, userId: string) {
    await this.ensureMembership(challengeId, userId);

    const ranking = await this.participantModel
      .find({
        challengeId: new Types.ObjectId(challengeId),
        inviteStatus: InviteStatus.ACCEPTED,
      })
      .sort({ progressValue: -1, updatedAt: 1 })
      .lean();

    return ranking.map((item, index) => ({
      userId: String(item.userId),
      progressValue: item.progressValue,
      position: index + 1,
    }));
  }

  private async ensureMembership(challengeId: string, userId: string) {
    const membership = await this.participantModel.findOne({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.ACCEPTED,
    });

    if (!membership) {
      throw new ForbiddenException('Você não participa deste desafio');
    }
  }
}