/**
 * Marks in a long list (#368). Atoms drawn in a fake DOM (happy-dom). Run in its own process by `marks.test.ts`.
 * Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/index.ts')).defineBlocks();

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 30));
const make = (tag: string, attributes: Readonly<Record<string, string>>, children: readonly Node[] = []): HTMLElement => {
  const block = document.createElement(tag);
  for (const [name, set] of Object.entries(attributes)) block.setAttribute(name, set);
  block.append(...children);
  document.body.append(block);
  return block;
};
const pressedOf = (block: Element) => block.querySelector('button') as HTMLButtonElement;
const toggle = (attributes: Readonly<Record<string, string>>) => make('ir-toggle-button', { label: 'Star', ...attributes });
const withChild = (attributes: Readonly<Record<string, string>>) => make('ir-toggle-button', { label: 'Star', ...attributes }, [make('ir-icon', { name: 'star' })]);

const seen: Record<string, unknown> = {};

// Point 1: an icon alone at a small size is square, with no room round the icon.
seen['small'] = {
  compact: pressedOf(withChild({ iconalone: 'true', density: 'compact' })).className,
  tap: pressedOf(withChild({ iconalone: 'true', tap: 'compact' })).className,
  regular: pressedOf(withChild({ iconalone: 'true' })).className,
  words: pressedOf(toggle({ density: 'compact' })).className,
};

// Point 2: pressed is a filled symbol in place of the outlined one, with the fill taken away.
const iconOf = (block: Element) => [...block.querySelectorAll('[data-ir-icon]')].map(one => one.getAttribute('data-ir-icon')).join(' ');
const tinted = (block: Element) => block.querySelector('[data-ir-icon]')?.getAttribute('class')?.includes('--pick-line') ?? false;
const marked = { iconalone: 'true', icon: 'star', mark: 'filled' };
const star = toggle({ ...marked, wash: 'clear', outline: 'none' });
const before = { icon: iconOf(star), tinted: tinted(star), name: star.querySelector('button')?.textContent };
pressedOf(star).click();
const washed = toggle({ ...marked, wash: 'muted', pressed: 'true' });
const filled = toggle({ ...marked, pressed: 'true' });
seen['pressed'] = {
  before,
  after: { icon: iconOf(star), tinted: tinted(star), name: star.querySelector('button')?.textContent },
  washed: tinted(washed),
  filled: tinted(filled),
  square: pressedOf(toggle({ ...marked, density: 'compact' })).className.includes('ir:p-0'),
};

// Point 3: waiting on a save. A button whose press runs an action is held until the run ends.
const { trackRun } = await import('../../src/blocks/runs.ts');
const saving = async (tag: string, event: string) => {
  const block = make(tag, { label: 'Save' });
  let raised = 0;
  let done = (): void => {};
  block.addEventListener(event, raisedEvent => {
    raised += 1;
    trackRun(raisedEvent, new Promise<void>(resolve => (done = resolve)));
  });
  const button = pressedOf(block);
  button.focus();
  button.click();
  button.click();
  await new Promise(resolve => setTimeout(resolve, 250));
  const running = {
    raised,
    said: button.getAttribute('aria-disabled'),
    native: button.disabled,
    focused: document.activeElement === button,
    pressed: button.getAttribute('aria-pressed'),
    ring: block.querySelector('[data-ir-ring]') !== null,
  };
  // A redraw while the run is under way keeps what was said.
  block.setAttribute('label', 'Saving');
  const redrawn = button.getAttribute('aria-disabled');
  done();
  await tick();
  return { running, redrawn, after: button.getAttribute('aria-disabled') };
};
seen['saving'] = { button: await saving('ir-button', 'press'), toggle: await saving('ir-toggle-button', 'change') };

// Point 4: a card skipped while off screen keeps the height it was drawn with. The fake DOM lays nothing out, so the
// observer is stood in for, and the height is handed to it.
const watched = new Map<Element, (entries: unknown[]) => void>();
Reflect.set(
  globalThis,
  'ResizeObserver',
  class {
    constructor(private readonly run: (entries: unknown[]) => void) {}
    observe(element: Element) {
      watched.set(element, this.run);
    }
    unobserve(element: Element) {
      watched.delete(element);
    }
    disconnect() {}
  },
);
const { behaviourNamed, registerBaseBehaviours } = { ...(await import('../../src/behaviours/behaviour.ts')), ...(await import('../../src/behaviours/base.ts')) };
registerBaseBehaviours();
const card = make('ir-card', {});
const attached = behaviourNamed('skip-offscreen')?.attach({ element: card } as never);
attached?.update({});
const marks = () => ({ marked: card.hasAttribute('data-ir-skip'), height: card.style.getPropertyValue('--ir-skip-height') });
const measure = (blockSize: number) => watched.get(card)?.([{ target: card, borderBoxSize: [{ blockSize: blockSize + 40 }], contentBoxSize: [{ blockSize }] }]);
const unmeasured = marks();
measure(0);
const empty = marks();
measure(72);
const measured = marks();
const stillWatched = watched.has(card);
attached?.update({});
const watchedAgain = watched.has(card);
attached?.detach();
seen['skipped'] = { unmeasured, empty, measured, stillWatched, watchedAgain, gone: marks() };

// Point 5: a link's lines stand as far apart as the words round it.
const linked = (attributes: Readonly<Record<string, string>>) => make('ir-link', { to: '/a', label: 'An address', ...attributes }).querySelector('a')?.className ?? '';
seen['link'] = { plain: linked({}), tight: linked({ leading: 'tight' }), screens: linked({ leading: 'tight lg:normal' }) };

// Point 6: a badge named apart from its letters.
const badged = (attributes: Readonly<Record<string, string>>) => {
  const badge = make('ir-badge', { label: 'S', ...attributes });
  const span = badge.querySelector('span') as HTMLElement;
  return { read: [...span.childNodes].filter(node => !(node instanceof HTMLElement && node.getAttribute('aria-hidden') === 'true')).map(node => node.textContent).join(''), shown: span.firstChild?.textContent ?? '', label: span.getAttribute('aria-label') };
};
const renamed = make('ir-badge', { label: 'S', spokenlabel: 'Sam starred this' });
renamed.removeAttribute('spokenlabel');
seen['badge'] = { named: badged({ spokenlabel: 'Sam starred this' }), plain: badged({}), after: renamed.textContent };

await tick();
console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
