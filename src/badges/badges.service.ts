import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Badge, BadgeDocument } from './schemas/badge.schema';
import { UserBadge, UserBadgeDocument } from './schemas/user-badge.schema';

import { CreateBadgeDto } from './dto/create-badge.dto';
import { UpdateBadgeDto } from './dto/update-badge.dto';
import { CreateUserBadgeDto } from './dto/create-user-badge.dto';

import { Book, BookDocument } from '../books/schema/books.schema';
import { Connections, ConnectionDocument } from '../connections/schema/connections.schema';
import { Loan, LoanDocument } from '../loans/schemas/loan.schema/loan.schema';
import { UserStats, UserStatsDocument } from '../gamification/schemas/user-stats.schema';
import {
  UserChallenge,
  UserChallengeDocument,
} from '../gamification/schemas/user-challenge.schema';
import { GamificationService } from '../gamification/gamification.service';

type BadgeRule = {
  code: string;
  name: string;
  description: string;
  category: 'identity' | 'reading' | 'social' | 'achievement';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  icon: string;
  active: boolean;
};

type BadgeProgressStatus = 'in_progress' | 'locked' | 'completed';
type BadgeRarity = 'legendary' | 'epic' | 'rare' | 'common';

type BadgeProgressItem = {
  badgeCode: string;
  badge: {
    code: string;
    name: string;
    description: string;
    category: 'identity' | 'reading' | 'social' | 'achievement';
    rarity: BadgeRarity;
    icon: string;
    active: boolean;
  };
  currentValue: number;
  currentLevel: number;
  nextLevel: number;
  nextTarget: number;
  maxTarget: number;
  progressPercent: number;
  status: BadgeProgressStatus;
  earned: boolean;
  earnedAt: Date | null;
  isPrimary: boolean;
};

@Injectable()
export class BadgesService {
  private readonly logger = new Logger(BadgesService.name);

