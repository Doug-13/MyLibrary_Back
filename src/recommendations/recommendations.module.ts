import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Book, BookSchema } from '../books/schema/books.schema';
import { CommunityPopularService } from './community-popular.service';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsFacadeService } from './recommendations.facade.service';
import { RecommendationsService } from './recommendations.service';
import { GoogleBooksService } from './google-books.service';
import { OpenLibraryService } from './openlibrary.service';

import { BooksModule } from '../books/books.module';
import { UsersModule } from '../user/users.module';

@Module({
  imports: [
    UsersModule,
    BooksModule,
    MongooseModule.forFeature([{ name: Book.name, schema: BookSchema }]),
  ],
  controllers: [RecommendationsController],
  providers: [
    RecommendationsService,
    RecommendationsFacadeService,
    GoogleBooksService,
    OpenLibraryService, // ✅
    CommunityPopularService,
  ],
  exports: [RecommendationsService, RecommendationsFacadeService, GoogleBooksService],
})
export class RecommendationsModule {}