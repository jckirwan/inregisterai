import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { KeyedFinding } from '../src/keys.ts';
import { renderSarif } from '../src/sarif.ts';
import { FINDING_KINDS } from '../src/types.ts';
import type { FindingKind } from '../src/types.ts';

const CLI = resolve(import.meta.dir, '..', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const LABELS = Object.fromEntries(FINDING_KINDS.map(kind => [kind, `label ${kind}`])) as Record<FindingKind, string>;
const FINDING: KeyedFinding = { kind: 'typed-in-colour', file: 'src/A.tsx', line: 7, what: 'A colour.', instead: 'Use a setting.', key: 'abcdef0123456789', folder: 'src' };

interface Sarif {
  $schema: string;
  version: string;
  runs: { tool: { driver: { name: string; version: string; rules: { id: string; shortDescription: { text: string } }[] } }; results: Record<string, unknown>[] }[];
}

describe('renderSarif', () => {
  const sarif = renderSarif([FINDING], LABELS, { name: 'tool', version: '1.2.3' }) as Sarif;
  test('is SARIF 2.1.0 with one run and one rule per kind', () => {
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.$schema).toContain('sarif');
    expect(sarif.runs).toHaveLength(1);
    const driver = sarif.runs[0]?.tool.driver;
    expect(driver?.name).toBe('tool');
    expect(driver?.version).toBe('1.2.3');
    expect(driver?.rules.map(rule => rule.id)).toEqual([...FINDING_KINDS]);
    expect(driver?.rules[0]?.shortDescription.text).toBe(`label ${FINDING_KINDS[0]}`);
  });
  test('each result has the rule, the place, the sentences and the key as its fingerprint', () => {
    expect(sarif.runs[0]?.results[0]).toEqual({
      ruleId: 'typed-in-colour',
      level: 'warning',
      message: { text: 'A colour. Use a setting.' },
      locations: [{ physicalLocation: { artifactLocation: { uri: 'src/A.tsx' }, region: { startLine: 7 } } }],
      partialFingerprints: { 'inregisteraiKey/v1': 'abcdef0123456789' },
    });
  });
});

describe('--format', () => {
  function app(): string {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-sarif-'));
    made.push(folder);
    mkdirSync(join(folder, 'src'));
    writeFileSync(join(folder, 'src', 'A.tsx'), 'export function A() {\n  return <div onClick={go}>x</div>;\n}\n');
    return folder;
  }
  function run(cwd: string, ...args: string[]): { code: number; out: string; err: string } {
    const done = Bun.spawnSync(['bun', CLI, ...args], { cwd, stdout: 'pipe', stderr: 'pipe' });
    return { code: done.exitCode, out: done.stdout.toString(), err: done.stderr.toString() };
  }
  test('sarif prints parseable SARIF and writes no files', () => {
    const folder = app();
    const done = run(folder, '.', '--format', 'sarif');
    expect(done.code).toBe(0);
    const parsed = JSON.parse(done.out) as Sarif;
    expect(parsed.runs[0]?.results.length).toBeGreaterThan(0);
    expect(existsSync(join(folder, 'drift-scan'))).toBe(false);
  });
  test('json is the same as --json', () => {
    const folder = app();
    expect(run(folder, '.', '--format', 'json').out).toBe(run(folder, '.', '--json').out);
  });
  test('sarif with --json or --report, and an unknown format, exit 2', () => {
    const folder = app();
    expect(run(folder, '.', '--format', 'sarif', '--json').code).toBe(2);
    expect(run(folder, '.', '--format', 'sarif', '--report', 'r.html').code).toBe(2);
    expect(run(folder, '.', '--format', 'xml').code).toBe(2);
  });
});
