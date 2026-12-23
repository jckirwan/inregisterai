/**
 * What `migrate swap` writes for a flag, drawn two ways a site draws it: from a server, and in the browser before the blocks
 * are registered. In both, React writes attributes and not properties. Run in its own process by `swapped-jsx.test.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Window } from 'happy-dom';
import { writeFixes } from '../../../migrate/src/fix.ts';
import { readMatches } from '../../../migrate/src/libraries.ts';
import { planSwaps } from '../../../migrate/src/swap.ts';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'HTMLElement', 'HTMLIFrameElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const React = await import('react');
const { renderToString } = await import('react-dom/server');

const SOURCE = `import { Button } from '@/components/ui/button';
const App = ({ ready }) => (
  <main>
    <Button disabled>bare</Button>
    <Button disabled={true}>on</Button>
    <Button disabled={false}>off</Button>
    <Button disabled={!ready}>waiting</Button>
    <Button disabled={ready === true}>done</Button>
  </main>
);
`;
const project = mkdtempSync(join(tmpdir(), 'swapped-flags-'));
mkdirSync(join(project, 'src'));
writeFileSync(join(project, 'src/App.tsx'), SOURCE);
const plan = planSwaps(project, readMatches(join(ROOT, 'recipes')), { react: 19 });
writeFixes(project, plan);
const swapped = readFileSync(join(project, 'src/App.tsx'), 'utf8');
rmSync(project, { recursive: true, force: true });
const js = new Bun.Transpiler({ loader: 'tsx', tsconfig: { compilerOptions: { jsx: 'react' } } }).transformSync(swapped.replace(/^import .*$/gm, ''));
const App = new Function('React', `${js}; return App;`)(React) as (props: { ready: boolean }) => null;

// Drawn to a string before any block is registered, then put on the page, then upgraded.
const host = document.createElement('div');
host.innerHTML = renderToString(React.createElement(App, { ready: false }));
document.body.append(host);
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/register.ts')).defineRegistered();
await new Promise(resolve => setTimeout(resolve, 60));

const disabled = Object.fromEntries([...host.querySelectorAll('button')].map(b => [b.textContent, b.getAttribute('aria-disabled') === 'true']));
console.log(JSON.stringify({ left: plan.leftUses, swapped, disabled }));
process.exit(0);
