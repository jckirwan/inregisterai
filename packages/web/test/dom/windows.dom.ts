/**
 * Windows, panes and disclosures (0200): the atoms drawn alone in a fake DOM (happy-dom), and each behaviour attached with a
 * stand-in for what it is handed. Run in its own process by `windows.test.ts`. Prints one JSON line with what it saw.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1000, height: 800 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLImageElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

(await import('../../src/blocks/define.ts')).defineBlocks();
const { createOverlayStack } = await import('../../src/contract/overlays.ts');
const resize = (await import('../../src/behaviours/resize-parts.ts')).behaviour;
const move = (await import('../../src/behaviours/move-panel.ts')).behaviour;

const seen: Record<string, unknown> = {};
const wait = (): Promise<void> => new Promise(done => setTimeout(done, 5));
const make = (tag: string, attributes: Record<string, string>, inside: Element = document.body): HTMLElement => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  inside.append(element);
  return element;
};
const key = (on: Element, name: string): void => void on.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const dialogOf = (element: Element): HTMLDialogElement => element.querySelector(':scope > dialog') as HTMLDialogElement;

// A sheet with fit is as tall as what it holds, and a width step narrows it.
const sheet = make('ir-overlay', { side: 'bottom', height: 'fit', width: 'small', label: 'Sheet' });
seen['sheet'] = { fit: dialogOf(sheet).className.includes('ir:h-fit'), narrow: dialogOf(sheet).className.includes('ir:w-[min(var(--ir-panel),100%)]') };

// A window that leaves the page usable is shown, not made modal, and Escape on the page closes it.
const loose = make('ir-overlay', { modal: 'false', backdrop: 'none', label: 'Loose' });
let closed = 0;
loose.addEventListener('close', () => (closed += 1));
loose.setAttribute('open', 'true');
await wait();
const shown = { open: dialogOf(loose).open, marked: dialogOf(loose).hasAttribute('data-ir-modeless') };
key(document.body, 'Escape');
await wait();
seen['loose'] = { ...shown, closedByEscape: !dialogOf(loose).open, asked: closed };

// On the stack it locks no scroll and refuses no other.
const stack = createOverlayStack({ document });
stack.register('a', { element: loose });
stack.register('b');
stack.open('a');
const unlocked = !document.documentElement.hasAttribute('data-ir-overlay-open');
seen['stack'] = { unlocked, second: stack.open('b') };

// The open part with keepopen says it cannot be pressed, and why; its arrow keeps its own turn; region names what opens.
const part = make('ir-disclosure', { summary: 'One', rank: '3', open: 'true', keepopen: 'true', reason: 'One part stays open.', region: 'true', arrowplace: 'start' });
const press = part.querySelector('button') as HTMLButtonElement;
press.click();
const body = document.getElementById(press.getAttribute('aria-controls') ?? '') as HTMLElement;
seen['disclosure'] = {
  stillOpen: press.getAttribute('aria-expanded'),
  disabled: press.getAttribute('aria-disabled'),
  why: document.getElementById(press.getAttribute('aria-describedby') ?? '')?.textContent ?? null,
  arrowFirst: press.firstElementChild?.hasAttribute('data-ir-turn') ?? false,
  region: body.getAttribute('role'),
};

// A layer that waits puts the first thing in fill out of reach, and gives it back.
const layer = make('ir-layer', {});
const content = make('div', {}, layer);
make('div', {}, layer);
layer.setAttribute('waiting', 'true');
const waiting = { inert: content.inert, busy: content.getAttribute('aria-busy') };
layer.setAttribute('waiting', 'false');
seen['layer'] = { ...waiting, after: content.inert };

/** A behaviour attached to a button, with what it raises collected. */
const attach = (behaviour: typeof resize, reads: Record<string, unknown>): { button: HTMLElement; raised: [string, unknown][] } => {
  const button = make('button', {});
  const raised: [string, unknown][] = [];
  const context = { element: button, control: () => button, rightToLeft: () => false, raise: (event: string, detail?: unknown) => void raised.push([event, detail]) };
  behaviour.attach(context as never).update(reads);
  return { button, raised };
};

// A sheet rests at its points: Up goes to the next one.
sheet.id = 'sheet';
// This fake DOM keeps no `dvh`, so what is asked of the window's style is noted as it is asked.
const asked: Record<string, string> = {};
const style = dialogOf(sheet).style;
const setOn = style.setProperty.bind(style);
style.setProperty = (name: string, value: string | null, priority?: string): void => {
  asked[name] = value ?? '';
  setOn(name, value as string, priority as string);
};
const snap = attach(resize, { part: 'sheet', size: 30, points: ['30', '60', '90'] });
key(snap.button, 'ArrowUp');
seen['points'] = { raised: snap.raised, height: asked['height'] ?? '' };

// A part folded away is out of reach, and Enter folds it.
const pane = make('div', { id: 'pane' });
const fold = attach(resize, { part: 'pane', size: 0, collapsible: true });
const folded = pane.style.visibility;
const open = attach(resize, { part: 'pane', size: 40, collapsible: true });
key(open.button, 'Enter');
seen['collapse'] = { folded, raised: open.raised, least: fold.button.getAttribute('aria-valuemin') };

// A panel is moved by the arrow keys and put back by Home.
const panel = make('div', { id: 'panel' });
panel.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 100 }) as DOMRect;
const mover = attach(move, { part: 'panel' });
key(mover.button, 'ArrowRight');
const moved = panel.style.translate;
key(mover.button, 'Home');
seen['move'] = { moved, home: panel.style.translate };

console.log(JSON.stringify(seen));
process.exit(0);
