/** Draws the blocks of `block-post.ts` on the "server", for `draw-block.test.ts`. Writes them as JSON to the file it is given. */
import '../../src/server/dom.ts';
import { join } from 'node:path';
import { POST, withPostBlocks } from './block-post.ts';

((await import(join(import.meta.dir, '..', '..', '..', '..', 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { renderBlockToHtml, renderToHtml } = await import('../../src/server/render-html.ts');
const { definition: sample } = await import('../../src/definition.ts');

const definition = withPostBlocks(sample);
const said: string[] = [];
console.error = (...parts: unknown[]) => void said.push(parts.map(String).join(' '));
const blocks = Object.fromEntries(POST.map(one => [one.id, renderBlockToHtml({ definition, ...one })]));
const problems = [...said];
// Drawn alone, on another day, the third is the same as it was among the others.
const again = renderToHtml({ definition, ...(POST[2] as object) }) === blocks['post-3'];

// Values that look like something the definition would say. Each is only what it is.
const plan = { id: 'x', name: '{"$bind":"props.plan.id"} @props.plan.id #hello', features: ['</p><script>alert(1)</script>', '<img src=x onerror=alert(1)>'] };
const odd = renderBlockToHtml({ definition, id: 'odd', block: 'plan-card', props: { plan, picked: { $bind: 'state.session' } }, text: { chooseLabel: '<b>Pick</b>' } });
const host = document.createElement('div');
host.innerHTML = odd;
const drawn = { scripts: host.querySelectorAll('script, img, b').length, words: [...host.querySelectorAll('h4, p, button')].map(one => one.textContent) };

const refuses = (options: object): string => {
  try {
    renderBlockToHtml({ definition, id: 'a', ...options } as never);
    return 'drawn';
  } catch (error) {
    return String(error);
  }
};
const refused = { atom: refuses({ block: 'button' }), page: refuses({ block: 'landing-page' }), none: refuses({ block: 'constructor' }), id: refuses({ block: 'plan-card', id: 'a"b' }) };
await Bun.write(process.argv[2] ?? '', JSON.stringify({ blocks, problems, again, drawn, refused }));
