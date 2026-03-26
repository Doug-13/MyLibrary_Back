import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ReadingJournalController } from './readingjournal.controller';
import { ReadingJournalService } from './readingjournal.service';
import {
  ReadingJournal,
  ReadingJournalSchema,
} from './schema/reading-journal.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ReadingJournal.name, schema: ReadingJournalSchema },
    ]),
  ],
  controllers: [ReadingJournalController],
  providers: [ReadingJournalService],
  exports: [ReadingJournalService], // exporta para uso em FriendsProfile, etc.
})
export class ReadingJournalModule {}