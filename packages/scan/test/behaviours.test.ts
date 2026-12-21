import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMPTY_CONFIG, FINDING_KINDS, scanInDetail } from '../src/index.ts';

/**
 * Finding kinds for code a behaviour, a composition or the content layer now owns:
 * overlays, keys and focus, local UI state, and values formatted by hand.
 */
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function scanFile(name: string, text: string, generic = false) {
  const folder = mkdtempSync(join(tmpdir(), 'scan-behaviours-'));
  made.push(folder);
  mkdirSync(join(folder, 'src'), { recursive: true });
  writeFileSync(join(folder, 'src', name), text);
  return scanInDetail(folder, [], generic ? { config: EMPTY_CONFIG } : {});
}

type Found = ReturnType<typeof scanFile>;
const pick = (kind: string, found: Found) => found.findings.filter(f => f.kind === kind);
const NEW_KINDS = ['hand-rolled-overlay', 'hand-rolled-behaviour', 'local-ui-state', 'hand-formatted-value'];

describe('new kinds', () => {
  test('the kinds are listed', () => {
    for (const kind of NEW_KINDS) expect(FINDING_KINDS as readonly string[]).toContain(kind);
  });

  test('a portal, a modal role and showModal are overlays built by hand', () => {
    const found = scanFile(
      'Dialog.tsx',
      `import { createPortal } from 'react-dom';
export function Dialog({ onClose }: { onClose: () => void }) {
  return createPortal(<div role="dialog" aria-modal="true" onClick={onClose}>Hi</div>, document.body);
}
export function open(el: HTMLDialogElement) { el.showModal(); }
`,
    );
    const hits = pick('hand-rolled-overlay', found);
    expect(hits.map(h => h.line)).toEqual([3, 5]);
    expect(hits[0]?.instead).toContain('overlay stack');
    expect(found.counts['hand-rolled-overlay']).toBe(2);
  });

  test('escape, arrow and tab key handling are behaviours written by hand', () => {
    const found = scanFile(
      'Menu.tsx',
      `export function Menu() {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowDown') next();
    if (e.key === 'Tab') wrap();
  };
  return <ul onKeyDown={onKey as never}><li>One</li></ul>;
}
`,
    );
    const hits = pick('hand-rolled-behaviour', found);
    expect(hits.map(h => h.line)).toEqual([3, 4, 5]);
    expect(hits[0]?.instead).toContain('dismiss');
    expect(hits[1]?.instead).toContain('roving-focus');
    expect(hits[2]?.instead).toContain('trap-focus');
  });

  test('open, expanded and selected state in a component is a local value', () => {
    const found = scanFile(
      'Panel.tsx',
      `import { useState } from 'react';
export function Panel() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [tab, setTab] = useState('first');
  return <section>{String(open)}{name}{tab}{String(setOpen)}{String(setName)}{String(setTab)}</section>;
}
`,
    );
    expect(pick('local-ui-state', found).map(f => f.line)).toEqual([3, 5]);
    expect(pick('local-ui-state', found)[0]?.instead).toContain('local');
  });

  test('a vue ref that holds a toggle is a local value too', () => {
    const found = scanFile('Panel.ts', `import { ref } from 'vue';\nexport const expanded = ref(false);\nexport const count = ref(0);\n`);
    expect(pick('local-ui-state', found).map(f => f.line)).toEqual([2]);
  });

  test('money, number and date formatting written in code is a formatter job', () => {
    const found = scanFile(
      'Price.tsx',
      `export const a = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
export const b = (d: Date) => d.toLocaleDateString();
export const c = (n: number) => n.toLocaleString();
export const d = (n: number) => n.toFixed(2);
`,
    );
    const hits = pick('hand-formatted-value', found);
    expect(hits.map(h => h.line)).toEqual([1, 2, 3, 4]);
    expect(hits[0]?.what).toContain('Intl.NumberFormat');
    expect(hits[0]?.instead).toContain('formatter');
    // The advice names the formatter that does the job: money for a currency, number for digits after the point.
    expect(hits[0]?.instead).toContain('"@value as money"');
    expect(hits[3]?.what).toContain('toFixed');
    expect(hits[3]?.instead).toContain('"@value as number"');
  });

  test('a unit joined to a value by hand is a formatter job, with the formatter named (#293)', () => {
    const found = scanFile(
      'Stats.tsx',
      [
        'export const share = (n: number) => `${Math.round(n * 100)}%`;',
        'export const price = (n: number) => `$${n}`;',
        "export const hours = (h: number, m: number) => h + 'h ' + m + ' min';",
        'export const time = (h: number) => `${h} hrs`;',
        'export const axis = (n: number) => `${n / 1000}k`;',
        "export const place = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;",
        "export const names = (all: string[]) => all.join(', ');",
        "export const total = (n: number) => n + '%';",
      ].join('\n') + '\n',
    );
    const hits = pick('hand-formatted-value', found);
    expect(hits.map(h => h.line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const named = hits.map(h => /"@value as ([\w-]+)"/.exec(h.instead)?.[1]);
    expect(named).toEqual(['percent', 'money', 'duration', 'duration', 'compact', 'ordinal', 'list', 'percent']);
  });

  test('a percent or a unit in a style is a size, not words, and is left alone', () => {
    const found = scanFile(
      'Bar.tsx',
      'export const Bar = ({ p }: { p: number }) => <div style={{ width: `${p}%`, transform: `translateX(${p}%)` }} />;\nexport const gap = (n: number) => `${n}px`;\nexport const cls = (a: string[]) => a.join(\' \');\n',
    );
    expect(pick('hand-formatted-value', found)).toEqual([]);
  });

  test('an Intl call names the formatter its options do', () => {
    const found = scanFile(
      'Intl.ts',
      [
        "export const a = new Intl.NumberFormat('en', { style: 'percent' });",
        "export const b = new Intl.NumberFormat('en', { notation: 'compact' });",
        "export const c = new Intl.RelativeTimeFormat('en');",
        "export const d = new Intl.ListFormat('en');",
        "export const e = new Intl.PluralRules('en', { type: 'ordinal' });",
      ].join('\n') + '\n',
    );
    const named = pick('hand-formatted-value', found).map(h => /"@value as ([\w-]+)"/.exec(h.instead)?.[1]);
    expect(named).toEqual(['percent', 'compact', 'relative-time', 'list', 'ordinal']);
  });

  test('without the product preset the advice names no product word', () => {
    const found = scanFile(
      'All.tsx',
      `const p = createPortal(null, document.body);\nconst x = (e: KeyboardEvent) => e.key === 'Escape';\nconst y = new Date().toLocaleDateString();\nconst [open, setOpen] = useState(false);\n`,
      true,
    );
    const mine = found.findings.filter(f => NEW_KINDS.includes(f.kind));
    expect(mine.length).toBe(4);
    const generic = scanFile('Money.tsx', 'export const price = (n: number) => `$${n.toFixed(2)}`;\n', true);
    for (const f of pick('hand-formatted-value', generic)) {
      expect(f.instead).not.toMatch(/@value| as money|content layer/);
      mine.push(f);
    }
    for (const f of mine) {
      expect(f.what.endsWith('.')).toBe(true);
      expect(f.instead.endsWith('.')).toBe(true);
      expect(f.instead).not.toMatch(/overlay stack|behaviour|composition|definition|registry/i);
    }
  });

  test('plain code that does none of this has none of these findings', () => {
    const found = scanFile('Plain.tsx', `export const add = (a: number, b: number) => a + b;\nexport const label = 'x';\n`);
    for (const kind of NEW_KINDS) expect(pick(kind, found)).toEqual([]);
  });
});
