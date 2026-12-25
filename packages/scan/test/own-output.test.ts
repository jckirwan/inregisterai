/** The scanner writes its reports to `drift-scan/`. Scanning the folder that holds them must not read them as the app's own code. */
import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan } from '../src/index.ts';

test('a second scan of the same folder does not read the report of the first', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-own-'));
  try {
    mkdirSync(join(root, 'drift-scan'));
    writeFileSync(join(root, 'app.tsx'), 'export const A = () => <p>Hello there</p>;\n');
    writeFileSync(join(root, 'drift-scan', 'index.html'), '<p style="color: #767676">Words of the report</p>\n');
    const result = scan(root, []);
    expect(result.filesRead).toBe(1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
