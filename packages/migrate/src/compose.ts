import type { FindingRow, FindingsFile } from './findings.ts';
import type { TodoItem } from './todo.ts';

/**
 * What the scan saw held by hand (records 0053 and 0054): overlays, key handling and local state. No card is drafted for
 * them, since a stub with none of the screen's content only has to be deleted again. Each file is a to-do item that
 * names what to build from.
 */
const COMPOSED = new Set(['hand-rolled-overlay', 'hand-rolled-behaviour', 'local-ui-state']);
const JOBS: Readonly<Record<string, string>> = {
  'The Escape key handled by hand.': 'dismiss',
  'Arrow keys handled by hand.': 'roving-focus',
  'The Tab key handled by hand to keep focus inside.': 'trap-focus',
};

/** The name in a local-ui-state finding, such as `showTable`. */
function stateName(finding: FindingRow): string | undefined {
  return /held by hand: (\w+)\.$/.exec(finding.what)?.[1];
}

/** The behaviour a hand-rolled-behaviour finding stands for. */
export function jobOf(finding: FindingRow): string | undefined {
  return JOBS[finding.what];
}

const some = (names: readonly string[]): string => [...new Set(names)].join(', ');

/** To-do items for what is held by hand, one for each file, and for values formatted in code. */
export function composeTodo(file: FindingsFile): TodoItem[] {
  const items: TodoItem[] = [];
  const byFile = new Map<string, FindingRow[]>();
  for (const finding of file.findings) {
    if (COMPOSED.has(finding.kind)) byFile.set(finding.file, [...(byFile.get(finding.file) ?? []), finding]);
  }
  for (const [path, rows] of [...byFile].sort((a, b) => a[0].localeCompare(b[0]))) {
    const overlay = rows.some(row => row.kind === 'hand-rolled-overlay');
    const jobs = rows.flatMap(row => jobOf(row) ?? []).filter(job => !overlay || job === 'roving-focus');
    const held = rows.flatMap(row => (row.kind === 'local-ui-state' ? (stateName(row) ?? []) : []));
    const holds = [overlay ? 'a window built by hand' : '', jobs.length === 0 ? '' : 'keys handled by hand', held.length === 0 ? '' : `values held by hand (${some(held)})`].filter(one => one !== '');
    const does = [
      overlay ? 'Register the recipe `dialog` or `drawer` by name, under your own name with "as", or a composition of your own on the overlay stack.' : '',
      jobs.length === 0 ? '' : `Put the ${some(jobs)} behaviour on the atom that needs it, or use a recipe that has it.`,
      held.length === 0 ? '' : 'A composition holds each value under "local". A recipe may hold it already.',
    ].filter(one => one !== '');
    items.push({
      code: 'by-hand',
      severity: 'warning',
      message: `${path} has ${holds.join(', ') || 'behaviour written by hand'}.`,
      fix: does.join(' '),
      where: [path],
      clears: rows.length,
      findings: rows.slice(0, 5).map(({ file: f, line, what, key }) => ({ file: f, line, what, ...(key === undefined ? {} : { key }) })),
    });
  }
  const formatted = file.findings.filter(f => f.kind === 'hand-formatted-value');
  if (formatted.length > 0) {
    items.push({
      code: 'format',
      severity: 'warning',
      message: 'Values are formatted in code. The content layer owns money, number and date formatters (record 0054), and they are not built yet, so the draft cannot write them.',
      fix: 'Leave the formatting in place for now, and list these places so each can move to a formatter when they exist.',
      where: [...new Set(formatted.map(f => f.file))],
      clears: formatted.length,
      findings: formatted.slice(0, 5).map(({ file: f, line, what, key }) => ({ file: f, line, what, ...(key === undefined ? {} : { key }) })),
    });
  }
  return items;
}
