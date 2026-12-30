import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { StorageService } from '../storage/storage.service';

/**
 * Exclui a conta e os dados pessoais dela.
 * O usuário sai por último: se algo falhar no meio, basta pedir a exclusão de novo.
 * Publicações em comunidades e desafios ficam, sem o nome da pessoa.
 */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    @InjectConnection() private readonly db: Connection,
    private readonly storage: StorageService,
  ) {}

  async deleteAccount(userId: string) {
    const users = this.db.model('Users');
    const user: any = await users.findById(userId).lean();
    if (!user) throw new NotFoundException('Conta não encontrada');

    await this.leaveLibraries(userId);
    await this.leaveCommunities(userId);

    // Há campos de id gravados como texto e outros como ObjectId; procuramos os dois.
    const me = { $in: [userId, new Types.ObjectId(userId)] };
    const books = await this.db.model('Book').find({ owner_id: userId }).select('_id').lean();
    const bookIds = books.map((b: any) => String(b._id));
    await Promise.all([
      this.db.model('Loan').deleteMany({ idBook: { $in: bookIds } }),
      this.db.model('ReadingJournal').deleteMany({ userId }),
      this.db.model('ReadingProgress').deleteMany({ userId }),
      this.db.model('Connections').deleteMany({ $or: [{ follower: me }, { following: me }] }),
      this.db.model('Notification').deleteMany({ $or: [{ recipient_id: userId }, { user_id: userId }] }),
      this.db.model('DeviceToken').deleteMany({ user_id: userId }),
      this.db.model('UserBadge').deleteMany({ userId }),
      this.db.model('UserStats').deleteMany({ userId }),
      this.db.model('UserChallenge').deleteMany({ userId }),
      this.db.model('ChallengeParticipant').deleteMany({ userId: me }),
    ]);
    await this.db.model('Book').deleteMany({ owner_id: userId });
    await this.storage.deleteAllForUser(user.idFirebase).catch((e) => this.logger.error(`Arquivos de ${userId} não apagados: ${e?.message}`));
    await users.deleteOne({ _id: userId });
    return { ok: true };
  }

  /** Biblioteca com mais gente na equipe passa para outra pessoa; sem ninguém, é excluída. */
  private async leaveLibraries(userId: string) {
    const members = this.db.model('LibraryMember');
    const libraries = this.db.model('Library');
    for (const mine of await members.find({ userId }).lean<any[]>()) {
      const libraryId = mine.libraryId;
      const others = await members.find({ libraryId, userId: { $ne: userId } }).sort({ _id: 1 }).lean<any[]>();
      if (others.length === 0) {
        for (const name of ['LibraryLoan', 'LibraryCopy', 'LibraryTitle', 'LibraryReader']) await this.db.model(name).deleteMany({ libraryId });
        await libraries.deleteOne({ _id: libraryId });
      } else {
        const heir = others.find((m) => m.role === 'admin') ?? others[0];
        await members.updateOne({ _id: heir._id }, { role: 'admin' });
        await libraries.updateOne({ _id: libraryId, createdBy: userId }, { createdBy: heir.userId });
      }
      await members.deleteOne({ _id: mine._id });
    }
  }

  /** Mesma regra para comunidades. */
  private async leaveCommunities(userId: string) {
    const me = { $in: [userId, new Types.ObjectId(userId)] };
    const members = this.db.model('CommunityMember');
    const communities = this.db.model('Community');
    for (const mine of await members.find({ userId: me }).lean<any[]>()) {
      if (mine.status === 'active') {
        const change: any = { $inc: { memberCount: -1 } };
        if (mine.role === 'owner') {
          const others = await members.find({ communityId: mine.communityId, status: 'active', _id: { $ne: mine._id } }).sort({ joinedAt: 1 }).lean<any[]>();
          const heir = others.find((m) => m.role === 'moderator') ?? others[0];
          if (heir) {
            await members.updateOne({ _id: heir._id }, { role: 'owner' });
            change.$set = { ownerId: heir.userId };
          } else change.$set = { isActive: false };
        }
        await communities.updateOne({ _id: mine.communityId }, change);
      }
      await members.deleteOne({ _id: mine._id });
    }
    await this.db.model('CommunityJoinRequest').deleteMany({ userId: me });
  }
}
