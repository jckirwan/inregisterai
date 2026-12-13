/**
 * Fits what a capture measured to brand settings. Pure: it reads styles.json and a base brand, and says, for each
 * setting, whether it was measured, follows another setting, or is still the base brand's. A value it cannot fit
 * to a setting is never typed in anywhere: steps.ts makes it a step on a scale, or lists it as a gap.
 */
import { LEAST_SETTINGS } from '../../../check/src/scales.ts';
import { classifyButtons } from './buttons.ts';
import type { ButtonKinds, Kind, Look } from './buttons.ts';
import { clusterValues } from './steps.ts';
import { contrast, firstFamilyOf, hex, hsl, isNeutral, pxOf, readIn, usedIn } from './styles.ts';
import type { StylesFile, Value } from './styles.ts';
import { tapSize } from './tap.ts';
import type { TapFit } from './tap.ts';

/** `added` is a step the capture added to a scale, or a step it gave the value of a value the site uses. */
export type How = 'measured' | 'follows' | 'base' | 'added';

export interface Setting {
  readonly name: string;
  readonly value: string;
  readonly how: How;
  /** Plain words: what it was measured from, or what it follows. */
  readonly from: string;
}

export interface FontDraft {
  readonly name: string;
  readonly family: string;
  readonly fallback: 'sans' | 'serif' | 'mono';
  /** Set when the site loads the font itself, so it is registered with `"loaded": "site"`. */
  readonly loadedBySite: boolean;
  /** Why the font cannot be registered, when its family is not plain letters, digits, spaces and hyphens. */
  readonly refused?: string;
}

export interface BaseBrand {
  readonly id: string;
  /** The base brand's own settings, as written. */
  readonly tokens: Readonly<Record<string, string>>;
  /** Settings a brand may leave out. A measured one is written; an unmeasured one is left to its default. */
  readonly optional: ReadonlySet<string>;
}

export interface Fit {
  readonly settings: ReadonlyMap<string, Setting>;
  readonly fonts: readonly FontDraft[];
  readonly notes: readonly string[];
  readonly buttons: ButtonKinds;
  readonly tap?: TapFit;
}

/** The brand settings of each button kind, by the prefix each of its settings starts with. */
export const KIND_PREFIX: Readonly<Record<Kind, string>> = { primary: '--button', secondary: '--button-secondary', quiet: '--button-quiet', danger: '--button-danger' };

const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const RUNNING = ['text', 'nav', 'link'];

/** The value most used by some kinds of thing, among those that pass `keep`. */
function most(values: readonly Value[], kinds: readonly string[], keep: (v: Value) => boolean = () => true): Value | undefined {
  return [...values].filter(v => usedIn(v, kinds) > 0 && keep(v)).sort((a, b) => usedIn(b, kinds) - usedIn(a, kinds) || a.value.localeCompare(b.value))[0];
}

/** The value the most characters are drawn in, for the settings of running text. */
function mostRead(values: readonly Value[], kinds: readonly string[], keep: (v: Value) => boolean = () => true): Value | undefined {
  return [...values].filter(v => usedIn(v, kinds) > 0 && keep(v)).sort((a, b) => readIn(b, kinds) - readIn(a, kinds) || usedIn(b, kinds) - usedIn(a, kinds) || a.value.localeCompare(b.value))[0];
}

const uses = (v: Value, kinds: readonly string[]): string => `${usedIn(v, kinds)} use${usedIn(v, kinds) === 1 ? '' : 's'}`;
const pxText = (n: number): string => `${Math.round(n * 100) / 100}px`;

export { firstFamilyOf };

function fallbackOf(stack: string): FontDraft['fallback'] {
  if (/\bmonospace\b|ui-monospace/.test(stack)) return 'mono';
  if (/(^|,)\s*(ui-)?serif\b/.test(stack)) return 'serif';
  return 'sans';
}

const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'math', 'emoji', '-apple-system', 'blinkmacsystemfont']);

/** The order a role colour is looked for in the base brand, to know what each raw palette value is for. */
const ROLES = ['--color-surface', '--color-text', '--color-action', '--color-muted', '--color-line', '--color-danger', '--color-secondary', '--color-accent'];

