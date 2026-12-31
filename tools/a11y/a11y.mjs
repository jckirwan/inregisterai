// WCAG 2.2 AA gate for InRegisterAi. Normally started by `bun run a11y` (tools/a11y/run.mjs), which builds the site, serves it and sets BASE.
// Usage: BASE=http://localhost:4377 node a11y.mjs [axe|states|checks|controls|bands|layout|motion|panels|brand|print|part|redraw|live|dark|all][,more]
// Writes JSON into ./out (or $OUT), and reads the lists run.ts wrote from $IN (or $OUT). Exits 1 when any section finds a failure.
import { chromium, webkit } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { PNG } from 'pngjs';
import { closeOpened, panelsOpen } from './close.mjs';

const BASE = process.env.BASE;
if (BASE === undefined) throw new Error('Set BASE to the address of the built site, or run `bun run a11y`.');
const OUT = process.env.OUT ?? 'out';
const failures = [];
const fail = (section, text) => failures.push({ section, text });
const ROUTES = ['/', '/how-it-works', '/demo/signup', '/demo/pricing', '/demo/team', '/atoms', '/atoms-more', '/atoms-screen', '/starting-from-a-scan'];
// A group may audit some brands only (A11Y_BRANDS=a,b), so a long section can be shared across groups by brand.
const BRANDS = process.env.A11Y_BRANDS === undefined ? ['a', 'b', 'c'] : process.env.A11Y_BRANDS.split(',');
const LANGS = ['en', 'es', 'fr'];
const WIDTHS = [1440, 320];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// One section, several joined by commas (`axe,bands`), or all of them. `bun run a11y` runs groups of sections side by side.
const modes = new Set((process.argv[2] ?? 'all').split(','));
const runs = (section) => modes.has(section) || modes.has('all');
// The lists run.ts writes once for every group (atoms.json, live.json). Each group writes its own reports into OUT.
const IN = process.env.IN ?? OUT;
// Every wait below ends on a signal from the page, not after a set time, so a busy machine is slower but not wrong.
// The limit is there only to end a run that has stuck. It is not how long anything is expected to take.
const STUCK = 60_000;
const BEGAN = Date.now();
/** One line for every page the gate starts, with the seconds since it began, so a stall in a group shows where it stopped (#316). */
const started = what => console.log(`[a11y ${Math.round((Date.now() - BEGAN) / 1000)}s] start ${what}`);
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => void browser.close().finally(() => process.exit(130)));
try {

async function open(route, width, brand = 'a', lang = 'en', scheme = 'light', contrast = 'no-preference') {
  const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 700 }, colorScheme: scheme, contrast });
  const page = await ctx.newPage();
  page.setDefaultTimeout(STUCK);
  started(`${route} ${width}px brand ${brand} ${lang}`);
  await page.goto(BASE + route);
  await page.waitForSelector('select[name=brand]');
  if (brand !== 'a') await page.selectOption('select[name=brand]', brand);
  if (lang !== 'en') await page.selectOption('select[name=language]', lang);
  // The page has been drawn again in this brand and language: the document says the language, and the page sits in the brand.
  // The page draws before its calls answer (0046), so it is measured once none is still on its way.
  await page.waitForFunction(([brand, lang]) => { const drawn = document.querySelector(`[data-brand="${brand}"] [data-ir-page]`); return document.documentElement.lang === lang && (drawn?.childElementCount ?? 0) > 0 && !drawn.hasAttribute('data-ir-waiting') && !drawn.hasAttribute('data-ir-drawing'); }, [brand, lang]);
  await scrollAll(page);
  return { ctx, page };
}

/**
 * Waits until the page is still: its fonts have loaded, every animation and transition that ends has ended, and for
 * three frames in a row nothing has scrolled, grown, or moved along a scroll-driven animation. Colours are measured after
 * it, so a fade caught half way (a caption crossing to another) is never measured.
 */
async function settle(page) {
  await page.evaluate(async (stuck) => {
    const until = performance.now() + stuck;
    const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
    const ends = (a) => a.timeline === document.timeline && a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime);
    const picture = () => JSON.stringify([scrollX, scrollY, document.documentElement.scrollHeight, ...document.getAnimations().filter((a) => a.timeline !== document.timeline).map((a) => String(a.currentTime))]);
    await document.fonts.ready;
    let last = '';
    for (let still = 0; still < 3; ) {
      if (performance.now() > until) throw new Error('The page did not settle.');
      const running = document.getAnimations().filter(ends);
      if (running.length > 0) await Promise.all(running.map((a) => a.finished.catch(() => {})));
      await frame();
      const now = picture();
      still = running.length === 0 && now === last ? still + 1 : 0;
      last = now;
    }
  }, STUCK);
}

/** True once the tooltip with this id is shown (or hidden), false if it never is. A failing check waits until STUCK, a passing one not at all. */
const tooltipBecomes = (page, id, shown) =>
  page
    .waitForFunction(([id, shown]) => {
      const e = document.getElementById(id);
      const on = !!e && (e.matches(':popover-open') || (getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0));
      return on === shown;
    }, [id, shown])
    .then(() => true, () => false);

async function scrollAll(page) {
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    // Two frames at each stop, so whatever starts when it comes into view has seen it.
    const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
    for (let y = 0; y < h; y += 400) { window.scrollTo(0, y); await frame(); await frame(); }
    window.scrollTo(0, 0);
  });
  await settle(page);
}

const axe = (page) => new AxeBuilder({ page }).withTags(TAGS).analyze();

function collect(store, res, ctxLabel) {
  for (const kind of ['violations', 'incomplete']) {
    for (const v of res[kind]) {
      for (const n of v.nodes) {
        const key = `${kind}|${v.id}|${n.target.join(' ')}|${ctxLabel.brand}`;
        const e = (store[key] ??= { kind, rule: v.id, impact: v.impact, help: v.help, tags: v.tags.filter((t) => /^wcag\d+$/.test(t) || t.startsWith('wcag2')), target: n.target.join(' '), html: n.html.slice(0, 200), summary: (n.any[0]?.message ?? n.failureSummary ?? '').slice(0, 220), brand: ctxLabel.brand, seen: new Set() });
        e.seen.add(`${ctxLabel.route}@${ctxLabel.width}/${ctxLabel.lang}${ctxLabel.state ? '/' + ctxLabel.state : ''}`);
      }
    }
  }
}
const dump = (name, store) => fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(Object.values(store).map((e) => ({ ...e, seen: [...e.seen] })), null, 1));

// ---------- 1. axe sweep ----------
if (runs('axe')) {
  const store = {};
  for (const route of ROUTES) for (const width of WIDTHS) for (const brand of BRANDS) for (const lang of LANGS) {
    const { ctx, page } = await open(route, width, brand, lang);
    collect(store, await axe(page), { route, width, brand, lang });
    await ctx.close();
  }
  dump('axe', store);
  for (const e of Object.values(store)) if (e.kind === 'violations') fail('axe', `${e.rule} (${e.impact}) brand ${e.brand} ${e.target} [${[...e.seen].slice(0, 3).join(', ')}] ${e.summary}`);
  console.log('axe done', Object.keys(store).length);
}

// ---------- 2. interactive states under axe ----------
if (runs('states')) {
  const store = {};
  const triggers = [
    ['popover', 'button[aria-expanded=false]:not([aria-haspopup])'],
    ['menu', 'button[aria-haspopup=menu]'],
    ['dialog', 'button:has-text("Open the dialog")'],
    ['overlay', 'button:has-text("Open the overlay")'],
    ['drawer', 'button:has-text("Open the drawer")'],
    ['lightbox', 'ir-layer > ir-button[icon=zoom-in] button'],
  ];
  // The waiting state over the whole screen has a page of its own: it would cover any other.
  for (const width of WIDTHS) for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms-screen', width, brand);
    await page.locator('ir-layer button').first().click();
    await settle(page);
    collect(store, await axe(page), { route: '/atoms-screen', width, brand, lang: 'en', state: 'waiting' });
    await ctx.close();
  }
  for (const width of WIDTHS) for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', width, brand);
    const run = async (state) => {
      const seen = await axe(page);
      // The arrow back to the top floats over the page, so at some places it lies over part of a control until the page is
      // scrolled. A control that is too small only then is measured again with the arrow away. The arrow is still held to
      // every rule, here and in the sweep.
      if (seen.violations.some((v) => v.id === 'target-size')) {
        await page.evaluate(() => document.querySelectorAll('ir-button[move="up"]').forEach((arrow) => (arrow.style.visibility = 'hidden')));
        const again = await new AxeBuilder({ page }).withRules(['target-size']).analyze();
        await page.evaluate(() => document.querySelectorAll('ir-button[move="up"]').forEach((arrow) => (arrow.style.visibility = '')));
        const small = new Set(again.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' '))));
        const ofArrow = (n) => n.target.join(' ').includes('[move="up"]');
        for (const v of seen.violations) if (v.id === 'target-size') v.nodes = v.nodes.filter((n) => ofArrow(n) || small.has(n.target.join(' ')));
      }
      collect(store, seen, { route: '/atoms', width, brand, lang: 'en', state });
    };
    for (const [state, sel] of triggers) {
      const loc = page.locator(sel);
      const n = await loc.count();
      for (let i = 0; i < n; i++) {
        const t = loc.nth(i);
        if (!(await t.isVisible())) continue;
        await t.scrollIntoViewIfNeeded();
        await t.click();
        await settle(page);
        await run(`${state}${i}`);
        await page.keyboard.press('Escape');
        await settle(page);
        // some drawers/dialogs need an explicit close
        await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      }
    }
    // disclosures
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    await run('disclosures-open');
    // tabs
    const tabs = page.locator('[role=tab]');
    for (let i = 0; i < (await tabs.count()); i++) { await tabs.nth(i).click(); await settle(page); await run(`tab${i}`); }
    // combobox
    const cb = page.locator('input[role=combobox]').first();
    if ((await cb.count()) && (await cb.isVisible())) { await cb.scrollIntoViewIfNeeded(); await cb.focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.type('a'); await settle(page); await run('combobox-open'); await page.keyboard.press('Escape'); }
    // tooltip
    const tip = page.locator('[aria-describedby^=ir-tooltip]').first();
    if ((await tip.count()) && (await tip.isVisible())) { await tip.scrollIntoViewIfNeeded(); await tip.focus(); await tooltipBecomes(page, await tip.getAttribute('aria-describedby'), true); await settle(page); await run('tooltip-focus'); }
    // navbar / sidebar toggles (aria-expanded buttons)
    const ex = page.locator('button[aria-expanded]');
    for (let i = 0; i < (await ex.count()); i++) {
      const b = ex.nth(i);
      if (!(await b.isVisible())) continue;
      const before = await b.getAttribute('aria-expanded');
      if (before !== 'false') continue;
      await b.scrollIntoViewIfNeeded();
      const under = await panelsOpen(page);
      await b.click(); await settle(page); await run(`expanded-toggle${i}`);
      const stuck = await closeOpened(page, b, under, settle);
      if (stuck !== null) fail('states', `2.1.1 brand ${brand} ${width}px, button ${i} with aria-expanded: ${stuck}`);
    }
    await ctx.close();
  }
  // navbar on other routes at 320 (folded panel)
  for (const route of ROUTES) for (const brand of BRANDS) {
    const { ctx, page } = await open(route, 320, brand);
    const toggles = page.locator('header button[aria-expanded], nav button[aria-expanded]');
    for (let i = 0; i < (await toggles.count()); i++) {
      const b = toggles.nth(i);
      if ((await b.isVisible()) && (await b.getAttribute('aria-expanded')) === 'false') {
        await b.click(); await settle(page);
        collect(store, await axe(page), { route, width: 320, brand, lang: 'en', state: `navbar-fold${i}` });
        // axe does not measure reflow (1.4.10), and the reflow check below sees the page only folded, so the open menu is measured here.
        const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
        if (wide > 320) fail('states', `1.4.10 ${route} brand ${brand} 320px, menu ${i} open: the page is ${wide}px wide`);
      }
    }
    await ctx.close();
  }
  dump('states', store);
  for (const e of Object.values(store)) if (e.kind === 'violations') fail('states', `${e.rule} (${e.impact}) brand ${e.brand} ${e.target} [${[...e.seen].slice(0, 3).join(', ')}] ${e.summary}`);
  console.log('states done', Object.keys(store).length);
}

// ---------- 3. scripted checks ----------
/** Runs in the page: fields, ticks, sliders, icons and marks against the surface behind them (WCAG 1.4.11). */
const nonText = () => {
        const bad = [];
        const check = (e, what, fg, bg) => { const cr = __cr(__over(fg, bg), bg); if (cr < 3) bad.push({ sel: __sel(e), what, ratio: +cr.toFixed(2) }); };
        for (const e of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea,select')) {
          if (!__vis(e) || e.disabled) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          // A code in boxes (0117) is one field over the boxes it is written in, so each box is what a person sees.
          const code = e.closest('[data-ir-code]');
          if (code !== null) {
            const boxes = [...code.querySelectorAll(':scope > span')];
            const least = Math.min(...boxes.map((box) => __edge(box, parent)));
            if (boxes.length === 0 || least < 3) bad.push({ sel: __sel(e), what: 'box of a code (border vs surface)', ratio: boxes.length === 0 ? 0 : +least.toFixed(2) });
            continue;
          }
          // A field with no edge (0117) is known by its placeholder while it is empty, which is held as words are (4.5). With words in it, it has a line and is measured as any field.
          if (e.closest('[look=bare]') !== null && e.matches(':placeholder-shown') && e.placeholder.trim() !== '') {
            const hint = getComputedStyle(e, '::placeholder');
            const ink = __rgba(hint.color); ink[3] *= Number(hint.opacity);
            const seen = __cr(__over(ink, parent), parent);
            if (seen < 4.5) bad.push({ sel: __sel(e), what: 'placeholder of a field with no edge', ratio: +seen.toFixed(2) });
            continue;
          }
          // A field of parts (0179) holds its value in a field nobody sees, and the box round its parts has the edge a person sees.
          const whole = __srOnly(e) ? e.closest('ir-segment-field')?.firstElementChild ?? null : null;
          const under = whole === null ? parent : __bg(whole.parentElement);
          const border = __edge(whole ?? e, under);
          const fill = __cr(__over(__rgba((whole === null ? s : getComputedStyle(whole)).backgroundColor), under), under);
          if (Math.max(border, fill) < 3) bad.push({ sel: __sel(e), what: 'field boundary (border/fill vs surface)', ratio: +Math.max(border, fill).toFixed(2), border: +border.toFixed(2), fill: +fill.toFixed(2) });
        }
        for (const e of document.querySelectorAll('input[type=checkbox],input[type=radio]')) {
          if (!__vis(e) || e.disabled) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          if (s.appearance === 'auto' || s.webkitAppearance === 'auto') { continue; }
          // A switch draws its track on ::before, so the track is what is measured; the knob and the input itself carry no edge.
          const track = e.getAttribute('role') === 'switch' ? getComputedStyle(e, '::before') : s;
          const border = __edge(e, parent, e.getAttribute('role') === 'switch' ? '::before' : undefined);
          const fill = __cr(__over(__rgba(track.backgroundColor), parent), parent);
          if (Math.max(border, fill) < 3) bad.push({ sel: __sel(e), what: e.getAttribute('role') === 'switch' ? 'switch boundary' : e.type + ' boundary (unchecked)', ratio: +Math.max(border, fill).toFixed(2), border: +border.toFixed(2), fill: +fill.toFixed(2) });
        }
        for (const e of document.querySelectorAll('input[type=range]')) {
          if (!__vis(e)) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          const ac = __cr(__over(__rgba(s.accentColor === 'auto' ? '#0075ff' : s.accentColor), parent), parent);
          if (ac < 3) bad.push({ sel: __sel(e), what: 'slider accent', ratio: +ac.toFixed(2) });
        }
        // icons and marks
        for (const e of document.querySelectorAll('svg')) {
          if (!__vis(e) || e.getAttribute('aria-hidden') === 'true' && !e.closest('button,a')) { if (!__vis(e)) continue; }
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          const paints = [];
          if (s.stroke && s.stroke !== 'none') paints.push(['stroke', s.stroke]);
          if (s.fill && s.fill !== 'none') paints.push(['fill', s.fill]);
          if (!paints.length) paints.push(['color', s.color]);
          for (const [k, c] of paints) { const f = __rgba(c); if (f[3] === 0) continue; const cr = __cr(__over(f, parent), parent); if (cr < 3) bad.push({ sel: __sel(e), what: 'icon ' + k, ratio: +cr.toFixed(2) }); }
        }
        for (const e of document.querySelectorAll('[role=img]')) {
          // A picture whose meaning is its own words or symbol (an avatar's initials or person icon) needs no visible edge; the words and symbol are held by the brand floors.
          if (!__vis(e) || e.tagName === 'svg' || e.closest('svg') || e.querySelector('svg')) continue;
          const s = getComputedStyle(e); const parent = __bg(e.parentElement);
          const f = __rgba(s.backgroundColor); if (f[3] === 0) continue;
          const cr = __cr(__over(f, parent), parent);
          if (cr < 3 && !e.textContent.trim()) bad.push({ sel: __sel(e), what: 'mark/dot/avatar fill vs surface', ratio: +cr.toFixed(2) });
        }
        // dividers/hr are decorative; card/tier borders are not required
        return bad;
};

