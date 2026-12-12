import type { FindingRow, FindingsFile } from './findings.ts';

/** A draft of the words file, and what could not be drafted. */
export interface WordsDraft {
  /** Suggested key to the words, in the order first seen. */
  readonly words: Readonly<Record<string, string>>;
  /** Findings whose text the scanner cut short, so the full words are not in the file. */
  readonly truncated: readonly FindingRow[];
  /** How many findings each drafted key stands for. */
  readonly clears: Readonly<Record<string, number>>;
}

const WORDS = /^Words typed into the screen: "(.*)"\.$/s;
const COLOUR = /^A colour typed in: (.+)\.$/s;
const CUT = '...';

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

/** `src/components/InviteModal.tsx` becomes `invite-modal`. */
function screenOf(file: string): string {
  const base = file.split('/').pop() ?? file;
  const name = base.replace(/\.[^.]+$/, '');
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'screen';
}

/** Words typed into screens, as a words file with suggested keys: `<screen>.<first words>`. The same words in one screen share a key. */
export function draftWords(file: FindingsFile): WordsDraft {
  const words: Record<string, string> = {};
  const clears: Record<string, number> = {};
  const truncated: FindingRow[] = [];
  for (const finding of file.findings) {
    if (finding.kind !== 'typed-in-words') continue;
    const text = wordsOf(finding);
    if (text === undefined) continue;
    if (text.endsWith(CUT)) {
      truncated.push(finding);
      continue;
    }
    const base = `${screenOf(finding.file)}.${slug(text, 4)}`;
    let key = base;
    for (let n = 2; words[key] !== undefined && words[key] !== text; n++) key = `${base}-${n}`;
    words[key] = text;
    clears[key] = (clears[key] ?? 0) + 1;
  }
  return { words, truncated, clears };
}
