/**
 * One atoms stylesheet per page (record 0051).
 *
 * Every copy of the atoms' stylesheet uses the same class names (`ir:flex`) in the same cascade layer, so when a page made of
 * parts carries two copies, the copy that loaded last decides how every block looks, and nothing says so. Like the one runtime
 * of issue 125, a page has one atoms stylesheet, of one release:
 *
 * - **Installed once.** `installBlocksStylesheet` parses the sheet once per page into one `CSSStyleSheet`, held on the global
 *   object under `Symbol.for('inregister.stylesheet')`, beside the runtime's own list (`inregister.runtime.copies`). Every caller
 *   gets the same object: the document adopts it, and so does every shadow-root part. Where constructed sheets are missing, it
 *   falls back to one `<style>` element per root. It returns a disposer; the sheet stays while any root still uses it.
 * - **A second copy is refused in development and in CI, and warned in production.** Each sheet carries its release in a custom
 *   property (`--ir-release: "0.11.0"`, written by the release builder) and the brand stylesheet its own mark (`--ir-brands`).
 *   A second copy, a sheet of another release than the runtime, or a second runtime of another release throws a plain message
 *   with the fix in development; in production the message is a console warning, once, naming both releases, the second copy
 *   is switched off and the page keeps drawing.
 * - **Checked when a block first meets the page.** A page that links its sheet itself and never installs is still checked:
 *   `checkStylesheets` runs when a block connects and the page's list of sheets has changed since it last ran.
 * - **Rules a shadow root does not take** (`@property`, `@font-face`) are put on the document once, in a small sheet of their
 *   own, while any shadow-root part lives. Inside a shadow root they are ignored, and Tailwind's transforms, rings, shadows
 *   and gradients read registered properties.
 */
import { BRAND_COPIES, LIVE_SHEET } from './brand-layer.ts';
import { runtimeMode } from './mode.ts';
import type { RuntimeMode } from './mode.ts';
import { RELEASE_VERSION } from './release.ts';

/** `development` refuses a second copy by throwing; `production` warns once and keeps the page drawing. */
export type StylesheetMode = RuntimeMode;

/** Where a part draws: the page itself, or a shadow root. */
export type StylesheetRoot = Document | ShadowRoot;

export interface StylesheetOptions {
  /** The root that adopts the sheet. The document when left out. */
  readonly root?: StylesheetRoot;
  /**
   * The text of the release's `web/ir-atoms.css`. Left out, the sheet already installed is used, or else the one blocks
   * stylesheet the page links itself (marked `data-ir-stylesheet`, or the only one on the page).
   */
  readonly css?: string;
  /** The text of the site's brand stylesheet (`generated/web/brands.css`). Left out, as for `css`, marked `data-ir-brands`. */
  readonly brands?: string;
  /** Left out, it follows the bundler's `process.env.NODE_ENV`: `production` warns, anything else refuses. With none, it warns. */
  readonly mode?: StylesheetMode;
}

type Kind = 'blocks' | 'brands';

interface KindRule {
  /** The custom property each sheet of this kind carries, with its release or its fingerprint. */
  readonly property: string;
  readonly mark: RegExp;
  /** The attribute a page puts on its own `<link>` or `<style>` to say "this is the one". */
  readonly attribute: string;
  readonly name: string;
}

const KINDS: Readonly<Record<Kind, KindRule>> = {
  blocks: { property: '--ir-release', mark: /--ir-release:\s*"([^"]*)"/, attribute: 'data-ir-stylesheet', name: 'atoms stylesheet' },
  brands: { property: '--ir-brands', mark: /--ir-brands:\s*"([^"]*)"/, attribute: 'data-ir-brands', name: 'brand stylesheet' },
};

/** One installed sheet. */
interface Installed {
  readonly text: string;
  /** Its release (blocks) or fingerprint (brands), read from the text. */
  readonly mark: string;
  /** The one shared object. Missing where constructed sheets are not supported: each root then gets a `<style>`. */
  readonly sheet: CSSStyleSheet | undefined;
  /** The page's own `<link>` or `<style>` the text was read from, which keeps serving the document. */
  readonly source: CSSStyleSheet | undefined;
}

interface RootUse {
  count: number;
  /** `<style>` elements put in this root where constructed sheets are missing. */
  readonly styles: HTMLStyleElement[];
}

