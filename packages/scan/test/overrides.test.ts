import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ConfigError, EMPTY_CONFIG, loadConfig } from '../src/config.ts';
import type { ResolvedConfig } from '../src/config.ts';
import { parseHostRules } from '../src/overrides.ts';
import { inregisterDefaults, readLocks, readParts, readPieces } from '../src/presets/inregister.ts';
import { scanInDetail } from '../src/scan.ts';

/** Host CSS that restyles a block, or sets a brand setting, from outside the definition (issue 157). */
const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-overrides-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

const TAP = ['compact', 'roomy'];
const PIECES = {
  'close-button': { emphasis: ['primary', 'quiet'], tap: TAP, iconsize: [] },
  card: { padding: ['0', '1', '2'], round: ['none', 'small'] },
  dialog: { size: ['small', 'body'] },
};
const SETTINGS = ['--color-action', '--tap-min', '--tap-compact', '--tap-roomy', '--radius-1', '--space-3'];

function inregister(extra: Partial<ResolvedConfig['overrides']> = {}): ResolvedConfig {
  const base = inregisterDefaults([], { brandSettings: SETTINGS, pieces: PIECES });
  return { ...base, overrides: { ...base.overrides, ...extra } };
}

function overrides(files: Readonly<Record<string, string>>, config: ResolvedConfig = inregister()) {
  const detail = scanInDetail(folderWith(files), [], { config });
  return { detail, found: detail.findings.filter(finding => finding.kind === 'overrides') };
}

