import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRANDS, GROUPS } from './groups.ts';
import type { Share } from './groups.ts';

const root = join(import.meta.dir, '..', '..');
const audit = readFileSync(join(import.meta.dir, 'a11y.mjs'), 'utf8');
const sections = [...new Set([...audit.matchAll(/^if \(runs\('([a-z]+)'\)\)/gm)].map(match => match[1]!))].sort();

describe('the a11y groups', () => {
  test('the gate audits the brands the groups share out', () => {
    expect(audit).toContain(`? [${BRANDS.map(brand => `'${brand}'`).join(', ')}] :`);
  });

  test('every section, in every brand, is in exactly one group', () => {
    expect(sections.length).toBeGreaterThan(10);
    const seen: string[] = [];
    const shares = new Map<string, Share[]>();
    for (const { sections: own, brands, share } of Object.values(GROUPS))
      for (const section of own)
        for (const brand of brands ?? BRANDS) {
          const name = `${section} ${brand}`;
          if (share === undefined) seen.push(name);
          else shares.set(name, [...(shares.get(name) ?? []), share]);
        }
    // Only `live` reads a share, and the shares of one brand make the whole.
    for (const [name, parts] of shares) {
      expect(name).toStartWith('live ');
      const of = parts[0]![1];
      expect(parts.toSorted(([a], [b]) => a - b)).toEqual(Array.from({ length: of }, (_, at) => [at + 1, of] as const));
      seen.push(name);
    }
    expect(seen.sort()).toEqual(sections.flatMap(section => BRANDS.map(brand => `${section} ${brand}`)).sort());
  });

  test('CI runs every group, and no other', () => {
    const workflow = readFileSync(join(root, '.github', 'workflows', 'checks.yml'), 'utf8');
    const listed = workflow.match(/^\s*group: \[([^\]]+)\]/m)?.[1]?.split(',').map(name => name.trim());
    expect(listed?.sort()).toEqual(Object.keys(GROUPS).sort());
  });

  test('CI installs WebKit for the one group whose sections draw in it', () => {
    const parts = audit.split(/^(?=if \(runs\('[a-z]+'\)\))/m).filter(part => part.includes('webkit.launch('));
    const using = parts.map(part => part.match(/^if \(runs\('([a-z]+)'\)\)/)?.[1] ?? 'none');
    const groups = Object.keys(GROUPS).filter(name => GROUPS[name]!.sections.some(section => using.includes(section)));
    expect(groups).toHaveLength(1);
    const workflow = readFileSync(join(root, '.github', 'workflows', 'checks.yml'), 'utf8');
    expect(workflow).toContain(`matrix.group == '${groups[0]}' && 'chromium webkit' || 'chromium'`);
  });
});
