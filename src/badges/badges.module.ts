import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { BadgesController } from './badges.controller';
import { BadgesService } from './badges.service';

import { Badge, BadgeSchema } from './schemas/badge.schema';
import { UserBadge, UserBadgeSchema } from './schemas/user-badge.schema';

import { Book, BookSchema } from '../books/schema/books.schema';
import { Connections, ConnectionsSchema } from '../connections/schema/connections.schema';
import { Loan, LoanSchema } from '../loans/schemas/loan.schema/loan.schema';
import { UserStats, UserStatsSchema } from '../gamification/schemas/user-stats.schema';
import { UserChallenge, UserChallengeSchema } from '../gamification/schemas/user-challenge.schema';

import { GamificationModule } from '../gamification/gamification.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Badge.name, schema: BadgeSchema },
      { name: UserBadge.name, schema: UserBadgeSchema },
      { name: Book.name, schema: BookSchema },
      { name: Connections.name, schema: ConnectionsSchema },
      { name: Loan.name, schema: LoanSchema },
      { name: UserStats.name, schema: UserStatsSchema },
      { name: UserChallenge.name, schema: UserChallengeSchema },
    ]),
    forwardRef(() => GamificationModule),
  ],
  controllers: [BadgesController],
  providers: [BadgesService],
  exports: [BadgesService], // <- obrigatório
})
export class BadgesModule {}