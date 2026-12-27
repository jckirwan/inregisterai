/**
 * The page's own copies of the brand stylesheet, given the values the registry sends (0099).
 *
 * The live sheet sits in the `inregister` layer. A copy written outside any layer, as `web/brands.css` is, would win over it,
 * so such a copy takes the new values where it stands. Its place in the cascade does not move: what a site's own styles
 * beat before, they beat still. A copy that is already in a layer is left alone, since the live sheet wins over it.
 */

const INSTALLED: unique symbol = Symbol.for('inregister.stylesheet') as never;

/** A block of settings: which one it is, and its rule. */
interface Block {
  readonly key: string;
  readonly rule: CSSStyleRule;
  /** The media queries it sits under, outermost first. */
  readonly media: readonly string[];
}

/** Before the key of a block of a brand's side (0130), which a newer sheet may bring or take away whole. */
const SIDE = 'side ';

/** Which block of settings a selector list is. A brand's names both forms of its gate, which a site's own rule does not. */
function blockKey(selectors: string): string | undefined {
  const list = selectors.split(',').map(one => one.trim());
  // A side's selectors are the product's alone: they name `data-color-scheme` beside a brand or the page behind it (0130).
  if (/data-color-scheme|^:where\(\[data-brand\]\)/.test(selectors) && /data-brand|data-ir-behind/.test(selectors)) return `${SIDE}${selectors}`;
  const brand = list.map(one => /^\[data-brand=("[^"]*")\]$/.exec(one)?.[1]).find(Boolean);
  if (brand !== undefined) return list.includes(`:host([data-brand=${brand}])`) ? brand : undefined;
  return list.length === 2 && list.includes(':root') && list.includes(':host') ? ':root' : undefined;
}

const rulesOf = (sheet: CSSStyleSheet): CSSRule[] => {
  try {
    return Array.from(sheet.cssRules);
  } catch {
    // Still loading, or from another origin without CORS.
    return [];
  }
};

/** The blocks of settings in some rules. `layers` also reads inside a layer, for the live sheet. */
function blocks(rules: readonly CSSRule[], layers: boolean, under: readonly string[] = []): Block[] {
  return rules.flatMap(rule => {
    if (rule instanceof CSSStyleRule) {
      // A more contrast side's rules are the product's alone, and a newer sheet may bring or take them away whole (0130).
      const contrast = under.some(one => one.includes('(prefers-contrast: more)')) && /data-brand|data-ir-behind/.test(rule.selectorText);
      const key = contrast ? `${SIDE}${rule.selectorText}` : blockKey(rule.selectorText);
      // A finger's tap size is written only by a brand that sets one, so a newer sheet may bring it or take it away whole.
      const whole = under.some(one => one.includes('(pointer: coarse)')) && !key?.startsWith(SIDE);
      return key === undefined ? [] : [{ key: `${under.map(one => `@${one} `).join('')}${whole ? SIDE : ''}${key}`, rule, media: under }];
    }
    if (rule instanceof CSSMediaRule) return blocks(Array.from(rule.cssRules), layers, [...under, rule.media.mediaText]);
    return layers && typeof CSSLayerBlockRule === 'function' && rule instanceof CSSLayerBlockRule ? blocks(Array.from(rule.cssRules), layers, under) : [];
  });
}

/** A sheet and every sheet it imports outside a layer. */
function unlayered(sheet: CSSStyleSheet): CSSStyleSheet[] {
  const imported = rulesOf(sheet).flatMap(rule => (rule instanceof CSSImportRule && rule.styleSheet !== null && (rule as { layerName?: string | null }).layerName == null ? unlayered(rule.styleSheet) : []));
  return [sheet, ...imported];
}

/** Every brand sheet ends with its mark, so only a sheet that holds one is a copy. */
const holdsMark = (rules: readonly CSSRule[]): boolean => rules.some(rule => rule instanceof CSSStyleRule && rule.style.getPropertyValue('--ir-brands') !== '');

/** Whether a rule of the copy is the live block of the same name, and not a short rule a site wrote over the same place. */
function same(copy: CSSStyleDeclaration, live: CSSStyleDeclaration): boolean {
  const names = Array.from(copy);
  return names.filter(name => live.getPropertyValue(name) !== '').length * 2 > names.length;
}

/** The rules of a newer side put at the end of a copy, by the record of what that follow holds. */
const added = new WeakMap<Map<CSSStyleRule, string>, Set<CSSRule>>();

/** Puts a side's rule the copy does not have at its end, under the same media queries. */
function addSide(sheet: CSSStyleSheet, block: Block, held: Map<CSSStyleRule, string>): void {
  const text = block.media.reduceRight((inner, media) => `@media ${media} {${inner}}`, block.rule.cssText);
  try {
    const rule = sheet.cssRules[sheet.insertRule(text, sheet.cssRules.length)];
    if (rule === undefined) return;
    const mine = added.get(held) ?? new Set<CSSRule>();
    added.set(held, mine.add(rule));
  } catch {
    // A sheet that cannot be written takes the side at the next build.
  }
}

/**
 * Gives each copy outside a layer the values of `live`. `held` keeps what each rule said first, so `restoreCopies` puts it
 * back.
 */
export function renewCopies(live: CSSStyleSheet, held: Map<CSSStyleRule, string>): void {
  const fresh = blocks(rulesOf(live), true);
  const wanted = new Map(fresh.map(block => [block.key, block.rule.style]));
  // A part in a shadow root adopts the installed brand sheet, which the document does not list (0051).
  const installed = (globalThis as { [INSTALLED]?: { installed: { brands?: { sheet?: CSSStyleSheet } } } })[INSTALLED]?.installed.brands?.sheet;
  const sheets = new Set([...Array.from(document.styleSheets), ...((document as { adoptedStyleSheets?: CSSStyleSheet[] }).adoptedStyleSheets ?? []), ...(installed === undefined ? [] : [installed])]);
  for (const sheet of sheets) {
    if (sheet === live || (sheet.ownerNode as Element | null)?.hasAttribute?.('data-ir-live') === true) continue;
    for (const one of unlayered(sheet)) {
      const rules = rulesOf(one);
      if (!holdsMark(rules)) continue;
      const own = blocks(rules, false);
      for (const { key, rule } of own) {
        let next = wanted.get(key);
        // A side the newer sheet no longer has stops saying anything.
        if (next === undefined && key.includes(SIDE)) next = document.createElement('div').style;
        else if (next === undefined || (!held.has(rule) && !same(rule.style, next))) continue;
        if (!held.has(rule)) held.set(rule, rule.style.cssText);
        for (const name of Array.from(rule.style)) if (next.getPropertyValue(name) === '') rule.style.removeProperty(name);
        for (const name of Array.from(next)) {
          const value = next.getPropertyValue(name);
          if (rule.style.getPropertyValue(name) !== value) rule.style.setProperty(name, value, next.getPropertyPriority(name));
        }
      }
      const has = new Set(own.map(block => block.key));
      // A copy whose settings are all in a layer loses to the live sheet as it is, and needs nothing added.
      for (const block of own.length === 0 ? [] : fresh) if (block.key.includes(SIDE) && !has.has(block.key)) addSide(one, block, held);
    }
  }
}

export function restoreCopies(held: Map<CSSStyleRule, string>): void {
  for (const [rule, said] of held) rule.style.cssText = said;
  held.clear();
  for (const rule of added.get(held) ?? []) {
    const sheet = rule.parentStyleSheet;
    const at = sheet === null ? -1 : Array.from(sheet.cssRules).indexOf(rule);
    if (at >= 0) sheet?.deleteRule(at);
  }
  added.delete(held);
}

/** Calls `again` when a stylesheet arrives on the page. Returns the way to stop. */
export function watchSheets(again: () => void): () => void {
  const isSheet = (node: Node): boolean => node.nodeName === 'STYLE' || (node.nodeName === 'LINK' && (node as HTMLLinkElement).rel === 'stylesheet');
  const loaded = (event: Event): void => void (event.target instanceof Node && isSheet(event.target) ? again() : undefined);
  // A `<style>` is read as soon as it is in, or its text is replaced; a `<link>` once it has loaded.
  const observer = new MutationObserver(changes => {
    if (changes.some(change => change.target.nodeName === 'STYLE' || Array.from(change.addedNodes).some(isSheet))) again();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('load', loaded, true);
  return () => {
    observer.disconnect();
    document.removeEventListener('load', loaded, true);
  };
}
