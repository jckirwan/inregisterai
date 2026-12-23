import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const ROOT = join(import.meta.dir, '..', '..', '..');
const STYLES = readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8');

/** The text of one `@utility` in the stylesheet, from its name to the next `@utility`. */
function utility(name: string): string {
  const start = STYLES.indexOf(`@utility ${name} {`);
  expect(start).toBeGreaterThan(-1);
  const next = STYLES.indexOf('\n@utility ', start + 1);
  return STYLES.slice(start, next === -1 ? undefined : next);
}

type Classes = string[];
interface Seen {
  card: { plain: Classes; lift: Classes; odd: Classes; cover: Classes; arrow: Classes };
  flushCards: Record<string, Classes>;
  divider: { plain: Classes; plainLine: Classes; short: Classes; shortLine: Classes };
  rows: Record<string, Classes>;
  columns: { split: Classes; template: string; stickTop: string; fill: Classes; stepped: Classes };
  tabs: { list: Classes; plain: Classes };
  dialog: { box: Classes; parts: { classes: Classes; hidden: boolean; text: string }[]; full: Classes; bare: Classes; bareFooterHidden: boolean | null };
  drawer: Record<'spring' | 'fade' | 'none' | 'full' | 'large', Classes>;
  page: { framed: Classes; bare: Classes };
}
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'layout-surfaces.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('cards react to hover, focus and a press (#65)', () => {
  test('every card is a group, and only a card set to lift reacts itself', () => {
    expect(seen.card.plain).toContain('ir:ir-group');
    expect(seen.card.plain).not.toContain('ir:ir-card-lift');
    expect(seen.card.lift).toContain('ir:ir-card-lift');
    expect(seen.card.odd).not.toContain('ir:ir-card-lift');
  });

  test('the lift reads only brand settings, moves only for a person who has not asked for less motion, and answers focus and a press', () => {
    const lift = utility('ir-card-lift');
    for (const setting of ['--card-hover-line', '--card-hover-shadow', '--card-hover-lift', '--card-press-lift', '--motion-quick', '--motion-ease']) expect(lift).toContain(`var(${setting})`);
    expect(lift).toContain(':has(:focus-visible)');
    expect(lift).toContain(':active');
    expect(lift).toContain('@media (hover: hover)');
    // Every move sits inside the reduced-motion query.
    for (const part of lift.split('translate:').slice(1)) expect(lift.slice(0, lift.indexOf(part)).lastIndexOf('prefers-reduced-motion: no-preference')).toBeGreaterThan(-1);
    expect(lift).not.toMatch(/\d+(px|ms|s)\b/);
  });

  test('a link may cover its card, and the card keeps its other controls above the cover', () => {
    expect(seen.card.cover).toContain('ir:ir-cover');
    expect(utility('ir-cover')).toContain('inset: 0');
    expect(utility('ir-group')).toContain(':not(.ir-cover, .ir\\:ir-cover)');
  });
});

describe('a card that draws nothing does not clip what it holds (#373)', () => {
  const overflow = (name: string): string[] => (seen.flushCards[name] ?? []).filter(one => one === 'ir:overflow-hidden' || one === 'ir:ir-clip-tier');

  test('a bare card with no room of its own clips nothing, and still shrinks as it did', () => {
    for (const name of ['bare', 'bareNoShadow']) {
      expect(overflow(name)).toEqual([]);
      expect(seen.flushCards[name]).toContain('ir:min-w-0');
    }
  });

  test('a bare card that draws something still keeps to its corners: a shadow, a lift, a pick or a tone', () => {
    for (const name of ['bareShadow', 'bareLift', 'barePicked', 'bareTone', 'pickedLater']) expect(overflow(name)).toEqual(['ir:overflow-hidden']);
  });

  test("a plain card leaves it to the brand, since only the brand's settings take its edge away", () => {
    expect(overflow('plain')).toEqual(['ir:ir-clip-tier']);
    expect(seen.flushCards['plain']).toContain('ir:min-w-0');
    for (const name of ['plainShadow', 'plainLift', 'plainPicked']) expect(overflow(name)).toEqual(['ir:overflow-hidden']);
    const clip = utility('ir-clip-tier');
    expect(clip).toContain('overflow: hidden');
    expect(clip).toContain('@container style(--tier-border-width: 0px) or style(--tier-border-width: 0) or style(--color-line: transparent)');
    expect(clip).toContain('overflow: visible');
  });

  test('every other card keeps to its corners, and a card with room of its own never clipped', () => {
    for (const name of ['normal', 'dashed', 'overlay', 'menu', 'tip', 'raised']) expect(overflow(name)).toEqual(['ir:overflow-hidden']);
    expect(overflow('roomy')).toEqual([]);
  });
});