  private readonly BADGE_RULES: BadgeRule[] = [
    {
      code: 'first_book',
      name: 'Primeiro Capítulo',
      description:
        'Adicionou livros à biblioteca. Nível 1: 1 livro · Nível 2: 10 livros · Nível 3: 25 livros.',
      category: 'identity',
      rarity: 'common',
      icon: 'auto-stories',
      active: true,
    },
    {
      code: 'collector',
      name: 'Colecionador',
      description:
        'Construiu uma biblioteca impressionante. Nível 1: 50 livros · Nível 2: 150 livros · Nível 3: 300 livros.',
      category: 'identity',
      rarity: 'rare',
      icon: 'shelves',
      active: true,
    },
    {
      code: 'book_devourer',
      name: 'Devorador de Livros',
      description:
        'Conclui livros em grande quantidade. Nível 1: 10 concluídos · Nível 2: 30 concluídos · Nível 3: 80 concluídos.',
      category: 'reading',
      rarity: 'epic',
      icon: 'menu-book',
      active: true,
    },
    {
      code: 'marathon_reader',
      name: 'Maratonista',
      description:
        'Acumula muitas páginas lidas. Nível 1: 1.000 páginas · Nível 2: 5.000 páginas · Nível 3: 10.000 páginas.',
      category: 'reading',
      rarity: 'rare',
      icon: 'timer',
      active: true,
    },
    {
      code: 'page_climber',
      name: 'Escalador de Páginas',
      description:
        'Avança de forma sólida nas leituras. Nível 1: 500 páginas · Nível 2: 2.500 páginas · Nível 3: 7.500 páginas.',
      category: 'reading',
      rarity: 'common',
      icon: 'trending-up',
      active: true,
    },
    {
      code: 'consistent_reader',
      name: 'Leitor Consistente',
      description:
        'Mantém rotina de leitura. Nível 1: streak de 7 dias · Nível 2: 30 dias · Nível 3: 100 dias.',
      category: 'reading',
      rarity: 'epic',
      icon: 'local-fire-department',
      active: true,
    },
    {
      code: 'week_warrior',
      name: 'Guerreiro da Semana',
      description:
        'Manteve constância por vários dias. Nível 1: streak de 3 dias · Nível 2: 7 dias · Nível 3: 14 dias.',
      category: 'reading',
      rarity: 'common',
      icon: 'calendar-month',
      active: true,
    },
    {
      code: 'genre_explorer',
      name: 'Explorador de Gêneros',
      description:
        'Lê livros de vários gêneros. Nível 1: 5 gêneros · Nível 2: 10 gêneros · Nível 3: 15 gêneros.',
      category: 'identity',
      rarity: 'rare',
      icon: 'explore',
      active: true,
    },
    {
      code: 'critic',
      name: 'Crítico Literário',
      description:
        'Escreve resenhas e opiniões. Nível 1: 3 resenhas · Nível 2: 10 resenhas · Nível 3: 25 resenhas.',
      category: 'achievement',
      rarity: 'rare',
      icon: 'rate-review',
      active: true,
    },
    {
      code: 'shelf_curator',
      name: 'Curador da Estante',
      description:
        'Mantém a biblioteca organizada. Nível 1: 5 prateleiras · Nível 2: 10 prateleiras · Nível 3: 20 prateleiras.',
      category: 'identity',
      rarity: 'common',
      icon: 'inventory-2',
      active: true,
    },
    {
      code: 'pdf_master',
      name: 'Mestre dos PDFs',
      description:
        'Tem forte uso de livros digitais. Nível 1: 10 PDFs · Nível 2: 30 PDFs · Nível 3: 60 PDFs.',
      category: 'identity',
      rarity: 'common',
      icon: 'picture-as-pdf',
      active: true,
    },
    {
      code: 'digital_reader',
      name: 'Leitor Digital',
      description:
        'Construiu uma boa coleção digital. Nível 1: 5 PDFs · Nível 2: 15 PDFs · Nível 3: 40 PDFs.',
      category: 'identity',
      rarity: 'common',
      icon: 'tablet-mac',
      active: true,
    },
    {
      code: 'social_reader',
      name: 'Leitor Social',
      description:
        'Interage com outros leitores. Nível 1: 10 conexões · Nível 2: 30 conexões · Nível 3: 60 conexões.',
      category: 'social',
      rarity: 'rare',
      icon: 'groups',
      active: true,
    },
    {
      code: 'community_magnet',
      name: 'Ímã da Comunidade',
      description:
        'Atrai e mantém forte rede social no app. Nível 1: 20 conexões · Nível 2: 50 conexões · Nível 3: 100 conexões.',
      category: 'social',
      rarity: 'epic',
      icon: 'hub',
      active: true,
    },
    {
      code: 'book_mentor',
      name: 'Mentor Literário',
      description:
        'Compartilha livros com outras pessoas. Nível 1: 5 empréstimos concluídos · Nível 2: 20 · Nível 3: 50.',
      category: 'social',
      rarity: 'rare',
      icon: 'volunteer-activism',
      active: true,
    },
    {
      code: 'trusted_lender',
      name: 'Guardião dos Empréstimos',
      description:
        'Gerencia empréstimos com frequência. Nível 1: 3 devolvidos · Nível 2: 10 devolvidos · Nível 3: 25 devolvidos.',
      category: 'social',
      rarity: 'common',
      icon: 'swap-horiz',
      active: true,
    },
    {
      code: 'challenge_master',
      name: 'Campeão dos Desafios',
      description:
        'Conclui desafios com frequência. Nível 1: 3 desafios · Nível 2: 10 desafios · Nível 3: 20 desafios.',
      category: 'achievement',
      rarity: 'epic',
      icon: 'emoji-events',
      active: true,
    },
    {
      code: 'challenger',
      name: 'Desafiante',
      description:
        'Participa e vence metas do app. Nível 1: 1 desafio concluído · Nível 2: 5 · Nível 3: 12.',
      category: 'achievement',
      rarity: 'rare',
      icon: 'military-tech',
      active: true,
    },
    {
      code: 'review_master',
      name: 'Voz da Estante',
      description:
        'Compartilha bastante opinião com a comunidade. Nível 1: 5 resenhas · Nível 2: 15 · Nível 3: 30.',
      category: 'achievement',
      rarity: 'epic',
      icon: 'campaign',
      active: true,
    },
    {
      code: 'literary_legend',
      name: 'Lenda Literária',
      description:
        'Alcançou uma marca impressionante de leitura. Requisito: 100 livros concluídos ou 20.000 páginas lidas.',
      category: 'achievement',
      rarity: 'legendary',
      icon: 'workspace-premium',
      active: true,
    },
  ];

