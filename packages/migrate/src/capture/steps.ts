/**
 * Turns each measured value that no setting holds into a step on a scale, so the right path is the easy one: a rebuild
 * writes `gap: 9`, never a length. Near values are one step. A value that fits no scale stays a gap, with the nearest
 * setting. Pure: it reads styles.json, the draft's resolved settings and its scales.
 */
import { rampPixels } from '../../../check/src/scales.ts';
import { stepSetting } from '../../../definition/src/index.ts';
import type { Scale } from '../../../definition/src/index.ts';
import { distance, firstFamilyOf, hex, pxOf, usedIn } from './styles.ts';
import type { StylesFile, Value } from './styles.ts';

/** `radius` is a length, but any radius of 999px or more draws the same fully round corner, so all of them are one. */
type Read = 'length' | 'radius' | 'number' | 'em' | 'weight' | 'colour' | 'family' | 'text';

/** The tolerance a kind of value is folded with. */
const tolOf = (read: Read): (typeof TOLERANCE)[keyof typeof TOLERANCE] | undefined => (read === 'radius' ? TOLERANCE.length : read === 'length' || read === 'number' || read === 'em' || read === 'weight' ? TOLERANCE[read] : undefined);

/** How near two values must be to be one step, and how that is said. */
export const TOLERANCE: Readonly<Record<'length' | 'number' | 'em' | 'weight', { readonly say: string; readonly near: (a: number, b: number) => boolean }>> = {
  length: { say: 'within 2% of the larger, or half a pixel', near: (a, b) => Math.abs(a - b) <= Math.max(0.5, 0.02 * Math.max(Math.abs(a), Math.abs(b))) + 1e-9 },
  number: { say: 'within 0.02', near: (a, b) => Math.abs(a - b) <= 0.02 + 1e-9 },
  em: { say: 'within 0.005em', near: (a, b) => Math.abs(a - b) <= 0.005 + 1e-9 },
  weight: { say: 'the same weight', near: (a, b) => a === b },
};

interface Category {
  readonly category: string;
  readonly values: (s: StylesFile) => readonly Value[];
  readonly read: Read;
  /** The scale a value with no setting becomes a step on. */
  readonly scale?: string;
  /** Settings outside the scale that may hold a value too, such as the size of button words. */
  readonly also?: RegExp;
  /** Why a value of this kind has no scale, for the gap list. */
  readonly noScale?: string;
  /**
   * The scale's own steps keep their values: blocks take their room from them (step 4 is a block's default), so a value
   * is never set on one. A value they do not hold becomes a step of its own, placed among them by its size.
   */
  readonly keep?: true;
  /** The size a value is put in order by, when it is not a plain number, such as how far a glow reaches. */
  readonly order?: (value: string) => number | undefined;
  /** Why a value cannot be a step of the scale at all, or nothing when it can. */
  readonly notAStep?: (value: string) => string | undefined;
  /** Why a value that is not one size fits no step, for the gap list. */
  readonly notOne?: string;
}