describe('parts react to their card (#66)', () => {
  test('a link and an icon take a reaction from a fixed list', () => {
    expect(seen.card.cover).toContain('ir:ir-cardhover-action');
    expect(seen.card.arrow).toContain('ir:ir-cardhover-nudge');
  });

  test('the nudge is motion from the brand, turns round right to left, and does not run for less motion', () => {
    const nudge = utility('ir-cardhover-nudge');
    expect(nudge).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(nudge).toContain('var(--motion-nudge)');
    expect(nudge).toContain(':dir(rtl)');
    expect(utility('ir-cardhover-action')).toContain('var(--color-action)');
  });
});

describe('dialog width, type size and sticky parts (#68)', () => {
  test('takes a step of the panel scale and a step of the size scale', () => {
    expect(seen.dialog.box).toContain('ir-panel-half');
    expect(seen.dialog.box).toContain('ir-size-lede');
    expect(seen.dialog.box).not.toContain('ir:text-ir-size-body');
    expect(seen.dialog.bare).toContain('ir:text-ir-size-body');
    expect(seen.dialog.bare.join(' ')).toContain('var(--panel-regular)');
  });

  test('the full step fills the screen', () => {
    expect(seen.dialog.full).toEqual(expect.arrayContaining(['ir:h-dvh', 'ir:w-full', 'ir:max-w-none', 'ir:m-0']));
  });

  test('the top and the footer stick while the body scrolls, and an empty footer stays only to hold the fade (#142)', () => {
    const [top, body, footer] = seen.dialog.parts;
    expect(top?.classes).toEqual(expect.arrayContaining(['ir:sticky', 'ir:top-0']));
    expect(body?.text).toBe('Words');
    expect(footer?.classes).toEqual(expect.arrayContaining(['ir:sticky', 'ir:bottom-0']));
    expect(footer?.hidden).toBe(false);
    expect(footer?.text).toContain('Done');
    expect(seen.dialog.bareFooterHidden).toBe(false);
  });
});

describe('tabs look and numbers (#69), on the row of the composed tabs (#174)', () => {
  test('the pills look has no rule, the underline look is the default, and numbers come from the stylesheet', () => {
    expect(seen.tabs.list).toContain('ir:ir-tabs-numbered');
    expect(seen.tabs.list).toContain('ir:[&_button[aria-selected=true]]:bg-ir-highlight');
    expect(seen.tabs.list).not.toContain('ir:border-ir-line');
    expect(seen.tabs.plain).toContain('ir:border-ir-line');
    expect(seen.tabs.plain).not.toContain('ir:ir-tabs-numbered');
    expect(utility('ir-tabs-numbered')).toContain('counter(ir-tab, decimal-leading-zero)');
  });
});

describe('drawer width and motion (#71)', () => {
  test('full fills the screen from any side, and another step sets a side drawer width', () => {
    expect(seen.drawer.full).toEqual(expect.arrayContaining(['ir:h-dvh', 'ir:w-full', 'ir:max-h-none']));
    expect(seen.drawer.large).toContain('ir-panel-large');
  });

  test('spring takes the brand spring pace, fade starts see-through in place, and none does not move', () => {
    expect(seen.drawer.spring).toEqual(expect.arrayContaining(['ir:ir-motion-drawer', 'ir:[--ir-pace:var(--motion-spring)]', 'ir:[--ir-from:100%]']));
    expect(seen.drawer.fade).toEqual(expect.arrayContaining(['ir:ir-motion-drawer', 'ir:[--ir-from-opacity:0]', 'ir:[--ir-from:0%]']));
    expect(seen.drawer.none).not.toContain('ir:ir-motion-drawer');
    expect(utility('ir-motion-drawer')).toContain('var(--ir-pace, var(--motion-ease))');
  });
});

