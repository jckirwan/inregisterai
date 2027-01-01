import { BREAKPOINTS, BREAKPOINT_NAMES, type Breakpoint } from './responsive.ts';

/**
 * Where each screen step starts (0220). A site may say it once, as `screens` in `inregister.json`, for the steps `sm` to `2xl`.
 * No step is added and no use of one changes. This file is read by the check, by `generate`, by the registry and by the web
 * runtime, so all of them read the same widths. It reads no file, so a page can load it.
 */
export type ScreenWidths = Readonly<Record<Breakpoint, number>>;

/** Rem only, so a reader who zooms the words moves the steps with them (WCAG 2.2, 1.4.4 and 1.4.10). */
const WIDTH = /^([0-9]{1,3}(?:\.[0-9]{1,4})?)rem$/;

/** The smallest step starts above 320px, the width a page must reflow at (1.4.10). In rem, at the browser's 16px. */
const LEAST = 20;

/** One thing wrong with `screens`: which step, what, and what to write instead. The check gives each its code. */
export interface ScreensProblem {
  readonly kind: 'shape' | 'width' | 'order';
  readonly step: string | undefined;
  readonly message: string;
  readonly fix: string;
}

const objectOf = (said: unknown): Readonly<Record<string, unknown>> | undefined => (typeof said === 'object' && said !== null && !Array.isArray(said) ? (said as Readonly<Record<string, unknown>>) : undefined);

/** The width a text names, in rem, when it is one a step may start at. */
function remOf(text: unknown): number | undefined {
  const found = typeof text === 'string' ? WIDTH.exec(text) : null;
  const rem = found === null ? NaN : Number(found[1]);
  return rem > LEAST ? rem : undefined;
}

export function screensProblems(said: unknown): ScreensProblem[] {
  if (said === undefined) return [];
  const own = objectOf(said);
  const names = BREAKPOINT_NAMES.join(', ');
  if (own === undefined) return [{ kind: 'shape', step: undefined, message: '"screens" is not a list of screen steps and widths.', fix: 'Write it like { "md": "56rem", "lg": "75rem" }.' }];
  const out: ScreensProblem[] = [];
  for (const [step, width] of Object.entries(own)) {
    if (!Object.hasOwn(BREAKPOINTS, step)) out.push({ kind: 'shape', step, message: `"${step}" is not a screen step.`, fix: `The steps are ${names}. A site moves them and adds none.` });
    else if (remOf(width) === undefined) out.push({ kind: 'width', step, message: `${JSON.stringify(width)} is not a width the "${step}" step can start at.`, fix: `Write a width in rem above ${LEAST}rem, such as "${BREAKPOINTS[step as Breakpoint]}rem".` });
  }
  if (out.length > 0) return out;
  let before: { step: Breakpoint; rem: number } | undefined;
  for (const step of BREAKPOINT_NAMES) {
    const rem = Object.hasOwn(own, step) ? (remOf(own[step]) ?? BREAKPOINTS[step]) : BREAKPOINTS[step];
    if (before !== undefined && rem <= before.rem) {
      out.push({ kind: 'order', step, message: `"${step}" starts at ${rem}rem, which is not wider than "${before.step}" at ${before.rem}rem.`, fix: 'Each step starts wider than the one before. A step left out keeps its usual width.' });
    }
    before = { step, rem };
  }
  return out;
}

/** Every step's width in rem. A `screens` the check refuses changes nothing. */
export function screenWidths(said: unknown): ScreenWidths {
  const own = objectOf(said);
  if (own === undefined || screensProblems(own).length > 0) return BREAKPOINTS;
  return Object.fromEntries(BREAKPOINT_NAMES.map(step => [step, Object.hasOwn(own, step) ? remOf(own[step]) : BREAKPOINTS[step]])) as Record<Breakpoint, number>;
}

/** Does this site move any step? */
export function movesScreens(said: unknown): boolean {
  const widths = screenWidths(said);
  return BREAKPOINT_NAMES.some(step => widths[step] !== BREAKPOINTS[step]);
}

/**
 * The queries the product builds, as minified or not: a screen query, with the width the `container` utility holds under it,
 * and Tailwind's own `--breakpoint-*` names. Container queries (`@container`) are not matched.
 */
const BUILT = /(@media\s*(?:not all and\s*)?\(\s*(?:min-width\s*:|width\s*>=|width\s*<)\s*)([0-9.]+)rem(\s*\)(?:\s*\{[^{}]*\{\s*max-width\s*:\s*)?)(?:\2rem)?|(--(?:ir-)?breakpoint-(?:sm|md|lg|xl|2xl)\s*:\s*)([0-9.]+)rem/g;

/**
 * The product's built stylesheet with this site's screen widths (0220). Media queries cannot read custom properties, so the
 * widths are written into the text. With no step moved the text is given back as it is. Give it the built sheet, once: a sheet
 * already swapped cannot be swapped again. It throws when it finds no screen query, so a change in how the sheet is built
 * is never a site quietly left on the usual widths.
 */
export function withScreens(css: string, said: unknown): string {
  if (!movesScreens(said)) return css;
  const widths = screenWidths(said);
  // All in one pass, so a step moved onto another step's usual width is not moved twice.
  const to = new Map<number, number>(BREAKPOINT_NAMES.map(step => [BREAKPOINTS[step], widths[step]]));
  const moved = (rem: string): string => `${to.get(Number(rem)) ?? Number(rem)}rem`;
  let queries = 0;
  const out = css.replace(BUILT, (whole: string, query: string | undefined, width: string | undefined, after: string | undefined, name: string | undefined, named: string | undefined) => {
    if (name !== undefined) return `${name}${moved(named ?? '')}`;
    if (!to.has(Number(width))) return whole;
    queries += 1;
    // The last part was there only when the match is longer than the query and what follows it.
    const held = whole.length > `${query}${width}rem${after}`.length;
    return `${query}${moved(width ?? '')}${after}${held ? moved(width ?? '') : ''}`;
  });
  if (queries === 0) throw new Error('InRegisterAi: this stylesheet holds no screen query of the product, so the widths in "screens" cannot be put into it.');
  return out;
}