interface Shared {
  /** The release of the runtime that installed first. */
  readonly runtime: string;
  readonly installed: Partial<Record<Kind, Installed>>;
  readonly roots: Map<StylesheetRoot, RootUse>;
  /** `@property` and `@font-face` from the installed sheets, on the document while a shadow root uses them. */
  pageWide: CSSStyleSheet | HTMLStyleElement | undefined;
  /** Shadow roots that adopted the sheets, counted or kept for the life of the page (drawn by the page drawer). */
  shadowUses: number;
  keepPageWide: boolean;
  /** Messages already said in production, so each is said once. */
  readonly told: Set<string>;
  /** The page's sheets as last checked, so a block connecting does not walk them again for nothing. */
  checked: string;
}

const KEY = Symbol.for('inregister.stylesheet');

function shared(): Shared {
  const global = globalThis as Record<symbol, unknown>;
  return (global[KEY] ??= {
    runtime: RELEASE_VERSION,
    installed: {},
    roots: new Map(),
    pageWide: undefined,
    shadowUses: 0,
    keepPageWide: false,
    told: new Set(),
    checked: '',
  }) as Shared;
}

/** The mode a call runs in: the rule in `mode.ts`, which a taken id follows too (0053). */
export function stylesheetMode(asked?: StylesheetMode): StylesheetMode {
  return runtimeMode(asked);
}

const FIX = 'See "Pages made of parts" in docs/using-in-a-site.md.';

/** Refuses in development (throws) or warns once in production. */
function refuse(mode: StylesheetMode, message: string): void {
  if (mode === 'development') throw new Error(message);
  const state = shared();
  if (state.told.has(message)) return;
  state.told.add(message);
  console.warn(message);
}

function secondCopy(kind: Kind, seen: string, installed: string): string {
  if (kind === 'brands') {
    return [
      `InRegisterAi: a second brand stylesheet is on the page (${seen}, beside the installed ${installed}). Two copies hold the same brand names, so the copy loaded last decides each brand's settings for every part.`,
      'Fix: load the site\'s brands.css once, from one place. Two parts that need two brands choose them with data-brand on their own root, never with a second brand stylesheet.',
      FIX,
    ].join('\n');
  }
  const what =
    seen === installed
      ? `a second copy of the atoms stylesheet is on the page (release ${seen}, beside the installed copy of the same release)`
      : `a copy of the atoms stylesheet from another release is on the page (release ${seen}, beside the installed release ${installed})`;
  return [
    `InRegisterAi: ${what}. Every copy uses the same class names in the same layer, so the copy loaded last decides how blocks look, and nothing else says so.`,
    'Fix: build no atoms CSS into a part\'s own bundle. Install the release\'s web/ir-atoms.css once, with installBlocksStylesheet or mountPart, or link it once in the page\'s head with data-ir-stylesheet.',
    FIX,
  ].join('\n');
}

function otherRelease(sheet: string, runtime: string): string {
  return [
    `InRegisterAi: the atoms stylesheet is from release ${sheet}, and the runtime is from release ${runtime}. A sheet and a runtime of two releases do not match: a class may read another setting, or be missing.`,
    'Fix: load web/ir-atoms.css and the script from the same release. The release\'s web/manifest.json names both, each with its hash, so a cached old sheet cannot meet a new runtime.',
    FIX,
  ].join('\n');
}

function otherRuntime(first: string, second: string): string {
  return [
    `InRegisterAi: a runtime from release ${first} installed the atoms stylesheet, and a runtime from release ${second} is installing it again. A page has one runtime and one stylesheet, of one release.`,
    'Fix: every part on a page moves to a new release together. Until they all do, keep the page on the older release.',
    FIX,
  ].join('\n');
}

function noSheet(kind: Kind): string {
  return [
    `InRegisterAi: there is no ${KINDS[kind].name} to install. None is installed yet, none was handed in, and the page links none.`,
    kind === 'blocks'
      ? 'Fix: hand in the text of the release\'s web/ir-atoms.css as "css", or link it once in the page\'s head with data-ir-stylesheet.'
      : 'Fix: hand in the text of the site\'s brands.css as "brands", or link it once in the page\'s head with data-ir-brands.',
    FIX,
  ].join('\n');
}

/** The mark a stylesheet's text carries, if any. */
export function markOf(kind: Kind, text: string): string | undefined {
  return KINDS[kind].mark.exec(text)?.[1];
}

type Marks = Partial<Record<Kind, string>>;

/**
 * What a linked sheet was seen to carry, with how many rules it had then. A site's whole stylesheet has thousands of rules, and
 * looking at each held a slow phone for about 20 ms (issue 441), so one sheet is looked through once.
 */
const seenMarks = new WeakMap<CSSStyleSheet, { readonly rules: number; readonly marks: Marks }>();

