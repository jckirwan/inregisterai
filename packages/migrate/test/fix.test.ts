import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { readdirSync } from 'node:fs';
import { controlCodemod, importLineFor, normaliseColour, tokenFor } from '../src/codemods.ts';
import { parseFindings } from '../src/findings.ts';
import { formatDiff, planFixes, verifyCleared, writeFixes } from '../src/fix.ts';
import type { FixOptions } from '../src/fix.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const FIXTURE = join(import.meta.dir, 'fixtures', 'fix');
const SCAN = join(ROOT, 'packages', 'scan', 'src', 'cli.ts');
const CLI = join(ROOT, 'packages', 'migrate', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function copy(): string {
  const folder = mkdtempSync(join(tmpdir(), 'migrate-fix-'));
  made.push(folder);
  cpSync(FIXTURE, folder, { recursive: true });
  return folder;
}
function scan(folder: string) {
  const run = Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']);
  // The fixture's token file sets brand settings on purpose, so host overrides are left out: this suite is about codemods.
  const all = parseFindings(run.stdout.toString());
  return { ...all, findings: all.findings.filter(finding => finding.kind !== 'overrides') };
}
const read = (folder: string, file: string): string => readFileSync(join(folder, file), 'utf8');

function options(folder: string): FixOptions {
  return {
    project: folder,
    tokens: [join(folder, 'styles', 'tokens.css')],
    words: join(folder, 'words', 'en.json'),
    wordCall: 'word',
    wordFrom: './inregister/web/words',
    button: { tag: 'Button', importLine: "import { Button } from '@acme/ui';" },
    textField: { tag: 'TextField', importLine: "import { TextField } from '@acme/ui';" },
  };
}

describe('colours', () => {
  test('normalises hex and matches one setting exactly', () => {
    expect(normaliseColour('#FFF')).toBe('#ffffff');
    const tokens = new Map([['--a', '#ffffff'], ['--b', '#112233'], ['--c', '#112233']]);
    expect(tokenFor('#fff', tokens)).toBe('--a');
    expect(tokenFor('#112233', tokens)).toBeUndefined();
    expect(tokenFor('#fffffe', tokens)).toBeUndefined();
  });

  test('an exact match becomes var(); a near miss and a twin stay as they are', () => {
    const folder = copy();
    const result = planFixes(scan(folder), options(folder));
    writeFixes(folder, result);
    expect(read(folder, 'src/Colour.tsx')).toBe(
      [
        "export const Exact = () => <p style={{ color: 'var(--color-action)' }}>x</p>;",
        "export const NearMiss = () => <p style={{ color: '#2447f8' }}>x</p>;",
        "export const Twin = () => <p style={{ color: '#112233' }}>x</p>;",
        '',
      ].join('\n'),
    );
    expect(read(folder, 'styles/page.css')).toBe('.exact {\n  color: var(--color-surface);\n}\n.near {\n  color: #fffffe;\n}\n');
  });

  test('never rewrites a line that sets a setting', () => {
    const folder = copy();
    const before = read(folder, 'styles/tokens.css');
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'styles/tokens.css')).toBe(before);
  });
});

