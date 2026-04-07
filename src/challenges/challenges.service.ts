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
import { UpdateChallengePostDto } from './dto/update-challenge-post.dto';

import { UpdateChallengeDto } from './dto/update-challenge.dto';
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
import { Book } from 'src/books/schema/books.schema'; // Books (plural) — igual ao module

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

    @InjectModel(Book.name)
    private readonly bookModel: Model<any>,

    private readonly notificationsService: NotificationsService,
  ) { }

  // ─────────────────────────────────────────────────────────────────────────
  // Helper privado: enriquece uma lista de desafios com:
  //   - creatorName, creatorPhoto
  //   - bookTitle, bookAuthor, bookCover  (somente group_reading)
  //   - participants: [{ userId, name, photo, progressValue }] — máx 5 por progresso
  //   - participantsCount: total de aceitos
  // Apenas 4 queries em batch para todos os desafios — sem N+1.
  // ─────────────────────────────────────────────────────────────────────────
  // ─── Trecho a substituir no challenges.service.ts ────────────────────────────
  // Substitua o método enrichChallenges completo pelo abaixo.
  // O método agora recebe userId opcional para calcular também o progresso
  // individual do usuário logado (myProgress), além do progressSummary geral.

  private async enrichChallenges(challenges: any[], currentUserId?: string) {
    if (challenges.length === 0) return [];

    const challengeIds = challenges.map((c) => c._id);
    const creatorIds = [...new Set(challenges.map((c) => String(c.creatorId)))];
    const bookIds = [
      ...new Set(
        challenges
          .filter((c) => c.type === 'group_reading' && c.bookId)
          .map((c) => String(c.bookId)),
      ),
    ];

    // Batch paralelo: criadores + livros + participantes aceitos
    const [creators, books, allParticipants] = await Promise.all([
      this.userModel
        .find({ _id: { $in: creatorIds.map((id) => new Types.ObjectId(id)) } })
        .select('_id nome_completo username foto_perfil foto_url')
        .lean(),

      bookIds.length > 0
        ? this.bookModel
          .find({ _id: { $in: bookIds.map((id) => new Types.ObjectId(id)) } })
          .select('_id title author image_url page_count')
          .lean()
        : Promise.resolve([]),

      this.participantModel
        .find({
          challengeId: { $in: challengeIds },
          inviteStatus: InviteStatus.ACCEPTED,
        })
        .select('challengeId userId progressValue')
        .lean(),
    ]);

    // Fotos dos participantes
    const participantUserIds = [
      ...new Set((allParticipants as any[]).map((p) => String(p.userId))),
    ];
    const participantUsers =
      participantUserIds.length > 0
        ? await this.userModel
          .find({ _id: { $in: participantUserIds.map((id) => new Types.ObjectId(id)) } })
          .select('_id nome_completo username foto_perfil foto_url')
          .lean()
        : [];

    // Maps O(1)
    const creatorMap = new Map(
      (creators as any[]).map((u) => [
        String(u._id),
        {
          name: u.nome_completo || u.username || 'Alguém',
          photo: u.foto_perfil || u.foto_url || null,
        },
      ]),
    );

    const bookMap = new Map(
      (books as any[]).map((b) => [
        String(b._id),
        {
          bookTitle: b.title ?? null,
          bookAuthor: b.author ?? null,
          bookCover: b.image_url ?? null,
          bookPageCount: b.page_count ?? null,
        },
      ]),
    );

    const userMap = new Map(
      (participantUsers as any[]).map((u) => [
        String(u._id),
        {
          name: u.nome_completo || u.username || 'Usuário',
          photo: u.foto_perfil || u.foto_url || null,
        },
      ]),
    );

    // Agrupa participantes por challengeId
    const participantsMap = new Map<string, any[]>();
    for (const p of allParticipants as any[]) {
      const key = String(p.challengeId);
      if (!participantsMap.has(key)) participantsMap.set(key, []);
      const ud = userMap.get(String(p.userId));
      participantsMap.get(key)!.push({
        userId: String(p.userId),
        name: ud?.name ?? 'Usuário',
        photo: ud?.photo ?? null,
        progressValue: p.progressValue ?? 0,
      });
    }

    const emptyBook = {
      bookTitle: null, bookAuthor: null,
      bookCover: null, bookPageCount: null,
    };

    return challenges.map((challenge) => {
      const bookData =
        challenge.type === 'group_reading' && challenge.bookId
          ? (bookMap.get(String(challenge.bookId)) ?? emptyBook)
          : emptyBook;

      const creator = creatorMap.get(String(challenge.creatorId));
      const allChallengeParticipants = participantsMap.get(String(challenge._id)) ?? [];

      // ── progressSummary: média do progresso de todos os participantes ──────
      // Para desafios de leitura em grupo: média das páginas lidas / total de páginas
      // Para desafios de livros por mês: média direta dos progressValue (%)
      let progressSummary = 0;

      if (allChallengeParticipants.length > 0) {
        const totalProgress = allChallengeParticipants.reduce(
          (sum, p) => sum + (p.progressValue ?? 0),
          0,
        );

        if (
          challenge.type === 'group_reading' &&
          bookData.bookPageCount &&
          bookData.bookPageCount > 0
        ) {
          // Progresso em páginas → converte para porcentagem
          const avgPages = totalProgress / allChallengeParticipants.length;
          progressSummary = Math.round((avgPages / bookData.bookPageCount) * 100);
        } else {
          // Progresso já é % direto
          progressSummary = Math.round(totalProgress / allChallengeParticipants.length);
        }

        progressSummary = Math.max(0, Math.min(100, progressSummary));
      }

      // ── myProgress: progresso do usuário logado neste desafio ─────────────
      const myParticipant = currentUserId
        ? allChallengeParticipants.find((p) => p.userId === currentUserId)
        : null;

      let myProgress = 0;
      if (myParticipant) {
        if (
          challenge.type === 'group_reading' &&
          bookData.bookPageCount &&
          bookData.bookPageCount > 0
        ) {
          myProgress = Math.round(
            ((myParticipant.progressValue ?? 0) / bookData.bookPageCount) * 100,
          );
        } else {
          myProgress = myParticipant.progressValue ?? 0;
        }
        myProgress = Math.max(0, Math.min(100, myProgress));
      }

      // Até 5 avatares, do mais adiantado ao menos adiantado
      const participants = [...allChallengeParticipants]
        .sort((a, b) => b.progressValue - a.progressValue)
        .slice(0, 5);

      return {
        ...challenge,
        challengeId: String(challenge._id),
        creatorName: creator?.name ?? 'Alguém',
        creatorPhoto: creator?.photo ?? null,
        participants,
        participantsCount: allChallengeParticipants.length,
        progressSummary,   // ← média geral do grupo (0–100)
        myProgress,        // ← progresso do usuário logado (0–100)
        ...bookData,
      };
    });
  }

  // ─────────────────────────────────────────────────────────────────────────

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

  /**
   * Meus desafios (aceitos) — enriquecidos com capa, criador e participantes.
   */
  // ─── Substituições nos métodos findAllMy, findInvites e findOne ──────────────
  // Apenas as linhas de retorno mudam — passe userId como segundo argumento.

  async findAllMy(userId: string) {
    const memberships = await this.participantModel.find({
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.ACCEPTED,
    });

    if (memberships.length === 0) return [];

    const challengeIds = memberships.map((item) => item.challengeId);

    const challenges = await this.challengeModel
      .find({ _id: { $in: challengeIds } })
      .lean()
      .sort({ createdAt: -1 });

    // ← passa userId para calcular myProgress e progressSummary
    return this.enrichChallenges(challenges, userId);
  }

  async findInvites(userId: string) {
    const memberships = await this.participantModel.find({
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.PENDING,
    });

    if (memberships.length === 0) return [];

    const challengeIds = memberships.map((item) => item.challengeId);

    const challenges = await this.challengeModel
      .find({ _id: { $in: challengeIds } })
      .lean()
      .sort({ createdAt: -1 });

    // ← passa userId para calcular myProgress e progressSummary
    return this.enrichChallenges(challenges, userId);
  }

  async update(challengeId: string, userId: string, dto: UpdateChallengeDto) {
    const challenge = await this.challengeModel.findById(challengeId);
    if (!challenge) throw new NotFoundException('Desafio não encontrado');

    if (String(challenge.creatorId) !== String(userId)) {
      throw new ForbiddenException('Somente o criador pode editar o desafio');
    }

    // Campos editáveis — type e visibility não são alterados para não quebrar participantes
    const allowedFields: Partial<typeof dto> = {};
    if (dto.title !== undefined) allowedFields.title = dto.title;
    if (dto.description !== undefined) allowedFields.description = dto.description;
    if (dto.targetValue !== undefined) allowedFields.targetValue = Number(dto.targetValue);
    if (dto.targetUnit !== undefined) allowedFields.targetUnit = dto.targetUnit;
    if (dto.startDate !== undefined) allowedFields.startDate = new Date(dto.startDate) as any;
    if (dto.endDate !== undefined) allowedFields.endDate = new Date(dto.endDate) as any;
    if (dto.bookId !== undefined && challenge.type === 'group_reading') {
      (allowedFields as any).bookId = new Types.ObjectId(dto.bookId);
    }

    const updated = await this.challengeModel
      .findByIdAndUpdate(challengeId, { $set: allowedFields }, { new: true })
      .lean();

    await this.postModel.create({
      challengeId: new Types.ObjectId(challengeId),
      type: ChallengePostType.SYSTEM,
      content: 'O desafio foi atualizado pelo criador.',
    });

    return updated;
  }

  async findOne(id: string, userId: string) {
    await this.ensureMembership(id, userId);

    const challenge = await this.challengeModel.findById(id).lean();
    if (!challenge) throw new NotFoundException('Desafio não encontrado');

    // ← passa userId para calcular myProgress e progressSummary
    const [enriched] = await this.enrichChallenges([challenge], userId);
    return enriched;
  }

  async inviteParticipants(
    challengeId: string,
    userId: string,
    dto: InviteParticipantsDto,
  ) {
    console.log('[inviteParticipants] challengeId:', challengeId);
    console.log('[inviteParticipants] userId:', userId);
    console.log('[inviteParticipants] dto:', JSON.stringify(dto));

    if (!dto.userIds || !Array.isArray(dto.userIds) || dto.userIds.length === 0) {
      throw new BadRequestException('userIds deve ser um array com ao menos um id');
    }

    const challenge = await this.challengeModel.findById(challengeId);
    if (!challenge) throw new NotFoundException('Desafio não encontrado');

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

  /**
   * Endpoint unificado para aceitar ou recusar um convite.
   * POST /challenges/:id/invite/respond  →  { userId, accept: boolean }
   */
  async respondInvite(challengeId: string, userId: string, accept: boolean) {
    if (accept) {
      return this.acceptInvite(challengeId, userId);
    }
    return this.declineInvite(challengeId, userId);
  }

  async acceptInvite(challengeId: string, userId: string) {
    const participant = await this.participantModel.findOne({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      inviteStatus: InviteStatus.PENDING,
    });

    if (!participant) throw new NotFoundException('Convite não encontrado');

    const challenge = await this.challengeModel.findById(challengeId).lean();
    if (!challenge) throw new NotFoundException('Desafio não encontrado');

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

    if (!participant) throw new NotFoundException('Convite não encontrado');

    const challenge = await this.challengeModel.findById(challengeId).lean();
    if (!challenge) throw new NotFoundException('Desafio não encontrado');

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

    if (!participant) throw new NotFoundException('Participação não encontrada');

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
      .populate('userId', 'nome_completo username foto_perfil foto_url')
      .sort({ createdAt: -1 })
      .lean();
  }

  async createPost(
    challengeId: string,
    userId: string,
    dto: CreateChallengePostDto,
  ) {
    await this.ensureMembership(challengeId, userId);

    const post = await this.postModel.create({
      challengeId: new Types.ObjectId(challengeId),
      userId: new Types.ObjectId(userId),
      type: dto.type || ChallengePostType.REVIEW,
      content: dto.content,
      progressValue: dto.progressValue != null ? Number(dto.progressValue) : null,
    });

    // ── Compara como string para evitar divergência entre enums de schema e DTO ──
    const isProgressPost = String(dto.type) === 'progress';
    const numericValue = dto.progressValue != null ? Number(dto.progressValue) : null;

    // ── Atualiza progresso do participante ────────────────────────────────────
    if (isProgressPost && numericValue != null && Number.isFinite(numericValue) && numericValue > 0) {
      await this.participantModel.findOneAndUpdate(
        {
          challengeId: new Types.ObjectId(challengeId),
          userId: new Types.ObjectId(userId),
          inviteStatus: InviteStatus.ACCEPTED,
        },
        { $inc: { progressValue: numericValue } },
        { new: true },
      );
    }

    // ── Notifica todos os outros participantes aceitos ────────────────────────
    const challenge = await this.challengeModel.findById(challengeId).lean();
    const author = await this.userModel.findById(userId).lean();
    const authorName = author?.nome_completo || author?.username || 'Alguém';

    const typeLabels: Record<string, string> = {
      review: 'escreveu uma resenha',
      commentary: 'fez um comentário',
      progress: `registrou ${numericValue ?? ''} páginas lidas`,
    };
    const actionLabel = typeLabels[String(dto.type)] ?? 'publicou no desafio';

    const message = `${authorName} ${actionLabel} em "${challenge?.title ?? 'desafio'}"`;

    // Busca todos os participantes aceitos exceto o autor
    const otherParticipants = await this.participantModel
      .find({
        challengeId: new Types.ObjectId(challengeId),
        inviteStatus: InviteStatus.ACCEPTED,
        userId: { $ne: new Types.ObjectId(userId) },
      })
      .lean();

    // Dispara notificações em paralelo (fire-and-forget individual p/ cada membro)
    await Promise.all(
      otherParticipants.map((p) =>
        this.notificationsService.create({
          recipient_id: String(p.userId),
          user_id: String(userId),
          challenge_id: String(challengeId),
          messageType: 'challengePost',
          message,
        }),
      ),
    );

    return post;
  }


  async updatePost(
    challengeId: string,
    postId: string,
    userId: string,
    dto: UpdateChallengePostDto,
  ) {
    await this.ensureMembership(challengeId, userId);

    const post = await this.postModel.findOne({
      _id: new Types.ObjectId(postId),
      challengeId: new Types.ObjectId(challengeId),
    });

    if (!post) throw new NotFoundException('Post não encontrado');

    if (post.type === ChallengePostType.SYSTEM) {
      throw new ForbiddenException('Posts do sistema não podem ser editados');
    }

    const isAuthor = String(post.userId) === String(userId);

    const challenge = await this.challengeModel.findById(challengeId).lean();
    const isCreator = String(challenge?.creatorId) === String(userId);

    if (!isAuthor && !isCreator) {
      throw new ForbiddenException('Sem permissão para editar este post');
    }

    const content = String(dto.content || '').trim();
    if (!content) throw new BadRequestException('Conteúdo é obrigatório');

    post.content = content;
    await post.save();

    return this.postModel
      .findById(post._id)
      .populate('userId', 'nome_completo username foto_perfil foto_url')
      .lean();
  }

  async removePost(
    challengeId: string,
    postId: string,
    userId: string,
  ) {
    await this.ensureMembership(challengeId, userId);

    const post = await this.postModel.findOne({
      _id: new Types.ObjectId(postId),
      challengeId: new Types.ObjectId(challengeId),
    });

    if (!post) throw new NotFoundException('Post não encontrado');

    if (post.type === ChallengePostType.SYSTEM) {
      throw new ForbiddenException('Posts do sistema não podem ser removidos');
    }

    const isAuthor = String(post.userId) === String(userId);

    const challenge = await this.challengeModel.findById(challengeId).lean();
    const isCreator = String(challenge?.creatorId) === String(userId);

    if (!isAuthor && !isCreator) {
      throw new ForbiddenException('Sem permissão para remover este post');
    }

    // Se era post de progresso, desfaz o incremento no participante
    if (
      post.type === ChallengePostType.PROGRESS &&
      post.progressValue != null &&
      Number(post.progressValue) > 0
    ) {
      await this.participantModel.findOneAndUpdate(
        {
          challengeId: new Types.ObjectId(challengeId),
          userId: post.userId,
          inviteStatus: InviteStatus.ACCEPTED,
        },
        { $inc: { progressValue: -Number(post.progressValue) } },
      );
    }

    await this.postModel.deleteOne({ _id: post._id });

    return { message: 'Post removido com sucesso' };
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