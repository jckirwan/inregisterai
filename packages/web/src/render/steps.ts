/**
 * Drawing a long page in steps (0121): what fills the screen is drawn first, the browser paints it, and the rest follows a
 * little at a time, from the top down. A part still to come is a piece that draws nothing. Each step is the walk every change
 * to the page makes, so there is one way to draw.
 */

/** How many blocks are drawn before the first paint, and in each step after it. */
const FIRST = 120;
const STEP = 120;

/** The layout blocks a part may be left out of for a moment. Any other block, such as a table, a form or a card, is drawn whole. */
const OPEN: ReadonlySet<string> = new Set(['stack', 'container', 'columns']);
/** Blocks that take their children once, so none of theirs is left out, while a layout block inside them may still have gaps. */
const THROUGH: ReadonlySet<string> = new Set(['region']);

/** Whether a part may be left out here: `yes`; `through`, not here but further in; or `no`, nor anywhere inside. */
type Room = 'yes' | 'through' | 'no';

export interface Steps {
  /** The number of blocks made at which this step stops. */
  limit: number;
  room: Room;
  /** Whether this walk left a part out. */
  waiting: boolean;
}

export const steps = (): Steps => ({ limit: FIRST, room: 'yes', waiting: false });

/** Whether the next part of a list is left for a later step. */
export function leaveOut(at: Steps | undefined, made: number): boolean {
  if (at === undefined || at.room !== 'yes' || made < at.limit) return false;
  at.waiting = true;
  return true;
}

/** Draws what a node holds, with the room for gaps the node gives. */
export function within<T>(at: Steps | undefined, use: string | undefined, whole: boolean, draw: () => T): T {
  if (at === undefined) return draw();
  const before = at.room;
  if (before !== 'no') at.room = whole ? 'no' : use === undefined ? before : OPEN.has(use) ? 'yes' : THROUGH.has(use) ? 'through' : 'no';
  try {
    return draw();
  } finally {
    at.room = before;
  }
}

/** When the person last pressed Back or Forward. The browser puts the page back where it was, so it needs its full height. */
let travelled = Number.NEGATIVE_INFINITY;
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  // A router that raises the event itself to say it moved is not a person pressing Back: the browser marks its own.
  window.addEventListener('popstate', event => { if (event.isTrusted) travelled = performance.now(); }, { capture: true });
}

/** Whether a page drawn now starts at its top. One opened at a place on it, by Back, a reload or a `#name`, is drawn whole. */
export function startsAtTop(): boolean {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return false;
  if (window.location.hash !== '' || performance.now() - travelled < 1000) return false;
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const cameBack = entry !== undefined && entry.type !== 'navigate' && !moved;
  moved = true;
  return !cameBack;
}
/** Whether a page has been drawn since the document loaded: only the first one is put back where it was by a reload. */
let moved = false;

/** Runs a step once the browser has painted, or soon after in a tab that is not shown, where nothing is painted. */
export function afterPaint(run: () => void): void {
  let ran = false;
  const once = (): void => {
    if (ran) return;
    ran = true;
    run();
  };
  requestAnimationFrame(() => setTimeout(once));
  setTimeout(once, 200);
}

/** Draws the rest, a step after each paint. `walk` walks the page again and says whether it is still the page drawn. */
export function drawRest(at: Steps, made: () => number, walk: () => boolean, done: () => void): void {
  afterPaint(() => {
    at.limit = made() + STEP;
    at.waiting = false;
    if (!walk()) return;
    if (at.waiting) drawRest(at, made, walk, done);
    else done();
  });
}
