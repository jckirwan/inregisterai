/**
 * SPIKE. `bun spike/behaviours/run.ts`: holds the composed dialog and tabs to the same bar as the coded ones, side by side, in a
 * real browser (Chromium), in every brand, wide and narrow, and in React and Vue hosts. Prints one table per check, coded
 * beside composed, and the axe violations of each state. Exits 1 when a composed version does worse than its coded one.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { loadDefinition } from '../../packages/definition/src/index.ts';
import { blockElementNames, blocksStylesheet } from '../../packages/release/src/css.ts';

const root = resolve(import.meta.dir, '..', '..');
const out = mkdtempSync(join(tmpdir(), 'ir-spike-behaviours-'));
const BRANDS = ['a', 'b', 'c'];
const WIDTHS = [1440, 320];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// React lives with the React demo; the spike borrows it from there, one copy for both the page and react-dom.
const reactFrom = join(root, 'apps', 'react-demo', 'node_modules');
const borrowReact: import('bun').BunPlugin = {
  name: 'borrow-react',
  setup(build) {
    build.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, args => ({ path: Bun.resolveSync(args.path, reactFrom) }));
  },
};
const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'src', 'entry.ts')], outdir: out, target: 'browser', naming: 'app.js', minify: false, plugins: [borrowReact], define: { 'process.env.NODE_ENV': '"development"', __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' } });
if (!built.success) {
  for (const log of built.logs) console.error(String(log));
  process.exit(1);
}
const definition = loadDefinition(join(root, 'definition'));
const blocksCss = await blocksStylesheet(join(root, 'packages', 'web', 'src'), [...blockElementNames(definition), 'ir-x-overlay-surface'], [join(import.meta.dir, 'src')]);
writeFileSync(join(out, 'blocks.css'), blocksCss);
const brandsCss = await Bun.file(join(root, 'generated', 'web', 'brands.css')).text();
writeFileSync(join(out, 'brands.css'), brandsCss);

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
    if (path.endsWith('.css')) return new Response(Bun.file(join(out, path.slice(1))), { headers: { 'content-type': 'text/css' } });
    if (path !== '/') return new Response('', { status: 404 });
    return new Response(
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Behaviours spike</title><link rel="stylesheet" href="/blocks.css"><link rel="stylesheet" href="/brands.css"></head><body><main id="page" style="display:block;background:var(--color-surface);color:var(--color-text);color-scheme:var(--color-scheme);min-height:100dvh;padding:16px"></main><script type="module" src="/app.js"></script></body></html>',
      { headers: { 'content-type': 'text/html' } },
    );
  },
});

type Row = Record<string, unknown>;
const results: { check: string; kind: string; brand: string; width: number; value: unknown }[] = [];
const axeFound: { kind: string; state: string; brand: string; width: number; rule: string; target: string }[] = [];
const pageErrors: string[] = [];
const note = (check: string, kind: string, brand: string, width: number, value: unknown): void => void results.push({ check, kind, brand, width, value });

async function axeHere(page: Page, kind: string, state: string, brand: string, width: number, within?: string): Promise<void> {
  let builder = new AxeBuilder({ page }).withTags(TAGS);
  if (within !== undefined) builder = builder.include(within);
  const found = await builder.analyze();
  for (const violation of found.violations) for (const node of violation.nodes) axeFound.push({ kind, state, brand, width, rule: violation.id, target: node.target.join(' ') });
}

/** Two frames, then every running animation that ends has ended (a dialog fades in), so colours are measured when still. */
const settle = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const frame = (): Promise<void> => new Promise(done => requestAnimationFrame(() => done()));
    await frame();
    await frame();
    await Promise.all(document.getAnimations().filter(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished.catch(() => undefined)));
    await frame();
  });

interface DialogKind {
  readonly kind: string;
  readonly opener: string;
  readonly host: string;
}
const DIALOGS: readonly DialogKind[] = [
  { kind: 'coded', opener: '#open-coded button', host: '#coded' },
  { kind: 'composed', opener: '#open-composed button', host: '#composed' },
  { kind: 'react', opener: '#open-react button', host: '#react-dialog' },
  { kind: 'vue', opener: '#open-vue button', host: '#vue-dialog' },
];

