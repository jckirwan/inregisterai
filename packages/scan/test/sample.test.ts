import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * The sample report at /scan/sample/ on the site: the published-style scan (generic preset and a settings file)
 * of apps/messy-app. It shows every kind of finding, and the site must serve it before the single-page fallback.
 */
const ROOT = resolve(import.meta.dir, '..', '..', '..');
const KINDS = ['hand-rolled-control', 'typed-in-colour', 'typed-in-words', 'hand-written-call', 'likely-copy', 'accessibility-gap'];

describe('the sample report', () => {
  test('every kind of finding is in the scan of messy-app, with advice drawn from the sample settings', () => {
    const config = join(ROOT, 'packages', 'scan', 'test', 'fixtures', 'sample-settings', 'drift-scan.config.json');
    const done = Bun.spawnSync(['bun', join('packages', 'scan', 'src', 'cli.ts'), 'apps/messy-app', '--config', config, '--json'], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
    expect(done.exitCode).toBe(0);
    const json = JSON.parse(done.stdout.toString()) as { findings: { kind: string; instead: string }[] };
    for (const kind of KINDS) expect(json.findings.some(finding => finding.kind === kind)).toBe(true);
    expect(json.findings.some(finding => finding.instead.includes('Use Button from @acme/ui.'))).toBe(true);
    expect(json.findings.some(finding => finding.instead.includes('Use the token --color-'))).toBe(true);
  });

  test('the site build writes it to /scan/sample/index.html', () => {
    const app = JSON.parse(readFileSync(join(ROOT, 'apps', 'react-demo', 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(app.scripts['postbuild']).toContain('--report apps/react-demo/dist/scan/sample/index.html');
  });

  test('the single-page fallback does not swallow /scan/sample, with or without the slash', () => {
    const vercel = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')) as { rewrites: { source: string; destination: string }[] };
    const sources = vercel.rewrites.map(rewrite => rewrite.source);
    const sample = vercel.rewrites.find(rewrite => rewrite.source === '/scan/sample');
    expect(sample?.destination).toBe('/scan/sample/index.html');
    expect(sources.indexOf('/scan/sample')).toBeLessThan(vercel.rewrites.findIndex(rewrite => rewrite.destination === '/index.html'));
  });
});
