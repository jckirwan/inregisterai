/**
 * Handles name a part, and the runtime makes its id (0053). Run in its own process by `handles.test.ts`, with the server's
 * document, so the same code draws on the "server" and in the "browser". Prints one JSON line with what it saw.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { loadDefinition } = await import('@inregister/definition');
const { generate } = await import('../../../generate/src/index.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { renderPage } = await import('../../src/render/render-page.ts');
const { nextId } = await import('../../src/blocks/ids.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const word = (text: string): unknown => ({ $bind: `text.${text}` });
/** A composition that names its select and its heading, and points its label at the select and its group at the heading. */
const picker = {
  name: 'size-picker',
  level: 'molecule',
  kind: 'composition',
  purpose: 'Test composition.',
  text: { title: { shape: 'plain', required: true }, label: { shape: 'plain', required: true } },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'heading', handle: 'title', props: { rank: 2 }, text: { text: word('title') } },
          { use: 'field-label', props: { for: { $bind: 'handle.size' } }, text: { text: word('label') } },
          {
            use: 'select',
            handle: 'size',
            props: { field: { $bind: 'handle.size' }, name: 'size' },
            slots: { options: [{ use: 'option', props: { value: 's' }, text: { label: word('label') } }] },
          },
        ],
      },
    },
  ],
};
const use = (title: string): unknown => ({ use: 'size-picker', text: { title: { $bind: `content.${title}` }, label: { $bind: 'content.label' } } });
const page = {
  name: 'twice-page',
  level: 'page',
  kind: 'composition',
  route: '/twice',
  purpose: 'Test page.',
  content: { key: 'twice', handedIn: true, shape: { type: 'object', properties: { one: { type: 'string' }, two: { type: 'string' }, label: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } } } },
  composition: [
    { use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.one' } } },
    use('one'),
    use('two'),
    // A page names its own parts too, and a part an `each` repeats gets one id per item.
    { use: 'text', each: { $bind: 'content.items' }, as: 'item', handle: 'item', text: { text: { $bind: 'item' } } },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [picker.name]: picker, [page.name]: page } } as never;
const content = { one: 'First', two: 'Second', label: 'Size', items: ['a', 'b'] };

/** Every id on the drawn page, in order, and which ids two or more elements carry. */
function ids(root: ParentNode): { all: string[]; repeated: string[] } {
  const all = Array.from(root.querySelectorAll('[id]')).map(element => element.id);
  return { all, repeated: all.filter((id, index) => all.indexOf(id) !== index) };
}

// The server draws first.
const html = renderPageToHtml({ definition, page: 'twice-page', content });
const server = document.createElement('div');
server.innerHTML = html;
const serverIds = ids(server);

// The browser has drawn other things first, so any counter would have moved on. A hash of the address has none.
for (let index = 0; index < 7; index += 1) nextId('ir-select');
const browser = document.createElement('div');
document.body.append(browser);
renderPage(browser, { definition, page: 'twice-page', content });
await new Promise(resolve => setTimeout(resolve, 10));
const browserIds = ids(browser);

const selects = Array.from(browser.querySelectorAll('select'));
const labels = Array.from(browser.querySelectorAll('label'));
const headings = Array.from(browser.querySelectorAll('ir-heading[id]'));

// The same page drawn into a second spot on the same page: the guard refuses in development and says so in production.
const second = document.createElement('div');
document.body.append(second);
process.env.NODE_ENV = 'development';
let refused = '';
try {
  renderPage(second, { definition, page: 'twice-page', content });
} catch (error) {
  refused = error instanceof Error ? error.message : String(error);
}
process.env.NODE_ENV = 'production';
const warned: string[] = [];
const warn = console.warn;
console.warn = (message: unknown): void => void warned.push(String(message));
const third = document.createElement('div');
document.body.append(third);
renderPage(third, { definition, page: 'twice-page', content });
console.warn = warn;

// Drawing the same page again into the same spot is not a clash: what it drew before is replaced.
process.env.NODE_ENV = 'development';
let redrawn = true;
try {
  renderPage(browser, { definition, page: 'twice-page', content });
} catch {
  redrawn = false;
}

console.log(
  JSON.stringify({
    twoSelects: selects.length === 2,
    distinctSelectIds: selects.length === 2 && selects[0]?.id !== selects[1]?.id && selects.every(select => /^ir-size-[0-9a-z]+$/.test(select.id)),
    labelsPointAtTheirOwn: labels.length === 2 && labels.every((label, index) => label.htmlFor === selects[index]?.id),
    headingsNamed: headings.length === 2 && headings[0]?.id !== headings[1]?.id && headings.every(heading => heading.id.startsWith('ir-title-')),
    repeatedPartsNamedApart: browser.querySelectorAll('ir-text[id^="ir-item-"]').length === 2 && browserIds.all.filter(id => id.startsWith('ir-item-')).length === 2,
    noIdTwice: browserIds.repeated.length === 0 && serverIds.repeated.length === 0,
    serverMatchesBrowser: serverIds.all.length > 0 && JSON.stringify(serverIds.all) === JSON.stringify(browserIds.all),
    refusedInDevelopment: refused.includes('is already on the page'),
    warnedInProduction: warned.some(message => message.includes('is already on the page')),
    redrawIsNoClash: redrawn,
  }),
);
