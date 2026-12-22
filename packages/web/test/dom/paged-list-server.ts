/** What a site's server does for the paged list: ask what the page asks, then draw it at the address (issue 366). */
// First: the server's document, which the blocks need before they are loaded.
import '../../src/server/dom.ts';
import { join } from 'node:path';
import type { WebDefinition, WebPageCard } from '../../src/definition.ts';
import { answer, type Asked } from './paged-list-backend.ts';

const [file = '', search = ''] = process.argv.slice(2);
const definition = (await Bun.file(file).json()) as WebDefinition;
const { registerOwnBlocks } = (await import(join(import.meta.dir, '..', '..', '..', '..', 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void };
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { pageInputs } = await import('../../src/contract/input.ts');
const { useDefinition } = await import('../../src/defaults.ts');
registerOwnBlocks();
useDefinition(definition);

const card = definition.entries['books-page'] as WebPageCard;
const input = pageInputs(definition, card, search)['books']?.input as unknown as Asked;
const got = answer(input);
const html = renderPageToHtml({ definition, page: 'books-page', address: search, data: { books: got } });
// What the server drew becomes the page element's own content, so `ir-page` takes it over in place.
const inPage = html.replace(/^<div/, '<ir-page route="/books"').replace(/<\/div>$/, '</ir-page>');
console.log(JSON.stringify({ html: inPage, input, answer: got }));
