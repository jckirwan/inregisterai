/** What `draw-scenario.ts` reports, and what it must show, in the real browser and in the fake DOM alike. Kept apart so a runner can read it without a DOM. */

export interface Seen {
  readonly elements: number;
  /** Every element there before is there after, but for the server's own stylesheet at the top of a page it drew. */
  readonly sameNodes: boolean;
  readonly added: number;
  readonly removed: number;
  /** Where nodes were taken out, as `parent < child`, so a failure names the block that did it. */
  readonly removedAt: readonly string[];
  /** The blocks nodes were taken out of: the nearest element named `ir-` above each place. */
  readonly removedIn: readonly string[];
  /** Where nodes were added, as `parent > child`. */
  readonly addedAt: readonly string[];
  /** Attributes written, as `element.attribute`. */
  readonly attributes: readonly string[];
}

export interface DrawReport {
  readonly firstDraw: Record<string, Seen>;
  readonly upgrade: Record<string, Seen>;
  readonly takeover: Record<string, Seen>;
  readonly errors: string[];
}

/** What each part of the report must show, on every page, in a real browser and in the fake DOM alike. */
/**
 * The atoms that adopt what a server drew inside them as they wake: they take no node out (issue 184). The others still draw
 * their inside again when they wake over a server's page, and join this list one by one as each is made to adopt. The runtime
 * adopts every block's own element whatever this list says (`takeover`).
 */
export const ADOPTING: readonly string[] = ['ir-badge', 'ir-code-sample', 'ir-field-label', 'ir-heading', 'ir-highlight', 'ir-inline-code', 'ir-key', 'ir-rich-text', 'ir-skip-link', 'ir-text'];

export const DRAW_EXPECTED = {
  firstDraw: 'drawn into an empty element, a page takes no node out: nothing is drawn twice',
  upgrade: "a server's HTML put on the page gains only the page's element, and the atoms that adopt take no node out as they wake",
  takeover: "the runtime adopts the server's HTML: the same elements, no node added, and none taken out but the server's own stylesheet, and a plot's drawing, which is made at the size of its box",
} as const;

/** Whether one page keeps the promise for one part of the report. */
function holds(kind: keyof typeof DRAW_EXPECTED, seen: Seen): boolean {
  if (kind === 'firstDraw') return seen.removed === 0;
  if (kind === 'upgrade') return seen.addedAt.some(place => place.endsWith('> div')) && !seen.removedIn.some(block => ADOPTING.includes(block));
  // The server's rules for columns it could not measure hold only until the page wakes, so their one element goes (issue 523).
  return seen.sameNodes && seen.added === 0 && (seen.removed === 0 || (seen.removed === 1 && seen.removedAt.join() === 'div < style'));
}

/** What breaks the promise for one part of the report, one line per page. An empty list means it holds. */
export function judgeDraw(report: DrawReport, kind: keyof typeof DRAW_EXPECTED): string[] {
  const broken: string[] = [];
  for (const [route, seen] of Object.entries(report[kind])) {
    if (holds(kind, seen)) continue;
    const inside = kind === 'upgrade' ? ` in ${seen.removedIn.filter(block => ADOPTING.includes(block)).join(', ')}` : '';
    broken.push(`${kind} ${route}: ${seen.added} added, ${seen.removed} taken out${inside}${seen.sameNodes ? '' : ', elements replaced'} (${[...seen.removedAt, ...seen.addedAt].slice(0, 12).join(', ')})`);
  }
  return broken;
}
