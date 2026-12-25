import type { Problem } from '../../check/src/index.ts';
import type { CardDraft } from './cards.ts';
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
  /** The check's code, or `component` for a library component with no shared block yet. */
  readonly code: string;
  /** The recipe a to-do item of kind `api` names. */
  readonly recipe?: string;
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

/** The code of a to-do item that is a library component, not a refusal of the check. */
export const COMPONENT = 'component';

/**
 * A to-do item for each library component the shared list does not have. The findings it points at are the ones in the
 * component's own file, and anywhere it is copied by hand.
 */
export function componentTodo(cards: readonly CardDraft[], file: FindingsFile, where: (path: string) => string): TodoItem[] {
  return cards
    .filter(card => card.match !== 'matched')
    .map(card => {
      const place = where(card.export.file);
      const related = file.findings.filter(f => f.file === place);
      const like = card.like === undefined ? '' : ` It looks like the shared block ${card.like}.`;
      return {
        code: COMPONENT,
        severity: 'warning' as const,
        message: `${card.export.name} has no block in the shared list.${like}`,
        fix:
          card.like === undefined
            ? `Find the job it does. Use a shared block if one does it, or add ${card.name} as a block with web code the check accepts.`
            : `Use ${card.like} where ${card.export.name} is used, if it does the same job. If it does not, add ${card.name} as a block.`,
        where: [place],
        clears: related.length,
        findings: related.slice(0, 5).map(({ file: f, line, what, key }) => ({ file: f, line, what, ...(key === undefined ? {} : { key }) })),
      };
    });
}

/** The code of a to-do item that is a hand-written call the draft could not write. */
export const CALL = 'call';

/** A to-do item for the hand-written calls the draft could not write, grouped by the reason. */
export function callTodo(left: readonly { finding: FindingRow; reason: string }[]): TodoItem[] {
  const byReason = new Map<string, FindingRow[]>();
  for (const { finding, reason } of left) byReason.set(reason, [...(byReason.get(reason) ?? []), finding]);
  return [...byReason].map(([reason, findings]) => ({
    code: CALL,
    severity: 'warning' as const,
    message: `${findings.length} backend call${findings.length === 1 ? '' : 's'} written by hand could not be drafted as a contract entry: ${reason}.`,
    fix: 'Write the call into contract/calls.json by hand: its method and address, and what it is for. Then send the screen through the contract by name.',
    where: [...new Set(findings.map(f => f.file))],
    clears: findings.length,
    findings: findings.slice(0, 5).map(({ file: f, line, what, key }) => ({ file: f, line, what, ...(key === undefined ? {} : { key }) })),
  }));
}

/** How many places an `api` item shows before it says how many more there are. */
const API_PLACES = 40;

/** The one thing about the drafted calls only a person knows: what the backend answers and takes. */
export function backendTodo(calls: readonly { readonly name: string }[]): TodoItem[] {
  if (calls.length === 0) return [];
  return [
    {
      code: 'backend',
      severity: 'warning',
      message: `${calls.length} drafted call${calls.length === 1 ? ' has' : 's have'} no shape yet: ${calls.slice(0, 12).map(call => call.name).join(', ')}${calls.length > 12 ? ` and ${calls.length - 12} more` : ''}.`,
      fix: 'Before a screen reads one, fill in what it returns and takes, in contract/backend.json from your backend and in contract/calls.json (register can send "calls"). Say what each is for.',
      where: ['contract/backend.json', 'contract/calls.json'],
      clears: 0,
      findings: [],
    },
  ];
}

/** The to-do list as a markdown page. */
export function todoMarkdown(items: readonly TodoItem[]): string {
  if (items.length === 0) return '# Migration to-do list\n\nThe check has no refusals for this draft.\n';
  const lines = [
    '# Migration to-do list',
    '',
    'Each item is a refusal from the check, or a library component with no shared block yet. Most findings first. Fix them in this order.',
    '',
  ];
  items.forEach((item, i) => {
    if (item.code === 'api') {
      lines.push(`## ${i + 1}. API: ${item.message}`, '', `Fix: ${item.fix}`, '', `Places: ${item.where.length}.`, '');
      for (const f of item.findings.slice(0, API_PLACES)) lines.push(`- ${f.file}:${f.line} ${f.what}`);
      if (item.findings.length > API_PLACES) lines.push(`- and ${item.findings.length - API_PLACES} more in todo.json`);
      lines.push('');
      return;
    }
    lines.push(`## ${i + 1}. ${item.code === COMPONENT ? 'Component' : item.code === CALL ? 'Call' : item.code === 'swap' ? 'Swap' : item.code === 'state' ? 'State' : item.code}: ${item.message}`, '');
    if (item.fix !== undefined) lines.push(`Fix: ${item.fix}`, '');
    lines.push(`Places: ${item.where.length}. Findings in this area: ${item.clears}.`, '');
    for (const f of item.findings) lines.push(`- ${f.file}:${f.line} ${f.what}`);
    if (item.clears > item.findings.length) lines.push(`- and ${item.clears - item.findings.length} more in findings.json`);
    lines.push('');
  });
  return `${lines.join('\n')}`;
}