const inPage = {
  helpers: `
    window.__rgba = (c) => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d', { willReadFrequently: true }); x.clearRect(0,0,1,1); x.fillStyle = '#000'; x.fillStyle = c; x.fillRect(0,0,1,1); const d = x.getImageData(0,0,1,1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    window.__over = (top, bot) => { const a = top[3]; return [0,1,2].map(i => top[i]*a + bot[i]*(1-a)).concat([1]); };
    window.__lum = (c) => { const f = v => { v/=255; return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }; return .2126*f(c[0]) + .7152*f(c[1]) + .0722*f(c[2]); };
    window.__cr = (a, b) => { const l1 = __lum(a), l2 = __lum(b); return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05); };
    window.__bg = (el) => { const chain = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); const c = __rgba(s.backgroundColor); if (c[3] > 0) chain.push(c); if (c[3] >= 1) break; } let r = [255,255,255,1]; for (const c of chain.reverse()) r = __over(c, r); return r; };
    window.__sel = (e) => { const p = []; for (; e && e.nodeType === 1 && p.length < 4; e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; else if (e.getAttribute('name')) s += '[name=' + e.getAttribute('name') + ']'; else if (e.getAttribute('role')) s += '[role=' + e.getAttribute('role') + ']'; p.unshift(s); } return p.join(' > '); };
    // The best contrast of any drawn side of a box's border against what is behind it. A brand may draw only one side (Brand C's fields have a bottom line only).
    window.__edge = (e, parent, pseudo) => { const s = getComputedStyle(e, pseudo); let best = 0; for (const side of ['Top', 'Right', 'Bottom', 'Left']) { if (parseFloat(s['border' + side + 'Width']) > 0 && s['border' + side + 'Style'] !== 'none') best = Math.max(best, __cr(__over(__rgba(s['border' + side + 'Color']), parent), parent)); } return best; };
    // Text kept for a screen reader only (1px box): it has no visual layout to break.
    window.__srOnly = (e) => e.clientWidth <= 1 || e.clientHeight <= 1;
    window.__vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  `,
};

// The least tap size a brand may set (WCAG 2.2 AA 2.5.8, record 0029). The check holds every brand at or above it.
const TAP_FLOOR = 24;

/**
 * Target size 2.5.8, run in the page. A target passes at 24 by 24 CSS px or more (with its labels), as an inline link in a
 * sentence, or by the spacing exception: a 24px circle centred on it does not touch another target.
 */
function targetSize() {
  const sel = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=tab],[role=menuitem],[role=option],[tabindex]:not([tabindex="-1"])';
  const els = [...document.querySelectorAll(sel)].filter(__vis);
  const box = (e) => { let r = e.getBoundingClientRect(); const labs = e.labels ? [...e.labels] : []; for (const l of labs) { const lr = l.getBoundingClientRect(); r = { left: Math.min(r.left, lr.left), top: Math.min(r.top, lr.top), right: Math.max(r.right, lr.right), bottom: Math.max(r.bottom, lr.bottom) }; r.width = r.right - r.left; r.height = r.bottom - r.top; } return r; };
  const boxes = els.map((e) => ({ e, r: box(e) }));
  const bad = [];
  for (const { e, r } of boxes) {
    if (r.width >= 23.99 && r.height >= 23.99) continue;
    const st = getComputedStyle(e);
    // inline exception: link inside a running sentence
    if (e.tagName === 'A' && st.display === 'inline') continue;
    // spacing exception: the 24px circle centred on the target (measured by the square around it) must not touch another target
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const c = { l: cx - 12, r: cx + 12, t: cy - 12, b: cy + 12 };
    const clash = boxes.some((o) => o.e !== e && !(o.e.contains(e) || e.contains(o.e)) && !(o.r.right < c.l || o.r.left > c.r || o.r.bottom < c.t || o.r.top > c.b));
    if (!clash) continue;
    bad.push({ sel: __sel(e), size: `${r.width.toFixed(1)}x${r.height.toFixed(1)}`, clash });
  }
  return bad;
}

/**
 * Every link that opens a new window (target=_blank), run in the page: its name must carry the words that say so, read by a
 * screen reader (not hidden, no aria-label over them), and its rel must keep the new page from reaching back.
 */
function newWindowLinks() {
  const bad = [];
  for (const link of document.querySelectorAll('a[target=_blank]')) {
    const words = [...link.querySelectorAll('[data-ir-newwindow]')].filter((one) => one.closest('[aria-hidden=true]') === null && one.textContent.trim() !== '');
    const rel = (link.getAttribute('rel') ?? '').split(/\s+/);
    if (words.length === 0 || link.hasAttribute('aria-label') || link.hasAttribute('aria-labelledby')) bad.push({ sel: __sel(link), what: 'opens a new window, and its name does not say so' });
    if (!rel.includes('noopener')) bad.push({ sel: __sel(link), what: 'opens a new window without rel noopener' });
  }
  return bad;
}

if (runs('checks')) {
  const out = [];
  const add = (r) => out.push(r);
  for (const route of ROUTES) for (const brand of BRANDS) {
    // ---- desktop: focus indicator, target size, non-text contrast, text spacing
    {
      const { ctx, page } = await open(route, 1440, brand);
      await page.evaluate(inPage.helpers);
      const where = { route, brand, width: 1440 };

      // Target size 2.5.8, at the brand's own tap size.
      for (const r of await page.evaluate(targetSize)) add({ sc: '2.5.8', ...where, ...r });
      // And again with the tap size at the product floor (0029), so a brand that picks 24px is proved too. A target under
      // 24px passes only by the spacing exception.
      const floor = await page.addStyleTag({ content: `* { --tap-min: ${TAP_FLOOR}px !important; }` });
      // The new size may move things (a transition, a wrap): measure once the page is still again.
      await settle(page);
      for (const r of await page.evaluate(targetSize)) add({ sc: '2.5.8', ...where, what: `with the tap size at ${TAP_FLOOR}px: ${r.size}`, ...r });
      await floor.evaluate((tag) => tag.remove());
      await settle(page);

      // Non-text contrast 1.4.11
      for (const r of await page.evaluate(nonText)) add({ sc: '1.4.11', ...where, ...r });

      // A link that opens a new window says so in its name, and keeps the new page from reaching back (0048, G201).
      for (const r of await page.evaluate(newWindowLinks)) add({ sc: '3.2.5', ...where, ...r });

      // custom checkbox/radio/switch: pixel-sample the unchecked outline (covers appearance:auto too)
      for (const r of await page.evaluate(() => [...document.querySelectorAll('input[type=checkbox],input[type=radio]')].filter(__vis).map((e) => { const s = getComputedStyle(e); return { sel: __sel(e), appearance: s.appearance, border: s.borderTopWidth + ' ' + s.borderTopStyle + ' ' + s.borderTopColor, bg: s.backgroundColor, parentBg: __bg(e.parentElement).join(','), outline: s.outlineStyle }; }))) {
        if (r.appearance === 'auto') add({ sc: '1.4.11', ...where, sel: r.sel, what: 'native-appearance checkbox/radio (browser default border; review)', info: true });
      }

      // text spacing 1.4.12
      const before = await page.evaluate(() => { const r = new Set(); for (const e of document.querySelectorAll('*')) { const s = getComputedStyle(e); if (s.overflow !== 'visible' && e.childNodes.length && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) r.add(__sel(e)); } return [...r]; });
      await page.addStyleTag({ content: '*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important} p{margin-bottom:2em !important}' });
      await settle(page);
      // A progress bar and a meter hold no words, and a waiting bar's moving segment is out past its track for part of each sweep:
      // whether it was out before the spacing and after it is chance, so neither is read here.
      const after = await page.evaluate(() => { const r = []; for (const e of document.querySelectorAll('*')) { if (!__vis(e) || __srOnly(e) || e.localName === 'progress' || e.localName === 'meter') continue; const s = getComputedStyle(e); const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if ((s.overflow !== 'visible' || s.overflowY !== 'visible' || s.overflowX !== 'visible') && !['auto', 'scroll'].includes(s.overflowY) && !['auto','scroll'].includes(s.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) r.push({ sel: __sel(e), what: `${s.overflow} clip: scroll ${e.scrollWidth}x${e.scrollHeight} > client ${e.clientWidth}x${e.clientHeight}` }); else if (hasText && s.height && s.maxHeight !== 'none' && e.scrollHeight > e.clientHeight + 1 && s.overflow === 'visible') r.push({ sel: __sel(e), what: 'max-height with overflowing text' }); } return r; });
      for (const r of after) if (!before.includes(r.sel)) add({ sc: '1.4.12', ...where, ...r });
      // also: fixed-height text containers - text escaping its own box (visible overflow overlapping next sibling)
      await ctx.close();
    }

    // ---- focus indicator + obscured, via real Tab presses
    {
      const { ctx, page } = await open(route, 1440, brand);
      await page.evaluate(inPage.helpers);
      const where = { route, brand, width: 1440 };
      const seen = new Set();
      for (let i = 0; i < 160; i++) {
        await page.keyboard.press('Tab');
        // Focus may scroll the page smoothly. Measure once the page has stopped moving, or a covered-up test hits whatever is passing.
        await page.evaluate(() => new Promise((done) => { let last = -1, still = 0; const tick = () => { if (scrollY === last) still += 1; else still = 0; last = scrollY; if (still > 4) done(); else requestAnimationFrame(tick); }; tick(); }));
        const r = await page.evaluate(() => {
          const e = document.activeElement; if (!e || e === document.body) return null;
          const s = getComputedStyle(e);
          const rect = e.getBoundingClientRect();
          const outlineOn = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
          const shadow = s.boxShadow !== 'none' ? s.boxShadow : '';
          const parent = __bg(e.parentElement);
          let ring = null, how = 'none';
          if (outlineOn) { ring = __rgba(s.outlineColor); how = `outline ${s.outlineWidth} ${s.outlineStyle} offset ${s.outlineOffset}`; }
          else if (shadow) { const m = shadow.match(/(rgba?\([^)]*\)|oklab\([^)]*\)|color\([^)]*\)|oklch\([^)]*\)|#[0-9a-f]+)/i); if (m) { ring = __rgba(m[1]); how = 'box-shadow ' + shadow.slice(0, 60); } }
          // Obscured: element centre hit-test
          const cx = Math.min(Math.max(rect.left + rect.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max(rect.top + rect.height / 2, 0), innerHeight - 1);
          const hit = document.elementFromPoint(cx, cy);
          const obscured = rect.width > 0 && !(hit === e || e.contains(hit) || (hit && hit.contains(e) === false && e.contains(hit)));
          const tl = document.elementFromPoint(Math.min(Math.max(rect.left + 1, 0), innerWidth - 1), Math.min(Math.max(rect.top + 1, 0), innerHeight - 1));
          return { sel: __sel(e), how, ratio: ring ? +__cr(__over(ring, parent), parent).toFixed(2) : 0, hasIndicator: !!ring, obscured: obscured && !(hit && (hit.contains(e))), hitSel: hit ? __sel(hit) : '', key: __sel(e) + rect.top.toFixed(0) };
        });
        if (!r) continue;
        if (seen.has(r.key)) break; seen.add(r.key);
        if (!r.hasIndicator) add({ sc: '2.4.7/2.4.11', ...where, sel: r.sel, what: 'no outline or box-shadow on focus (check for other cues such as border/bg change)' });
        else if (r.ratio < 3) add({ sc: '1.4.11 (focus indicator)', ...where, sel: r.sel, what: `focus indicator ${r.how}`, ratio: r.ratio });
        if (r.obscured) add({ sc: '2.4.11', ...where, sel: r.sel, what: `focused element covered by ${r.hitSel}` });
      }
      await ctx.close();
    }

    // ---- reflow at 320
    {
      const { ctx, page } = await open(route, 320, brand);
      await page.evaluate(inPage.helpers);
      const r = await page.evaluate(() => {
        const root = document.scrollingElement; const bad = [];
        const scrollers = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (['auto', 'scroll'].includes(s.overflowX)) return true; } return false; };
        for (const e of document.querySelectorAll('body *')) {
          if (!__vis(e)) continue; const r = e.getBoundingClientRect();
          if (r.right > 321 && !scrollers(e) && getComputedStyle(e).position !== 'fixed') bad.push({ sel: __sel(e), right: Math.round(r.right) });
        }
        return { doc: root.scrollWidth, bad: bad.slice(0, 8) };
      });
      if (r.doc > 320) add({ sc: '1.4.10', route, brand, width: 320, what: `document scrollWidth ${r.doc} > 320`, offenders: r.bad });
      // text spacing at 320 as well
      await page.addStyleTag({ content: '*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important} p{margin-bottom:2em !important}' });
      const clip = await page.evaluate(() => { const r = []; /* An event is as tall as its time (0182) and grows to show all its words with the focus, so it is measured with it. */ const cut = (e) => { if (e.scrollHeight <= e.clientHeight + 1) return false; if (e.matches('[data-ir-event]')) e.focus({ preventScroll: true }); return e.scrollHeight > e.clientHeight + 1; }; for (const e of document.querySelectorAll('*')) { if (!__vis(e) || __srOnly(e)) continue; const s = getComputedStyle(e); if (!['auto','scroll','visible'].includes(s.overflowY) && cut(e)) r.push({ sel: __sel(e), what: `clip y ${e.scrollHeight}>${e.clientHeight}` }); } return r; });
      for (const c of clip) add({ sc: '1.4.12', route, brand, width: 320, ...c });
      // target size at 320 (stacked layouts can change spacing)
      await ctx.close();
    }
  }

  // ---- 1.4.13 tooltip on /atoms
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    const trig = page.locator('[aria-describedby^=ir-tooltip]').first();
    const where = { route: '/atoms', brand, width: 1440 };
    if (await trig.count()) {
      const id = await trig.getAttribute('aria-describedby');
      const tip = page.locator('#' + id);
      const vis = () => tip.evaluate((e) => e.matches(':popover-open') || (getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0));
      const becomes = (shown) => tooltipBecomes(page, id, shown);
      await trig.scrollIntoViewIfNeeded();
      await trig.hover();
      if (!(await becomes(true))) add({ sc: '1.4.13', ...where, what: 'tooltip not shown on hover' });
      else {
        await settle(page);
        const tb = await tip.boundingBox();
        await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 8 }); await settle(page);
        if (!(await vis())) add({ sc: '1.4.13', ...where, what: 'tooltip not hoverable (disappears when pointer moves onto it)' });
        // Here the time is the thing tested: a tooltip stays while it is hovered, however long that is.
        await page.waitForTimeout(4000);
        if (!(await vis())) add({ sc: '1.4.13', ...where, what: 'tooltip not persistent (hides on its own while hovered)' });
        await trig.hover(); await page.keyboard.press('Escape');
        if (!(await becomes(false))) add({ sc: '1.4.13', ...where, what: 'tooltip not dismissible with Escape while hovered' });
      }
      await page.mouse.move(5, 5); await becomes(false);
      await trig.focus();
      if (!(await becomes(true))) add({ sc: '1.4.13', ...where, what: 'tooltip not shown on keyboard focus' });
      else {
        await page.keyboard.press('Escape');
        if (!(await becomes(false))) add({ sc: '1.4.13', ...where, what: 'tooltip not dismissible with Escape while focused' });
      }
    } else add({ sc: '1.4.13', ...where, what: 'no tooltip trigger found', info: true });
    await ctx.close();
  }

  // de-dup
  const seenK = new Set(); const uniq = [];
  for (const o of out) { const k = [o.sc, o.sel, o.what, o.brand, o.route].join('|'); if (seenK.has(k)) continue; seenK.add(k); uniq.push(o); }
  fs.writeFileSync(`${OUT}/checks.json`, JSON.stringify(uniq, null, 1));
  for (const o of uniq) if (!o.info) fail('checks', `${o.sc} brand ${o.brand} ${o.route}@${o.width} ${o.sel ?? ''} ${o.what ?? ''} ${o.ratio ?? ''}`);
  console.log('checks done', uniq.length);
}

