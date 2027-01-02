import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Seen {
  start: { placeholder: string; value: string };
  kept: { placeholder: string; value: string };
  handed: string;
  noPlaceholder: boolean;
  placeholderOption: { count: number; text: string; value: string | null; disabled: boolean; selected: string };
  withValue: { count: number; value: string };
  plainCount: number;
  widths: Record<string, boolean>;
  buttons: { plain: string[]; roomy: string[]; compact: string[] };
  fieldClasses: { text: string[]; date: string[] };
}

let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'sizes-and-fields.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('a text field takes a placeholder word and a starting value (#228)', () => {
  test('both are handed to the input', () => {
    expect(seen.start).toEqual({ placeholder: 'Ada Lovelace', value: 'Grace' });
  });

  test('what a person typed is kept when another setting changes, and a new starting value is handed over', () => {
    expect(seen.kept).toEqual({ placeholder: 'Someone', value: 'typed' });
    expect(seen.handed).toBe('Hopper');
  });

  test('with no placeholder word the input has none', () => {
    expect(seen.noPlaceholder).toBe(false);
  });
});

describe('the browser\'s own select takes a placeholder word (#228)', () => {
  test('it is a first choice with no value that cannot be picked, shown until a person picks', () => {
    expect(seen.placeholderOption).toEqual({ count: 3, text: 'Choose a size', value: '', disabled: true, selected: '' });
  });

  test('a starting value still wins, and a select with no placeholder adds no empty choice', () => {
    expect(seen.withValue).toEqual({ count: 3, value: 'm' });
    expect(seen.plainCount).toBe(1);
  });
});

describe('a field, a button or a card may stop short of its row (#228)', () => {
  test('the maxwidth step is a class on the block, reading the brand\'s step', () => {
    for (const [tag, has] of Object.entries(seen.widths)) expect({ tag, has }).toEqual({ tag, has: true });
  });
});

describe('the brand sets a button\'s height and padding, and a field\'s height (#228)', () => {
  test('a button with no density step reads the brand\'s button height and padding', () => {
    expect(seen.buttons.plain).toEqual(expect.arrayContaining(['ir:min-h-ir-button', 'ir:px-ir-button-x', 'ir:py-ir-button-y']));
    expect(seen.buttons.plain).not.toContain('ir:min-h-ir-tap');
  });

  test('a density step sets the height alone, and compact takes the brand\'s compact padding', () => {
    expect(seen.buttons.roomy).toContain('ir-density-roomy');
    expect(seen.buttons.roomy).not.toContain('ir:min-h-ir-button');
    expect(seen.buttons.compact).toEqual(expect.arrayContaining(['ir:px-ir-button-x-compact', 'ir-density-compact']));
  });

  test('a field reads the brand\'s field height, apart from the tap size', () => {
    for (const list of [seen.fieldClasses.text, seen.fieldClasses.date]) {
      expect(list).toContain('ir:min-h-ir-field');
      expect(list).not.toContain('ir:min-h-ir-tap');
    }
  });
});

describe('the brand stylesheet has a class for each new step (#228)', () => {
  const sheet = (): string => readFileSync(join(import.meta.dir, '..', '..', '..', 'generated', 'web', 'brands.css'), 'utf8');

  test('a tap step sets the button and field heights with the tap size, so one use can still be made larger or smaller', () => {
    expect(sheet()).toContain('.ir-tap-roomy{--tap-min:var(--tap-roomy);--button-height:var(--tap-roomy);--field-height:var(--tap-roomy);--disclosure-summary-height:var(--tap-roomy)}');
  });

  test('a maxwidth step caps the block at the brand\'s step, and density has a roomy step', () => {
    expect(sheet()).toContain('.ir-maxwidth-narrow{max-inline-size:var(--max-width-narrow)');
    expect(sheet()).toContain('.ir-density-roomy{min-block-size:var(--control-height-roomy)');
  });
});
