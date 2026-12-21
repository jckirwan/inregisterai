/**
 * A button that starts an action shows that it is working, in a real DOM (happy-dom).
 * Run in its own process by `motion.test.ts`. It prints one JSON line with what it saw, so the test can check it.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/elsewhere' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'KeyboardEvent', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'MutationObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
const { trackRun } = await import('../../src/blocks/runs.ts');
defineRegistered();

const pause = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/** An action that ends after a while, as the page's own listener would hand it over: its whole run, success or failure. */
function slow(on: Element, event: string, ms: number, fails = false): { readonly started: () => number } {
  let started = 0;
  on.addEventListener(event, e => {
    started += 1;
    trackRun(
      e,
      new Promise<void>((resolve, reject) => {
        setTimeout(() => (fails ? reject(new Error('no')) : resolve()), ms);
      }),
    );
  });
  return { started: () => started };
}

function make(tag: string, attributes: Readonly<Record<string, string>>, parent: Element = document.body): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

/** What a button looks like to a person and to a screen reader right now. */
function state(block: Element): { busy: string | null; disabled: string | null; ring: boolean; words: string; hidden: boolean } {
  const button = block.querySelector('button') as HTMLButtonElement;
  const words = button.querySelector('span:not([data-ir-ring])');
  return {
    busy: button.getAttribute('aria-busy'),
    disabled: button.getAttribute('aria-disabled'),
    ring: button.querySelector('[data-ir-ring]') !== null,
    words: button.textContent ?? '',
    hidden: words?.classList.contains('ir:opacity-0') ?? false,
  };
}

// ---- a slow action: nothing at first, then the spinner, then back to normal ----
const slowButton = make('button', { label: 'Save' });
const slowRun = slow(slowButton, 'press', 400);
await pause(20);
const slowInner = slowButton.querySelector('button') as HTMLButtonElement;
const slowBefore = state(slowButton);
slowInner.click();
await pause(40);
const slowEarly = state(slowButton);
await pause(200);
const slowShown = state(slowButton);
// Presses while it works do nothing.
slowInner.click();
slowInner.click();
await pause(10);
const pressesWhileWorking = slowRun.started();
await pause(300);
const slowAfter = state(slowButton);
slowInner.click();
await pause(5);
const pressesAfter = slowRun.started();
await pause(500);

// ---- an instant action never shows the spinner ----
const instantButton = make('button', { label: 'Go' });
let sawRing = false;
instantButton.addEventListener('press', e => trackRun(e, Promise.resolve()));
new MutationObserver(() => {
  if (instantButton.querySelector('[data-ir-ring]') !== null) sawRing = true;
}).observe(instantButton, { childList: true, subtree: true });
await pause(20);
(instantButton.querySelector('button') as HTMLButtonElement).click();
await pause(300);
const instant = { ...state(instantButton), sawRing };

// ---- an action that fails also clears ----
const failButton = make('button', { label: 'Fail' });
slow(failButton, 'press', 250, true);
await pause(20);
(failButton.querySelector('button') as HTMLButtonElement).click();
await pause(200);
const failShown = state(failButton);
await pause(200);
const failAfter = state(failButton);

// ---- a button with no action tied to it is untouched ----
const plain = make('button', { label: 'Plain' });
await pause(20);
(plain.querySelector('button') as HTMLButtonElement).click();
await pause(200);
const plainState = state(plain);

// ---- an icon button ----
const iconButton = make('button', { iconframe: 'padded', icon: 'search', label: 'Search' });
const iconRun = slow(iconButton, 'press', 350);
await pause(20);
const iconInner = iconButton.querySelector('button') as HTMLButtonElement;
iconInner.click();
await pause(200);
iconInner.click();
const iconShown = { busy: iconInner.getAttribute('aria-busy'), disabled: iconInner.getAttribute('aria-disabled'), ring: iconInner.querySelector('[data-ir-ring]') !== null, name: iconInner.getAttribute('aria-label'), started: iconRun.started() };
await pause(300);
const iconAfter = { busy: iconInner.getAttribute('aria-busy'), ring: iconInner.querySelector('[data-ir-ring]') !== null };

// ---- a form: its submit button shows the work, and a second send is ignored ----
const form = make('form', {});
const field = make('text-field', { name: 'who', label: 'Who' }, form);
const send = make('button', { label: 'Send', submits: 'true' }, form);
const other = make('button', { label: 'Other' }, form);
const submits = slow(form, 'submit', 400);
await pause(20);
const submitButton = send.querySelector('button') as HTMLButtonElement;
const submitEvent = (): void => {
  (form.querySelector('form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }) as unknown as Event);
};
submitEvent();
await pause(200);
const formShown = { send: state(send), other: state(other) };
submitButton.click();
submitEvent();
await pause(10);
const sentWhileWorking = submits.started();
await pause(300);
const formAfter = { send: state(send), started: submits.started() };
void field;

console.log(
  JSON.stringify({
    slow: { before: slowBefore, early: slowEarly, shown: slowShown, pressesWhileWorking, after: slowAfter, pressesAfter },
    instant,
    fail: { shown: failShown, after: failAfter },
    plain: plainState,
    icon: { shown: iconShown, after: iconAfter },
    form: { shown: formShown, sentWhileWorking, after: formAfter },
  }),
);