// ---------- 4. controls: pixel samples of ticks, switches, sliders and field edges ----------
if (runs('controls')) {
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const sample = async (page, loc) => {
    const box = await loc.boundingBox();
    const pad = 2;
    const png = PNG.sync.read(await page.screenshot({ clip: { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + pad * 2, height: box.height + pad * 2 } }));
    const px = (x, y) => { const i = (png.width * y + x) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]]; };
    const bg = px(0, 0);
    let best = 0;
    for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) best = Math.max(best, cr(px(x, y), bg));
    return { edge: best, centre: cr(px(Math.floor(png.width / 2), Math.floor(png.height / 2)), bg) };
  };
  const kinds = [
    ['checkbox', 'input[type=checkbox]:not([role=switch])', true],
    ['radio', 'input[type=radio]', true],
    ['switch', 'input[role=switch]', true],
    ['slider', 'input[type=range]', false],
    ['text-field', 'input[type=text], input[type=email]', false],
    ['select', 'select[name]:not([name=brand]):not([name=language])', false],
    ['textarea', 'textarea', false],
  ];
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    for (const [label, selector, toggles] of kinds) {
      const loc = page.locator(selector).first();
      if (!(await loc.count()) || !(await loc.isVisible())) { console.log(`controls: no ${label} on /atoms (skipped)`); continue; }
      await loc.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      if (toggles) await loc.evaluate((e) => { e.checked = false; });
      await settle(page);
      const off = await sample(page, loc);
      // A box, an edge or a fill must stand out from what is behind it by 3:1.
      if (Math.max(off.edge, off.centre) < 3) fail('controls', `${label} in brand ${brand}: unchecked/edge ${off.edge.toFixed(2)}`);
      if (toggles) {
        await loc.evaluate((e) => { e.checked = true; });
        await settle(page);
        const on = await sample(page, loc);
        if (Math.max(on.edge, on.centre) < 3) fail('controls', `${label} in brand ${brand}: checked ${on.edge.toFixed(2)}`);
      }
    }
    await ctx.close();
  }
  console.log('controls done');
}

// ---------- 1b. each brand's dark side (0130) ----------
// The reader prefers dark, and every route is drawn in each brand that has a dark side: axe, the non-text contrast of
// controls, and the open navigation. A brand whose dark side does not take over fails too, so a pass means it was drawn.
if (runs('dark')) {
  const store = {};
  const sides = BRANDS.filter((brand) => fs.existsSync(new URL(`../../definition/brands/${brand}.dark.css`, import.meta.url)));
  for (const route of ROUTES) for (const width of WIDTHS) for (const brand of sides) {
    const { ctx, page } = await open(route, width, brand, 'en', 'dark');
    const scheme = await page.evaluate(() => getComputedStyle(document.querySelector('[data-ir-page]')).getPropertyValue('--color-scheme').trim());
    if (scheme !== 'dark') fail('dark', `${route} ${width}px brand ${brand}: the reader prefers dark and the page is drawn in "${scheme}"`);
    await page.evaluate(inPage.helpers);
    collect(store, await axe(page), { route, width, brand, lang: 'en', state: 'dark' });
    for (const r of await page.evaluate(nonText)) fail('dark', `1.4.11 brand ${brand} dark, ${route} ${width}px: ${r.sel} ${r.what} ${r.ratio}`);
    // Kept for a person to look at: the floors do not say whether a page looks right.
    if (width === 1440) await page.screenshot({ path: `${OUT}/dark-${brand}${route.replaceAll('/', '-')}.png` });
    await ctx.close();
  }
  // The site's own theme picker: it wins over the device both ways, `auto` gives the device back, and a brand with one side only
  // says so and has nothing to pick.
  const drawn = (page) => page.evaluate(() => getComputedStyle(document.querySelector('[data-ir-page]')).getPropertyValue('--color-scheme').trim());
  for (const device of ['light', 'dark']) {
    const { ctx, page } = await open('/', 320, 'a', 'en', device);
    for (const [pick, want] of [['light', 'light'], ['dark', 'dark'], ['auto', device]]) {
      await page.selectOption('select[name=scheme]', pick);
      await page.waitForTimeout(100);
      const got = await drawn(page);
      if (got !== want) fail('dark', `the theme picker on "${pick}", on a device that is ${device}: drawn in "${got}"`);
    }
    for (const brand of BRANDS.filter((one) => !sides.includes(one))) {
      await page.selectOption('select[name=brand]', brand);
      await page.waitForTimeout(100);
      const [off, says] = await page.evaluate(() => { const one = document.querySelector('select[name=scheme]'); return [one.disabled, one.selectedOptions[0].textContent]; });
      const want = `Always ${await drawn(page)}`;
      if (!off || says !== want) fail('dark', `brand ${brand} has one side, and the theme picker says "${says}" and not "${want}", ${off ? 'off' : 'on'}`);
    }
    await ctx.close();
  }
  dump('dark', store);
  for (const e of Object.values(store)) if (e.kind === 'violations') fail('dark', `${e.rule} (${e.impact}) brand ${e.brand} dark ${e.target} [${[...e.seen].slice(0, 3).join(', ')}] ${e.summary}`);
  console.log('dark done', sides.join(','), Object.keys(store).length);
}

// ---------- 1c. each brand's more contrast sides (0130) ----------
// The reader asks for more contrast, and every route is drawn in each brand that has a side for it: axe, with its rule for
// 7 to 1 text as well, and the non-text contrast of controls. A brand with a dark side is drawn for a reader of the dark
// too. A side that does not take over fails, so a pass means it was drawn.
if (runs('contrast')) {
  const store = {};
  const has = (brand, side) => fs.existsSync(new URL(`../../definition/brands/${brand}.${side}.css`, import.meta.url));
  const drawn = BRANDS.flatMap((brand) => [
    ...(has(brand, 'more-contrast') ? [{ brand, scheme: 'light', side: 'more-contrast' }] : []),
    ...(has(brand, 'dark.more-contrast') ? [{ brand, scheme: 'dark', side: 'dark.more-contrast' }] : []),
  ]);
  // What the side writes for itself, so the page can be asked whether it says it.
  const written = (brand, side) => [...fs.readFileSync(new URL(`../../definition/brands/${brand}.${side}.css`, import.meta.url), 'utf8').matchAll(/^(--palette-[a-z0-9-]+|--[a-z0-9-]+-width):\s*([^;]+);/gm)][0];
  for (const route of ROUTES) for (const width of WIDTHS) for (const { brand, scheme, side } of drawn) {
    const { ctx, page } = await open(route, width, brand, 'en', scheme, 'more');
    const one = written(brand, side);
    if (one !== undefined) {
      const got = await page.evaluate((name) => getComputedStyle(document.querySelector('[data-ir-page]')).getPropertyValue(name).trim(), one[1]);
      if (got.toLowerCase() !== one[2].trim().toLowerCase()) fail('contrast', `${route} ${width}px brand ${brand} ${side}: ${one[1]} is "${got}" and the side says "${one[2]}"`);
    }
    await page.evaluate(inPage.helpers);
    collect(store, await axe(page), { route, width, brand, lang: 'en', state: side });
    // A part drawn in another brand is that brand's, which promises 7 to 1 only on a side of its own. The run above still holds
    // it to 4.5.
    const others = BRANDS.filter((one) => one !== brand && !has(one, side)).map((one) => `[data-brand="${one}"]`);
    collect(store, await others.reduce((axeOf, part) => axeOf.exclude(part), new AxeBuilder({ page }).withRules(['color-contrast-enhanced'])).analyze(), { route, width, brand, lang: 'en', state: side });
    for (const r of await page.evaluate(nonText)) fail('contrast', `1.4.11 brand ${brand} ${side}, ${route} ${width}px: ${r.sel} ${r.what} ${r.ratio}`);
    if (width === 1440) await page.screenshot({ path: `${OUT}/${side}-${brand}${route.replaceAll('/', '-')}.png` });
    await ctx.close();
  }
  dump('contrast', store);
  for (const e of Object.values(store)) if (e.kind === 'violations') fail('contrast', `${e.rule} (${e.impact}) brand ${e.brand} more contrast ${e.target} [${[...e.seen].slice(0, 3).join(', ')}] ${e.summary}`);
  console.log('contrast done', drawn.map((one) => `${one.brand}.${one.side}`).join(','), Object.keys(store).length);
}

// ---------- 5. every block inside the strong and inverse tones of a band ----------
if (runs('bands')) {
  const store = {};
  for (const tone of ['strong', 'inverse']) for (const brand of BRANDS) for (const route of ['/atoms', '/demo/signup']) {
    const { ctx, page } = await open(route, 1440, brand);
    const moved = await page.evaluate((tone) => {
      const root = document.querySelector('[data-ir-page]');
      if (!root) return false;
      const band = document.createElement('ir-band');
      band.setAttribute('tone', tone);
      band.append(...root.childNodes);
      root.append(band);
      return true;
    }, tone);
    if (!moved) { fail('bands', `no page root found on ${route}`); await ctx.close(); continue; }
    await scrollAll(page);
    await page.evaluate(inPage.helpers);
    collect(store, await axe(page), { route, width: 1440, brand, lang: 'en', state: `band-${tone}` });
    for (const r of await page.evaluate(nonText)) fail('bands', `1.4.11 ${tone} band, brand ${brand}, ${route}: ${r.sel} ${r.what} ${r.ratio}`);
    await ctx.close();
  }
  dump('bands', store);
  for (const e of Object.values(store)) if (e.kind === 'violations') fail('bands', `${e.rule} brand ${e.brand} ${e.target} [${[...e.seen].join(', ')}] ${e.summary}`);
  console.log('bands done', Object.keys(store).length);
}

