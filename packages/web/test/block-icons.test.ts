import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BLOCK_ICONS } from '@inregister/definition';

/**
 * Every icon a coded block names in its own code must be in BLOCK_ICONS. The bundle carries only the icons in use, and
 * the check holds every brand's set to that list, so an icon missing from it is drawn as an empty box in every brand.
 */
const BLOCKS = join(import.meta.dir, '..', 'src', 'blocks');
const PATTERNS = [/drawIcon\('([a-z:-]+)'\)/g, /setAttribute\('(?:icon|name)', '([a-z:-]+)'\)/g, /\bicon: '([a-z:-]+)'/g];

describe('icons the blocks draw themselves', () => {
  test('every icon named in block code is in BLOCK_ICONS', () => {
    const named = new Map<string, string>();
    for (const file of readdirSync(BLOCKS).filter(name => name.endsWith('.ts'))) {
      const source = readFileSync(join(BLOCKS, file), 'utf8');
      for (const pattern of PATTERNS) for (const match of source.matchAll(pattern)) named.set(match[1] as string, file);
    }
    expect(named.size).toBeGreaterThan(5);
    const missing = [...named].filter(([name]) => !(BLOCK_ICONS as readonly string[]).includes(name)).map(([name, file]) => `${name} (${file})`);
    expect(missing).toEqual([]);
  });
});
