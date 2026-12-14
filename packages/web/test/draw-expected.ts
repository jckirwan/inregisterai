/** What `draw-scenario.ts` reports, and what it must show, in the real browser and in the fake DOM alike. Kept apart so a runner can read it without a DOM. */

export interface Seen {
  readonly elements: number;
  /** Every element there before is there after. */
  readonly sameNodes: boolean;
  readonly added: number;
  readonly removed: number;
  /** Where nodes were taken out, as `parent < child`, so a failure names the block that did it. */
  readonly removedAt: readonly string[];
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
export const DRAW_EXPECTED = {
  firstDraw: 'drawn into an empty element, a page takes no node out: nothing is drawn twice',
  upgrade: "a server's HTML put on the page gains only the page's element, and its blocks take no node out as they wake",
  takeover: "the runtime adopts the server's HTML: the same elements, no node added or taken out",
} as const;

/** What breaks the promise for one part of the report, one line per page. An empty list means it holds. */
export function judgeDraw(report: DrawReport, kind: keyof typeof DRAW_EXPECTED): string[] {
  const broken: string[] = [];
  for (const [route, seen] of Object.entries(report[kind])) {
    const ok = kind === 'firstDraw' ? seen.removed === 0 : kind === 'upgrade' ? seen.removed === 0 && seen.added === 1 : seen.sameNodes && seen.added === 0 && seen.removed === 0;
    if (!ok) broken.push(`${kind} ${route}: ${seen.added} added, ${seen.removed} taken out${seen.sameNodes ? '' : ', elements replaced'} (${seen.removedAt.slice(0, 12).join(', ')})`);
  }
  return broken;
}