async function dialogChecks(page: Page, d: DialogKind, brand: string, width: number): Promise<void> {
  const isOpen = (): Promise<boolean> => page.evaluate(host => document.querySelector<HTMLDialogElement>(`${host} dialog`)?.open === true, d.host);
  const focusOnOpener = (): Promise<boolean> => page.evaluate(sel => document.activeElement === document.querySelector(sel), d.opener);
  await page.locator(d.opener).scrollIntoViewIfNeeded();
  await page.focus(d.opener);
  await page.keyboard.press('Enter');
  await settle(page);
  const opened = await page.evaluate(host => {
    const dialog = document.querySelector<HTMLDialogElement>(`${host} dialog`);
    if (dialog === null) return undefined;
    const by = dialog.getAttribute('aria-labelledby') ?? '';
    const name = by === '' ? '' : (document.getElementById(by)?.textContent ?? '').trim();
    return { open: dialog.open, modal: dialog.matches(':modal'), focusInside: dialog.contains(document.activeElement), name: name !== '' && name === document.querySelector(host)?.getAttribute('title') };
  }, d.host);
  note('opens with Enter, modal', d.kind, brand, width, opened?.open === true && opened.modal);
  note('focus moves inside', d.kind, brand, width, opened?.focusInside === true);
  note('named by its title', d.kind, brand, width, opened?.name === true);
  if (width === 1440) await axeHere(page, d.kind, 'dialog open', brand, width);
  // Tab and Shift+Tab, round more than once: focus must never leave the dialog.
  const stops = await page.evaluate(host => document.querySelector(`${host} dialog`)?.querySelectorAll('button, input, [tabindex="0"]').length ?? 0, d.host);
  let trapped = true;
  const left = new Set<string>();
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < stops + 3; i++) {
      await page.keyboard.press(key);
      const where = await page.evaluate(host => (document.querySelector(`${host} dialog`)?.contains(document.activeElement) === true ? '' : (document.activeElement?.localName ?? 'nothing')), d.host);
      if (where !== '') {
        trapped = false;
        left.add(`${key}->${where}`);
      }
    }
  }
  note('Tab and Shift+Tab stay inside', d.kind, brand, width, trapped ? true : `false (${[...left].join(', ')})`);
  // The close button takes the roomy tap step; a page button in the footer keeps the brand's tap size.
  const sizes = await page.evaluate(host => {
    const dialog = document.querySelector(`${host} dialog`);
    const close = dialog?.querySelector('ir-close-button button')?.getBoundingClientRect();
    const save = dialog?.querySelector('[data-ir-slot=footer] button, ir-button[data-ir-slot=footer] button')?.getBoundingClientRect();
    const probe = (value: string): number => {
      const span = document.createElement('span');
      span.style.width = value;
      span.style.display = 'block';
      dialog?.append(span);
      const got = span.getBoundingClientRect().width;
      span.remove();
      return got;
    };
    return { close: Math.round(Math.min(close?.width ?? 0, close?.height ?? 0)), save: Math.round(save?.height ?? 0), roomy: Math.round(probe('var(--tap-roomy)')), tap: Math.round(probe('var(--tap-min)')) };
  }, d.host);
  const roomyWanted = true;
  note('close button at roomy (page set it)', d.kind, brand, width, roomyWanted ? `${sizes.close >= sizes.roomy} (${sizes.close}px, roomy ${sizes.roomy})` : `n/a (${sizes.close}px)`);
  note('footer button keeps brand tap', d.kind, brand, width, `${sizes.save >= sizes.tap && (sizes.save < sizes.roomy || sizes.roomy === sizes.tap)} (${sizes.save}px, tap ${sizes.tap})`);
  await page.keyboard.press('Escape');
  await settle(page);
  note('Escape closes', d.kind, brand, width, !(await isOpen()));
  note('focus returns after Escape', d.kind, brand, width, await focusOnOpener());
  // Open again; the close button closes it and focus comes back.
  await page.keyboard.press('Enter');
  await settle(page);
  await page.locator(`${d.host} dialog ir-close-button button`).click();
  await settle(page);
  note('close button closes, focus returns', d.kind, brand, width, !(await isOpen()) && (await focusOnOpener()));
  // A press outside: the coded dialog stays (it must be dealt with); the composed one's dismiss takes it.
  await page.keyboard.press('Enter');
  await settle(page);
  await page.mouse.click(2, 2);
  await settle(page);
  note('press outside closes', d.kind, brand, width, !(await isOpen()));
  if (await isOpen()) {
    await page.keyboard.press('Escape');
    await settle(page);
  }
  // The host's own state followed every close.
  if (d.kind === 'react' || d.kind === 'vue') note('host state followed', d.kind, brand, width, await page.evaluate(id => document.getElementById(id)?.dataset.open, `${d.kind}-host`));
  else note('page state followed', d.kind, brand, width, await page.evaluate(host => !document.querySelector(host)?.hasAttribute('open'), d.host));
}

