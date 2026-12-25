/** Connecting a site's own settings to the brand (record 0099): what is edited, what is left, and that the screen is the same. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { readTokenFiles } from '../src/brand.ts';
import { planConnect, withSiteSettings } from '../src/connect.ts';
import { runGuided } from '../src/guided.ts';
import { canFollow, mountFiles, registryAddress } from '../src/mount.ts';
import type { Mount } from '../src/mount.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const folder = realpathSync(mkdtempSync(join(tmpdir(), 'connect ')));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

function put(root: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
}

const plan = (css: string, readers: string[] = []) => planConnect([{ path: 'a.css', text: css }], [css, ...readers]);
const after = (css: string, readers: string[] = []): string => plan(css, readers).edits[0]?.after ?? css;
const reasons = (css: string, readers: string[] = []) => Object.fromEntries(plan(css, readers).left.map(one => [one.name, one.reason]));

describe('planning the connection', () => {
  test('a colour, a corner, a font and a shadow read the brand, with every other byte as it was', () => {
    const css = [
      '/* theme { ; --x: 1 } */',
      ':root {',
      '  --primary: #1D4ED8; /* the brand blue */',
      '  --radius:0.5rem;',
      '  --font-sans: "Inter Tight", sans-serif;',
      '  --shadow-card: 0 1px 2px rgb(0 0 0 / 0.1),',
      '    0 2px 4px rgb(0 0 0 / 0.2) !important;',
      '}',
      '@theme inline { --color-brand: oklch(0.5 0.2 250) }',
      '',
    ].join('\r\n');
    expect(after(css)).toBe(
      css
        .replace('#1D4ED8', 'var(--site-primary, #1D4ED8)')
        .replace('0.5rem', 'var(--site-radius, 0.5rem)')
        .replace('"Inter Tight", sans-serif', 'var(--site-font-sans, "Inter Tight", sans-serif)')
        .replace('0 1px 2px rgb(0 0 0 / 0.1),\r\n    0 2px 4px rgb(0 0 0 / 0.2)', 'var(--site-shadow-card, 0 1px 2px rgb(0 0 0 / 0.1),\r\n    0 2px 4px rgb(0 0 0 / 0.2))')
        .replace('oklch(0.5 0.2 250)', 'var(--site-color-brand, oklch(0.5 0.2 250))'),
    );
    expect(plan(css).added).toEqual(['--primary', '--radius', '--font-sans', '--shadow-card', '--color-brand']);
  });

  test('a second run changes nothing, and still knows what is connected', () => {
    const once = after(':root { --primary: #1d4ed8; --background: #fff }');
    expect(plan(once).edits).toEqual([]);
    expect(plan(once).connected.map(one => [one.name, one.value])).toEqual([['--primary', '#1d4ed8'], ['--background', '#fff']]);
  });

  test('what is not the ordinary look of the whole site is not touched', () => {
    for (const css of [
      '.dark { --primary: #fff }',
      ':root.dark { --primary: #fff }',
      ':root, .dark { --primary: #fff }',
      '.card { --primary: #fff }',
      'body { --primary: #fff }',
      '@media print { :root { --primary: #fff } }',
      '@media (prefers-color-scheme: dark) { :root { --primary: #fff } }',
      '@supports (color: oklch(0 0 0)) { :root { --primary: #fff } }',
      '@theme reference { --color-a: #fff }',
      ':root { .x { --primary: #fff } }',
      '/* :root { --primary: #fff } */',
      '.a::after { content: ":root { --primary: #fff }" }',
    ])
      expect(after(css)).toBe(css);
  });

  test('near misses stay, each with its reason', () => {
    const css = [
      '@property --glow { syntax: "<color>"; inherits: true; initial-value: red }',
      ':root {',
      '  --a: var(--b); --b: #111; --c: #222; --glow: #333; --gap: 12px; --font-size-lg: 1.2rem; --font-weight-bold: 700;',
      '  --breakpoint-md: 48rem; --container-lg: 60rem; --animate-spin: spin 1s linear infinite; --tw-ring-color: #000;',
      '  --site-own: #000; --empty: initial;',
      '}',
      'html { --c: #999 }',
    ].join('\n');
    expect(plan(css).added).toEqual(['--b']);
    expect(reasons(css)).toEqual({
      '--a': 'points at another setting',
      '--c': 'set twice with different values',
      '--glow': 'registered with @property',
      '--gap': 'not a colour, corner, font or shadow',
      '--font-size-lg': 'not a colour, corner, font or shadow',
      '--font-weight-bold': 'not a colour, corner, font or shadow',
      '--breakpoint-md': 'a value the build must know',
      '--container-lg': 'a value the build must know',
      '--animate-spin': 'a value the build must know',
      '--empty': 'not a colour, corner, font or shadow',
    });
    expect(plan(':root { --d: #444 }\nhtml { --d: #444 }').edits[0]!.after).toBe(':root { --d: var(--site-d, #444) }\nhtml { --d: var(--site-d, #444) }');
  });

  test('a hostile value cannot close a comment, a rule or a string', () => {
    for (const css of [
      ':root { --shadow: 0 0 1px url(https://x.test/a) }',
      ':root { --font-sans: "a; b" }',
      ':root { --shadow: 0 0 1px red\\) }',
      ':root { --shadow: 0 1px <script> }',
      ':root { --shadow: 0 1px /* } */ red }',
      ':root { --shadow: 0 0 env(x) }',
      ':root { --font-a: "x\n"; }',
      ':root { --primary: red) }',
      ':root { --primary: #fff; /* open',
      ':root { --primary: #fff; } }',
    ])
      expect(after(css)).toBe(css);
    // The product's own stylesheet is left alone whole.
    const own = ':root { --primary: #fff; }\n:where(:root) { --ir-brands: "x"; }';
    expect(after(own)).toBe(own);
  });

  test('three bare numbers are connected only when every reading of them is hsl(var())', () => {
    const css = ':root { --primary: 220 14% 96% }\n.dark { --primary: 220 14% 4% }';
    const config = "colors: { primary: 'hsl(var(--primary))', soft: 'hsl(var(--primary) / <alpha-value>)' }";
    const done = plan(css, [config, '.a { color: hsl(var(--primary)/0.5) }']);
    expect(done.edits[0]!.after).toBe(css.replace('220 14% 96%', 'var(--site-primary, 220 14% 96%)'));
    expect(done.connected).toEqual([{ name: '--primary', value: '220 14% 96%', parts: true }]);
    for (const other of ['.a { color: hsla(var(--primary), 1) }', "el.style.getPropertyValue('--primary')", '.a { color: hsl(var(--primary) 50%) }', '.a { x: var(--primary) }'])
      expect(reasons(css, [config, other])['--primary']).toContain('other than hsl');
    expect(reasons(css)['--primary']).toContain('nothing reads');
  });

  test('a name is joined to a product setting only when that changes nothing', () => {
    const done = plan(':root { --primary: #1D4ED8; --border: #eee; --foreground: #111; --muted: #f4f4f5; --ring: #abc }\n.dark { --color-accent: #000 }');
    const brand = '--color-action: #1d4ed8;\n--color-line: #dddddd;\n--color-text: #111;\n--color-accent: #abc;\n';
    const { css, joined } = withSiteSettings(brand, done);
    expect(joined).toEqual(['--primary', '--foreground']);
    expect(css).toContain('--site-primary: var(--color-action);');
    expect(css).toContain('--site-border: #eee;');
    expect(css).toContain('--site-muted: #f4f4f5;');
    // The site sets --color-accent itself in the dark, so joining --ring to it would move the dark look.
    expect(css).toContain('--site-ring: #abc;');
    expect(withSiteSettings(css, done)).toEqual({ css, joined: [] });
  });

  test("a connected line reads as the site's own value", () => {
    put(folder, { 'read/a.css': ':root { --primary: var(--site-primary, hsl(1 2% 3%)); --a: var(--site-b, #000) }' });
    const { tokens } = readTokenFiles([join(folder, 'read', 'a.css')]);
    expect(tokens.get('--primary')).toBe('hsl(1 2% 3%)');
    expect(tokens.get('--a')).toBe('var(--site-b, #000)');
  });
});

