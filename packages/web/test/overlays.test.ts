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

describe('a dialog: padding, corners, edge, a fade, a still head and tabs back to the first (#142)', () => {
  test('left out, the dialog keeps the card edge and corners, the brand padding, and scrolls as one with a sticky top', () => {
    const plain = seen['dialogs'].plain;
    has(plain.dialog, 'ir:ir-frame-card', 'ir:rounded-ir-card', 'ir:overflow-auto');
    has(plain.parts.top, 'ir:sticky', 'ir:top-0', 'ir:px-ir-4', 'ir:pt-ir-4', 'ir:pb-ir-3');
    has(plain.parts.body, 'ir:px-ir-4', 'ir:pb-ir-4');
  });

  test('the fade at the end is the brand setting, goes at the end, and is not drawn in forced colours, with no footer too', () => {
    const footer = seen['dialogs'].plain.parts.footer;
    has(footer, 'ir:before:h-(--dialog-fade)', 'ir:data-ir-end:before:invisible', 'ir:forced-colors:before:hidden', 'ir:h-0', 'ir:p-0!');
    expect(seen['dialogs'].plain.parts.footerHidden).toBe(false);
  });

  test('a padding step, one per screen, goes round every part, with less where two parts meet', () => {
    const { top, body, footer } = seen['dialogs'].dressed.parts;
    for (const part of [top, body, footer]) has(part, 'ir-padding-5', 'ir:md:ir-padding-6');
    has(top, 'ir:pb-ir-3!');
    has(body, 'ir:pt-0!');
    has(footer, 'ir:pt-ir-3!');
    lacks(top, 'ir:px-ir-4');
  });

  test('a corner step and a named edge take the place of the card corners and edge', () => {
    const dialog = seen['dialogs'].dressed.dialog;
    has(dialog, 'ir-round-control', 'ir:ir-frame-strong');
    lacks(dialog, 'ir:rounded-ir-card', 'ir:ir-frame-card');
  });

  test('at the full width a corner step is not drawn (the check refuses the two together)', () => {
    lacks(seen['dialogs'].fullRound, 'ir-round-card', 'ir:rounded-ir-card');
  });

  test('with scrolling body, the dialog stays still and the body is a named region that scrolls, with its own fade', () => {
    const dressed = seen['dialogs'].dressed;
    has(dressed.dialog, 'ir:overflow-hidden', 'ir:open:flex', 'ir:open:flex-col');
    lacks(dressed.dialog, 'ir:overflow-auto');
    has(dressed.parts.body, 'ir:overflow-auto', 'ir:min-h-0', 'ir:flex-1', 'ir:after:sticky', 'ir:after:h-(--dialog-fade)', 'ir:data-ir-end:after:invisible', 'ir:forced-colors:after:hidden');
    lacks(dressed.parts.top, 'ir:sticky');
    expect(dressed.region).toEqual({ role: 'region', tabIndex: 0, named: true });
  });

  test('what is in the head sits under the title, and the title takes a tone', () => {
    expect(seen['dialogs'].dressed.head).toEqual(['Under the title']);
    expect(seen['dialogs'].dressed.titleTone).toBe('accent');
  });

  test('with resettabs it opens on the first tab each time; without it, on the tab chosen last', () => {
    expect(seen['reopened']).toEqual({ picked: 'false,false,true', after: 'true,false,false', selected: '1' });
    expect(seen['kept']).toBe('false,true,false');
  });
});

describe('a drawer: padding, corners that face the page, an inverse panel with colours of its own, an icon by the title (#144)', () => {
  test('a padding step per screen takes the place of the brand padding', () => {
    has(seen['drawers'].dressed, 'ir-padding-4', 'ir:md:ir-padding-6');
    lacks(seen['drawers'].dressed, 'ir:p-ir-4');
    has(seen['drawers'].plain, 'ir:p-ir-4');
  });

  test('a corner step rounds only the corners that face the page, and left out the drawer is square', () => {
    has(seen['drawers'].dressed, 'ir-corner-card', 'ir:rounded-s-(--ir-corner)');
    has(seen['drawers'].start, 'ir-corner-card', 'ir:rounded-e-(--ir-corner)');
    expect((seen['drawers'].plain as Classes).filter(name => name.includes('corner') || name.includes('rounded'))).toEqual([]);
  });

  test('on the inverse surface, the accent, cards and edges read the brand inverse settings', () => {
    expect(seen['drawers'].swaps).toEqual({ accent: 'var(--inverse-accent)', raised: 'var(--inverse-raised)', line: 'var(--inverse-line)', surface: 'var(--inverse-panel)' });
  });

  test('an icon sits before the title, in the title tone, and goes when it is taken off', () => {
    expect(seen['drawers'].icon).toEqual({ name: 'download', tone: ['ir-tone-accent'], beforeTitle: 'ir-heading' });
    expect(seen['drawers'].plainIcon).toBe(true);
    expect(seen['iconTakenOff']).toBe(true);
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