describe('host CSS that restyles a block', () => {
  test('the issue rule is found, with a fix that names tap', () => {
    const { found } = overrides({ 'globals.css': 'body { margin: 0; }\n\nir-dialog ir-close-button {\n  --tap-min: 44px;\n}\n' });
    expect(found).toHaveLength(1);
    const [finding] = found;
    expect(finding?.file).toBe('globals.css');
    expect(finding?.line).toBe(3);
    expect(finding?.what).toBe('Host CSS restyles the close-button block from outside the definition: ir-dialog ir-close-button sets --tap-min.');
    expect(finding?.instead).toBe(
      'To change --tap-min for close-button, set tap on its use, to compact or roomy. Or set --tap-min in the brand file, to change it for every block.',
    );
  });

  test('a close button the dialog draws itself is sent to the dialog setting that reaches it (#163)', () => {
    const config = inregister({
      pieces: { ...PIECES, dialog: { ...PIECES.dialog, closetap: TAP } },
      parts: { dialog: { 'close-button': { tap: 'closetap' } } },
    });
    const { found } = overrides({ 'globals.css': 'ir-dialog ir-close-button { --tap-min: 44px; }\nir-close-button { --tap-min: 44px; }\n' }, config);
    expect(found).toHaveLength(2);
    expect(found[0]?.instead).toBe(
      'The close-button here is drawn by the dialog block. To change --tap-min for it alone, set closetap on the dialog use, to compact or roomy. Or set --tap-min in the brand file, to change it for every block.',
    );
    // A close button the page places itself is still set on its own use.
    expect(found[1]?.instead).toContain('set tap on its use');
  });

  test('a setting named in parts that the holder does not take is not advised', () => {
    const config = inregister({ parts: { dialog: { 'close-button': { tap: 'closetap' } } } });
    const { found } = overrides({ 'a.css': 'ir-dialog ir-close-button { --tap-min: 44px; }\n' }, config);
    expect(found[0]?.instead).toContain('To change --tap-min for close-button, set tap on its use');
  });

  test('the preset reads parts from the cards of the sample definition', () => {
    const parts = readParts('definition', ROOT);
    // The dialog and drawer are compositions (0056) that hand their own closetap on to their close button: that is the way.
    // Their close button is the button atom with an icon frame (#291), so a selector names ir-button.
    expect(parts['dialog']?.['button']?.['tap']).toBe('closetap');
    expect(parts['drawer']?.['button']?.['tap']).toBe('closetap');
    expect(parts['dialog']?.['heading']?.['tone']).toBe('titletone');
    expect(readPieces('definition', ROOT)['dialog']?.['close.tap']).toBeUndefined();
    // The navbar is a composition (0055): its menu button's tap is reached through its handle, toggle.
    expect(parts['navbar']?.['button']?.['tap']).toBe('toggle.tap');
    // The lightbox is a composition (0053) that hands its own tap on to both of its buttons, so its tap is the way.
    expect(parts['lightbox']?.['button']?.['tap']).toBe('tap');
    expect(readPieces('definition', ROOT)['dialog']?.['closetap']).toEqual(TAP);
  });

  test('a part a composition names with a handle is sent to the handle setting that reaches it (0053)', () => {
    const config = inregister({
      pieces: { ...PIECES, 'size-picker': { 'choice.tap': TAP } },
      parts: { 'size-picker': { 'close-button': { tap: 'choice.tap' } } },
    });
    const { found } = overrides({ 'a.css': 'ir-size-picker ir-close-button { --tap-min: 44px; }\n' }, config);
    expect(found).toHaveLength(1);
    expect(found[0]?.instead).toBe(
      'The close-button here is drawn by the size-picker block. To change --tap-min for it alone, set choice.tap on the size-picker use, to compact or roomy. Or set --tap-min in the brand file, to change it for every block.',
    );
  });

  test('a setting the owner locked is flagged with the reason, not offered as the way (0053)', () => {
    const config = inregister({
      pieces: { ...PIECES, 'size-picker': { 'choice.tap': TAP } },
      parts: { 'size-picker': { 'close-button': { tap: 'choice.tap' } } },
      locked: { 'size-picker': { 'choice.tap': 'Our forms keep one control height.' } },
    });
    const { found } = overrides({ 'a.css': 'ir-size-picker ir-close-button { --tap-min: 44px; }\n' }, config);
    expect(found).toHaveLength(1);
    expect(found[0]?.instead).toBe(
      'The close-button here is drawn by the size-picker block, whose owner locked choice.tap: Our forms keep one control height. Keep the look the size-picker gives it, or ask the owner to lift the lock. Or set --tap-min in the brand file, to change it for every block.',
    );
  });

  test('the preset reads handles from the compositions of the sample, and locks from the owner\'s locks.json', () => {
    const parts = readParts('definition', ROOT);
    expect(parts['select-field']?.['select']?.['tap']).toBe('choice.tap');
    // A setting the composition ties to a part's id is not offered: setting it would part the label from its field.
    expect(parts['select-field']?.['select']?.['field']).toBeUndefined();
    expect(readPieces('definition', ROOT)['select-field']?.['choice.tap']).toEqual(TAP);
    // The sample ships open.
    expect(readLocks('definition', ROOT)).toEqual({});
    const folder = folderWith({ 'def/inregister.json': '{}', 'def/locks.json': JSON.stringify({ 'select-field': { 'choice.tap': 'One height.', odd: 3 } }) });
    expect(readLocks('def', folder)).toEqual({ 'select-field': { 'choice.tap': 'One height.' } });
  });

  test('a property a use can set names that setting, and one it cannot says to use the brand', () => {
    const { found } = overrides({ 'a.css': 'ir-card { padding: 4px; border-radius: 3px; display: grid; }\n' });
    expect(found).toHaveLength(1);
    expect(found[0]?.instead).toContain('To change padding for card, set padding on its use, to 0, 1 or 2.');
    expect(found[0]?.instead).toContain('To change border-radius for card, set round on its use');
    expect(found[0]?.instead).toContain('For display, set it in the one brand, or change the block\'s card in the definition.');
  });

  test('a setting a block does not take is sent to the brand', () => {
    const { found } = overrides({ 'a.css': 'ir-dialog { padding: 4px; }\n' });
    expect(found[0]?.instead).toBe("For padding, set it in the one brand, or change the block's card in the definition.");
  });

  test('a class with the prefix is a target, written plain or with an escaped colon', () => {
    const { found } = overrides({ 'a.css': '.ir-card-title { color: red; }\n\n.ir\\:wide { width: 10px; }\n\n.my-card .ir-tap-roomy { margin: 0; }\n' });
    expect(found.map(finding => finding.line)).toEqual([1, 3, 5]);
    expect(found[0]?.what).toBe('Host CSS restyles a block from outside the definition: .ir-card-title sets color.');
  });

  test('a rule of the site itself is not a finding, and neither is one that only reads a setting', () => {
    const { found } = overrides({ 'a.css': '.header { gap: 8px; padding: var(--space-3); color: var(--color-action); }\n#ir { margin: 0 }\n.ir_x { margin: 0 }\n' });
    expect(found).toEqual([]);
  });

  test('nesting, media rules and selector lists are read', () => {
    const css = '@media (min-width: 600px) {\n  .page {\n    ir-card, .plain {\n      padding: 0;\n    }\n  }\n}\n.shell {\n  & ir-dialog { size: 1 }\n  > .ir-x { gap: 0 }\n}\n';
    const { found } = overrides({ 'a.scss': css });
    expect(found.map(finding => finding.line)).toEqual([3, 9, 10]);
    expect(found[0]?.what).toContain('.page ir-card');
    expect(found[0]?.what).not.toContain('.plain');
  });

  test('rules in keyframes and font-face hold no styles for an element', () => {
    const { found } = overrides({ 'a.css': '@keyframes ir-spin { from { --tap-min: 1px } }\n@font-face { font-family: x; --tap-min: 2px }\n' });
    expect(found).toEqual([]);
  });

  test('a part of a block is a block rule', () => {
    const { found } = overrides({ 'a.css': 'ir-dialog::part(title) { font-size: 12px; }\n' });
    expect(found).toHaveLength(1);
    expect(found[0]?.what).toContain('the dialog block');
    expect(found[0]?.instead).toContain('To change font-size for dialog, set size on its use, to small or body.');
  });
});

