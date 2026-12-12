import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { UserStats } from './schemas/user-stats.schema';
import { Challenge, ChallengeType } from './schemas/challenge.schema';
import { UserChallenge } from './schemas/user-challenge.schema';

import { Users } from '../user/schema/users.schema';
import { Book } from '../books/schema/books.schema';
import { Loan } from '../loans/schemas/loan.schema/loan.schema';
import { Connections } from '../connections/schema/connections.schema';
import { BadgesService } from '../badges/badges.service';
import { ReadingProgress } from '../reading-progress/schemas/reading-progress.schema';
import { computeStreak } from './streak';

// XP por convite: quem convida ganha REFERRAL_XP por amigo que entrou;
// quem foi convidado ganha REFERRED_XP uma vez.
export const REFERRAL_XP = 50;
export const REFERRED_XP = 25;

type RankingPeriod = 'weekly' | 'monthly' | 'all';

type ChallengeItem = {
  id: any;
  title: string;
  description: string;
  progress: number;
  goal: number;
  completed: boolean;
  rewardXp: number;
};

type ChallengesResponse = {
  daily: ChallengeItem[];
  weekly: ChallengeItem[];
  monthly: ChallengeItem[];
};

@Injectable()
export class GamificationService {
  constructor(
    @InjectModel(UserStats.name)
    private readonly userStatsModel: Model<UserStats>,

    @InjectModel(Challenge.name)
    private readonly challengeModel: Model<Challenge>,

    @InjectModel(UserChallenge.name)
    private readonly userChallengeModel: Model<UserChallenge>,

    @InjectModel(Users.name)
    private readonly userModel: Model<Users>,

    @InjectModel(Book.name)
    private readonly bookModel: Model<Book>,

    @InjectModel(Loan.name)
    private readonly loanModel: Model<Loan>,

    @InjectModel(Connections.name)
    private readonly connectionModel: Model<Connections>,

    @Inject(forwardRef(() => BadgesService))
    private readonly badgesService: BadgesService,

    @InjectModel(ReadingProgress.name)
    private readonly readingProgressModel: Model<ReadingProgress>,
  ) {}