// ---------- 6. layout: what jsdom and happy-dom cannot see ----------
// A row inside a row or a centred stack must not collapse, small items must share lines on a phone, and a centred stack must not shrink its rows.
if (runs('layout')) {
  for (const width of WIDTHS) {
    const { ctx, page } = await open('/atoms', width);
    const seen = await page.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'layout-fixture';
      const button = (label) => `<ir-button label="${label}"></ir-button>`;
      const link = (label) => `<ir-link label="${label}" to="/${label}"></ir-link>`;
      host.innerHTML = `
        <ir-row id="lf-outer"><ir-row id="lf-inner">${button('One')}${button('Two')}</ir-row>${button('Three')}</ir-row>
        <ir-stack id="lf-centre" align="center"><ir-row id="lf-centred-row">${button('Four')}${button('Five')}</ir-row></ir-stack>
        <ir-row id="lf-links">${link('Home')}${link('About')}${link('Help')}</ir-row>`;
      document.body.prepend(host);
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      const tops = [...document.querySelectorAll('#lf-links ir-link')].map((e) => Math.round(e.getBoundingClientRect().top));
      const out = {
        inner: box('lf-inner').width,
        innerButtons: [...document.querySelectorAll('#lf-inner ir-button')].map((e) => e.getBoundingClientRect().width),
        centredRow: box('lf-centred-row').width,
        centre: box('lf-centre').width,
        centredButtons: [...document.querySelectorAll('#lf-centred-row ir-button')].map((e) => e.getBoundingClientRect().width),
        linkTops: tops,
      };
      host.remove();
      return out;
    });
    const where = `layout at ${width}px`;
    if (!(seen.inner > 0)) fail('layout', `${where}: a row inside a row is ${seen.inner}px wide`);
    if (seen.innerButtons.some((w) => !(w > 0))) fail('layout', `${where}: a button in a nested row has no width (${seen.innerButtons})`);
    if (!(seen.centredRow > 0) || Math.abs(seen.centredRow - seen.centre) > 1) fail('layout', `${where}: a row in a centred stack is ${seen.centredRow}px in a stack ${seen.centre}px wide`);
    if (seen.centredButtons.some((w) => !(w > 0))) fail('layout', `${where}: a button in a centred stack has no width (${seen.centredButtons})`);
    // Home and About are short, so they share a line even on a phone.
    if (seen.linkTops[0] !== seen.linkTops[1]) fail('layout', `${where}: short links in a row stack one per line (${seen.linkTops})`);
    await ctx.close();
  }
  // The site's top bar on a phone (1.4.10, 2.1.1). Folded, its links are hidden behind the menu button and nothing reaches past
  // the screen. Opened, every link is shown on its own line under the bar, inside the screen, reachable by a press and by Tab,
  // and Escape folds it again with focus back on the button. axe cannot see any of this, so it is measured here.
  for (const width of [390, 320]) for (const brand of BRANDS) {
    const { ctx, page } = await open('/', width, brand);
    const where = `site nav, brand ${brand}, ${width}px`;
    const measure = () => page.evaluate((width) => {
      const nav = document.querySelector('[data-ir-page] header [data-ir-fold]');
      const toggle = document.querySelector('[data-ir-page] header [data-ir-fold-toggle] button');
      if (!nav || !toggle) return { missing: true };
      const bar = toggle.getBoundingClientRect();
      const links = [...nav.querySelectorAll('a')].map((a) => {
        a.scrollIntoView({ block: 'center' });
        const r = a.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { text: a.textContent.trim(), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), shown: a.checkVisibility(), hit: hit !== null && a.contains(hit) };
      });
      toggle.scrollIntoView({ block: 'center' });
      const box = nav.getBoundingClientRect();
      return { doc: document.scrollingElement.scrollWidth, shown: nav.checkVisibility(), toggleShown: toggle.checkVisibility(), expanded: toggle.getAttribute('aria-expanded'), under: box.top >= bar.bottom - 1, links, past: links.filter((l) => l.left < 0 || l.right > width + 1) };
    }, width);
    const folded = await measure();
    if (folded.missing) { fail('layout', `${where}: no folding navigation and menu button in the page header`); await ctx.close(); continue; }
    if (folded.shown) fail('layout', `${where}: the links are shown before the menu button is pressed`);
    if (!folded.toggleShown || folded.expanded !== 'false') fail('layout', `${where}: the menu button is not shown folded (shown ${folded.toggleShown}, aria-expanded ${folded.expanded})`);
    if (folded.doc > width) fail('layout', `${where}: folded, the page is ${folded.doc}px wide`);
    const toggle = page.locator('[data-ir-page] header [data-ir-fold-toggle] button');
    await toggle.click();
    await settle(page);
    const opened = await measure();
    if (!opened.shown || opened.expanded !== 'true') fail('layout', `${where}: the menu button does not show the links (shown ${opened.shown}, aria-expanded ${opened.expanded})`);
    if (opened.doc > width) fail('layout', `${where}: opened, the page is ${opened.doc}px wide`);
    if (!opened.under) fail('layout', `${where}: opened, the links are not under the bar`);
    if (opened.links.length === 0) fail('layout', `${where}: opened, there are no links`);
    for (const link of opened.links) if (!link.shown || !(link.width > 0) || !link.hit) fail('layout', `${where}: opened, "${link.text}" cannot be pressed (${JSON.stringify(link)})`);
    for (const link of opened.past) fail('layout', `${where}: opened, "${link.text}" reaches past the screen (${link.left} to ${link.right})`);
    // Shift+Tab from the button reaches the last link: the links come before the button in the bar, as they always have.
    await toggle.focus();
    await page.keyboard.press('Shift+Tab');
    const tabbed = await page.evaluate(() => { const links = document.querySelectorAll('[data-ir-page] header [data-ir-fold] a'); return links.length > 0 && document.activeElement === links[links.length - 1]; });
    if (!tabbed) fail('layout', `${where}: opened, the keyboard does not reach the links from the menu button`);
    await page.locator('[data-ir-page] header [data-ir-fold] a').first().focus();
    await page.keyboard.press('Escape');
    await settle(page);
    const closed = await page.evaluate(() => ({ shown: document.querySelector('[data-ir-page] header [data-ir-fold]')?.checkVisibility(), back: document.activeElement === document.querySelector('[data-ir-page] header [data-ir-fold-toggle] button') }));
    if (closed.shown || !closed.back) fail('layout', `${where}: Escape does not fold the links with focus back on the button (${JSON.stringify(closed)})`);
    await ctx.close();
  }
  // A tap step on one use (0029): the control's least size is the brand's value for that step, and with no step it is the
  // brand's --tap-min. Measured in every brand, and again with the steps set to other values, so a fixed size would show.
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    const seen = await page.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'tap-fixture';
      host.innerHTML = `
        <div><ir-button label="Plain"></ir-button><ir-button label="Roomy" tap="roomy"></ir-button><ir-button label="Compact" tap="compact"></ir-button><ir-button iconframe="padded" label="Find" icon="search" tap="roomy"></ir-button></div>
        <div style="--tap-roomy: 72px; --tap-compact: 40px"><ir-button label="Roomy" tap="roomy"></ir-button><ir-button label="Compact" tap="compact"></ir-button></div>
        <div><ir-overlay label="Edit"><ir-button iconframe="square" icon="close" label="Close" tap="roomy" data-ir-slot="top"></ir-button><ir-button label="Save" data-ir-slot="footer"></ir-button></ir-overlay><ir-overlay label="Menu" side="end"><ir-button iconframe="square" icon="close" label="Close" tap="roomy" data-ir-slot="top"></ir-button></ir-overlay><ir-tag label="Red"><ir-button iconframe="padded" icon="close" label="Remove red" tap="roomy"></ir-button></ir-tag></div>`;
      document.querySelector('[data-ir-page]').prepend(host);
      const px = (value) => Math.round(parseFloat(value));
      const control = (e) => e.querySelector('button');
      const least = (e) => ({ height: px(getComputedStyle(control(e)).minHeight), width: px(getComputedStyle(control(e)).minWidth), drawn: Math.round(control(e).getBoundingClientRect().height) });
      const brandValue = (name) => px(getComputedStyle(host).getPropertyValue(name));
      const [first, second, third] = host.children;
      // A close button with its own step, as the composed dialog and drawer bind closetap to it (0056, composed-windows.test.ts),
      // and a button the page put in the same window, with none. The
      // composed navbar's menu button is an icon button given toggletap as tap (0055), so the roomy icon button above measures it.
      const own = (selector) => { const e = third.querySelector(selector); return e === null ? { height: -1, width: -1 } : { height: px(getComputedStyle(e).minHeight), width: px(getComputedStyle(e).minWidth) }; };
      const out = {
        brand: { tap: brandValue('--tap-min'), roomy: brandValue('--tap-roomy'), compact: brandValue('--tap-compact') },
        plain: least(first.children[0]),
        roomy: least(first.children[1]),
        compact: least(first.children[2]),
        icon: least(first.children[3]),
        otherRoomy: least(second.children[0]),
        otherCompact: least(second.children[1]),
        dialogClose: own('ir-overlay:not([side]) ir-button[iconframe=square] button'),
        dialogPage: own('ir-overlay:not([side]) ir-button[data-ir-slot=footer] button'),
        drawerClose: own('ir-overlay[side] ir-button[iconframe=square] button'),
        tagRemove: own('ir-tag button'),
      };
      host.remove();
      return out;
    });
    const where = `tap steps in brand ${brand}`;
    const want = (what, got, size) => { if (got !== size) fail('layout', `${where}: ${what} is ${got}px, expected ${size}px`); };
    want('a button with no step, least height', seen.plain.height, seen.brand.tap);
    want('a roomy button, least height', seen.roomy.height, seen.brand.roomy);
    want('a compact button, least height', seen.compact.height, seen.brand.compact);
    want('a roomy icon button, least height', seen.icon.height, seen.brand.roomy);
    want('a roomy button where the step is 72px, least height', seen.otherRoomy.height, 72);
    want('a compact button where the step is 40px, least height', seen.otherCompact.height, 40);
    for (const [what, got] of [['a dialog close button with closetap roomy', seen.dialogClose], ['a drawer close button with closetap roomy', seen.drawerClose], ['the icon button in a removable tag with tap roomy', seen.tagRemove]]) {
      want(`${what}, least height`, got.height, seen.brand.roomy);
    }
    want('a button the page put in a dialog with closetap, least height', seen.dialogPage.height, seen.brand.tap);
    if (seen.roomy.drawn < seen.brand.roomy) fail('layout', `${where}: a roomy button is drawn ${seen.roomy.drawn}px tall, under its step of ${seen.brand.roomy}px`);
    if (seen.brand.roomy === seen.brand.tap) fail('layout', `${where}: the roomy step is the same as the tap size, so this proves nothing`);
    await ctx.close();
  }
  // A leading step on one use wins over a heading rank's own line height, and over a lede's, in every brand (#124).
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    const wrong = await page.evaluate(() => {
      const host = document.createElement('div');
      const steps = ['', 'tight', 'snug', 'normal', 'loose'];
      const step = (s) => (s === '' ? '' : ` leading="${s}"`);
      host.innerHTML = ['1', '2', '3', '4'].flatMap((rank) => steps.map((s) => `<ir-heading data-want="${s || 'tight'}" rank="${rank}"${step(s)} text="Aa"></ir-heading>`)).join('')
        + steps.map((s) => `<ir-text data-want="${s || 'snug'}" size="lede"${step(s)} text="Aa"></ir-text>`).join('');
      document.body.prepend(host);
      const out = [];
      for (const block of host.querySelectorAll('[data-want]')) {
        const style = getComputedStyle(block.firstElementChild);
        const want = parseFloat(getComputedStyle(block).getPropertyValue(`--leading-${block.dataset.want}`));
        const line = parseFloat(style.lineHeight), size = parseFloat(style.fontSize);
        if (!(Math.abs(line - size * want) <= 0.5)) out.push(`${block.localName} rank ${block.getAttribute('rank') ?? '-'} leading ${block.getAttribute('leading') ?? 'none'}: ${line}px on ${size}px, step ${want}`);
      }
      host.remove();
      return out;
    });
    for (const one of wrong) fail('layout', `leading in brand ${brand}: ${one}`);
    await ctx.close();
  }
  // Links and buttons (#126): sizes, faces, the short text button, an icon-only link and an icon that reacts to its card.
  for (const brand of BRANDS) for (const reduce of [false, true]) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    if (reduce) await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'lb-fixture';
      host.innerHTML = `
        <ir-button id="lb-details" emphasis="text" density="compact" size="small" face="code" label="View details"></ir-button>
        <ir-outside-link id="lb-only" href="https://example.com" icon="next" show="icon-only" label="Source code"></ir-outside-link>
        <ir-outside-link id="lb-pill" href="https://example.com" look="button" emphasis="secondary" icon="next" label="Source"></ir-outside-link>
        <ir-card id="lb-card"><ir-button id="lb-nudge" emphasis="text" icon="next" iconplace="end" cardhover="nudge" label="More"></ir-button></ir-card>`;
      document.body.prepend(host);
    });
    await settle(page);
    const where = `links and buttons in brand ${brand}${reduce ? ', less motion' : ''}`;
    const seen = await page.evaluate(() => {
      const root = getComputedStyle(document.body);
      const px = (name) => parseFloat(root.getPropertyValue(name));
      const details = document.querySelector('#lb-details button');
      const ds = getComputedStyle(details);
      const only = document.querySelector('#lb-only a');
      const pill = document.querySelector('#lb-pill a');
      return {
        detailsHeight: details.getBoundingClientRect().height,
        detailsWords: parseFloat(ds.lineHeight) || parseFloat(ds.fontSize) * 1.5,
        compact: px('--control-height-compact'),
        detailsSize: parseFloat(ds.fontSize),
        small: px('--text-small'),
        detailsFace: ds.fontFamily,
        codeFace: (() => { const probe = document.createElement('div'); probe.style.fontFamily = 'var(--ir-font-code)'; document.body.append(probe); const f = getComputedStyle(probe).fontFamily; probe.remove(); return f; })(),
        onlyBox: [only.getBoundingClientRect().width, only.getBoundingClientRect().height],
        tap: px('--tap-min'),
        onlyWordsShown: [...only.querySelectorAll('span:not([data-ir-icon])')].some((e) => e.getBoundingClientRect().width > 1),
        pillIcon: pill.querySelector('[data-ir-icon] svg') !== null || pill.querySelector('[data-ir-icon]') !== null,
        pillBackground: getComputedStyle(pill).backgroundColor,
        secondary: (() => { const probe = document.createElement('div'); probe.style.background = 'var(--button-secondary-surface)'; document.body.append(probe); const c = getComputedStyle(probe).backgroundColor; probe.remove(); return c; })(),
      };
    });
    if (Math.abs(seen.detailsHeight - Math.max(seen.compact, seen.detailsWords)) > 1) fail('layout', `${where}: a compact text button is ${seen.detailsHeight}px, the brand's compact height is ${seen.compact}px`);
    if (Math.abs(seen.detailsSize - seen.small) > 0.5) fail('layout', `${where}: a button at size small draws ${seen.detailsSize}px words, the brand's small is ${seen.small}px`);
    if (seen.detailsFace !== seen.codeFace) fail('layout', `${where}: a button at face code draws ${seen.detailsFace}`);
    if (seen.onlyBox.some((side) => side < seen.tap - 0.5)) fail('layout', `${where}: an icon-only link is ${seen.onlyBox.join(' by ')}px, under the tap size ${seen.tap}px`);
    if (seen.onlyWordsShown) fail('layout', `${where}: an icon-only link shows its words`);
    if (!seen.pillIcon) fail('layout', `${where}: an outside link drawn as a button has no icon`);
    if (seen.pillBackground !== seen.secondary) fail('layout', `${where}: an outside link at emphasis secondary is ${seen.pillBackground}, the brand's secondary button is ${seen.secondary}`);
    const icon = page.locator('#lb-nudge [data-ir-icon]');
    const words = page.locator('#lb-nudge button > span:not([data-ir-icon])');
    const before = [(await icon.boundingBox()).x, (await words.boundingBox()).x];
    await page.locator('#lb-card').hover();
    // Ends on the icon reaching its place, not after a set time. With less motion there is no move to wait for, so two frames do.
    if (reduce) await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    else await page.waitForFunction(() => { const e = document.querySelector('#lb-nudge [data-ir-icon]'); return getComputedStyle(e).translate !== 'none' && e.getAnimations().length === 0; }, undefined, { timeout: STUCK });
    const after = [(await icon.boundingBox()).x, (await words.boundingBox()).x];
    const nudge = await page.evaluate(() => parseFloat(getComputedStyle(document.body).getPropertyValue('--motion-nudge')));
    const moved = after[0] - before[0];
    if (reduce && Math.abs(moved) > 0.5) fail('layout', `${where}: the icon moved ${moved}px on card hover for a person who asked for less motion`);
    if (!reduce && Math.abs(moved - nudge) > 0.5) fail('layout', `${where}: the icon moved ${moved}px on card hover, the brand's nudge is ${nudge}px`);
    if (Math.abs(after[1] - before[1]) > 0.5) fail('layout', `${where}: the words moved on card hover; only the icon should`);
    await ctx.close();
  }
  // Layout steps (0040), measured in a real browser at a phone, a tablet between md and lg, and a wide screen.
  for (const width of [320, 900, 1440]) {
    const { ctx, page } = await open('/atoms', width);
    const seen = await page.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'steps-fixture';
      const badge = (label) => `<ir-badge label="${label}"></ir-badge>`;
      const words = (text) => `<ir-text text="${text}"></ir-text>`;
      const long = 'A sentence long enough to run past seventy characters on a wide screen, so the cap on its line shows. '.repeat(3);
      host.innerHTML = `
        <ir-row id="sf-centre" spread="center">${badge('One')}${badge('Two')}</ir-row>
        <ir-columns id="sf-md" proportions="1:2">${badge('One')}${badge('Two')}</ir-columns>
        <ir-columns id="sf-lg" proportions="1:2" split="lg">${badge('One')}${badge('Two')}</ir-columns>
        <ir-container id="sf-frame" frame="narrow" paddinginline="2 md:4">${words(long)}</ir-container>
        <div id="sf-probe-space" style="padding-inline: var(--space-2) var(--space-4)"></div>
        <ir-text id="sf-text" text="${long}"></ir-text>
        <p id="sf-probe-ch" class="ir:font-ir-body ir:text-ir-size-body" style="max-width: 70ch">${long}</p>
        <ir-list id="sf-inline" kind="inline" separator="·">${words('Plan')}${words('Seats')}${words('Price')}</ir-list>`;
      document.body.prepend(host);
      const box = (element) => element.getBoundingClientRect();
      const byId = (id) => document.getElementById(id);
      const row = byId('sf-centre');
      const badges = [...row.children].map(box);
      const rowBox = box(row);
      const tops = (id) => [...byId(id).children].map((child) => Math.round(box(child).top));
      const frame = byId('sf-frame');
      const probe = getComputedStyle(byId('sf-probe-space'));
      const items = [...byId('sf-inline').children];
      const after = items.map((item) => getComputedStyle(item, '::after').content);
      const out = {
        leftRoom: badges[0].left - rowBox.left,
        rightRoom: rowBox.right - badges[badges.length - 1].right,
        mdTops: tops('sf-md'),
        lgTops: tops('sf-lg'),
        frameWidth: box(frame).width,
        framePadding: getComputedStyle(frame).paddingInlineStart,
        space2: probe.paddingInlineStart,
        space4: probe.paddingInlineEnd,
        textCap: getComputedStyle(byId('sf-text').querySelector('p')).maxWidth,
        textWidth: Math.round(box(byId('sf-text').querySelector('p')).width),
        probeWidth: Math.round(box(byId('sf-probe-ch')).width),
        inlineTops: items.map((item) => Math.round(box(item).top)),
        after,
      };
      host.remove();
      return out;
    });
    const where = `layout steps at ${width}px`;
    if (Math.abs(seen.leftRoom - seen.rightRoom) > 1) fail('layout', `${where}: a row with spread center is not centred (${seen.leftRoom}px before, ${seen.rightRoom}px after)`);
    const side = (tops) => tops[0] === tops[1];
    if (side(seen.mdTops) !== width >= 768) fail('layout', `${where}: columns in a proportion ${width >= 768 ? 'do not sit' : 'sit'} side by side (${seen.mdTops})`);
    if (side(seen.lgTops) !== width >= 1024) fail('layout', `${where}: columns that split at lg ${width >= 1024 ? 'do not sit' : 'sit'} side by side (${seen.lgTops})`);
    if (seen.frameWidth > 640.5) fail('layout', `${where}: a container with frame narrow is ${seen.frameWidth}px wide, over the 40rem step`);
    const padding = width >= 768 ? seen.space4 : seen.space2;
    if (seen.framePadding !== padding) fail('layout', `${where}: padding "2 md:4" is ${seen.framePadding}, not the step for this screen (${padding})`);
    // Text left alone keeps exactly the 70 characters it always had.
    if (Math.abs(seen.textWidth - seen.probeWidth) > 1) fail('layout', `${where}: text with no measure is ${seen.textWidth}px wide, but 70 characters are ${seen.probeWidth}px (${seen.textCap})`);
    if (new Set(seen.inlineTops).size !== 1) fail('layout', `${where}: an inline list does not keep its short items on one line (${seen.inlineTops})`);
    const shown = seen.after.map((content) => content.includes('·'));
    if (JSON.stringify(shown) !== JSON.stringify([true, true, false])) fail('layout', `${where}: an inline list's separator is not after every item but the last (${seen.after.join(' | ')})`);
    await ctx.close();
  }
  // Every field on the atoms page stays inside its card on a phone, in WebKit, the engine of Safari on a phone (#228, 1.4.10).
  // iOS Safari draws a date or a time input at its own width, past its card, while it keeps the browser's own look, and
  // desktop WebKit does not: so the gate also measures that those two have the look taken off, which is what holds them.
  {
    const wk = await webkit.launch();
    try {
      for (const brand of BRANDS) {
        const ctx = await wk.newContext({ viewport: { width: 390, height: 800 } });
        const page = await ctx.newPage();
        page.setDefaultTimeout(STUCK);
        started(`/atoms in WebKit, brand ${brand} (layout)`);
        await page.goto(BASE + '/atoms');
        await page.waitForSelector('select[name=brand]');
        if (brand !== 'a') await page.selectOption('select[name=brand]', brand);
        await page.waitForFunction((brand) => (document.querySelector(`[data-brand="${brand}"] [data-ir-page]`)?.childElementCount ?? 0) > 0, brand);
        await page.waitForSelector('[data-ir-page]:not([data-ir-drawing])');
        await page.waitForSelector('[data-ir-page] ir-date-field input');
        const seen = await page.evaluate(() => [...document.querySelectorAll('[data-ir-page] :is(ir-text-field, ir-number-field, ir-text-area, ir-select, ir-date-field, ir-time-field, ir-file-field, ir-colour-field, ir-slider)')].map((block) => {
          const control = block.querySelector('input, select, textarea');
          if (!control) return null;
          // The input of a code in boxes is a digit wider than its boxes, which cut it off, so the row of boxes is what is drawn.
          const own = (control.closest('[data-ir-code]') ?? control).getBoundingClientRect();
          const room = block.parentElement.getBoundingClientRect();
          return { block: block.localName, left: own.left, right: own.right, roomLeft: room.left, roomRight: room.right, appearance: getComputedStyle(control).webkitAppearance || getComputedStyle(control).appearance };
        }).filter((one) => one !== null));
        const where = `fields in WebKit, brand ${brand}, 390px`;
        if (seen.length === 0) fail('layout', `${where}: no fields found on the atoms page`);
        for (const one of seen) {
          if (one.right > one.roomRight + 0.5 || one.left < one.roomLeft - 0.5) fail('layout', `${where}: ${one.block} reaches past its card (${one.left.toFixed(1)} to ${one.right.toFixed(1)}, room ${one.roomLeft.toFixed(1)} to ${one.roomRight.toFixed(1)})`);
          if (['ir-date-field', 'ir-time-field'].includes(one.block) && one.appearance !== 'none') fail('layout', `${where}: ${one.block} keeps the browser's own look (${one.appearance}), so a phone's Safari draws it past its card`);
        }
        await ctx.close();
      }
    } finally {
      await wk.close();
    }
  }
  console.log('layout done');
}

