import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { find } from '../../generate/src/find.ts';
import { sharedList } from '../../generate/src/web.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');

/** What `dom/choices.dom.ts` saw. */
let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'choices.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('choices five rebuilt apps could not say (#375)', () => {
  test('a radio drawn as a card keeps a real radio, unseen, with its content above its words', () => {
    expect(seen['card']).toEqual({ label: true, dotUnseen: true, type: 'radio', checked: true, wordsLast: true, contentInLabel: true, plainUntouched: true });
  });

  test('a switch and a tick box may put the control at the end of the line, with help tied to it', () => {
    expect(seen['end']).toEqual({ switch: { wide: true, controlLast: true, words: 'Email' }, checkbox: { wide: true, controlLast: true, words: 'Texts' }, hint: 'mail-hint' });
  });

  test('a text area takes a placeholder', () => {
    expect(seen['area']).toBe('A few words');
  });

  test('columns may hold a side column of the sidebar width beside one that takes the rest', () => {
    expect(seen['columns']).toEqual(['ir:grid-cols-1', 'ir:lg:grid-cols-(--ir-split)', 'minmax(0,var(--sidebar-width)) minmax(0,1fr)']);
  });

  test('a combobox that finds nothing shows the words the site gives, and says them', () => {
    expect(seen['combobox']).toEqual({
      atStart: false,
      nothing: { shown: true, said: 'No language found', expanded: 'false' },
      found: { shown: false, said: '1 language' },
      afterLeaving: false,
    });
  });

  test('says nothing on the console', () => {
    expect(seen['errors']).toEqual([]);
  });
});

describe('find leads to them', () => {
  const list = sharedList(loadDefinition(join(ROOT, 'definition')));
  const first = (query: string): string[] => find(list, query).found.slice(0, 3).map(one => one.name);

  test.each([
    ['radio card', 'radio'],
    ['theme picker', 'radio'],
    ['settings row switch', 'switch'],
    ['no results', 'combobox'],
    ['side column', 'columns'],
    ['settings layout', 'columns'],
    ['disabled submit button', 'form'],
  ])('%s', (query, name) => {
    expect(first(query)).toContain(name);
  });
});
