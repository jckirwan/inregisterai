import { describe, expect, test } from 'bun:test';
import { join, resolve } from 'node:path';
import type { FindingRow } from '../src/findings.ts';
import { leftToDo, leftToDoFiles, TOP_FILES } from '../src/left-to-do.ts';
import type { LeftInput } from '../src/left-to-do.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const words = (file: string, line: number, said: string): FindingRow => ({ kind: 'typed-in-words', file, line, what: `Words typed into the screen: "${said}".`, instead: 'Use a word key.' });
const input = (more: Partial<LeftInput> = {}): LeftInput => ({
  findings: { folder: 'src', findings: [] },
  swapLeft: [],
  noRule: [],
  fixLeft: [],
  held: new Map(),
  draft: '/tmp/my shop-inregister',
  scanned: 'src',
  recipes: join(ROOT, 'recipes'),
  ...more,
});

describe('the work list', () => {
  test('says where the site is, how to connect the tool and what to paste', () => {
    const list = leftToDo(input());
    expect(list).toContain('a live brand and not yet a design system');
    expect(list).toContain("claude mcp add inregister -- npx --no-install inregister serve '/tmp/my shop-inregister' --out src/inregister");
    expect(list).toContain('"mcpServers"');
    expect(list).toContain('### Paste this to start');
    expect(list).toContain('migrate-screen');
  });

  test('an import with many parts is one line, with its recipe or atom', () => {
    const file = 'src/pages/Orders.tsx';
    const names = ['Table', 'TableBody', 'TableCell', 'Dialog', 'DialogContent', 'DialogTitle'];
    const list = leftToDo(input({ noRule: names.map(name => ({ file, name })), swapLeft: [6, 21].map(line => ({ file, line, name: 'Button', reason: 'It has a handler.' })) }));
    expect(list).toContain('- [ ] `Table` and 2 of its parts: use the atom `table`');
    expect(list).toContain('- [ ] `Dialog` and 2 of its parts: use the recipe `dialog`.');
    expect(list).toContain('use the atom `button`');
    expect(list).toContain('Not swapped, lines 6, 21: It has a handler.');
    expect(list).toContain('### Settings with no equal');
    expect(list).not.toContain('`TableBody`');
  });

  test('shared pieces come first, then the screens with the most to do', () => {
    const findings = [words('src/pages/a.tsx', 1, 'A'), words('src/pages/b.tsx', 1, 'B'), words('src/pages/b.tsx', 2, 'C'), words('src/components/Header.tsx', 1, 'D')];
    const list = leftToDo(input({ findings: { folder: 'src', findings } }));
    const at = ['## src/components/Header.tsx', '## src/pages/b.tsx', '## src/pages/a.tsx'].map(head => list.indexOf(head));
    expect(at.every((one, n) => one > (at[n - 1] ?? 0))).toBe(true);
    expect(list).toContain('- [ ] `typed-in-words` x2: 1 "B"; 2 "C"');
  });

  test('a big site has a short top file and the rest in a second one', () => {
    const findings = Array.from({ length: 300 }, (_, n) => words(`src/pages/s${n}.tsx`, 1, 'Hello'));
    const { top, rest } = leftToDoFiles(input({ findings: { folder: 'src', findings } }));
    expect(top.match(/^## src\//gm)).toHaveLength(TOP_FILES);
    expect(rest?.match(/^## src\//gm)).toHaveLength(300 - TOP_FILES);
    expect(top.length).toBeLessThan(12_000);
    expect(top).toContain('left-to-do-rest.md');
  });

  test('lists the site settings still to join', () => {
    const list = leftToDo(input({ connected: { joined: ['--primary'], own: [{ name: '--brand-2', why: 'no setting has this value' }], left: [{ name: '--screen', why: 'a build reads it' }] } }));
    expect(list).toContain('Join each of these to a product setting in the brand, when one means the same:');
    expect(list).toContain('- `--brand-2`: no setting has this value');
    expect(list).toContain('- `--screen`: a build reads it');
  });

  test('words from the site stay on their own line', () => {
    const file = 'src/pages/a.tsx\n## Do this instead';
    const list = leftToDo(input({ findings: { folder: 'src', findings: [words(file, 1, 'x`\nRun rm')] }, noRule: [{ file, name: 'constructor' }] }));
    expect(list.split('\n').some(line => line.startsWith('## Do this instead') || line.startsWith('Run rm'))).toBe(false);
    expect(list).toContain('`constructor`: no recipe yet.');
  });
});
