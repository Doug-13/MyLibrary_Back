import { RecommendationsService } from './recommendations.service';
import { subjectsForGenre } from './genre-subjects';

const vol = (id: string, categories: string[], extra: any = {}) => ({
  id,
  volumeInfo: {
    title: `Livro ${id}`,
    authors: [`Autor ${id}`],
    categories,
    language: 'pt',
    averageRating: 4.5,
    ratingsCount: 100,
    imageLinks: { thumbnail: 'http://img/x.jpg' },
    ...extra,
  },
});

describe('RecommendationsService (usuário novo)', () => {
  it('traduz gênero do app para assunto do Google', () => {
    expect(subjectsForGenre('Fantasia')).toEqual(['Fantasia', 'Fantasy']);
    expect(subjectsForGenre('Ficção científica')).toContain('Science Fiction');
    expect(subjectsForGenre('Gênero inventado')).toEqual(['Gênero inventado']);
  });

  it('biblioteca vazia e sem gêneros: não falha e devolve vitrine', async () => {
    const queries: string[] = [];
    const google = {
      search: jest.fn(async ({ q }: any) => {
        queries.push(q);
        return [vol(q, ['Fiction / Fantasy']), vol(`${q}-2`, ['Fiction / Romance'])];
      }),
    };
    const svc = new RecommendationsService(google as any);
    const user: any = { _id: 'u1', generos_favoritos: [], save: jest.fn() };

    const out = await svc.fromOwnedBooks(user, [], { limit: 10 });

    expect(out.items.length).toBeGreaterThan(0);
    expect((out.profile as any).coldStart).toBe(true);
    expect(queries.some((q) => q.includes('Fantasy'))).toBe(true);
    expect(out.items[0].reason).toMatch(/começo/);
    expect(out.items[0].thumbnail.startsWith('https://')).toBe(true);
  });

  it('trocar os gêneros favoritos invalida o cache', async () => {
    const google = { search: jest.fn(async ({ q }: any) => [vol(q, ['Fantasy'])]) };
    const svc = new RecommendationsService(google as any);
    const user: any = { _id: 'u1', generos_favoritos: [], save: jest.fn() };

    await svc.fromOwnedBooks(user, [], {});
    const calls = google.search.mock.calls.length;

    await svc.fromOwnedBooks(user, [], {}); // mesmo estado: cache
    expect(google.search.mock.calls.length).toBe(calls);

    user.generos_favoritos = ['Terror'];
    await svc.fromOwnedBooks(user, [], {}); // mudou: busca de novo
    expect(google.search.mock.calls.length).toBeGreaterThan(calls);
    expect(google.search.mock.calls.some(([a]: any) => a.q.includes('Horror'))).toBe(true);
  });
});