/** The mark a sheet on the page carries. A sheet from another origin cannot be read, and has none. */
function sheetMark(kind: Kind, sheet: CSSStyleSheet): string | undefined {
  const owner = sheet.ownerNode;
  if (owner !== null && owner !== undefined && owner.nodeName === 'STYLE') return markOf(kind, owner.textContent ?? '');
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    return undefined;
  }
  // A sheet made in script can be given new rules and stay the same object, so only a linked one is remembered.
  const linked = owner?.nodeName === 'LINK';
  const before = linked ? seenMarks.get(sheet) : undefined;
  if (before !== undefined && before.rules === rules.length) return before.marks[kind];
  const marks: Marks = {};
  readMarks(rules, 0, marks);
  if (linked) seenMarks.set(sheet, { rules: rules.length, marks });
  return marks[kind];
}

/** Reads the first mark of each kind in one walk, and stops once both are found. A mark is on a rule of its own, in a layer or not. */
function readMarks(rules: CSSRuleList, depth: number, marks: Marks): void {
  for (let at = 0; at < rules.length; at += 1) {
    const rule = rules[at] as Partial<CSSStyleRule & CSSGroupingRule>;
    if (rule.style !== undefined) {
      for (const kind of ['blocks', 'brands'] as const) {
        if (marks[kind] !== undefined) continue;
        const value = rule.style.getPropertyValue(KINDS[kind].property).trim();
        if (value !== '') marks[kind] = value.replace(/^"|"$/g, '');
      }
    } else if (rule.cssRules !== undefined && depth < 4) readMarks(rule.cssRules, depth + 1, marks);
    if (marks.blocks !== undefined && marks.brands !== undefined) return;
  }
}

/** The text of a sheet the page links itself, read rule by rule. */
function sheetText(sheet: CSSStyleSheet): string | undefined {
  const owner = sheet.ownerNode;
  if (owner !== null && owner !== undefined && owner.nodeName === 'STYLE') return owner.textContent ?? '';
  try {
    return Array.from(sheet.cssRules, rule => rule.cssText).join('\n');
  } catch {
    return undefined;
  }
}

/** Every sheet on the page: linked, in a `<style>`, and adopted by the document. */
function pageSheets(): CSSStyleSheet[] {
  if (typeof document === 'undefined') return [];
  const linked = Array.from(document.styleSheets ?? []);
  const adopted = 'adoptedStyleSheets' in document ? Array.from(document.adoptedStyleSheets) : [];
  return [...linked, ...adopted];
}

function canConstruct(): boolean {
  return typeof CSSStyleSheet !== 'undefined' && typeof CSSStyleSheet.prototype.replaceSync === 'function' && typeof document !== 'undefined' && 'adoptedStyleSheets' in document;
}

function constructed(text: string): CSSStyleSheet | undefined {
  if (!canConstruct()) return undefined;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(text);
  return sheet;
}

/** The registry's newer brand, adopted by `followBrand`. */
const isLive = (sheet: CSSStyleSheet): boolean => LIVE_SHEET in sheet;

/** The sheets of a kind on the page that are not the installed one, and not switched off by the site. */
function strays(kind: Kind): { sheet: CSSStyleSheet; mark: string }[] {
  const installed = shared().installed[kind];
  const ours = new Set([installed?.sheet, installed?.source, shared().pageWide].filter(one => one !== undefined));
  const out: { sheet: CSSStyleSheet; mark: string }[] = [];
  for (const sheet of pageSheets()) {
    if (ours.has(sheet) || sheet.disabled || isLive(sheet)) continue;
    const owner = sheet.ownerNode as Element | null;
    // Put there by this runtime, or by a page following its registry live (0006): the registry's own newer copy of the same
    // sheet, laid over the one the page was built with until the next build. Neither is a part's copy.
    if (owner?.hasAttribute?.('data-ir-installed') === true || owner?.hasAttribute?.('data-ir-live') === true) continue;
    const mark = sheetMark(kind, sheet);
    if (mark !== undefined) out.push({ sheet, mark });
  }
  return out;
}

/** The page's own sheet of a kind, to read when none was handed in: the one marked with the attribute, or the only one. */
function pageSource(kind: Kind, mode: StylesheetMode): { sheet: CSSStyleSheet; text: string } | undefined {
  const found = strays(kind);
  if (found.length === 0) return undefined;
  const marked = found.filter(one => (one.sheet.ownerNode as Element | null)?.hasAttribute?.(KINDS[kind].attribute) === true);
  const chosen = marked[0] ?? (found.length === 1 ? found[0] : undefined);
  if (chosen === undefined) {
    const [first, second] = found;
    refuse(mode, secondCopy(kind, second?.mark ?? '', first?.mark ?? ''));
    return undefined;
  }
  const text = sheetText(chosen.sheet);
  return text === undefined ? undefined : { sheet: chosen.sheet, text };
}

