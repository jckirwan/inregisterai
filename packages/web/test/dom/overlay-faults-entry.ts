/** The page `overlay-faults.test.ts` loads in a browser: windows whose body scrolls, a drawer and a popover, each opened by a button (issue 409). */
import { expandCardComposition } from '../../../definition/src/shorthand.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { useDefinition } from '../../src/defaults.ts';
import { definition as bundle } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const words = (count: number) => Array.from({ length: count }, (_, index) => ({ text: { text: `Words ${index}. `.repeat(12) } }));
const opens = (handle: string) => ({ button: { label: `Open ${handle}`, 'on press': { open: handle } } });
const long = { title: 'Long words', titleunseen: true, closelabel: 'Close', closebutton: 'none', scrolling: 'body', body: words(30) };

const written = {
  name: 't-page',
  level: 'page',
  kind: 'composition',
  route: '/t',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    opens('bare'),
    opens('footed'),
    opens('field'),
    opens('side'),
    { columns: { columns: '1 @md:2', items: words(2) } },
    { container: { container: true, body: [{ columns: { columns: '1 @md:2', items: words(2) } }] } },
    { overlay: { handle: 'bare', label: 'Bare', scrolling: 'body', round: 'card', padding: 6, behaviours: [{ dismiss: { active: '@open.bare' } }], body: words(30) } },
    { dialog: { ...long, handle: 'footed', footer: [{ button: { label: 'Done', 'on press': { close: 'footed' } } }] } },
    { dialog: { handle: 'field', title: 'A field', closelabel: 'Close', firstfocus: 'body', body: [{ 'text-field': { name: 'one', label: 'One' } }] } },
    { drawer: { handle: 'side', title: 'Side', closelabel: 'Close side', body: words(3) } },
    { 'scroll-box': { label: 'Framed', fade: 'page', children: words(30) } },
    { 'scroll-box': { label: 'Bare box', look: 'bare', fade: 'page', children: words(30) } },
  ],
};

const problems: string[] = [];
const page = expandCardComposition(written as never, bundle.entries as never, problems) as never;
const definition = { ...bundle, entries: { ...bundle.entries, 't-page': page } };
useDefinition(definition as never);
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: 't-page' });
Reflect.set(window, 'problems', problems);
document.body.dataset.ready = 'true';
