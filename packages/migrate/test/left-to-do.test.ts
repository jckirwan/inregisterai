import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import type { FindingRow } from '../src/findings.ts';
import { importCounts, leftToDo, leftToDoFiles, TOP_FILES } from '../src/left-to-do.ts';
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

  test('has the registry put fonts and pictures where the site serves them', () => {
    const project = mkdtempSync(join(tmpdir(), 'migrate-public-'));
    expect(leftToDo(input({ project }))).toContain('Add `--files <folder>`');
    mkdirSync(join(project, 'public'));
    const list = leftToDo(input({ project }));
    expect(list).toContain('--out src/inregister --files public');
    expect(list).toContain('"--out","src/inregister","--files","public"');
    rmSync(project, { recursive: true, force: true });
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

  test('never offers a recipe with nothing to register, and names the atoms instead (#375)', () => {
    const file = 'src/A.tsx';
    const recipes = join(ROOT, 'recipes');
    const names = ['Typography', 'Stack', 'Box', 'Textarea', 'Input'];
    const list = leftToDo(input({ noRule: names.map(name => ({ file, name, recipe: name === 'Textarea' || name === 'Input' ? 'shadcn-atoms' : name === 'Typography' ? 'mui-atoms' : 'mui-layout' })), recipes }));
    expect(list).not.toMatch(/(mui|shadcn)-(atoms|layout)/);
    expect(list).toContain('`Typography`: use the atom `text` or `heading`.');
    expect(list).toContain('`Stack`: use the atom `stack` or `row`.');
    expect(list).toContain('`Input`: use the atom `text-field`');
    expect(list).toContain('`Box`: no recipe yet. Use `find` for the job it does.');
  });

  test('says a page inside the site\'s own layout draws with no frame (#375)', () => {
    expect(leftToDo(input())).toContain('`"frame": "plain"`');
  });

  test('gives the line that keeps a linter off the generated folder (#375)', () => {
    const list = leftToDo(input());
    expect(list).toContain('{ ignores: ["src/inregister/web/**", "src/inregister/contract/**"] },');
    expect(list).toContain('"ignorePatterns": ["src/inregister/web/", "src/inregister/contract/"]');
    expect(list).not.toContain('eslint-disable');
  });

  test('a shared piece is one that files import, whatever its folder, and comes first with the count', () => {
    const project = mkdtempSync(join(tmpdir(), 'migrate-imports-'));
    const put = (file: string, text: string): void => {
      mkdirSync(dirname(join(project, file)), { recursive: true });
      writeFileSync(join(project, file), text);
    };
    put('tsconfig.json', JSON.stringify({ compilerOptions: { paths: { '@/*': ['./src/*'] } } }));
    put('src/ui/Header.tsx', 'export const Header = () => null;\n');
    put('src/components/Lonely.tsx', 'export const Lonely = () => null;\n');
    put('src/pages/a.tsx', "import { Header } from '../ui/Header';\nimport { Lonely } from '../components/Lonely.js';\n");
    put('src/pages/b.tsx', "const Header = lazy(() => import('@/ui/Header'));\n");
    put('src/pages/b.test.tsx', "import { Lonely } from '../components/Lonely';\n");
    expect(Object.fromEntries(importCounts(project))).toEqual({ 'src/ui/Header.tsx': 2, 'src/components/Lonely.tsx': 1 });

    const findings = [words('src/components/Lonely.tsx', 1, 'A'), words('src/pages/b.tsx', 1, 'B'), words('src/pages/b.tsx', 2, 'C'), words('src/ui/Header.tsx', 1, 'D')];
    const list = leftToDo(input({ project, findings: { folder: 'src', findings } }));
    const at = ['## src/ui/Header.tsx', '## src/pages/b.tsx', '## src/components/Lonely.tsx'].map(head => list.indexOf(head));
    expect(at.every((one, n) => one > (at[n - 1] ?? 0))).toBe(true);
    expect(list.match(/A shared piece: 2 files import it\./g)).toHaveLength(1);
    expect(list).toContain('- [ ] `typed-in-words` x2: 1 "B"; 2 "C"');
    rmSync(project, { recursive: true, force: true });
  });

  test('has the screens follow the registry, and the brand connected by the command, in that order', () => {
    const list = leftToDo(input());
    const order = ['--registry <address>', 'Have it take one file at a time', 'followDefinition(address'].map(one => list.indexOf(one));
    expect(order.every((one, n) => one > (order[n - 1] ?? 0))).toBe(true);
    expect(list).not.toContain('brands.css` (`inregister/brands.css`');
  });

  test('has a moved site follow with followDefinition, and its layer made with the plan (0124, 0125)', () => {
    const list = leftToDo(input());
    expect(list).toContain('createContractLayer({ ...definition.contract, plan: definition.plan })');
    expect(list).toContain('layer.setContract(contract, plan)');
    expect(list).not.toContain('followRegistry');
  });

  test('tells the tool to register a recipe by name', () => expect(leftToDo(input())).toContain('"recipes": ["dialog"'));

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
