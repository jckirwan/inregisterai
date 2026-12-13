/**
 * The tap size, `--tap-min`, from the height most buttons and fields share. Never from the smallest one: a few small
 * controls would make every control in the brand small, and never from a button drawn as words alone, which is as tall
 * as its line, not as a control. Controls clearly smaller than the tap size are exceptions,
 * each one for a per-use step, not a change to the brand. Pure.
 */
import type { ControlSeen } from './page.ts';
import type { Placed } from './styles.ts';

/** Fields that are not a box a person types or picks in: a tick box, a dot or a slider is drawn by its own block, with a label to press. */
const NOT_A_BOX = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'image', 'textarea']);

/** The most shared height is clear when at least this share of the controls have it ... */
export const CLEAR_SHARE = 0.4;
/** ... and it is at least this many times as common as the next height. */
export const CLEAR_LEAD = 1.5;
/** A control this many pixels or more under the tap size is clearly smaller, and listed. */
export const CLEARLY_SMALLER = 4;

export interface TapException {
  readonly route: string;
  readonly selector: string;
  readonly kind: 'button' | 'field';
  readonly height: number;
}

export interface TapFit {
  /** The tap size in px. */
  readonly value: number;
  /** Plain words: where it came from. */
  readonly from: string;
  /** Heights shared by the controls, most shared first. */
  readonly heights: readonly { readonly height: number; readonly count: number }[];
  readonly total: number;
  /** Buttons drawn as words alone, left out: they are quiet buttons, and say nothing about how tall a control is. */
  readonly textOnly: number;
  readonly exceptions: readonly TapException[];
  readonly notes: readonly string[];
}

/**
 * Works out the tap size. `primary` holds the heights of the primary buttons, used when no height is clearly the most
 * shared. `floor` is the least the check allows, read from the check by the caller.
 */
export function tapSize(controls: readonly Placed<ControlSeen>[], primary: readonly number[], floor: number): TapFit | undefined {
  const counted = (c: Placed<ControlSeen>): boolean => c.height > 0 && c.textOnly !== true && !(c.kind === 'field' && NOT_A_BOX.has(c.type));
  const boxes = controls.filter(counted);
  const textOnly = controls.filter(c => c.height > 0 && c.textOnly === true).length;
  if (boxes.length === 0) return undefined;
  const counts = new Map<number, number>();
  for (const c of boxes) counts.set(c.height, (counts.get(c.height) ?? 0) + 1);
  const heights = [...counts].map(([height, count]) => ({ height, count })).sort((a, b) => b.count - a.count || b.height - a.height);
  const top = heights[0] as { height: number; count: number };
  const next = heights[1];
  const share = top.count / boxes.length;
  const clear = next === undefined || (share >= CLEAR_SHARE && top.count >= next.count * CLEAR_LEAD);
  const notes: string[] = [];
  let chosen: number;
  let from: string;
  const pct = Math.round(share * 100);
  if (clear) {
    chosen = top.height;
    from = `the height most buttons and fields share: ${top.count} of ${boxes.length} (${pct}%) are ${top.height}px`;
  } else if (primary.length > 0) {
    const p = [...primary.reduce((m, h) => m.set(h, (m.get(h) ?? 0) + 1), new Map<number, number>())].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] as [number, number];
    chosen = p[0];
    from = `the height of the primary button (${p[0]}px), because no height is clearly the most shared: the most shared, ${top.height}px, is ${top.count} of ${boxes.length}`;
  } else {
    chosen = top.height;
    from = `the most shared height of buttons and fields, ${top.height}px (${top.count} of ${boxes.length}), though no height is clearly the most shared and no primary button was found`;
    notes.push('No height of buttons and fields is clearly the most shared, and no primary button was found to settle it. Check the tap size by eye.');
  }
  if (chosen < floor) {
    notes.push(`The site's controls are ${chosen}px tall, under the ${floor}px the check allows, so the tap size is ${floor}px and those controls will be drawn taller.`);
    from = `${from}, raised to the ${floor}px floor`;
  }
  const value = Math.max(floor, chosen);
  const seen = new Map<string, TapException>();
  for (const c of controls) {
    if (!counted(c) || c.height > value - CLEARLY_SMALLER) continue;
    const key = `${c.route}\u0000${c.selector}`;
    const at = seen.get(key);
    if (at === undefined || c.height < at.height) seen.set(key, { route: c.route, selector: c.selector, kind: c.kind, height: c.height });
  }
  const exceptions = [...seen.values()].sort((a, b) => a.height - b.height || a.route.localeCompare(b.route) || a.selector.localeCompare(b.selector));
  return { value, from, heights, total: boxes.length, textOnly, exceptions, notes };
}