describe('the token block', () => {
  const brands = (folder: string, settings: string): string => {
    const file = join(folder, 'generated', 'brands.css');
    mkdirSync(join(folder, 'generated'), { recursive: true });
    writeFileSync(file, `/* note */\n:root, :host { font-synthesis: none; }\n:root:not([data-brand]),\n[data-brand="draft"] {\n${settings}\n}\n[data-brand="b"] { --color-action: #000000; }\n`);
    return file;
  };
  const SAME = '  --color-action: #2447f9;\n  --color-surface: #FFF;\n  --twin-a: #112233;\n  --twin-b: #112233;';

  test('the scanner reports no colour that defines a setting in the token file', () => {
    const folder = copy();
    expect(scan(folder).findings.filter(f => f.file === 'styles/tokens.css')).toEqual([]);
  });

  test('a :root block the brand stylesheet sets in full becomes an import of it, with no finding needed', () => {
    const folder = copy();
    const result = planFixes(scan(folder), { ...options(folder), brandCss: brands(folder, SAME) });
    writeFixes(folder, result);
    expect(read(folder, 'styles/tokens.css')).toBe("@import url('../generated/brands.css');\n");
    expect(result.changes.find(c => c.file === 'styles/tokens.css')?.findings).toEqual([]);
  });

  test('the token file named in drift-scan.config.json is read when --tokens is not given', () => {
    const folder = copy();
    writeFileSync(join(folder, 'drift-scan.config.json'), JSON.stringify({ tokens: { css: ['styles/tokens.css'] } }));
    const { tokens: _, ...rest } = options(folder);
    const result = planFixes(scan(folder), { ...rest, brandCss: brands(folder, SAME) });
    writeFixes(folder, result);
    expect(read(folder, 'styles/tokens.css')).toBe("@import url('../generated/brands.css');\n");
  });

  test('--brand-css with no token file, given or in the config, is refused', () => {
    const folder = copy();
    const { tokens: _, ...rest } = options(folder);
    expect(() => planFixes(scan(folder), { ...rest, brandCss: brands(folder, SAME) })).toThrow(/needs the token files/);
  });

  test('a setting the stylesheet lacks or sets differently leaves the block alone, and says which', () => {
    const folder = copy();
    const before = read(folder, 'styles/tokens.css');
    const result = planFixes(scan(folder), { ...options(folder), brandCss: brands(folder, '  --color-action: #2447f9;\n  --color-surface: #fffffe;') });
    writeFixes(folder, result);
    expect(read(folder, 'styles/tokens.css')).toBe(before);
    expect(result.left.some(l => /does not set --color-surface, --twin-a, --twin-b/.test(l.reason))).toBe(true);
  });

  test('a block with other rules above it is left alone, since an @import must come first', () => {
    const folder = copy();
    writeFileSync(join(folder, 'styles/tokens.css'), `body { margin: 0; }\n${read(folder, 'styles/tokens.css')}`);
    const result = planFixes(scan(folder), { ...options(folder), brandCss: brands(folder, SAME) });
    expect(result.changes.some(c => c.file === 'styles/tokens.css')).toBe(false);
    expect(result.left.some(l => /an @import must come first/.test(l.reason))).toBe(true);
  });

  test('without --brand-css, the token block is left alone and offers it', () => {
    const folder = copy();
    const result = planFixes(scan(folder), options(folder));
    expect(result.left.some(l => l.finding.file === 'styles/tokens.css' && /give --brand-css/.test(l.reason))).toBe(true);
    expect(result.changes.some(c => c.file === 'styles/tokens.css')).toBe(false);
  });
});