  constructor(
    @InjectModel(Badge.name)
    private readonly badgeModel: Model<BadgeDocument>,

    @InjectModel(UserBadge.name)
    private readonly userBadgeModel: Model<UserBadgeDocument>,

    @InjectModel(Book.name)
    private readonly bookModel: Model<BookDocument>,

    @InjectModel(Connections.name)
    private readonly connectionsModel: Model<ConnectionDocument>,

    @InjectModel(Loan.name)
    private readonly loanModel: Model<LoanDocument>,

    @InjectModel(UserStats.name)
    private readonly userStatsModel: Model<UserStatsDocument>,

    @InjectModel(UserChallenge.name)
    private readonly userChallengeModel: Model<UserChallengeDocument>,

    @Inject(forwardRef(() => GamificationService))
    private readonly gamificationService: GamificationService,
  ) {}

  async create(createBadgeDto: CreateBadgeDto) {
    return this.badgeModel.create(createBadgeDto);
  }

  async findAll() {
    return this.badgeModel.find().sort({ name: 1 }).exec();
  }

  async findCatalog() {
    return this.badgeModel.find({ active: true }).sort({ rarity: 1, name: 1 }).exec();
  }

  async update(code: string, updateBadgeDto: UpdateBadgeDto) {
    return this.badgeModel.findOneAndUpdate(
      { code },
      { $set: updateBadgeDto },
      { new: true },
    );
  }

  async remove(code: string) {
    return this.badgeModel.findOneAndDelete({ code });
  }

  async ensureSeed() {
    for (const badge of this.BADGE_RULES) {
      await this.badgeModel.updateOne(
        { code: badge.code },
        { $set: badge },
        { upsert: true },
      );
    }
  }

  private getLevelByThresholds(value: number, thresholds: number[]) {
    if (value >= thresholds[2]) return 3;
    if (value >= thresholds[1]) return 2;
    if (value >= thresholds[0]) return 1;
    return 0;
  }

  private getFeaturedScore(level: number, base: number) {
    if (level === 3) return base + 20;
    if (level === 2) return base + 10;
    if (level === 1) return base;
    return 0;
  }

  private pushEarnedBadge(
    earned: Array<{
      badgeCode: string;
      level: number;
      featuredScore: number;
    }>,
    badgeCode: string,
    level: number,
    baseScore: number,
  ) {
    if (level <= 0) return;

    earned.push({
      badgeCode,
      level,
      featuredScore: this.getFeaturedScore(level, baseScore),
    });
  }

  private getProgressPercent(currentValue: number, nextTarget: number) {
    if (!nextTarget || nextTarget <= 0) return 100;
    const percent = Math.round((currentValue / nextTarget) * 100);
    if (percent < 0) return 0;
    if (percent > 100) return 100;
    return percent;
  }

  private getProgressPercentForNextLevel(
    currentValue: number,
    currentLevel: number,
    thresholds: number[],
  ) {
    if (!thresholds || thresholds.length === 0) return 0;
    if (currentLevel >= thresholds.length) return 100;

    const nextTarget = thresholds[currentLevel];
    if (!nextTarget || nextTarget <= 0) return 100;

    const percent = Math.round((currentValue / nextTarget) * 100);

    if (percent < 0) return 0;
    if (percent > 100) return 100;

    return percent;
  }

