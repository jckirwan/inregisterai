import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, unknown>;
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'text-settings.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('text, code, marks and the editor (0210)', () => {
  test('text balances, and a line cut in its middle is still read whole', () => {
    expect(seen['balance']).toBe(true);
    expect(seen['middle']).toEqual({ said: 'screenshot.png', hidden: 'true', shown: 'screenshot.png' });
    expect(seen['start']).toBe('rtl-cut');
  });

  test('a heading is pressed by a button inside it', () => {
    expect(seen['heading']).toEqual({ tag: 'h3', button: 'button', pressed: 1 });
  });

  test('code is numbered, keeps its indent, and says which lines changed', () => {
    expect(seen['code']).toEqual({ numbers: ['4', '5'], added: 'Added:     b', indent: true });
  });

  test('highlight marks what it finds in one paragraph', () => {
    expect(seen['found']).toEqual(['Tea', 'tea']);
  });

  test('inline code and a quote take their settings', () => {
    expect(seen['inline']).toBe(true);
    expect(seen['quote']).toBe(true);
    expect(seen['lead']).toBe('Name');
  });

  test('rich text draws marks, a quotation, code, a rule and a table', () => {
    expect(seen['rich']).toEqual({ code: 'x', key: 'K', quoted: 2, pre: 'a\n  b', rule: true, head: 'col', struck: 'Removed: old' });
  });

  test('the editor takes pasted words as words, never as markup', () => {
    expect(seen['editor']).toEqual({ role: 'textbox', images: 0, value: [{ parts: [{ text: 'hi<img src=x>' }] }] });
  });
});
