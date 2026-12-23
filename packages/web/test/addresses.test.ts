import { describe, expect, spyOn, test } from 'bun:test';
import { isSafeAddress } from '../src/address.ts';
import { isSitePath } from '@inregister/definition/address';
import { runHelper } from '../src/helpers.ts';

/** Addresses a browser may read as another place, or as a script. None may pass as a path on this site. */
const NOT_A_SITE_PATH = [
  '//evil.example',
  '／／evil.example',
  '/\\evil.example',
  '\\\\evil.example',
  'java\tscript:alert(1)',
  '\tjavascript:alert(1)',
  '/\t/evil.example',
  '/\n/evil.example',
  '/\r/evil.example',
  '\u0000/evil.example',
  ' /evil.example',
  '﻿/evil.example',
  ' /evil.example',
  ' /evil.example',
  'javascript:alert(1)',
  ' JaVaScRiPt:alert(1)',
  'vbscript:msgbox(1)',
  'data:text/html,x',
  'file:///etc/passwd',
  'blob:https://evil.example/1',
  'https://evil.example/',
  '/ /evil',
  'list?page=',
  '',
];

describe('a path on this site', () => {
  test.each(NOT_A_SITE_PATH)('%j is not one', value => {
    expect(isSitePath(value)).toBe(false);
  });
  test.each(['/', '/list?page=', '/a/b#c', '/results?sort=name&page='])('%j is one', value => {
    expect(isSitePath(value)).toBe(true);
  });
  test('the page-window helper draws no links for any of them', () => {
    for (const to of NOT_A_SITE_PATH) expect(runHelper('page-window', 2, { count: 5, part: 'first', to })).toEqual([]);
  });
});

describe('an address a link may go to', () => {
  test('an address with a name or a password is refused', () => {
    for (const address of ['https://user:pass@evil.example/', 'http://user@evil.example/', 'https://:pw@evil.example/']) expect(isSafeAddress(address)).toBe(false);
  });
  test('ordinary addresses still pass', () => {
    for (const address of ['https://example.com/a?b=c', 'http://example.com', 'mailto:a@example.com', 'tel:+123', '#top', '/list?page=2']) expect(isSafeAddress(address)).toBe(true);
  });
  test('a backslash or control character after a slash is refused', () => {
    for (const address of ['/\\evil.example', '/\t/evil.example', '//evil.example']) expect(isSafeAddress(address)).toBe(false);
  });
});

describe('the page-window helper with odd numbers', () => {
  const links = (value: unknown, count: unknown): unknown => runHelper('page-window', value, { count, part: 'first', to: '/p?page=' });
  test('a count that is not a safe whole number draws no links', () => {
    for (const count of [Infinity, -Infinity, 1e308, Number.NaN, -5, 0, 2.5, '2.5', 1_000_001, {}, null]) expect(links(1, count)).toEqual([]);
  });
  test('a count at the cap is accepted and stays small to draw', () => {
    expect((links(1, 1_000_000) as unknown[]).length).toBe(5);
  });
  test('a current page that is not a safe whole number is the first page', () => {
    for (const current of [Infinity, 1e308, Number.NaN, -5, 2.5, 'x']) expect(links(current, 10)).toEqual((links(1, 10) as unknown[]));
  });
  test('a refused address is said once on the console, not in silence, and never which one', async () => {
    // A copy of its own: what is said once is said once for every test in the process.
    const { runHelper } = (await import(`../src/helpers.ts?${'fresh'}`)) as typeof import('../src/helpers.ts');
    const said = spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      runHelper('page-window', 1, { count: 5, part: 'first', to: 'javascript:alert(1)//' });
      runHelper('page-window', 1, { count: 5, part: 'last', to: 'javascript:alert(1)//' });
      runHelper('page-window', 1, { count: 5, part: 'first', to: '/ok?page=' });
      expect(said.mock.calls.length).toBe(1);
      expect(String(said.mock.calls[0]?.[0])).toContain('page-window was handed an address it cannot use');
      // The address may be a visitor's, or hold a name or a token, and a console is copied and sent on.
      expect(String(said.mock.calls[0]?.[0])).not.toContain('alert');
    } finally {
      said.mockRestore();
    }
  });
});

describe('the refused-address warning stays small', () => {
  test('10,000 different bad addresses say at most 50 things, each cut short', () => {
    const said = spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      for (let index = 0; index < 10_000; index += 1) runHelper('page-window', 1, { count: 5, part: 'first', to: `javascript:${'x'.repeat(500)}${index}` });
      expect(said.mock.calls.length).toBeLessThanOrEqual(50);
      for (const call of said.mock.calls) expect(String(call[0]).length).toBeLessThan(260);
    } finally {
      said.mockRestore();
    }
  });
});