  private getCurrentValueByBadgeCode(params: {
    badgeCode: string;
    booksAdded: number;
    booksCompleted: number;
    pagesRead: number;
    streak: number;
    genresCount: number;
    reviewCount: number;
    shelvesCount: number;
    pdfCount: number;
    connectionsCount: number;
    completedLoansCount: number;
    completedChallengesCount: number;
  }) {
    const {
      badgeCode,
      booksAdded,
      booksCompleted,
      pagesRead,
      streak,
      genresCount,
      reviewCount,
      shelvesCount,
      pdfCount,
      connectionsCount,
      completedLoansCount,
      completedChallengesCount,
    } = params;

    switch (badgeCode) {
      case 'first_book':
      case 'collector':
        return booksAdded;

      case 'book_devourer':
        return booksCompleted;

      case 'literary_legend':
        return Math.max(booksCompleted, pagesRead);

      case 'marathon_reader':
      case 'page_climber':
        return pagesRead;

      case 'consistent_reader':
      case 'week_warrior':
        return streak;

      case 'genre_explorer':
        return genresCount;

      case 'critic':
      case 'review_master':
        return reviewCount;

      case 'shelf_curator':
        return shelvesCount;

      case 'pdf_master':
      case 'digital_reader':
        return pdfCount;

      case 'social_reader':
      case 'community_magnet':
        return connectionsCount;

      case 'book_mentor':
      case 'trusted_lender':
        return completedLoansCount;

      case 'challenge_master':
      case 'challenger':
        return completedChallengesCount;

      default:
        return 0;
    }
  }

  private getThresholdsByBadgeCode(badgeCode: string): number[] | null {
    switch (badgeCode) {
      case 'first_book':
        return [1, 10, 25];
      case 'collector':
        return [50, 150, 300];
      case 'book_devourer':
        return [10, 30, 80];
      case 'marathon_reader':
        return [1000, 5000, 10000];
      case 'page_climber':
        return [500, 2500, 7500];
      case 'consistent_reader':
        return [7, 30, 100];
      case 'week_warrior':
        return [3, 7, 14];
      case 'genre_explorer':
        return [5, 10, 15];
      case 'critic':
        return [3, 10, 25];
      case 'review_master':
        return [5, 15, 30];
      case 'shelf_curator':
        return [5, 10, 20];
      case 'pdf_master':
        return [10, 30, 60];
      case 'digital_reader':
        return [5, 15, 40];
      case 'social_reader':
        return [10, 30, 60];
      case 'community_magnet':
        return [20, 50, 100];
      case 'book_mentor':
        return [5, 20, 50];
      case 'trusted_lender':
        return [3, 10, 25];
      case 'challenge_master':
        return [3, 10, 20];
      case 'challenger':
        return [1, 5, 12];
      default:
        return null;
    }
  }

  private async collectUserBadgeMetrics(userId: string) {
    const stats = await this.userStatsModel.findOne({ userId }).lean();
    const ownedBooks = await this.bookModel.find({ owner_id: userId }).lean();

    const connectionsCount = await this.connectionsModel.countDocuments({
      $or: [{ follower: userId }, { following: userId }],
    });

    const completedChallengesCount = await this.userChallengeModel.countDocuments({
      userId,
      completed: true,
    });

    const genres = new Set(
      ownedBooks.map((b: any) => String(b.genre || '').trim()).filter(Boolean),
    );

    const shelves = new Set(
      ownedBooks.map((b: any) => String(b.prateleira || '').trim()).filter(Boolean),
    );

    const pdfCount = ownedBooks.filter((b: any) => b.book_format === 'pdf').length;
    const reviewCount = ownedBooks.filter((b: any) => String(b.review || '').trim()).length;

    const booksAdded = Number(stats?.booksAdded || 0);
    const booksCompleted = Number(stats?.booksCompleted || 0);
    const pagesRead = Number(stats?.pagesRead || 0);
    const streak = Number(stats?.currentStreak || 0);

    const completedLoansCount = await this.loanModel.countDocuments({
      status: 'Devolvido',
      $or: [{ owner_id: userId }, { ownerId: userId }, { lenderId: userId }, { userId }],
    });

    return {
      stats,
      booksAdded,
      booksCompleted,
      pagesRead,
      streak,
      connectionsCount,
      completedLoansCount,
      completedChallengesCount,
      genresCount: genres.size,
      shelvesCount: shelves.size,
      pdfCount,
      reviewCount,
    };
  }