// ---------- 7. motion: items that rise into view one after another, and stay still for a person who asked for less ----------
if (runs('motion')) {
  const STAGGERED = 'ir-badge[data-ir-enter][class*="ir-stagger-"]';
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
    const page = await ctx.newPage();
    page.setDefaultTimeout(STUCK);
    started(`/atoms motion ${reducedMotion} (motion)`);
    await page.goto(BASE + '/atoms');
    await page.waitForSelector('[data-ir-page]:not([data-ir-drawing])');
    await page.waitForSelector(STAGGERED, { state: 'attached' });
    const read = () =>
      page.evaluate((selector) =>
        [...document.querySelectorAll(selector)].map((element) => {
          const style = getComputedStyle(element);
          return { waiting: element.hasAttribute('data-ir-enter-wait'), opacity: style.opacity, delay: style.animationDelay, name: style.animationName, top: element.getBoundingClientRect().top };
        }), STAGGERED);
    // On a page a server drew, the browser says what is out of view a moment after the page wakes: wait for it to have said so.
    if (reducedMotion !== 'reduce') await page.waitForFunction((selector) => [...document.querySelectorAll(selector)].some((element) => element.hasAttribute('data-ir-enter-wait')), STAGGERED, { timeout: 5000 }).catch(() => {});
    const before = await read();
    const where = `motion (${reducedMotion})`;
    if (before.length < 2) fail('motion', `${where}: the staggered items on /atoms were not found`);
    if (reducedMotion === 'reduce') {
      // Nothing waits, nothing is hidden, and nothing moves.
      for (const [index, item] of before.entries()) {
        if (item.waiting || item.opacity !== '1' || item.name !== 'none') fail('motion', `${where}: item ${index} waits, is hidden or moves (${JSON.stringify(item)})`);
      }
    } else {
      // Below the fold, an item waits unseen until it comes into view.
      const below = before.filter((item) => item.top > 900);
      if (below.length === 0) fail('motion', `${where}: no staggered item starts below the fold, so waiting for view is not tested`);
      for (const item of below) if (!item.waiting || item.opacity !== '0') fail('motion', `${where}: an item below the fold does not wait unseen (${JSON.stringify(item)})`);
      await page.locator(STAGGERED).first().scrollIntoViewIfNeeded();
      await page.waitForFunction((selector) => [...document.querySelectorAll(selector)].every((element) => !element.hasAttribute('data-ir-enter-wait')), STAGGERED);
      const after = await read();
      const delays = after.map((item) => Math.round(parseFloat(item.delay) * (item.delay.endsWith('ms') ? 1 : 1000)));
      // Each item waits one more step of the brand's stagger than the one before it.
      const steps = delays.slice(1).map((delay, index) => delay - (delays[index] ?? 0));
      if (!(steps.length > 0 && steps.every((step) => step > 0 && step === steps[0]))) fail('motion', `${where}: the items do not arrive one after another (${delays.join(', ')}ms)`);
      if (after.some((item) => item.name !== 'ir-in-rise')) fail('motion', `${where}: an item in view does not rise (${after.map((item) => item.name).join(', ')})`);
      await settle(page);
      const still = await read();
      if (still.some((item) => item.opacity !== '1')) fail('motion', `${where}: an item is not fully shown once it has arrived (${still.map((item) => item.opacity).join(', ')})`);
    }
    await ctx.close();
  }
  console.log('motion done');
}

