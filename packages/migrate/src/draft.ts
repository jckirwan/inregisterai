import { decodeEntities } from './entities.ts';
import type { FindingRow, FindingsFile } from './findings.ts';

/** A draft of the words file, and what could not be drafted. */
export interface WordsDraft {
  /** Suggested key to the words, in the order first seen. */
  readonly words: Readonly<Record<string, string>>;
  /** Findings whose text the scanner cut short and whose full words could not be read back from the source, so they are not in the file. */
  readonly truncated: readonly FindingRow[];
  /** How many words the scanner cut short were read back in full from the source. */
  readonly restored: number;
  /** How many findings each drafted key stands for. */
  readonly clears: Readonly<Record<string, number>>;
}

const WORDS = /^Words typed into the screen: "(.*)"\.$/s;
const COLOUR = /^A colour typed in: (.+)\.$/s;
const CUT = '...';
/** The scanner keeps this many characters of the words, then adds `...`. */
const KEPT = 57;
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The words in a typed-in-words finding, or undefined when the sentence is not the expected shape. */
export function wordsOf(finding: FindingRow): string | undefined {
  return WORDS.exec(finding.what)?.[1];
}

/** The colour in a typed-in-colour finding, or undefined when the sentence is not the expected shape. */
export function colourOf(finding: FindingRow): string | undefined {
  return COLOUR.exec(finding.what)?.[1];
}

function slug(text: string, count: number): string {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, count);
  return words.length > 0 ? words.join('-') : 'text';
}

/**
 * The full words, when the scan cut them short: read from the source, from the finding's line on.
 * The words run to the closing quote when they are in quotes, or to the next tag or `{` when they are text between tags.
 * Undefined when they cannot be read back exactly, so nothing is ever guessed: what is read must start with what the scan kept.
 */
export function fullWords(lines: readonly string[], line: number, text: string): string | undefined {
  if (!text.endsWith(CUT)) return text;
  const kept = text.slice(0, -CUT.length).trim();
  if (kept === '') return undefined;
  // The scan kept the words as the page shows them, so the source is read the same way. What markup writes by name is held
  // aside while the end of the words is looked for, so `&lt;` or `&quot;` does not end them early.
  const held = [...'<{"\'`'];
  const rest = decodeEntities(lines.slice(line - 1, line + 40).join('\n').replace(/&(?:lt|quot|apos|#0*(?:60|123|34|39|96)|#[xX]0*(?:3[cC]|7[bB]|22|27|60));/g, written => String.fromCharCode(0xe000 + held.indexOf(decodeEntities(written)))));
  const either = (word: string): string => [...word].map(one => (held.includes(one) ? `[${escape(one)}${String.fromCharCode(0xe000 + held.indexOf(one))}]` : escape(one))).join('');
  const start = new RegExp(kept.split(' ').map(either).join('\\s+')).exec(rest);
  if (start === null) return undefined;
  const before = rest.charAt(start.index - 1);
  const after = rest.slice(start.index);
  const end = before === '"' || before === "'" || before === '`' ? after.indexOf(before) : after.search(/[<{]/);
  if (end < 0) return undefined;
  const full = after.slice(0, end).replace(/[\ue000-\ue004]/g, one => held[one.charCodeAt(0) - 0xe000]!).replace(/\s+/g, ' ').trim();
  return full.length > KEPT + CUT.length && `${full.slice(0, KEPT)}${CUT}` === text ? full : undefined;
}

/** `src/components/InviteModal.tsx` becomes `invite-modal`. */
export function screenOf(file: string): string {
  const base = file.split('/').pop() ?? file;
  const name = base.replace(/\.[^.]+$/, '');
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'screen';
}

/**
 * Words typed into screens, as a words file with suggested keys: `<screen>.<first words>`. The same words in one screen share a key.
 * Words the scan cut short are read back in full from the source with `read`, which gives a project file's lines.
 */
export function draftWords(file: FindingsFile, read: (file: string) => readonly string[] | undefined = () => undefined): WordsDraft {
  const words: Record<string, string> = {};
  const clears: Record<string, number> = {};
  const truncated: FindingRow[] = [];
  let restored = 0;
  for (const finding of file.findings) {
    if (finding.kind !== 'typed-in-words') continue;
    const said = wordsOf(finding);
    if (said === undefined) continue;
    let text = said;
    if (said.endsWith(CUT)) {
      const lines = read(finding.file);
      const full = lines === undefined ? undefined : fullWords(lines, finding.line, said);
      if (full === undefined) {
        truncated.push(finding);
        continue;
      }
      text = full;
      restored++;
    }
    const base = `${screenOf(finding.file)}.${slug(text, 4)}`;
    let key = base;
    for (let n = 2; words[key] !== undefined && words[key] !== text; n++) key = `${base}-${n}`;
    words[key] = text;
    clears[key] = (clears[key] ?? 0) + 1;
  }
  return { words, truncated, clears, restored };
}
