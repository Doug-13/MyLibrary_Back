import { parseGoodreads } from './goodreads-csv';

const CSV = `Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies
1,"O Hobbit, ou Lá e de Volta Outra Vez",J.R.R. Tolkien,"Tolkien, J.R.R.",,"=""8595084742""","=""9788595084742""",5,4.28,HarperCollins,Paperback,336,2019,1937,2024/05/01,2024/04/01,,,read,"Ótimo,
recomendo",,,1,0
2,Duna,Frank Herbert,"Herbert, Frank",,"=""""","=""""",0,4.25,Aleph,Paperback,680,2017,1965,,2024/06/01,to-read,to-read (#1),to-read,,,,0,0
`;

describe('parseGoodreads', () => {
  it('lê títulos com vírgula, ISBN com ="..." e review com quebra de linha', () => {
    const rows = parseGoodreads(CSV);
    expect(rows).toHaveLength(2);
    expect(rows[0].title).toBe('O Hobbit, ou Lá e de Volta Outra Vez');
    expect(rows[0].isbn).toBe('9788595084742');
    expect(rows[0].rating).toBe(5);
    expect(rows[0].pages).toBe(336);
    expect(rows[0].shelf).toBe('read');
    expect(rows[0].review).toContain('recomendo');
    expect(rows[1].isbn).toBe('');
    expect(rows[1].shelf).toBe('to-read');
  });

  it('recusa arquivo que não é do Goodreads', () => {
    expect(() => parseGoodreads('a,b\n1,2')).toThrow(/Goodreads/);
  });
});
