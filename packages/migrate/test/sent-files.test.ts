import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importsIn } from '../src/imports.ts';
import { filesUnder } from '../src/project.ts';

describe("a site's own files", () => {
  test('many imports inside one long comment are read quickly', () => {
    const text = `/* ${"import a from 'b';\n".repeat(40_000)}${' '.repeat(4_000_000)} */\nimport c from 'd';\n`;
    const start = performance.now();
    expect(importsIn(text).filter(one => one.plain).length).toBe(1);
    expect(performance.now() - start).toBeLessThan(2000);
  });

  test('a link that leads nowhere, out of the site or back up is passed over', () => {
    const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'ir-links-')));
    const site = join(scratch, 'site');
    mkdirSync(join(site, 'public'), { recursive: true });
    mkdirSync(join(scratch, 'elsewhere'));
    writeFileSync(join(scratch, 'elsewhere', 'out.ts'), '');
    writeFileSync(join(site, 'in.ts'), '');
    symlinkSync(join(scratch, 'gone'), join(site, 'public', 'storage'));
    symlinkSync(join(scratch, 'elsewhere'), join(site, 'away'));
    symlinkSync(site, join(site, 'public', 'up'));
    expect(filesUnder(site, () => true)).toEqual([join(site, 'in.ts')]);
    rmSync(scratch, { recursive: true, force: true });
  });
});
