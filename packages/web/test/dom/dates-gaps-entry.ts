/** Draws one card of `dates-gaps-cards.ts` with the built atoms, for `dates-gaps.test.ts`. */
import { defineBlocks, drawPage, installBlocksStylesheet } from '../../src/index.ts';
import { definition as bundle } from '../../src/definition.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';

const text = async (path: string): Promise<string> => (await fetch(path)).text();
installBlocksStylesheet({ css: await text('/atoms.css'), brands: await text('/brands.css') });
registerOwnBlocks();
defineBlocks();
const cards = JSON.parse(await text('/cards.json')) as Record<string, unknown>;
const name = new URL(location.href).searchParams.get('card') as string;
const target = document.createElement('div');
target.id = 'page';
document.body.append(target);
drawPage(target, { definition: { ...bundle, entries: { ...bundle.entries, ...cards } } as never, page: name.replace('t-', 'p-') });
document.body.setAttribute('data-ready', '');
