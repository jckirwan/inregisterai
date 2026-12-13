/**
 * Sorts every button and button-like link into the brand's button kinds: primary, secondary, quiet and danger. Pure
 * and deterministic: it reads the records in styles.json and adds up evidence from three sources, the markup, the
 * computed styles and the screenshot. Each piece of evidence gives points to one kind, and is kept so a person can see
 * why. A button whose points do not clearly favour one kind is reported, not guessed.
 */
import type { ButtonSeen } from './page.ts';
import { contrast, distance, hex, hsl, isNeutral, readColour } from './styles.ts';
import type { Placed } from './styles.ts';

export const KINDS = ['primary', 'secondary', 'quiet', 'danger'] as const;
export type Kind = (typeof KINDS)[number];

/** How a button looks at rest: what is needed to set a kind's brand settings. */
export interface Look {
  /** Its fill as hex, or `none` when it has no fill of its own (none, see-through, or the same as behind it). */
  readonly fill: string;
  readonly text: string;
  /** Its edge colour as hex, or `none` when it draws no edge that shows. */
  readonly edge: string;
  readonly edgeWidth: string;
  /** What is behind it, as hex. */
  readonly behind: string;
  /** True when it has no padding to its sides: drawn as words alone. */
  readonly bare: boolean;
}

export interface ButtonVerdict {
  readonly route: string;
  readonly selector: string;
  readonly words: string;
  readonly widths: readonly number[];
  /** The kind, when the evidence clearly favours one. Absent for a button that could not be classified. */
  readonly kind?: Kind;
  /** The kind with the most points, even when it is not clear. */
  readonly best: Kind;
  /** The best kind's share of all points, from 0 to 1. */
  readonly confidence: number;
  readonly points: Readonly<Record<Kind, number>>;
  /** Each piece of evidence, in plain words, with the kind it points at. */
  readonly evidence: readonly string[];
  readonly look: Look;
  readonly height: number;
  /** How its words are drawn: case, letter spacing, weight and size. Case and spacing are absent when not read. */
  readonly lettering: { readonly case?: string; readonly tracking?: string; readonly weight: string; readonly size: string };
}

export interface KindSummary {
  readonly kind: Kind;
  readonly count: number;
  /** The most frequent look among buttons of this kind, and how many share it. */
  readonly look?: Look;
  readonly lookCount: number;
  /** The evidence seen most often for this kind, most frequent first. */
  readonly evidence: readonly string[];
}

export interface ButtonKinds {
  readonly buttons: readonly ButtonVerdict[];
  readonly kinds: readonly KindSummary[];
  readonly unclassified: readonly ButtonVerdict[];
}

/** A kind is given when it has at least this many points more than the next one, and this share of all points. */
export const CLEAR_MARGIN = 2;
export const CLEAR_SHARE = 0.45;

const WORDS: Readonly<Record<Kind, readonly string[]>> = {
  primary: ['primary', 'cta', 'solid', 'filled'],
  secondary: ['secondary', 'outline', 'outlined', 'bordered', 'alternate'],
  quiet: ['ghost', 'link', 'text', 'plain', 'subtle', 'tertiary', 'quiet', 'bare', 'flat', 'minimal'],
  danger: ['danger', 'destructive', 'delete', 'remove', 'error', 'critical', 'negative'],
};
/** A class or data attribute counts only when it is that word alone, or names a button or a variant beside it, so a utility class such as `text-sm` does not. */
const BESIDE = new Set(['btn', 'button', 'variant', 'kind', 'type', 'intent', 'emphasis', 'appearance', 'style', 'is', 'color', 'theme']);
const DANGER_WORDS = /^(delete|remove|destroy|discard|erase|revoke|deactivate|unsubscribe|close account|cancel subscription)\b/i;
const STEP_BACK_WORDS = /^(cancel|back|close|dismiss|skip|not now|no thanks|maybe later)\b/i;

const see = (c: string): boolean => (readColour(c)?.alpha ?? 0) > 0.1;
/** An edge is drawn when it shows at all: a faint edge round a pill on a dark page still marks the button. */
const drawn = (c: string): boolean => (readColour(c)?.alpha ?? 0) > 0.02;
const isRed = (c: string): boolean => {
  const h = hsl(c);
  return h !== undefined && !isNeutral(c) && h.saturation >= 0.35 && (h.hue < 18 || h.hue >= 340);
};
function hueGap(a: string, b: string): number {
  const d = Math.abs((hsl(a)?.hue ?? 0) - (hsl(b)?.hue ?? 0)) % 360;
  return d > 180 ? 360 - d : d;
}