export function fitBrand(styles: StylesFile, base: BaseBrand, fontsLoaded: ReadonlySet<string>): Fit {
  const settings = new Map<string, Setting>();
  const notes: string[] = [];
  const measure = (name: string, value: string, from: string): void => {
    settings.set(name, { name, value, how: 'measured', from });
  };
  const { text, background, border } = styles.colours;
  const t = styles.type;

  // Colour.
  const page = most(background, ['page']);
  const surface = page?.value ?? '#ffffff';
  if (page !== undefined) measure('--color-surface', surface, `the page background (${page.examples[0] ?? 'body'})`);
  else {
    measure('--color-surface', surface, 'the page sets no background, so it is drawn on the browser white');
    notes.push('The page sets no background colour of its own, so the draft uses white, which is what the browser draws.');
  }
  const ink = mostRead(text, ['text', ...HEADINGS], v => v.value !== surface);
  if (ink !== undefined) measure('--color-text', ink.value, `the most used colour of running text (${uses(ink, ['text', ...HEADINGS])})`);
  const inkContrast = ink === undefined ? 21 : (contrast(ink.value, surface) ?? 21);
  const quieter = [...text]
    .filter(v => v.value !== ink?.value && v.value !== surface && isNeutral(v.value) && usedIn(v, ['text', 'nav']) > 0 && (contrast(v.value, surface) ?? 21) < inkContrast)
    .sort((a, b) => usedIn(b, ['text', 'nav']) - usedIn(a, ['text', 'nav']))
    .slice(0, 2)
    .sort((a, b) => (contrast(a.value, surface) ?? 0) - (contrast(b.value, surface) ?? 0));
  if (quieter[0] !== undefined) measure('--color-muted', quieter[0].value, `the quietest grey of running text (${uses(quieter[0], ['text', 'nav'])})`);
  if (quieter[1] !== undefined) measure('--color-secondary', quieter[1].value, `a grey of running text between the body colour and the muted one (${uses(quieter[1], ['text', 'nav'])})`);

  // The action colour: the colour of links and the fill of buttons, whichever is used most.
  const scored = new Map<string, number>();
  for (const v of text) if (!isNeutral(v.value)) scored.set(v.value, (scored.get(v.value) ?? 0) + usedIn(v, ['link']));
  for (const v of background) if (!isNeutral(v.value)) scored.set(v.value, (scored.get(v.value) ?? 0) + usedIn(v, ['button']));
  const action = [...scored].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (action !== undefined) measure('--color-action', action[0], `the colour of links and the fill of buttons (${action[1]} uses)`);
  const accent = [...text, ...background, ...border]
    .filter(v => !isNeutral(v.value) && v.value !== action?.[0] && hueGap(v.value, action?.[0]) > 30 && v.count >= 2)
    .sort((a, b) => b.count - a.count)[0];
  if (accent !== undefined && action !== undefined) measure('--color-accent', accent.value, `a second colour with its own hue (${accent.count} uses)`);

  const line = most(border, ['text', 'card', 'nav', 'page', 'image', ...HEADINGS]);
  if (line !== undefined) measure('--color-line', line.value, `the most used edge colour (${line.count} uses)`);

  // States: the action colour under a pointer.
  if (action !== undefined) {
    const hover = styles.states.flatMap(s => {
      if (s.kind === 'button' && s.hover['background-color'] !== undefined && hex(s.hover['background-color'][0]) === action[0]) return [hex(s.hover['background-color'][1])];
      if (s.kind === 'link' && s.hover.color !== undefined && hex(s.hover.color[0]) === action[0]) return [hex(s.hover.color[1])];
      return [];
    });
    const top = mode(hover);
    if (top !== undefined) measure('--color-action-hover', top, 'the fill or colour of an action-coloured button or link under the pointer');
  }

  // Raised surfaces, cards and fields.
  const cardFill = most(background, ['card'], v => v.value !== surface);
  if (cardFill !== undefined) measure('--color-raised', cardFill.value, `the fill of cards (${uses(cardFill, ['card'])})`);
  const hasCards = [...background, ...border, ...styles.shadows, ...styles.radius.values].some(v => usedIn(v, ['card']) > 0);
  if (hasCards) {
    const side = most(styles.borderWidths.all, ['card']);
    const topWidth = most(styles.borderWidths.top, ['card']);
    measure('--card-border-width', side?.value ?? '0px', side === undefined ? 'cards draw no side edge' : `the side edge of cards (${uses(side, ['card'])})`);
    measure('--card-top-width', topWidth?.value ?? '0px', topWidth === undefined ? 'cards draw no top edge' : `the top edge of cards (${uses(topWidth, ['card'])})`);
    const cardLine = most(border, ['card']);
    if (cardLine !== undefined) measure('--card-top-color', cardLine.value, `the edge colour of cards (${uses(cardLine, ['card'])})`);
    const shadow = most(styles.shadows, ['card']);
    measure('--card-shadow', shadow?.value ?? 'none', shadow === undefined ? 'cards draw no shadow' : `the shadow of cards (${uses(shadow, ['card'])})`);
    const radius = most(styles.radius.values, ['card']);
    measure('--radius-card', radius?.value ?? '0px', radius === undefined ? 'cards have square corners' : `the corners of cards (${uses(radius, ['card'])})`);
    const lift = mode(styles.states.filter(s => s.kind === 'card').flatMap(s => liftOf(s.hover.transform?.[1])));
    if (lift !== undefined) measure('--card-hover-lift', lift, 'how far a card rises under the pointer');
    const hoverShadow = mode(styles.states.filter(s => s.kind === 'card' && s.hover['box-shadow'] !== undefined).map(s => s.hover['box-shadow']?.[1] ?? ''));
    if (hoverShadow !== undefined) measure('--card-hover-shadow', hoverShadow, 'the shadow of a card under the pointer');
    const hoverLine = mode(styles.states.filter(s => s.kind === 'card' && s.hover['border-top-color'] !== undefined).map(s => hex(s.hover['border-top-color']?.[1] ?? '')));
    if (hoverLine !== undefined) measure('--card-hover-line', hoverLine, 'the edge colour of a card under the pointer');
  }
  const fieldFill = most(background, ['field']);
  if (fieldFill !== undefined) measure('--field-surface', fieldFill.value, `the fill of fields (${uses(fieldFill, ['field'])})`);
  const fieldLine = most(border, ['field']);
  if (fieldLine !== undefined) measure('--field-line', fieldLine.value, `the edge colour of fields (${uses(fieldLine, ['field'])})`);
  const fieldWidth = most([...styles.borderWidths.all, ...styles.borderWidths.top], ['field']);
  if (fieldWidth !== undefined) measure('--field-border-width', fieldWidth.value, `the edge of fields (${uses(fieldWidth, ['field'])})`);

  // Buttons: each kind's settings come from the most frequent look of that kind.
  const kinds = classifyButtons(styles.buttons, action?.[0]);
  const kindLook = (kind: Kind): { look: Look; count: number; of: number } | undefined => {
    const k = kinds.kinds.find(x => x.kind === kind);
    return k?.look === undefined ? undefined : { look: k.look, count: k.lookCount, of: k.count };
  };
  const buttonFill = most(background, ['button']);
  const hasButtons = [...text, ...t.sizes].some(v => usedIn(v, ['button']) > 0);
  if (buttonFill !== undefined) measure('--button-surface', buttonFill.value, `the fill of buttons (${uses(buttonFill, ['button'])})`);
  if (hasButtons) {
    const words = most(text, ['button'], v => v.value !== buttonFill?.value);
    if (words !== undefined && buttonFill !== undefined) measure('--button-text', words.value, `the words of buttons (${uses(words, ['button'])})`);
    const edge = most([...styles.borderWidths.all, ...styles.borderWidths.top], ['button']);
    measure('--button-border-width', edge?.value ?? '0px', edge === undefined ? 'buttons draw no edge' : `the edge of buttons (${uses(edge, ['button'])})`);
    const edgeColour = most(border, ['button']);
    if (edgeColour !== undefined) measure('--button-border-color', edgeColour.value, `the edge colour of buttons (${uses(edgeColour, ['button'])})`);
    else if (buttonFill !== undefined) settings.set('--button-border-color', { name: '--button-border-color', value: 'var(--button-surface)', how: 'follows', from: 'buttons draw no edge, so the edge is the fill' });
    const shadow = most(styles.shadows, ['button']);
    measure('--button-shadow', shadow?.value ?? 'none', shadow === undefined ? 'buttons draw no shadow' : `the shadow of buttons (${uses(shadow, ['button'])})`);
    const caseOf = most(t.transforms, ['button']);
    if (caseOf !== undefined) measure('--button-case', caseOf.value, `the case of button words (${uses(caseOf, ['button'])})`);
    const track = most(t.letterSpacing, ['button']);
    if (track !== undefined) measure('--button-tracking', track.value === '0em' ? '0' : track.value, `the letter spacing of button words (${uses(track, ['button'])})`);
    const weight = most(t.weights, ['button']);
    if (weight !== undefined) measure('--button-weight', weight.value, `the weight of button words (${uses(weight, ['button'])})`);
    const size = most(t.sizes, ['button']);
    if (size !== undefined) measure('--button-size', size.value, `the size of button words (${uses(size, ['button'])})`);
  }
  for (const kind of ['primary', 'secondary', 'quiet', 'danger'] as const) {
    const seen = kindLook(kind);
    if (seen === undefined) continue;
    const prefix = KIND_PREFIX[kind];
    const { look } = seen;
    const said = `the most frequent look of the ${kind} buttons (${seen.count} of ${seen.of})`;
    const set = (suffix: string, value: string, what: string): void => measure(`${prefix}${suffix}`, value, `${what} of ${said}`);
    const follow = (suffix: string, value: string, why: string): void => {
      settings.set(`${prefix}${suffix}`, { name: `${prefix}${suffix}`, value, how: 'follows', from: why });
    };
    // A kind with no fill of its own shows what is behind it: the page colour, when that is what is behind it.
    if (look.fill !== 'none') set('-surface', look.fill, 'the fill');
    else if (look.behind === surface) follow('-surface', 'var(--color-surface)', `${kind} buttons have no fill, so they show the page colour`);
    else set('-surface', look.behind, `what shows behind, as they have no fill,`);
    set('-text', look.text, 'the words');
    if (look.edge !== 'none') set('-border-color', look.edge, 'the edge');
    else follow('-border-color', `var(${prefix}-surface)`, `${kind} buttons draw no edge, so the edge is the fill`);
    if (kind === 'primary') measure('--button-border-width', look.edgeWidth, `the edge of ${said}`);
    // A quiet button drawn as words alone, with no padding to its sides, is the text step of emphasis too.
    if (kind === 'quiet' && look.bare) {
      if (look.fill === 'none' && look.behind === surface) settings.set('--button-bare-surface', { name: '--button-bare-surface', value: 'var(--color-surface)', how: 'follows', from: 'quiet buttons drawn as words alone show the page colour' });
      measure('--button-bare-text', look.text, `the words of ${said}, drawn as words alone`);
      settings.set('--button-bare-border-color', { name: '--button-bare-border-color', value: 'var(--button-bare-surface)', how: 'follows', from: 'a text button draws no edge' });
    }
  }
  const controlRadius = most(styles.radius.values, ['button', 'field']);
  if (controlRadius !== undefined) measure('--radius-control', controlRadius.value, `the corners of buttons and fields (${uses(controlRadius, ['button', 'field'])})`);
  else if (hasButtons) measure('--radius-control', '0px', 'buttons and fields have square corners');
  const round = styles.radius.values.find(v => usedIn(v, ['image']) > 0 && /50%|9999|999px/.test(v.value));
  if (round !== undefined) measure('--radius-avatar', '9999px', `round pictures (${uses(round, ['image'])})`);
  // The tap size: the height most controls share, never the smallest, never under the check's floor.
  const floor = LEAST_SETTINGS['--tap-min']?.pixels ?? 0;
  const tap = tapSize(
    styles.controls,
    kinds.buttons.filter(b => b.kind === 'primary').map(b => b.height),
    floor,
  );
  if (tap !== undefined) {
    measure('--tap-min', pxText(tap.value), tap.from);
    settings.set('--control-height', { name: '--control-height', value: 'var(--tap-min)', how: 'follows', from: 'a regular control is the tap size tall, the height most controls share' });
    notes.push(...tap.notes);
  } else {
    const heights = styles.controlHeights.map(v => pxOf(v.value)).filter((n): n is number => n !== undefined && n > 0);
    const usual = most(styles.controlHeights, ['button', 'field']);
    if (heights.length > 0 && usual !== undefined) {
      measure('--tap-min', pxText(Math.max(floor, pxOf(usual.value) ?? floor)), `the most used height of buttons and fields (${uses(usual, ['button', 'field'])})`);
      settings.set('--control-height', { name: '--control-height', value: 'var(--tap-min)', how: 'follows', from: 'a regular control is the tap size tall' });
    }
  }

  // Type.
  const bodyFamily = mostRead(t.families, RUNNING);
  if (bodyFamily !== undefined) measure('--font-body', bodyFamily.value, `the font of running text (${uses(bodyFamily, RUNNING)})`);
  const headFamily = most(t.families, HEADINGS);
  if (headFamily !== undefined) measure('--font-heading', headFamily.value, `the font of headings (${uses(headFamily, HEADINGS)})`);
  else if (bodyFamily !== undefined) settings.set('--font-heading', { name: '--font-heading', value: 'var(--font-body)', how: 'follows', from: 'no heading was seen, so headings use the body font' });
  const displayFamily = most(t.families, ['h1']);
  if (displayFamily !== undefined && headFamily !== undefined && displayFamily.value !== headFamily.value) measure('--font-display', displayFamily.value, `the font of the page title (${uses(displayFamily, ['h1'])})`);

  const sizeOf = (kinds: readonly string[], keep?: (px: number) => boolean): Value | undefined => most(t.sizes, kinds, v => keep === undefined || keep(pxOf(v.value) ?? 0));
  const body = mostRead(t.sizes, ['text']) ?? mostRead(t.sizes, RUNNING);
  const bodyPx = body === undefined ? undefined : pxOf(body.value);
  if (body !== undefined) measure('--text-body', body.value, `the most used size of running text (${uses(body, RUNNING)})`);
  if (bodyPx !== undefined) {
    const small = sizeOf([...RUNNING, 'button', 'field'], px => px < bodyPx);
    if (small !== undefined) measure('--text-small', small.value, `the most used size smaller than body text (${uses(small, [...RUNNING, 'button', 'field'])})`);
  }
  const heading = sizeOf(['h2']) ?? sizeOf(['h1']);
  const headingPx = heading === undefined ? undefined : pxOf(heading.value);
  if (heading !== undefined) measure('--heading-size', heading.value, `the most used size of ${usedIn(heading, ['h2']) > 0 ? 'rank 2' : 'rank 1'} headings`);
  const display = sizeOf(['h1'], px => headingPx !== undefined && px > headingPx);
  if (display !== undefined) measure('--display-size', display.value, `the size of rank 1 headings (${uses(display, ['h1'])})`);
  const title = sizeOf(['h3'], px => bodyPx !== undefined && headingPx !== undefined && px > bodyPx && px < headingPx);
  if (title !== undefined) measure('--text-title', title.value, `the size of rank 3 headings (${uses(title, ['h3'])})`);
  // Lede and title keep the brand's defaults unless measured: a third over body, and 0.85 of the heading. The check holds the
  // size steps in order (IR510), so where the page's headings sit close to its body text those defaults would cross. Then
  // lede follows body, and an unmeasured title follows the heading, so the steps still grow.
  if (bodyPx !== undefined && headingPx !== undefined) {
    const titlePx = title === undefined ? headingPx * 0.85 : pxOf(title.value);
    if (titlePx !== undefined && bodyPx * 1.35 > titlePx) settings.set('--text-lede', { name: '--text-lede', value: 'var(--text-body)', how: 'follows', from: 'the headings are close to body size, so a lede is body size and the size steps still grow' });
    if (title === undefined && headingPx * 0.85 < bodyPx) settings.set('--text-title', { name: '--text-title', value: 'var(--heading-size)', how: 'follows', from: 'no rank 3 heading was seen and the headings are close to body size, so the title step is the heading size' });
  }
  const headWeight = most(t.weights, ['h1', 'h2', 'h3']);
  if (headWeight !== undefined) measure('--heading-weight', headWeight.value, `the weight of headings (${uses(headWeight, ['h1', 'h2', 'h3'])})`);
  const headCase = most(t.transforms, HEADINGS);
  if (headCase !== undefined) measure('--heading-case', headCase.value, `the case of headings (${uses(headCase, HEADINGS)})`);
  const headTrack = most(t.letterSpacing, HEADINGS);
  if (headTrack !== undefined) measure('--heading-tracking', headTrack.value === '0em' ? '0' : headTrack.value, `the letter spacing of headings (${uses(headTrack, HEADINGS)})`);
  const headStyle = most(t.styles, HEADINGS);
  if (headStyle !== undefined && (headStyle.value === 'normal' || headStyle.value === 'italic')) measure('--heading-style', headStyle.value, `the style of headings (${uses(headStyle, HEADINGS)})`);

  // Weights: running text is regular; the rest fall into medium, bold and heavy by number.
  const regular = mostRead(t.weights, RUNNING);
  if (regular !== undefined) measure('--weight-regular', regular.value, `the weight of running text (${uses(regular, RUNNING)})`);
  const band = (name: string, lo: number, hi: number): void => {
    const pick = [...t.weights].filter(v => Number(v.value) >= lo && Number(v.value) <= hi && v.value !== regular?.value).sort((a, b) => b.count - a.count)[0];
    if (pick !== undefined) measure(name, pick.value, `the most used weight from ${lo} to ${hi} (${pick.count} uses)`);
  };
  band('--weight-medium', 500, 599);
  band('--weight-bold', 600, 799);
  band('--weight-heavy', 800, 1000);

  // Leading and tracking, as plain numbers and em.
  const ratio = (v: Value | undefined): number | undefined => (v === undefined || v.value === 'normal' ? undefined : Number(v.value));
  const leading = t.lineHeights.filter(v => v.value !== 'normal');
  const normal = mostRead(leading, ['text']);
  const normalN = ratio(normal);
  if (normal !== undefined && normalN !== undefined) {
    measure('--leading-normal', normal.value, `the line height of running text (${uses(normal, ['text'])})`);
    const tight = most(leading, ['h1', 'h2'], v => Number(v.value) < normalN);
    const tightN = ratio(tight);
    if (tight !== undefined) measure('--leading-tight', tight.value, `the line height of large headings (${uses(tight, ['h1', 'h2'])})`);
    const snug = most(leading, ['h3', 'h4', 'h5', 'h6', 'text', 'link', 'button', 'nav'], v => Number(v.value) < normalN && (tightN === undefined || Number(v.value) > tightN));
    if (snug !== undefined) measure('--leading-snug', snug.value, `a line height between headings and running text (${snug.count} uses)`);
    const loose = [...leading].filter(v => Number(v.value) > normalN).sort((a, b) => b.count - a.count)[0];
    if (loose !== undefined) measure('--leading-loose', loose.value, `the most used line height looser than running text (${loose.count} uses)`);
  }
  const em = (v: Value): number => Number.parseFloat(v.value);
  const zero = mostRead(t.letterSpacing, RUNNING);
  if (zero !== undefined) measure('--tracking-normal', em(zero) === 0 ? '0em' : zero.value, `the letter spacing of running text (${uses(zero, RUNNING)})`);
  const tighter = [...t.letterSpacing].filter(v => em(v) < (zero === undefined ? 0 : em(zero))).sort((a, b) => b.count - a.count)[0];
  if (tighter !== undefined) measure('--tracking-tight', tighter.value, `the most used letter spacing tighter than running text (${tighter.count} uses)`);
  const wider = [...t.letterSpacing].filter(v => em(v) > (zero === undefined ? 0 : em(zero))).sort((a, b) => em(a) - em(b));
  if (wider[0] !== undefined) measure('--tracking-wide', wider[0].value, `the smallest letter spacing wider than running text (${wider[0].count} uses)`);
  const widest = wider.at(-1);
  if (widest !== undefined && widest !== wider[0]) measure('--tracking-wider', widest.value, `the widest letter spacing (${widest.count} uses)`);

  // Space: every length on the site's unit, near lengths folded together, smallest first. The eight smallest are steps
  // 1 to 8; steps.ts adds the rest above them as steps 9 and up, so every length on the unit is a step. A length off
  // the unit is held by a step near it, added above the top, or listed.
  const unitWords = styles.space.scale.unit === null ? '' : ` on the ${styles.space.scale.unit}px unit`;
  const picked = clusterValues(
    styles.space.scale.steps.filter(s => s.px > 0).map(s => ({ value: pxText(s.px), count: s.count, in: {}, examples: [] })),
    'length',
  )
    .sort((a, b) => (a.n ?? 0) - (b.n ?? 0))
    .slice(0, 8);
  picked.forEach((s, i) => measure(`--space-${i + 1}`, s.value, `the ${ordinal(i + 1)} smallest space length the site uses${unitWords} (${s.count} uses${s.members.length > 1 ? `, with ${s.members.slice(1).map(m => m.value).join(', ')} folded in` : ''})`));
  for (let i = picked.length + 1; picked.length > 0 && i <= 8; i++) {
    settings.set(`--space-${i}`, { name: `--space-${i}`, value: `var(--space-${i - 1})`, how: 'follows', from: `the site uses fewer than eight space lengths, so step ${i} is step ${i - 1}` });
  }

  // Colour scheme.
  const lightness = hsl(surface)?.lightness;
  if (lightness !== undefined) measure('--color-scheme', lightness < 0.35 ? 'dark' : 'light', 'how light the page background is');

  // Settings the base brand points at a raw value that some role colour also points at now follow that role.
  const roleOf = new Map<string, string>();
  for (const role of ROLES) {
    const raw = base.tokens[role];
    if (raw !== undefined && /^var\(--palette-[\w-]+\)$/.test(raw.trim()) && !roleOf.has(raw.trim())) roleOf.set(raw.trim(), role);
  }
  for (const [name, value] of Object.entries(base.tokens)) {
    if (name.startsWith('--palette-') || settings.has(name) || base.optional.has(name)) continue;
    // A raw value the base brand also uses for a role colour the site has now is swapped for that role, even inside a longer value such as a ring.
    const roles: string[] = [];
    const swapped = value.replace(/var\(\s*(--palette-[\w-]+)\s*\)/g, (whole, raw: string) => {
      const role = roleOf.get(`var(${raw})`);
      if (role === undefined || role === name || !settings.has(role)) return whole;
      roles.push(role.replace('--color-', ''));
      return `var(${role})`;
    });
    if (swapped !== value) settings.set(name, { name, value: swapped, how: 'follows', from: `the base brand draws it in the ${[...new Set(roles)].join(' and ')} colour` });
    else if (/^var\(--[\w-]+\)$/.test(value.trim()) && !value.includes('--palette-')) settings.set(name, { name, value, how: 'follows', from: 'as in the base brand' });
    else settings.set(name, { name, value, how: 'base', from: `not seen on the site; the base brand's value` });
  }

  // Fonts the brand names: the site's own, registered with "loaded": "site", or system fonts.
  const fonts: FontDraft[] = [];
  const loaded = new Set([...fontsLoaded].map(f => f.toLowerCase()));
  for (const name of ['--font-body', '--font-heading', '--font-display']) {
    const s = settings.get(name);
    if (s === undefined || s.how !== 'measured') continue;
    const family = firstFamilyOf(s.value);
    if (family === '' || GENERIC.has(family.toLowerCase()) || fonts.some(f => f.family === family)) continue;
    const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const plain = /^[A-Za-z0-9 -]+$/.test(family) && slug !== '';
    fonts.push({
      name: slug || 'font',
      family,
      fallback: fallbackOf(s.value),
      loadedBySite: loaded.has(family.toLowerCase()),
      ...(plain ? {} : { refused: 'its family holds characters other than letters, digits, spaces and hyphens, as a font loader that renames families writes' }),
    });
  }
  return { settings, fonts, notes, buttons: kinds, ...(tap === undefined ? {} : { tap }) };
}

function ordinal(n: number): string {
  return ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n - 1] ?? `${n}th`;
}

function mode(values: readonly string[]): string | undefined {
  const counts = new Map<string, number>();
  for (const v of values) if (v !== '') counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}

/** How far a transform moves a thing up, as a length, from `matrix(1, 0, 0, 1, 0, -4)` or `translateY(-4px)`. */
function liftOf(transform: string | undefined): string[] {
  if (transform === undefined) return [];
  const matrix = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  const y = matrix !== null ? Number(matrix[1]?.split(',')[5]) : Number(/translateY\((-?[\d.]+)px\)/.exec(transform)?.[1]);
  return Number.isFinite(y) && y < 0 ? [pxText(-y)] : [];
}

function hueGap(a: string, b: string | undefined): number {
  if (b === undefined) return 360;
  const x = hsl(a)?.hue ?? 0;
  const y = hsl(b)?.hue ?? 0;
  const d = Math.abs(x - y) % 360;
  return d > 180 ? 360 - d : d;
}
