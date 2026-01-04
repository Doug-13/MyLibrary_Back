// src/recommendations/recommendations.facade.service.ts
import { Injectable } from '@nestjs/common';
import { RecommendationsService } from './recommendations.service';
import { UserService } from '../user/users.service';
import { BooksService } from '../books/books.service';

@Injectable()
export class RecommendationsFacadeService {
  constructor(
    private readonly usersService: UserService,
    private readonly booksService: BooksService,
    private readonly recoService: RecommendationsService,
  ) {}

  async getRecommendationsForUser(userId: string, limit = 30) {
    const user = await this.usersService.findByIdOrThrow(userId);

    // ✅ troque para o método real do seu BooksService
    const ownedBooks = await this.booksService.getBooksByUserId(userId);

    const { profile, items, cachedAt } = await this.recoService.fromOwnedBooks(
      user,
      ownedBooks,
      { limit },
    );

    // ✅ seu app espera "recommendations"
    return { profile, recommendations: items, cachedAt };
  }

  async getMissingForUser(userId: string) {
    const user = await this.usersService.findByIdOrThrow(userId);

    // ✅ troque para o método real do seu BooksService
    const ownedBooks = await this.booksService.getBooksByUserId(userId);

    return await this.recoService.missingFromOwnedBooks(user, ownedBooks);
  }
}