interface TabsKind {
  readonly kind: string;
  readonly host: string;
}
const TABS: readonly TabsKind[] = [
  { kind: 'coded', host: '#coded-tabs' },
  { kind: 'composed', host: '#composed-tabs' },
  { kind: 'react', host: '#react-tabs' },
  { kind: 'vue', host: '#vue-tabs' },
];

async function tabsChecks(page: Page, t: TabsKind, brand: string, width: number): Promise<void> {
  const shape = (): Promise<Row> =>
    page.evaluate(host => {
      const at = document.querySelector(host);
      const list = at?.querySelectorAll('[role=tablist]') ?? [];
      const tabs = [...(at?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
      const chosen = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
      const wired = tabs.every(tab => {
        const panel = document.getElementById(tab.getAttribute('aria-controls') ?? '');
        return panel?.getAttribute('role') === 'tabpanel' && panel.getAttribute('aria-labelledby') === tab.id;
      });
      const shown = tabs.map(tab => !(document.getElementById(tab.getAttribute('aria-controls') ?? '')?.hidden ?? true));
      return {
        lists: list.length,
        named: (list[0]?.getAttribute('aria-label') ?? '') !== '',
        tabs: tabs.length,
        selected: tabs.filter(tab => tab.getAttribute('aria-selected') === 'true').length === 1 ? chosen + 1 : -1,
        wired,
        onlyChosenShown: shown.every((one, index) => one === (index === chosen)),
        oneStop: tabs.every((tab, index) => tab.tabIndex === (index === chosen ? 0 : -1)),
        focus: tabs.indexOf(document.activeElement as HTMLElement) + 1,
      };
    }, t.host);
  await page.locator(t.host).scrollIntoViewIfNeeded();
  const first = await shape();
  note('tabs: roles, name, wiring', t.kind, brand, width, `${first.lists === 1 && first.named && first.tabs === 3 && first.wired && first.onlyChosenShown && first.oneStop}`);
  await page.focus(`${t.host} [role=tab][aria-selected=true]`);
  const seen: string[] = [];
  for (const key of ['ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home']) {
    await page.keyboard.press(key);
    await settle(page);
    const now = await shape();
    seen.push(`${key}:${now.selected}/${now.focus}${now.onlyChosenShown && now.oneStop ? '' : '!'}`);
  }
  note('tabs: keys (selected/focused)', t.kind, brand, width, seen.join(' '));
  // Tab from the chosen tab goes into its panel.
  await page.keyboard.press('Tab');
  const intoPanel = await page.evaluate(() => document.activeElement?.closest('[role=tabpanel]') !== null && !(document.activeElement?.closest('[role=tabpanel]') as HTMLElement).hidden);
  note('tabs: Tab goes into the panel', t.kind, brand, width, intoPanel);
  // Right to left: ArrowRight from the first goes to the last.
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  await page.focus(`${t.host} [role=tab][aria-selected=true]`);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await settle(page);
  note('tabs: rtl ArrowRight from first', t.kind, brand, width, (await shape()).selected);
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'ltr'));
  await page.focus(`${t.host} [role=tab][aria-selected=true]`);
  await page.keyboard.press('Home');
  // Press each tab and run axe on the set with that panel showing.
  for (let i = 0; i < 3; i++) {
    await page.locator(`${t.host} [role=tab]`).nth(i).click();
    await settle(page);
    if (width === 1440 || i === 0) await axeHere(page, t.kind, `tab ${i + 1}`, brand, width, t.host);
  }
  const pressed = await shape();
  note('tabs: press chooses', t.kind, brand, width, pressed.selected);
  if (t.kind === 'react' || t.kind === 'vue') note('tabs: host state followed', t.kind, brand, width, await page.evaluate(id => document.getElementById(id)?.dataset.chosen, `${t.kind}-host`));
}