describe('words', () => {
  test('words with a key are used by key, with the import; unknown words stay', () => {
    const folder = copy();
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'src/Words.tsx')).toBe(
      [
        "import { word } from './inregister/web/words';",
        'export const Words = () => (',
        '  <div>',
        "    <h3>{word('cta.save')}</h3>",
        "    <h3>{word('dialog.close')}</h3>",
        '    <h3>Save everything now</h3>',
        `    <textarea placeholder={word('cta.save')} aria-label="field" />`,
        '  </div>',
        ');',
        '',
      ].join('\n'),
    );
  });

  test('a key holding a quote or a backslash leaves the file alone', () => {
    const folder = copy();
    writeFileSync(join(folder, 'words', 'en.json'), JSON.stringify({ "cta.o'brien\\x": 'Save' }));
    const before = read(folder, 'src/Words.tsx');
    const result = planFixes(scan(folder), options(folder));
    expect(result.changes.some(c => c.file === 'src/Words.tsx')).toBe(false);
    expect(result.left.some(l => /not safe to write into code/.test(l.reason))).toBe(true);
    writeFixes(folder, result);
    expect(read(folder, 'src/Words.tsx')).toBe(before);
  });

  test('with two keys for the same words, one is picked: the same screen first, then the first in the file', () => {
    const folder = copy();
    writeFileSync(join(folder, 'words', 'en.json'), JSON.stringify({ 'cta.save': 'Save', 'dialog.close': 'Close', 'words.close': 'Close' }));
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'src/Words.tsx')).toContain("<h3>{word('words.close')}</h3>");
  });

  test('without an import for the word call, and none given, the words stay', () => {
    const folder = copy();
    const { wordFrom: _, ...rest } = options(folder);
    const result = planFixes(scan(folder), rest);
    expect(result.changes.some(c => c.file === 'src/Words.tsx')).toBe(false);
    expect(result.left.some(l => /word is not imported in this file/.test(l.reason))).toBe(true);
  });

  test('a file that already imports the word call gets no second import', () => {
    const folder = copy();
    writeFileSync(join(folder, 'src/Words.tsx'), `import { word } from './w';\n${read(folder, 'src/Words.tsx')}`);
    const result = planFixes(scan(folder), options(folder));
    expect(result.changes.find(c => c.file === 'src/Words.tsx')?.addedImports).toEqual([]);
  });

  test('words that share a line are all changed', () => {
    const folder = copy();
    writeFileSync(join(folder, 'src/Shared.tsx'), 'export const S = () => (\n  <p><b>Save</b> or <i>Close</i></p>\n);\n');
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'src/Shared.tsx')).toContain("<p><b>{word('cta.save')}</b> or <i>{word('dialog.close')}</i></p>");
  });

  test('long words the scan cut short are read back from the source, over several lines too', () => {
    const folder = copy();
    const long = 'Every member of the team can see this page, and only owners can change the plan or the seats.';
    writeFileSync(join(folder, 'words', 'en.json'), JSON.stringify({ 'cta.save': 'Save', 'help.long': long, 'help.title': `${long} Twice.` }));
    writeFileSync(
      join(folder, 'src/Long.tsx'),
      `export const L = () => (\n  <div>\n    <p>\n      Every member of the team can see this page, and only owners\n      can change the plan or the seats.\n    </p>\n    <p title="${long} Twice.">x</p>\n  </div>\n);\n`,
    );
    const findings = scan(folder);
    expect(findings.findings.some(f => f.file === 'src/Long.tsx' && f.what.endsWith('...".'))).toBe(true);
    writeFixes(folder, planFixes(findings, options(folder)));
    expect(read(folder, 'src/Long.tsx')).toBe(
      `import { word } from './inregister/web/words';\nexport const L = () => (\n  <div>\n    <p>\n      {word('help.long')}\n    </p>\n    <p title={word('help.title')}>x</p>\n  </div>\n);\n`,
    );
  });

  test('does nothing without a word call', () => {
    const folder = copy();
    const { wordCall: _, words: __, ...rest } = options(folder);
    const result = planFixes(scan(folder), rest);
    expect(result.changes.some(c => c.file === 'src/Words.tsx')).toBe(false);
  });
});

describe('controls', () => {
  test('a clean button and text input become the shared tags; a button with a class and a checkbox stay', () => {
    const folder = copy();
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    expect(read(folder, 'src/Controls.tsx')).toBe(
      [
        "import { go } from './go';",
        "import { Button } from '@acme/ui';",
        "import { TextField } from '@acme/ui';",
        '',
        'export const Controls = () => (',
        '  <div>',
        '    <Button onClick={() => go()}>{label}</Button>',
        '    <button className="x" onClick={go}>{label}</button>',
        '    <TextField type="email" id="mail" value={v} onChange={set} aria-label="Mail" />',
        '    <input type="checkbox" id="tick" aria-label="Tick" />',
        '  </div>',
        ');',
        '',
      ].join('\n'),
    );
  });

  test('says why it left a control alone', () => {
    const folder = copy();
    const result = planFixes(scan(folder), options(folder));
    expect(result.left.some(l => /className attribute does not map cleanly/.test(l.reason))).toBe(true);
  });

  test('without the tag given, controls are not looked at', () => {
    const folder = copy();
    const { button: _, textField: __, ...rest } = options(folder);
    expect(planFixes(scan(folder), rest).changes.some(c => c.file === 'src/Controls.tsx')).toBe(false);
  });

  test('a multi-line button is changed on both tags', () => {
    const folder = copy();
    writeFileSync(join(folder, 'src/Multi.tsx'), "import { Button } from '@acme/ui';\nexport const M = () => (\n  <button\n    onClick={go}\n    disabled\n  >\n    {label}\n  </button>\n);\n");
    writeFixes(folder, planFixes(scan(folder), options(folder)));
    const text = read(folder, 'src/Multi.tsx');
    expect(text).toContain('<Button\n    onClick={go}');
    expect(text).toContain('</Button>');
    expect(text).not.toContain('</button>');
  });
});

