/**
 * What a control shows when the save its press asked for did not work (0093): what the page's data says, not what was
 * pressed. Drawn by `drawPage` with a contract layer, in a fake DOM (happy-dom). Run by `put-back.test.ts`. Prints one JSON line.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/', width: 1024, height: 768 });
const names = ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Text', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'PointerEvent', 'SubmitEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement', 'HTMLFormElement', 'HTMLButtonElement', 'SVGElement', 'DocumentFragment', 'matchMedia'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const errors: string[] = [];
console.warn = (...said: unknown[]) => void errors.push(said.map(String).join(' '));
console.error = console.warn;

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/index.ts')).defineBlocks();
const { drawPage } = await import('../../src/render/render-page.ts');
const { createContractLayer } = await import('../../src/contract/layer.ts');
const { generate } = await import('../../../generate/src/index.ts');
const { loadDefinition } = await import('@inregister/definition');

const sample = loadDefinition(join(ROOT, 'definition'));
const bundle = JSON.parse((generate(sample).find(file => file.path === 'web/definition.json')?.content as string) ?? '{}') as Record<string, unknown> & { entries: Record<string, unknown> };

const bind = (path: string): unknown => ({ $bind: path });
const save = { action: 'rows.save' };
const label = { label: 'Mark' };
/** Each control, with the setting that says whether it is on. */
const CONTROLS = { 'toggle-button': 'pressed', switch: 'checked', checkbox: 'checked' } as const;
type Control = keyof typeof CONTROLS;
const control = (use: Control, on: unknown, answer?: unknown) => ({ use, ...(on === undefined ? {} : { props: { [CONTROLS[use]]: on, name: 'mark' } }), text: label, ...(answer === undefined ? {} : { on: { change: answer } }) });
const composition = (name: string, nodes: readonly unknown[], raises = true) => ({
  name,
  level: 'block',
  kind: 'composition',
  purpose: 'Test part.',
  text: {},
  props: { on: { type: 'boolean' } },
  local: { on: { shape: { type: 'boolean' }, start: false } },
  ...(raises ? { events: { saved: { type: 'object', properties: {} } } } : {}),
  composition: [{ use: 'stack', slots: { items: nodes } }],
});
const raise = { raise: 'saved' };
const parts = (Object.keys(CONTROLS) as Control[]).flatMap(use => [
  composition(`one-${use}`, [control(use, bind('props.on'), raise)]),
  composition(`two-${use}`, [{ use: `one-${use}`, props: { on: bind('props.on') }, on: { saved: raise } }]),
  composition(`local-${use}`, [control(use, bind('local.on'), raise)]),
]);
const pageOf = (name: string, node: unknown) => ({ name, level: 'page', kind: 'composition', route: `/${name}`, purpose: 'Test page.', frame: 'plain', data: { row: { call: 'rows.list' } }, composition: [node] });
const placed = (use: string) => ({ use, props: { on: bind('data.row.on') }, on: { saved: save } });
const pages = (Object.keys(CONTROLS) as Control[]).flatMap(use => [
  pageOf(`straight-${use}`, control(use, bind('data.row.on'), save)),
  pageOf(`raised-${use}`, placed(`two-${use}`)),
  pageOf(`held-${use}`, placed(`local-${use}`)),
  pageOf(`unbound-${use}`, control(use, undefined, save)),
  pageOf(`quiet-${use}`, control(use, bind('data.row.on'))),
]);
pages.push(
  pageOf('typed-text', { use: 'text-field', props: { name: 'words', value: bind('data.row.words') }, text: label, on: { change: save } }),
  pageOf('mixed-box', { use: 'checkbox', props: { name: 'all', checked: bind('data.row.on'), mixed: bind('data.row.on') }, text: label, on: { change: save } }),
  pageOf('pair', { use: 'row', behaviours: [{ use: 'hold-together' }], slots: { items: [control('toggle-button', bind('data.row.on'), save), { use: 'button', text: { label: 'Pass' } }] } }),
);
const toggle = (path: string | undefined, answer?: unknown, on = false) => ({ use: 'toggle-button', props: { pressed: path === undefined ? on : bind(`data.row.${path}`) }, text: label, ...(answer === undefined ? {} : { on: { change: answer } }) });
const group = (items: readonly unknown[], on: object = {}) => ({ use: 'row', props: { look: 'segments' }, behaviours: [{ use: 'press-one', with: { label: 'Side' } }], slots: { items }, on });
pages.push(
  pageOf('group-change', group([toggle('on', save), toggle('off', save), toggle('off', save)])),
  pageOf('group-choose', group([toggle('on'), toggle('off'), toggle('off')], { choose: save })),
  pageOf('group-unbound', group([toggle(undefined, undefined, true), toggle(undefined)], { choose: save })),
);