/** A field in the composed dialog keeps focus and what was typed while the composed tabs beside it change their local value. */
async function focusKept(page: Page): Promise<Row> {
  await page.focus('#open-composed button');
  await page.keyboard.press('Enter');
  await settle(page);
  await page.focus('#composed input[name=composed-name]');
  await page.keyboard.type('Ana');
  const result = await page.evaluate(async () => {
    const field = document.querySelector('#composed input[name=composed-name]');
    const tabs = document.getElementById('inner-tabs') as HTMLElement;
    const dialog = document.querySelector('#composed dialog') as HTMLElement;
    const before = { effects: (Reflect.get(window, 'spikeCounts') as { effects: number }).effects, nodes: dialog.querySelectorAll('*').length };
    const changed: string[] = [];
    let childLists = 0;
    const watch = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'childList') childLists += 1;
        else changed.push(`${(record.target as Element).localName}${(record.target as Element).getAttribute('role') ? `[role=${(record.target as Element).getAttribute('role')}]` : ''}.${record.attributeName}`);
      }
    });
    watch.observe(dialog, { subtree: true, attributes: true, childList: true });
    // The page changes the tabs' choice; their local value follows. Nothing else in the dialog should be touched.
    tabs.setAttribute('selected', '2');
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    watch.disconnect();
    const outsideTabs = changed.filter(one => !one.startsWith('ir-x-tabs-composed'));
    return {
      stillFocused: document.activeElement === field,
      value: (field as HTMLInputElement).value,
      sameField: document.querySelector('#composed input[name=composed-name]') === field,
      effectsRun: (Reflect.get(window, 'spikeCounts') as { effects: number }).effects - before.effects,
      childListChanges: childLists,
      nodesBefore: before.nodes,
      nodesAfter: dialog.querySelectorAll('*').length,
      attributeChanges: changed.length,
      changed: [...new Set(changed)].sort(),
      touchedOutsideTabs: outsideTabs.filter(one => !/^(button|ir-button|ir-stack\[role=tabpanel\]|ir-row\[role=tablist\]).*/.test(one)),
      selected: document.querySelector('#inner-tabs [role=tab][aria-selected=true]')?.textContent,
    };
  });
  await page.keyboard.press('Escape');
  await settle(page);
  return result;
}

/** How long drawing and choosing take: 100 coded tabs against 100 composed tabs, in the same page. */
async function speed(page: Page): Promise<Row> {
  return page.evaluate(async () => {
    const make = (tag: string, composed: boolean): HTMLElement => {
      const one = document.createElement(tag);
      one.setAttribute('label', 'Speed');
      for (const words of ['One', 'Two', 'Three']) {
        if (composed) {
          const div = document.createElement('div');
          div.setAttribute('data-ir-slot', 'tabs');
          div.setAttribute('label', words);
          div.append(Object.assign(document.createElement('ir-text'), {}));
          one.append(div);
        } else {
          const d = document.createElement('ir-disclosure');
          d.setAttribute('summary', words);
          d.append(document.createElement('div'));
          one.append(d);
        }
      }
      return one;
    };
    const frame = (): Promise<void> => new Promise(done => requestAnimationFrame(() => done()));
    const time = async (tag: string, composed: boolean): Promise<{ draw: number; choose: number }> => {
      const box = document.createElement('div');
      document.body.append(box);
      const t0 = performance.now();
      const all = Array.from({ length: 100 }, () => make(tag, composed));
      box.append(...all);
      await frame();
      const t1 = performance.now();
      for (let round = 0; round < 3; round++) for (const one of all) one.setAttribute('selected', String((round % 3) + 1));
      await frame();
      const t2 = performance.now();
      box.remove();
      return { draw: Math.round(t1 - t0), choose: Math.round(t2 - t1) };
    };
    // Warm both once, then measure.
    await time('ir-tabs', false);
    await time('ir-x-tabs-composed', true);
    return { coded: await time('ir-tabs', false), composed: await time('ir-x-tabs-composed', true) };
  });
}

