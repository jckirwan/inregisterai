import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readTokenFiles, themeFromTokens } from '../src/tokens.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function tokensFile(css: string): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-theme-'));
  made.push(folder);
  writeFileSync(join(folder, 'tokens.css'), css);
  return join(folder, 'tokens.css');
}

describe('the report drawn in the scanned codebase brand', () => {
  test('a token connected to a brand is still the value it falls back to', () => {
    const tokens = readTokenFiles([tokensFile(':root { --primary: var(--site-primary, #0f766e); --font-sans: var(--site-font-sans, Inter, serif); --other: var(--site-x, #000); }')]);
    expect(tokens.settings).toEqual({ '--primary': '#0f766e' });
    expect(tokens.fonts).toEqual({ '--font-sans': 'Inter, serif' });
  });

  test('picks primary, ink, paper, accent and fonts by their names', () => {
    const file = tokensFile(`:root {
  --color-primary: #0f766e;
  --color-primary-foreground: #ffffff;
  --color-secondary: #f59e0b;
  --color-foreground: #0b1320;
  --color-muted-foreground: #64748b;
  --color-background: #fbfaf7;
  --font-sans: "Inter", system-ui, sans-serif;
  --font-display: "Fraunces", Georgia, serif;
  --radius: 8px;
}`);
    const tokens = readTokenFiles([file]);
    expect(themeFromTokens(tokens)).toEqual({
      primary: '#0f766e',
      ink: '#0b1320',
      accent: '#f59e0b',
      paper: '#fbfaf7',
      headingFont: '"Fraunces", Georgia, serif',
      bodyFont: '"Inter", system-ui, sans-serif',
    });
  });

  test('leaves out colours the report could not be read in', () => {
    const file = tokensFile(`:root {
  --brand-primary: #fde68a;
  --text: #9ca3af;
  --background: #1f2937;
}`);
    expect(themeFromTokens(readTokenFiles([file]))).toBeUndefined();
  });

  test('no tokens means no theme', () => {
    expect(themeFromTokens(readTokenFiles([]))).toBeUndefined();
  });
});
