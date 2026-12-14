import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { check } from '../../check/src/index.ts';
import { loadDefinition } from '../../definition/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { draftCompositions, draftDefinition, parseFindings } from '../src/index.ts';

/** A draft writes compositions and behaviours, with handles, where the scan found them, and never a new coded block. */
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

describe('draftCompositions', () => {
  const drafts = draftCompositions(parseFindings(make(FINDINGS)));
  const invite = drafts.find(d => d.name === 'invite-modal');
  const team = drafts.find(d => d.name === 'team-page');

  test('one composition for each screen with something to compose', () => expect(drafts.map(d => d.name)).toEqual(['invite-modal', 'team-page']));

  test('a hand-built overlay becomes an overlay with handles and the behaviours the scan saw', () => {
    const text = JSON.stringify(invite?.card);
    expect(invite?.card.kind).toBe('composition');
    expect(text).toContain('"overlay"');
    expect(text).toContain('"handle":"window"');
    expect(text).toContain('"labelledby":"@handle.title"');
    expect(text).toContain('"dismiss"');
    expect(text).toContain('"trap-focus"');
    expect(text).not.toContain('"web"');
  });

  test('state held by hand becomes a local value, lower case, with a shape and a start', () => {
    expect(invite?.card.local).toEqual({ sent: { shape: 'boolean', start: false, purpose: expect.any(String) } });
    expect(team?.card.local).toEqual({ showtable: { shape: 'boolean', start: false, purpose: expect.any(String) } });
  });

  test('behaviours with no overlay to hold them are left for a person, in words', () => {
    expect(team?.notes.join(' ')).toContain('roving-focus');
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

  test('writes the compositions, and no block', () => {
    expect(readdirSync(join(out, 'compositions')).sort()).toEqual(['invite-modal.json', 'team-page.json']);
    expect(readdirSync(join(out, 'blocks'))).toEqual([]);
    const card = JSON.parse(readFileSync(join(out, 'compositions', 'invite-modal.json'), 'utf8'));
    expect(card.name).toBe('invite-modal');
  });

  test('the check has no complaint about a drafted composition', () => {
    const problems = check(loadDefinition(out)).filter(p => p.where.includes('compositions/'));
    expect(problems.map(p => `${p.code} ${p.message}`)).toEqual([]);
  });

  test('what only a person can finish is in the to-do list, in words', () => {
    const kinds = new Set(result.todo.map(t => t.code));
    expect(kinds.has('behaviour')).toBe(true);
    expect(kinds.has('format')).toBe(true);
    const format = result.todo.find(t => t.code === 'format');
    expect(format?.message).toContain('formatters');
    expect(format?.message.endsWith('.')).toBe(true);
  });

  test('the draft is never written inside the project', () => expect(out.startsWith(project)).toBe(false));

  test('a scan with none of the new kinds writes no composition', () => {
    const out2 = join(temp(), 'draft');
    draftDefinition(parseFindings(make([row('typed-in-words', 'src/App.tsx', 'Words typed into the screen: "Hello there".')])), { project, out: out2 });
    expect(readdirSync(join(out2, 'compositions'))).toEqual([]);
  });
});
