import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { colourDistance, groupColours, looksLikeWords, parseColour, renderReport, scan, scanInDetail } from '../src/index.ts';
import type { Finding, FindingKind, ScanResult, SharedEntry } from '../src/index.ts';
import { INREGISTER_BRAND } from '../src/presets/inregister.ts';

const SHARED: readonly SharedEntry[] = [
  { name: 'button', purpose: 'Starts an action when pressed.', level: 'atom' },
  { name: 'text-field', purpose: 'One line of typed input.', level: 'atom' },
  { name: 'heading', purpose: 'A heading for a section.', level: 'atom' },
  { name: 'card', purpose: 'A framed surface that holds other blocks.', level: 'atom' },
  { name: 'plan-card', purpose: 'Shows one plan and lets the person choose it.', level: 'block' },
  { name: 'pricing-table', purpose: 'Shows the plans side by side.', level: 'block' },
  { name: 'signup-form', purpose: 'Asks for a name and starts a sign-up.', level: 'block' },
];

const made: string[] = [];

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

/** Writes the given files into a fresh folder and scans it. */
function scanFiles(files: Readonly<Record<string, string>>): ScanResult {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-scan-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return scan(folder, SHARED, {
    settings: { '--color-action': '#2447F9', '--palette-blue': '#2447F9' },
    calls: [{ name: 'plans.list', method: 'GET', path: '/v2/pricing/plans' }],
  });
}

function ofKind(result: ScanResult, kind: FindingKind): Finding[] {
  return result.findings.filter(finding => finding.kind === kind);
}

describe('hand-rolled controls', () => {
  test('finds raw buttons, inputs, clickable divs, links styled as buttons, headings and cards', () => {
    const result = scanFiles({
      'Screen.tsx': `
        export function Screen() {
          const [open, setOpen] = useState<boolean>(false);
          return (
            <div className="plan-card">
              <h2>{title}</h2>
              <button className="go" onClick={() => setOpen(true)}>{label}</button>
              <div onClick={() => setOpen(a < b)}>{label}</div>
              <span role="button">{label}</span>
              <a className="btn btn-primary" href="/next">{label}</a>
              <a href="/about">{label}</a>
              <input name="email" aria-label={emailLabel} />
              <select aria-label={pickLabel}></select>
            </div>
          );
        }`,
    });
    const controls = ofKind(result, 'hand-rolled-control');
    const whats = controls.map(finding => finding.what);
    expect(whats.filter(what => what.startsWith('A button built by hand'))).toHaveLength(4);
    expect(whats).toContain('A heading built by hand: <h2>.');
    expect(whats).toContain('A text input built by hand.');
    expect(whats).toContain('A <select> built by hand.');
    expect(controls).toHaveLength(8);
    expect(controls.find(finding => finding.what.includes('<button>'))?.instead).toBe('Use the button block.');
    expect(controls.find(finding => finding.what.startsWith('A card'))?.instead).toBe('Use the plan-card composite.');
    expect(controls.find(finding => finding.what.includes('<button>'))?.line).toBe(7);
    expect(result.fromSharedList).toBe(0);
  });

  test('counts ir- elements and the page renderer as coming from the shared list', () => {
    const result = scanFiles({
      'page.html': '<main><ir-heading></ir-heading><ir-button></ir-button><ir-page page="pricing-page"></ir-page><button>Go</button></main>',
      'start.ts': "renderPage(document.body, { page: 'home-page' });",
    });
    expect(result.counts['hand-rolled-control']).toBe(1);
    expect(result.fromSharedList).toBeCloseTo(4 / 5);
  });

  test('a folder with nothing on screen has nothing that drifted', () => {
    const result = scanFiles({ 'util.ts': 'export const double = (value: number): number => value * 2;' });
    expect(result.findings).toHaveLength(0);
    expect(result.fromSharedList).toBe(1);
    expect(result.filesRead).toBe(1);
  });
});

