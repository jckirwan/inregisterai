import { AREAS, areaOf } from './problem.ts';
import type { Problem } from './problem.ts';

export interface Summary {
  readonly errors: number;
  readonly warnings: number;
  readonly passed: boolean;
  readonly text: string;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function summarize(problems: readonly Problem[]): Summary {
  const errors = problems.filter(problem => problem.severity === 'error').length;
  const warnings = problems.length - errors;
  const passed = errors === 0;
  const counts = `${plural(errors, 'error')}, ${plural(warnings, 'warning')}`;
  const text = passed ? `Check passed: ${counts}.` : `Check failed: ${counts}. The definition is refused until the errors are fixed.`;
  return { errors, warnings, passed, text };
}

function formatProblem(problem: Problem): string {
  const lines = [`  ${problem.code}  ${problem.severity}  ${problem.message}`, `         where: ${problem.where}`];
  if (problem.fix !== undefined) lines.push(`         fix:   ${problem.fix}`);
  return lines.join('\n');
}

/** The report a person reads: problems grouped by area, then one summary line. */
export function formatReport(problems: readonly Problem[]): string {
  const blocks: string[] = [];
  for (const area of [...Object.values(AREAS), 'Other']) {
    const inArea = problems.filter(problem => areaOf(problem.code) === area);
    if (inArea.length === 0) continue;
    blocks.push([area, ...inArea.map(formatProblem)].join('\n\n'));
  }
  return [...blocks, summarize(problems).text].join('\n\n');
}
