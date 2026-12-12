import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { GamificationController } from './gamification.controller';
import { GamificationService } from './gamification.service';

import { UserStats, UserStatsSchema } from './schemas/user-stats.schema';
import { Challenge, ChallengeSchema } from './schemas/challenge.schema';
import { UserChallenge, UserChallengeSchema } from './schemas/user-challenge.schema';

import { Users, UserSchema } from '../user/schema/users.schema';
import { Book, BookSchema } from '../books/schema/books.schema';
import { Loan, LoanSchema } from '../loans/schemas/loan.schema/loan.schema';
import { Connections, ConnectionsSchema } from '../connections/schema/connections.schema';

import { BadgesModule } from '../badges/badges.module';
import { ReadingProgress, ReadingProgressSchema } from '../reading-progress/schemas/reading-progress.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: UserStats.name, schema: UserStatsSchema },
      { name: Challenge.name, schema: ChallengeSchema },
      { name: UserChallenge.name, schema: UserChallengeSchema },
      { name: Users.name, schema: UserSchema },
      { name: Book.name, schema: BookSchema },
      { name: Loan.name, schema: LoanSchema },
      { name: Connections.name, schema: ConnectionsSchema },
      { name: ReadingProgress.name, schema: ReadingProgressSchema },
    ]),
    forwardRef(() => BadgesModule), // <- obrigatório
  ],
  controllers: [GamificationController],
  providers: [GamificationService],
  exports: [GamificationService],
})
export class GamificationModule {}