describe('the registry address', () => {
  test('a plain https origin, or http on this machine', () => {
    expect(registryAddress('https://Registry.example.com/')).toBe('https://registry.example.com');
    expect(registryAddress('http://localhost:8787')).toBe('http://localhost:8787');
    for (const bad of ['http://example.com', 'https://a.com/x', 'https://a.com/..', 'https://u:p@a.com', "https://a'b.com", 'https://a.com?x=1', 'https://a.com#x', 'file:///etc', 'javascript:alert(1)', 'https://a.com\n', ''])
      expect(() => registryAddress(bad)).toThrow('--registry');
  });

  test('the mount follows it, in the browser only', async () => {
    const mount: Mount = { folder: 'src/inregister', framework: 'vite', typescript: true, byHand: [], atoms: [], again: false, registry: 'https://registry.example.com' };
    const text = mountFiles(mount).get('mount.ts')!;
    expect(text).toContain("const REGISTRY: string = 'https://registry.example.com';");
    expect(mountFiles({ ...mount, registry: '' }).get('mount.ts')).toContain("const REGISTRY: string = '';");
    expect(mountFiles(mount, false).get('mount.ts')).not.toContain('followBrand');
    put(folder, {
      'follow/mount.ts': text,
      'follow/brands.css': '',
      'follow/core.js': 'export const followBrand = url => { (globalThis.followed ??= []).push(url); return () => {}; };\n',
    });
    const built = await Bun.build({
      entrypoints: [join(folder, 'follow', 'mount.ts')],
      plugins: [{ name: 'stand-in', setup: build => void build.onResolve({ filter: /^@inregister\/release\/core$/ }, () => ({ path: join(folder, 'follow', 'core.js') })) }],
    });
    const code = await built.outputs.find(out => out.path.endsWith('.js'))!.text();
    const run = (globals: Record<string, unknown>): unknown => new Function('globalThis', 'window', `${code.replace(/^export .*$/gm, '')}\nreturn globalThis.followed;`)(globals, globals['window']);
    expect(run({})).toBeUndefined();
    expect(run({ window: {} })).toEqual(['https://registry.example.com']);

    const next = mountFiles({ ...mount, framework: 'next' });
    expect([...next.keys()]).toEqual(['mount.tsx']);
    expect(next.get('mount.tsx')).toContain("void import('@inregister/release/core').then(({ followBrand }) => followBrand(REGISTRY));");
  });

  test('a release with no followBrand is not asked for it', () => {
    put(folder, { 'old/node_modules/@inregister/release/package.json': '{}', 'old/node_modules/@inregister/release/web/core.js': 'export {};\n' });
    expect(canFollow(join(folder, 'old'))).toBe(false);
  });
});