/** Puts in the one sheet of a kind, or checks a second one handed in against it. Gives the installed sheet, if any. */
function ensure(kind: Kind, text: string | undefined, mode: StylesheetMode): Installed | undefined {
  const state = shared();
  const installed = state.installed[kind];
  if (installed !== undefined) {
    if (text !== undefined && text !== installed.text) {
      const seen = markOf(kind, text) ?? 'unmarked';
      refuse(mode, secondCopy(kind, seen, installed.mark));
    }
    return installed;
  }
  const source = text === undefined ? pageSource(kind, mode) : undefined;
  const chosen = text ?? source?.text;
  if (chosen === undefined) return undefined;
  const mark = markOf(kind, chosen) ?? 'unmarked';
  if (kind === 'blocks' && mark !== state.runtime) refuse(mode, otherRelease(mark, state.runtime));
  const made: Installed = { text: chosen, mark, sheet: constructed(chosen), source: source?.sheet };
  state.installed[kind] = made;
  return made;
}

/**
 * A second copy already on the page: refused in development, warned once in production. Production leaves the copy alone,
 * so a live part never goes blank: a stray sheet of a newer release may hold classes the shared one lacks (0051).
 */
function sweep(kind: Kind, mode: StylesheetMode): void {
  const installed = shared().installed[kind];
  if (installed === undefined) return;
  for (const stray of strays(kind)) refuse(mode, secondCopy(kind, stray.mark, installed.mark));
}

/** `@property` and `@font-face`: rules a shadow root's sheet does not take, which must be on the document. */
export function pageWideRules(text: string): string {
  return (text.match(/@(?:property|font-face)\b[^{]*\{[^{}]*\}/g) ?? []).join('\n');
}

function ensurePageWide(): void {
  const state = shared();
  if (state.pageWide !== undefined) return;
  const text = Object.values(state.installed)
    .map(one => pageWideRules(one?.text ?? ''))
    .filter(one => one !== '')
    .join('\n');
  if (text === '') return;
  const sheet = constructed(text);
  if (sheet !== undefined) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    state.pageWide = sheet;
    return;
  }
  const style = Object.assign(document.createElement('style'), { textContent: text });
  style.setAttribute('data-ir-installed', 'page-wide');
  document.head.append(style);
  state.pageWide = style;
}

function dropPageWide(): void {
  const state = shared();
  const pageWide = state.pageWide;
  if (pageWide === undefined || state.shadowUses > 0 || state.keepPageWide) return;
  if ('remove' in pageWide) pageWide.remove();
  else document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== pageWide);
  state.pageWide = undefined;
}

function isShadow(root: StylesheetRoot): root is ShadowRoot {
  return root.nodeType === 11 && 'host' in root;
}

/** Puts the installed sheets on a root, once. */
function adopt(root: StylesheetRoot, use: RootUse): void {
  const state = shared();
  for (const kind of ['blocks', 'brands'] as const) {
    const installed = state.installed[kind];
    if (installed === undefined) continue;
    // The document already has the page's own linked sheet.
    if (!isShadow(root) && installed.source !== undefined) continue;
    if (installed.sheet !== undefined) {
      // Before a live brand, which stays last so it keeps winning.
      const adopted = root.adoptedStyleSheets;
      if (!adopted.includes(installed.sheet)) root.adoptedStyleSheets = [...adopted.filter(one => !isLive(one)), installed.sheet, ...adopted.filter(isLive)];
      continue;
    }
    const style = Object.assign(document.createElement('style'), { textContent: installed.text });
    style.setAttribute('data-ir-installed', kind);
    (isShadow(root) ? root : root.head).append(style);
    use.styles.push(style);
  }
}

function unadopt(root: StylesheetRoot, use: RootUse): void {
  const ours = new Set(Object.values(shared().installed).map(one => one?.sheet));
  if ('adoptedStyleSheets' in root) root.adoptedStyleSheets = root.adoptedStyleSheets.filter(sheet => !ours.has(sheet));
  for (const style of use.styles.splice(0)) style.remove();
}

/**
 * Installs the atoms stylesheet (and, when given or linked, the brand stylesheet) on a root, once per page. Returns a
 * disposer, safe to call twice. The sheet stays while any root still uses it, so a part that unloads never takes the
 * shared sheet from the others.
 */
