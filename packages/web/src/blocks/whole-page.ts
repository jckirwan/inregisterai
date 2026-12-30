/**
 * Work that has the browser style the whole page again, such as taking a stylesheet out, waits here for a moment when that is
 * about to happen anyway, so the two cost one pass (issue 535). On a slow phone each pass is about 80 ms.
 */
const waiting = new Set<() => void>();

/** Runs `work` the next time the whole page is about to be styled again. What it gives back stops the wait. */
export function withNextPass(work: () => void): () => void {
  waiting.add(work);
  return () => void waiting.delete(work);
}

/** Called by what has just written something the whole page inherits, with nothing measured since. */
export function passComing(): void {
  for (const work of [...waiting]) work();
}
