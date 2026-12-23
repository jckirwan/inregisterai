/** One thing the check found wrong, in plain words. */
export interface Problem {
  /** Example: "IR101". The first digit is the area. */
  readonly code: string;
  readonly severity: 'error' | 'warning';
  /** One plain sentence saying what is wrong. */
  readonly message: string;
  /** The file (relative to the definition root) and, when useful, the path inside it. */
  readonly where: string;
  /** One plain sentence saying what to do instead. */
  readonly fix?: string;
}

function build(severity: Problem['severity'], code: string, message: string, where: string, fix?: string): Problem {
  return fix === undefined ? { code, severity, message, where } : { code, severity, message, where, fix };
}

export function error(code: string, message: string, where: string, fix?: string): Problem {
  return build('error', code, message, where, fix);
}

export function warning(code: string, message: string, where: string, fix?: string): Problem {
  return build('warning', code, message, where, fix);
}

/** How much a check may find before it stops: the errors, and the letters of every problem together. */
export interface Room {
  readonly errors: number;
  readonly letters: number;
}

/** Thrown by a check that was given `room` and found more than fits in it. */
export class TooMuchFound extends Error {}

const letters = (problem: Problem): number => problem.message.length + problem.where.length + (problem.fix?.length ?? 0);

export function roomFor(problems: readonly Problem[]): Room {
  return { errors: problems.filter(problem => problem.severity === 'error').length, letters: problems.reduce((sum, problem) => sum + letters(problem), 0) };
}

/** What is left in the check that is running. Without `room`, a check finds everything there is. */
let left = { errors: Number.POSITIVE_INFINITY, letters: Number.POSITIVE_INFINITY };

export function within<T>(room: Room | undefined, run: () => T): T {
  if (room === undefined) return run();
  const before = left;
  left = { ...room };
  try {
    return run();
  } finally {
    left = before;
  }
}

/** The list a rule gives back. It counts what is put in it, as one change may have a problem for each pair of its parts. */
class ProblemList extends Array<Problem> {
  static override get [Symbol.species](): ArrayConstructor {
    return Array;
  }

  override push(...found: Problem[]): number {
    for (const problem of found) {
      if (problem.severity === 'error') left.errors -= 1;
      left.letters -= letters(problem);
      super.push(problem);
    }
    if (left.errors < 0 || left.letters < 0) throw new TooMuchFound();
    return this.length;
  }
}

export function problemList(): Problem[] {
  return new ProblemList();
}

/** The areas the codes are grouped into, by the first digit of the number. */
export const AREAS: Readonly<Record<string, string>> = {
  '1': 'Shared list and structure',
  '2': 'Text and words',
  '3': 'Binding',
  '4': 'Duplicates',
  '5': 'Brands',
  '6': 'Contract',
  '7': 'The registry',
  '8': 'Assets',
};

export function areaOf(code: string): string {
  return AREAS[code.charAt(2)] ?? 'Other';
}

/** The most names one sentence lists. Nobody reads more, and one long list in each of many problems would fill the memory. */
const MOST_LISTED = 200;

/** `"a", "b" and "c"` */
export function quoteList(names: readonly string[]): string {
  if (names.length > MOST_LISTED) return `${names.slice(0, MOST_LISTED).map(name => `"${name}"`).join(', ')} and ${names.length - MOST_LISTED} more`;
  const quoted = names.map(name => `"${name}"`);
  if (quoted.length <= 1) return quoted.join('');
  return `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1] ?? ''}`;
}

const listedOnce = new WeakMap<object, string>();

/** The names in a record or a map, as `quoteList` says them. Many problems may name the same one, so it is written once. '' for none. */
export function quoteNames(record: Readonly<Record<string, unknown>> | ReadonlyMap<string, unknown> | undefined, before = ''): string {
  if (typeof record !== 'object' || record === null) return quoteList(Object.keys(record ?? {}).map(name => `${before}${name}`));
  let found = listedOnce.get(record);
  if (found === undefined) listedOnce.set(record, (found = quoteList((record instanceof Map ? [...(record as ReadonlyMap<string, unknown>).keys()] : Object.keys(record)).map(name => `${before}${name}`))));
  return found;
}

/**
 * Makes a line from the shared library's shape comparison easier to read.
 * `"[].features" is needed` becomes `"features" (in each item) is needed`.
 */
export function plainIssue(issue: string): string {
  return issue.replace(/"([^"]*\[[^"]*)"/g, (_whole: string, path: string) => {
    const name = path.replace(/\[\d*\]\.?/g, '').replace(/\.$/, '');
    return name === '' ? 'each item' : `"${name}" (in each item)`;
  });
}

export function plainIssues(issues: readonly string[]): string {
  return issues.map(plainIssue).join('; ');
}

/** The fix for a use of the image's old link settings, which moved to the linked-image recipe (issue 268). */
export const IMAGE_LINK_FIX = 'The image draws no link of its own now (issue 268). Use the "linked-image" recipe, which takes name, opens and newwindowlabel, or put the image in the picture slot of an "outside-link" whose href comes from the "picture-file" helper.';
