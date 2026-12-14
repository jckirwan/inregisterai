import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Classes = string[];
let seen: Record<string, any>;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'overlays.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, any>;
});

const has = (list: unknown, ...names: string[]): void => {
  for (const name of names) expect(list as Classes).toContain(name);
};
const lacks = (list: unknown, ...names: string[]): void => {
  for (const name of names) expect(list as Classes).not.toContain(name);
};

describe('the overlay of a dialog: tabs back to the first (#142, 0056)', () => {
  test('with resettabs it opens on the first tab each time; without it, on the tab chosen last', () => {
    expect(seen['reopened']).toEqual({ picked: 'false,false,true', after: 'true,false,false', selected: '1' });
    expect(seen['kept']).toBe('false,true,false');
  });
});

describe('tabs: a tone for the number, room as steps per screen, and a size (#143)', () => {
  test('each step is a class on the row of tabs, per screen where given', () => {
    has(seen['tabLooks'].roomy, 'ir-gap-0', 'ir:sm:ir-gap-1', 'ir-tabpadding-2', 'ir:sm:ir-tabpadding-3', 'ir-numbergap-1', 'ir:sm:ir-numbergap-2', 'ir-numbertone-accent');
    lacks(seen['tabLooks'].roomy, 'ir:gap-ir-1');
  });

  test('left out, the row keeps the brand gap and padding', () => {
    has(seen['tabLooks'].plain, 'ir:gap-ir-1', 'ir:[&_button]:px-[var(--ir-tab-padding,var(--space-3))]');
  });

  test('a number tone on tabs that show no numbers draws nothing (the check refuses it)', () => {
    expect((seen['tabLooks'].plainToned as Classes).filter(name => name.startsWith('ir-number'))).toEqual([]);
  });

  test('the size is handed to each tab', () => {
    expect(seen['tabLooks'].sizes).toEqual(['small', 'small', 'small']);
  });
});

describe('a list: a tone for the separator (#144)', () => {
  test('an inline list colours its separator with the tone, and a list drawn one under another draws nothing for it', () => {
    has(seen['lists'].toned, 'ir-separatortone-accent', 'ir:[&>*:not(:last-child)]:after:text-[color:var(--ir-separator-tone,var(--color-muted))]');
    expect((seen['lists'].stacked as Classes).filter(name => name.includes('separatortone'))).toEqual([]);
  });
});
