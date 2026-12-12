// src/recommendations/genre-subjects.ts
//
// O app guarda gêneros em português ("Fantasia", "Suspense"...), mas as
// categorias do Google Books vêm em inglês ("Fiction / Fantasy / Epic").
// Este mapa traduz o gênero do usuário para os assuntos que o Google entende,
// tanto para montar as buscas quanto para pontuar os resultados.

function norm(s: string) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// chave = gênero normalizado (sem acento, minúsculo)
const MAP: Record<string, string[]> = {
  'ficcao': ['Fiction'],
  'nao-ficcao': ['Nonfiction', 'Social Science'],
  'nao ficcao': ['Nonfiction', 'Social Science'],
  'aventura': ['Action & Adventure', 'Adventure'],
  'terror': ['Horror'],
  'romance': ['Romance', 'Love stories'],
  'fantasia': ['Fantasy'],
  'ficcao cientifica': ['Science Fiction'],
  'misterio': ['Mystery', 'Detective'],
  'suspense': ['Thriller', 'Suspense'],
  'drama': ['Drama', 'Literary'],
  'biografia': ['Biography & Autobiography'],
  'historia': ['History'],
  'autoajuda': ['Self-Help', 'Personal Growth'],
  'infantil': ['Juvenile Fiction'],
  'jovem adulto': ['Young Adult Fiction'],
  'hq / manga': ['Comics & Graphic Novels'],
  'hq': ['Comics & Graphic Novels'],
  'manga': ['Comics & Graphic Novels'],
  'religiao': ['Religion', 'Christian life'],
  'negocios': ['Business & Economics'],
  'tecnologia': ['Computers', 'Technology & Engineering'],
  'educacao': ['Education'],
  'classicos': ['Classics'],
  'poesia': ['Poetry'],
  'filosofia': ['Philosophy'],
  'psicologia': ['Psychology'],
};

/** Assuntos do Google Books para um gênero do app (inclui o próprio nome). */
export function subjectsForGenre(genre: string): string[] {
  const g = String(genre || '').trim();
  if (!g) return [];
  const mapped = MAP[norm(g)] || [];
  return [...new Set([g, ...mapped])];
}

/** Gêneros “de vitrine” para quem ainda não tem livros nem gêneros escolhidos. */
export const STARTER_GENRES_PT = ['Romance', 'Fantasia', 'Suspense', 'Autoajuda', 'Ficção', 'Clássicos'];