// ---------- 8. panels and pictures: what a real browser does with dialogs, drawers, tabs and pictures (#130, #131) ----------
if (runs('panels')) {
  for (const brand of BRANDS) for (const width of WIDTHS) {
    const { ctx, page } = await open('/atoms', width, brand);
    const where = `panels, brand ${brand}, ${width}px`;
    // Every picture out of sight in a hidden tab panel or a shut full view is complete: a lazy picture there never comes into view,
    // so it would never load, and a page that waits for every picture would wait for ever. This waits on the pictures themselves.
    const OUT_OF_SIGHT = '[role=tabpanel][hidden] img, dialog:not([open]) img';
    const settled = await page
      .waitForFunction((sel) => [...document.querySelectorAll(sel)].every((img) => img.complete), OUT_OF_SIGHT, { timeout: 15_000 })
      .then(() => true, () => false);
    if (!settled) fail('panels', `${where}: a picture out of sight never completes: ${await page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((img) => !img.complete).map((img) => img.src).join(', '), OUT_OF_SIGHT)}`);
    const outOfSight = await page.evaluate((sel) => document.querySelectorAll(sel).length, OUT_OF_SIGHT);
    if (outOfSight === 0) fail('panels', `${where}: the atoms page has no picture in a hidden tab panel or a shut full view, so nothing here is proved`);

    // #134: every picture of an image that the brand in force does not show is complete: the brand's stylesheet hides it, so a lazy
    // one would never load and a page that waits for every picture would wait for ever. The page opened in brand a and then chose
    // this one, so the logo's picture for this brand in the top bar appeared after the brand was chosen, and it has loaded.
    // The pictures of other brands, still incomplete: a picture's brand class is on it, or on its link when it is one.
    const otherBrands = () => page.evaluate(() => {
      const hidden = [...document.querySelectorAll('img[class*="ir-img-"]')].filter((img) => getComputedStyle(img.parentElement?.matches('a[class*="ir-img-"]') ? img.parentElement : img).display === 'none');
      return { count: hidden.length, incomplete: hidden.filter((img) => !img.complete).map((img) => img.className.split(' ')[0]) };
    });
    if ((await otherBrands()).count === 0) fail('panels', `${where}: the atoms page has no picture of another brand, so nothing here is proved`);
    const complete = await page
      .waitForFunction(() => [...document.querySelectorAll('img[class*="ir-img-"]')].filter((img) => getComputedStyle(img.parentElement?.matches('a[class*="ir-img-"]') ? img.parentElement : img).display === 'none').every((img) => img.complete), null, { timeout: 15_000 })
      .then(() => true, () => false);
    if (!complete) fail('panels', `${where}: a picture of a brand not shown never completes: ${(await otherBrands()).incomplete.join(', ')}`);
    const logo = await page
      .waitForFunction(() => {
        // The first logo on the page is the one in the top bar.
        const first = [...document.querySelectorAll('img[class*="ir-img-logo-"]')].find((img) => getComputedStyle(img).display !== 'none');
        return first !== undefined && first.complete && first.naturalWidth > 0;
      }, null, { timeout: 15_000 })
      .then(() => true, () => false);
    if (!logo) fail('panels', `${where}: the top bar's logo picture for this brand did not load once the brand was chosen`);

    // A picture in a tab panel loads when its panel opens.
    const tab = page.locator('[role=tablist]:has([role=tab]) [role=tab]').nth(1);
    await tab.scrollIntoViewIfNeeded();
    await tab.click();
    const loaded = await page
      .waitForFunction(() => { const img = document.querySelector('[role=tabpanel]:not([hidden]) img'); return img !== null && img.complete && img.naturalWidth > 0; }, null, { timeout: 15_000 })
      .then(() => true, () => false);
    if (!loaded) fail('panels', `${where}: the picture in a tab panel did not load when its panel opened`);

    // Tabs that scroll stay on one line at any width, and their face is the code face.
    const row = await page.evaluate(() => {
      const list = [...document.querySelectorAll('[role=tablist]')].find((one) => one.className.includes('overflow-x-auto'));
      const tabs = [...(list?.querySelectorAll('[role=tab]') ?? [])];
      return { tops: new Set(tabs.map((one) => Math.round(one.getBoundingClientRect().top))).size, face: tabs[0] ? getComputedStyle(tabs[0]).fontFamily : '', code: getComputedStyle(document.documentElement).getPropertyValue('--ir-font-code') };
    });
    if (row.tops !== 1) fail('panels', `${where}: tabs set to scroll sit on ${row.tops} lines`);
    const codeFace = row.code.split(',')[0]?.trim().replace(/^["']|["']$/g, '') ?? '';
    if (codeFace === '' || !row.face.includes(codeFace)) fail('panels', `${where}: tabs with the code face are drawn in ${row.face}, not ${codeFace}`);

    // #143: the numbers take the accent tone, and every tab is at least 24px each way (WCAG 2.5.8).
    const numbered = await page.evaluate(() => {
      const list = [...document.querySelectorAll('[role=tablist]')].find((one) => one.className.includes('overflow-x-auto'));
      const tabs = [...(list?.querySelectorAll('[role=tab]') ?? [])];
      const span = document.createElement('span');
      span.style.color = 'var(--color-accent)';
      list?.append(span);
      const accent = getComputedStyle(span).color;
      span.remove();
      return { numbers: tabs.map((tab) => getComputedStyle(tab, '::before').color), accent, small: tabs.filter((tab) => { const box = tab.getBoundingClientRect(); return box.width < 24 || box.height < 24; }).length };
    });
    if (numbered.numbers.some((colour) => colour !== numbered.accent)) fail('panels', `${where}: the tab numbers are ${numbered.numbers.join(', ')}, not the accent ${numbered.accent}`);
    if (numbered.small > 0) fail('panels', `${where}: ${numbered.small} tabs are under 24px`);

    // The dialog: half the screen tall, the page behind blurred, the title in upper case, focus inside.
    const viewport = page.viewportSize();
    await page.locator('button:has-text("Open the dialog")').first().click();
    await settle(page);
    const dialog = await page.evaluate(() => {
      const d = document.querySelector('dialog[open]');
      if (!d) return undefined;
      const title = d.querySelector('h2');
      return { height: d.getBoundingClientRect().height, blur: getComputedStyle(d, '::backdrop').backdropFilter, case: title ? getComputedStyle(title).textTransform : '', focusInside: d.contains(document.activeElement) };
    });
    if (dialog === undefined) fail('panels', `${where}: the dialog did not open`);
    else {
      const half = (viewport?.height ?? 0) / 2;
      if (Math.abs(dialog.height - half) > 2) fail('panels', `${where}: a dialog at the half height step is ${dialog.height}px tall, not ${half}px`);
      if (!/blur\(/.test(dialog.blur)) fail('panels', `${where}: the page behind a dialog with a blur step is not blurred (${dialog.blur})`);
      if (dialog.case !== 'uppercase') fail('panels', `${where}: the dialog's title case step is not drawn (${dialog.case})`);
      if (!dialog.focusInside) fail('panels', `${where}: focus is not inside the open dialog`);
    }
    // #142: only the body scrolls, as a region named by the title that the Tab key reaches. Its fade is gone at its end, so it never
    // covers words that cannot be scrolled to. The edge is the strong line colour and the title the accent.
    const still = await page.evaluate(async () => {
      const d = document.querySelector('dialog[open]');
      const body = d?.querySelector(':scope > [role=region]');
      if (!d || !body) return undefined;
      const probe = (value) => { const span = document.createElement('span'); span.style.color = value; d.append(span); const seen = getComputedStyle(span).color; span.remove(); return seen; };
      body.scrollTop = body.scrollHeight;
      body.dispatchEvent(new Event('scroll'));
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const title = d.querySelector('h2');
      return {
        named: body.getAttribute('aria-labelledby') === d.getAttribute('aria-labelledby'),
        tab: body.tabIndex,
        still: getComputedStyle(d).overflowY,
        fadeAtEnd: getComputedStyle(d.querySelector(':scope > [data-ir-part=footer]'), '::before').visibility,
        edge: getComputedStyle(d).borderTopColor,
        strong: probe('var(--color-line-strong)'),
        title: title ? getComputedStyle(title).color : '',
        accent: probe('var(--color-accent)'),
      };
    });
    if (still === undefined) fail('panels', `${where}: the dialog set to scroll its body has no body region`);
    else {
      if (!still.named || still.tab !== 0) fail('panels', `${where}: the scrolling body is not a named region the Tab key reaches`);
      if (still.still !== 'hidden') fail('panels', `${where}: with scrolling body the dialog itself scrolls (${still.still})`);
      if (still.fadeAtEnd !== 'hidden') fail('panels', `${where}: the fade still covers the end of the body once it is scrolled to the end`);
      if (still.edge !== still.strong) fail('panels', `${where}: the strong edge is ${still.edge}, not the strong line colour ${still.strong}`);
      if (still.title !== still.accent) fail('panels', `${where}: the title tone is ${still.title}, not the accent ${still.accent}`);
    }
    await page.keyboard.press('Escape');
    await settle(page);

    // The drawer on the inverse surface: its surface is the brand's inverse panel.
    await page.locator('button:has-text("Open the drawer")').first().click();
    await settle(page);
    const drawer = await page.evaluate(() => {
      const d = document.querySelector('dialog[open]');
      const probe = document.createElement('span');
      probe.style.color = 'var(--inverse-panel)';
      document.querySelector('[data-ir-page]')?.append(probe);
      const panel = getComputedStyle(probe).color;
      probe.remove();
      return d ? { surface: getComputedStyle(d).backgroundColor, panel } : undefined;
    });
    if (drawer === undefined || drawer.surface !== drawer.panel) fail('panels', `${where}: an inverse drawer is not drawn on the brand's inverse panel (${drawer?.surface} against ${drawer?.panel})`);
    // #144: inside the inverse panel the accent, a card and the edge are the brand's inverse settings; the title has its icon in its
    // tone; only the corners that face the page are round; the padding is the step for this screen.
    const inside = await page.evaluate((wide) => {
      const d = document.querySelector('dialog[open]');
      if (!d) return undefined;
      const resolve = (property, value) => { const span = document.createElement('span'); span.style.setProperty(property, value); document.querySelector('[data-ir-page]')?.append(span); const seen = getComputedStyle(span).getPropertyValue(property); span.remove(); return seen; };
      const card = d.querySelector('ir-card');
      const rule = d.querySelector('ir-divider hr');
      // The drawer's title draws its icon inside the heading, in the heading's tone (0056).
      const icon = d.querySelector('h2 [data-ir-icon]');
      const title = d.querySelector('h2');
      const style = getComputedStyle(d);
      const rtl = style.direction === 'rtl';
      return {
        card: card ? getComputedStyle(card).backgroundColor : '',
        raised: resolve('background-color', 'var(--inverse-raised)'),
        rule: rule ? getComputedStyle(rule).borderTopColor : '',
        accent: resolve('color', 'var(--inverse-accent)'),
        icon: icon ? getComputedStyle(icon).color : '',
        title: title ? getComputedStyle(title).color : '',
        pageCorner: rtl ? style.borderTopRightRadius : style.borderTopLeftRadius,
        edgeCorner: rtl ? style.borderTopLeftRadius : style.borderTopRightRadius,
        radius: resolve('border-top-left-radius', 'var(--radius-card)'),
        // The padding is on each part of the overlay; the top part takes the step all round.
        padding: getComputedStyle(d.querySelector(':scope > [data-ir-part=top]') ?? d).paddingTop,
        step: resolve('padding-top', wide ? 'var(--space-6)' : 'var(--space-4)'),
      };
    }, width >= 768);
    if (inside === undefined) fail('panels', `${where}: the drawer did not open`);
    else {
      if (inside.card !== inside.raised) fail('panels', `${where}: a card on the inverse drawer is ${inside.card}, not the brand's inverse card colour ${inside.raised}`);
      if (inside.rule !== inside.accent) fail('panels', `${where}: an accent divider on the inverse drawer is ${inside.rule}, not the brand's inverse accent ${inside.accent}`);
      if (inside.title !== inside.accent || inside.icon !== inside.title) fail('panels', `${where}: the drawer's title (${inside.title}) and its icon (${inside.icon}) are not the inverse accent ${inside.accent}`);
      if (inside.pageCorner !== inside.radius || inside.edgeCorner !== '0px') fail('panels', `${where}: the drawer's corners are ${inside.pageCorner} facing the page (the card step is ${inside.radius}) and ${inside.edgeCorner} at the screen edge`);
      if (inside.padding !== inside.step) fail('panels', `${where}: the drawer's padding is ${inside.padding}, not the step for this screen ${inside.step}`);
    }
    await page.keyboard.press('Escape');
    await settle(page);

    // The lightbox: the button opens the full view, focus goes in, the picture loads, Escape closes, and focus comes back.
    const opener = page.locator('ir-layer > ir-button[icon=zoom-in] button').first();
    await opener.scrollIntoViewIfNeeded();
    await opener.click();
    const view = await page
      .waitForFunction(() => { const d = document.querySelector('ir-overlay dialog[open]:has(ir-image[fitscreen])'); const img = d?.querySelector('img'); return d && img && img.complete && img.naturalWidth > 0 ? { focusInside: d.contains(document.activeElement), named: (d.getAttribute('aria-labelledby') ?? '') !== '' } : false; }, null, { timeout: 15_000 })
      .then((handle) => handle.jsonValue(), () => undefined);
    if (view === undefined) fail('panels', `${where}: the lightbox's full view did not open with its picture loaded`);
    else {
      if (!view.focusInside) fail('panels', `${where}: focus is not inside the lightbox's full view`);
      if (!view.named) fail('panels', `${where}: the lightbox's full view has no name`);
    }
    await page.keyboard.press('Escape');
    await settle(page);
    const back = await page.evaluate(() => document.activeElement?.closest('ir-layer > ir-button[icon=zoom-in]') !== null && document.querySelector('ir-overlay dialog[open]:has(ir-image[fitscreen])') === null);
    if (!back) fail('panels', `${where}: closing the lightbox did not put focus back on its button`);
    // A press on the dimmed page around the full view closes it.
    await opener.click();
    await settle(page);
    await page.mouse.click(2, 2);
    await settle(page);
    if (await page.evaluate(() => document.querySelector('ir-overlay dialog[open]:has(ir-image[fitscreen])') !== null)) fail('panels', `${where}: a press outside the lightbox's full view did not close it`);

    // The second Escape (0053, answer 7). The confirm window is on the overlay stack, and dismiss holds the browser's own close.
    // Chromium will not let a page hold a second Escape with no press between, so two in a row must leave the window, the stack
    // and the page agreeing: closed, focus back on its button, and one press opens it again, one Escape closes it again.
    const confirmer = page.locator('button:has-text("Open the confirm window")').first();
    const openWindows = () => page.evaluate(() => document.querySelectorAll('dialog[open]').length);
    await confirmer.scrollIntoViewIfNeeded();
    await confirmer.click();
    await settle(page);
    const firstOpen = await openWindows();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await settle(page);
    const twice = { open: await openWindows(), back: await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '') };
    await confirmer.click();
    await settle(page);
    const reopened = await openWindows();
    await page.keyboard.press('Escape');
    await settle(page);
    const closedAgain = await openWindows();
    if (firstOpen !== 1 || twice.open !== 0 || twice.back !== 'Open the confirm window' || reopened !== 1 || closedAgain !== 0) {
      fail('panels', `${where}: two Escapes on the confirm window left it ${JSON.stringify({ firstOpen, ...twice, reopened, closedAgain })}; it must close, give focus back, and open and close again with one press each`);
    }

    // The popover, a composition (0053): its panel opens in the top layer beside its button as a dialog named by that button, Escape closes it and focus comes
    // back, and a press away closes it.
    const popper = page.locator('button:has-text("Open the panel")').first();
    await popper.scrollIntoViewIfNeeded();
    await popper.click();
    await settle(page);
    const pop = await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((one) => one.textContent?.trim() === 'Open the panel');
      const panel = button ? document.getElementById(button.getAttribute('aria-controls') ?? '') : null;
      if (!button || !panel) return undefined;
      const at = button.getBoundingClientRect();
      const box = panel.getBoundingClientRect();
      return { top: panel.matches(':popover-open'), shown: panel.checkVisibility(), below: box.top >= at.bottom - 1, expanded: button.getAttribute('aria-expanded'), named: (() => { const dialog = panel.matches('[role=dialog]') ? panel : panel.querySelector('[role=dialog]'); const by = dialog ? document.getElementById(dialog.getAttribute('aria-labelledby') ?? '') : null; return by !== null && by.textContent?.trim() === 'Open the panel'; })(), inside: box.left >= 0 && box.right <= window.innerWidth + 1 };
    });
    if (pop === undefined || !pop.top || !pop.shown || !pop.below || pop.expanded !== 'true' || !pop.named || !pop.inside) fail('panels', `${where}: the popover's panel did not open named, in the top layer, under its button and on the screen (${JSON.stringify(pop)})`);
    await page.keyboard.press('Escape');
    await settle(page);
    const popBack = await page.evaluate(() => ({ focus: document.activeElement?.textContent?.trim() ?? '', open: document.querySelectorAll(':popover-open').length }));
    if (popBack.focus !== 'Open the panel' || popBack.open !== 0) fail('panels', `${where}: Escape did not close the popover and give focus back to its button (${JSON.stringify(popBack)})`);
    await popper.click();
    await settle(page);
    await page.mouse.click(2, 2);
    await settle(page);
    if ((await page.evaluate(() => document.querySelectorAll(':popover-open').length)) !== 0) fail('panels', `${where}: a press away did not close the popover`);
    await ctx.close();
  }
  // #143: on a 390px phone the three numbered tabs, with their room set by steps per screen, fit on one line with nothing to scroll.
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 390, brand);
    const fit = await page.evaluate(() => {
      const list = [...document.querySelectorAll('[role=tablist]')].find((one) => one.className.includes('ir-tabpadding-1'));
      const tabs = [...(list?.querySelectorAll('[role=tab]') ?? [])];
      return { count: tabs.length, tops: new Set(tabs.map((tab) => Math.round(tab.getBoundingClientRect().top))).size, over: list ? list.scrollWidth - list.clientWidth : -1 };
    });
    if (fit.count !== 3 || fit.tops !== 1 || fit.over > 1) fail('panels', `panels, brand ${brand}, 390px: ${fit.count} numbered tabs on ${fit.tops} lines, ${fit.over}px past the row`);
    await ctx.close();
  }
  console.log('panels done');
}

// ---------- 9. brand looks a browser draws (#132): button states, the page backdrop, toned dividers and tags ----------
// Each button kind is hovered and pressed in every brand: it must draw the brand's own state settings, with its words readable
// on the fill (4.5) and the edge of an edged kind seen on the page (3). The page backdrop must be drawn by the frame, and not
// in print or forced colours. A toned divider's line must be seen (3) where it sits.
if (runs('brand')) {
  const KINDS = [['', '--button'], ['secondary', '--button-secondary'], ['quiet', '--button-quiet'], ['danger', '--button-danger']];
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    await page.evaluate(inPage.helpers);
    await page.evaluate((kinds) => {
      const host = document.createElement('div');
      host.id = 'brand-fixture';
      host.innerHTML = kinds.map(([kind], i) => `<ir-button id="bf-${i}" label="Kind ${i}"${kind === '' ? '' : ` emphasis="${kind}"`}></ir-button>`).join('');
      document.querySelector('[data-ir-page]').prepend(host);
    }, KINDS);
    for (const [index, [kind, setting]] of KINDS.entries()) {
      const name = kind === '' ? 'primary' : kind;
      const button = page.locator(`#bf-${index} button`);
      for (const state of ['hover', 'press']) {
        await page.mouse.move(0, 0);
        await button.hover();
        if (state === 'press') await page.mouse.down();
        const seen = await page.evaluate(([id, setting, state]) => {
          const b = document.querySelector(`#${id} button`);
          const probe = document.createElement('span');
          probe.style.backgroundColor = `var(${setting}-${state}-surface)`;
          probe.style.color = `var(${setting}-${state}-text)`;
          b.parentElement.append(probe);
          const want = getComputedStyle(probe);
          const got = getComputedStyle(b);
          const behind = __bg(b.parentElement);
          const fill = __over(__rgba(got.backgroundColor), behind);
          const out = {
            fill: got.backgroundColor, wantFill: want.backgroundColor, ink: got.color, wantInk: want.color,
            words: __cr(__over(__rgba(got.color), fill), fill),
            edge: parseFloat(got.borderTopWidth) > 0 ? __cr(__over(__rgba(got.borderTopColor), behind), behind) : undefined,
          };
          probe.remove();
          return out;
        }, [`bf-${index}`, setting, state]);
        if (state === 'press') { await page.mouse.move(0, 0); await page.mouse.up(); }
        const where = `brand ${brand}, ${name} button ${state === 'hover' ? 'under a pointer' : 'pressed'}`;
        // Both are read back from the browser, so both are in its own colour form and can be compared as text.
        if (seen.fill !== seen.wantFill || seen.ink !== seen.wantInk) fail('brand', `${where}: draws ${seen.fill} / ${seen.ink}, not the brand's ${setting}-${state}-surface and -text (${seen.wantFill} / ${seen.wantInk})`);
        if (seen.words < 4.5) fail('brand', `${where}: words ${seen.words.toFixed(2)} on the fill, under 4.5`);
        if (name !== 'quiet' && seen.edge !== undefined && seen.edge < 3) fail('brand', `${where}: edge ${seen.edge.toFixed(2)} on the page, under 3`);
      }
    }
    // The page backdrop, drawn by the frame, and gone in print and in forced colours.
    const backdrop = () => page.evaluate(() => getComputedStyle(document.querySelector('[data-ir-page]')).backgroundImage);
    const glowing = await page.evaluate(() => getComputedStyle(document.querySelector('[data-ir-page]')).getPropertyValue('--page-backdrop-1').trim());
    const drawn = await backdrop();
    if (!drawn.includes('radial-gradient')) fail('brand', `brand ${brand}: the page frame draws no backdrop (${drawn.slice(0, 80)})`);
    if (brand === 'a' && !/color-mix|rgba|oklab|srgb/.test(glowing + drawn)) fail('brand', `brand a: its backdrop glow is not drawn from its setting (${glowing})`);
    await page.emulateMedia({ media: 'print' });
    if ((await backdrop()) !== 'none') fail('brand', `brand ${brand}: the page backdrop is drawn in print`);
    await page.emulateMedia({ media: 'screen', forcedColors: 'active' });
    if ((await backdrop()) !== 'none') fail('brand', `brand ${brand}: the page backdrop is drawn in forced colours`);
    await page.emulateMedia({ media: 'screen', forcedColors: 'none' });
    // A toned divider's line is seen where it sits, and a toned tag's words read on it.
    const toned = await page.evaluate(() => {
      const out = [];
      for (const hr of document.querySelectorAll('hr:is(.ir-rule-tone, .ir\\:ir-rule-tone)')) {
        if (!__vis(hr)) continue;
        const behind = __bg(hr.parentElement);
        out.push({ what: 'toned divider line', ratio: __cr(__over(__rgba(getComputedStyle(hr).borderTopColor), behind), behind), min: 3 });
      }
      for (const tag of document.querySelectorAll(':is(.ir-frame-badge-tone, .ir\\:ir-frame-badge-tone)')) {
        if (!__vis(tag)) continue;
        const behind = __bg(tag.parentElement);
        out.push({ what: 'toned tag words', ratio: __cr(__over(__rgba(getComputedStyle(tag).color), behind), behind), min: 4.5 });
      }
      return out;
    });
    if (!toned.some((t) => t.what === 'toned divider line') || !toned.some((t) => t.what === 'toned tag words')) fail('brand', `brand ${brand}: /atoms shows no toned divider or tag to measure`);
    for (const t of toned) if (t.ratio < t.min) fail('brand', `brand ${brand}: ${t.what} ${t.ratio.toFixed(2)}, under ${t.min}`);
    await ctx.close();
  }
  console.log('brand done');
}

