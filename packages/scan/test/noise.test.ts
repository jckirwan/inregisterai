import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { scanInDetail } from '../src/index.ts';
import type { SharedEntry } from '../src/index.ts';

/** A converted app: the definition sits inside the scanned folder, and its own files are correct as they are. */
const SHARED: readonly SharedEntry[] = [{ name: 'button', purpose: 'Starts an action.', level: 'atom' }];
const made: string[] = [];

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function scanApp(files: Readonly<Record<string, string>>, withDefinition: boolean) {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-noise-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return scanInDetail(folder, SHARED, withDefinition ? { definition: join(folder, 'definition') } : {});
}

const body = (name: string): string => `
export function ${name}(props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const visible = props.items.filter(item => item.label.includes(query)).slice(0, props.limit ?? 10);
  useEffect(() => { if (open) props.onOpen(visible.length); }, [open, visible.length]);
  const items = visible.map(item => <li key={item.id}><ir-button onClick={() => setOpen(!open)}>{item.label}</ir-button></li>);
  return <section className="panel"><ir-heading>{props.title}</ir-heading><ul>{items}</ul>{open ? <ir-card>{props.children}</ir-card> : null}</section>;
}`;

describe('a converted app is not noisy where it is correct', () => {
  const files = {
    'definition/brands/a.css': ':root { --color-action: #2447F9; --color-ink: #111A33; } .sample { color: #2447F9; }',
    'src/app.css': '.x { color: #ff0000; }',
    'definition/blocks/one.tsx': body('One'),
    'definition/blocks/two.tsx': body('Two'),
  };

  test('colours in the definition are not findings, and colours elsewhere still are', () => {
    const colours = scanApp(files, true).findings.filter(finding => finding.kind === 'typed-in-colour');
    expect(colours.map(finding => finding.file)).toEqual(['src/app.css']);
    expect(scanApp(files, false).findings.filter(finding => finding.kind === 'typed-in-colour')).toHaveLength(2);
  });

  test('registered blocks built from the same atoms are not likely copies, and the same code elsewhere is', () => {
    expect(scanApp(files, true).findings.filter(finding => finding.kind === 'likely-copy')).toHaveLength(0);
    expect(scanApp(files, false).findings.filter(finding => finding.kind === 'likely-copy')).toHaveLength(1);
    const outside = scanApp({ 'src/one.tsx': body('One'), 'src/two.tsx': body('Two') }, true);
    expect(outside.findings.filter(finding => finding.kind === 'likely-copy')).toHaveLength(1);
  });

  test('ir- elements are shared when a definition is present, listed or not', () => {
    const page = { 'page.html': '<main><ir-made-up></ir-made-up><button>Go</button></main>' };
    expect(scanApp(page, true).fromSharedList).toBeCloseTo(1 / 2);
    expect(scanApp(page, false).fromSharedList).toBe(0);
  });

  test('words from word() are translated in every branch of a conditional', () => {
    const page = {
      'a.tsx': `export const A = ({ ok }) => <p>{ok ? word('Saved') : word('Could not save the plan')}</p>;`,
      'b.tsx': `export const B = ({ ok }) => <p>{ok ? word('Saved') : 'Could not save'}</p>;`,
    };
    const words = scanApp(page, true).findings.filter(finding => finding.kind === 'typed-in-words');
    expect(words.map(finding => `${finding.file}: ${finding.what}`)).toEqual(['b.tsx: Words typed into the screen: "Could not save".']);
  });
});
