/**
 * Presses held for a behaviour that is still loading (0281), in a real DOM (happy-dom). Run in its own process by
 * `held-press.test.ts`. It prints one JSON line of how often each button was pressed in the end.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'MouseEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'MutationObserver'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const { behaviourLoaders, registerBehaviour } = await import('../../src/behaviours/behaviour.ts');
const { behaving, host } = await import('../../src/render/behave.ts');

const arrive: (() => void)[] = [];
const late = { name: 'late-one', attach: () => ({ update() {}, detach() {} }) };
const slow = (): Promise<unknown> => new Promise<void>(resolve => arrive.push(() => (registerBehaviour(late), resolve())));
behaviourLoaders({ 'late-one': slow, never: () => new Promise(() => {}) });

const handed = new Map<string, string>();
const counts: Record<string, number> = {};
function part(name: string, use: string): HTMLButtonElement {
  const atom = document.createElement('div');
  const button = document.createElement('button');
  button.textContent = name;
  button.addEventListener('click', () => (counts[name] = (counts[name] ?? 0) + 1));
  atom.append(button);
  document.body.append(atom);
  counts[name] = 0;
  handed.set(name, 'first');
  host(atom, { use: 'row', behaviours: [{ use }] }, {} as never, { state: behaving(), source: () => ({ entries: {}, behaviours: {} }) as never, root: document.body, items: () => [], still: () => true, handed: () => handed.get(name)! });
  return button;
}

const [same, changed, hidden, off] = ['same', 'changed', 'hidden', 'off'].map(name => part(name, 'late-one')) as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement, HTMLButtonElement];
const never = part('never', 'never');
for (const button of [same, same, same, changed, hidden, off, never]) button.click();
handed.set('changed', 'second');
hidden.parentElement!.setAttribute('inert', '');
off.disabled = true;
for (const one of arrive) one();
// Past the few seconds a press waits.
await new Promise(resolve => setTimeout(resolve, 4300));
const result: Record<string, number> = { ...counts };
never.click();
result['after'] = counts['never']!;
console.log(JSON.stringify(result));
process.exit(0);
