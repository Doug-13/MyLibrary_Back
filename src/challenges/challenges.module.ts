import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ChallengesController } from './challenges.controller';
import { ChallengesService } from './challenges.service';
import {
  ReadingChallenge,
  ReadingChallengeSchema,
} from './schemas/challenge.schema';
import {
  ChallengeParticipant,
  ChallengeParticipantSchema,
} from './schemas/challenge-participant.schema';
import {
  ChallengePost,
  ChallengePostSchema,
} from './schemas/challenge-post.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { Users, UserSchema } from '../user/schema/users.schema';
import { BookSchema, Book } from 'src/books/schema/books.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ReadingChallenge.name, schema: ReadingChallengeSchema },
      { name: ChallengeParticipant.name, schema: ChallengeParticipantSchema },
      { name: ChallengePost.name, schema: ChallengePostSchema },
      { name: Users.name, schema: UserSchema },
      { name: Book.name, schema: BookSchema },
    ]),
    forwardRef(() => NotificationsModule),
  ],
  controllers: [ChallengesController],
  providers: [ChallengesService],
  exports: [ChallengesService],
})
export class ChallengesModule {}