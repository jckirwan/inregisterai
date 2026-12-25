/** How GraphQL speaks in the proof every connector passes: what names a call and its input, and how an answer is written. */
import type { Wire } from './conformance.ts';

/** One document for each call of the proof. The operation's name says which call it is, and the answer is under `answer`. */
export const PROOF_DOCUMENTS: Readonly<Record<string, string>> = {
  'books.list': 'query BooksList($search: String!, $page: Int!) { answer: books(search: $search, page: $page) { items { id title } page } }',
  'books.get': 'query BooksGet($id: ID!) { answer: book(id: $id) { id title } }',
  'books.add': 'mutation BooksAdd($shelf: String!, $title: String!, $copies: Int!) { answer: addBook(shelf: $shelf, title: $title, copies: $copies) { id title } }',
};

const OPERATIONS: Readonly<Record<string, string>> = { BooksList: 'books.list', BooksGet: 'books.get', BooksAdd: 'books.add' };

export const graphqlWire: Wire = {
  read({ method, url, body }) {
    if (method !== 'POST' || url.pathname !== '/graphql') return undefined;
    const { query, variables } = JSON.parse(body) as { query: string; variables: Record<string, unknown> };
    const name = OPERATIONS[/^\s*(?:query|mutation) (\w+)/.exec(query)?.[1] ?? ''];
    return name === undefined ? undefined : { name, input: variables };
  },
  write: (_asked, answer) => ({ status: answer.status, body: answer.body === undefined ? { errors: [{ message: 'refused' }] } : { data: { answer: answer.body } } }),
};
