/** The page `drawer-link.test.ts` loads in Chromium: overlays with links in them, and a site's router that takes the links. */
import { overlayStack } from '../../src/contract/overlays.ts';
import { defineBlocks } from '../../src/index.ts';

defineBlocks();
const stack = overlayStack();
/** `push` moves at once, `later` moves after a moment as a router that fetches first does. */
const router = new URLSearchParams(location.search).get('router') ?? 'push';

const link = (to: string): HTMLElement => {
  const made = document.createElement('ir-link');
  made.setAttribute('to', to);
  made.setAttribute('label', to);
  made.id = `to${to.replace(/[^a-z0-9]/gi, '-')}`;
  return made;
};

const overlay = (id: string, stacking: boolean, links: string[], side?: string): HTMLElement => {
  const made = document.createElement('ir-overlay');
  made.setAttribute('label', id);
  if (side !== undefined) made.setAttribute('side', side);
  made.append(...links.map(link));
  document.body.append(made);
  stack.register(id, { element: made, stacking });
  return made;
};

const shells = {
  drawer: overlay('drawer', false, ['/b', '/start/a', '#foot'], 'start'),
  dialog: overlay('dialog', true, ['/c']),
};
stack.subscribe(() => {
  for (const [id, element] of Object.entries(shells)) element.setAttribute('open', String(stack.isOpen(id)));
});

const menu = document.createElement('div');
menu.id = 'menu';
menu.popover = 'auto';
menu.append(link('/d'));
document.body.append(menu);

const looks = document.createElement('div');
looks.innerHTML = '<ir-stack surface="inverse" height="stays"><ir-text text="Words"></ir-text></ir-stack><ir-overlay surface="inverse" label="Inverse"><ir-text text="Words"></ir-text></ir-overlay><ir-spacer size="8 lg:0"></ir-spacer><ir-button label="Open chat" emphasis="text" cover="true"></ir-button>';
document.body.append(looks);

const title = document.createElement('h1');
document.body.append(title);
const draw = (): void => void (title.textContent = location.pathname);
draw();
addEventListener('popstate', draw);
addEventListener('navigate', event => {
  event.preventDefault();
  const to = (event as CustomEvent<{ to: string }>).detail.to;
  // A router does nothing for the page it is on.
  if (to === location.pathname) return;
  const move = (): void => {
    history.pushState(null, '', to);
    draw();
  };
  if (router === 'later') setTimeout(move, 80);
  else move();
});

Reflect.set(window, 'test', {
  open: (id: string) => stack.open(id),
  opened: () => stack.opened(),
  menu: () => menu.showPopover(),
  move: (to: string) => {
    history.pushState(null, '', to);
    draw();
  },
});
