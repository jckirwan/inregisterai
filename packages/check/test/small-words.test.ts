import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyOverlay, check, summarize } from '../src/index.ts';
import type { Overlay, Problem } from '../src/index.ts';
import { runCheck } from '../src/run.ts';
import { ROOT, SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** Words under 12px (issue 358, record 0082): refused unless the site says so in inregister.json, with a reason. */

const REASON = 'Second lines on a dense screen.';
const allow = (least = '10px'): Record<string, unknown> => ({ smallWords: { least, reason: REASON } });
const every = (tokens: Record<string, string>): NonNullable<Overlay['brands']> => ({ a: tokens, b: tokens, c: tokens });
const MICRO: NonNullable<Overlay['scales']> = { size: { purpose: '', reads: '', steps: ['micro', 'mini'], before: { micro: 'small', mini: 'small' } } };

function site(overlay: Overlay): Problem[] {
  return check(applyOverlay(SAMPLE, overlay, 'test.json'));
}
const found = (problems: readonly Problem[], code: string): string[] => problems.filter(problem => problem.code === code).map(problem => problem.where);
const errors = (problems: readonly Problem[]): Problem[] => problems.filter(problem => problem.severity === 'error');

describe('small words a site chooses', () => {
  test('with nothing said, a slip under 12px is still IR512 and nothing else', () => {
    const problems = site({ brands: { c: { '--text-small': '11px' } } });
    expect(codes(problems)).toEqual(['IR512']);
  });

  test('IR526: said, the same value is one warning naming the brand, the setting and the size', () => {
    const problems = site({ manifest: allow(), brands: { c: { '--text-small': '11px', '--tip-size': '0.625rem' } } });
    expect(errors(problems)).toEqual([]);
    // The words of a menu row follow the small size unless a brand sets them.
    expect(found(problems, 'IR526').sort()).toEqual(['brands/c.css: --menu-row-size', 'brands/c.css: --text-small', 'brands/c.css: --tip-size']);
    const tip = problems.find(problem => problem.where === 'brands/c.css: --tip-size');
    expect(tip?.severity).toBe('warning');
    expect(tip?.message).toContain('In brand "c", --tip-size is 0.625rem (10px), under 12px.');
    expect(tip?.fix).toContain('never for words a person must read to finish a task');
    expect(tip?.fix).toContain('zoom');
    expect(summarize(problems).passed).toBe(true);
  });

  test('once for each brand and setting, not once for each place it is read', () => {
    const problems = site({ manifest: allow(), brands: { a: { '--text-small': '11px' }, b: { '--text-small': '11px' } } });
    expect(found(problems, 'IR526').filter(where => where.endsWith(': --text-small'))).toEqual(['brands/a.css: --text-small', 'brands/b.css: --text-small']);
  });

  test('a badge, a tag, a button word and a compact button are reached too', () => {
    const problems = site({ manifest: allow(), brands: every({ '--text-badge': '10px', '--button-size': '11px' }) });
    expect(errors(problems)).toEqual([]);
    const wheres = found(problems, 'IR526');
    for (const name of ['--text-badge', '--text-tag', '--button-size', '--button-size-compact']) expect(wheres).toContain(`brands/a.css: ${name}`);
  });

  test('IR512: under the size the site named is still an error', () => {
    const problems = site({ manifest: allow('11px'), brands: { c: { '--tip-size': '10px' } } });
    expect(found(problems, 'IR512')).toEqual(['brands/c.css: --tip-size']);
    expect(problems.find(problem => problem.code === 'IR512')?.message).toContain('under 11px');
  });

  test('no other floor moves: body text, a tap size and contrast stay errors', () => {
    const problems = site({ manifest: allow(), brands: { a: { '--text-body': '12px', '--tap-min': '20px', '--control-height-compact': '20px' }, c: { '--color-text': 'var(--color-surface)' } } });
    expect(found(problems, 'IR512')).toContain('brands/a.css: --text-body');
    expect(found(problems, 'IR512')).toContain('brands/a.css: --tap-min');
    expect(codes(problems)).toContain('IR505');
  });

  test('10px, 11px and 12px words together: steps before small, taken by text, a badge and a table cell', () => {
    const overlay: Overlay = {
      manifest: allow(),
      scales: MICRO,
      brands: every({ '--text-micro': '10px', '--text-mini': '11px', '--text-small': '12px' }),
      entries: [{
        name: 'small-page', level: 'page', kind: 'composition', route: '/small', purpose: 'Small words.',
        composition: [{ use: 'page-shell', slots: { main: [
          { use: 'text', props: { size: 'micro' }, text: { text: { $word: 'signup.name' } } },
          { use: 'badge', props: { size: 'mini' }, text: { label: { $word: 'signup.name' } } },
          { use: 'table', text: { caption: { $word: 'signup.name' } }, slots: { headers: [{ use: 'text', text: { text: { $word: 'signup.name' } } }], cells: [{ use: 'text', props: { size: 'micro' }, text: { text: { $word: 'signup.name' } } }] } },
        ] } }],
      }] as never,
    };
    const problems = site(overlay);
    expect(errors(problems)).toEqual([]);
    expect(found(problems, 'IR526').filter(where => where.startsWith('brands/a.css: --text-'))).toEqual(['brands/a.css: --text-micro', 'brands/a.css: --text-mini']);
    expect(applyOverlay(SAMPLE, overlay, 'test.json').scales['size']?.steps.slice(0, 3)).toEqual(['micro', 'mini', 'small']);
  });

  test('IR512: a step before small is held to 12px with nothing said, and must be readable', () => {
    const under = site({ scales: MICRO, brands: every({ '--text-micro': '10px', '--text-mini': '12px' }) });
    expect(found(under, 'IR512')).toEqual(['brands/a.css: --text-micro', 'brands/b.css: --text-micro', 'brands/c.css: --text-micro']);
    const unread = site({ manifest: allow(), scales: MICRO, brands: every({ '--text-micro': 'calc(5px + 5px)', '--text-mini': '12px' }) });
    expect(found(unread, 'IR512')).toEqual(['brands/a.css: --text-micro', 'brands/b.css: --text-micro', 'brands/c.css: --text-micro']);
  });

  test('IR510: steps before small still grow', () => {
    const problems = site({ manifest: allow(), scales: MICRO, brands: every({ '--text-micro': '11px', '--text-mini': '10px' }) });
    expect(codes(errors(problems))).toEqual(['IR510', 'IR510', 'IR510']);
  });

  test('IR527: an allowance without a reason, or with a size that is not under 12px, allows nothing', () => {
    for (const smallWords of [{ least: '10px' }, { least: '10px', reason: '  ' }, { reason: REASON }, { least: '12px', reason: REASON }, { least: '0px', reason: REASON }, { least: '1vw', reason: REASON }, 'yes']) {
      const problems = site({ manifest: { smallWords }, brands: { c: { '--text-small': '11px' } } });
      expect(codes(problems).sort()).toEqual(['IR512', 'IR527']);
    }
  });

  test('IR135: a key inside smallWords the product does not read', () => {
    const problems = site({ manifest: { smallWords: { least: '10px', reason: REASON, resaon: 'x' } } });
    expect(codes(problems)).toEqual(['IR135']);
  });

  test('check ends well with warnings only', () => {
    const dir = mkdtempSync(join(tmpdir(), 'inregister-small-words-'));
    const file = join(dir, 'small.json');
    writeFileSync(file, JSON.stringify({ manifest: allow(), brands: { c: { '--text-small': '11px' } } }));
    const log = console.log;
    console.log = () => {};
    try {
      expect(runCheck([join(ROOT, 'definition'), '--with', file])).toBe(0);
    } finally {
      console.log = log;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