  private buildBadgeProgressItem(params: {
    badge: any;
    currentValue: number;
    earnedRow?: any;
  }): BadgeProgressItem {
    const { badge, currentValue, earnedRow } = params;

    if (badge.code === 'literary_legend') {
      const booksTarget = 100;
      const pagesTarget = 20000;

      const completed =
        currentValue >= booksTarget || currentValue >= pagesTarget;

      const progressPercent = Math.max(
        0,
        Math.min(
          100,
          Math.max(
            Math.round((currentValue / booksTarget) * 100),
            Math.round((currentValue / pagesTarget) * 100),
          ),
        ),
      );

      return {
        badgeCode: badge.code,
        badge: {
          code: badge.code,
          name: badge.name,
          description: badge.description,
          category: badge.category,
          rarity: badge.rarity as BadgeRarity,
          icon: badge.icon,
          active: badge.active,
        },
        currentValue,
        currentLevel: completed ? 1 : 0,
        nextLevel: completed ? 0 : 1,
        nextTarget: completed ? booksTarget : booksTarget,
        maxTarget: booksTarget,
        progressPercent: completed ? 100 : progressPercent,
        status: completed ? 'completed' : currentValue > 0 ? 'in_progress' : 'locked',
        earned: !!earnedRow,
        earnedAt: earnedRow?.earnedAt ?? null,
        isPrimary: !!earnedRow?.isPrimary,
      };
    }

    const thresholds = this.getThresholdsByBadgeCode(badge.code);

    if (!thresholds) {
      return {
        badgeCode: badge.code,
        badge: {
          code: badge.code,
          name: badge.name,
          description: badge.description,
          category: badge.category,
          rarity: badge.rarity as BadgeRarity,
          icon: badge.icon,
          active: badge.active,
        },
        currentValue,
        currentLevel: 0,
        nextLevel: 0,
        nextTarget: 0,
        maxTarget: 0,
        progressPercent: 0,
        status: 'locked',
        earned: !!earnedRow,
        earnedAt: earnedRow?.earnedAt ?? null,
        isPrimary: !!earnedRow?.isPrimary,
      };
    }

    const currentLevel = this.getLevelByThresholds(currentValue, thresholds);
    const maxTarget = thresholds[2];

    let nextLevel = 0;
    let nextTarget = maxTarget;
    let status: BadgeProgressStatus = 'locked';

    if (currentLevel >= 3) {
      status = 'completed';
      nextLevel = 0;
      nextTarget = maxTarget;
    } else if (currentValue > 0) {
      status = 'in_progress';
      nextLevel = currentLevel + 1;
      nextTarget = thresholds[currentLevel];
    } else {
      status = 'locked';
      nextLevel = 1;
      nextTarget = thresholds[0];
    }

    return {
      badgeCode: badge.code,
      badge: {
        code: badge.code,
        name: badge.name,
        description: badge.description,
        category: badge.category,
        rarity: badge.rarity as BadgeRarity,
        icon: badge.icon,
        active: badge.active,
      },
      currentValue,
      currentLevel,
      nextLevel,
      nextTarget,
      maxTarget,
      progressPercent:
        status === 'completed'
          ? 100
          : this.getProgressPercentForNextLevel(currentValue, currentLevel, thresholds),
      status,
      earned: !!earnedRow,
      earnedAt: earnedRow?.earnedAt ?? null,
      isPrimary: !!earnedRow?.isPrimary,
    };
  }

  private sortAndSummarizeProgress(
    badges: BadgeProgressItem[],
    sortBy: 'closest' | 'rarity' | 'category' = 'closest',
  ) {
    const statusOrder: Record<BadgeProgressStatus, number> = {
      in_progress: 0,
      locked: 1,
      completed: 2,
    };

    const rarityOrder: Record<BadgeRarity, number> = {
      legendary: 0,
      epic: 1,
      rare: 2,
      common: 3,
    };

    const sorted = [...badges].sort((a: BadgeProgressItem, b: BadgeProgressItem) => {
      if (sortBy === 'closest') {
        const aStatus: BadgeProgressStatus = a.status;
        const bStatus: BadgeProgressStatus = b.status;

        const byStatus = statusOrder[aStatus] - statusOrder[bStatus];
        if (byStatus !== 0) return byStatus;

        if (aStatus === 'in_progress' && bStatus === 'in_progress') {
          return b.progressPercent - a.progressPercent;
        }

        return a.nextTarget - b.nextTarget;
      }

      if (sortBy === 'rarity') {
        const aRarity: BadgeRarity = a.badge.rarity;
        const bRarity: BadgeRarity = b.badge.rarity;

        const byRarity = rarityOrder[aRarity] - rarityOrder[bRarity];
        if (byRarity !== 0) return byRarity;

        return a.badge.name.localeCompare(b.badge.name);
      }

      if (sortBy === 'category') {
        const byCategory = a.badge.category.localeCompare(b.badge.category);
        if (byCategory !== 0) return byCategory;

        return a.badge.name.localeCompare(b.badge.name);
      }

      return 0;
    });

    return {
      summary: {
        total: sorted.length,
        completed: sorted.filter((item) => item.status === 'completed').length,
        inProgress: sorted.filter((item) => item.status === 'in_progress').length,
        locked: sorted.filter((item) => item.status === 'locked').length,
      },
      badges: sorted,
    };
  }