describe('dry run, writing and the re-scan', () => {
  test('a dry run changes nothing and prints a diff', () => {
    const folder = copy();
    const before = read(folder, 'src/Colour.tsx');
    const run = Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']);
    const findings = join(folder, 'findings.json');
    writeFileSync(findings, run.stdout.toString());
    const fix = Bun.spawnSync(['bun', CLI, 'fix', findings, '--project', folder, '--tokens', join(folder, 'styles', 'tokens.css')]);
    expect(fix.exitCode).toBe(0);
    expect(fix.stdout.toString()).toContain('This was a dry run');
    expect(fix.stdout.toString()).toContain("+ ");
    expect(read(folder, 'src/Colour.tsx')).toBe(before);
  });

  test('--write changes the files and the re-scan confirms every change cleared its findings', () => {
    const folder = copy();
    const findings = join(folder, 'before.json');
    writeFileSync(findings, Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']).stdout.toString());
    const keys = join(folder, 'keys.json');
    const fix = Bun.spawnSync(['bun', CLI, 'fix', findings, '--project', folder, '--tokens', join(folder, 'styles', 'tokens.css'), '--words', join(folder, 'words', 'en.json'), '--word-call', 'word', '--word-from', './w', '--button', 'Button', '--button-from', '@acme/ui', '--text-field', 'TextField', '--text-field-from', '@acme/ui', '--write', '--keys-out', keys]);
    expect(fix.exitCode).toBe(0);
    const after = join(folder, 'after.json');
    writeFileSync(after, Bun.spawnSync(['bun', SCAN, folder, '--json', '--no-report']).stdout.toString());
    const verify = Bun.spawnSync(['bun', CLI, 'verify', findings, after, '--keys', keys]);
    expect(verify.exitCode).toBe(0);
    expect(verify.stdout.toString()).toMatch(/(\d+) of \1 findings are cleared/);
  });

  test('verify exits 1 when a finding is still there', () => {
    const before = parseFindings(JSON.stringify({ formatVersion: 1, folder: 'x', findings: [{ kind: 'typed-in-colour', file: 'a', line: 1, what: 'A colour typed in: #fff.', instead: 'x', key: 'k1' }] }));
    expect(verifyCleared(before, before, ['k1']).stillThere).toEqual(['k1']);
  });

  test('the diff names each file and line', () => {
    const folder = copy();
    const diff = formatDiff(planFixes(scan(folder), options(folder)));
    expect(diff).toContain('--- src/Colour.tsx');
    expect(diff).toContain("+ export const Exact = () => <p style={{ color: 'var(--color-action)' }}>x</p>;");
  });
});

describe('apps/messy-app', () => {
  test('with every codemod on, only the unambiguous findings change and nothing else does', () => {
    const folder = mkdtempSync(join(tmpdir(), 'migrate-messy-'));
    made.push(folder);
    cpSync(join(ROOT, 'apps', 'messy-app'), folder, { recursive: true });
    const findings = scan(folder);
    const result = planFixes(findings, { project: folder, tokens: [join(ROOT, 'definition', 'brands')], button: { tag: 'Button', importLine: "import { Button } from '@acme/ui';" } });
    const clearable = result.changes.reduce((n, c) => n + c.findings.length, 0);
    expect(clearable).toBeLessThan(findings.findings.length / 2);
    writeFixes(folder, result);
    const after = scan(folder);
    const verified = verifyCleared(findings, after, result.expected);
    expect(verified.stillThere).toEqual([]);
  });
});

describe('files outside the project', () => {
  test('a finding whose file climbs out of the project, or links out of it, is never read or written', () => {
    const folder = copy();
    const outside = mkdtempSync(join(tmpdir(), 'migrate-outside-'));
    made.push(outside);
    const findings = scan(folder);
    const first = findings.findings.find(f => f.kind === 'typed-in-colour');
    expect(first).toBeDefined();
    if (first === undefined) return;
    const original = read(folder, first.file);
    writeFileSync(join(outside, 'victim.tsx'), original);
    symlinkSync(join(outside, 'victim.tsx'), join(folder, 'linked.tsx'));
    const climbing = { ...findings, findings: [{ ...first, file: `../${basename(outside)}/victim.tsx` }, { ...first, file: 'linked.tsx' }] };
    const result = planFixes(climbing, options(folder));
    expect(result.changes).toEqual([]);
    const forged = { ...result, changes: [{ file: `../${basename(outside)}/victim.tsx`, edits: [{ line: first.line, before: '', after: 'changed' }], addedImports: [], findings: [] }] };
    expect(() => writeFixes(folder, forged)).toThrow('is not a file inside the project');
    expect(readFileSync(join(outside, 'victim.tsx'), 'utf8')).toBe(original);
  });
});

describe('what is certain in practice', () => {
  test('a colour in rgb() equals the setting with the same colour in hex', () => {
    expect(normaliseColour('rgb(36, 71, 249)')).toBe('#2447f9');
    expect(normaliseColour('rgb(36 71 249)')).toBe('#2447f9');
    expect(normaliseColour('rgba(36,71,249,1)')).toBe('#2447f9');
    expect(normaliseColour('#2447F9FF')).toBe('#2447f9');
    expect(normaliseColour('#fff8')).toBe('#ffffff88');
    expect(normaliseColour('rgba(0, 0, 0, .5)')).toBe('rgba(0,0,0,0.5)');
    const tokens = new Map([['--brand', '#2447F9'], ['--shade', 'rgba(0,0,0,0.5)']]);
    expect(tokenFor('rgb(36, 71, 249)', tokens)).toBe('--brand');
    expect(tokenFor('rgba(0, 0, 0, 0.5)', tokens)).toBe('--shade');
    expect(tokenFor('rgba(0, 0, 0, 0.4)', tokens)).toBeUndefined();
  });

  test('the token files, and the controls, come from the scan config when none is given', () => {
    const folder = copy();
    writeFileSync(join(folder, 'drift-scan.config.json'), JSON.stringify({ tokens: { css: ['styles/tokens.css'] }, shared: { roles: { button: 'Button' } } }));
    const file = scan(folder);
    const bare = planFixes(file, { project: folder });
    const named = planFixes(file, { project: folder, tokens: [join(folder, 'styles', 'tokens.css')] });
    expect(bare.changes.length).toBeGreaterThan(0);
    expect(bare.changes.map(c => c.file)).toEqual(named.changes.map(c => c.file));
    const findingsPath = join(folder, '..', `${basename(folder)}-findings.json`);
    writeFileSync(findingsPath, JSON.stringify({ formatVersion: 1, ...file }));
    const run = Bun.spawnSync(['bun', CLI, 'fix', findingsPath, '--project', folder]);
    rmSync(findingsPath);
    expect(run.stderr.toString()).toBe('');
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toMatch(/typed-in-words not looked at: give --words and --word-call/);
  });
});

describe('values from a config are never written into code unchecked', () => {
  const lines = ['export const A = () => <button onClick={go}>Go</button>;'];
  test('a tag that is not a plain name is refused, with a reason', () => {
    for (const tag of ['B}; evil();', 'Bu\ntton', 'Button;']) {
      expect(controlCodemod(lines, 1, 'button', { tag, importLine: undefined })).toEqual({ left: 'The tag is not a plain name, so it is not written into code.' });
    }
    expect('edits' in controlCodemod(lines, 1, 'button', { tag: 'Ui.Button', importLine: "import { Ui } from '@acme/ui';" })).toBe(true);
  });
  test('an import is built only from plain names', () => {
    expect(importLineFor('Button', '@acme/ui')).toBe("import { Button } from '@acme/ui';");
    expect(importLineFor('Button', "@acme/ui';evil();//")).toBeUndefined();
    expect(importLineFor('Button', 'a\nb')).toBeUndefined();
    expect(importLineFor('B};x', '@acme/ui')).toBeUndefined();
  });
  test('the command line refuses a bad config and writes nothing', () => {
    const folder = copy();
    writeFileSync(join(folder, 'drift-scan.config.json'), JSON.stringify({ tokens: { css: ['styles/tokens.css'] }, shared: { roles: { button: 'Button' }, packageExports: [] } }));
    const bad = JSON.stringify({ tokens: { css: ['styles/tokens.css'] }, shared: { roles: { button: 'B};process.exit();{' } } });
    writeFileSync(join(folder, 'drift-scan.config.json'), bad);
    const file = scan(folder);
    const findingsPath = join(folder, '..', `${basename(folder)}-bad.json`);
    writeFileSync(findingsPath, JSON.stringify({ formatVersion: 1, ...file }));
    const beforeButton = read(folder, 'src/Controls.tsx');
    const run = Bun.spawnSync(['bun', CLI, 'fix', findingsPath, '--project', folder, '--write']);
    rmSync(findingsPath);
    expect(run.stdout.toString()).toContain('is not a plain name');
    expect(read(folder, 'src/Controls.tsx')).toBe(beforeButton);
    expect(readdirSync(folder, { recursive: true }).map(String)).not.toContain('process.exit');
  });
});