/** The words of its class names and data attributes that name a kind. */
function markWords(marks: string): Map<Kind, string[]> {
  const found = new Map<Kind, string[]>();
  for (const mark of marks.split(/\s+/).filter(m => m !== '')) {
    const [name, value] = mark.includes('=') ? (mark.split('=', 2) as [string, string]) : [mark, undefined];
    const parts = value === undefined ? name.split(/[-_]+|(?<=[a-z])(?=[A-Z])/).filter(p => p !== '') : value.split(/[-_\s]+/).filter(p => p !== '');
    const nameParts = name.replace(/^data-/, '').split(/[-_]+/);
    // In a class name the word must stand alone or sit right beside btn, button or variant, as in `btn-primary`, so a
    // utility class such as `text-size-button` does not count. In a data attribute, the attribute must name a variant.
    const counts = (i: number): boolean =>
      value === undefined ? parts.length === 1 || BESIDE.has(parts[i - 1] ?? '') || BESIDE.has(parts[i + 1] ?? '') : parts.length === 1 || nameParts.some(p => BESIDE.has(p));
    for (const kind of KINDS)
      for (const word of WORDS[kind]) {
        const i = parts.indexOf(word);
        if (i >= 0 && counts(i)) found.set(kind, [...(found.get(kind) ?? []), mark]);
      }
  }
  return found;
}

function lookOf(b: ButtonSeen): Look {
  const behind = hex(b.behind);
  const filled = see(b.fill) && (distance(b.fill, b.behind) ?? 99) > 8;
  const edge = b.edgeWidth > 0 && b.edgeStyle !== 'none' && b.edgeStyle !== 'hidden' && drawn(b.edgeColour) && (distance(b.edgeColour, filled ? b.fill : b.behind) ?? 99) > 8;
  return { fill: filled ? hex(b.fill) : 'none', text: hex(b.ink), edge: edge ? hex(b.edgeColour) : 'none', edgeWidth: edge ? `${b.edgeWidth}px` : '0px', behind, bare: b.paddingX === 0 };
}

/** The points one record gives each kind, with the evidence. `prominence` is this button's share of the most prominent on its page. */
function score(b: Placed<ButtonSeen>, action: string | undefined, prominence: number | undefined, others: number): { points: Record<Kind, number>; evidence: string[] } {
  const points: Record<Kind, number> = { primary: 0, secondary: 0, quiet: 0, danger: 0 };
  const evidence: string[] = [];
  const give = (kind: Kind, n: number, why: string): void => {
    points[kind] += n;
    evidence.push(`${why} (${kind} +${n})`);
  };
  const look = lookOf(b);

  // Markup.
  for (const [kind, marks] of markWords(b.marks)) give(kind, 2, `markup: ${marks.map(m => `"${m}"`).join(', ')}`);
  if (b.type === 'submit' && b.inForm) give('primary', 1, 'markup: the submit button of a form');
  const words = b.words.trim();
  if (DANGER_WORDS.test(words)) give('danger', 2, `markup: its words "${words}" undo or destroy something`);
  else if (STEP_BACK_WORDS.test(words)) {
    give('secondary', 1, `markup: its words "${words}" step back`);
    give('quiet', 1, `markup: its words "${words}" step back`);
  }

  // Computed styles.
  if (look.fill !== 'none') {
    if (isRed(look.fill)) give('danger', 3, `css: filled with a red, ${look.fill}`);
    else if (action !== undefined && ((distance(look.fill, action) ?? 99) <= 40 || (!isNeutral(look.fill) && hueGap(look.fill, action) <= 20))) give('primary', 3, `css: filled with the action colour, ${look.fill}`);
    else if (!isNeutral(look.fill)) give('primary', 2, `css: filled with a colour, ${look.fill}`);
    else give('secondary', 2, `css: filled with a grey, ${look.fill}`);
    if (Number(b.weight) >= 600) give('primary', 1, `css: filled, with words at weight ${b.weight}`);
  } else {
    if (isRed(look.text)) give('danger', 2, `css: no fill, with red words, ${look.text}`);
    if (look.edge !== 'none') give('secondary', 3, `css: an edge (${look.edgeWidth} ${look.edge}) and no fill`);
    else give('quiet', 3, 'css: no fill and no edge');
    if (b.textOnly === true && look.edge === 'none') give('quiet', 2, 'css: drawn as words alone, no taller than its line');
    else if (look.bare && look.edge === 'none') give('quiet', 1, 'css: no padding to its sides, drawn as words alone');
  }

  // The screenshot.
  if (b.pixels !== undefined) {
    const c = contrast(b.pixels.inside, b.pixels.around) ?? 1;
    const said = Math.round(c * 100) / 100;
    if (look.fill === 'none' && c >= 3) give('primary', 2, `screenshot: it stands out from what is behind it (contrast ${said}) though no fill colour is set, as a picture or gradient does`);
    else if (c < 1.25 && look.fill !== 'none') give(look.edge === 'none' ? 'quiet' : 'secondary', 1, `screenshot: it hardly stands out from what is behind it (contrast ${said})`);
  }
  if (prominence !== undefined && others > 0) {
    const pct = Math.round(prominence * 100);
    if (prominence === 1) give('primary', 2, 'screenshot: the most prominent button on its page (area times contrast)');
    else if (prominence <= 0.2 && !DANGER_WORDS.test(words)) give('quiet', 1, `screenshot: ${pct}% as prominent as the most prominent button on its page`);
  }
  return { points, evidence };
}

