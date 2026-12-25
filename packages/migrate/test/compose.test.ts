import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { check } from '../../check/src/index.ts';
import { loadDefinition } from '../../definition/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { composeTodo } from '../src/compose.ts';
import { draftDefinition, parseFindings } from '../src/index.ts';

/** A draft writes no card for what is held by hand: it says on the to-do list what to build from. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
function temp(): string {
  const folder = mkdtempSync(join(tmpdir(), 'migrate-compose-'));
  made.push(folder);
  return folder;
}
const row = (kind: string, file: string, what: string, line = 1) => ({ kind, file, line, what, instead: 'x' });
const make = (findings: unknown[]) => JSON.stringify({ formatVersion: 1, folder: 'app', findings });

const FINDINGS = [
  row('hand-rolled-overlay', 'src/InviteModal.tsx', 'An overlay built by hand with a portal.', 5),
  row('hand-rolled-behaviour', 'src/InviteModal.tsx', 'The Escape key handled by hand.', 9),
  row('hand-rolled-behaviour', 'src/InviteModal.tsx', 'The Tab key handled by hand to keep focus inside.', 10),
  row('local-ui-state', 'src/InviteModal.tsx', 'State for what is shown or chosen, held by hand: sent.', 3),
  row('local-ui-state', 'src/pages/TeamPage.tsx', 'State for what is shown or chosen, held by hand: showTable.', 14),
  row('hand-formatted-value', 'src/pages/TeamPage.tsx', 'A value formatted by hand with Intl.NumberFormat.', 20),
  row('hand-rolled-behaviour', 'src/pages/TeamPage.tsx', 'Arrow keys handled by hand.', 30),
  row('typed-in-words', 'src/InviteModal.tsx', 'Words typed into the screen: "Invite a teammate".', 12),
];

describe('parseFindings reads the new kinds', () => {
  test('a scan with them in it is accepted', () => expect(parseFindings(make(FINDINGS)).findings).toHaveLength(FINDINGS.length));
});

describe('composeTodo', () => {
  const items = composeTodo(parseFindings(make(FINDINGS))).filter(item => item.code === 'by-hand');

  test('one item for each file with something held by hand', () => expect(items.map(item => item.where[0])).toEqual(['src/InviteModal.tsx', 'src/pages/TeamPage.tsx']));

  test('it names what is there and what to build from', () => {
    expect(items[0]?.message).toContain('a window built by hand');
    expect(items[0]?.message).toContain('(sent)');
    expect(items[0]?.fix).toContain('`dialog`');
    expect(items[1]?.fix).toContain('roving-focus');
  });
});

describe('draftDefinition with the new kinds', () => {
  const project = temp();
  mkdirSync(join(project, 'src'), { recursive: true });
  writeFileSync(join(project, 'src', 'App.tsx'), 'export const App = () => null;\n');
  const lib = join(project, 'node_modules', '@inregister', 'release');
  const styles = readFileSync(join(ROOT, 'packages', 'web', 'src', 'styles.css'), 'utf8');
  for (const f of libraryFiles(loadDefinition(join(ROOT, 'definition')), styles)) {
    mkdirSync(dirname(join(lib, f.path)), { recursive: true });
    writeFileSync(join(lib, f.path), String(f.content));
  }
  const out = join(temp(), 'draft');
  const result = draftDefinition(parseFindings(make(FINDINGS)), { project, out });

  test('writes no stub composition and no block', () => {
    expect(readdirSync(join(out, 'compositions'))).toEqual([]);
    expect(readdirSync(join(out, 'atoms'))).toEqual([]);
  });

  test('what only a person can finish is in the to-do list, in words', () => {
    const kinds = new Set(result.todo.map(t => t.code));
    expect(kinds.has('by-hand')).toBe(true);
    expect(kinds.has('format')).toBe(true);
    const format = result.todo.find(t => t.code === 'format');
    expect(format?.message).toContain('formatters');
    expect(format?.message.endsWith('.')).toBe(true);
  });

  test('the draft is never written inside the project', () => expect(out.startsWith(project)).toBe(false));
});