  /** Sequência de leitura a partir dos registros de páginas (últimos 400 dias). */
  async getStreak(userId: string) {
    const since = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000);
    const rows = await this.readingProgressModel
      .find({ userId: String(userId), readAt: { $gte: since }, pagesRead: { $gt: 0 } })
      .select({ readAt: 1 })
      .lean();
    return computeStreak(rows.map((r: any) => r.readAt));
  }

  async rebuildUserStats(userId: string) {
    const books = await this.bookModel.find({ owner_id: userId }).lean();

    const followingCount = await this.connectionModel.countDocuments({
      follower: userId,
    });

    const bookMongoIds = books.map((b: any) => String(b._id));

    const loans = await this.loanModel
      .find({
        idBook: { $in: bookMongoIds },
      })
      .lean();

    const completedChallenges = await this.userChallengeModel.countDocuments({
      userId,
      completed: true,
    });

    const booksAdded = books.length;
    const booksCompleted = books.filter((b: any) => b.status === 'lido').length;
    const pagesRead = books.reduce(
      (sum: number, b: any) => sum + (Number(b.currentPage) || 0),
      0,
    );

    const activeLoansCount = loans.filter(
      (l: any) => l.status !== 'Devolvido',
    ).length;

    const completedLoansCount = loans.filter(
      (l: any) => l.status === 'Devolvido',
    ).length;

    const friendsCount = followingCount;

    const me: any = await this.userModel
      .findById(userId)
      .select({ referral_count: 1, referred_by: 1 })
      .lean()
      .catch(() => null);
    const referralCount = Number(me?.referral_count || 0);
    const wasReferred = !!me?.referred_by;

    // ✅ antes o streak nunca era calculado (ficava sempre 0 e os selos de
    // constância nunca liberavam)
    const streak = await this.getStreak(userId);

    const totalPoints =
      booksAdded * 5 +
      booksCompleted * 30 +
      Math.floor(pagesRead / 10) +
      completedLoansCount * 15 +
      friendsCount * 5 +
      completedChallenges * 25 +
      referralCount * REFERRAL_XP +
      (wasReferred ? REFERRED_XP : 0);

    const stats = await this.userStatsModel.findOneAndUpdate(
      { userId },
      {
        userId,
        totalPoints,
        booksAdded,
        booksCompleted,
        pagesRead,
        activeLoansCount,
        completedLoansCount,
        friendsCount,
        challengesCompleted: completedChallenges,
        currentStreak: streak.current,
        longestStreak: streak.longest,
        lastReadingDate: streak.lastReadingDay ? new Date(`${streak.lastReadingDay}T12:00:00Z`) : null,
        updatedAt: new Date(),
      },
      {
        upsert: true,
        new: true,
      },
    );

    await this.badgesService.rebuildUserBadges(userId);

    return stats;
  }

  async getSummary(userId: string) {
    let stats: any = await this.userStatsModel.findOne({ userId }).lean();

    if (!stats) {
      stats = await this.rebuildUserStats(userId);
    }

    const activeChallenges = await this.userChallengeModel.countDocuments({
      userId,
      completed: false,
    });

    const badges = await this.badgesService.getFeaturedBadges(userId);

    return {
      points: stats.totalPoints || 0,
      booksAdded: stats.booksAdded || 0,
      booksCompleted: stats.booksCompleted || 0,
      pagesRead: stats.pagesRead || 0,
      friendsCount: stats.friendsCount || 0,
      currentStreak: stats.currentStreak || 0,
      activeChallenges,
      badges,
    };
  }

  async getRanking(
    userId: string,
    period: RankingPeriod = 'monthly',
    limit?: number,
  ) {
    const safeLimit =
      typeof limit === 'number' && Number.isFinite(limit) && limit > 0
        ? Math.min(limit, 100)
        : undefined;

    const connections = await this.connectionModel
      .find({ follower: userId })
      .select('following')
      .lean();

    const friendIds = connections.map((c: any) => String(c.following));
    const userIds = [...new Set([String(userId), ...friendIds])];

    // Garante stats do usuário logado
    let currentUserStats: any = await this.userStatsModel.findOne({ userId }).lean();
    if (!currentUserStats) {
      currentUserStats = await this.rebuildUserStats(userId);
    }

    // Busca stats já existentes dos amigos + usuário
    const stats = await this.userStatsModel
      .find({ userId: { $in: userIds } })
      .lean();

    const statsUserIds = new Set(stats.map((s: any) => String(s.userId)));

    // Só recalcula quem ainda não tem stats
    const missingUserIds = userIds.filter(id => !statsUserIds.has(String(id)));

    if (missingUserIds.length > 0) {
      await Promise.all(
        missingUserIds.map(id => this.rebuildUserStats(String(id))),
      );
    }

    const finalStats = missingUserIds.length
      ? await this.userStatsModel.find({ userId: { $in: userIds } }).lean()
      : stats;

    const users = await this.userModel
      .find({ _id: { $in: userIds } })
      .select('_id nome_completo foto_perfil username')
      .lean();

    const usersMap = new Map(users.map((u: any) => [String(u._id), u]));

    const fullRanking = finalStats
      .map((s: any) => {
        const user = usersMap.get(String(s.userId));

        return {
          userId: String(s.userId),
          name: user?.nome_completo || 'Usuário',
          username: user?.username || '',
          photo: user?.foto_perfil || null,
          points: s.totalPoints || 0,
          booksCompleted: s.booksCompleted || 0,
          pagesRead: s.pagesRead || 0,
        };
      })
      .sort((a, b) => b.points - a.points)
      .map((item, index) => ({
        position: index + 1,
        ...item,
      }));

    const currentUser =
      fullRanking.find(r => String(r.userId) === String(userId)) || null;

    const limitedRanking = safeLimit
      ? fullRanking.slice(0, safeLimit)
      : fullRanking;

    return {
      period,
      total: fullRanking.length,
      currentUser,
      ranking: limitedRanking,
    };
  }

  async getUserBreakdown(targetUserId: string) {
    let stats: any = await this.userStatsModel.findOne({ userId: targetUserId }).lean();

    if (!stats) {
      stats = await this.rebuildUserStats(targetUserId);
    }

    const user = await this.userModel.findById(targetUserId).lean();
    const badges = await this.badgesService.getFeaturedBadges(targetUserId);

    const booksAddedPoints = (stats.booksAdded || 0) * 5;
    const booksCompletedPoints = (stats.booksCompleted || 0) * 30;
    const pagesReadPoints = Math.floor((stats.pagesRead || 0) / 10);
    const completedLoansPoints = (stats.completedLoansCount || 0) * 15;
    const friendsPoints = (stats.friendsCount || 0) * 5;
    const challengesPoints = (stats.challengesCompleted || 0) * 25;

    return {
      user: {
        id: String(user?._id || targetUserId),
        name: user?.nome_completo || 'Usuário',
        username: user?.username || '',
        photo: user?.foto_perfil || null,
      },
      stats: {
        totalPoints: stats.totalPoints || 0,
        booksAdded: stats.booksAdded || 0,
        booksCompleted: stats.booksCompleted || 0,
        pagesRead: stats.pagesRead || 0,
        activeLoansCount: stats.activeLoansCount || 0,
        completedLoansCount: stats.completedLoansCount || 0,
        friendsCount: stats.friendsCount || 0,
        currentStreak: stats.currentStreak || 0,
        challengesCompleted: stats.challengesCompleted || 0,
      },
      pointsBreakdown: {
        booksAddedPoints,
        booksCompletedPoints,
        pagesReadPoints,
        completedLoansPoints,
        friendsPoints,
        challengesPoints,
      },
      badges,
    };
  }

  async getUserChallenges(userId: string): Promise<ChallengesResponse> {
    let stats: any = await this.userStatsModel.findOne({ userId }).lean();

    if (!stats) {
      stats = await this.rebuildUserStats(userId);
    }

    const now = new Date();

    const challenges = await this.challengeModel
      .find({
        active: true,
        startsAt: { $lte: now },
        endsAt: { $gte: now },
      })
      .lean();

    const result: ChallengesResponse = {
      daily: [],
      weekly: [],
      monthly: [],
    };

    for (const challenge of challenges as any[]) {
      let progress = 0;

      if (challenge.metric === 'pagesRead') progress = stats.pagesRead || 0;
      if (challenge.metric === 'booksCompleted') progress = stats.booksCompleted || 0;
      if (challenge.metric === 'booksAdded') progress = stats.booksAdded || 0;
      if (challenge.metric === 'friendsAdded') progress = stats.friendsCount || 0;
      if (challenge.metric === 'loansCompleted') progress = stats.completedLoansCount || 0;

      const completed = progress >= challenge.goal;
      const type = challenge.type as ChallengeType;

      result[type].push({
        id: challenge._id,
        title: challenge.title,
        description: challenge.description,
        progress,
        goal: challenge.goal,
        completed,
        rewardXp: challenge.rewardXp,
      });
    }

    return result;
  }
}