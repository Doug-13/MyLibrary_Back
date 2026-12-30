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
import { CommunityPostLike, CommunityPostLikeDocument } from './schemas/community-post-like.schema';
import { CommunityPostComment, CommunityPostCommentDocument } from './schemas/community-post-comment.schema';
import { CommunityPostPollVote, CommunityPostPollVoteDocument } from './schemas/community-post-poll-vote.schema';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { JoinCommunityDto } from './dto/join-community.dto';
import { ReviewJoinRequestDto } from './dto/review-join-request.dto';
import { CreateCommunityPostDto } from './dto/create-community-post.dto';
import { CreateCommunityPostCommentDto } from './dto/create-community-post-comment.dto';
import { UpdateCommunityPostCommentDto } from './dto/update-community-post-comment.dto';
import { UpdateCommunityMemberRoleDto } from './dto/update-community-member-role.dto';
import { VotePollDto } from './dto/vote-poll.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { UpdateCommunityPostDto } from './dto/update-community-post.dto';

// ─── Helper: calcula pollEndsAt a partir do duration ─────────────────────────
function calcPollEndsAt(duration?: string): Date | null {
  if (!duration || duration === 'none') return null;
  const days = duration === '1d' ? 1 : duration === '3d' ? 3 : duration === '7d' ? 7 : null;
  if (!days) return null;
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

// ─── Helper: letras das opções ───────────────────────────────────────────────
const OPTION_LETTERS = ['a', 'b', 'c', 'd', 'e'];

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

    @InjectModel(CommunityPostLike.name)
    private readonly communityPostLikeModel: Model<CommunityPostLikeDocument>,

    @InjectModel(CommunityPostComment.name)
    private readonly communityPostCommentModel: Model<CommunityPostCommentDocument>,

    @InjectModel(CommunityPostPollVote.name)
    private readonly communityPostPollVoteModel: Model<CommunityPostPollVoteDocument>,

    private readonly notificationsService: NotificationsService,
  ) { }

  // ─── Helper: notificação sem bloquear fluxo ───────────────────────────────
  private async notify(payload: {
    recipient_id: string;
    user_id: string;
    messageType: string;
    message: string;
    challenge_id?: string;
  }) {
    try {
      await this.notificationsService.create({
        recipient_id: payload.recipient_id,
        user_id: payload.user_id,
        messageType: payload.messageType,
        message: payload.message,
        challenge_id: payload.challenge_id ?? null,
        status: 'unread',
        read_at: null,
      });
    } catch {
      // nunca bloqueia
    }
  }

  // ─── Helper: IDs de membros ativos ────────────────────────────────────────
  private async getActiveMembers(communityId: string): Promise<string[]> {
    const members = await this.communityMemberModel
      .find({
        communityId: new Types.ObjectId(communityId),
        status: CommunityMemberStatus.ACTIVE,
      })
      .lean();

    return members.map((m) => String(m.userId));
  }

  // ─── Helper: garante que o usuário é manager ──────────────────────────────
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

  private async ensureCanManagePost(
    communityId: string,
    postAuthorId: Types.ObjectId | string,
    userId: string,
  ) {
    const isAuthor = String(postAuthorId) === String(userId);
    if (isAuthor) return;

    await this.ensureManager(communityId, userId);
  }

  // ─── Helper: garante que o usuário é membro ativo ─────────────────────────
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

  // ─── Helper: garante que o usuário é o criador da comunidade ──────────────
  private async ensureCommunityOwner(communityId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const community = await this.communityModel.findOne({
      _id: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!community) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    if (String(community.ownerId) !== String(userId)) {
      throw new ForbiddenException('Apenas o criador pode editar ou excluir esta comunidade');
    }

    return community;
  }

  // ─── Helper: autor do comentário OU manager ───────────────────────────────
  private async ensureCanManageComment(
    communityId: string,
    commentAuthorId: Types.ObjectId | string,
    userId: string,
  ) {
    const isAuthor = String(commentAuthorId) === String(userId);
    if (isAuthor) return;

    await this.ensureManager(communityId, userId);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CRIAR COMUNIDADE
  // ─────────────────────────────────────────────────────────────────────────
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

  // ─────────────────────────────────────────────────────────────────────────
  // LISTAR COMUNIDADES
  // ─────────────────────────────────────────────────────────────────────────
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

    let enriched = data;
    if (currentUserId) {
      const communityIds = data.map((c) => c._id);
      const memberships = await this.communityMemberModel.find({
        communityId: { $in: communityIds },
        userId: new Types.ObjectId(currentUserId),
        status: CommunityMemberStatus.ACTIVE,
      }).lean();

      const membershipMap = new Map(
        memberships.map((m) => [String(m.communityId), m]),
      );

      enriched = data.map((c) => ({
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

  // ─────────────────────────────────────────────────────────────────────────
  // DETALHE
  // ─────────────────────────────────────────────────────────────────────────
  async findOne(id: string, currentUserId?: string | null) {
    const community = await this.communityModel.findOne({
      _id: id,
      isActive: true,
    }).lean();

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

    return { ...community, membership };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // EDITAR COMUNIDADE (somente criador)
  // ─────────────────────────────────────────────────────────────────────────
  async update(id: string, updateCommunityDto: UpdateCommunityDto, userId: string | null) {
    await this.ensureCommunityOwner(id, userId);

    const {
      ownerId,
      memberCount,
      postCount,
      isActive,
      slug,
      ...safeUpdate
    } = (updateCommunityDto ?? {}) as any;

    const updated = await this.communityModel.findByIdAndUpdate(
      id,
      { $set: safeUpdate },
      { new: true },
    );

    if (!updated) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    return updated;
  }


  async updatePost(
    communityId: string,
    postId: string,
    dto: UpdateCommunityPostDto,
    userId: string | null,
  ) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const post = await this.communityPostModel.findOne({
      _id: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    await this.ensureCanManagePost(communityId, post.authorId, userId);

    if (typeof dto.content !== 'undefined') {
      post.content = String(dto.content || '').trim();
    }

    if (typeof dto.bookId !== 'undefined') {
      post.bookId = dto.bookId ? new Types.ObjectId(dto.bookId) : undefined; // ← null → undefined
    }

    if (post.type === 'poll') {
      if (Array.isArray(dto.pollOptions) && dto.pollOptions.length >= 2) {
        post.pollOptions = dto.pollOptions
          .map((o: string) => String(o || '').trim())           // ← tipo explícito
          .filter(Boolean)
          .slice(0, 5)
          .map((text: string, index: number) => {               // ← tipos explícitos
            const existingOption = Array.isArray(post.pollOptions)
              ? post.pollOptions[index]
              : null;

            return {
              id: existingOption?.id || ['a', 'b', 'c', 'd', 'e'][index],
              text,
              votes: Number(existingOption?.votes || 0),
            };
          });
      }

      if (typeof dto.pollDuration !== 'undefined') {
        post.pollDuration = dto.pollDuration;
        post.pollEndsAt = calcPollEndsAt(dto.pollDuration);
      }
    }

    if (post.type === 'progress') {
      if (typeof dto.currentPage !== 'undefined') {
        post.currentPage = dto.currentPage;
      }

      if (typeof dto.totalPages !== 'undefined') {
        post.totalPages = dto.totalPages;
      }
    }

    await post.save();

    return this.communityPostModel
      .findById(post._id)
      .populate('authorId', '_id nome_completo username foto_perfil')
      .populate('bookId', '_id title author image_url shelf shelfName')
      .lean();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ENTRAR
  // ─────────────────────────────────────────────────────────────────────────
  async join(communityId: string, userId: string | null, joinCommunityDto: JoinCommunityDto) {
    const community = await this.communityModel.findOne({
      _id: communityId,
      isActive: true,
    });

    if (!community) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const existingMember = await this.communityMemberModel.findOne({
      communityId: community._id,
      userId: new Types.ObjectId(userId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (existingMember) {
      throw new BadRequestException('Você já participa desta comunidade');
    }

    const ownerId = String(community.ownerId);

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

      if (ownerId !== userId) {
        await this.notify({
          recipient_id: ownerId,
          user_id: userId,
          messageType: 'communityJoined',
          message: `Um novo membro entrou na comunidade "${community.name}".`,
          challenge_id: String(community._id),
        });
      }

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

    if (ownerId !== userId) {
      await this.notify({
        recipient_id: ownerId,
        user_id: userId,
        messageType: 'communityJoinRequest',
        message: `Alguém solicitou entrada na comunidade "${community.name}".`,
        challenge_id: String(community._id),
      });
    }

    return { mode: 'request_sent', request };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SAIR
  // ─────────────────────────────────────────────────────────────────────────
  async leave(communityId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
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
      throw new BadRequestException('O criador não pode sair sem transferir');
    }

    member.status = CommunityMemberStatus.REMOVED;
    await member.save();

    await this.communityModel.updateOne(
      { _id: communityId },
      { $inc: { memberCount: -1 } },
    );

    return { message: 'Saiu da comunidade com sucesso' };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LISTAR MEMBROS
  // ─────────────────────────────────────────────────────────────────────────
  async listMembers(communityId: string, page = 1, limit = 30) {
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.min(Math.max(Number(limit || 30), 1), 100);
    const skip = (safePage - 1) * safeLimit;

    const filter = {
      communityId: new Types.ObjectId(communityId),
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

  // ─────────────────────────────────────────────────────────────────────────
  // ALTERAR PAPEL DE MEMBRO
  // ─────────────────────────────────────────────────────────────────────────
  async updateMemberRole(
    communityId: string,
    targetUserId: string,
    dto: UpdateCommunityMemberRoleDto,
    userId: string | null,
  ) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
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

    if (actor.role !== CommunityMemberRole.OWNER && dto.role === CommunityMemberRole.MODERATOR) {
      throw new ForbiddenException('Apenas o criador pode promover moderadores');
    }

    const previousRole = member.role;
    member.role = dto.role;
    await member.save();

    const community = await this.communityModel.findById(communityId).lean();
    const name = community?.name ?? '';

    if (previousRole !== CommunityMemberRole.MODERATOR && dto.role === CommunityMemberRole.MODERATOR) {
      await this.notify({
        recipient_id: targetUserId,
        user_id: userId,
        messageType: 'communityModerator',
        message: `Você foi promovido a moderador da comunidade "${name}".`,
        challenge_id: communityId,
      });
    }

    if (previousRole === CommunityMemberRole.MODERATOR && dto.role === CommunityMemberRole.MEMBER) {
      await this.notify({
        recipient_id: targetUserId,
        user_id: userId,
        messageType: 'communityModeratorRemoved',
        message: `Você não é mais moderador da comunidade "${name}".`,
        challenge_id: communityId,
      });
    }

    return member;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // REMOVER MEMBRO
  // ─────────────────────────────────────────────────────────────────────────
  async removeMember(communityId: string, targetUserId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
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

    const community = await this.communityModel.findById(communityId).lean();

    await this.notify({
      recipient_id: targetUserId,
      user_id: userId,
      messageType: 'communityMemberRemoved',
      message: `Você foi removido da comunidade "${community?.name ?? ''}".`,
      challenge_id: communityId,
    });

    return { message: 'Membro removido com sucesso' };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LISTAR SOLICITAÇÕES PENDENTES
  // ─────────────────────────────────────────────────────────────────────────
  async listPendingRequests(communityId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    await this.ensureManager(communityId, userId);

    return this.communityJoinRequestModel
      .find({
        communityId: new Types.ObjectId(communityId),
        status: JoinRequestStatus.PENDING,
      })
      .sort({ createdAt: -1 })
      .populate('userId', 'nome_completo username foto_perfil')
      .lean();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // REVISAR SOLICITAÇÃO
  // ─────────────────────────────────────────────────────────────────────────
  async reviewJoinRequest(
    communityId: string,
    requestId: string,
    dto: ReviewJoinRequestDto,
    userId: string | null,
  ) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    await this.ensureManager(communityId, userId);

    if (![JoinRequestStatus.APPROVED, JoinRequestStatus.REJECTED].includes(dto.status)) {
      throw new BadRequestException('Status inválido');
    }

    const request = await this.communityJoinRequestModel.findOne({
      _id: requestId,
      communityId: new Types.ObjectId(communityId),
      status: JoinRequestStatus.PENDING,
    });

    if (!request) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    request.status = dto.status;
    request.reviewedBy = new Types.ObjectId(userId);
    request.reviewedAt = new Date();
    await request.save();

    const community = await this.communityModel.findById(communityId).lean();
    const name = community?.name ?? 'Comunidade';

    if (dto.status === JoinRequestStatus.APPROVED) {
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

      await this.notify({
        recipient_id: String(request.userId),
        user_id: userId,
        messageType: 'communityJoinApproved',
        message: `Sua solicitação para entrar em "${name}" foi aprovada! Bem-vindo(a)!`,
        challenge_id: communityId,
      });
    } else {
      await this.notify({
        recipient_id: String(request.userId),
        user_id: userId,
        messageType: 'communityJoinRejected',
        message: `Sua solicitação para entrar em "${name}" não foi aprovada.`,
        challenge_id: communityId,
      });
    }

    return request;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CRIAR POST
  // ─────────────────────────────────────────────────────────────────────────
  async createPost(communityId: string, dto: CreateCommunityPostDto, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    await this.ensureActiveMember(communityId, userId);

    if (dto.type === 'poll') {
      if (!dto.content?.trim()) {
        throw new BadRequestException('A pergunta da enquete é obrigatória.');
      }
      if (!dto.pollOptions || dto.pollOptions.length < 2) {
        throw new BadRequestException('A enquete precisa de pelo menos 2 opções.');
      }
      if (dto.pollOptions.length > 5) {
        throw new BadRequestException('A enquete pode ter no máximo 5 opções.');
      }
    }

    if (dto.type === 'progress') {
      if (!dto.bookId) {
        throw new BadRequestException('Selecione um livro para o post de progresso.');
      }
      if (!dto.currentPage || dto.currentPage < 1) {
        throw new BadRequestException('Informe a página atual (mínimo 1).');
      }
    }

    if (dto.type === 'book' && !dto.bookId) {
      throw new BadRequestException('Selecione um livro para o post de livro.');
    }

    const postData: Record<string, any> = {
      communityId: new Types.ObjectId(communityId),
      authorId: new Types.ObjectId(userId),
      type: dto.type,
      content: dto.content?.trim() ?? '',
      isActive: true,
    };

    if (dto.bookId) {
      postData.bookId = new Types.ObjectId(dto.bookId);
    }

    if (dto.type === 'poll') {
      postData.pollOptions = dto.pollOptions!
        .map((o) => o.trim())
        .filter(Boolean)
        .map((text, i) => ({
          id: OPTION_LETTERS[i],
          text,
          votes: 0,
        }));

      postData.pollDuration = dto.pollDuration ?? 'none';
      postData.pollEndsAt = calcPollEndsAt(dto.pollDuration);
    }

    if (dto.type === 'progress') {
      postData.currentPage = dto.currentPage;
      if (dto.totalPages) {
        postData.totalPages = dto.totalPages;
      }
    }

    const post = await this.communityPostModel.create(postData);

    await this.communityModel.updateOne(
      { _id: communityId },
      { $inc: { postCount: 1 } },
    );

    const community = await this.communityModel.findById(communityId).lean();
    const memberIds = await this.getActiveMembers(communityId);
    const recipients = memberIds.filter((id) => id !== String(userId));

    await Promise.allSettled(
      recipients.map((recipientId) =>
        this.notify({
          recipient_id: recipientId,
          user_id: userId,
          messageType: 'communityPost',
          message: `Novo post na comunidade "${community?.name ?? 'Comunidade'}".`,
          challenge_id: communityId,
        }),
      ),
    );

    return this.communityPostModel
      .findById(post._id)
      .populate('authorId', '_id nome_completo username foto_perfil')
      .populate('bookId', '_id title author image_url shelf shelfName')
      .lean();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LISTAR POSTS
  // ─────────────────────────────────────────────────────────────────────────
  async listPosts(communityId: string, page = 1, limit = 20, currentUserId?: string) {
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.min(Math.max(Number(limit || 20), 1), 100);
    const skip = (safePage - 1) * safeLimit;
    const communityObjectId = new Types.ObjectId(communityId);

    const [data, total] = await Promise.all([
      this.communityPostModel
        .find({ communityId: communityObjectId, isActive: true })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .populate('authorId', '_id nome_completo username foto_perfil')
        .populate('bookId', '_id title author image_url shelf shelfName')
        .lean(),
      this.communityPostModel.countDocuments({
        communityId: communityObjectId,
        isActive: true,
      }),
    ]);

    let enriched = data as any[];

    if (currentUserId) {
      const pollPostIds = data
        .filter((p) => p.type === 'poll')
        .map((p) => p._id);

      if (pollPostIds.length > 0) {
        const userVotes = await this.communityPostPollVoteModel.find({
          postId: { $in: pollPostIds },
          userId: new Types.ObjectId(currentUserId),
        }).lean();

        const voteMap = new Map(
          userVotes.map((v) => [String(v.postId), v.optionId]),
        );

        enriched = data.map((post) => {
          if (post.type !== 'poll') return post;
          return {
            ...post,
            userVote: voteMap.get(String(post._id)) ?? null,
          };
        });
      }
    }

    return {
      data: enriched,
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: total === 0 ? 0 : Math.ceil(total / safeLimit),
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // VOTAR / TROCAR VOTO NA ENQUETE
  // ─────────────────────────────────────────────────────────────────────────
  async votePoll(
    communityId: string,
    postId: string,
    dto: VotePollDto,
    userId: string,
  ): Promise<{ post: any; userVote: string }> {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    await this.ensureActiveMember(communityId, userId);

    const normalizedOptionId = String(dto.optionId || '').trim().toLowerCase();
    if (!normalizedOptionId) {
      throw new BadRequestException('Opção inválida.');
    }

    const post = await this.communityPostModel.findOne({
      _id: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
      type: 'poll',
    });

    if (!post) {
      throw new NotFoundException('Enquete não encontrada');
    }

    if (post.pollEndsAt && new Date() > post.pollEndsAt) {
      throw new BadRequestException('Esta enquete já foi encerrada.');
    }

    const optionExists = (post.pollOptions ?? []).some(
      (option) => option.id === normalizedOptionId,
    );

    if (!optionExists) {
      throw new BadRequestException('Opção inválida.');
    }

    const existingVote = await this.communityPostPollVoteModel.findOne({
      postId: new Types.ObjectId(postId),
      userId: new Types.ObjectId(userId),
    });

    if (existingVote) {
      if (existingVote.optionId === normalizedOptionId) {
        const current = await this.communityPostModel
          .findById(postId)
          .populate('authorId', '_id nome_completo username foto_perfil')
          .populate('bookId', '_id title author image_url shelf shelfName')
          .lean();

        return {
          post: {
            ...current,
            userVote: normalizedOptionId,
          },
          userVote: normalizedOptionId,
        };
      }

      const oldOptionId = existingVote.optionId;

      await this.communityPostModel.updateOne(
        { _id: post._id, 'pollOptions.id': oldOptionId },
        { $inc: { 'pollOptions.$.votes': -1 } },
      );

      await this.communityPostModel.updateOne(
        { _id: post._id, 'pollOptions.id': normalizedOptionId },
        { $inc: { 'pollOptions.$.votes': 1 } },
      );

      existingVote.optionId = normalizedOptionId;
      await existingVote.save();
    } else {
      await this.communityPostPollVoteModel.create({
        postId: new Types.ObjectId(postId),
        communityId: new Types.ObjectId(communityId),
        userId: new Types.ObjectId(userId),
        optionId: normalizedOptionId,
      });

      await this.communityPostModel.updateOne(
        { _id: post._id, 'pollOptions.id': normalizedOptionId },
        { $inc: { 'pollOptions.$.votes': 1 } },
      );
    }

    const updated = await this.communityPostModel
      .findById(postId)
      .populate('authorId', '_id nome_completo username foto_perfil')
      .populate('bookId', '_id title author image_url shelf shelfName')
      .lean();

    return {
      post: {
        ...updated,
        userVote: normalizedOptionId,
      },
      userVote: normalizedOptionId,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LISTAR VOTANTES DE UMA OPÇÃO
  // ─────────────────────────────────────────────────────────────────────────
  async listPollVoters(
    communityId: string,
    postId: string,
    optionId: string,
    page = 1,
    limit = 30,
  ) {
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.min(Math.max(Number(limit || 30), 1), 100);
    const skip = (safePage - 1) * safeLimit;

    const filter = {
      postId: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      optionId,
    };

    const [data, total] = await Promise.all([
      this.communityPostPollVoteModel
        .find(filter)
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(safeLimit)
        .populate('userId', '_id nome_completo username foto_perfil')
        .lean(),
      this.communityPostPollVoteModel.countDocuments(filter),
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

  // ─────────────────────────────────────────────────────────────────────────
  // EXCLUIR COMUNIDADE (somente criador)
  // ─────────────────────────────────────────────────────────────────────────
  async remove(communityId: string, userId: string | null) {
    const community = await this.ensureCommunityOwner(communityId, userId);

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

  // ─────────────────────────────────────────────────────────────────────────
  // REMOVER POST
  // ─────────────────────────────────────────────────────────────────────────
  async removePost(communityId: string, postId: string, userId: string | null) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const post = await this.communityPostModel.findOne({
      _id: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    await this.ensureCanManagePost(communityId, post.authorId, userId);

    post.isActive = false;
    await post.save();

    await this.communityModel.updateOne(
      { _id: communityId },
      { $inc: { postCount: -1 } },
    );

    return { message: 'Post removido com sucesso' };
  }


  // ─────────────────────────────────────────────────────────────────────────
  // CONVIDAR USUÁRIO
  // ─────────────────────────────────────────────────────────────────────────
  async invite(communityId: string, inviterId: string, targetUserId: string) {
    if (!inviterId || !targetUserId) {
      throw new BadRequestException('inviterId e targetUserId são obrigatórios');
    }

    const community = await this.communityModel.findOne({
      _id: communityId,
      isActive: true,
    });

    if (!community) {
      throw new NotFoundException('Comunidade não encontrada');
    }

    await this.ensureActiveMember(communityId, inviterId);

    const alreadyMember = await this.communityMemberModel.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(targetUserId),
      status: CommunityMemberStatus.ACTIVE,
    });

    if (alreadyMember) {
      throw new BadRequestException('Usuário já é membro desta comunidade');
    }

    await this.notify({
      recipient_id: targetUserId,
      user_id: inviterId,
      messageType: 'communityInvite',
      message: `Você foi convidado para participar da comunidade "${community.name}".`,
      challenge_id: communityId,
    });

    return { message: 'Convite enviado com sucesso' };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CURTIR / DESCURTIR
  // ─────────────────────────────────────────────────────────────────────────
  async toggleLike(
    communityId: string,
    postId: string,
    userId: string,
  ): Promise<{ liked: boolean; likesCount: number }> {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const post = await this.communityPostModel.findOne({
      _id: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    const existing = await this.communityPostLikeModel.findOne({
      postId: new Types.ObjectId(postId),
      userId: new Types.ObjectId(userId),
    });

    let liked: boolean;

    if (existing) {
      await this.communityPostLikeModel.deleteOne({ _id: existing._id });
      await this.communityPostModel.updateOne(
        { _id: post._id },
        { $inc: { likesCount: -1 } },
      );
      liked = false;
    } else {
      await this.communityPostLikeModel.create({
        postId: new Types.ObjectId(postId),
        communityId: new Types.ObjectId(communityId),
        userId: new Types.ObjectId(userId),
      });
      await this.communityPostModel.updateOne(
        { _id: post._id },
        { $inc: { likesCount: 1 } },
      );
      liked = true;
    }

    const updated = await this.communityPostModel.findById(post._id).lean();
    return { liked, likesCount: updated?.likesCount ?? 0 };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STATUS DE CURTIDA
  // ─────────────────────────────────────────────────────────────────────────
  async getLikeStatus(postId: string, userId: string): Promise<{ liked: boolean; likesCount: number }> {
    const [like, post] = await Promise.all([
      this.communityPostLikeModel.findOne({
        postId: new Types.ObjectId(postId),
        userId: new Types.ObjectId(userId),
      }).lean(),
      this.communityPostModel.findById(postId).lean(),
    ]);

    return {
      liked: !!like,
      likesCount: post?.likesCount ?? 0,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CRIAR COMENTÁRIO
  // ─────────────────────────────────────────────────────────────────────────
  async createComment(communityId: string, postId: string, dto: CreateCommunityPostCommentDto, userId: string) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const post = await this.communityPostModel.findOne({
      _id: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    if (dto.parentId) {
      const parent = await this.communityPostCommentModel.findOne({
        _id: new Types.ObjectId(dto.parentId),
        postId: new Types.ObjectId(postId),
        isActive: true,
      });

      if (!parent) {
        throw new NotFoundException('Comentário pai não encontrado');
      }
    }

    const comment = await this.communityPostCommentModel.create({
      postId: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      authorId: new Types.ObjectId(userId),
      content: dto.content,
      parentId: dto.parentId ? new Types.ObjectId(dto.parentId) : null,
      isActive: true,
    });

    await this.communityPostModel.updateOne(
      { _id: post._id },
      { $inc: { commentsCount: 1 } },
    );

    const community = await this.communityModel.findById(communityId).lean();
    const postAuthorId = String(post.authorId);

    if (postAuthorId !== String(userId)) {
      await this.notify({
        recipient_id: postAuthorId,
        user_id: userId,
        messageType: 'communityPostComment',
        message: `Alguém comentou no seu post na comunidade "${community?.name ?? ''}"`,
        challenge_id: communityId,
      });
    }

    return this.communityPostCommentModel
      .findById(comment._id)
      .populate('authorId', '_id nome_completo username foto_perfil')
      .lean();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // EDITAR COMENTÁRIO
  // ─────────────────────────────────────────────────────────────────────────
  async updateComment(
    communityId: string,
    postId: string,
    commentId: string,
    dto: UpdateCommunityPostCommentDto,
    userId: string,
  ) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const content = String(dto?.content ?? '').trim();
    if (!content) {
      throw new BadRequestException('Conteúdo do comentário é obrigatório');
    }

    const comment = await this.communityPostCommentModel.findOne({
      _id: new Types.ObjectId(commentId),
      postId: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!comment) {
      throw new NotFoundException('Comentário não encontrado');
    }

    await this.ensureCanManageComment(communityId, comment.authorId, userId);

    comment.content = content;
    await comment.save();

    return this.communityPostCommentModel
      .findById(comment._id)
      .populate('authorId', '_id nome_completo username foto_perfil')
      .lean();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LISTAR COMENTÁRIOS
  // ─────────────────────────────────────────────────────────────────────────
  async listComments(communityId: string, postId: string, page = 1, limit = 30) {
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.min(Math.max(Number(limit || 30), 1), 100);
    const skip = (safePage - 1) * safeLimit;

    const filter = {
      postId: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
      parentId: null,
    };

    const [data, total] = await Promise.all([
      this.communityPostCommentModel
        .find(filter)
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(safeLimit)
        .populate('authorId', '_id nome_completo username foto_perfil')
        .lean(),
      this.communityPostCommentModel.countDocuments(filter),
    ]);

    const withReplies = await Promise.all(
      data.map(async (comment) => {
        const replies = await this.communityPostCommentModel
          .find({
            postId: new Types.ObjectId(postId),
            parentId: comment._id,
            isActive: true,
          })
          .sort({ createdAt: 1 })
          .populate('authorId', '_id nome_completo username foto_perfil')
          .lean();

        return { ...comment, replies };
      }),
    );

    return {
      data: withReplies,
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: total === 0 ? 0 : Math.ceil(total / safeLimit),
      },
    };
  }


  // ─────────────────────────────────────────────────────────────────────────
  // EXCLUIR COMENTÁRIO
  // ─────────────────────────────────────────────────────────────────────────
  async removeComment(communityId: string, postId: string, commentId: string, userId: string) {
    if (!userId) {
      throw new BadRequestException('userId é obrigatório');
    }

    const comment = await this.communityPostCommentModel.findOne({
      _id: new Types.ObjectId(commentId),
      postId: new Types.ObjectId(postId),
      communityId: new Types.ObjectId(communityId),
      isActive: true,
    });

    if (!comment) {
      throw new NotFoundException('Comentário não encontrado');
    }

    await this.ensureCanManageComment(communityId, comment.authorId, userId);

    comment.isActive = false;
    await comment.save();

    if (!comment.parentId) {
      await this.communityPostModel.updateOne(
        { _id: new Types.ObjectId(postId) },
        { $inc: { commentsCount: -1 } },
      );
    }

    return { message: 'Comentário removido com sucesso' };
  }
}