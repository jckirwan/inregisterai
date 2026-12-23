/**
 * The events a composition raises itself, by name: each `raise` step of an `on`, anywhere in it (0053).
 *
 * A page hears such an event only when the composition raises it, never the same name from a block inside, and the check
 * follows only what the raise hands over (0092). A name a card lists and never raises is the block's own event, passed on.
 */
export function raisedIn(composition: unknown, found: Set<string> = new Set()): ReadonlySet<string> {
  if (Array.isArray(composition)) for (const one of composition) raisedIn(one, found);
  else if (typeof composition === 'object' && composition !== null) {
    for (const [key, value] of Object.entries(composition)) {
      if (key !== 'on') {
        raisedIn(value, found);
        continue;
      }
      for (const written of Object.values((value ?? {}) as Readonly<Record<string, unknown>>)) {
        for (const step of Array.isArray(written) ? written : [written]) {
          const name = (step as { raise?: unknown } | null)?.raise;
          if (typeof name === 'string') found.add(name);
        }
      }
    }
  }
  return found;
}