// A choice: a select, a slider, three radios that share a name, and a dropdown the page draws from parts.
const CHOICES = { select: ['a', 'b', 'c'], slider: ['10', '20', '30'], radio: ['a', 'b', 'c'], listbox: ['a', 'b', 'c'] } as const;
type Choice = keyof typeof CHOICES;
const choice = (use: Choice, from: string | undefined, answer: unknown): unknown => {
  const value = from === undefined ? {} : { value: bind(from) };
  const options = CHOICES.select.map(one => ({ use: 'option', props: { value: one }, text: { label: one } }));
  const on = { change: answer };
  if (use === 'select') return { use, props: { field: 'pick', name: 'pick', ...value }, slots: { options }, on };
  if (use === 'slider') return { use, props: { field: 'pick', name: 'pick', min: 0, max: 100, step: 10, ...value }, on };
  if (use === 'listbox') return { use: 'listbox-select', props: value, text: { label: 'Pick', placeholder: 'None' }, slots: { options }, on };
  return { use: 'stack', slots: { items: CHOICES.radio.map(one => ({ use, props: { name: 'pick', value: one, ...(from === undefined ? { checked: one === 'a' } : { checked: { $bind: from, via: 'equals', args: { to: one } } }) }, text: { label: one }, on })) } };
};
const choiceParts = (Object.keys(CHOICES) as Choice[]).map(use => ({
  ...composition(`raised-${use}-part`, [choice(use, 'props.value', raise)]),
  props: { value: { type: use === 'slider' ? 'number' : 'string' } },
}));
const choicePages = (Object.keys(CHOICES) as Choice[]).flatMap(use => [
  pageOf(`choice-bound-${use}`, choice(use, 'data.row.pick', save)),
  pageOf(`choice-raised-${use}`, { use: `raised-${use}-part`, props: { value: bind('data.row.pick') }, on: { saved: save } }),
  pageOf(`choice-unbound-${use}`, choice(use, undefined, save)),
]);

const calls: { settle(fails: boolean): void }[] = [];
const client = {
  call: (_name: string, _input: unknown, init?: { signal?: AbortSignal }): Promise<unknown> =>
    new Promise((resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('Stopped.')));
      calls.push({ settle: fails => (fails ? reject(new Error('The API failed.')) : resolve({})) });
    }),
};
const layer = createContractLayer({ client: client as never, state: {}, actions: { 'rows.save': { purpose: 'Saves.', call: 'rows.save' } } as never, calls: { 'rows.save': {} } as never });
const definition = { ...bundle, entries: { ...bundle.entries, ...Object.fromEntries([...parts, ...pages, ...choiceParts, ...choicePages].map(one => [one.name, one])) } } as never;

const wait = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));
/** One page, drawn with a row that counts each time its data is read, so a walk of the page is seen. */
function draw(page: string, on: boolean, signal?: AbortSignal) {
  const target = document.createElement('div');
  document.body.append(target);
  let reads = 0;
  const row = (value: boolean) => ({
    get on() {
      reads += 1;
      return value;
    },
    off: false,
    words: 'start',
  });
  const drawn = drawPage(target, { definition, page, data: { row: row(on) }, onAction: request => layer.run({ ...request, ...(signal === undefined ? {} : { signal }) }) });
  const press = (): HTMLElement => target.querySelector('button, input') as HTMLElement;
  return {
    press,
    // What a screen reader is told: the pressed state of a button, or the real tick of a box.
    shows: (): boolean => (press().localName === 'button' ? press().getAttribute('aria-pressed') === 'true' : (press() as HTMLInputElement).checked),
    data: (value: boolean): void => drawn.loaded({ row: row(value) }, { row: 'ready' }),
    reads: () => reads,
    target,
  };
}
const end = async (index: number, fails: boolean): Promise<void> => {
  calls[index]?.settle(fails);
  await wait(10);
};