const SITE = {
  'package.json': '{ "name": "my-shop", "private": true, "dependencies": { "next": "16.0.0", "react": "19.0.0" } }\n',
  'tsconfig.json': '{}\n',
  '.gitignore': 'node_modules\ndrift-scan\n',
  'src/app/layout.tsx': "import './globals.css';\n\nexport default function Layout({ children }: { children: React.ReactNode }) {\n  return (\n    <html>\n      <body>{children}</body>\n    </html>\n  );\n}\n",
  'src/app/globals.css': [
    ':root {',
    '  --background: #ffffff;',
    '  --foreground: #0f172a;',
    '  --primary: #1d4ed8;',
    '  --primary-foreground: #ffffff;',
    '  --muted: #f1f5f9;',
    '  --muted-foreground: #475569;',
    '  --border: #e2e8f0;',
    '  --radius: 10px;',
    '}',
    '.dark {',
    '  --background: #020617;',
    '  --foreground: #f8fafc;',
    '  --primary: #93c5fd;',
    '  --primary-foreground: #020617;',
    '}',
    '@layer theme { :root { --color-primary: var(--primary); --color-muted: var(--muted); --color-accent: #fef3c7; } }',
    'body { margin: 0; background: var(--background); color: var(--foreground); font: 16px sans-serif; }',
    '.button { background: var(--color-primary); color: var(--primary-foreground); border: 2px solid var(--border); border-radius: var(--radius); padding: 12px; }',
    '.note { background: var(--color-muted); color: var(--muted-foreground); padding: 12px; }',
    '.tag { background: var(--color-accent); padding: 4px; }',
    '',
  ].join('\n'),
};
const BODY = '<button class="button">Save</button><p class="note">A note</p><span class="tag">new</span>';

