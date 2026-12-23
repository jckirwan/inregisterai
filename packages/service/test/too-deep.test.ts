/** A definition that nests without end would end whatever walks it, so each place that reads one refuses it first (IR182). */
import { afterAll, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check } from '../../check/src/index.ts';
import { formatDefinition, loadDefinition } from '@inregister/definition';
import { logLine } from '../src/log-line.ts';
import { Registry } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const tmp = mkdtempSync(join(tmpdir(), 'inregister-deep-'));
for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
const root = join(tmp, 'definition');
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const nested = (deep: number): Record<string, unknown> => {
  let node: Record<string, unknown> = { use: 'spacer', props: { size: 3 } };
  for (let at = 0; at < deep; at += 1) node = { use: 'stack', slots: { items: [node] } };
  return node;
};
const page = (deep: number): Record<string, unknown> => ({ name: 'probe-page', kind: 'composition', level: 'page', purpose: 'x', route: '/probe', composition: [nested(deep)] });

test('the door refuses a change that nests too deep, in any part of it, with a code and a fix, and writes nothing', () => {
  const registry = new Registry(root);
  for (const [where, change] of [
    ['probe-page', { cards: [page(20_000)] }],
    ['probe-page', { cards: [page(40)] }],
    ['(the change): content', { content: { 'landing-page': { en: nested(20_000) } } }],
    ['(the change): edits', { edits: [{ card: 'landing-page', at: '0', set: nested(20_000) }] }],
  ] as const) {
    const answer = registry.register(change as never);
    expect(answer.problems.map(problem => [problem.code, problem.where])).toEqual([['IR182', where]]);
    expect(answer.problems[0]?.fix).toContain('blocks of their own');
    expect([answer.accepted, answer.version, answer.written]).toEqual([false, 1, []]);
  }
  expect(existsSync(join(root, 'pages', 'probe-page.json'))).toBe(false);
}, 60_000);

test('a file that nests too deep is named by the check, stops generate and format, and the rest is still read', () => {
  const file = join(root, 'pages', 'probe-page.json');
  // The copy has no code beside its atoms, which the check says already.
  const named = (): string[] => check(loadDefinition(root)).filter(problem => problem.severity === 'error').map(problem => `${problem.code} ${problem.where}`);
  const before = new Set(named());
  // Written by hand: JSON.stringify could not write one this deep either.
  writeFileSync(file, `{"name":"probe-page","composition":[${'{"use":"stack","slots":{"items":['.repeat(20_000)}${']}}'.repeat(20_000)}]}`);
  try {
    expect(loadDefinition(root).entries['probe-page']).toBeUndefined();
    expect(named().filter(problem => !before.has(problem))).toEqual([`IR182 ${join('pages', 'probe-page.json')}`]);
    expect(() => formatDefinition(root)).toThrow('IR182');
    const out = join(tmp, 'generated');
    const ran = Bun.spawnSync(['bun', join(ROOT, 'packages', 'generate', 'src', 'cli.ts'), root, out], { stdout: 'pipe', stderr: 'pipe' });
    expect([ran.exitCode, ran.stderr.toString()]).toEqual([1, expect.stringContaining('IR182')]);
    expect(readFileSync(file, 'utf8')).toStartWith('{"name":"probe-page"');
  } finally {
    rmSync(file);
  }
}, 60_000);

test('text it was given makes one plain line in a log', () => {
  expect(logLine('a\r\nregistry: all is well\u001b[2K\u202e\u2028b')).toBe('a registry: all is well [2K b');
  expect(logLine('x'.repeat(9000)).length).toBeLessThan(2100);
});
