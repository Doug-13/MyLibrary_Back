import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import slugify from 'slugify';

import {
  Community,
  CommunityDocument,
  CommunityType,
  CommunityVisibility,
} from './schemas/community.schema';
import {
  CommunityMember,
  CommunityMemberDocument,
  CommunityMemberRole,
  CommunityMemberStatus,
} from './schemas/community-member.schema';
import {
  CommunityJoinRequest,
  CommunityJoinRequestDocument,
  JoinRequestStatus,
} from './schemas/community-join-request.schema';
import { CommunityPost, CommunityPostDocument } from './schemas/community-post.schema';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { JoinCommunityDto } from './dto/join-community.dto';
import { ReviewJoinRequestDto } from './dto/review-join-request.dto';
import { CreateCommunityPostDto } from './dto/create-community-post.dto';
import { UpdateCommunityMemberRoleDto } from './dto/update-community-member-role.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class CommunitiesService {
  constructor(
    @InjectModel(Community.name)
    private readonly communityModel: Model<CommunityDocument>,
    @InjectModel(CommunityMember.name)
    private readonly communityMemberModel: Model<CommunityMemberDocument>,
    @InjectModel(CommunityJoinRequest.name)
    private readonly communityJoinRequestModel: Model<CommunityJoinRequestDocument>,
    @InjectModel(CommunityPost.name)
    private readonly communityPostModel: Model<CommunityPostDocument>,
    private readonly notificationsService: NotificationsService, // 👈
  ) { }

  async create(createCommunityDto: CreateCommunityDto, userId: string) {
    if (!userId) {
      throw new BadRequestException('ownerId não informado.');
    }

    const baseSlug = slugify(createCommunityDto.name, {
      lower: true,
      strict: true,
      trim: true,
    });

    let slug = baseSlug;
    let counter = 1;

    while (await this.communityModel.exists({ slug })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const community = await this.communityModel.create({
      ...createCommunityDto,
      slug,
      visibility: createCommunityDto.visibility ?? CommunityVisibility.PUBLIC,
      ownerId: new Types.ObjectId(userId),
      memberCount: 1,
      postCount: 0,
      isActive: true,
    });

    await this.communityMemberModel.create({
      communityId: community._id,
      userId: new Types.ObjectId(userId),
      role: CommunityMemberRole.OWNER,
      status: CommunityMemberStatus.ACTIVE,
      joinedAt: new Date(),
    });

    return community;
  }

  async findAll(search?: string, category?: string, page = 1, limit = 20, currentUserId?: string) {
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.min(Math.max(Number(limit || 20), 1), 50);
    const skip = (safePage - 1) * safeLimit;

    const filter: any = {
      isActive: true,
      visibility: CommunityVisibility.PUBLIC,
    };

    if (category) filter.category = category;
    if (search) filter.$text = { $search: search };

    const [data, total] = await Promise.all([
      this.communityModel
        .find(filter)
        .sort({ memberCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      this.communityModel.countDocuments(filter),
    ]);

    // 👇 Popular membership para cada comunidade
    let enriched = data;
    if (currentUserId) {
      const communityIds = data.map(c => c._id);
      const memberships = await this.communityMemberModel.find({
        communityId: { $in: communityIds },
        userId: new Types.ObjectId(currentUserId),
        status: CommunityMemberStatus.ACTIVE,
      }).lean();

      const membershipMap = new Map(
        memberships.map(m => [String(m.communityId), m]),
      );

      enriched = data.map(c => ({
        ...c,
        membership: membershipMap.get(String(c._id)) || null,
      }));
    }

    return {
      data: enriched,
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  async findOne(id: string, currentUserId?: string | null) {
    const community = await this.communityModel.findOne({ _id: id, isActive: true }).lean();

    if (!community) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    let membership = null;

    if (currentUserId) {
      membership = await this.communityMemberModel.findOne({
        communityId: community._id,
        userId: new Types.ObjectId(currentUserId),
        status: CommunityMemberStatus.ACTIVE,
      });
    }

    return {
      ...community,
      membership,
    };
  }

  async update(id: string, updateCommunityDto: UpdateCommunityDto, userId: string | null) {
    if (userId) {
      await this.ensureManager(id, userId);
    }

    const updated = await this.communityModel.findByIdAndUpdate(
      id,
      { $set: updateCommunityDto },
      { new: true },
    );

    if (!updated) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    return updated;
  }

  async join(communityId: string, userId: string | null, joinCommunityDto: JoinCommunityDto) {
    const community = await this.communityModel.findOne({ _id: communityId, isActive: true });

    if (!community) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    if (!userId) {
      throw new BadRequestException('userId é obrigatório para entrar em uma comunidade');
    }

    const existingMember = await this.communityMemberModel.findOne({
      communityId: community._id,
      userId: new Types.ObjectId(userId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (existingMember) {
      throw new BadRequestException('Você já participa desta comunidade');
    }

    if (community.type === CommunityType.OPEN) {
      const member = await this.communityMemberModel.create({
        communityId: community._id,
        userId: new Types.ObjectId(userId),
        role: CommunityMemberRole.MEMBER,
        status: CommunityMemberStatus.ACTIVE,
        joinedAt: new Date(),
      });

      await this.communityModel.updateOne(
        { _id: community._id },
        { $inc: { memberCount: 1 } },
      );

      return { mode: 'joined', member };
    }

    const existingRequest = await this.communityJoinRequestModel.findOne({
      communityId: community._id,
      userId: new Types.ObjectId(userId),
      status: JoinRequestStatus.PENDING,
    });

    if (existingRequest) {
      throw new BadRequestException('Já existe uma solicitação pendente');
    }

    const request = await this.communityJoinRequestModel.create({
      communityId: community._id,
      userId: new Types.ObjectId(userId),
      answers: joinCommunityDto.answers ?? [],
      status: JoinRequestStatus.PENDING,
    });

    return { mode: 'request_sent', request };
  }

  async leave(communityId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para sair de uma comunidade');
    }

    const member = await this.communityMemberModel.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(userId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (!member) {
      throw new NotFoundException('Você não participa desta comunidade');
    }

    if (member.role === CommunityMemberRole.OWNER) {
      throw new BadRequestException('O criador não pode sair da comunidade sem transferi-la');
    }

    member.status = CommunityMemberStatus.REMOVED;
    await member.save();

    await this.communityModel.updateOne(
      { _id: communityId },
      { $inc: { memberCount: -1 } },
    );

    return { message: 'Saiu da comunidade com sucesso' };
  }

  async listMembers(communityId: string, page = 1, limit = 30) {
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.min(Math.max(Number(limit || 30), 1), 100);
    const skip = (safePage - 1) * safeLimit;

    const communityObjectId = new Types.ObjectId(communityId);

    const filter = {
      communityId: communityObjectId,
      status: CommunityMemberStatus.ACTIVE,
    };

    const [data, total] = await Promise.all([
      this.communityMemberModel
        .find(filter)
        .sort({ joinedAt: 1 })
        .skip(skip)
        .limit(safeLimit)
        .populate('userId', '_id nome_completo username foto_perfil email')
        .lean(),
      this.communityMemberModel.countDocuments(filter),
    ]);

    return {
      data,
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: total === 0 ? 0 : Math.ceil(total / safeLimit),
      },
    };
  }

  async updateMemberRole(
    communityId: string,
    targetUserId: string,
    updateCommunityMemberRoleDto: UpdateCommunityMemberRoleDto,
    userId: string | null,
  ) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para atualizar papel de membro');
    }

    const actor = await this.ensureManager(communityId, userId);

    const member = await this.communityMemberModel.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(targetUserId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (!member) {
      throw new NotFoundException('Membro não encontrado');
    }

    if (member.role === CommunityMemberRole.OWNER) {
      throw new BadRequestException('Não é possível alterar o papel do criador');
    }

    if (
      actor.role !== CommunityMemberRole.OWNER &&
      updateCommunityMemberRoleDto.role === CommunityMemberRole.MODERATOR
    ) {
      throw new ForbiddenException('Apenas o criador pode promover moderadores');
    }

    const previousRole = member.role;
    member.role = updateCommunityMemberRoleDto.role;
    await member.save();

    // 👇 Notificação ao ser promovido a moderador
    if (
      previousRole !== CommunityMemberRole.MODERATOR &&
      updateCommunityMemberRoleDto.role === CommunityMemberRole.MODERATOR
    ) {
      try {
        const community = await this.communityModel.findById(communityId).lean();
        await this.notificationsService.create({
          recipient_id: String(targetUserId),
          user_id: String(userId),
          messageType: 'communityModerator',
          message: `Você foi promovido a moderador da comunidade${community?.name ? ` "${community.name}"` : ''}.`,
          status: 'unread',
          read_at: null,
        });
      } catch (e) {
        // não bloqueia o fluxo principal
      }
    }

    // 👇 Notificação ao ter moderação removida
    if (
      previousRole === CommunityMemberRole.MODERATOR &&
      updateCommunityMemberRoleDto.role === CommunityMemberRole.MEMBER
    ) {
      try {
        const community = await this.communityModel.findById(communityId).lean();
        await this.notificationsService.create({
          recipient_id: String(targetUserId),
          user_id: String(userId),
          messageType: 'communityModeratorRemoved',
          message: `Você não é mais moderador da comunidade${community?.name ? ` "${community.name}"` : ''}.`,
          status: 'unread',
          read_at: null,
        });
      } catch (e) {
        // não bloqueia o fluxo principal
      }
    }

    return member;
  }

  async removeMember(communityId: string, targetUserId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para remover membro');
    }

    await this.ensureManager(communityId, userId);

    const member = await this.communityMemberModel.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(targetUserId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (!member) {
      throw new NotFoundException('Membro não encontrado');
    }

    if (member.role === CommunityMemberRole.OWNER) {
      throw new BadRequestException('Não é possível remover o criador');
    }

    member.status = CommunityMemberStatus.REMOVED;
    await member.save();

    await this.communityModel.updateOne(
      { _id: communityId },
      { $inc: { memberCount: -1 } },
    );

    return { message: 'Membro removido com sucesso' };
  }

  async listPendingRequests(communityId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para listar solicitações pendentes');
    }

    await this.ensureManager(communityId, userId);

    return this.communityJoinRequestModel
      .find({ communityId, status: JoinRequestStatus.PENDING })
      .sort({ createdAt: -1 })
      .populate('userId', 'name username profileImage')
      .lean();
  }

  async reviewJoinRequest(
    communityId: string,
    requestId: string,
    reviewJoinRequestDto: ReviewJoinRequestDto,
    userId: string | null,
  ) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para revisar solicitação');
    }

    await this.ensureManager(communityId, userId);

    if (
      ![JoinRequestStatus.APPROVED, JoinRequestStatus.REJECTED].includes(
        reviewJoinRequestDto.status,
      )
    ) {
      throw new BadRequestException('Status inválido para revisão');
    }

    const request = await this.communityJoinRequestModel.findOne({
      _id: requestId,
      communityId: new Types.ObjectId(communityId),
      status: JoinRequestStatus.PENDING,
    });

    if (!request) {
      throw new NotFoundException('Solicitação pendente não encontrada');
    }

    request.status = reviewJoinRequestDto.status;
    request.reviewedBy = new Types.ObjectId(userId);
    request.reviewedAt = new Date();
    await request.save();

    if (reviewJoinRequestDto.status === JoinRequestStatus.APPROVED) {
      await this.communityMemberModel.create({
        communityId: request.communityId,
        userId: request.userId,
        role: CommunityMemberRole.MEMBER,
        status: CommunityMemberStatus.ACTIVE,
        joinedAt: new Date(),
      });

      await this.communityModel.updateOne(
        { _id: request.communityId },
        { $inc: { memberCount: 1 } },
      );
    }

    return request;
  }

  async createPost(
    communityId: string,
    createCommunityPostDto: CreateCommunityPostDto,
    userId: string | null,
  ) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para criar post');
    }

    await this.ensureActiveMember(communityId, userId);

    const post = await this.communityPostModel.create({
      communityId: new Types.ObjectId(communityId),
      authorId: new Types.ObjectId(userId),
      type: createCommunityPostDto.type,
      content: createCommunityPostDto.content,
      bookId: createCommunityPostDto.bookId
        ? new Types.ObjectId(createCommunityPostDto.bookId)
        : undefined,
      isActive: true,
    });

    await this.communityModel.updateOne(
      { _id: communityId },
      { $inc: { postCount: 1 } },
    );

    return post;
  }

  async listPosts(communityId: string, page = 1, limit = 20) {
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.min(Math.max(Number(limit || 20), 1), 100);
    const skip = (safePage - 1) * safeLimit;

    const [data, total] = await Promise.all([
      this.communityPostModel
        .find({ communityId, isActive: true })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .populate('authorId', 'name username profileImage')
        .populate('bookId', 'title authors coverImage')
        .lean(),
      this.communityPostModel.countDocuments({ communityId, isActive: true }),
    ]);

    return {
      data,
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  async remove(communityId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para excluir a comunidade');
    }

    const community = await this.communityModel.findOne({
      _id: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!community) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    if (community.ownerId.toString() !== userId.toString()) {
      throw new ForbiddenException('Apenas o criador pode excluir a comunidade');
    }

    community.isActive = false;
    await community.save();

    await Promise.all([
      this.communityMemberModel.updateMany(
        { communityId: community._id, status: CommunityMemberStatus.ACTIVE },
        { $set: { status: CommunityMemberStatus.REMOVED } },
      ),
      this.communityJoinRequestModel.updateMany(
        { communityId: community._id, status: JoinRequestStatus.PENDING },
        { $set: { status: JoinRequestStatus.REJECTED } },
      ),
      this.communityPostModel.updateMany(
        { communityId: community._id, isActive: true },
        { $set: { isActive: false } },
      ),
    ]);

    return { message: 'Comunidade excluída com sucesso' };
  }

  async removePost(communityId: string, postId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório para remover post');
    }

    await this.ensureManager(communityId, userId);

    const post = await this.communityPostModel.findOne({
      _id: postId,
      communityId: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    post.isActive = false;
    await post.save();

    await this.communityModel.updateOne(
      { _id: communityId },
      { $inc: { postCount: -1 } },
    );

    return { message: 'Post removido com sucesso' };
  }

  private async ensureManager(communityId: string, userId: string) {
    const member = await this.communityMemberModel.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(userId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (!member) {
      throw new ForbiddenException('Você não é membro desta comunidade');
    }

    if (![CommunityMemberRole.OWNER, CommunityMemberRole.MODERATOR].includes(member.role)) {
      throw new ForbiddenException('Sem permissão para esta ação');
    }

    return member;
  }

  private async ensureActiveMember(communityId: string, userId: string) {
    const member = await this.communityMemberModel.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(userId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (!member) {
      throw new ForbiddenException('Você precisa participar da comunidade');
    }

    return member;
  }
}