/** The lengths in a shadow, after its colours are taken out: x, y, blur and spread. One list per shadow. */
function shadowLengths(value: string): number[][] {
  const plain = value.replace(/(rgba?|hsla?|lab|lch|oklab|oklch|color|color-mix|var)\([^()]*(\([^()]*\)[^()]*)*\)/g, ' ').replace(/#[0-9a-f]{3,8}\b/gi, ' ');
  return plain
    .split(',')
    .map(part => part.trim().split(/\s+/).filter(word => /^-?[\d.]+(px)?$/.test(word)).map(word => Number.parseFloat(word)))
    .filter(lengths => lengths.length >= 2);
}

/** How far a glow reaches: its blur and spread, for the largest shadow it draws. */
export function glowReach(value: string): number | undefined {
  if (value.trim() === 'none') return 0;
  const all = shadowLengths(value);
  return all.length === 0 ? undefined : Math.max(...all.map(l => (l[2] ?? 0) + (l[3] ?? 0)));
}

const CATEGORIES: readonly Category[] = [
  { category: 'space', values: s => [...s.space.padding, ...s.space.gap, ...s.space.margin], read: 'length', scale: 'space', keep: true },
  { category: 'font size', values: s => s.type.sizes, read: 'length', scale: 'size', also: /^--(text-[\w-]+|heading-size|display-size|button-size)$/ },
  { category: 'line height', values: s => s.type.lineHeights.filter(v => v.value !== 'normal'), read: 'number', scale: 'leading' },
  { category: 'letter spacing', values: s => s.type.letterSpacing, read: 'em', scale: 'tracking', also: /^--(tracking-[\w-]+|heading-tracking|heading-\d-tracking|button-tracking)$/ },
  { category: 'font weight', values: s => s.type.weights, read: 'weight', scale: 'weight', also: /^--(weight-[\w-]+|heading-weight|button-weight)$/ },
  { category: 'corner radius', values: s => s.radius.values, read: 'radius', scale: 'radius', also: /^--radius-/, notOne: 'It rounds some corners and not others. A radius step rounds every corner the same, so it fits no step.' },
  {
    category: 'shadow',
    values: s => s.shadows.filter(v => usedIn(v, ['image']) * 2 > v.count),
    read: 'text',
    scale: 'glow',
    also: /shadow|glow/,
    order: glowReach,
    notAStep: value => (shadowLengths(value).every(l => (l[2] ?? 0) === 0) ? 'It has no blur, so it draws a hard edge, not a glow. A picture\'s edge is a ring or an edge setting.' : undefined),
  },
  { category: 'shadow', values: s => s.shadows.filter(v => usedIn(v, ['image']) * 2 <= v.count), read: 'text', also: /shadow|glow/, noScale: 'No scale holds a shadow, apart from glow, which is for pictures. Cards and buttons have their own shadow settings.' },
  { category: 'colour', values: s => [...s.colours.text, ...s.colours.background, ...s.colours.border], read: 'colour', also: /./, noScale: 'A colour is a role (text, action, line and the rest), not a step.' },
  { category: 'font family', values: s => s.type.families, read: 'family', also: /^--font-(body|heading|display|code)$/, noScale: 'A brand names four faces: body, heading, code and display.' },
  { category: 'text transform', values: s => s.type.transforms.filter(v => v.value !== 'none'), read: 'text', also: /^--(heading-case|button-case|heading-\d-case)$/, noScale: 'Case is a fixed list on the block (none, upper, lower, title), not a brand step.' },
  { category: 'border width', values: s => [...s.borderWidths.all, ...s.borderWidths.top], read: 'length', also: /border-width|top-width|rule-width/, noScale: 'No scale holds an edge width; each block that draws an edge has its own setting.' },
  {
    category: 'max width',
    values: s => s.maxWidths,
    read: 'length',
    also: /^--(panel-[\w-]+|sidebar-width|drawer-width|overlay-width-max|menu-width-min|term-width)$/,
    noScale: 'No scale sets the width of a page column: a container grows to one of its fixed widths (its max setting). A dialog or drawer takes a panel step.',
  },
];

function readAs(read: Read, value: string): number | undefined {
  const v = value.trim();
  // A setting may work its size out, such as an in-between space step, half way between its neighbours.
  if (read === 'length') return pxOf(v) ?? rampPixels(v);
  if (read === 'radius') {
    const n = pxOf(v);
    return n === undefined ? undefined : n >= 999 ? 9999 : n;
  }
  if (read === 'number' || read === 'weight') {
    const n = Number(v);
    return v === '' || !Number.isFinite(n) ? undefined : n;
  }
  if (read === 'em') {
    if (v === '0' || v === 'normal') return 0;
    const m = /^(-?[\d.]+)em$/.exec(v);
    return m === null ? undefined : Number(m[1]);
  }
  return undefined;
}

/** The same value, written one way, for values that are not numbers. */
function sameAs(read: Read, value: string): string {
  if (read === 'colour') return hex(value);
  if (read === 'family') return firstFamilyOf(value).toLowerCase();
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export interface Cluster {
  /** The value the step takes: the most used of the near values. */
  readonly value: string;
  readonly n?: number;
  readonly count: number;
  readonly examples: readonly string[];
  /** Every value folded into this one, most used first, with its uses. */
  readonly members: readonly { readonly value: string; readonly count: number }[];
}

/**
 * Folds near values into one. Values are taken smallest first; each joins the group of the smallest value it is near,
 * so a run of values a little apart never drifts into one group. The group's value is its most used member.
 */
export function clusterValues(values: readonly Value[], read: Read): Cluster[] {
  const merged = new Map<string, Value>();
  for (const v of values) {
    const key = readAs(read, v.value)?.toString() ?? `\u0000${sameAs(read, v.value)}`;
    const at = merged.get(key);
    merged.set(key, at === undefined ? v : { ...at, count: at.count + v.count, in: {}, examples: [...new Set([...at.examples, ...v.examples])].slice(0, 3) });
  }
  const tol = tolOf(read);
  const numbers = [...merged.values()].filter(v => readAs(read, v.value) !== undefined).sort((a, b) => (readAs(read, a.value) as number) - (readAs(read, b.value) as number));
  const groups: Value[][] = [];
  for (const v of numbers) {
    const last = groups.at(-1);
    if (last !== undefined && tol !== undefined && tol.near(readAs(read, (last[0] as Value).value) as number, readAs(read, v.value) as number)) last.push(v);
    else groups.push([v]);
  }
  for (const v of merged.values()) if (readAs(read, v.value) === undefined) groups.push([v]);
  return groups.map(group => {
    const members = [...group].sort((a, b) => b.count - a.count || (readAs(read, a.value) ?? 0) - (readAs(read, b.value) ?? 0) || a.value.localeCompare(b.value));
    const top = members[0] as Value;
    const n = readAs(read, top.value);
    return {
      value: read === 'colour' ? hex(top.value) : top.value,
      ...(n === undefined ? {} : { n }),
      count: group.reduce((s, v) => s + v.count, 0),
      examples: [...new Set(members.flatMap(m => m.examples))].slice(0, 3),
      members: members.map(m => ({ value: m.value, count: m.count })),
    };
  });
}

export interface AddedStep {
  readonly category: string;
  readonly scale: string;
  readonly step: string | number;
  readonly setting: string;
  readonly value: string;
  readonly count: number;
  readonly examples: readonly string[];
  readonly members: Cluster['members'];
  /** `added` is a new step of the site's own; `filled` is a step the scale had that the site gave no value. */
  readonly how: 'added' | 'filled';
  /** The step an added step is placed straight after, so the scale stays in order of size (0042). None: on the end. */
  readonly after?: string | number;
}

export interface Held {
  readonly category: string;
  readonly setting: string;
  readonly value: string;
  readonly count: number;
  readonly members: Cluster['members'];
}

export interface Gap {
  readonly category: string;
  readonly value: string;
  readonly count: number;
  readonly examples: readonly string[];
  readonly members: Cluster['members'];
  /** The nearest setting, when one is close. */
  readonly near?: string;
  readonly why: string;
}

export interface StepPlan {
  readonly added: readonly AddedStep[];
  /** Values held by a setting, but written a little differently: within the tolerance. Exact matches are left out. */
  readonly near: readonly Held[];
  readonly gaps: readonly Gap[];
}

export interface PlanInput {
  readonly styles: StylesFile;
  /** Every setting of the draft, resolved to a plain value. */
  readonly resolved: ReadonlyMap<string, string>;
  readonly scales: Readonly<Record<string, Scale>>;
  /**
   * What a step's setting is to the draft: `mine` when the capture measured it, `free` when the brand may set it but the
   * site gave it no value (so it may be filled), `fixed` when the product sets it, such as step 0 of space.
   */
  readonly slot: (setting: string) => 'mine' | 'free' | 'fixed';
  /** Propose steps (`propose`), or only say what is held and what is a gap (`final`, after the check). */
  readonly mode: 'propose' | 'final';
}

const numberSteps = (scale: Scale): boolean => scale.steps.every(s => typeof s === 'number');

/** A step of a scale with the size it holds now. */
interface Sized {
  readonly step: string | number;
  readonly n: number;
}

/**
 * Where a new step goes and what it is called, from its size. Names follow the size, never the order values were met:
 * - above every step of a scale of numbers, the next number (`9`, then `10`);
 * - otherwise after the step just under it, as `<step>-plus`, then `<step>-plus-2` for the next size up;
 * - over a step of nothing (radius `none`, space `0`) it is named for the step above, as `<step>-minus`, then
 *   `<step>-minus-2` for the next size up, and still placed after the step of nothing, so `none-` never names a radius.
 * Undefined when there is no step to place it after, on a scale whose steps must grow.
 */
function placeStep(scale: Scale, known: readonly Sized[], n: number, taken: Set<string>): { step: string | number; after?: string | number } | undefined {
  const sorted = [...known].sort((a, b) => a.n - b.n);
  const below = sorted.filter(k => k.n < n).at(-1);
  const above = sorted.find(k => k.n > n);
  const free = (name: string | number): boolean => !taken.has(String(name)) && !scale.steps.some(s => String(s) === String(name));
  if (numberSteps(scale) && above === undefined) {
    let next = Math.max(...scale.steps.map(Number), ...[...taken].map(Number).filter(Number.isFinite)) + 1;
    while (!free(next)) next++;
    return { step: next };
  }
  const nothing = below !== undefined && below.n <= 0;
  const anchor = below === undefined || nothing ? above : below;
  if (anchor === undefined || (below === undefined && scale.ramp === true)) return undefined;
  const stem = `${anchor.step}-${anchor === above ? 'minus' : 'plus'}`;
  let name = stem;
  for (let i = 2; !free(name); i++) name = `${stem}-${i}`;
  return below === undefined ? { step: name } : { step: name, after: below.step };
}

/** Works out, for every value the capture read, whether a setting holds it, a step should be made for it, or it is a gap. */
export function planSteps(input: PlanInput): StepPlan {
  const { styles, resolved, scales } = input;
  const added: AddedStep[] = [];
  const near: Held[] = [];
  const gaps: Gap[] = [];
  /** Steps given a value in this pass, with that value, so later values are placed against it. */
  const claimed = new Map<string, number>();
  const seen = new Set<string>();

  for (const cat of CATEGORIES) {
    const scale = cat.scale === undefined ? undefined : scales[cat.scale];
    const steps = scale === undefined ? [] : scale.steps.map(step => ({ step, setting: stepSetting(scale, step) }));
    const holders = [...new Set([...steps.map(s => s.setting), ...[...resolved.keys()].filter(name => cat.also?.test(name) ?? false)])].filter(name => resolved.has(name));
    const tol = tolOf(cat.read);
    const sizeOf = (value: string): number | undefined => cat.order?.(value) ?? readAs(cat.read, value);
    const holderOf = (c: Cluster): { setting: string; exact: boolean } | undefined => {
      let best: { setting: string; exact: boolean; d: number } | undefined;
      for (const name of holders) {
        const value = resolved.get(name) as string;
        const n = readAs(cat.read, value);
        for (const m of c.members) {
          const mn = readAs(cat.read, m.value);
          let d: number | undefined;
          if (n !== undefined && mn !== undefined && tol !== undefined) d = tol.near(n, mn) ? Math.abs(n - mn) : undefined;
          else if (sameAs(cat.read, value) === sameAs(cat.read, m.value)) d = 0;
          if (d !== undefined && (best === undefined || d < best.d)) best = { setting: name, exact: d === 0 && m.value === c.value, d };
        }
      }
      return best === undefined ? undefined : { setting: best.setting, exact: best.exact };
    };
    const clusters = clusterValues(cat.values(styles), cat.read).sort((a, b) => b.count - a.count || (a.n ?? 0) - (b.n ?? 0) || a.value.localeCompare(b.value));
    const appends: { c: Cluster; n: number }[] = [];
    for (const c of clusters) {
      const key = `${cat.category}\u0000${sameAs(cat.read, c.value)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const held = holderOf(c);
      if (held !== undefined) {
        if (!held.exact || c.members.length > 1) near.push({ category: cat.category, setting: held.setting, value: c.value, count: c.count, members: c.members });
        continue;
      }
      const nearest = (): string | undefined => {
        if (cat.read === 'colour') {
          return [...resolved]
            .map(([name, value]) => ({ name, d: distance(value, c.value) }))
            .filter((x): x is { name: string; d: number } => x.d !== undefined && x.d <= 24)
            .sort((a, b) => a.d - b.d || a.name.localeCompare(b.name))[0]?.name;
        }
        if (c.n === undefined) return undefined;
        return holders
          .map(name => ({ name, n: readAs(cat.read, resolved.get(name) as string) }))
          .filter((x): x is { name: string; n: number } => x.n !== undefined)
          .sort((a, b) => Math.abs(a.n - (c.n as number)) - Math.abs(b.n - (c.n as number)) || a.name.localeCompare(b.name))[0]?.name;
      };
      const gap = (why: string): void => {
        const n = nearest();
        gaps.push({ category: cat.category, value: c.value, count: c.count, examples: c.examples, members: c.members, ...(n === undefined ? {} : { near: n }), why });
      };
      if (scale === undefined) {
        gap(cat.noScale ?? 'No scale holds a value like this.');
        continue;
      }
      const refused = (): void => gap(`No step of the ${cat.scale} scale holds it. It was proposed as a step, and the check refused it (see what the check refused).`);
      const notAStep = cat.notAStep?.(c.value);
      if (notAStep !== undefined) {
        gap(notAStep);
        continue;
      }
      const n = c.n ?? cat.order?.(c.value);
      if (n === undefined) {
        gap(cat.notOne ?? `The ${cat.scale} scale's steps are sizes, and this is not one size.`);
        continue;
      }
      if (scale.ramp === true && cat.keep !== true) {
        // A step the site gave no value may take one, when it sits between the steps either side that have a value.
        const at = steps.map(s => ({ ...s, n: claimed.get(s.setting) ?? sizeOf(resolved.get(s.setting) ?? ''), slot: claimed.has(s.setting) ? ('mine' as const) : input.slot(s.setting) }));
        const bracketed = (i: number, bound: (x: (typeof at)[number]) => boolean): boolean => {
          const before = at.slice(0, i).filter(x => bound(x) && x.n !== undefined).at(-1);
          const after = at.slice(i + 1).find(x => bound(x) && x.n !== undefined);
          return (before === undefined || (before.n as number) < n) && (after === undefined || (after.n as number) > n);
        };
        const candidates = at.map((s, i) => ({ s, i })).filter(({ s, i }) => s.slot === 'free' && bracketed(i, x => x.slot !== 'free'));
        // Better still, a step whose neighbours with any value bracket it too, so the steps still grow.
        const pick = candidates.find(({ i }) => bracketed(i, () => true)) ?? candidates[0];
        if (pick !== undefined) {
          if (input.mode === 'final') {
            refused();
            continue;
          }
          claimed.set(pick.s.setting, n);
          added.push({ category: cat.category, scale: cat.scale as string, step: pick.s.step, setting: pick.s.setting, value: c.value, count: c.count, examples: c.examples, members: c.members, how: 'filled' });
          continue;
        }
      }
      if (input.mode === 'final') refused();
      else appends.push({ c, n });
    }
    if (scale === undefined || appends.length === 0) continue;
    // New steps are named and placed smallest first, so their names and their places both follow their size.
    const known: Sized[] = steps.flatMap(s => {
      const n = claimed.get(s.setting) ?? sizeOf(resolved.get(s.setting) ?? '');
      return n === undefined ? [] : [{ step: s.step, n }];
    });
    const taken = new Set<string>(added.filter(a => a.scale === cat.scale).map(a => String(a.step)));
    for (const { c, n } of [...appends].sort((a, b) => a.n - b.n || a.c.value.localeCompare(b.c.value))) {
      const place = placeStep(scale, known, n, taken);
      if (place === undefined) {
        const smallest = [...known].sort((a, b) => a.n - b.n)[0];
        const nearest = holders
          .map(name => ({ name, n: sizeOf(resolved.get(name) ?? '') }))
          .filter((x): x is { name: string; n: number } => x.n !== undefined)
          .sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n) || a.name.localeCompare(b.name))[0]?.name;
        gaps.push({
          category: cat.category,
          value: c.value,
          count: c.count,
          examples: c.examples,
          members: c.members,
          ...(nearest === undefined ? {} : { near: nearest }),
          why: `It is under step ${smallest?.step ?? 'one'}, the smallest of the ${cat.scale} scale, and a new step can only be placed after a step the scale has. Use the nearest step.`,
        });
        continue;
      }
      taken.add(String(place.step));
      added.push({ category: cat.category, scale: cat.scale as string, step: place.step, setting: stepSetting(scale, place.step), value: c.value, count: c.count, examples: c.examples, members: c.members, how: 'added', ...(place.after === undefined ? {} : { after: place.after }) });
    }
  }
  return { added, near, gaps: gaps.sort((a, b) => a.category.localeCompare(b.category) || b.count - a.count || a.value.localeCompare(b.value)) };
}

/** The tolerances, in plain words, for capture.md. */
export function toleranceWords(): string {
  return `lengths ${TOLERANCE.length.say}; line heights ${TOLERANCE.number.say}; letter spacing ${TOLERANCE.em.say}; weights ${TOLERANCE.weight.say}`;
}