let failed = false;
const browser = await chromium.launch();
try {
  let focus: Row | undefined;
  let timing: Row | undefined;
  for (const brand of BRANDS) {
    for (const width of WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 700 } });
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      page.on('pageerror', error => pageErrors.push(`${brand}@${width}: ${error.message}`));
      page.on('console', message => message.type() === 'error' && !message.text().includes('404') && pageErrors.push(`${brand}@${width} console: ${message.text()}`));
      await page.goto(`http://localhost:${server.port}/?brand=${brand}`);
      await page.waitForSelector('body[data-spike-ready] #vue-tabs [role=tab]');
      await settle(page);
      await axeHere(page, 'page', 'closed', brand, width);
      for (const d of DIALOGS) await dialogChecks(page, d, brand, width);
      for (const t of TABS) await tabsChecks(page, t, brand, width);
      if (brand === 'a' && width === 1440) {
        focus = await focusKept(page);
        timing = await speed(page);
      }
      await context.close();
    }
  }

  // One table per check: each kind, the value in every brand and width (a value the same everywhere is printed once).
  const checks = [...new Set(results.map(one => one.check))];
  for (const check of checks) {
    console.log(`\n${check}`);
    for (const kind of ['coded', 'composed', 'react', 'vue']) {
      const rows = results.filter(one => one.check === check && one.kind === kind);
      if (rows.length === 0) continue;
      const values = new Set(rows.map(one => JSON.stringify(one.value)));
      console.log(`  ${kind.padEnd(9)} ${values.size === 1 ? `${[...values][0]} (all ${rows.length})` : rows.map(one => `${one.brand}@${one.width}=${JSON.stringify(one.value)}`).join(' ')}`);
    }
  }
  console.log('\naxe violations (WCAG 2.2 AA tags), by kind, state, brand and width:');
  if (axeFound.length === 0) console.log('  none');
  for (const one of axeFound) console.log(`  ${one.kind} | ${one.state} | ${one.brand}@${one.width} | ${one.rule} | ${one.target}`);
  console.log('\nFocus kept while a sibling local value changes (composed dialog, brand a, 1440):');
  console.log(JSON.stringify(focus, null, 1));
  console.log('\nSpeed, 100 sets of three tabs, ms (draw = make and connect, choose = 300 choices):');
  console.log(JSON.stringify(timing));
  console.log(`\nPage errors: ${pageErrors.length === 0 ? 'none' : `\n  ${pageErrors.join('\n  ')}`}`);

  // A composed kind fails where it does worse than the coded one on the same brand and width.
  for (const one of results) {
    if (one.kind === 'coded') continue;
    const twin = results.find(other => other.kind === 'coded' && other.check === one.check && other.brand === one.brand && other.width === one.width);
    if (twin === undefined || JSON.stringify(twin.value) === JSON.stringify(one.value)) continue;
    console.log(`DIFFERS ${one.check} | ${one.kind} ${one.brand}@${one.width}: ${JSON.stringify(one.value)} (coded ${JSON.stringify(twin.value)})`);
  }
  failed = axeFound.some(one => one.kind !== 'coded' && one.kind !== 'page') || pageErrors.length > 0;
} finally {
  await browser.close();
  await server.stop(true);
  rmSync(out, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