const seen: Record<string, unknown> = {};
for (const use of Object.keys(CONTROLS) as Control[]) {
  const out: Record<string, unknown> = {};
  for (const kind of ['straight', 'raised', 'held', 'unbound']) {
    for (const fails of [true, false]) {
      const one = draw(`${kind}-${use}`, false);
      await wait(5);
      const { length } = calls;
      const element = one.press();
      element.focus();
      element.click();
      const before = one.reads();
      const pressed = one.shows();
      await wait(5);
      await end(length, fails);
      out[`${kind} ${fails ? 'fails' : 'works'}`] = [pressed, one.shows()];
      if (kind === 'straight' && fails) out['same'] = { focus: document.activeElement === one.press() && one.press() === element, reads: one.reads() - before };
    }
  }
  // Pressed off from on, and it fails.
  const off = draw(`straight-${use}`, true);
  off.press().click();
  await wait(5);
  const offPressed = off.shows();
  await end(calls.length - 1, true);
  out['off'] = [offPressed, off.shows()];
  // The data changed to what was pressed while the save was out, and then the save failed.
  const moved = draw(`raised-${use}`, false);
  moved.press().click();
  await wait(5);
  moved.data(true);
  await end(calls.length - 1, true);
  out['data wins'] = moved.shows();
  moved.data(false);
  out['data after'] = moved.shows();
  const quiet = draw(`quiet-${use}`, false);
  quiet.press().click();
  await wait(10);
  out['quiet'] = quiet.shows();
  seen[use] = out;
}

// A switch is not held while it saves. An older press that fails does not undo a newer one; the newest press decides.
const fast = draw('straight-switch', false);
const first = calls.length;
fast.press().click();
await wait(5);
fast.press().click();
await wait(5);
fast.press().click();
await wait(5);
await end(first, true);
const older = fast.shows();
await end(first + 2, true);
const newest = fast.shows();
await end(first + 1, false);
// With no data to go by, it goes to the last press that worked, whichever ends first.
const loose = draw('unbound-switch', false);
const from = calls.length;
loose.press().click();
await wait(5);
loose.press().click();
await wait(5);
await end(from + 1, true);
const early = loose.shows();
await end(from, false);
seen['many'] = { older, newest, early, late: loose.shows() };

const typed = draw('typed-text', false);
const field = typed.target.querySelector('input') as HTMLInputElement;
field.value = 'half a word';
field.dispatchEvent(new Event('change', { bubbles: true }));
await wait(5);
await end(calls.length - 1, true);
seen['typed'] = field.value;

const mixed = draw('mixed-box', true);
const box = mixed.press() as HTMLInputElement;
box.click();
const settled = box.indeterminate;
await wait(5);
await end(calls.length - 1, true);
seen['mixed'] = [settled, box.indeterminate, box.checked];

// A run that is cancelled lets go of the whole group, and the star goes back.
const stop = new AbortController();
const pair = draw('pair', false, stop.signal);
await wait(5);
pair.press().click();
await wait(250);
const busy = (): boolean[] => [...pair.target.querySelectorAll('button')].map(one => one.getAttribute('aria-busy') === 'true');
const held = busy();
stop.abort();
await wait(10);
seen['cancelled'] = { held, after: busy(), shows: pair.shows() };

