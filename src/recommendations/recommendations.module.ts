import { Module } from '@nestjs/common';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsFacadeService } from './recommendations.facade.service';
import { RecommendationsService } from './recommendations.service';
import { GoogleBooksService } from './google-books.service';
import { OpenLibraryService } from './openlibrary.service';

import { BooksModule } from '../books/books.module';
import { UsersModule } from '../user/users.module';

@Module({
  imports: [UsersModule, BooksModule],
  controllers: [RecommendationsController],
  providers: [
    RecommendationsService,
    RecommendationsFacadeService,
    GoogleBooksService,
    OpenLibraryService, // ✅
  ],
  exports: [RecommendationsService, RecommendationsFacadeService],
})
export class RecommendationsModule {}