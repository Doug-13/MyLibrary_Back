import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReadingProgressController } from './reading-progress.controller';
import { ReadingProgressService } from './reading-progress.service';
import {
  ReadingProgress,
  ReadingProgressSchema,
} from './schemas/reading-progress.schema';
import { Book, BookSchema } from '../books/schema/books.schema';
import { GamificationModule } from '../gamification/gamification.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ReadingProgress.name, schema: ReadingProgressSchema },
      { name: Book.name, schema: BookSchema },
    ]),
    forwardRef(() => GamificationModule),
  ],
  controllers: [ReadingProgressController],
  providers: [ReadingProgressService],
  exports: [ReadingProgressService],
})
export class ReadingProgressModule {}