// A group where one is pressed at a time: a press unpresses another, so a save that failed shows both as the data says.
const groups: Record<string, unknown> = {};
for (const page of ['group-change', 'group-choose', 'group-unbound']) {
  for (const fails of [true, false]) {
    const one = draw(page, true);
    await wait(5);
    const all = (): boolean[] => [...one.target.querySelectorAll('button')].map(button => button.getAttribute('aria-pressed') === 'true');
    const at = calls.length;
    one.target.querySelectorAll('button')[1]!.click();
    await wait(5);
    const pressed = all();
    await end(at, fails);
    groups[`${page} ${fails ? 'fails' : 'works'}`] = [pressed, all()];
  }
}
// Two presses out at once: the older one failing does not undo the newer one.
const quick = draw('group-change', true);
await wait(5);
const sides = quick.target.querySelectorAll('button');
const start = calls.length;
sides[1]!.click();
await wait(5);
sides[2]!.click();
await wait(5);
await end(start, true);
const middle = [...sides].map(one => one.getAttribute('aria-pressed') === 'true');
await end(start + 1, true);
groups['two'] = [middle, [...sides].map(one => one.getAttribute('aria-pressed') === 'true')];
seen['groups'] = groups;

// What a person sees of a choice, and what a screen reader is told.
const choices: Record<string, unknown> = {};
for (const use of Object.keys(CHOICES) as Choice[]) {
  const [one, two, three] = CHOICES[use];
  const open = async (kind: string, start?: string) => {
    const target = document.createElement('div');
    // One page at a time, as in a browser: a part's id is the same on each.
    document.body.replaceChildren(target);
    const row = (pick: string | undefined) => ({ row: { pick: use === 'slider' && pick !== undefined ? Number(pick) : pick } });
    const drawn = drawPage(target, { definition, page: `choice-${kind}-${use}`, data: row(start), onAction: request => layer.run(request) });
    await wait(5);
    const pick = async (value: string): Promise<void> => {
      if (use === 'radio') (target.querySelector(`input[value="${value}"]`) as HTMLElement).click();
      else if (use === 'listbox') (target.querySelector(`ir-option[value="${value}"]`) as HTMLElement).click();
      else {
        const field = target.querySelector('select, input') as HTMLInputElement;
        field.value = value;
        field.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await wait(5);
    };
    const shows = (): string => {
      if (use === 'radio') return [...target.querySelectorAll('input')].filter(input => input.checked).map(input => input.value).join();
      if (use === 'listbox') return `${[...target.querySelectorAll('ir-option')].filter(option => option.querySelector('[aria-selected="true"]') !== null || option.getAttribute('aria-selected') === 'true').map(option => option.getAttribute('value')).join()}|${target.querySelector('[role=combobox]')?.textContent?.trim()}`;
      const field = target.querySelector('select, input') as HTMLInputElement;
      return use === 'slider' ? `${field.value}|${field.style.getPropertyValue('--ir-fill')}` : field.value;
    };
    return { pick, shows, data: (value: string) => drawn.loaded(row(value), { row: 'ready' }) };
  };
  const out: Record<string, unknown> = {};
  for (const kind of ['bound', 'raised']) {
    const it = await open(kind, one);
    const start = it.shows();
    await it.pick(two);
    const picked = it.shows();
    await end(calls.length - 1, true);
    out[`${kind} fails`] = [start !== picked, it.shows() === start];
    await it.pick(two);
    await end(calls.length - 1, false);
    out[`${kind} works`] = it.shows() === picked;
    // The data moved to a third while the next save was out, and then that save failed.
    await it.pick(one);
    it.data(three);
    await end(calls.length - 1, true);
    out[`${kind} data wins`] = it.shows().split('|')[0];
  }
  const loose = await open('unbound');
  const start = loose.shows();
  await loose.pick(two);
  await end(calls.length - 1, true);
  // A browser starts an unset slider in the middle. happy-dom starts it with no value, so the middle is written here.
  out['unbound fails'] = loose.shows() === (use === 'slider' ? '50|50%' : start);
  await loose.pick(two);
  await end(calls.length - 1, false);
  await loose.pick(three);
  await end(calls.length - 1, true);
  out['unbound goes to the last that worked'] = loose.shows().split('|')[0] === two;
  // Two picks out at once: the older one failing does not undo the newer one.
  const at = calls.length;
  await loose.pick(one);
  await loose.pick(three);
  await end(at, true);
  const older = loose.shows().split('|')[0];
  await end(at + 1, true);
  out['two'] = [older === three, loose.shows().split('|')[0] === two];
  choices[use] = out;
}
seen['choices'] = choices;

console.log(JSON.stringify({ ...seen, errors }));
process.exit(0);