describe('a shadcn-like site, migrated', () => {
  const site = join(folder, 'my shop');
  const out = `${site}-inregister`;
  const said: string[] = [];
  let brands = '';

  beforeAll(async () => {
    const packages = join(folder, 'packages');
    for (const name of ['scan', 'release']) execFileSync(process.execPath, [join(ROOT, 'packages', name, 'build.ts'), join(packages, name)], { stdio: 'ignore' });
    put(site, SITE);
    for (const [name, to] of [['scan', '@inregisterai/scan'], ['release', '@inregister/release']] as const) {
      mkdirSync(join(site, 'node_modules', to), { recursive: true });
      cpSync(join(packages, name, ...(name === 'scan' ? ['dist'] : [])), join(site, 'node_modules', to, ...(name === 'scan' ? ['dist'] : [])), { recursive: true });
      if (name === 'scan') cpSync(join(packages, name, 'package.json'), join(site, 'node_modules', to, 'package.json'));
    }
    const git = (...args: string[]): void => void execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: site, stdio: 'ignore' });
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'start');
    execFileSync('node', [join(site, 'node_modules', '@inregisterai', 'scan', 'dist', 'cli.js'), 'src'], { cwd: site, stdio: 'ignore' });
    expect(await runGuided({ root: site, recipes: join(ROOT, 'recipes'), yes: true, say: line => void said.push(line) })).toBe(0);
    brands = readFileSync(join(site, 'src', 'inregister', 'brands.css'), 'utf8');
  }, 300_000);

  test('the plan is short and says what is connected', () => {
    const all = said.join('\n');
    expect(all).toContain("Would connect 9 settings of your own to the brand, with today's value as the fallback.");
    expect(all).toMatch(/[1-9]\d* of them are joined/);
    expect(all).not.toContain('More than before');
    expect(said.indexOf(said.find(line => line.startsWith('Wrote '))!)).toBeLessThan(40);
    expect(readFileSync(join(site, 'drift-scan', 'plan.diff'), 'utf8')).toContain('+  --primary: var(--site-primary, #1d4ed8);');
  });

  test('the site, the mount and the draft', () => {
    const css = readFileSync(join(site, 'src', 'app', 'globals.css'), 'utf8');
    expect(css).toContain('--primary: var(--site-primary, #1d4ed8);');
    expect(css).toContain('--primary: #93c5fd;');
    expect(css).toContain('--color-primary: var(--primary);');
    expect(readFileSync(join(site, 'src', 'app', 'layout.tsx'), 'utf8')).toStartWith("import InRegisterAiMount from '../inregister/mount';\n");
    expect(existsSync(join(site, 'src', 'inregister', 'define.ts'))).toBe(false);
    expect(readFileSync(join(site, 'src', 'inregister', 'mount.tsx'), 'utf8')).toContain("import './brands.css';");
    const draft = readFileSync(join(out, 'brands', 'draft.css'), 'utf8');
    expect(draft).toContain('--site-primary: var(--color-action);');
    expect(draft).not.toMatch(/^--(primary|background|muted|radius):/m);
    expect(brands).toContain('--site-primary: var(--color-action);');
    const check = execFileSync('node', [join(site, 'node_modules', '@inregister', 'release', 'cli.mjs'), 'check', out], { encoding: 'utf8' });
    expect(check).toContain('0 errors');
  });

  test('a second run changes nothing', async () => {
    execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', 'commit', '-qam', 'connected'], { cwd: site, stdio: 'ignore' });
    execFileSync('git', ['add', '-A'], { cwd: site });
    const again: string[] = [];
    expect(await runGuided({ root: site, recipes: join(ROOT, 'recipes'), yes: true, say: line => void again.push(line) })).toBe(0);
    expect(again.join('\n')).toContain('Nothing to change.');
  });

  test('the screen is the same, the brand moves the old button, and dark stays', async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 400, height: 240 } });
      const shot = async (sheets: string[], dark = false): Promise<Buffer> => {
        await page.setContent(`<html${dark ? ' class="dark"' : ''}><head>${sheets.map(css => `<style>${css}</style>`).join('')}</head><body>${BODY}</body></html>`);
        return page.screenshot();
      };
      const was = SITE['src/app/globals.css'];
      const now = readFileSync(join(site, 'src', 'app', 'globals.css'), 'utf8');
      const light = await shot([was]);
      const dark = await shot([was], true);
      expect((await shot([brands, now])).equals(light)).toBe(true);
      expect((await shot([brands, now], true)).equals(dark)).toBe(true);
      const moved = brands.replace(/(--color-action:) [^;]+;/g, '$1 #b91c1c;');
      expect((await shot([moved, now])).equals(light)).toBe(false);
      expect(await page.locator('.button').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(185, 28, 28)');
      expect((await shot([moved, now], true)).equals(dark)).toBe(true);
    } finally {
      await browser.close();
    }
  }, 60_000);
});
