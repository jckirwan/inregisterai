import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { alikeness, COPY_THRESHOLD, findCopies, unitsOf } from '../src/copies.ts';
import type { CopyPair, Unit } from '../src/copies.ts';

/** Compares every unit with every other, as the scanner did before the index. */
function allPairs(units: readonly Unit[], threshold = COPY_THRESHOLD): CopyPair[] {
  const pairs: CopyPair[] = [];
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i];
      const b = units[j];
      if (a === undefined || b === undefined) continue;
      const alike = alikeness(a.source, b.source);
      if (alike >= threshold) pairs.push({ a: { file: a.file, name: a.name, line: a.line }, b: { file: b.file, name: b.name, line: b.line }, alike });
    }
  }
  return pairs.sort((x, y) => y.alike - x.alike);
}

function key(pair: CopyPair): string {
  return `${pair.a.file}:${pair.a.line}|${pair.b.file}:${pair.b.line}|${pair.alike.toFixed(6)}`;
}

function messyUnits(): Unit[] {
  const root = join(import.meta.dir, '..', '..', '..', 'apps', 'messy-app', 'src');
  const files: string[] = [];
  const visit = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isDirectory()) visit(join(dir, entry.name));
      else if (entry.name.endsWith('.tsx')) files.push(join(dir, entry.name));
    }
  };
  visit(root);
  return files.flatMap(file => unitsOf(relative(root, file), readFileSync(file, 'utf8')));
}

/** Two hundred made-up components from a few shapes, with varied names, so some pairs are copies and most are not. */
function madeUpUnits(): Unit[] {
  const shapes = [
    (n: number) => `export function List${n}({ items }) {\n  const [open, setOpen] = useState(false);\n  return <ul>{items.map(item => <li key={item.id} onClick={() => setOpen(!open)}>{item.label${n}}</li>)}</ul>;\n}\n`.repeat(3),
    (n: number) => `export function Form${n}() {\n  const [value${n}, setValue] = useState('');\n  const submit = async () => { await save(value${n}); reset(); notify(); };\n  return <form onSubmit={submit}><input value={value${n}} onChange={e => setValue(e.target.value)} /></form>;\n}\n`.repeat(3),
    (n: number) => `export function Panel${n}({ title, children }) {\n  useEffect(() => { track(title, ${n}); return () => untrack(${n}); }, [title]);\n  return <section><header>{title}</header><div>{children}</div><footer>{count${n}}</footer></section>;\n}\n`.repeat(3),
    (n: number) => Array.from({ length: 30 }, (_, i) => `const v${n}x${i} = compute${(n * 7 + i) % 13}(input${i % 5}, ${n + i});`).join('\n'),
  ];
  return Array.from({ length: 200 }, (_, n) => ({ file: `f${n}.tsx`, name: `C${n}`, line: 1, source: (shapes[n % shapes.length] ?? shapes[0]!)(n) }));
}

// The made-up units and every pair's score are worked out once, when the file loads, so no test spends its time limit
// comparing two hundred units pair by pair again. On a busy machine that took longer than a test may run.
const MADE_UP = madeUpUnits();
const EVERY_PAIR = allPairs(MADE_UP, 0);
const copiesOf = (threshold = COPY_THRESHOLD): CopyPair[] => EVERY_PAIR.filter(pair => pair.alike >= threshold);
// The same for the messy app: its units, and the copies comparing every pair finds.
const MESSY = messyUnits();
const MESSY_PAIRS = allPairs(MESSY);

describe('likely copies', () => {
  test('the index gives the same pairs as comparing every pair, on the messy app', () => {
    const found = findCopies(MESSY);
    expect(found.map(key)).toEqual(MESSY_PAIRS.map(key));
    expect(found.length).toBeGreaterThanOrEqual(2);
  });

  test('the index gives the same pairs as comparing every pair, when no shingle is too common', () => {
    const units = MADE_UP;
    const all = copiesOf();
    expect(all.length).toBeGreaterThan(0);
    expect(findCopies(units, { maxShingleUnits: units.length }).map(key)).toEqual(all.map(key));
  });

  test('every pair the index compares keeps its score, and common shingles are skipped', () => {
    const units = MADE_UP;
    const reference = new Map(EVERY_PAIR.map(pair => [`${pair.a.file}|${pair.b.file}`, pair.alike]));
    const found = findCopies(units, { maxShingleUnits: 10, threshold: 0 });
    for (const pair of found) expect(pair.alike).toBe(reference.get(`${pair.a.file}|${pair.b.file}`) ?? -1);
    expect(found.length).toBeLessThan(reference.size);
  });

  test('threshold and minimum size come from the options', () => {
    const units = MADE_UP;
    expect(findCopies(units, { threshold: 0.99, maxShingleUnits: units.length }).length).toBeLessThan(copiesOf().length);
    expect(findCopies(units, { minWords: 100000, maxShingleUnits: units.length })).toEqual([]);
  });
});
