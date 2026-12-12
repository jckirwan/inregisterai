import type { Problem } from '../../check/src/index.ts';
import type { FindingKind, FindingRow, FindingsFile } from './findings.ts';

/** The kinds of finding a refusal area guards, by the first digit of the code's number (IR5xx is brands). */
const AREA_KINDS: Readonly<Record<string, readonly FindingKind[]>> = {
  '1': ['hand-rolled-control', 'likely-copy', 'accessibility-gap'],
  '2': ['typed-in-words'],
  '3': ['hand-rolled-control'],
  '4': ['likely-copy'],
  '5': ['typed-in-colour'],
  '6': ['hand-written-call'],
};

export interface TodoItem {
  readonly code: string;
  readonly severity: Problem['severity'];
  /** The first refusal's sentence, and its fix. */
  readonly message: string;
  readonly fix?: string;
  /** Every place the check named. */
  readonly where: readonly string[];
  /** How many findings are in the area this refusal guards: the most fixing it can unlock. */
  readonly clears: number;
  /** Up to five of those findings, so each item points at real code. */
  readonly findings: readonly Pick<FindingRow, 'file' | 'line' | 'what' | 'key'>[];
}

/** The check's refusals, grouped by code and ordered by how many findings each one guards. */
export function makeTodo(problems: readonly Problem[], file: FindingsFile): TodoItem[] {
  const byCode = new Map<string, Problem[]>();
  for (const p of problems) byCode.set(p.code, [...(byCode.get(p.code) ?? []), p]);
  const items: TodoItem[] = [];
  for (const [code, list] of byCode) {
    const first = list[0] as Problem;
    const kinds = AREA_KINDS[code.charAt(2)] ?? [];
    const related = file.findings.filter(f => kinds.includes(f.kind));
    items.push({
      code,
      severity: list.some(p => p.severity === 'error') ? 'error' : 'warning',
      message: first.message,
      ...(first.fix === undefined ? {} : { fix: first.fix }),
      where: [...new Set(list.map(p => p.where))],
      clears: related.length,
      findings: related.slice(0, 5).map(({ file: f, line, what, key }) => ({ file: f, line, what, ...(key === undefined ? {} : { key }) })),
    });
  }
  return items.sort((a, b) => b.clears - a.clears || b.where.length - a.where.length || a.code.localeCompare(b.code));
}

/** The to-do list as a markdown page. */
export function todoMarkdown(items: readonly TodoItem[]): string {
  if (items.length === 0) return '# Migration to-do list\n\nThe check has no refusals for this draft.\n';
  const lines = ['# Migration to-do list', '', 'Each item is a refusal from the check, most findings first. Fix them in this order.', ''];
  items.forEach((item, i) => {
    lines.push(`## ${i + 1}. ${item.code}: ${item.message}`, '');
    if (item.fix !== undefined) lines.push(`Fix: ${item.fix}`, '');
    lines.push(`Places: ${item.where.length}. Findings in this area: ${item.clears}.`, '');
    for (const f of item.findings) lines.push(`- ${f.file}:${f.line} ${f.what}`);
    if (item.clears > item.findings.length) lines.push(`- and ${item.clears - item.findings.length} more in findings.json`);
    lines.push('');
  });
  return `${lines.join('\n')}`;
}
