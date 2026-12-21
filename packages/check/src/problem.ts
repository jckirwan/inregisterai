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

/** `"a", "b" and "c"` */
export function quoteList(names: readonly string[]): string {
  const quoted = names.map(name => `"${name}"`);
  if (quoted.length <= 1) return quoted.join('');
  return `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1] ?? ''}`;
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
