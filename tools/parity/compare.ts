/**
 * How far apart two pictures and two keyboard walks are. Pure, so `parity.test.ts` holds it without a browser.
 */
export interface Picture {
  readonly width: number;
  readonly height: number;
  /** Red, green, blue and alpha of each pixel, row by row. */
  readonly data: Uint8Array;
}

/** A pixel's distance from another, from 0 to 1: how much its lightness differs, and its colour at half that weight. */
function apart(a: Picture, at: number, b: Picture, bt: number): number {
  const red = (a.data[at] ?? 255) - (b.data[bt] ?? 255);
  const green = (a.data[at + 1] ?? 255) - (b.data[bt + 1] ?? 255);
  const blue = (a.data[at + 2] ?? 255) - (b.data[bt + 2] ?? 255);
  const light = 0.299 * red + 0.587 * green + 0.114 * blue;
  return Math.max(Math.abs(light), Math.hypot(red - light, green - light, blue - light) / 2) / 255;
}

/** Below this a difference cannot be seen beside its neighbours: the edge of a letter a hair to one side. */
const SEEN = 0.1;
/** How far from its background a pixel must be to count as drawn. */
const DRAWN = 0.02;

/** One pixel of the colour most of a picture is: the page's own, or the backdrop's while a window is open over it. */
function background(picture: Picture): Picture {
  const counted = new Map<number, number>();
  let most = 0xff_ff_ff;
  for (let at = 0; at < picture.data.length; at += 4) {
    const colour = ((picture.data[at] ?? 0) << 16) | ((picture.data[at + 1] ?? 0) << 8) | (picture.data[at + 2] ?? 0);
    const times = (counted.get(colour) ?? 0) + 1;
    counted.set(colour, times);
    if (times > (counted.get(most) ?? 0)) most = colour;
  }
  return { width: 1, height: 1, data: new Uint8Array([most >> 16, (most >> 8) & 255, most & 255, 255]) };
}

/** The part of a picture anything is drawn in, so where a page starts drawing does not count, only what it draws. */
export function trimmed(picture: Picture, behind: Picture = background(picture)): Picture {
  let [left, top, right, bottom] = [picture.width, picture.height, -1, -1];
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (apart(picture, (y * picture.width + x) * 4, behind, 0) <= DRAWN) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) return { width: 0, height: 0, data: new Uint8Array(0) };
  const width = right - left + 1;
  const height = bottom - top + 1;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const from = ((top + y) * picture.width + left) * 4;
    data.set(picture.data.subarray(from, from + width * 4), y * width * 4);
  }
  return { width, height, data };
}

/**
 * The share, in percent, of what either picture draws that the other draws otherwise. 0 is the same picture, 100 nothing in
 * common. Each picture's own background is not something it draws, so an empty page or a wide backdrop makes no figure small.
 */
export function visualDifference(one: Picture, two: Picture): number {
  const [behindA, behindB] = [background(one), background(two)];
  const a = trimmed(one, behindA);
  const b = trimmed(two, behindB);
  let drawn = 0;
  let other = 0;
  for (let y = 0; y < Math.max(a.height, b.height); y += 1) {
    for (let x = 0; x < Math.max(a.width, b.width); x += 1) {
      const [pa, at] = x < a.width && y < a.height ? [a, (y * a.width + x) * 4] : [behindA, 0];
      const [pb, bt] = x < b.width && y < b.height ? [b, (y * b.width + x) * 4] : [behindB, 0];
      if (apart(pa, at, behindA, 0) <= DRAWN && apart(pb, bt, behindB, 0) <= DRAWN) continue;
      drawn += 1;
      if (apart(pa, at, pb, bt) > SEEN) other += 1;
    }
  }
  return drawn === 0 ? 0 : Math.round((other / drawn) * 10_000) / 100;
}

/** What a screen reader could say after one key: the role that has focus, and every role on the page with its states. */
export interface Step {
  readonly key: string;
  readonly focus: string;
  readonly roles: readonly string[];
}

/** Reads an accessibility snapshot, one line a node, into roles with their states. Names are left out: a library brings its own. */
export function rolesOf(snapshot: string): string[] {
  return snapshot.split('\n').flatMap(line => {
    const match = /^\s*- (?:'|")?([a-z]+)(?: "(?:[^"\\]|\\.)*")?((?: \[[^\]]+\])*)/.exec(line);
    if (match === null || match[1] === 'text' || match[1] === 'generic') return [];
    const states = (match[2] ?? '').split(/(?=\[)/).map(one => one.trim()).filter(one => one !== '' && !/^\[(?:level|ref|cursor|active)\b/.test(one));
    return [[match[1], ...states].join(' ')];
  }).sort();
}

/** The differences between two walks through the same keys, each named once, however many keys it lasts. */
export function behaviourDifferences(theirs: readonly Step[], ours: readonly Step[]): string[] {
  const found = new Set<string>();
  theirs.forEach((step, at) => {
    const other = ours[at];
    if (other === undefined) return void found.add(`after ${step.key}: ours has no step`);
    if (step.focus !== other.focus) found.add(`focus: theirs on ${step.focus}, ours on ${other.focus}`);
    const missing = less(step.roles, other.roles);
    const extra = less(other.roles, step.roles);
    if (missing.length > 0 || extra.length > 0) found.add(`only theirs [${missing.join(', ')}], only ours [${extra.join(', ')}]`);
  });
  return [...found];
}

/** What the first list has more of than the second. */
function less(one: readonly string[], two: readonly string[]): string[] {
  const left = [...two];
  return one.filter(item => {
    const at = left.indexOf(item);
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
}

export interface Figures {
  readonly visual: number;
  readonly visualOpen?: number;
  readonly behaviourDiffs: number;
}

/** How much a picture's figure may move between two runs of one build: a letter's edge drawn a hair otherwise. */
export const MAY_MOVE = 1;

/** How the figures written in a recipe differ from the ones just measured, in plain words. Empty when they hold. */
export function moved(written: Figures, measured: Figures): string[] {
  const out: string[] = [];
  const picture = (what: string, was: number | undefined, is: number | undefined): void => {
    if (was === undefined && is === undefined) return;
    if (was === undefined || is === undefined || Math.abs(was - is) > MAY_MOVE) out.push(`${what}: the recipe says ${was ?? 'nothing'}, measured ${is ?? 'nothing'}`);
  };
  picture('visual', written.visual, measured.visual);
  picture('visualOpen', written.visualOpen, measured.visualOpen);
  if (written.behaviourDiffs !== measured.behaviourDiffs) out.push(`behaviourDiffs: the recipe says ${written.behaviourDiffs}, measured ${measured.behaviourDiffs}`);
  return out;
}

/** How many looks a page gets before it is said to be unsteady. */
const LOOKS = 6;

/** What `look` gives once two in a row are the same by `mark`. One that never is, is not measured: a figure from it would be chance. */
export async function settled<T>(what: string, look: () => Promise<T>, mark: (seen: T) => string): Promise<T> {
  let last: string | undefined;
  for (let taken = 0; taken < LOOKS; taken += 1) {
    const seen = await look();
    const now = mark(seen);
    if (now === last) return seen;
    last = now;
  }
  throw new Error(`${what}: no two looks in a row were the same, of ${LOOKS}. Find what still moves on it.`);
}
