/**
 * A use sets a setting on a handle of the composition it uses (0053, answer 6). Run in its own process by `reach.test.ts`,
 * with the server's document, so the same code draws on the "server" and in the "browser". Prints one JSON line with what it saw.
 */
import '../../src/server/dom.ts';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { loadDefinition } = await import('@inregister/definition');
const { generate } = await import('../../../generate/src/index.ts');
const { renderPageToHtml } = await import('../../src/server/render-html.ts');
const { renderPage } = await import('../../src/render/render-page.ts');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

/** A composition whose select is named "choice" and drawn compact, with a slot the page fills. */
const picker = {
  name: 'size-picker',
  level: 'molecule',
  kind: 'composition',
  purpose: 'Test composition.',
  slots: ['body'],
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'select', handle: 'choice', props: { field: { $bind: 'handle.choice' }, name: 'size', tap: 'compact' }, slots: { options: [] } },
          { outlet: 'body' },
        ],
      },
    },
  ],
};
const page = {
  name: 'reach-page',
  level: 'page',
  kind: 'composition',
  route: '/reach',
  purpose: 'Test page.',
  content: { key: 'reach', handedIn: true, shape: { type: 'object', properties: { tap: { type: 'string' } } } },
  composition: [
    // Set on the handle: the part takes it in place of what the composition wrote.
    { use: 'size-picker', reach: { choice: { tap: 'roomy' } } },
    // Not set: the part keeps what the composition wrote.
    { use: 'size-picker' },
    // Set from the page's content: the bind is read in the page.
    {
      use: 'size-picker',
      reach: { choice: { tap: { $bind: 'content.tap' } } },
      // The page's own part, put in the composition's slot, is the page's: a handle setting never reaches it.
      slots: { body: [{ use: 'select', handle: 'choice', props: { field: { $bind: 'handle.choice' }, name: 'own' }, slots: { options: [] } }] },
    },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [picker.name]: picker, [page.name]: page } } as never;
const content = { tap: 'roomy' };

function taps(root: ParentNode): (string | null)[] {
  return Array.from(root.querySelectorAll('ir-select')).map(select => select.getAttribute('tap'));
}

const server = document.createElement('div');
server.innerHTML = renderPageToHtml({ definition, page: 'reach-page', content });
const browser = document.createElement('div');
document.body.append(browser);
renderPage(browser, { definition, page: 'reach-page', content });
await new Promise(resolve => setTimeout(resolve, 10));

const seen = taps(browser);
console.log(
  JSON.stringify({
    setOnTheHandle: seen[0] === 'roomy',
    keptWhenNotSet: seen[1] === 'compact',
    readFromThePage: seen[2] === 'roomy',
    pagePartUntouched: seen[3] === null && seen.length === 4,
    serverMatchesBrowser: JSON.stringify(taps(server)) === JSON.stringify(seen),
  }),
);
