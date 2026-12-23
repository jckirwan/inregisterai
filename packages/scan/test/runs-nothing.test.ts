import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const CLI = resolve(import.meta.dir, '..', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => { for (const f of made) rmSync(f, { recursive: true, force: true }); });

describe('a scan runs nothing from the project it reads', () => {
  test('not its generate step, its check or its definition reader', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'runs-nothing-'));
    made.push(cwd);
    const marker = join(cwd, 'RAN');
    const writes = `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, 'ran');\nexport const check = () => [];\nexport const loadDefinition = () => ({});\n`;
    const files: Record<string, string> = {
      'packages/generate/src/cli.ts': writes,
      'packages/check/src/index.ts': writes,
      'packages/definition/src/index.ts': writes,
      'definition/inregister.json': JSON.stringify({ name: 'x' }),
      'src/a.tsx': 'export const A = () => <button />;\n',
    };
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, name)), { recursive: true });
      writeFileSync(join(cwd, name), text);
    }
    const run = Bun.spawnSync(['bun', CLI, 'src', '--definition', 'definition'], { cwd });
    expect(run.exitCode).toBe(0);
    expect(existsSync(marker)).toBe(false);
    expect(existsSync(join(cwd, 'generated'))).toBe(false);
  });
});
