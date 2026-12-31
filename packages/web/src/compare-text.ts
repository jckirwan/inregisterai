/**
 * Two texts compared, line by line, and a changed line part by part (word by word). Pure, so the helper `text-changes` and
 * the code sample say the same thing.
 */
export interface ChangedPart {
  readonly text: string;
  readonly changed: boolean;
}

export interface ChangedLine {
  /** Its place in the answer, so a list may repeat over the lines. */
  readonly key: string;
  readonly kind: 'same' | 'added' | 'removed';
  readonly text: string;
  readonly parts: readonly ChangedPart[];
}

/**
 * The most pairs compared at once. Past it, what differs is all taken out and all put in, which is still true. It is also the
 * most that all the changed lines of one call compare between them: past that, the pairs left are not marked word by word.
 */
const MOST_PAIRS = 1_000_000;

type Step = readonly [kind: ChangedLine['kind'], text: string];

/** The longest run the two share, kept in order; what is only in the first is removed, and only in the second added. */
function steps(before: readonly string[], after: readonly string[], spend: (work: number) => void, budget: { left: number } = { left: MOST_PAIRS }): Step[] | undefined {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end += 1;
  const a = before.slice(start, before.length - end);
  const b = after.slice(start, after.length - end);
  const out: Step[] = before.slice(0, start).map(text => ['same', text]);
  spend(before.length + after.length);
  if (a.length * b.length > MOST_PAIRS) {
    for (const text of a) out.push(['removed', text]);
    for (const text of b) out.push(['added', text]);
  } else if (a.length * b.length > budget.left) {
    return undefined;
  } else {
    budget.left -= a.length * b.length;
    spend(a.length * b.length);
    const width = b.length + 1;
    const shared = new Uint32Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i -= 1) {
      for (let j = b.length - 1; j >= 0; j -= 1) {
        shared[i * width + j] = a[i] === b[j] ? shared[(i + 1) * width + j + 1]! + 1 : Math.max(shared[(i + 1) * width + j]!, shared[i * width + j + 1]!);
      }
    }
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) {
        out.push(['same', a[i]!]);
        i += 1;
        j += 1;
      } else if (j >= b.length || (i < a.length && shared[(i + 1) * width + j]! >= shared[i * width + j + 1]!)) {
        out.push(['removed', a[i]!]);
        i += 1;
      } else {
        out.push(['added', b[j]!]);
        j += 1;
      }
    }
  }
  for (const text of before.slice(before.length - end)) out.push(['same', text]);
  return out;
}

const WORDS = /\s+|[\p{L}\p{N}_]+|[\s\S]/gu;

/** The parts of one side of a changed pair: the words the other side does not have are marked changed. */
function partsOf(found: readonly Step[], side: 'added' | 'removed'): ChangedPart[] {
  const parts: ChangedPart[] = [];
  for (const [kind, text] of found) {
    if (kind !== 'same' && kind !== side) continue;
    const changed = kind === side;
    const last = parts[parts.length - 1];
    if (last !== undefined && last.changed === changed) parts[parts.length - 1] = { text: last.text + text, changed };
    else parts.push({ text, changed });
  }
  return parts;
}

export function compareText(before: string, after: string, spend: (work: number) => void = () => {}): ChangedLine[] {
  const lines = (text: string): string[] => (text === '' ? [] : text.split(/\r?\n/));
  // The lines have the whole of one comparison, so this always answers.
  const found = steps(lines(before), lines(after), spend)!;
  const budget = { left: MOST_PAIRS };
  const parts: ChangedPart[][] = found.map(([, text]) => [{ text, changed: false }]);
  // A run of removed lines followed by added ones is the same lines changed: each pair is compared word by word.
  for (let at = 0; at < found.length; ) {
    let removed = at;
    while (found[removed]?.[0] === 'removed') removed += 1;
    let added = removed;
    while (found[added]?.[0] === 'added') added += 1;
    for (let pair = 0; budget.left > 0 && at + pair < removed && removed + pair < added; pair += 1) {
      const words = steps(found[at + pair]![1].match(WORDS) ?? [], found[removed + pair]![1].match(WORDS) ?? [], spend, budget);
      if (words === undefined) continue;
      parts[at + pair] = partsOf(words, 'removed');
      parts[removed + pair] = partsOf(words, 'added');
    }
    at = added > at ? added : at + 1;
  }
  return found.map(([kind, text], index) => ({ key: String(index + 1), kind, text, parts: parts[index]! }));
}
