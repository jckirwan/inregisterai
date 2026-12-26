import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('the layer judges what an action\'s inputs must be, and says it in the page\'s words (0125)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'constraints.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  const invalid = (field: string, reason: string) => ({ status: 'invalid', field, reason, sent: 0 });
  expect(seen, run.stderr.toString()).toEqual({
    empty: { ...invalid('password', 'Fill in this field.'), shown: 'Fill in this field.' },
    cleared: '',
    short: invalid('password', 'Type at least 12 characters.'),
    differs: { ...invalid('again', 'The two passwords do not match.'), shown: 'The two passwords do not match.' },
    stale: '',
    fine: { status: 'done', field: null, reason: null, sent: 1 },
    draft: { status: 'done', field: null, reason: null, sent: 1, shown: '' },
    argued: invalid('password', 'Type at least 12 characters.'),
    set: invalid('plan', 'Fill in this field.'),
    // No words at all: the constraint is named, and nothing is set.
    setBad: invalid('plan', 'signup.unworded'),
    kept: { plan: '' },
    setGood: { status: 'done', field: null, reason: null, sent: 0 },
    now: { plan: '42' },
    // A rule the layer was not given is said, and the backend is left to check it.
    gone: { status: 'done', field: null, reason: null, sent: 1, warned: true },
    messages: { own: 'The two passwords do not match.', one: 'Type at least 1 character.', number: 'At least 1.000.', day: 'At least 9 March 2026.', missing: null },
  });
}, 60_000);

test('a slice\'s rules hold every write, and what is read back (0125)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'constraint-slices.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  const fits = { count: 7, note: 'fits' };
  expect(seen, run.stderr.toString()).toEqual({
    // What was kept does not fit, so the slice starts from its starting value.
    joined: { count: 5, note: '' },
    addressed: { query: '' },
    refused: { status: 'invalid', field: 'count', reason: 'Five or more.', after: { count: 5, note: '' }, shown: 'Five or more.' },
    set: fits,
    loaded: { status: 'failed', after: fits },
    written: fits,
    tabbed: fits,
    server: { query: '' },
    serverFits: { query: 'ab' },
    reported: true,
  });
}, 60_000);

test('clearing a visitor always wins over a rule (0125, 0060)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'constraint-clearing.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  const gone = { before: true, held: JSON.stringify([{ name: '', count: 0 }, { item: '' }]), kept: false };
  expect(seen, run.stderr.toString()).toEqual({
    // While it is not known who is there, storage is left for their answer to sort.
    paths: { signOut: gone, another: gone, unknown: { ...gone, kept: true }, refused: gone, gone, otherTab: gone, backCache: { ...gone, kept: true } },
    clearedStatus: 'done',
    clearedName: '',
    outer: { note: 'fine', mine: { item: 'newest' } },
    message: { shown: 'Too short.', after: '' },
  });
}, 60_000);

test('days: not-past and open-day, from a list or a call, and what a page shows of them (0125)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'constraint-days.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  const invalid = (reason: string) => ({ status: 'invalid', reason });
  const done = { status: 'done', reason: null };
  expect(seen, run.stderr.toString()).toEqual({
    early: done,
    past: invalid('said stay.from-today'),
    // A day from a call says its own reason, and a range never passes over one.
    closed: invalid('Painting'),
    through: invalid('Painting'),
    holiday: invalid('said stay.holiday'),
    open: done,
    asked: 1,
    sent: 2,
    bound: { days: [{ date: '2026-03-20', to: '2026-03-22', reason: 'said stay.holiday' }], today: '2026-03-09', none: null },
    drawn: '2026-03-09',
  });
}, 60_000);

test('files: their kind and size are judged before anything is sent, and no file goes into the call (0125)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'constraint-files.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  const invalid = (name: string) => ({ status: 'invalid', reason: `said ${name}`, shown: `said ${name}` });
  expect(seen, run.stderr.toString()).toEqual({
    none: invalid('cv.need'),
    many: invalid('cv.two'),
    word: invalid('cv.pdf'),
    unknown: invalid('cv.pdf'),
    big: invalid('cv.small'),
    fine: { status: 'done', reason: null, shown: '' },
    sent: [{ note: 'hi' }],
  });
}, 60_000);

test('a field-error shows a refused field’s message, tied to the field and said once (0125)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'constraint-error.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  const shown = { words: 'Fill in this field.', describedBy: 'email-error', invalid: 'true', focused: true, bubbles: 0 };
  expect(seen, run.stderr.toString()).toEqual({
    pressed: { ...shown, role: null },
    typed: { words: '', role: 'alert', describedBy: 'email-error', invalid: null, focused: true },
    entered: { ...shown, role: 'alert' },
    replaced: { ...shown, role: null },
    restored: { words: 'That address is taken.', role: 'alert', describedBy: 'email-error', invalid: 'true', focused: true },
    bare: { words: null, role: null, describedBy: null, invalid: null, focused: false, bubbles: 1 },
  });
}, 60_000);
