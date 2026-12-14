import { screenOf } from './draft.ts';
import type { FindingRow, FindingsFile } from './findings.ts';
import type { TodoItem } from './todo.ts';

/**
 * Compositions drafted from the scan's new kinds (records 0053 and 0054).
 * A hand-built overlay becomes an overlay with handles and behaviours, state held by hand becomes a local value,
 * and nothing is written as a new coded block. What a person must finish is returned as notes.
 */
export interface CompositionDraft {
  /** The composition's name: the screen's name in kebab case. */
  readonly name: string;
  /** The source file the findings are in. */
  readonly file: string;
  readonly card: Record<string, unknown> & { readonly local?: Readonly<Record<string, unknown>> };
  /** What the draft could not do, as whole sentences. */
  readonly notes: readonly string[];
}

const COMPOSED = new Set(['hand-rolled-overlay', 'hand-rolled-behaviour', 'local-ui-state']);
const JOBS: Readonly<Record<string, string>> = {
  'The Escape key handled by hand.': 'dismiss',
  'Arrow keys handled by hand.': 'roving-focus',
  'The Tab key handled by hand to keep focus inside.': 'trap-focus',
};
const TOGGLE = /^(?:is|show|has|open|expanded|collapsed|visible|shown|checked|hovered|focused|sent|done)/i;

/** The name in a local-ui-state finding, such as `showTable`. */
function stateName(finding: FindingRow): string | undefined {
  return /held by hand: (\w+)\.$/.exec(finding.what)?.[1];
}

/** The behaviour a hand-rolled-behaviour finding stands for. */
export function jobOf(finding: FindingRow): string | undefined {
  return JOBS[finding.what];
}

/** A composition name is lower case with no break: `showTable` is a local value called `showtable`. */
const localName = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function uniqueName(base: string, taken: Set<string>): string {
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base}-${n}`;
  taken.add(name);
  return name;
}

function overlayCard(name: string, file: string, jobs: readonly string[]): Record<string, unknown> {
  const behaviours = [...new Set(['dismiss', 'trap-focus', ...jobs.filter(job => job === 'dismiss' || job === 'trap-focus')])].map(job => ({ [job]: { active: '@open.window' } }));
  return {
    name,
    level: 'molecule',
    kind: 'composition',
    purpose: `A window drafted from ${file}, made of atoms and behaviours. It is on the overlay stack: place it with a handle, and open it with { "open": "window" }. Edit this sentence to say what it asks.`,
    text: {
      title: { shape: 'plain', required: true, purpose: 'Names the window.' },
      message: { shape: 'plain', required: true, purpose: 'Says what it asks.' },
    },
    composition: [
      {
        overlay: {
          width: 'small',
          labelledby: '@handle.title',
          handle: 'window',
          behaviours,
          children: [
            {
              stack: {
                gap: 3,
                children: [{ heading: { rank: 2, text: '@text.title', handle: 'title' } }, { text: { text: '@text.message' } }],
              },
            },
          ],
        },
      },
    ],
  };
}

function plainCard(name: string, file: string): Record<string, unknown> {
  return {
    name,
    level: 'molecule',
    kind: 'composition',
    purpose: `A part of ${file} drafted as a composition of atoms. Edit this sentence to say what it is for.`,
    text: { title: { shape: 'plain', required: true, purpose: 'Names the part.' } },
    composition: [{ stack: { gap: 3, children: [{ heading: { rank: 2, text: '@text.title', handle: 'title' } }] } }],
  };
}

/** One composition for each file the scan found an overlay, key handling or local state in. */
export function draftCompositions(file: FindingsFile): CompositionDraft[] {
  const byFile = new Map<string, FindingRow[]>();
  for (const finding of file.findings) {
    if (COMPOSED.has(finding.kind)) byFile.set(finding.file, [...(byFile.get(finding.file) ?? []), finding]);
  }
  const taken = new Set<string>();
  const drafts: CompositionDraft[] = [];
  for (const [path, rows] of [...byFile.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const name = uniqueName(screenOf(path), taken);
    const jobs = rows.filter(r => r.kind === 'hand-rolled-behaviour').map(jobOf).filter((job): job is string => job !== undefined);
    const overlay = rows.some(r => r.kind === 'hand-rolled-overlay');
    const notes: string[] = [];
    const card: Record<string, unknown> = overlay ? overlayCard(name, path, jobs) : plainCard(name, path);
    const local: Record<string, unknown> = {};
    for (const row of rows) {
      const held = row.kind === 'local-ui-state' ? stateName(row) : undefined;
      if (held === undefined) continue;
      const key = localName(held);
      if (key === '' || local[key] !== undefined) continue;
      const boolean = TOGGLE.test(held);
      local[key] = { shape: boolean ? 'boolean' : 'string', start: boolean ? false : '', purpose: `Held by hand in ${path} as ${held}. Say what it shows.` };
    }
    if (Object.keys(local).length > 0) card.local = local;
    for (const job of new Set(jobs)) {
      if (overlay && (job === 'dismiss' || job === 'trap-focus')) continue;
      notes.push(`Put the ${job} behaviour on the atom that ${job === 'dismiss' ? 'puts something away' : job === 'roving-focus' ? 'holds the items the arrow keys move between' : 'must keep focus inside'}, in ${name}.`);
    }
    drafts.push({ name, file: path, card: card as CompositionDraft['card'], notes });
  }
  return drafts;
}

/** To-do items for what a draft cannot write: behaviours with no overlay to hold them, and values formatted in code. */
export function composeTodo(drafts: readonly CompositionDraft[], file: FindingsFile): TodoItem[] {
  const items: TodoItem[] = [];
  for (const draft of drafts) {
    for (const note of draft.notes) {
      const related = file.findings.filter(f => f.file === draft.file && f.kind === 'hand-rolled-behaviour');
      items.push({
        code: 'behaviour',
        severity: 'warning',
        message: note,
        fix: `Add the behaviour to ${draft.name} under "behaviours" on that atom, then remove the code that does it by hand.`,
        where: [draft.file],
        clears: related.length,
        findings: related.slice(0, 5).map(({ file: f, line, what, key }) => ({ file: f, line, what, ...(key === undefined ? {} : { key }) })),
      });
    }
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