export function installBlocksStylesheet(options: StylesheetOptions = {}): () => void {
  const mode = stylesheetMode(options.mode);
  const state = shared();
  if (state.runtime !== RELEASE_VERSION) refuse(mode, otherRuntime(state.runtime, RELEASE_VERSION));
  const root = options.root ?? document;
  const blocks = ensure('blocks', options.css, mode);
  if (blocks === undefined) throw new Error(noSheet('blocks'));
  ensure('brands', options.brands, mode);
  sweep('blocks', mode);
  sweep('brands', mode);
  const use = state.roots.get(root) ?? { count: 0, styles: [] };
  if (use.count === 0) adopt(root, use);
  // A brand followed live gives a sheet put in by script its values too.
  for (const renew of (globalThis as { [BRAND_COPIES]?: Set<() => void> })[BRAND_COPIES] ?? []) renew();
  use.count += 1;
  state.roots.set(root, use);
  if (isShadow(root)) {
    state.shadowUses += 1;
    ensurePageWide();
  }
  state.checked = '';
  let done = false;
  return () => {
    if (done) return;
    done = true;
    use.count -= 1;
    if (isShadow(root)) {
      state.shadowUses -= 1;
      dropPageWide();
    }
    if (use.count > 0) return;
    unadopt(root, use);
    state.roots.delete(root);
    if (state.roots.size > 0 || state.keepPageWide) return;
    // The last part is gone: the page is as it was before the first install.
    delete state.installed.blocks;
    delete state.installed.brands;
    state.checked = '';
  };
}

/**
 * Whether a atoms stylesheet is installed, or the page links one the runtime can take: what a shadow-root part needs. Never
 * throws: a page whose sheets are wrong is told when a block connects (`checkStylesheets`).
 */
export function stylesheetReady(mode?: StylesheetMode): boolean {
  if (typeof document === 'undefined') return false;
  try {
    return ensure('blocks', undefined, stylesheetMode(mode)) !== undefined;
  } catch {
    return false;
  }
}

/**
 * Puts the installed sheets on a shadow root the page drawer made for a part (`"part": true` on a node), for the life of the
 * page. Gives false when nothing is installed and the page links no atoms stylesheet: the drawer then draws the part in the
 * light DOM, under the page's own sheet, the fallback record 0051 names.
 */
export function adoptInstalled(root: ShadowRoot, mode?: StylesheetMode): boolean {
  const state = shared();
  const asked = stylesheetMode(mode);
  if (ensure('blocks', undefined, asked) === undefined) return false;
  ensure('brands', undefined, asked);
  adopt(root, { count: 1, styles: [] });
  state.keepPageWide = true;
  ensurePageWide();
  return true;
}

/**
 * Checks the page's sheets: two copies of the blocks or brand stylesheet, or a atoms stylesheet of another release than the
 * runtime. Runs when a block connects, and walks the sheets again only when the page's list of sheets has changed.
 */
export function checkStylesheets(mode?: StylesheetMode): void {
  if (typeof document === 'undefined') return;
  const state = shared();
  const adopted = 'adoptedStyleSheets' in document ? document.adoptedStyleSheets.length : 0;
  const now = `${document.styleSheets?.length ?? 0} ${adopted}`;
  if (now === state.checked) return;
  state.checked = now;
  const asked = stylesheetMode(mode);
  for (const kind of ['blocks', 'brands'] as const) {
    if (state.installed[kind] !== undefined) {
      sweep(kind, asked);
      continue;
    }
    const found = strays(kind);
    if (found.length > 1) refuse(asked, secondCopy(kind, found[1]?.mark ?? '', found[0]?.mark ?? ''));
    const first = found[0];
    if (kind === 'blocks' && first !== undefined && first.mark !== state.runtime) refuse(asked, otherRelease(first.mark, state.runtime));
  }
}

/**
 * Waits until the whole stylesheets are in, on a page that `firstStyles` drew for its first paint (0144). What a page draws
 * later may use a class the first styles left out, so take the page over after this. On any other page there is nothing to
 * wait for. A sheet that could not be fetched is not waited for either.
 */
export function stylesReady(): Promise<void> {
  if (typeof document === 'undefined' || document.querySelector('link[data-ir-whole]') === null) return Promise.resolve();
  return new Promise(resolve => document.addEventListener('ir-styles', () => resolve(), { once: true }));
}

/** For tests: forgets every install, as a new page would. */
export function resetStylesheets(): void {
  const state = shared();
  for (const [root, use] of state.roots) unadopt(root, use);
  state.roots.clear();
  if (state.pageWide !== undefined) {
    state.shadowUses = 0;
    state.keepPageWide = false;
    dropPageWide();
  }
  delete state.installed.blocks;
  delete state.installed.brands;
  state.told.clear();
  state.checked = '';
}