  async createUserBadge(createUserBadgeDto: CreateUserBadgeDto) {
    return this.userBadgeModel.findOneAndUpdate(
      {
        userId: createUserBadgeDto.userId,
        badgeCode: createUserBadgeDto.badgeCode,
      },
      {
        $set: {
          level: createUserBadgeDto.level ?? 1,
          featuredScore: createUserBadgeDto.featuredScore ?? 0,
          isPrimary: createUserBadgeDto.isPrimary ?? false,
          earnedAt: createUserBadgeDto.earnedAt ?? new Date(),
        },
      },
      { upsert: true, new: true },
    );
  }

  async rebuildUserBadges(userId: string) {
    await this.ensureSeed();

    const metrics = await this.collectUserBadgeMetrics(userId);

    if (!metrics.stats) {
      await this.userBadgeModel.deleteMany({ userId });
      return this.getFeaturedBadges(userId);
    }

    const {
      booksAdded,
      booksCompleted,
      pagesRead,
      streak,
      connectionsCount,
      completedLoansCount,
      completedChallengesCount,
      genresCount,
      shelvesCount,
      pdfCount,
      reviewCount,
    } = metrics;

    const earned: Array<{
      badgeCode: string;
      level: number;
      featuredScore: number;
    }> = [];

    this.pushEarnedBadge(earned, 'first_book', this.getLevelByThresholds(booksAdded, [1, 10, 25]), 48);
    this.pushEarnedBadge(earned, 'collector', this.getLevelByThresholds(booksAdded, [50, 150, 300]), 72);
    this.pushEarnedBadge(earned, 'book_devourer', this.getLevelByThresholds(booksCompleted, [10, 30, 80]), 76);
    this.pushEarnedBadge(earned, 'marathon_reader', this.getLevelByThresholds(pagesRead, [1000, 5000, 10000]), 70);
    this.pushEarnedBadge(earned, 'page_climber', this.getLevelByThresholds(pagesRead, [500, 2500, 7500]), 52);
    this.pushEarnedBadge(earned, 'consistent_reader', this.getLevelByThresholds(streak, [7, 30, 100]), 78);
    this.pushEarnedBadge(earned, 'week_warrior', this.getLevelByThresholds(streak, [3, 7, 14]), 46);
    this.pushEarnedBadge(earned, 'genre_explorer', this.getLevelByThresholds(genresCount, [5, 10, 15]), 68);
    this.pushEarnedBadge(earned, 'critic', this.getLevelByThresholds(reviewCount, [3, 10, 25]), 69);
    this.pushEarnedBadge(earned, 'review_master', this.getLevelByThresholds(reviewCount, [5, 15, 30]), 74);
    this.pushEarnedBadge(earned, 'shelf_curator', this.getLevelByThresholds(shelvesCount, [5, 10, 20]), 56);
    this.pushEarnedBadge(earned, 'pdf_master', this.getLevelByThresholds(pdfCount, [10, 30, 60]), 57);
    this.pushEarnedBadge(earned, 'digital_reader', this.getLevelByThresholds(pdfCount, [5, 15, 40]), 50);
    this.pushEarnedBadge(earned, 'social_reader', this.getLevelByThresholds(connectionsCount, [10, 30, 60]), 62);
    this.pushEarnedBadge(earned, 'community_magnet', this.getLevelByThresholds(connectionsCount, [20, 50, 100]), 79);
    this.pushEarnedBadge(earned, 'book_mentor', this.getLevelByThresholds(completedLoansCount, [5, 20, 50]), 61);
    this.pushEarnedBadge(earned, 'trusted_lender', this.getLevelByThresholds(completedLoansCount, [3, 10, 25]), 53);
    this.pushEarnedBadge(earned, 'challenge_master', this.getLevelByThresholds(completedChallengesCount, [3, 10, 20]), 71);
    this.pushEarnedBadge(earned, 'challenger', this.getLevelByThresholds(completedChallengesCount, [1, 5, 12]), 60);

    if (booksCompleted >= 100 || pagesRead >= 20000) {
      earned.push({
        badgeCode: 'literary_legend',
        level: 1,
        featuredScore: 100,
      });
    }

    await this.userBadgeModel.deleteMany({ userId });

    if (earned.length > 0) {
      const ordered = earned.sort((a, b) => b.featuredScore - a.featuredScore);

      await this.userBadgeModel.insertMany(
        ordered.map((item, index) => ({
          userId,
          badgeCode: item.badgeCode,
          level: item.level,
          featuredScore: item.featuredScore,
          isPrimary: index === 0,
          earnedAt: new Date(),
        })),
      );
    }

    return this.getFeaturedBadges(userId);
  }

