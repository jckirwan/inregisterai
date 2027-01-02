/** The npm package as it is built: it holds no path of the machine, and its swap runs in Node with nothing installed. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { machinePaths } from '../../../tools/machine-paths/machine-paths.ts';

const made = mkdtempSync(join(tmpdir(), 'migrate-npm-'));
const out = join(made, 'package');
beforeAll(() => {
  const built = Bun.spawnSync([process.execPath, resolve(import.meta.dir, '..', 'build.ts'), out], { stdout: 'pipe', stderr: 'pipe' });
  if (!built.success) throw new Error(built.stderr.toString());
}, 60_000);
afterAll(() => rmSync(made, { recursive: true, force: true }));

test('no file holds a path of the machine it was built on', () => {
  expect(machinePaths(out)).toEqual([]);
});
test('the parser is in one chunk, and the command does not load it to start', () => {
  const holds = readdirSync(join(out, 'dist')).filter(name => readFileSync(join(out, 'dist', name), 'utf8').includes('createSourceFile'));
  expect(holds).toHaveLength(1);
  expect(holds).not.toContain('cli.js');
});
test('the swap runs in Node', () => {
  const site = join(made, 'site');
  mkdirSync(join(site, 'src'), { recursive: true });
  writeFileSync(join(site, 'package.json'), '{"dependencies":{"react":"19.0.0"}}');
  writeFileSync(join(site, 'src', 'a.tsx'), "import { Badge } from '@/components/ui/badge';\nexport const A = () => <div><Badge>New</Badge></div>;\n");
  const done = Bun.spawnSync(['node', join(out, 'dist', 'cli.js'), 'swap', site, '--write'], { stdout: 'pipe', stderr: 'pipe' });
  expect(done.stderr.toString()).toBe('');
  expect(readFileSync(join(site, 'src', 'a.tsx'), 'utf8')).toBe('export const A = () => <div><ir-badge label={"New"} /></div>;\n');
}, 30_000);
