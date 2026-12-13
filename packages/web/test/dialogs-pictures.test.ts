import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, Record<string, unknown>>;
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'dialogs-pictures.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('pictures in a hidden tab panel (#131)', () => {
  test('a picture in a hidden panel holds its address, so it neither loads nor keeps the page waiting', () => {
    const { before } = seen['hiddenPanel'] as { before: { src: string | null; held: string | null; complete: boolean }[] };
    expect(before[0]?.src).toMatch(/^\/assets\/files\//);
    expect(before[0]?.held).toBeNull();
    expect(before[1]?.src).toBeNull();
    expect(before[1]?.held).toMatch(/^\/assets\/files\//);
    expect(before[1]?.complete).toBe(true);
  });

  test('a picture drawn again while its panel is hidden is held too', () => {
    const { redrawn } = seen['hiddenPanel'] as { redrawn: { src: string | null; held: string | null } };
    expect(redrawn.src).toBeNull();
    expect(redrawn.held).toMatch(/^\/assets\/files\//);
  });

  test('when the panel opens its picture gets its address back and loads', () => {
    const { after } = seen['hiddenPanel'] as { after: { src: string | null; held: string | null }[] };
    expect(after[1]?.src).toMatch(/^\/assets\/files\//);
    expect(after[1]?.held).toBeNull();
    // A picture that was shown keeps its address when its panel is hidden again: it has loaded, so it holds nothing up.
    expect(after[0]?.src).toMatch(/^\/assets\/files\//);
  });
});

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
    expect(plain?.classes).toEqual([
      'ir:ir-frame-card', 'ir:ir-motion-backdrop', 'ir:ir-motion-dialog', 'ir:overflow-auto', 'ir:bg-ir-overlay', 'ir:p-0', 'ir:font-ir-body', 'ir:text-ir-ink', 'ir:backdrop:bg-ir-backdrop',
      'ir:m-auto', 'ir:max-h-[calc(100dvh-var(--space-5)*2)]', 'ir:w-[calc(100%-var(--space-5)*2)]', 'ir:max-w-[var(--ir-panel,var(--panel-regular))]', 'ir:rounded-ir-card', 'ir:text-ir-size-body',
    ]);
    expect(plain?.heading).toEqual([null, null, null, null]);
  });

  test('a height step makes it that tall, never taller than the screen, with the footer kept at the bottom', () => {
    const dressed = dialogs()['dressed'];
    has(dressed?.classes, 'ir-height-tall', 'ir:h-[min(var(--ir-panel-height),calc(100dvh-var(--space-5)*2))]', 'ir:open:flex', 'ir:open:flex-col');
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

describe('a drawer on a surface of its own (#130)', () => {
  const drawers = (): Record<string, Record<string, unknown>> => seen['drawers'] as never;

  test('left out, the drawer keeps the overlay surface and swaps nothing', () => {
    has(drawers()['plain']?.['classes'], 'ir:bg-ir-overlay');
    expect(drawers()['plain']?.['swaps']).toBe('');
  });

  test('inverse draws the brand inverse panel as the surface and the page surface as the words, for everything inside', () => {
    const inverse = drawers()['inverse'];
    has(inverse?.['classes'], 'ir:bg-ir-surface', 'ir-backdropblur-strong');
    lacks(inverse?.['classes'], /^ir:bg-ir-overlay$/);
    expect(inverse?.['surface']).toBe('var(--inverse-panel)');
    expect(inverse?.['text']).toBe('var(--ir-page-surface)');
    expect(inverse?.['kept']).toBe('var(--color-surface)');
    expect(inverse?.['titleCase']).toBe('upper');
  });

  test('another step is the brand surface of that name, and changing step takes the swaps away', () => {
    has(drawers()['raised'], 'ir-surface-raised');
    const back = seen['drawerBackToPage'] as unknown as { classes: Classes; text: string; kept: string };
    has(back.classes, 'ir-surface-page');
    expect([back.text, back.kept]).toEqual(['', '']);
  });
});

describe('tabs: face, case, letter spacing and a row that scrolls (#130)', () => {
  const tabs = (): Record<string, unknown> => seen['tabLooks'] as never;

  test('left out, the row wraps as before and the tabs keep the button face', () => {
    has(tabs()['plainList'], 'ir:flex-wrap');
    lacks(tabs()['plainList'], /overflow-x-auto/);
    expect(tabs()['plainFaces']).toEqual([]);
  });

  test('case and letter spacing are handed to each tab, and the face is drawn on each real tab', () => {
    expect(tabs()['buttons']).toEqual([['upper', 'wider'], ['upper', 'wider'], ['upper', 'wider']]);
    expect(tabs()['faces']).toEqual([['ir-face-code'], ['ir-face-code'], ['ir-face-code']]);
  });

  test('scroll keeps the tabs on one line that scrolls sideways, each as wide as its words', () => {
    has(tabs()['list'], 'ir:flex-nowrap', 'ir:overflow-x-auto', 'ir:[&>*]:shrink-0', 'ir:[&_button]:whitespace-nowrap');
    lacks(tabs()['list'], /^ir:flex-wrap$/);
  });
});

describe('a scroll box that fades above its end (#130)', () => {
  test('the fade is in the colour of the surface named, and left out nothing is added', () => {
    const boxes = seen['scrollBoxes'] as unknown as { fade: Classes; plain: Classes; plainEnd: boolean };
    has(boxes.fade, 'ir-fade-raised', 'ir:after:sticky', 'ir:after:from-(--ir-fade)', 'ir:data-ir-end:after:invisible');
    expect(boxes.plain).toEqual(['ir:ir-focus', 'ir:ir-frame-rule', 'ir:block', 'ir:max-h-ir-scroll', 'ir:min-w-0', 'ir:overflow-auto', 'ir:rounded-ir-card', 'ir:p-ir-3', 'ir:[scrollbar-color:var(--color-muted)_transparent]', 'ir:[scrollbar-width:thin]']);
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

describe('a lightbox: a picture that opens full size (#131)', () => {
  const lightbox = (): { before: Record<string, Record<string, unknown>>; open: Record<string, unknown>; closed: Record<string, unknown> } => seen['lightbox'] as never;

  test('the picture is drawn like the image block, with its shape and width, and a named button on its corner', () => {
    const { before } = lightbox();
    has(before['host'], 'ir:relative', 'ir-width-card');
    expect(before['thumb']?.['src']).toMatch(/^\/assets\/files\//);
    has(before['thumb']?.['classes'], 'ir-ratio-wide', 'ir-backing-raised', 'ir:w-full');
    expect(before['opener']).toEqual({ label: 'Show the picture full size', icon: 'zoom-in' });
  });

  test('the shut full view holds its picture, so it neither loads nor keeps the page waiting', () => {
    const full = lightbox().before['full'];
    expect(full?.['src']).toBeNull();
    expect(full?.['held']).toMatch(/^\/assets\/files\//);
  });

  test('the full view is a dialog named by the picture, with its own close button, on the blur step named', () => {
    const view = lightbox().before['view'];
    expect(view?.['open']).toBe(false);
    expect(view?.['labelledBy']).toBe(true);
    expect(view?.['name']).toBe('A hill under a pale sun.');
    has(view?.['classes'], 'ir-backdropblur-soft', 'ir:bg-ir-overlay');
    expect(lightbox().before['closeLabel']).toBe('Close' as never);
  });

  test('the button opens the full view and the picture loads; closing it puts focus back on the button', () => {
    expect(lightbox().open).toMatchObject({ open: true, held: null });
    expect(String(lightbox().open['src'])).toMatch(/^\/assets\/files\//);
    expect(lightbox().closed).toMatchObject({ open: false, focus: true });
  });

  test('with no open label nothing is drawn, and the lightbox says what is missing', () => {
    expect(lightbox().before['missing']).toBe('openlabel' as never);
  });
});
