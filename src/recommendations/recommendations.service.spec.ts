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

describe('RecommendationsService (relevância)', () => {
  const run = async (books: any[], volumes: (q: string) => any[]) => {
    const google = { search: jest.fn(async ({ q }: any) => volumes(q)) };
    const svc = new RecommendationsService(google as any);
    const user: any = { _id: 'u1', generos_favoritos: [], save: jest.fn() };
    const out = await svc.fromOwnedBooks(user, books, {});
    return { titles: out.items.map((i: any) => i.title), queries: google.search.mock.calls.map(([a]: any) => a.q), user, svc, google };
  };
  const mine = [{ title: 'Sou Nós', author: 'Douglas Gonçalves', genre: 'Outro' }];
  const plain = { averageRating: undefined, ratingsCount: undefined };

  it('ignora homônimo em coletânea, livro sem capa e livro sem nada em comum', async () => {
    const { titles, queries } = await run(mine, (q) =>
      q.startsWith('inauthor')
        ? [
            vol('JesusCopy', ['Religion'], { ...plain, authors: ['Douglas Gonçalves'] }),
            vol('Microbacia', ['Science'], { ...plain, authors: ['A', 'B', 'C', 'D', 'Douglas Gonçalves'] }),
            vol('SemCapa', ['Religion'], { ...plain, authors: ['Douglas Gonçalves'], imageLinks: undefined }),
          ]
        : [vol('Graça', ['Religion'], plain), vol('Reedição', ['Religion'], { ...plain, imageLinks: undefined })],
    );
    expect(titles).toEqual(['Livro JesusCopy', 'Livro Graça']);
    // "Outro" é o valor padrão do cadastro, não um gosto; o assunto veio do autor.
    expect(queries).toEqual(['inauthor:"Douglas Gonçalves"', 'subject:"Religion"']);
  });

  it('aceita categoria resumida quando o livro veio da busca pelo gênero', async () => {
    const { titles } = await run([{ title: 'X', author: 'Y', genre: 'Fantasia' }], (q) => (q.startsWith('subject') ? [vol('Dragões', ['Fiction'], plain)] : []));
    expect(titles).toEqual(['Livro Dragões']);
  });

  it('não repete edições do mesmo livro', async () => {
    const { titles } = await run(mine, () => ['a', 'b'].map((id) => vol(id, ['Religion'], { title: 'JesusCopy', authors: ['Douglas Gonçalves'] })));
    expect(titles).toEqual(['JesusCopy']);
  });

  it('refaz a lista guardada pela regra antiga', async () => {
    const { user, svc, google } = await run(mine, () => [vol('x', ['Religion'], { authors: ['Douglas Gonçalves'] })]);
    const calls = google.search.mock.calls.length;
    user.recommendations_cache.libraryFingerprint = user.recommendations_cache.libraryFingerprint.replace(/^v\d+-/, '');
    await svc.fromOwnedBooks(user, mine, {});
    expect(google.search.mock.calls.length).toBeGreaterThan(calls);
  });
});