/** How prominent a button is: its area times its contrast with what is behind it, from the screenshot when there is one. */
function prominenceOf(b: ButtonSeen): number {
  const inside = b.pixels?.inside ?? (see(b.fill) ? b.fill : b.behind);
  const around = b.pixels?.around ?? b.behind;
  return b.box.width * b.box.height * (contrast(inside, around) ?? 1);
}

function mostCommon<T>(items: readonly T[], key: (t: T) => string): { item: T; count: number } | undefined {
  const counts = new Map<string, { item: T; count: number }>();
  for (const t of items) {
    const k = key(t);
    const at = counts.get(k);
    counts.set(k, { item: at?.item ?? t, count: (at?.count ?? 0) + 1 });
  }
  return [...counts.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))[0]?.[1];
}

/** Sorts every button into a kind. `action` is the site's action colour, when one was measured. */
export function classifyButtons(buttons: readonly Placed<ButtonSeen>[], action: string | undefined): ButtonKinds {
  // Prominence is compared with the other buttons on the same page, at the same width.
  const most = new Map<string, number>();
  const count = new Map<string, number>();
  for (const b of buttons) {
    const page = `${b.route}\u0000${b.width}`;
    most.set(page, Math.max(most.get(page) ?? 0, prominenceOf(b)));
    count.set(page, (count.get(page) ?? 0) + 1);
  }
  // One button read at several widths is one button: its points are added up.
  const groups = new Map<string, Placed<ButtonSeen>[]>();
  for (const b of buttons) {
    const key = `${b.route}\u0000${b.selector}\u0000${b.words}`;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  const verdicts: ButtonVerdict[] = [];
  for (const records of groups.values()) {
    const points: Record<Kind, number> = { primary: 0, secondary: 0, quiet: 0, danger: 0 };
    const evidence: string[] = [];
    for (const b of records) {
      const page = `${b.route}\u0000${b.width}`;
      const top = most.get(page) ?? 0;
      const share = top === 0 ? undefined : Math.round((prominenceOf(b) / top) * 1000) / 1000;
      const scored = score(b, action, share, (count.get(page) ?? 1) - 1);
      for (const kind of KINDS) points[kind] += scored.points[kind];
      for (const e of scored.evidence) if (!evidence.includes(e)) evidence.push(e);
    }
    const first = records[0] as Placed<ButtonSeen>;
    const ranked = [...KINDS].sort((a, b) => points[b] - points[a] || KINDS.indexOf(a) - KINDS.indexOf(b));
    const best = ranked[0] as Kind;
    const total = KINDS.reduce((n, k) => n + points[k], 0);
    const confidence = total === 0 ? 0 : Math.round((points[best] / total) * 100) / 100;
    const clear = points[best] - points[ranked[1] as Kind] >= CLEAR_MARGIN * records.length && confidence >= CLEAR_SHARE;
    verdicts.push({
      route: first.route,
      selector: first.selector,
      words: first.words,
      widths: records.map(r => r.width),
      ...(clear ? { kind: best } : {}),
      best,
      confidence,
      points,
      evidence,
      look: lookOf(first),
      height: Math.round(first.box.height),
      lettering: { ...(first.case === undefined ? {} : { case: first.case }), ...(first.tracking === undefined ? {} : { tracking: first.tracking }), weight: first.weight, size: first.size },
    });
  }
  verdicts.sort((a, b) => a.route.localeCompare(b.route) || a.selector.localeCompare(b.selector) || a.words.localeCompare(b.words));
  const kinds: KindSummary[] = KINDS.map(kind => {
    const of = verdicts.filter(v => v.kind === kind);
    const look = mostCommon(of, v => JSON.stringify(v.look));
    // The evidence for this kind, with the words and values taken out, so alike evidence is counted together.
    const tally = new Map<string, number>();
    for (const v of of) {
      const said = new Set(v.evidence.filter(e => e.includes(`(${kind} +`)).map(e => e.replace(/"[^"]*"(, "[^"]*")*/g, '...').replace(/, #[0-9a-f]{6,8}/g, '').replace(/ \(contrast [\d.]+\)/g, '').replace(/ \(\d+px #[0-9a-f]{6,8}\)/g, '')));
      for (const e of said) tally.set(e, (tally.get(e) ?? 0) + 1);
    }
    const evidence = [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([e, n]) => `${e}, ${n} of ${of.length}`);
    return { kind, count: of.length, ...(look === undefined ? {} : { look: look.item.look }), lookCount: look?.count ?? 0, evidence };
  });
  return { buttons: verdicts, kinds, unclassified: verdicts.filter(v => v.kind === undefined) };
}