// ---------- 10. print (record 0032): what is on paper, and that it reads on white ----------
// In every brand, the atoms page is printed (emulateMedia print). Every block whose card says it is hidden in print is gone
// unless its use says show or only, and no control is left to press. The drawer marked print: show prints its words where it
// sits, without its close button, though it is closed. The line marked print: only shows on paper and never on screen. Every
// link that leads somewhere prints its address. The paper is white, and every word on it reads (4.5), under axe too.
if (runs('print')) {
  const list = JSON.parse(fs.readFileSync(new URL('../../generated/registry/shared-list.json', import.meta.url), 'utf8'));
  const hidden = list.entries.filter((e) => e.print === 'hidden' && e.level !== 'page').map((e) => `ir-${e.name}`);
  if (!hidden.includes('ir-button') || !hidden.includes('ir-drawer')) fail('print', `the shared list does not say button and drawer are hidden in print (${hidden.length} hidden)`);
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    await page.evaluate(inPage.helpers);
    const screen = await page.evaluate(() => {
      const only = [...document.querySelectorAll('[data-ir-page] [data-ir-print="only"]')];
      return { only: only.length, shown: only.filter((e) => e.checkVisibility()).length, drawer: !!document.querySelector('[data-ir-print="show"] > dialog') };
    });
    if (screen.only === 0) fail('print', `brand ${brand}: /atoms has no part marked print: only`);
    if (screen.shown > 0) fail('print', `brand ${brand}: ${screen.shown} part(s) marked print: only show on screen`);
    if (!screen.drawer) fail('print', `brand ${brand}: /atoms has no drawer marked print: show`);
    await page.emulateMedia({ media: 'print' });
    await settle(page);
    const paper = await page.evaluate((hidden) => {
      const root = document.querySelector('[data-ir-page]');
      const kept = (e) => e.closest('[data-ir-print="show"], [data-ir-print="only"]') !== null && hidden.some((tag) => e.closest(tag)?.matches('[data-ir-print="show"], [data-ir-print="only"]'));
      const out = { blocks: [], controls: [], only: [], drawer: undefined, closer: false, links: [], addressed: 0, words: 0, unread: [], paper: '' };
      for (const e of root.querySelectorAll(hidden.join(','))) {
        if (e.checkVisibility() && !e.matches('[data-ir-print="show"], [data-ir-print="only"]')) out.blocks.push(e.localName);
      }
      for (const e of root.querySelectorAll('button, input, select, textarea, summary[role="tab"]')) {
        if (!e.checkVisibility() || kept(e)) continue;
        let block = e.parentElement;
        while (block && !block.localName.startsWith('ir-')) block = block.parentElement;
        out.controls.push(`${e.localName} "${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 24)}" in ${block?.localName ?? 'the page'}`);
      }
      out.only = [...root.querySelectorAll('[data-ir-print="only"]')].map((e) => e.checkVisibility() && e.textContent.trim().length > 0);
      const dialog = root.querySelector('[data-ir-print="show"] > dialog');
      if (dialog) {
        out.drawer = { shown: dialog.checkVisibility(), open: dialog.open, words: dialog.innerText.trim().length, position: getComputedStyle(dialog).position };
        out.closer = [...dialog.querySelectorAll('button')].some((b) => b.checkVisibility());
      }
      for (const a of root.querySelectorAll('a[href]')) {
        if (!a.checkVisibility()) continue;
        const href = a.getAttribute('href');
        const after = getComputedStyle(a, '::after').content;
        const wanted = !href.startsWith('#');
        if (wanted !== after.includes(href)) out.links.push(`${href} prints ${after.slice(0, 60)}`);
        else if (wanted) out.addressed += 1;
      }
      out.paper = getComputedStyle(root.closest('[data-brand]')).getPropertyValue('--color-surface').trim();
      // Every piece of words on paper, against what is behind it.
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        const e = t.parentElement;
        if (!e || t.textContent.trim() === '' || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (e.closest('svg, [aria-hidden="true"]')) continue;
        const behind = __bg(e);
        const ratio = __cr(__over(__rgba(getComputedStyle(e).color), behind), behind);
        out.words += 1;
        if (ratio < 4.5) out.unread.push(`"${t.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)} in ${e.localName}`);
      }
      return out;
    }, hidden);
    const where = `brand ${brand}, printed`;
    if (paper.blocks.length > 0) fail('print', `${where}: ${paper.blocks.length} block(s) hidden in print are on paper (${[...new Set(paper.blocks)].slice(0, 6).join(', ')})`);
    if (paper.controls.length > 0) fail('print', `${where}: ${paper.controls.length} control(s) left on paper (${[...new Set(paper.controls)].slice(0, 6).join('; ')})`);
    if (paper.only.length === 0 || paper.only.some((shown) => !shown)) fail('print', `${where}: a part marked print: only is not on paper`);
    if (paper.drawer === undefined || !paper.drawer.shown || paper.drawer.words === 0) fail('print', `${where}: the closed drawer marked print: show does not print its words (${JSON.stringify(paper.drawer)})`);
    else if (paper.drawer.open || paper.drawer.position !== 'static') fail('print', `${where}: the drawer does not print as page content (${JSON.stringify(paper.drawer)})`);
    if (paper.closer) fail('print', `${where}: the drawer's close button is on paper`);
    if (paper.addressed === 0 || paper.words === 0) fail('print', `${where}: nothing was measured (${paper.addressed} link addresses, ${paper.words} pieces of words)`);
    if (paper.links.length > 0) fail('print', `${where}: ${paper.links.length} link(s) do not print their address as they should (${paper.links.slice(0, 3).join('; ')})`);
    if (!/^#fff(fff)?$|^white$|^rgb\(255,? 255,? 255\)$/i.test(paper.paper)) fail('print', `${where}: the paper is ${paper.paper}, not white`);
    if (paper.unread.length > 0) fail('print', `${where}: ${paper.unread.length} piece(s) of words under 4.5 on paper (${paper.unread.slice(0, 4).join('; ')})`);
    const checked = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    for (const v of checked.violations) fail('print', `${where}: axe ${v.id} on ${v.nodes.length} node(s), such as ${v.nodes[0]?.target.join(' ')}`);
    await ctx.close();
  }
  console.log('print done');
}

// ---------- 11. type per screen (#145), and the canvas, grain, selection and backdrop apart from the frame (#146) ----------
// A size and a leading given per screen change at the screen size they name, each to the brand's own step. The document
// canvas is the page's surface in the brand the page is drawn in. Selected words are readable on the selection (4.5). Where a
// brand has a grain, every word on the page is readable where the grain is strongest, and the grain is gone in print and in
// forced colours. A plain element given the backdrop has glows and no padding.
if (runs('brand')) {
  for (const brand of BRANDS) {
    const { ctx, page } = await open('/atoms', 1440, brand);
    await page.evaluate(inPage.helpers);
    await page.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'type-fixture';
      host.innerHTML = '<ir-text id="tf-text" text="Card title" size="small lg:lede" leading="normal lg:snug"></ir-text><ir-heading id="tf-heading" rank="3" text="Section" size="title md:heading"></ir-heading><div id="tf-glows" class="ir:bg-ir-surface ir:ir-backdrop">Glows</div>';
      document.querySelector('[data-ir-page]').prepend(host);
    });
    const measure = () => page.evaluate(() => {
      const probe = (value) => { const s = document.createElement('span'); s.style.fontSize = value; document.querySelector('#type-fixture').append(s); const px = parseFloat(getComputedStyle(s).fontSize); s.remove(); return px; };
      const p = document.querySelector('#tf-text p');
      const h = document.querySelector('#tf-heading h3');
      const text = parseFloat(getComputedStyle(p).fontSize);
      return {
        text, heading: parseFloat(getComputedStyle(h).fontSize), lineRatio: parseFloat(getComputedStyle(p).lineHeight) / text,
        small: probe('var(--text-small)'), lede: probe('var(--text-lede)'), title: probe('var(--text-title)'), headingStep: probe('var(--heading-size)'),
        normal: parseFloat(getComputedStyle(p).getPropertyValue('--leading-normal')), snug: parseFloat(getComputedStyle(p).getPropertyValue('--leading-snug')),
      };
    });
    const near = (a, b) => Math.abs(a - b) < 0.05;
    const wide = await measure();
    if (!near(wide.text, wide.lede) || !near(wide.heading, wide.headingStep)) fail('brand', `brand ${brand}: at 1440 a step per screen draws ${wide.text}px / ${wide.heading}px, not lede ${wide.lede}px / heading ${wide.headingStep}px`);
    if (!near(wide.lineRatio, wide.snug)) fail('brand', `brand ${brand}: at 1440 the leading per screen is ${wide.lineRatio.toFixed(2)}, not snug ${wide.snug}`);
    await page.setViewportSize({ width: 320, height: 700 });
    const narrow = await measure();
    if (!near(narrow.text, narrow.small) || !near(narrow.heading, narrow.title)) fail('brand', `brand ${brand}: at 320 a step per screen draws ${narrow.text}px / ${narrow.heading}px, not small ${narrow.small}px / title ${narrow.title}px`);
    if (!near(narrow.lineRatio, narrow.normal)) fail('brand', `brand ${brand}: at 320 the leading per screen is ${narrow.lineRatio.toFixed(2)}, not normal ${narrow.normal}`);
    // The small step is held to the floor (12px) at every screen size it is drawn at.
    if (narrow.small < 12) fail('brand', `brand ${brand}: the small step is ${narrow.small}px at 320, under 12`);
    await page.setViewportSize({ width: 1440, height: 900 });

    const seen = await page.evaluate(() => {
      const frame = document.querySelector('[data-ir-page]');
      const fs = getComputedStyle(frame);
      const grain = getComputedStyle(frame, '::before');
      const words = document.querySelector('#tf-text p');
      const selected = getComputedStyle(words, '::selection');
      const glows = document.querySelector('#tf-glows');
      const page = __rgba(fs.backgroundColor);
      const strength = parseFloat(grain.opacity);
      const grainColour = __rgba(grain.backgroundColor);
      const grained = __over([...grainColour.slice(0, 3), grainColour[3] * strength], page);
      const ink = __rgba(getComputedStyle(words).color);
      const selFill = __rgba(selected.backgroundColor);
      return {
        canvas: getComputedStyle(document.documentElement).backgroundColor, surface: fs.backgroundColor, marked: frame.hasAttribute('data-ir-canvas'),
        strength, mask: grain.maskImage || grain.webkitMaskImage || '', grainContent: grain.content,
        grainWords: __cr(__over(ink, grained), grained),
        selection: __cr(__over(__rgba(selected.color), __over(selFill, page)), __over(selFill, page)),
        glowsImage: getComputedStyle(glows).backgroundImage, glowsPadding: getComputedStyle(glows).paddingTop,
      };
    });
    if (!seen.marked || seen.canvas !== seen.surface) fail('brand', `brand ${brand}: the document canvas is ${seen.canvas}, not the page's surface ${seen.surface}`);
    if (seen.selection < 4.5) fail('brand', `brand ${brand}: selected words ${seen.selection.toFixed(2)} on the selection, under 4.5`);
    if (!seen.glowsImage.includes('radial-gradient') || seen.glowsPadding !== '0px') fail('brand', `brand ${brand}: a plain element given the backdrop draws ${seen.glowsImage.slice(0, 40)} with padding ${seen.glowsPadding}`);
    if (seen.strength > 0) {
      if (!seen.mask.includes('data:image/svg+xml')) fail('brand', `brand ${brand}: the grain draws no noise (${seen.mask.slice(0, 40)})`);
      if (seen.grainWords < 4.5) fail('brand', `brand ${brand}: words ${seen.grainWords.toFixed(2)} where the grain is strongest, under 4.5`);
      for (const media of [{ media: 'print' }, { media: 'screen', forcedColors: 'active' }]) {
        await page.emulateMedia(media);
        const content = await page.evaluate(() => getComputedStyle(document.querySelector('[data-ir-page]'), '::before').content);
        if (content !== 'none') fail('brand', `brand ${brand}: the grain is drawn in ${media.media === 'print' ? 'print' : 'forced colours'}`);
      }
      await page.emulateMedia({ media: 'screen', forcedColors: 'none' });
    } else if (brand === 'c') fail('brand', 'brand c: its grain is not drawn');
    await ctx.close();
  }
  console.log('type and frame done');
}

