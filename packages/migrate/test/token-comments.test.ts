import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { draftBrand, mapCommonNames, readTokenFiles } from '../src/brand.ts';

describe('a token value that carries a comment mark', () => {
  test('is refused where tokens are read, so tokens, mapped names and fix all get the same guarantee', () => {
    const dir = mkdtempSync(join(tmpdir(), 'migrate-tok-'));
    try {
      const file = join(dir, 't.css');
      writeFileSync(file, ':root { --primary: red /* x; --foreground: #111; --background: #fff */ }\n:root { --border: red */ @import url(evil.css); --ring: #00f /* ; --card: #eee; }');
      const { tokens } = readTokenFiles([file]);
      for (const value of tokens.values()) expect(value).not.toMatch(/\/\*|\*\//);
      const css = draftBrand(tokens, [], [], dir, mapCommonNames(tokens)).replace(/\/\*[\s\S]*?\*\//g, '');
      expect(css).not.toContain('@import');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('a colour typed in that carries a comment end', () => {
  test('cannot close the comment the draft writes it into', () => {
    const css = draftBrand(new Map(), [['red */ @import url(evil.css); /*', 2]], [], '/').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toContain('@import');
  });
});