describe('host CSS that sets a brand setting', () => {
  test('a setting set on the page is found, one finding for each', () => {
    const { found } = overrides({ 'globals.css': ':root {\n  --color-action: #ff0000;\n  --site-gap: 4px;\n  --radius-1: 2px;\n}\n' });
    expect(found.map(finding => finding.line)).toEqual([2, 4]);
    expect(found[0]?.what).toBe('Host CSS sets the brand setting --color-action from outside the brand files.');
    expect(found[0]?.instead).toBe('Set --color-action in the brand file.');
  });

  test('a setting in a rule that also targets a block is part of that one finding', () => {
    const { found } = overrides({ 'a.css': 'ir-card { --radius-1: 0; padding: 0; }\n' });
    expect(found).toHaveLength(1);
    expect(found[0]?.instead).toContain('Set --radius-1 in the brand file.');
  });

  test('a token file named in the config is where settings belong', () => {
    const folder = folderWith({ 'tokens.css': ':root { --color-action: blue; }\n', 'other.css': ':root { --color-action: red; }\n' });
    const config = inregister();
    const detail = scanInDetail(folder, [], { config: { ...config, tokens: { ...config.tokens, css: [join(folder, 'tokens.css')] } } });
    expect(detail.findings.filter(finding => finding.kind === 'overrides').map(finding => finding.file)).toEqual(['other.css']);
  });
});

describe('host styles in code and markup', () => {
  test('a style on a block element is found, with the property names', () => {
    const { found } = overrides({ 'Page.tsx': "export function Page() {\n  return <ir-close-button label=\"x\" style={{ minHeight: 44, '--tap-min': '44px' }} />;\n}\n" });
    expect(found).toHaveLength(1);
    expect(found[0]?.line).toBe(2);
    expect(found[0]?.what).toBe('An inline style restyles the close-button block from outside the definition: ir-close-button sets min-height and --tap-min.');
    expect(found[0]?.instead).toContain('To change --tap-min for close-button, set tap on its use');
  });

  test('a style that sets a brand setting on any element is found, and an ordinary style is not', () => {
    const { found } = overrides({
      'Page.tsx': "export const A = () => <div style={{ '--color-action': 'red', gap: 4 }} />;\nexport const B = () => <div style={{ gap: 4 }} />;\nexport const C = () => <p style=\"--tap-min: 40px\" />;\n",
    });
    expect(found.map(finding => finding.line)).toEqual([1, 3]);
    expect(found[0]?.what).toBe('An inline style sets the brand setting --color-action from outside the brand files.');
  });

  test('a utility class with an arbitrary brand setting, or an arbitrary variant that reaches a block, is found', () => {
    const { found } = overrides({
      'Page.tsx': 'export const A = () => <div className="p-4 [--tap-min:44px] hover:[--color-action:red]" />;\nexport const B = () => <div className="[&_ir-close-button]:p-2 [&>.ir-card]:m-0 [&_.plain]:m-0" />;\n',
    });
    expect(found.map(finding => finding.line)).toEqual([1, 1, 2, 2]);
    expect(found[2]?.what).toContain('A utility class restyles the close-button block');
    expect(found[3]?.what).toContain('A utility class restyles a block');
  });

  test('CSS in template strings is read, with the expressions left out', () => {
    const { found } = overrides({
      'Styled.tsx':
        "import styled from 'styled-components';\nconst A = styled.div`\n  --tap-min: ${size}px;\n  ir-close-button { padding: 0; }\n`;\nconst B = styled.div`\n  color: ${tone};\n`;\nconst C = css`\n  &:hover ir-card { gap: 0 }\n`;\n",
    });
    expect(found.map(finding => finding.line)).toEqual([3, 4, 10]);
    expect(found[0]?.what).toBe('Host CSS sets the brand setting --tap-min from outside the brand files.');
  });

  test('a style element in a page is read', () => {
    const { found } = overrides({ 'index.html': '<html><head><style>\n  ir-card { gap: 0 }\n</style></head></html>\n' });
    expect(found.map(finding => finding.line)).toEqual([2]);
  });
});

