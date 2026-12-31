/**
 * The behaviour changes of 0215, each attached to hand-made elements in a fake DOM (happy-dom). Run in its own process by
 * `looks-nav.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'CustomEvent', 'MutationObserver'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const { choicesOf } = await import('../../src/behaviours/behaviour.ts');
const { behaviour: markCurrent } = await import('../../src/behaviours/mark-current.ts');
const { behaviour: slides } = await import('../../src/behaviours/slides.ts');

const controlOf = (element: HTMLElement): HTMLElement => element.querySelector<HTMLElement>(':scope > button, :scope > a') ?? element;
const itemsOf = (root: Element) => () => [...root.children].map((element, index) => ({ element: element as HTMLElement, control: controlOf(element as HTMLElement), key: element.getAttribute('data-key') ?? String(index + 1) }));

// An inline submenu: its rows are choices while it shows.
document.body.innerHTML = '<div id="menu"><ir-button><button>One</button></ir-button><ir-stack look="menu" hidden><ir-button><button>Two</button></ir-button></ir-stack></div>';
const menu = document.querySelector('#menu') as HTMLElement;
const menuContext = { items: itemsOf(menu), controlOf } as never;
const closed = choicesOf(menuContext).map(item => item.control.textContent);
const all = choicesOf(menuContext, true).map(item => item.control.textContent);
(menu.querySelector('ir-stack') as HTMLElement).hidden = false;
const open = choicesOf(menuContext).map(item => item.control.textContent);

// A current row that holds a link and an action.
document.body.innerHTML = '<div id="nav"><ir-row data-key="home"><ir-link><a href="/">Home</a></ir-link><ir-button><button>More</button></ir-button></ir-row></div>';
const nav = document.querySelector('#nav') as HTMLElement;
const marking = markCurrent.attach({ items: itemsOf(nav), controlOf } as never);
marking.update?.({ current: 'home' });
const link = nav.querySelector('a') as HTMLElement;
const marked = { link: link.getAttribute('aria-current'), row: nav.firstElementChild?.getAttribute('aria-current') ?? null };
marking.detach?.();
const unmarked = link.getAttribute('aria-current');

// Arrow keys on slides.
document.body.innerHTML = '<ir-overlay><div id="slides"><p data-key="a">A</p><p data-key="b">B</p></div><div id="previous"></div><div id="next"></div><input id="typed"></ir-overlay>';
const shown = document.querySelector('#slides') as HTMLElement;
const moves: unknown[] = [];
const sliding = slides.attach({
  element: shown,
  items: itemsOf(shown),
  raise: (_: string, detail: { key: string }) => void moves.push(detail.key),
  rightToLeft: () => false,
  lessMotion: () => true,
  motion: () => 0,
  time: () => 0,
} as never);
sliding.update?.({ current: 'a', playing: false, arrowkeys: true, previous: 'previous', next: 'next' });
const press = (target: Element): void => void target.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
press(document.querySelector('#next') as Element);
press(document.querySelector('#typed') as Element);

console.log(JSON.stringify({ closed, all, open, marked, unmarked, moves }));