// ---------- 12. every sample page inside a shadow-root part (record 0051) ----------
// The page at /part/ draws one sample page inside mountPart(host, { shadow: true }), with the release's atoms stylesheet and
// the brand stylesheet adopted in the part and none on the page. axe looks inside shadow roots; a planted image with no text
// inside a part proves it does, or the section fails.
if (runs('part')) {
  const store = {};
  const openPart = async (route, width, brand, lang, plant = false) => {
    const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 700 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(STUCK);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    started(`/part ${route} ${width}px brand ${brand} ${lang}${plant ? ' planted' : ''}`);
    await page.goto(`${BASE}/part/?route=${encodeURIComponent(route)}&brand=${brand}&lang=${lang}${plant ? '&plant' : ''}`);
    const drawn = await page
      .waitForFunction(() => document.body.hasAttribute('data-part-drawn') && (document.getElementById('part')?.shadowRoot?.querySelector('[data-ir-page]')?.childElementCount ?? 0) > 0)
      .then(() => true, () => false);
    // A page that never draws in a part is a failure that names it, not a crash of the gate.
    if (!drawn) fail('part', `${route}@${width}/${lang} brand ${brand}: the page was not drawn inside the part${errors.length > 0 ? `: ${errors.join('; ')}` : ''}`);
    await scrollAll(page);
    return { ctx, page, errors };
  };
  for (const route of ROUTES) for (const width of WIDTHS) for (const brand of BRANDS) for (const lang of LANGS) {
    const { ctx, page, errors } = await openPart(route, width, brand, lang);
    for (const error of errors) fail('part', `${route}@${width}/${lang} brand ${brand}: ${error}`);
    collect(store, await axe(page), { route, width, brand, lang, state: 'part' });
    await ctx.close();
  }
  dump('part', store);
  for (const e of Object.values(store)) if (e.kind === 'violations') fail('part', `${e.rule} (${e.impact}) brand ${e.brand} ${e.target} [${[...e.seen].slice(0, 3).join(', ')}] ${e.summary}`);
  const { ctx, page } = await openPart('/atoms', 1440, 'a', 'en', true);
  const planted = (await axe(page)).violations.some((v) => v.id === 'image-alt' && v.nodes.some((n) => JSON.stringify(n.target).includes('#part')));
  if (!planted) fail('part', 'the image with no text planted inside a shadow-root part was not found: the gate is not looking inside parts');
  await ctx.close();
  console.log('part done', Object.keys(store).length, planted ? 'planted fault found' : 'planted fault MISSED');
}
// ---------- every sample page in a brand that sets every optional setting (0129) ----------
// The page at /set/ is the part page, with brand A's stylesheet written with every optional setting set to something other
// than its default, so the gate sees each setting set and not only its default. It is brand A's, so a group that audits
// other brands only has nothing to do here.
if (runs('set')) {
  const store = {};
  if (BRANDS.includes('a')) {
    for (const route of ROUTES) for (const width of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 700 } });
      const page = await ctx.newPage();
      page.setDefaultTimeout(STUCK);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      started(`/set ${route} ${width}px`);
      await page.goto(`${BASE}/set/?route=${encodeURIComponent(route)}&brand=a&lang=en`);
      const drawn = await page
        .waitForFunction(() => document.body.hasAttribute('data-part-drawn') && (document.getElementById('part')?.shadowRoot?.querySelector('[data-ir-page]')?.childElementCount ?? 0) > 0)
        .then(() => true, () => false);
      if (!drawn) fail('set', `${route}@${width}: the page was not drawn with every setting set`);
      await scrollAll(page);
      for (const error of errors) fail('set', `${route}@${width}: ${error}`);
      collect(store, await axe(page), { route, width, brand: 'a', lang: 'en', state: 'set' });
      await ctx.close();
    }
  }
  dump('set', store);
  for (const e of Object.values(store)) if (e.kind === 'violations') fail('set', `${e.rule} (${e.impact}) ${e.target} [${[...e.seen].slice(0, 3).join(', ')}] ${e.summary}`);
  console.log('set done', Object.keys(store).length);
}
// ---------- 13. every atom keeps its control through a redraw (record 0053) ----------
// Each atom is drawn with what its card requires, then every attribute it watches is set to each value worth trying and
// taken off again, but for the settings its card says choose which element the control is (`remakes`). The control its card names (by tag, or `self`) must be the same element the whole time, so a behaviour
// that writes to it is never writing to an element that has gone. The list comes from `atoms.json`, written by run.ts.
if (runs('redraw')) {
  const atoms = JSON.parse(fs.readFileSync(`${IN}/atoms.json`, 'utf8'));
  const { ctx, page } = await open('/atoms', 1440);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const found = await page.evaluate(async (atoms) => {
    const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
    // The control is the first element of its tag the atom drew itself, not one inside a block it holds.
    const owner = (node, block) => { for (let at = node.parentElement; at !== null; at = at.parentElement) { if (at === block) return true; if (at.localName.startsWith('ir-')) return false; } return false; };
    const controlOf = (block, tag) => tag === 'self' ? block : [...block.querySelectorAll(tag)].find((node) => owner(node, block)) ?? null;
    // While words it needs are missing an atom draws nothing (`data-ir-missing`), so its control may be out. It must be the same one when it comes back.
    const kept = (block, tag, first) => { const now = controlOf(block, tag); return now === first || (now === null && block.dataset.irMissing !== undefined); };
    const box = document.createElement('div');
    box.dataset.irRedraw = '';
    document.body.append(box);
    const out = [];
    for (const atom of atoms) {
      const tag = `ir-${atom.name}`;
      const made = customElements.get(tag);
      if (made === undefined) { out.push(`${atom.name}: <${tag}> is not defined on the page`); continue; }
      if (atom.control === null) { out.push(`${atom.name}: its card names no control`); continue; }
      const block = document.createElement(tag);
      for (const name of atom.needed) block.setAttribute(name, (atom.values[name] ?? ['Words'])[0]);
      for (const slot of atom.slots) { const child = document.createElement('span'); child.dataset.irSlot = slot; child.textContent = 'Words'; block.append(child); }
      box.append(block);
      await frame();
      // An atom that needs one of its settings to draw (an image needs a picture name) is given each in turn until it draws.
      for (const name of Object.keys(atom.values)) { if (controlOf(block, atom.control) !== null) break; if (block.hasAttribute(name)) continue; block.setAttribute(name, atom.values[name][0]); if (controlOf(block, atom.control) === null) block.removeAttribute(name); }
      // A setting that chooses which element the control is (`remakes`, such as a heading's rank) is set to the value that draws the named one, and left alone after.
      for (const name of atom.remakes) for (const value of atom.values[name] ?? []) { if (controlOf(block, atom.control) !== null) break; block.setAttribute(name, value); }
      const first = controlOf(block, atom.control);
      if (first === null) { out.push(`${atom.name}: drew no <${atom.control}>`); block.remove(); continue; }
      const watched = made.observedAttributes ?? [];
      const broke = new Set();
      for (const name of watched.filter((one) => !atom.remakes.includes(one))) {
        const values = [...(atom.values[name] ?? ['true', 'false', 'compact', 'roomy', 'Words']), ''];
        const was = block.getAttribute(name);
        for (const value of [...values, null]) {
          if (value === null) block.removeAttribute(name); else block.setAttribute(name, value);
          if (!kept(block, atom.control, first)) broke.add(`${name}=${JSON.stringify(value)}`);
        }
        if (was !== null) block.setAttribute(name, was);
        await frame();
        if (controlOf(block, atom.control) !== first) broke.add(`${name} (a frame later)`);
      }
      if (broke.size > 0) out.push(`${atom.name}: its <${atom.control}> was replaced on ${[...broke].slice(0, 6).join(', ')}`);
      block.remove();
    }
    box.remove();
    return out;
  }, atoms);
  for (const text of found) fail('redraw', text);
  for (const error of errors) fail('redraw', `a page error while redrawing: ${error}`);
  await ctx.close();
  console.log('redraw done', atoms.length, 'atoms', found.length, 'replaced a control or named none');
}

// ---------- 14. every brand setting changed live, under its live name (#151) ----------
// In every brand, each setting the brand has is set to a new value on the element that carries the brand, under the name a
// page changes it by (the brand file's own name, or --ir-font-* for a font, record 0036). Every setting the page reads at rest,
// on screen or on paper, must change something it draws. One read only in a state the page is not in (under a pointer, open,
// another screen size) is counted, and written to live-<brand>.json, not failed. The list comes from `live.json`, by run.ts.
if (runs('live')) {
  const lists = JSON.parse(fs.readFileSync(`${IN}/live.json`, 'utf8'));
  // The settings are shared between this many pages, each in a context of its own and so its own process. CI asks for more
  // than one, since its machine runs nothing else. Every setting is tried on one page, on screen and then on paper.
  const PAGES = Math.max(1, Number(process.env.A11Y_LIVE_PAGES ?? 1) || 1);
  for (const brand of BRANDS) {
    const opened = [];
    for (let i = 0; i < PAGES; i += 1) {
      const one = await open('/atoms', 1440, brand);
      await settle(one.page);
      // Transitions end at once and animations hold still, so a change is read at its end and nothing moves on its own.
      await one.page.addStyleTag({ content: '*,*::before,*::after{transition-delay:-10000s!important;animation-play-state:paused!important}' });
      opened.push(one);
    }
    const shut = () => Promise.all(opened.map(({ ctx }) => ctx.close()));
    const media = (name) => Promise.all(opened.map(({ page }) => page.emulateMedia({ media: name })));
    // Dealt out in turn, so the slow ones, which stand together in the list, are shared. Put back in the list's order after.
    const sweep = async (list) => {
      const parts = await Promise.all(opened.map(({ page }, at) => sweepOn(page, list.filter((_, i) => i % PAGES === at))));
      if (parts.some((part) => !part.still)) return { still: false };
      const found = new Map(parts.flatMap((part) => part.out).map((r) => [r.name, r]));
      if (found.size !== list.length) throw new Error(`live: ${found.size} of ${list.length} settings were tried`);
      return { still: true, out: list.map((s) => found.get(s.name)), count: parts[0].count };
    };
    const sweepOn = (page, list) => page.evaluate(([brand, list]) => {
      const PROPS = ['color', 'rotate', 'background-color', 'background-image', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-left-radius', 'border-bottom-right-radius', 'box-shadow', 'outline-color', 'outline-width', 'outline-offset', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'letter-spacing', 'line-height', 'text-transform', 'text-decoration-color', 'text-decoration-thickness', 'text-underline-offset', 'padding-top', 'padding-left', 'row-gap', 'column-gap', 'width', 'height', 'min-height', 'max-width', 'max-height', 'inset-block-start', 'transition-duration', 'transition-timing-function', 'animation-duration', 'animation-timing-function', 'color-scheme', 'accent-color', 'opacity', 'fill', 'stroke', 'backdrop-filter', 'filter', 'translate', 'scale', 'aspect-ratio', 'display', 'caret-color', 'scrollbar-color', 'mask-image', 'grid-template-columns', 'flex-basis', 'min-width', 'stroke-width', 'mask-size', '-webkit-mask-size', 'mask-position', 'border-image-source', 'background-size', 'background-position', '-webkit-text-fill-color', 'font-variant-numeric', 'vertical-align', 'text-wrap'];
      const host = document.querySelector(`[data-brand="${brand}"]`);
      const all = [host, ...host.querySelectorAll('*')];
      const read = (e, pseudo) => { const s = getComputedStyle(e, pseudo); return PROPS.map((p) => s.getPropertyValue(p)).join('|'); };
      // Which settings the page reads now: every var() in a property of a rule (or a style attribute) in force on an element
      // of the brand, and every setting a setting read that way reads in turn. A setting read only under a pointer, while
      // open or on another screen size is not among them.
      const named = (text) => [...text.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
      const direct = new Set();
      const edges = new Map();
      // For each setting a rule's property reads straight: the rule and the property, so a rule another one wins over can be told.
      const readers = new Map();
      const take = (cssText, rule) => {
        for (const part of cssText.split(/;(?=\s*[-\w]+\s*:)/)) {
          const at = part.indexOf(':');
          if (at === -1) continue;
          const prop = part.slice(0, at).trim();
          const reads = named(part.slice(at + 1));
          if (prop.startsWith('--')) { const known = edges.get(prop) ?? new Set(); for (const r of reads) known.add(r); edges.set(prop, known); } else for (const r of reads) { direct.add(r); if (rule !== undefined) readers.set(r, [...(readers.get(r) ?? []), { rule, prop }]); }
        }
      };
      const inForce = (selector) => {
        const plain = selector.replace(/::?(before|after)\b/g, '');
        if (plain.includes('::')) return false;
        try { return all.some((e) => e.matches(plain)); } catch { return false; }
      };
      const walk = (rules, parent) => {
        for (const rule of rules) {
          if (rule instanceof CSSMediaRule) { if (matchMedia(rule.conditionText).matches) walk(rule.cssRules, parent); continue; }
          if (rule instanceof CSSStyleRule) {
            const selector = parent === undefined ? rule.selectorText : rule.selectorText.includes('&') ? rule.selectorText.replaceAll('&', `:is(${parent})`) : `:is(${parent}) ${rule.selectorText}`;
            if (inForce(selector)) take(rule.style.cssText, { rule, selector });
            if (rule.cssRules?.length > 0) walk(rule.cssRules, selector);
            continue;
          }
          if (typeof CSSStartingStyleRule !== 'undefined' && rule instanceof CSSStartingStyleRule) continue;
          // A container query cannot be asked whether it holds, so what it reads is not counted as read now.
          if (typeof CSSContainerRule !== 'undefined' && rule instanceof CSSContainerRule) continue;
          if (rule.cssRules !== undefined) walk(rule.cssRules, parent);
        }
      };
      for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch { /* a sheet from elsewhere */ } }
      for (const e of all) if (e.getAttribute('style')) take(e.getAttribute('style'));
      const readNow = new Set();
      const queue = [...direct];
      while (queue.length > 0) { const one = queue.pop(); if (readNow.has(one)) continue; readNow.add(one); for (const next of edges.get(one) ?? []) queue.push(next); }
      const drawn = () => all.map((e) => read(e) + read(e, '::before') + read(e, '::after'));
      const before = drawn();
      const again = drawn();
      if (again.some((v, i) => v !== before[i])) return { still: false };
      const out = [];
      for (const { name, live, tries } of list) {
        let changed = false;
        // A setting the page does not read now gets its first two values only: trying more could not show anything.
        for (const to of readNow.has(live) ? tries : tries.slice(0, 2)) {
          host.style.setProperty(live, to);
          for (let i = 0; i < all.length && !changed; i += 1) {
            const e = all[i];
            if (read(e) + read(e, '::before') + read(e, '::after') !== before[i]) changed = true;
          }
          host.style.removeProperty(live);
          if (changed) break;
        }
        // Read straight by rules that all lose to another rule (a heading given its own case wins over the rank's): not read now.
        let isRead = readNow.has(live);
        if (isRead && !changed && direct.has(live) && ![...edges.values()].some((reads) => reads.has(live))) {
          isRead = (readers.get(live) ?? []).some(({ rule: { rule, selector }, prop }) => {
            const plain = selector.replace(/::?(before|after)\b/g, '');
            const hit = all.filter((e) => { try { return e.matches(plain); } catch { return false; } });
            const was = hit.map((e) => getComputedStyle(e).getPropertyValue(prop));
            const value = rule.style.getPropertyValue(prop);
            const priority = rule.style.getPropertyPriority(prop);
            rule.style.removeProperty(prop);
            const wins = hit.some((e, i) => getComputedStyle(e).getPropertyValue(prop) !== was[i]);
            rule.style.setProperty(prop, value, priority);
            return wins;
          });
        }
        out.push({ name, live, changed, read: isRead });
      }
      return { still: true, out, count: all.length };
    }, [brand, list]);
    const screen = await sweep(lists[brand]);
    if (!screen.still) { fail('live', `brand ${brand}: /atoms does not hold still, so a change cannot be told apart`); await shut(); continue; }
    const unchanged = screen.out.filter((r) => !r.changed);
    await media('print');
    const paper = await sweep(lists[brand].filter((s) => unchanged.some((r) => r.name === s.name)));
    await media('screen');
    if (!paper.still) fail('live', `brand ${brand}: /atoms on paper does not hold still`);
    const onPaper = new Map((paper.out ?? []).map((r) => [r.name, r]));
    // A setting the page reads now, on screen or on paper, must change what it draws. One it does not read now is counted, not failed.
    const dead = unchanged.filter((r) => !onPaper.get(r.name)?.changed && (r.read || onPaper.get(r.name)?.read));
    const unread = unchanged.filter((r) => !onPaper.get(r.name)?.changed && !r.read && !onPaper.get(r.name)?.read);
    const seen = lists[brand].length - dead.length - unread.length;
    console.log(`live: brand ${brand}, ${screen.count} elements, ${lists[brand].length} settings: ${seen} change the page, ${dead.length} read but change nothing, ${unread.length} not read on /atoms at rest`);
    if (seen < lists[brand].length / 2) fail('live', `brand ${brand}: only ${seen} of ${lists[brand].length} settings were seen to change the page`);
    for (const r of dead) fail('live', `brand ${brand}: the page reads ${r.live}${r.live === r.name ? '' : ` (the brand file's ${r.name})`}, but setting it on the element that carries the brand changes nothing drawn on /atoms, whatever it is set to`);
    fs.writeFileSync(`${OUT}/live-${brand}.json`, JSON.stringify({ dead: dead.map((r) => r.live), unread: unread.map((r) => r.live) }, null, 1));
    await shut();
  }
  console.log('live done');
}
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.log(`\nWCAG 2.2 AA gate FAILED: ${failures.length} failure${failures.length === 1 ? '' : 's'}`);
  for (const f of failures.slice(0, 60)) console.log(` - [${f.section}] ${f.text}`);
  fs.writeFileSync(`${OUT}/failures.json`, JSON.stringify(failures, null, 1));
  process.exit(1);
}
console.log('\nWCAG 2.2 AA gate passed: 0 failures');