describe('kept on purpose', () => {
  const css = 'ir-dialog ir-close-button {\n  --tap-min: 44px;\n}\n\nir-card { gap: 0 }\n';

  test('an allowed selector is counted as allowed, with its reason, and is not drift', () => {
    const config = inregister({ allow: [{ selector: 'ir-dialog   ir-close-button', reason: 'The legal dialog needs the large target until the brand step ships.' }] });
    const { detail, found } = overrides({ 'a.css': css }, config);
    expect(found.map(finding => finding.line)).toEqual([5]);
    expect(detail.counts.overrides).toBe(1);
    expect(detail.allowedOverrides).toEqual([
      { file: 'a.css', line: 1, selector: 'ir-dialog ir-close-button', reason: 'The legal dialog needs the large target until the brand step ships.' },
    ]);
  });

  test('an allowed file keeps every rule in it, and a setting name keeps that setting', () => {
    const files = { 'legacy/a.css': css, 'b.css': ':root { --tap-min: 30px; --color-action: red; }\n' };
    const byFile = overrides(files, inregister({ allow: [{ file: 'legacy/**', reason: 'Old pages, removed next quarter.' }] }));
    expect(byFile.found.map(finding => finding.file)).toEqual(['b.css', 'b.css']);
    expect(byFile.detail.allowedOverrides).toHaveLength(2);
    const bySetting = overrides(files, inregister({ allow: [{ selector: '--tap-min', reason: 'A smaller target on one page.' }] }));
    expect(bySetting.found.map(finding => `${finding.file}:${finding.line}`)).toEqual(['b.css:1', 'legacy/a.css:5']);
    expect(bySetting.detail.allowedOverrides?.map(item => `${item.file}:${item.line}`)).toEqual(['b.css:1', 'legacy/a.css:1']);
  });

  test('nothing allowed leaves the field out', () => {
    expect(overrides({ 'a.css': css }).detail.allowedOverrides).toBeUndefined();
  });

  test('an allow entry needs a reason, and a selector or a file', () => {
    const load = (allow: unknown) => {
      const folder = folderWith({ 'drift-scan.config.json': JSON.stringify({ overrides: { allow } }) });
      return loadConfig(join(folder, 'drift-scan.config.json'), { definition: null, cwd: folder });
    };
    expect(() => load([{ selector: 'ir-card' }])).toThrow(ConfigError);
    expect(() => load([{ selector: 'ir-card' }])).toThrow('overrides.allow[0]');
    expect(() => load([{ selector: 'ir-card', reason: '  ' }])).toThrow('needs a reason');
    expect(() => load([{ reason: 'because' }])).toThrow('needs a selector, a file, or both');
    expect(load([{ selector: 'ir-card', reason: 'Kept.' }]).overrides.allow).toEqual([{ selector: 'ir-card', reason: 'Kept.' }]);
  });
});

describe('what is left out', () => {
  test('the release output and generated files are not host code', () => {
    const { found } = overrides({
      'src/inregister/web/brands.css': ':root { --color-action: #123456; }\nir-card { gap: 1px }\n',
      'vendor/inregister/web/blocks.css': 'ir-card { gap: 1px }\n',
      'src/site.css': 'ir-card { gap: 1px }\n',
    });
    expect(found.map(finding => finding.file)).toEqual(['src/site.css']);
  });

  test('a scan with no prefixes and no setting names finds nothing', () => {
    const { found } = overrides({ 'a.css': 'ir-card { --tap-min: 1px }\n' }, { ...EMPTY_CONFIG });
    expect(found).toEqual([]);
  });

  test('any codebase can name its own', () => {
    const config: ResolvedConfig = { ...EMPTY_CONFIG, overrides: { ...EMPTY_CONFIG.overrides, elementPrefix: 'acme-', settings: ['--acme-brand'] } };
    const { found } = overrides({ 'a.css': 'acme-menu { gap: 0 }\n:root { --acme-brand: red; }\n' }, config);
    expect(found.map(finding => finding.instead)).toEqual(["For gap, set it in your token files, or change the component in your component library.", 'Set --acme-brand in your token files.']);
  });
});

