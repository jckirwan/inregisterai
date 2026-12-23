import { FINDING_KINDS } from './types.ts';
import type { Finding, FindingKind, ScanResult } from './types.ts';

/** The words the Markdown uses that depend on the preset. The command line supplies them. */
export interface MarkdownWords {
  /** Comes before "of <folder>" in the title, such as "Drift scan". */
  readonly title: string;
  /** What the shared share is measured against, such as "your component library". */
  readonly shared: string;
  readonly labels: Readonly<Record<FindingKind, string>>;
  readonly generatedOn: string;
}

function coverageLines(result: ScanResult): string[] {
  const { read, lowConfidence, skipped } = result.coverage;
  const out: string[] = ['| Ecosystem | Files read |', '|---|---|', ...read.map(row => `| ${row.ecosystem} | ${row.files} |`), ''];
  if (lowConfidence.length + skipped.length > 0) {
    out.push('A count of zero in the files below does not mean there is nothing to find. The scan did not understand them fully.', '');
  }
  if (lowConfidence.length > 0) {
    out.push('Read with low confidence:', '', ...lowConfidence.map(item => `- ${item.file} (${item.ecosystem}): ${item.reason}`), '');
  }
  if (skipped.length > 0) {
    out.push('Not read:', '', ...skipped.map(item => `- ${item.file} (${item.ecosystem}): ${item.reason}`), '');
  }
  return out;
}

/**
 * The whole result as Markdown, for a person or an AI tool to work through: what the file is, the counts,
 * then every finding grouped by file, in line order.
 */
export function renderMarkdown(result: ScanResult, onScreen: number, words: MarkdownWords): string {
  const share = Math.round(result.fromSharedList * 100);
  const out: string[] = [
    `# ${words.title} of ${result.folder}`,
    '',
    `Scanned on ${words.generatedOn}. Files read: ${result.filesRead}. From ${words.shared}: ${share}% of ${onScreen} controls and sections on screen.`,
    '',
    '## How to use this file',
    '',
    `Every finding of the scan is below, grouped by file. Each gives the line, the kind, what was found, and what to use instead. File paths are from the scanned folder, \`${result.folder}\`. Work through one file at a time, then run the scan again and check that the counts go down. The scan reads code as text, so check each change before you keep it.`,
    '',
    '## What was read',
    '',
    ...coverageLines(result),
    ...(result.apiTools === undefined ? [] : [`Ways of reaching a backend seen: ${result.apiTools.join(', ')}.`, '']),
    '## Counts',
    '',
    '| Kind | Findings |',
    '|---|---|',
    ...FINDING_KINDS.map(kind => `| ${words.labels[kind]} | ${result.counts[kind]} |`),
    '',
    '## Findings by file',
    '',
  ];
  if (result.findings.length === 0) out.push('No findings.', '');
  const byFile = new Map<string, Finding[]>();
  for (const finding of result.findings) byFile.set(finding.file, [...(byFile.get(finding.file) ?? []), finding]);
  for (const file of [...byFile.keys()].sort()) {
    out.push(`### ${file}`, '');
    for (const finding of [...(byFile.get(file) ?? [])].sort((a, b) => a.line - b.line)) {
      const key = (finding as Finding & { readonly key?: string }).key;
      out.push(`- Line ${finding.line}, ${finding.kind}: ${finding.what}`, `  Instead: ${finding.instead}${key === undefined ? '' : ` (key ${key})`}`);
    }
    out.push('');
  }
  const allowed = result.allowedOverrides ?? [];
  if (allowed.length > 0) {
    out.push(
      '## Kept on purpose',
      '',
      `These host rules reach into a shared piece or a brand setting, and the settings file says to keep them. They are not counted as ${words.labels.overrides.toLowerCase()}.`,
      '',
      ...allowed.map(item => `- ${item.file}, line ${item.line}, ${item.selector}: ${item.reason}`),
      '',
    );
  }
  return out.join('\n');
}
