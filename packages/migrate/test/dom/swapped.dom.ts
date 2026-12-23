/**
 * Draws swapped source files with React in a DOM (happy-dom) and prints what each draws: the elements a screen reader meets, with their names
 * and states. Run in its own process by `drawn.ts`. The one argument is a JSON file of cases, each a source that exports `A`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Window as DomWindow } from '../../../web/node_modules/happy-dom';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const { Window } = (await import(join(ROOT, 'packages', 'web', 'node_modules', 'happy-dom', 'lib', 'index.js'))) as { Window: typeof DomWindow };
const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLIFrameElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));
Reflect.set(globalThis, 'window', window);

((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import(join(ROOT, 'packages', 'web', 'src', 'blocks', 'register.ts'))).defineRegistered();

const web = join(ROOT, 'packages', 'web', 'node_modules');
const React = (await import(join(web, 'react', 'index.js'))) as { createElement: unknown };
const { createRoot } = (await import(join(web, 'react-dom', 'client.js'))) as { createRoot: (at: unknown) => { render: (what: unknown) => void } };
const { flushSync } = (await import(join(web, 'react-dom', 'index.js'))) as { flushSync: (run: () => void) => void };

const cases = JSON.parse(readFileSync(process.argv[2] ?? '', 'utf8')) as string[];
const transpiler = new Bun.Transpiler({ loader: 'tsx', tsconfig: JSON.stringify({ compilerOptions: { jsx: 'react' } }) });
const word = (key: string): string => `word:${key}`;

const seen = cases.map(source => {
  const body = transpiler.transformSync(source.replace(/^import .*$/gm, '')).replace('export const A', 'const A');
  const A = new Function('React', 'word', `${body}\nreturn A;`)(React, word) as () => unknown;
  const at = window.document.createElement('div');
  window.document.body.replaceChildren(at);
  flushSync(() => createRoot(at).render((React.createElement as (type: unknown) => unknown)(A)));
  return [...at.querySelectorAll('p, h1, h2, h3, h4, h5, h6, button, hr, textarea, ir-badge > span')].map(element => {
    const found: Record<string, unknown> = { tag: element.localName, text: element.textContent ?? '' };
    for (const name of ['aria-pressed', 'aria-disabled', 'aria-hidden', 'aria-label']) {
      const value = element.getAttribute(name);
      if (value !== null) found[name] = value;
    }
    if (element.localName === 'textarea') {
      found['required'] = (element as unknown as { required: boolean }).required;
      found['label'] = element.closest('label')?.textContent?.trim() ?? '';
    }
    // The classes that carry a look a rule wrote.
    const looks = [...element.classList, ...[...(element.parentElement?.classList ?? [])]].filter(name => /^(ir-(size|tone|wash|edge|outline)-|ir:truncate|ir-rule|ir:ir-rule)/.test(name));
    if (looks.length > 0) found['looks'] = looks.sort();
    return found;
  });
});
console.log(JSON.stringify(seen));
await window.happyDOM.close();