describe('parseHostRules', () => {
  test('gives each rule its resolved selectors, its declarations and where it starts', () => {
    const css = '.a, .b { color: red; .c { gap: 1px } }\n';
    const rules = parseHostRules(css);
    expect(rules.map(rule => rule.selectors)).toEqual([['.a .c', '.b .c'], ['.a', '.b']].reverse());
    expect(rules.find(rule => rule.selectors.includes('.a'))?.declarations.map(item => item.name)).toEqual(['color']);
  });

  test('a semicolon or brace inside a string or url does not end a declaration', () => {
    const rules = parseHostRules('.a { background: url(data:image/svg+xml;utf8,<svg>{}</svg>); --x: "a;b"; gap: 1px }');
    expect(rules[0]?.declarations.map(item => item.name)).toEqual(['background', '--x', 'gap']);
  });
});

describe('the command line', () => {
  const cli = join(ROOT, 'packages', 'scan', 'src', 'cli.ts');
  const run = (...args: string[]) => Bun.spawnSync(['bun', cli, ...args], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });

  test('--fail-on overrides blocks, and a kind that does not exist is a setup problem', () => {
    const folder = folderWith({
      'a.css': 'ir-card { gap: 0 }\n',
      'drift-scan.config.json': JSON.stringify({ overrides: { elementPrefix: 'ir-' } }),
    });
    const blocked = run(folder, '--no-report', '--fail-on', 'overrides');
    expect(blocked.exitCode).toBe(1);
    expect(blocked.stderr.toString()).toContain('Blocked. Found: 1 host overrides.');
    expect(run(folder, '--no-report').exitCode).toBe(0);
    const unknown = run(folder, '--no-report', '--fail-on', 'override');
    expect(unknown.exitCode).toBe(2);
    expect(unknown.stderr.toString()).toContain('overrides');
  });

  test('the json holds the count, a key for each finding, and the allowed list', () => {
    const folder = folderWith({
      'a.css': 'ir-card { gap: 0 }\nir-dialog { gap: 0 }\n',
      'drift-scan.config.json': JSON.stringify({ overrides: { elementPrefix: 'ir-', allow: [{ selector: 'ir-dialog', reason: 'Kept for the legal page.' }] } }),
    });
    const done = run(folder, '--format', 'json');
    expect(done.exitCode).toBe(0);
    const json = JSON.parse(done.stdout.toString()) as { formatVersion: number; counts: Record<string, number>; findings: { kind: string; key: string }[]; allowedOverrides: { reason: string }[] };
    expect(json.formatVersion).toBe(1);
    expect(json.counts['overrides']).toBe(1);
    expect(json.findings[0]?.kind).toBe('overrides');
    expect(json.findings[0]?.key).toMatch(/^[0-9a-f]{16}$/);
    expect(json.allowedOverrides.map(item => item.reason)).toEqual(['Kept for the legal page.']);
  });

  test('it counts in sarif, a baseline and the folders, like the other kinds', () => {
    const folder = folderWith({ 'a.css': 'ir-card { gap: 0 }\n', 'drift-scan.config.json': JSON.stringify({ overrides: { elementPrefix: 'ir-' } }) });
    const sarif = JSON.parse(run(folder, '--format', 'sarif').stdout.toString()) as { runs: { tool: { driver: { rules: { id: string }[] } }; results: { ruleId: string }[] }[] };
    expect(sarif.runs[0]?.tool.driver.rules.map(rule => rule.id)).toContain('overrides');
    expect(sarif.runs[0]?.results.map(result => result.ruleId)).toEqual(['overrides']);
    const baseline = join(folder, 'base.json');
    expect(run(folder, '--no-report', '--write-baseline', baseline).exitCode).toBe(0);
    writeFileSync(join(folder, 'b.css'), 'ir-card { padding: 0 }\n');
    const ratchet = run(folder, '--no-report', '--baseline', baseline, '--ratchet');
    expect(ratchet.exitCode).toBe(1);
    expect(ratchet.stdout.toString()).toContain('b.css:1');
  });

  test('the sample mistake in messy-app is found and its fix names closetap on the dialog (#163)', () => {
    const done = run('apps/messy-app', '--definition', 'definition', '--format', 'json');
    expect(done.exitCode).toBe(0);
    const json = JSON.parse(done.stdout.toString()) as { findings: { kind: string; file: string; what: string; instead: string }[] };
    const found = json.findings.filter(finding => finding.kind === 'overrides');
    expect(found).toHaveLength(1);
    expect(found[0]?.file).toBe('src/styles/globals.css');
    expect(found[0]?.what).toContain('ir-dialog ir-button sets --tap-min');
    expect(found[0]?.instead).toContain('set closetap on the dialog use, to compact or roomy');
  });
});
