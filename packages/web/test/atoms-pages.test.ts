/** The atoms page is split in two (issue 445 holds the wake cost of the first): together they draw every atom, and each leads to the other. */
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const definition = join(import.meta.dir, '..', '..', '..', 'definition');
const page = (name: string): string => readFileSync(join(definition, 'pages', `${name}.json`), 'utf8');

/** Atoms that draw only inside another block's parts or only behind a press, so no page places them by name. */
const NOT_PLACED = new Set<string>([]);

describe('the two atoms pages', () => {
  const both = `${page('atoms')}\n${page('atoms-more')}\n${page('atoms-screen')}`;

  test('draw every atom between them', () => {
    const atoms = readdirSync(join(definition, 'atoms')).map(file => file.replace(/\.json$/, ''));
    expect(atoms.filter(name => !NOT_PLACED.has(name) && !both.includes(`"${name}": {`))).toEqual([]);
  });

  test('link to each other', () => {
    expect(page('atoms')).toContain('"to": "/atoms-more"');
    expect(page('atoms-more')).toContain('"to": "/atoms"');
  });

  test('the page whose atoms cover the screen is reached from the second, and leads back', () => {
    expect(page('atoms-more')).toContain('"to": "/atoms-screen"');
    expect(page('atoms-screen')).toContain('"to": "/atoms-more"');
  });

  test('the second page has the same words in every language', () => {
    const keys = (lang: string): string[] => Object.keys((JSON.parse(readFileSync(join(definition, 'content', `atoms-more.${lang}.json`), 'utf8')) as { w: Record<string, string> }).w).sort();
    expect(keys('es')).toEqual(keys('en'));
    expect(keys('fr')).toEqual(keys('en'));
  });
});
