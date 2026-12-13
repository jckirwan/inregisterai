/**
 * One blocks stylesheet per page, and parts in shadow roots (record 0051), in a real DOM (happy-dom). Run in its own process by
 * `stylesheet.test.ts`. It prints one JSON line with what it saw, so the test can check it. The CSS itself is held to a real
 * browser by `bun run frameworks` (`tools/frameworks/parts.ts`); here it is the lifecycle: who holds which sheet, and when.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'customElements', 'MutationObserver', 'CSSStyleSheet', 'ShadowRoot', 'AbortController'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const { installBlocksStylesheet, checkStylesheets, resetStylesheets, adoptInstalled } = await import('../../src/stylesheet.ts');
const { mountPart } = await import('../../src/part.ts');
const { RELEASE_VERSION } = await import('../../src/release.ts');

const sheet = (release: string, body = 'color: inherit'): string =>
  `@property --ir-tw-x { syntax: "<length>"; inherits: false; initial-value: 0px }\n@font-face { font-family: X; src: local(X) }\n:where(ir-text) { --ir-release: "${release}"; ${body} }`;
const WHOLE = sheet(RELEASE_VERSION);
const NARROW = sheet(RELEASE_VERSION, 'display: block');
const OLDER = sheet('0.6.0');
const BRANDS = ':root, :host { --ir-brands: "sample 1111"; }\n:root:not([data-brand]), :host(:not([data-brand])), [data-brand="a"], :host([data-brand="a"]) { --space-4: 1rem; }';
const OLDER_BRANDS = ':root, :host { --ir-brands: "sample 2222"; }\n[data-brand="a"] { --space-4: 3rem; }';

const KEY = Symbol.for('inregister.stylesheet');
const global = (): { installed: { blocks?: { sheet?: CSSStyleSheet } } } => Reflect.get(globalThis, KEY) as never;
const said: string[] = [];
console.warn = (message: unknown) => said.push(String(message));
const attempt = (run: () => unknown): string => {
  try {
    run();
    return 'ok';
  } catch (problem) {
    return problem instanceof Error ? problem.message : String(problem);
  }
};
const style = (css: string): HTMLStyleElement => {
  const element = document.createElement('style');
  element.textContent = css;
  document.head.append(element);
  return element;
};
const host = (): HTMLElement => document.body.appendChild(document.createElement('section'));
const fresh = (): void => {
  resetStylesheets();
  document.head.replaceChildren();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-brand');
  said.length = 0;
};

const seen: Record<string, unknown> = {};

// 1. Installed once: every caller gets the one sheet, held on the global object.
{
  fresh();
  const first = installBlocksStylesheet({ css: WHOLE, mode: 'development' });
  const second = installBlocksStylesheet({ css: WHOLE, mode: 'development' });
  const shared = global().installed.blocks?.sheet;
  seen['once'] = { adopted: document.adoptedStyleSheets.length, same: document.adoptedStyleSheets[0] === shared, onGlobal: shared !== undefined };
  first();
  seen['afterOne'] = document.adoptedStyleSheets.includes(shared as CSSStyleSheet);
  first();
  seen['disposeTwice'] = document.adoptedStyleSheets.includes(shared as CSSStyleSheet);
  second();
  seen['afterAll'] = document.adoptedStyleSheets.length;
}

// 2. A shadow part adopts the same object, and @property and @font-face go on the document.
{
  fresh();
  const page = installBlocksStylesheet({ css: WHOLE, brands: BRANDS, mode: 'development' });
  const a = mountPart(host(), { shadow: true, mode: 'development' });
  const b = mountPart(host(), { shadow: true, mode: 'development' });
  const rootA = (a.root.getRootNode() as ShadowRoot).adoptedStyleSheets;
  const rootB = (b.root.getRootNode() as ShadowRoot).adoptedStyleSheets;
  const shared = global().installed.blocks?.sheet;
  const pageWide = document.adoptedStyleSheets.filter(one => one !== shared && !rootA.includes(one));
  seen['shadow'] = {
    sameObject: rootA[0] === shared && rootB[0] === shared,
    brands: rootA.length === 2 && rootA[1] === rootB[1],
    pageWide: pageWide.length,
    rootIsInShadow: a.root.getRootNode() !== document,
  };
  a.dispose();
  seen['shadowAfterOne'] = { documentSheets: document.adoptedStyleSheets.length, bKeeps: (b.root.getRootNode() as ShadowRoot).adoptedStyleSheets[0] === shared };
  b.dispose();
  seen['shadowAfterAll'] = document.adoptedStyleSheets.length;
  page();
}

// 3. A part unloading never takes the shared sheet from the others.
{
  fresh();
  const a = mountPart(host(), { css: WHOLE, mode: 'development', draw: root => void root.append(document.createElement('ir-text')) });
  const b = mountPart(host(), { css: WHOLE, mode: 'development' });
  const shared = global().installed.blocks?.sheet;
  a.dispose();
  a.dispose();
  seen['partGone'] = { kept: document.adoptedStyleSheets.includes(shared as CSSStyleSheet), drawnGone: a.root.childElementCount, aborted: a.signal.aborted, bAlive: !b.signal.aborted };
  b.dispose();
}

// 4. A second copy, or another release, is refused in development and warned once in production.
{
  fresh();
  installBlocksStylesheet({ css: WHOLE, mode: 'development' });
  const copy = style(NARROW);
  seen['devSecondCopy'] = attempt(() => installBlocksStylesheet({ mode: 'development' }));
  copy.remove();
  const older = style(OLDER);
  seen['devOlder'] = attempt(() => installBlocksStylesheet({ mode: 'development' }));
  older.remove();
  seen['devOlderHandedIn'] = attempt(() => installBlocksStylesheet({ css: OLDER, mode: 'development' }));

  fresh();
  installBlocksStylesheet({ css: WHOLE, mode: 'production' });
  const olderCopy = style(OLDER);
  seen['prodOlder'] = attempt(() => installBlocksStylesheet({ mode: 'production' }));
  seen['prodOlder again'] = attempt(() => installBlocksStylesheet({ mode: 'production' }));
  seen['prodWarned'] = said.length;
  seen['prodWarning'] = said[0] ?? '';
  seen['prodSwitchedOff'] = olderCopy.sheet?.disabled ?? null;

  fresh();
  installBlocksStylesheet({ css: WHOLE, brands: BRANDS, mode: 'development' });
  style(OLDER_BRANDS);
  seen['devBrands'] = attempt(() => installBlocksStylesheet({ mode: 'development' }));

  fresh();
  seen['devSheetOfAnotherRelease'] = attempt(() => installBlocksStylesheet({ css: OLDER, mode: 'development' }));
}

// 5. A page that links its sheets itself is checked when a block meets it.
{
  fresh();
  style(WHOLE);
  style(NARROW);
  seen['checkTwo'] = attempt(() => checkStylesheets('development'));
  fresh();
  style(WHOLE);
  seen['checkOne'] = attempt(() => checkStylesheets('development'));
  fresh();
  style(OLDER);
  seen['checkOlder'] = attempt(() => checkStylesheets('development'));
  // The page's own linked sheet is the one shadow parts adopt, read once.
  fresh();
  const linked = style(WHOLE);
  linked.setAttribute('data-ir-stylesheet', '');
  const part = mountPart(host(), { shadow: true, mode: 'development' });
  seen['fromPage'] = { adopted: (part.root.getRootNode() as ShadowRoot).adoptedStyleSheets.length, documentKeepsLink: document.adoptedStyleSheets.filter(one => one === global().installed.blocks?.sheet).length };
  part.dispose();
  fresh();
  seen['nothing'] = attempt(() => installBlocksStylesheet({ mode: 'development' }));
  const shadowRoot = host().attachShadow({ mode: 'open' });
  seen['drawerFallback'] = adoptInstalled(shadowRoot, 'development');
}

// 6. Mounting is guarded, a waiting mount can be cancelled, and the brand is mirrored onto the host.
{
  fresh();
  const at = host();
  const one = mountPart(at, { shadow: true, css: WHOLE, mode: 'development' });
  const firstShadow = at.shadowRoot;
  seen['mountTwice'] = attempt(() => mountPart(at, { shadow: true, mode: 'development' }));
  one.dispose();
  const again = mountPart(at, { shadow: true, css: WHOLE, mode: 'development' });
  seen['remount'] = { sameShadow: again.root.getRootNode() === firstShadow, roots: at.shadowRoot?.childElementCount };
  again.dispose();

  fresh();
  let drew = 0;
  let send: (css: string) => void = () => undefined;
  const waiting = mountPart(host(), { shadow: true, css: new Promise<string>(resolve => (send = resolve)), mode: 'development', draw: () => void (drew += 1) });
  waiting.dispose();
  send(WHOLE);
  await waiting.ready;
  seen['cancelled'] = { drew, installed: global().installed.blocks !== undefined };

  fresh();
  document.documentElement.setAttribute('data-brand', 'b');
  const plain = host();
  const own = host();
  own.setAttribute('data-brand', 'c');
  const p = mountPart(plain, { shadow: true, css: WHOLE, mode: 'development' });
  const q = mountPart(own, { shadow: true, mode: 'development' });
  const mirrored = plain.getAttribute('data-brand');
  document.documentElement.setAttribute('data-brand', 'a');
  await new Promise(resolve => setTimeout(resolve, 0));
  seen['mirror'] = { mirrored, followed: plain.getAttribute('data-brand'), own: own.getAttribute('data-brand') };
  p.dispose();
  q.dispose();
  seen['mirrorGone'] = { plain: plain.getAttribute('data-brand'), own: own.getAttribute('data-brand') };
}

// 7. Where constructed sheets are missing, each root gets one <style>.
{
  fresh();
  Reflect.set(globalThis, 'CSSStyleSheet', undefined);
  const part = mountPart(host(), { shadow: true, css: WHOLE, mode: 'development' });
  const shadowRoot = part.root.getRootNode() as ShadowRoot;
  seen['fallback'] = { styles: shadowRoot.querySelectorAll('style[data-ir-installed]').length, pageWide: document.head.querySelectorAll('style[data-ir-installed="page-wide"]').length };
  part.dispose();
  seen['fallbackGone'] = { styles: shadowRoot.querySelectorAll('style').length, pageWide: document.head.querySelectorAll('style[data-ir-installed]').length };
}

console.log(JSON.stringify(seen));
