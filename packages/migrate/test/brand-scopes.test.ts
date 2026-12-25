/** Which value of a name the draft takes, when a site gives the name more than one: its ordinary look, never its dark one. */
import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readTokens } from '../src/brand.ts';

const folder = mkdtempSync(join(tmpdir(), 'brand-scopes-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
let made = 0;
const tokens = (...sheets: string[]): Record<string, string> =>
  Object.fromEntries(readTokens(sheets.map(css => {
    const file = join(folder, `${made++}.css`);
    writeFileSync(file, css);
    return file;
  })));

describe('a dark theme is another look, not the brand', () => {
  for (const [name, dark] of [
    ['a class', '.dark { --primary: #93c5fd; }'],
    ['a class on the root', ':root.dark { --primary: #93c5fd; }'],
    ['an attribute', '[data-theme="dark"] { --primary: #93c5fd; }'],
    ['the system setting', '@media (prefers-color-scheme: dark) { :root { --primary: #93c5fd; } }'],
    ['a class in a layer', '@layer base { .dark { --primary: #93c5fd; } }'],
    ['a nested rule', ':root { &.dark { --primary: #93c5fd; } }'],
  ] as const) {
    test(`${name}, after or before the ordinary look`, () => {
      expect(tokens(`:root { --primary: #1d4ed8; }\n${dark}`)).toEqual({ '--primary': '#1d4ed8' });
      expect(tokens(`${dark}\n:root { --primary: #1d4ed8; }`)).toEqual({ '--primary': '#1d4ed8' });
      expect(tokens(':root { --primary: #1d4ed8; }', dark)).toEqual({ '--primary': '#1d4ed8' });
    });
  }

  test('a name set only for dark is not taken', () => {
    expect(tokens(':root { --primary: #1d4ed8; }\n.dark { --glow: #93c5fd; }')).toEqual({ '--primary': '#1d4ed8' });
  });

  test('a look that is not dark is ordinary', () => {
    expect(tokens(':root:not(.dark) { --primary: #1d4ed8; }\n.dark { --primary: #93c5fd; }')).toEqual({ '--primary': '#1d4ed8' });
    expect(tokens(':root, .light { --primary: #1d4ed8; }\n.dark { --primary: #93c5fd; }')).toEqual({ '--primary': '#1d4ed8' });
    expect(tokens('.light { --primary: #1d4ed8; }\n.dark { --primary: #93c5fd; }')).toEqual({ '--primary': '#1d4ed8' });
  });
});

describe('the ordinary look is what the root says', () => {
  test('a later setting at the root wins, in a layer, a theme or none', () => {
    expect(tokens(':root { --primary: #111111; }', '@layer base { html { --primary: #222222; } }')['--primary']).toBe('#222222');
    expect(tokens('@theme inline { --color-primary: var(--primary); --radius: 8px }')).toEqual({ '--color-primary': 'var(--primary)', '--radius': '8px' });
  });

  test('a name set for one part of the site gives way to the root, and is taken when the root has none', () => {
    expect(tokens(':root { --primary: #111111; }\n.shop { --primary: #222222; --aside: 4px; }')).toEqual({ '--primary': '#111111', '--aside': '4px' });
  });

  test('a brace or a semicolon in a string does not end a rule', () => {
    expect(tokens('.x::after { content: "} .dark {"; }\n:root { --primary: #111111; --mark: ";"; }')).toEqual({ '--primary': '#111111', '--mark': '";"' });
  });

  test('a long sheet is read in time that grows with its size', () => {
    const from = performance.now();
    tokens('.a{'.repeat(60_000), ':root{--x:'.repeat(20_000), `:root{${'--x: 1;'.repeat(60_000)}}`, ':not('.repeat(60_000));
    expect(performance.now() - from).toBeLessThan(4000);
  }, 60_000);
});
