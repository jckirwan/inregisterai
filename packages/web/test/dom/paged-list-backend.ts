/** An invented API of 47 books, which filters, sorts and pages them (issue 366). Pure, so a server and a browser answer alike. */
export interface Asked {
  readonly q: string;
  readonly sort: 'title' | 'author' | 'year';
  readonly direction: 'ascending' | 'descending';
  readonly page: number;
  readonly size: string;
}

const two = (n: number): string => String(n).padStart(2, '0');
const BOOKS = Array.from({ length: 47 }, (_, at) => ({
  key: `b${at + 1}`,
  title: `${at % 3 === 0 ? 'Sea' : 'Hill'} book ${two(at + 1)}`,
  author: `Writer ${two(((at * 7) % 47) + 1)}`,
  year: String(1900 + ((at * 11) % 47)),
}));

export function answer(asked: Asked): Record<string, unknown> {
  const turn = asked.direction === 'descending' ? -1 : 1;
  const found = BOOKS.filter(book => book.title.toLowerCase().includes(asked.q.toLowerCase())).sort((a, b) => turn * a[asked.sort].localeCompare(b[asked.sort]));
  const size = Number(asked.size);
  const rows = found.slice((asked.page - 1) * size, asked.page * size).map(book => ({ key: book.key, cells: [book.title, book.author, book.year] }));
  // A page past the end has no rows, as many APIs answer it: the page has to go to the last one itself.
  return { rows, total: found.length, pages: Math.max(1, Math.ceil(found.length / size)) };
}
