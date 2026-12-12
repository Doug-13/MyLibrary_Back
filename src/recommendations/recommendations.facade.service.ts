// src/recommendations/recommendations.facade.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { RecommendationsService } from './recommendations.service';
import { CommunityPopularService } from './community-popular.service';
import { UserService } from '../user/users.service';
import { BooksService } from '../books/books.service';

@Injectable()
export class RecommendationsFacadeService {
  private readonly logger = new Logger(RecommendationsFacadeService.name);

  constructor(
    private readonly usersService: UserService,
    private readonly booksService: BooksService,
    private readonly recoService: RecommendationsService,
    private readonly communityPopular: CommunityPopularService,
  ) {}

  async getRecommendationsForUser(userId: string, limit = 30) {
    const user = await this.usersService.findByIdOrThrow(userId);
    const ownedBooks = await this.booksService.getBooksByUserId(userId);
    const favoriteGenres: string[] = Array.isArray((user as any)?.generos_favoritos)
      ? (user as any).generos_favoritos
      : [];

    // Usado pelo app para decidir se pergunta os gêneros favoritos (onboarding).
    const needsGenres = favoriteGenres.length === 0 && (ownedBooks?.length || 0) === 0;

    try {
      const { profile, items, cachedAt } = await this.recoService.fromOwnedBooks(user, ownedBooks, { limit });
      return { profile, recommendations: items, cachedAt, needsGenres };
    } catch (e: any) {
      // ✅ Google Books fora/limitado: em vez de prateleira vazia, mostra os
      // populares da comunidade (não dependem de API externa).
      const fallback = await this.communityPopular.forUser(ownedBooks, favoriteGenres, limit);
      if (fallback.length) {
        this.logger.warn(`reco fallback -> community items=${fallback.length} reason=${e?.message}`);
        return {
          profile: { headline: 'Populares entre leitores do MyLibrary', coldStart: needsGenres },
          recommendations: fallback,
          cachedAt: new Date().toISOString(),
          degraded: true,
          needsGenres,
        };
      }
      throw e;
    }
  }

  /** GET /recommendations/user/:userId/community */
  async getCommunityPopularForUser(userId: string, limit = 20) {
    const user = await this.usersService.findByIdOrThrow(userId);
    const ownedBooks = await this.booksService.getBooksByUserId(userId);
    const favoriteGenres: string[] = Array.isArray((user as any)?.generos_favoritos)
      ? (user as any).generos_favoritos
      : [];
    const items = await this.communityPopular.forUser(ownedBooks, favoriteGenres, limit);
    return { items };
  }

  async getMissingForUser(userId: string) {
    const user = await this.usersService.findByIdOrThrow(userId);
    const ownedBooks = await this.booksService.getBooksByUserId(userId);
    return await this.recoService.missingFromOwnedBooks(user, ownedBooks);
  }
}