  async getFeaturedBadges(userId: string) {
    const rows = await this.userBadgeModel
      .find({ userId })
      .sort({ isPrimary: -1, featuredScore: -1, earnedAt: -1 })
      .limit(4)
      .lean();

    const badges = await this.badgeModel.find({
      code: { $in: rows.map((r: any) => r.badgeCode) },
    }).lean();

    const merged = rows.map((row: any) => {
      const badge = badges.find((b: any) => b.code === row.badgeCode);
      return {
        badgeCode: row.badgeCode,
        level: row.level,
        featuredScore: row.featuredScore,
        isPrimary: row.isPrimary,
        earnedAt: row.earnedAt,
        badge,
      };
    });

    const primary = merged.find((x) => x.isPrimary) || null;
    const featured = merged.slice(0, 4);

    return {
      primary,
      featured,
      total: await this.userBadgeModel.countDocuments({ userId }),
    };
  }

  async getAllUserBadges(userId: string) {
    const rows = await this.userBadgeModel
      .find({ userId })
      .sort({ isPrimary: -1, featuredScore: -1, earnedAt: -1 })
      .lean();

    const badges = await this.badgeModel.find({
      code: { $in: rows.map((r: any) => r.badgeCode) },
    }).lean();

    return rows.map((row: any) => {
      const badge = badges.find((b: any) => b.code === row.badgeCode);
      return {
        badgeCode: row.badgeCode,
        level: row.level,
        featuredScore: row.featuredScore,
        isPrimary: row.isPrimary,
        earnedAt: row.earnedAt,
        badge,
      };
    });
  }

  async getUserBadgesProgress(
    userId: string,
    sortBy: 'closest' | 'rarity' | 'category' = 'closest',
  ) {
    await this.ensureSeed();

    const metrics = await this.collectUserBadgeMetrics(userId);

    const allBadges = await this.badgeModel
      .find({ active: true })
      .sort({ name: 1 })
      .lean();

    const earnedRows = await this.userBadgeModel.find({ userId }).lean();
    const earnedMap = new Map(earnedRows.map((row: any) => [row.badgeCode, row]));

    const badges: BadgeProgressItem[] = allBadges.map((badge: any) => {
      const currentValue = this.getCurrentValueByBadgeCode({
        badgeCode: badge.code,
        booksAdded: metrics.booksAdded,
        booksCompleted: metrics.booksCompleted,
        pagesRead: metrics.pagesRead,
        streak: metrics.streak,
        genresCount: metrics.genresCount,
        reviewCount: metrics.reviewCount,
        shelvesCount: metrics.shelvesCount,
        pdfCount: metrics.pdfCount,
        connectionsCount: metrics.connectionsCount,
        completedLoansCount: metrics.completedLoansCount,
        completedChallengesCount: metrics.completedChallengesCount,
      });

      return this.buildBadgeProgressItem({
        badge,
        currentValue,
        earnedRow: earnedMap.get(badge.code),
      });
    });

    return this.sortAndSummarizeProgress(badges, sortBy);
  }
}