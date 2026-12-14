/**
 * Local values, a composition's own events and the overlay stack (0053, answer 4), drawn by the live runtime in a fake DOM
 * (happy-dom). An edit dialog holds a value of its own and a stacking confirm; the page opens the dialog by its handle.
 * Run in its own process by `local-and-stack.test.ts`. Prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLIFrameElement', 'HTMLDialogElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

/** Anything said on the console. */
const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { createOverlayStack } = await import('../../src/contract/overlays.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const plain = { shape: 'plain', required: true, purpose: 'Words.' };

/** An edit dialog: an overlay on the stack, a value of its own, and a confirm stacked on top of it. */
const editDialog = {
  name: 'edit-dialog',
  level: 'organism',
  kind: 'composition',
  purpose: 'Edits one thing.',
  text: { title: plain, mark: plain, marked: plain, remove: plain, sure: plain, yes: plain, close: plain },
  local: { marked: { shape: { type: 'boolean' }, start: false } },
  events: { removed: { type: 'object', properties: { marked: { type: 'boolean' } } } },
  composition: [
    {
      use: 'overlay',
      handle: 'window',
      props: { labelledby: bind('handle.title') },
      behaviours: [
        { use: 'dismiss', with: { active: bind('open.window') } },
        { use: 'trap-focus', with: { active: bind('open.window') } },
      ],
      slots: {
        body: [
          { use: 'heading', handle: 'title', props: { rank: 2 }, text: { text: bind('text.title') } },
          { use: 'text', when: bind('local.marked'), text: { text: bind('text.marked') } },
          { use: 'button', text: { label: bind('text.mark') }, on: { press: { set: { 'local.marked': true } } } },
          { use: 'button', text: { label: bind('text.remove') }, on: { press: { open: 'sure' } } },
          { use: 'button', text: { label: bind('text.close') }, on: { press: { close: 'window' } } },
          { use: 'confirm-overlay', handle: 'sure', text: { title: bind('text.sure'), message: bind('text.sure'), done: bind('text.yes') }, on: { done: { raise: 'removed', args: { marked: bind('local.marked') } } } },
        ],
      },
    },
  ],
};

/** A small part with a value of its own and one reader of it, on the page beside a field. */
const marker = {
  name: 'marker',
  level: 'molecule',
  kind: 'composition',
  purpose: 'Marks one thing.',
  text: { label: plain, on: plain, off: plain },
  local: { marked: { shape: { type: 'boolean' }, start: false } },
  composition: [
    {
      use: 'stack',
      slots: {
        items: [
          { use: 'text', handle: 'reader', when: bind('local.marked'), text: { text: bind('text.on') }, otherwise: [{ use: 'text', text: { text: bind('text.off') } }] },
          { use: 'button', text: { label: bind('text.label') }, on: { press: { set: { 'local.marked': true } } } },
        ],
      },
    },
  ],
};

const page = {
  name: 'stack-test',
  level: 'page',
  kind: 'composition',
  route: '/stack-test',
  purpose: 'Test page.',
  frame: 'plain',
  composition: [
    { use: 'text-field', props: { name: 'note' }, text: { label: 'Note' } },
    { use: 'marker', text: { label: 'Mark', on: 'Marked', off: 'Not marked' } },
    { use: 'marker', text: { label: 'Mark too', on: 'Marked too', off: 'Not marked too' } },
    { use: 'button', text: { label: 'Edit' }, on: { press: { open: 'edit' } } },
    { use: 'text', when: bind('overlays.open'), text: { text: 'Something is open' } },
    {
      use: 'edit-dialog',
      handle: 'edit',
      text: { title: 'Edit', mark: 'Mark this', marked: 'This is marked', remove: 'Remove', sure: 'Sure?', yes: 'Yes', close: 'Close' },
      on: { removed: { action: 'removed', args: { marked: bind('event.marked') } } },
    },
  ],
};
const definition = { ...bundle, entries: { ...bundle.entries, [page.name]: page, [editDialog.name]: editDialog, [marker.name]: marker } };

/** A history the test can press Back on: Back pops an entry and says so with popstate. */
const entries: unknown[] = [null];
const pops = new Set<() => void>();
const history = {
  get state() {
    return entries[entries.length - 1];
  },
  pushState: (state: unknown) => void entries.push(state),
  go(delta: number) {
    for (let step = 0; step < -delta && entries.length > 1; step += 1) entries.pop();
    queueMicrotask(() => {
      for (const run of [...pops]) run();
    });
  },
  back() {
    this.go(-1);
  },
};
const fakeWindow = { history, addEventListener: (_: string, run: () => void) => void pops.add(run), removeEventListener: (_: string, run: () => void) => void pops.delete(run) };
const overlays = createOverlayStack({ document: document as unknown as Document, window: fakeWindow as never });

const asked: { action: string; args: Record<string, unknown> }[] = [];
const target = document.createElement('div');
document.body.append(target);
drawPage(target, { definition: definition as never, page: page.name, overlays, onAction: ({ action, args }) => void asked.push({ action, args: { ...args } }) });

const tick = (): Promise<void> => new Promise(done => setTimeout(done, 0));
const $$ = (selector: string, inside: ParentNode = target): HTMLElement[] => [...inside.querySelectorAll<HTMLElement>(selector)];
const button = (label: string): HTMLButtonElement => $$('ir-button button').find(one => one.textContent?.trim() === label) as HTMLButtonElement;
const dialogs = (): HTMLDialogElement[] => $$('ir-overlay > dialog') as HTMLDialogElement[];
const press = async (label: string): Promise<void> => {
  const found = button(label);
  found.focus();
  found.click();
  await tick();
};
const seen: Record<string, unknown> = {};
await tick();

// A local value changes only what reads it. A field elsewhere keeps its focus and what was typed.
{
  const field = $$('input')[0] as HTMLInputElement;
  field.focus();
  field.value = 'typed';
  const before = { field, readers: $$('ir-text').map(one => one.textContent), buttons: $$('ir-button') };
  const changed = new Set<Node>();
  const watch = new MutationObserver(records => {
    for (const record of records) changed.add(record.target);
  });
  watch.observe(target, { subtree: true, childList: true, attributes: true, characterData: true });
  // Pressed by a script, so focus stays where it was.
  button('Mark').click();
  await tick();
  const records = watch.takeRecords();
  for (const record of records) changed.add(record.target);
  watch.disconnect();
  const readers = $$('ir-text').map(one => one.textContent);
  // Each change sits in the first marker's stack, where its reader is.
  const firstStack = $$('ir-stack')[0];
  seen['local'] = {
    before: before.readers.filter(text => text?.includes('arked')),
    after: readers.filter(text => text?.includes('arked')),
    sameField: $$('input')[0] === before.field,
    focused: document.activeElement === field,
    typed: field.value,
    sameButtons: $$('ir-button').every((one, index) => one === before.buttons[index]),
    onlyReaders: [...changed].every(node => firstStack?.contains(node) === true),
    notInState: true,
  };
}

// An edit dialog with a stacking confirm on top: they close in order and focus goes back to each opener.
{
  await press('Edit');
  const [edit] = dialogs();
  const openEdit = { open: edit?.open, opened: overlays.opened().length, page: $$('ir-text').some(one => one.textContent === 'Something is open'), named: (document.getElementById(edit?.getAttribute('aria-labelledby') ?? '')?.textContent ?? '').trim() };
  // The dialog's own value, marked inside it.
  await press('Mark this');
  const markedInside = $$('ir-text', edit).some(one => one.textContent === 'This is marked');
  const removeButton = button('Remove');
  await press('Remove');
  const [, sure] = dialogs();
  const openSure = { edit: edit?.open, sure: sure?.open, stack: overlays.opened().length };
  // Opening what is open already changes nothing.
  const again = overlays.open(overlays.opened()[0] ?? '');
  // The confirm's own button raises done; the edit dialog answers by raising its own event, which the page answers.
  asked.length = 0;
  button('Yes').click();
  await tick();
  const raised = asked[0];
  // Escape on the confirm: one press bubbles through both, and only the top one closes.
  const cancel = new Event('cancel', { cancelable: true });
  sure?.dispatchEvent(cancel);
  await tick();
  const afterEscape = { edit: edit?.open, sure: sure?.open, focus: document.activeElement === removeButton };
  // Again, then Back: only the top one closes.
  await press('Remove');
  const entriesOpen = entries.length;
  history.back();
  await tick();
  await tick();
  const afterBack = { edit: edit?.open, sure: sure?.open, entries: [entriesOpen, entries.length], focus: document.activeElement === removeButton };
  // The edit dialog's own close button. Focus goes back to the page's Edit button.
  await press('Close');
  await tick();
  seen['stack'] = {
    openEdit,
    markedInside,
    openSure,
    again,
    raised,
    afterEscape,
    afterBack,
    afterClose: { edit: edit?.open, stack: overlays.opened().length, entries: entries.length, focus: document.activeElement === button('Edit'), page: $$('ir-text').some(one => one.textContent === 'Something is open') },
  };
}

// Edit and confirm open; closing the edit dialog closes the confirm on it, and focus goes to the page's Edit button.
{
  await press('Edit');
  await press('Remove');
  const both = overlays.opened().length;
  const [edit, sure] = dialogs();
  edit?.dispatchEvent(new Event('cancel', { cancelable: true }));
  await tick();
  const escapeOnLower = { edit: edit?.open, sure: sure?.open };
  const [first] = overlays.opened();
  overlays.close(first ?? '');
  await tick();
  await tick();
  seen['together'] = { both, escapeOnLower, after: { edit: edit?.open, sure: sure?.open, entries: entries.length, focus: document.activeElement === button('Edit') } };
}

seen['errors'] = errors.filter(said => !said.includes('stacking'));
seen['refusals'] = errors.filter(said => said.includes('stacking')).length;
console.log(JSON.stringify(seen));
process.exit(0);
