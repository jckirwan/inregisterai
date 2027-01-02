import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { INVERSE_SETTINGS } from './dark-area-settings.ts';

type Seen = Record<string, Record<string, unknown>>;
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'dialogs-pictures.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

// Pictures in a hidden tab panel (#131) are proved on the composed tabs (#174): tabs-sortable.test.ts.

type Classes = string[];
const has = (list: unknown, ...names: string[]): void => {
  for (const name of names) expect(list as Classes).toContain(name);
};
const lacks = (list: unknown, pattern: RegExp): void => {
  expect((list as Classes).filter(name => pattern.test(name))).toEqual([]);
};

describe('a dialog: height, blur and the look of its title (#130)', () => {
  const dialogs = (): Record<string, { classes?: Classes; heading?: (string | null)[]; bodyGrows?: boolean }> => seen['dialogs'] as never;

  test('left out, the dialog is drawn exactly as before: no height, no blur, and the brand title', () => {
    const plain = dialogs()['plain'];
    expect([...(plain?.classes ?? [])].sort()).toEqual([
      'ir:[--ir-shadow:var(--dialog-shadow)]',
      'ir:ir-frame-card', 'ir:ir-motion-backdrop', 'ir:ir-motion-dialog', 'ir:overflow-auto', 'ir:bg-ir-overlay', 'ir:p-0', 'ir:font-ir-body', 'ir:text-ir-ink', 'ir:backdrop:bg-ir-backdrop',
      'ir:m-auto', 'ir:max-h-[calc(100dvh-var(--panel-margin)*2)]', 'ir:w-[calc(100%-var(--panel-margin)*2)]', 'ir:max-w-[var(--ir-panel,var(--panel-regular))]', 'ir:rounded-[var(--overlay-radius,var(--radius-card))]', 'ir:text-ir-size-body',
    ].sort());
    expect(plain?.heading).toEqual([null, null, null, null]);
  });

  test('a height step makes it that tall, never taller than the screen, with the footer kept at the bottom', () => {
    const dressed = dialogs()['dressed'];
    has(dressed?.classes, 'ir-height-tall', 'ir:h-[min(var(--ir-panel-height),calc(100dvh-var(--panel-margin)*2))]', 'ir:open:flex', 'ir:open:flex-col');
    expect(dressed?.bodyGrows).toBe(true);
  });

  test('a blur step blurs the page behind it, read from the brand', () => {
    has(dialogs()['dressed']?.classes, 'ir-backdropblur-soft', 'ir:ir-backdrop-blur');
  });

  test('the title takes its own size, face, case and letter spacing, and goes back to the brand when one is taken off', () => {
    expect(dialogs()['dressed']?.heading).toEqual(['code', 'upper', 'wide', 'lede']);
    expect(seen['titleFaceTakenOff']).toBeNull();
  });

  test('at the full width a height step is not drawn (the check refuses the two together)', () => {
    const full = seen['dialogs']?.['full'];
    has(full, 'ir:h-dvh', 'ir:w-full');
    lacks(full, /^ir-height-|open:flex/);
  });
});

/** The classes that point what is inside at other colours (#530). What a browser draws of them is held in drawer-link.test.ts. */
const SWAPS = /^ir:ir-(?:area|inverse|filled)$/;

describe('a drawer on a surface of its own (#130)', () => {
  const drawers = (): Record<string, Record<string, unknown>> => seen['drawers'] as never;

  test('left out, the drawer keeps the overlay surface and swaps nothing', () => {
    has(drawers()['plain']?.['classes'], 'ir:bg-ir-overlay');
    lacks(drawers()['plain']?.['classes'], SWAPS);
  });

  test('inverse draws the brand inverse panel as the surface and its own words on it, for everything inside', () => {
    const inverse = drawers()['inverse'];
    has(inverse?.['classes'], 'ir:bg-ir-surface', 'ir-backdropblur-strong', 'ir:ir-area', 'ir:ir-inverse');
    lacks(inverse?.['classes'], /^ir:bg-ir-overlay$/);
    expect([INVERSE_SETTINGS['--color-surface'], INVERSE_SETTINGS['--ir-area-fill']]).toEqual(['var(--ir-area-fill)', 'var(--inverse-panel)']);
    expect([INVERSE_SETTINGS['--color-text'], INVERSE_SETTINGS['--ir-area-words']]).toEqual(['var(--ir-area-words)', 'var(--inverse-text)']);
    expect(inverse?.['titleCase']).toBe('upper');
  });

  test('another step is the brand surface of that name, and changing step takes the swaps away', () => {
    has(drawers()['raised'], 'ir-surface-raised');
    const back = seen['drawerBackToPage'] as unknown as { classes: Classes };
    has(back.classes, 'ir-surface-page');
    has((seen['drawerBackToPage'] as unknown as { page: Classes }).page, 'ir-surface-page');
    lacks(back.classes, SWAPS);
  });
});

// The looks of the tabs (#130) are on the row of the composed tabs (#174): tabs-sortable.test.ts.

describe('a scroll box that fades above its end (#130)', () => {
  test('the fade is in the colour of the surface named, and left out nothing is added', () => {
    const boxes = seen['scrollBoxes'] as unknown as { fade: Classes; plain: Classes; plainEnd: boolean };
    has(boxes.fade, 'ir-fade-raised', 'ir:ir-fade-end');
    expect(boxes.plain).toEqual(['ir:block', 'ir:max-h-ir-scroll', 'ir:min-w-0', 'ir:overflow-auto', 'ir:[scrollbar-color:var(--color-muted)_transparent]', 'ir:[scrollbar-width:thin]', 'ir:ir-focus', 'ir:ir-frame-rule', 'ir:rounded-[var(--overlay-radius,var(--radius-card))]', 'ir:p-ir-3']);
    expect(boxes.plainEnd).toBe(false);
  });
});

describe('pictures on a backing (#131)', () => {
  test('an image takes a backing, one of the brand surfaces, and room round it from the space scale', () => {
    const images = seen['images'] as unknown as { backed: Classes; bare: Classes };
    has(images.backed, 'ir-backing-inverse', 'ir-padding-3', 'ir:box-border');
    expect(images.bare).toEqual(['ir:block', 'ir:h-auto', 'ir:max-w-full']);
  });

  test('rich text gives every picture in it one look: backing, room, corner and edge', () => {
    const rich = seen['richPictures'] as unknown as { dressed: Classes; plain: Classes };
    has(rich.dressed, 'ir-backing-raised', 'ir-padding-4', 'ir-round-card', 'ir:ir-frame-rule');
    expect(rich.plain).toEqual(['ir:block', 'ir:h-auto', 'ir:max-w-full']);
  });
});