describe('typed-in colours', () => {
  test('finds hex, rgb, hsl, oklch and named colours, and not id selectors or page links', () => {
    const result = scanFiles({
      'a.css': `
        #add { color: #1a73e8; background: rgb(27, 116, 233); }
        .b:hover { border: 1px solid red; outline-color: hsl(217, 82%, 51%); fill: oklch(60% 0.2 260); }
        /* .old { color: #abcdef; } */`,
      'B.tsx': `export const B = () => <a href="#faq" style={{ color: 'white', background: '#1A73E8' }}>{x}</a>;`,
    });
    const colours = ofKind(result, 'typed-in-colour').map(finding => finding.what);
    expect(colours).toEqual([
      'A colour typed in: #1a73e8.',
      'A colour typed in: rgb(27, 116, 233).',
      'A colour typed in: red.',
      'A colour typed in: hsl(217, 82%, 51%).',
      'A colour typed in: oklch(60% 0.2 260).',
      'A colour typed in: white.',
      'A colour typed in: #1A73E8.',
    ]);
    // #1a73e8 and #1A73E8 are one colour. rgb(27, 116, 233) and the hsl blue sit next to it.
    expect(result.colours.distinct).toBe(6);
    expect(result.colours.nearIdenticalGroups).toBe(1);
  });

  test('names the nearest brand setting when one is close', () => {
    const result = scanFiles({ 'a.css': '.a { color: #2548f8; } .b { color: #00ff00; }' });
    const [near, far] = ofKind(result, 'typed-in-colour');
    expect(near?.instead).toBe('Use the setting --color-action. It is the closest one in the brand files.');
    expect(far?.instead).toBe('Use a colour setting from the brand files. Do not type colours in.');
  });

  test('on a tie, a setting the brand files set wins over a default, and a setting at rest over one for a state', () => {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-scan-'));
    made.push(folder);
    writeFileSync(join(folder, 'a.css'), '.a { background: #ffe082; } .b { background: #2548f8; }');
    const result = scan(folder, SHARED, {
      // Listed first, and so equally near: a default the brand did not set, and a setting under the pointer.
      settings: { '--selection-surface': '#FFE082', '--mark-surface': '#FFE082', '--button-hover-surface': '#2447F9', '--button-surface': '#2447F9' },
      defaults: ['--selection-surface'],
    });
    expect(ofKind(result, 'typed-in-colour').map(finding => finding.instead)).toEqual([
      'Use the setting --mark-surface. It is the closest one in the brand files.',
      'Use the setting --button-surface. It is the closest one in the brand files.',
    ]);
  });

  test('reads colours and measures distance', () => {
    expect(parseColour('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColour('rgba(0, 0, 0, 0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColour('hsl(0, 100%, 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColour('oklch(100% 0 0)')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColour('not-a-colour')).toBeNull();
    const blue = parseColour('#1a73e8');
    const almost = parseColour('#1b74e9');
    const red = parseColour('#e53935');
    if (blue === null || almost === null || red === null) throw new Error('colours did not parse');
    expect(colourDistance(blue, almost)).toBeLessThan(2);
    expect(colourDistance(blue, red)).toBeGreaterThan(50);
    const groups = groupColours([
      { raw: '#1a73e8', offset: 0, rgba: blue },
      { raw: '#1b74e9', offset: 1, rgba: almost },
      { raw: '#e53935', offset: 2, rgba: red },
    ]);
    expect(groups.map(group => group.members.length).sort()).toEqual([1, 2]);
  });
});

describe('typed-in words', () => {
  test('finds text between tags, words in attributes and words inside expressions', () => {
    const result = scanFiles({
      'Words.tsx': `
        export function Words({ sent }: { sent: boolean }) {
          const mode = useState<string>('idle');
          return (
            <section className="hero-banner" id="main_area">
              <p>Start your free trial today</p>
              <img src="/img/logo.png" alt="Company logo" />
              <input placeholder="Work email" aria-label="Email address" />
              <ir-button>{sent ? 'Invitation sent' : 'Send invite'}</ir-button>
              <p>{mode === 'idle' ? count : total}</p>
              <a href="https://example.com/docs">{docs}</a>
            </section>
          );
        }`,
    });
    const words = ofKind(result, 'typed-in-words').map(finding => finding.what);
    expect(words).toEqual([
      'Words typed into the screen: "Start your free trial today".',
      'Words typed into the screen: "Company logo".',
      'Words typed into the screen: "Work email".',
      'Words typed into the screen: "Email address".',
      'Words typed into the screen: "Invitation sent".',
      'Words typed into the screen: "Send invite".',
    ]);
  });

  test('tells words from class names, addresses and ids', () => {
    expect(looksLikeWords('Save changes')).toBe(true);
    expect(looksLikeWords('Cancel')).toBe(true);
    expect(looksLikeWords('btn-primary')).toBe(false);
    expect(looksLikeWords('https://example.com')).toBe(false);
    expect(looksLikeWords('/img/logo.png')).toBe(false);
    expect(looksLikeWords('user_id')).toBe(false);
    expect(looksLikeWords('signupForm')).toBe(false);
    expect(looksLikeWords('42')).toBe(false);
  });

  test('reads plain HTML', () => {
    const result = scanFiles({ 'index.html': '<html><body><!-- <p>Old words</p> --><p>Hello there</p><script>var words = "<p>Not on screen</p>";</script></body></html>' });
    expect(ofKind(result, 'typed-in-words').map(finding => finding.what)).toEqual(['Words typed into the screen: "Hello there".']);
  });
});

describe('hand-written calls', () => {
  test('finds fetch, axios and XMLHttpRequest, and names the contract call when it knows it', () => {
    const result = scanFiles({
      'api.ts': `
        // fetch('/commented/out')
        export const loadPlans = () => fetch('/api/v2/pricing/plans').then(res => res.json());
        export const savePlan = (plan: Plan) => axios.post('/api/v2/pricing/plans', plan);
        export const refetch = () => query.refetch();
        export function old() { const xhr = new XMLHttpRequest(); xhr.open('PUT', '/api/settings'); }`,
    });
    const calls = ofKind(result, 'hand-written-call');
    expect(calls.map(finding => finding.what)).toEqual([
      'A backend call written by hand with fetch: GET /api/v2/pricing/plans.',
      'A backend call written by hand with axios: POST /api/v2/pricing/plans.',
      'A backend call written by hand with XMLHttpRequest: PUT /api/settings.',
    ]);
    expect(calls[0]?.instead).toBe('Use the call plans.list from the contract layer.');
    expect(calls[1]?.instead).toContain('Go through the contract layer.');
  });

  test('leaves the written-out contract files and skipped folders alone', () => {
    const result = scanFiles({
      'contract/client.ts': "// Written out by InRegisterAi from the definition. Do not edit.\nexport const call = () => fetch('/v2/pricing/plans');",
      'node_modules/lib/index.js': "fetch('/x');",
      'dist/app.js': "fetch('/x');",
      'generated/client.ts': "fetch('/x');",
    });
    expect(result.filesRead).toBe(0);
    expect(result.counts['hand-written-call']).toBe(0);
  });
});

describe('likely copies', () => {
  const list = (name: string, css: string, extra: string): string => `
    export function ${name}({ people, onPick }: Props) {
      const [picked, setPicked] = useState<string | null>(null);
      if (people.length === 0) return null;
      return (
        <ul className="${css}">
          {people.map((person) => (
            <li key={person.id} className={picked === person.id ? '${css}-on' : '${css}-off'}>
              <strong>{person.name}</strong>
              <span>{person.role}</span>
              <span>{person.email}</span>
              <span>{person.joined.toLocaleDateString()}</span>
              <span>{person.lastSeen ? person.lastSeen.toLocaleDateString() : never}</span>
              ${extra}
              <ir-button onPress={() => { setPicked(person.id); onPick(person.id); }}></ir-button>
            </li>
          ))}
        </ul>
      );
    }`;

  test('pairs components that are near-copies and leaves different ones alone', () => {
    const result = scanFiles({
      'PeopleList.tsx': list('PeopleList', 'people', ''),
      'MemberList.tsx': list('MemberList', 'members', '<em>{person.team}</em>'),
      'Chart.tsx': `
        export function Chart({ points }: { points: number[] }) {
          const max = Math.max(...points);
          const min = Math.min(...points);
          const scale = (value: number) => ((value - min) / (max - min)) * 100;
          const path = points.map((point, index) => (index === 0 ? 'M' : 'L') + index * 10 + ' ' + scale(point)).join(' ');
          const area = path + ' L ' + points.length * 10 + ' 100 L 0 100 Z';
          return <svg viewBox="0 0 100 100"><path d={area} /><path d={path} /></svg>;
        }`,
    });
    const copies = ofKind(result, 'likely-copy');
    expect(copies).toHaveLength(1);
    expect(copies[0]?.what).toMatch(/^PeopleList in PeopleList\.tsx is \d+% the same as MemberList in MemberList\.tsx\.$/);
    expect(copies[0]?.instead).toBe('Keep one, add it to the shared list, and use it in both places.');
  });
});

describe('accessibility gaps', () => {
  test('finds inputs with no label, clicks a keyboard cannot reach and images with no description', () => {
    const result = scanFiles({
      'Form.tsx': `
        export function Form() {
          return (
            <form>
              <input placeholder={hint} />
              <label htmlFor="company">{companyLabel}</label>
              <input id="company" />
              <label>{nameLabel}<input name="name" /></label>
              <input aria-label={emailLabel} />
              <input type="hidden" name="token" />
              <textarea></textarea>
              <div onClick={save}>{saveLabel}</div>
              <div role="button" tabIndex={0} onClick={save} onKeyDown={saveOnEnter}>{saveLabel}</div>
              <a onClick={leave}>{leaveLabel}</a>
              <img src="/a.png" />
              <img src="/b.png" alt="" />
              <button onClick={save}>{saveLabel}</button>
            </form>
          );
        }`,
    });
    const gaps = ofKind(result, 'accessibility-gap');
    expect(gaps.map(finding => `${finding.line}: ${finding.what}`)).toEqual([
      '5: A <input> with no label. A screen reader cannot say what it is for.',
      '11: A <textarea> with no label. A screen reader cannot say what it is for.',
      '12: A click handler on a <div>. It cannot be reached or pressed with a keyboard.',
      '14: A link with a click handler and no address. A keyboard cannot reach it.',
      '15: An image with no description.',
    ]);
    expect(gaps[0]?.instead).toBe('Use the text-field block. Its label is read aloud.');
  });
});

describe('the messy app', () => {
  const folder = join(import.meta.dir, '..', '..', '..', 'apps', 'messy-app');
  const detail = scanInDetail(folder, SHARED);

  test('shows the drift it was written to show', () => {
    const buttons = detail.findings.filter(finding => finding.kind === 'hand-rolled-control' && finding.what.startsWith('A button built by hand'));
    expect(buttons.length).toBeGreaterThanOrEqual(12);
    expect(detail.buttons.length).toBe(buttons.length);
    expect(detail.counts['hand-written-call']).toBeGreaterThanOrEqual(5);
    expect(detail.counts['likely-copy']).toBeGreaterThanOrEqual(2);
    expect(detail.fromSharedList).toBeLessThan(0.1);
    expect(detail.colours.distinct).toBeGreaterThan(30);
    expect(detail.colours.nearIdenticalGroups).toBeGreaterThanOrEqual(3);
    expect(detail.counts['typed-in-words']).toBeGreaterThan(30);
    expect(detail.counts['accessibility-gap']).toBeGreaterThanOrEqual(8);
    expect(detail.filesRead).toBe(17);
    expect(detail.counts['overrides']).toBe(1);
  });

  test('counts add up and every finding points at a real line', () => {
    const total = Object.values(detail.counts).reduce((sum, count) => sum + count, 0);
    expect(total).toBe(detail.findings.length);
    for (const finding of detail.findings) {
      expect(finding.line).toBeGreaterThan(0);
      expect(finding.file.startsWith('src/')).toBe(true);
      expect(finding.what.endsWith('.')).toBe(true);
      expect(finding.instead.endsWith('.')).toBe(true);
    }
  });

  test('the health report is one self-contained page in plain language', () => {
    const html = renderReport(detail, {
      generatedOn: '7 December 2026',
      brand: INREGISTER_BRAND,
      check: { definition: 'definition', lines: [{ code: 'x', severity: 'error', message: 'A <made-up> problem.', where: 'blocks/button.json', fix: 'Fix it.' }] },
    });
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('InRegister<b>Ai</b>');
    expect(html).toContain('Assertive Interfaces for Agentic Frontends');
    expect(html).toContain(`${detail.buttons.length} buttons built by hand`);
    expect(html).toContain('1 error, 0 warnings');
    expect(html).toContain('A &lt;made-up&gt; problem.');
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/<script|<link|@import|url\(/);
    expect(html).not.toContain('—');
    expect(renderReport(detail, { generatedOn: 'today' })).not.toContain('own check');
  });
});

describe('native fields and delegating containers', () => {
  const FIELDS: readonly SharedEntry[] = [
    ...SHARED,
    { name: 'select', purpose: 'Picks one value from a list.', level: 'atom' },
    { name: 'text-area', purpose: 'Several lines of typed input.', level: 'atom' },
    { name: 'checkbox', purpose: 'A box that is ticked or not.', level: 'atom' },
  ];
  const run = (source: string): Finding[] => {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-scan-'));
    made.push(folder);
    writeFileSync(join(folder, 'Form.tsx'), source);
    return ofKind(scan(folder, FIELDS, {}), 'hand-rolled-control');
  };

  test('a hand-built select, textarea and checkbox are told to use the block that exists', () => {
    const found = run(`export const F = () => (<div><select aria-label="a" /><textarea aria-label="b" /><input type="checkbox" aria-label="c" /></div>);`);
    expect(found.map(finding => finding.instead)).toEqual([
      'Use the select block.',
      'Use the text-area block.',
      'Use the checkbox block.',
    ]);
  });

  test('with no block for the role, the advice still says none exists', () => {
    const found = run(`export const F = () => (<input type="week" aria-label="w" />);`);
    expect(found.map(finding => finding.instead)).toEqual([expect.stringContaining('No block')]);
  });

  test('an empty, unstyled container that only catches clicks is not a button', () => {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-scan-'));
    made.push(folder);
    writeFileSync(join(folder, 'View.tsx'), `export const V = () => <div ref={target} onClick={follow} />;\nexport const W = () => <div className="backdrop" onClick={close} />;\n`);
    const result = scan(folder, FIELDS, {});
    const lines = result.findings.filter(finding => finding.kind === 'hand-rolled-control' || finding.kind === 'accessibility-gap').map(finding => finding.line);
    expect(new Set(lines)).toEqual(new Set([2]));
  });
});

describe('words written with entities (#375)', () => {
  test('arrive as the page shows them', () => {
    const result = scanFiles({ 'a.tsx': 'export const A = () => <div title="Tom &amp; Jerry"><p>\n  Here&apos;s a list &#38; more\n</p></div>;\n' });
    expect(ofKind(result, 'typed-in-words').map(finding => finding.what).sort()).toEqual([
      'Words typed into the screen: "Here\'s a list & more".',
      'Words typed into the screen: "Tom & Jerry".',
    ]);
  });
});
