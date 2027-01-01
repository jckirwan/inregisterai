/**
 * Holds the status of every decision record (docs/decisions/README.md). An AI tool reads it to know what is settled.
 */
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = join(import.meta.dir, '../../docs/decisions');
const records = readdirSync(folder).filter(name => /^\d{4}-.*\.md$/.test(name)).sort();
const index = readFileSync(join(folder, 'README.md'), 'utf8');

/** What is wrong with one record's status, in plain words. */
export function statusProblems(text: string, others: readonly string[]): string[] {
  const lines = text.split('\n').filter(line => line.startsWith('**Status:**'));
  if (lines.length !== 1) return ['needs exactly one line that starts with "**Status:**"'];
  const status = lines[0]!.slice('**Status:**'.length).trim();
  if (/^Accepted( and experimental)?, \d{4}-\d{2}-\d{2}/.test(status)) return [];
  if (status.startsWith('Proposed')) {
    return /^\*\*Waits for:\*\* \S/m.test(text) ? [] : ['is Proposed: mark it Accepted if this change builds it, or add a "**Waits for:**" line that says what it waits for'];
  }
  const replaced = /^Replaced by \[\d{4}\]\(([^)]+)\)/.exec(status);
  if (replaced) return others.includes(replaced[1]!) ? [] : [`is replaced by ${replaced[1]}, which is not a record`];
  return ['has a status that is not "Accepted, <date>", "Proposed" or "Replaced by [NNNN](file)"'];
}

describe('decision records', () => {
  test('every record has a status that holds', () => {
    const problems = records.flatMap(name => statusProblems(readFileSync(join(folder, name), 'utf8'), records).map(problem => `${name} ${problem}`));
    expect(problems).toEqual([]);
  });

  test('every link from a record to a file leads to one', () => {
    const dead = [...records, 'README.md'].flatMap(name => [...readFileSync(join(folder, name), 'utf8').matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)]
      .filter(([, to]) => !/^[a-z]+:/.test(to!) && !existsSync(join(folder, to!)))
      .map(([, to]) => `${name} links to ${to}, which is not there`));
    expect(dead).toEqual([]);
  });

  test('the list links every record, and calls none Proposed that is not', () => {
    const problems = records.flatMap(name => {
      const row = index.split('\n').find(line => line.startsWith(`| [${name.slice(0, 4)}](${name}) |`));
      if (!row) return [`${name} has no row in README.md`];
      const saysProposed = row.split('|')[2]!.trim().startsWith('Proposed');
      const isProposed = /^\*\*Status:\*\* Proposed/m.test(readFileSync(join(folder, name), 'utf8'));
      return saysProposed && !isProposed ? [`${name} is called Proposed in README.md, and its status says otherwise`] : [];
    });
    expect(problems).toEqual([]);
  });

  test('a status that does not hold is named', () => {
    const others = ['0002-b.md'];
    expect(statusProblems('**Status:** Accepted, 2026-12-01.', others)).toEqual([]);
    expect(statusProblems('**Status:** Proposed, 2026-12-01.\n**Waits for:** the maintainer to choose.', others)).toEqual([]);
    expect(statusProblems('**Status:** Replaced by [0002](0002-b.md), 2026-12-01.', others)).toEqual([]);
    expect(statusProblems('**Status:** Proposed, 2026-12-01. Built.', others)).toHaveLength(1);
    expect(statusProblems('**Status:** Proposed\n**Waits for:**', others)).toHaveLength(1);
    expect(statusProblems('**Status:** Replaced by [0003](0003-c.md)', others)).toHaveLength(1);
    expect(statusProblems('**Status:** Accepted', others)).toHaveLength(1);
    expect(statusProblems('No status here.', others)).toHaveLength(1);
  });
});
