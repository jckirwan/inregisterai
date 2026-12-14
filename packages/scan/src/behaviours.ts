/**
 * Code that a behaviour, a composition or the content layer now owns, found in old code by pattern:
 * overlays built by hand, key and focus handling, local UI state, and values formatted by hand.
 * Pattern based, like the rest of the scan: it reads text, so it works in every ecosystem.
 */
import type { FindingKind } from './types.ts';

/** The behaviour that does a job the code does by hand, by the name the definition gives it. */
export type BehaviourJob = 'dismiss' | 'roving-focus' | 'trap-focus';

export type HandMade =
  | { readonly kind: 'hand-rolled-overlay'; readonly offset: number; readonly what: string }
  | { readonly kind: 'hand-rolled-behaviour'; readonly offset: number; readonly what: string; readonly job: BehaviourJob }
  | { readonly kind: 'local-ui-state'; readonly offset: number; readonly what: string }
  | { readonly kind: 'hand-formatted-value'; readonly offset: number; readonly what: string };

export const BEHAVIOUR_KINDS: readonly FindingKind[] = ['hand-rolled-overlay', 'hand-rolled-behaviour', 'local-ui-state', 'hand-formatted-value'];

const OVERLAYS: readonly { pattern: RegExp; what: string }[] = [
  { pattern: /\bcreatePortal\s*\(/g, what: 'An overlay built by hand with a portal.' },
  { pattern: /\baria-modal\s*=/g, what: 'An overlay built by hand: a modal marked with aria-modal.' },
  { pattern: /\brole\s*=\s*\{?\s*["'](?:alert)?dialog["']/g, what: 'An overlay built by hand: an element with the dialog role.' },
  { pattern: /<dialog[\s>]/g, what: 'An overlay built by hand with a <dialog> element.' },
  { pattern: /\.showModal\s*\(/g, what: 'An overlay opened by hand with showModal.' },
];

const KEYS: readonly { pattern: RegExp; what: string; job: BehaviourJob }[] = [
  { pattern: /(?:\bkey\s*===?\s*|\bcase\s+)["'](?:Escape|Esc)["']|\bkeyCode\s*===?\s*27\b/g, what: 'The Escape key handled by hand.', job: 'dismiss' },
  { pattern: /(?:\bkey\s*===?\s*|\bcase\s+)["']Arrow(?:Up|Down|Left|Right)["']|\bkeyCode\s*===?\s*(?:37|38|39|40)\b/g, what: 'Arrow keys handled by hand.', job: 'roving-focus' },
  { pattern: /(?:\bkey\s*===?\s*|\bcase\s+)["']Tab["']|\bkeyCode\s*===?\s*9\b/g, what: 'The Tab key handled by hand to keep focus inside.', job: 'trap-focus' },
];

const STATE_WORD = /^(?:is|show|set|has)?(?:open|opened|expanded|collapsed|visible|shown|selected|active|current|tab|step|menu|modal|dialog|popover|drawer|hovered|focused|checked)(?:[A-Z]\w*)?$/i;
const SHOWS = /^(?:show|hide|toggle)[A-Z]\w*$/;

const FORMATS: readonly { pattern: RegExp; label: (match: RegExpExecArray) => string }[] = [
  { pattern: /\bIntl\.(NumberFormat|DateTimeFormat|RelativeTimeFormat|ListFormat|PluralRules)\b/g, label: m => `Intl.${m[1] ?? ''}` },
  { pattern: /\.toLocale(Date|Time)?String\s*\(/g, label: m => `toLocale${m[1] ?? ''}String` },
];

function every(source: string, pattern: RegExp): RegExpExecArray[] {
  const hits: RegExpExecArray[] = [];
  pattern.lastIndex = 0;
  for (let match = pattern.exec(source); match !== null; match = pattern.exec(source)) hits.push(match);
  return hits;
}

/** What the code does by hand that a behaviour, a composition or a formatter now owns. `source` has its comments blanked. */
export function findHandMade(source: string): HandMade[] {
  const found: HandMade[] = [];
  for (const { pattern, what } of OVERLAYS) for (const m of every(source, pattern)) found.push({ kind: 'hand-rolled-overlay', offset: m.index, what });
  for (const { pattern, what, job } of KEYS) for (const m of every(source, pattern)) found.push({ kind: 'hand-rolled-behaviour', offset: m.index, what, job });
  // A React state hook or a Vue ref that holds a toggle or a choice, named for what it shows.
  const state = /\bconst\s*\[\s*(\w+)\s*,\s*\w+\s*\]\s*=\s*useState(?:<[^>()]*>)?\(\s*(?:true|false|null|-?\d+|["'][\w-]*["'])?\s*\)|\bconst\s+(\w+)\s*=\s*ref\(\s*(?:true|false)\s*\)/g;
  for (const m of every(source, state)) {
    const name = m[1] ?? m[2] ?? '';
    if (STATE_WORD.test(name) || SHOWS.test(name)) {
      found.push({ kind: 'local-ui-state', offset: m.index, what: `State for what is shown or chosen, held by hand: ${name}.` });
    }
  }
  for (const { pattern, label } of FORMATS) for (const m of every(source, pattern)) found.push({ kind: 'hand-formatted-value', offset: m.index, what: `A value formatted by hand with ${label(m)}.` });
  return found;
}