describe('divider looks and a row that grows any item (#72)', () => {
  test('a divider is full width by default and may be a short gradient rule', () => {
    expect(seen.divider.plainLine).toEqual(['ir:ir-rule']);
    expect(seen.divider.short).toContain('ir-length-6');
    expect(seen.divider.shortLine).toEqual(['ir:ir-rule-gradient']);
    const gradient = utility('ir-rule-gradient');
    expect(gradient).toContain('var(--rule-gradient-start)');
    expect(gradient).toContain(':dir(rtl)');
  });

  test('a row grows the item it names', () => {
    expect(seen.rows['second']).toContain('ir:*:nth-2:grow');
    expect(seen.rows['third']).toContain('ir:*:nth-3:grow');
    expect(seen.rows['last']).toContain('ir:*:last:grow');
  });
});

describe('columns proportions, sticky column and a container that fills (#75)', () => {
  test('a proportion sets two columns and a column may stick below a sticky bar', () => {
    expect(seen.columns.split).toContain('ir:md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]');
    expect(seen.columns.split).toContain('ir:md:*:first:sticky');
    // The class reads the bar's height through a name set on the columns element, so a site's own class of the same name does not.
    expect(seen.columns.split).toContain('ir:md:*:first:top-(--ir-stick-top)');
    expect(seen.columns.stickTop).toBe('var(--ir-bar-top, 0px)');
    expect(seen.columns.template).toBe('');
  });

  test('a container set to fill does not step', () => {
    expect(seen.columns.fill).not.toContain('ir:container');
    expect(seen.columns.stepped).toContain('ir:container');
    expect(seen.columns.fill).toContain('ir:max-w-(--ir-breakpoint-2xl)');
  });
});

describe('the page frame (#77)', () => {
  test('full by default, and plain draws no padding, height or fill', () => {
    expect(seen.page.framed).toEqual(expect.arrayContaining(['ir:min-h-dvh', 'ir:bg-ir-surface', 'ir:ir-backdrop', 'ir:ir-page-padding', 'ir:text-ir-ink']));
    expect(seen.page.bare).toContain('ir:text-ir-ink');
    for (const name of ['ir:min-h-dvh', 'ir:bg-ir-surface', 'ir:ir-backdrop', 'ir:ir-page-padding']) expect(seen.page.bare).not.toContain(name);
  });

  test('a frame outside the fixed list is refused when the definition is read', () => {
    const sample = loadDefinition(join(ROOT, 'definition'));
    expect(sample.loadProblems.filter(problem => problem.includes('"frame"'))).toEqual([]);
  });
});

describe('the new brand settings', () => {
  test('each has a default, so every brand has a value', () => {
    const optional = JSON.parse(readFileSync(join(ROOT, 'definition', 'brands', 'optional.json'), 'utf8')) as Record<string, { default?: string }>;
    for (const name of ['--motion-spring', '--motion-nudge', '--card-hover-lift', '--card-press-lift', '--card-hover-line', '--card-hover-shadow', '--rule-gradient-start', '--rule-gradient-end', '--panel-small', '--panel-regular', '--panel-large', '--panel-half', '--panel-full']) {
      expect(optional[name]?.default).toBeDefined();
    }
  });
});

describe('a date or a time field stays inside its card on a phone (#228)', () => {
  test('the browser\'s own look is taken off, so a touch browser honours the field\'s width', () => {
    // iOS Safari draws a date or time input at its own width, past the box it is given, while it keeps the browser's
    // look (appearance auto). With none it takes the field's width like every other field.
    const picker = utility('ir-picker-icon');
    expect(picker).toContain('appearance: none');
    expect(picker).toContain('min-inline-size: 0');
  });

  test('the value is written from the start, as in a text field, where the touch browser would centre it', () => {
    expect(utility('ir-picker-icon')).toMatch(/::-webkit-date-and-time-value\s*\{[^}]*text-align: start/);
  });
});
