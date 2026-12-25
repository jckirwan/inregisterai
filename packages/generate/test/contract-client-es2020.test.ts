import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { contractFiles } from '../src/contract.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');

describe('the typed client in a site whose lib is ES2020 (#375)', () => {
  test('compiles', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ir-client-es2020-'));
    try {
      const files = contractFiles(loadDefinition(join(ROOT, 'definition'))).filter(file => file.path.startsWith('contract/'));
      for (const file of files) writeFileSync(join(dir, file.path.slice('contract/'.length)), file.content);
      writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2020', lib: ['ES2020', 'DOM'], module: 'esnext', moduleResolution: 'bundler', strict: true, noEmit: true, types: [], allowImportingTsExtensions: true }, include: ['*.ts'] }));
      const done = Bun.spawnSync([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', dir], { stdout: 'pipe', stderr: 'pipe' });
      expect(done.stdout.toString()).toBe('');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
