/**
 * Rules anchored on the document, and their `:host` twins (record 0051).
 *
 * A rule anchored on the document (`:root`, `html`, `body`, a `data-brand` on the page's root) never matches inside a shadow
 * root: none of them is an ancestor of anything in it. A part that draws in its own shadow root adopts the same sheets as the
 * page, so each such rule needs a twin anchored on the part's host. The twins come from a closed list of known anchors, and
 * the build refuses any other anchor rather than ship a rule that never matches in a part.
 *
 * The closed list:
 *
 * | Anchor | Twin |
 * |---|---|
 * | `:root`, `html`, `body` | `:host` |
 * | `[data-brand="x"]` | `:host([data-brand="x"])` |
 * | `:root:not([data-brand])` | `:host(:not([data-brand]))` |
 * | `:root:has(...)`, `html:has(...)`, `:root[data-ir-behind]`, `html[style*='--ir-bar-']`, `html[data-ir-fixed-top]`, `html[data-ir-fixed-bottom]` | none: the rule styles the document itself (its canvas, its scroll padding, a fixed bar's room), not a part |
 *
 * There is no dark-mode attribute in the product: a dark look is a brand of its own (with its `--color-scheme` setting), chosen
 * by `data-brand`, and `prefers-color-scheme` is a media query, which reaches into a shadow root as it is.
 */
import postcss from 'postcss';
import type { Rule } from 'postcss';

/** One selector's anchor, read from its start. */
type Anchor =
  | { readonly kind: 'none' }
  | { readonly kind: 'document-only' }
  | { readonly kind: 'twin'; readonly twin: string }
  | { readonly kind: 'host' }
  | { readonly kind: 'unknown'; readonly anchor: string };

/** The first compound selector: up to the first space or combinator that is not inside brackets or a string. */
function firstCompound(selector: string): [string, string] {
  let depth = 0;
  for (let index = 0; index < selector.length; index += 1) {
    const char = selector.charAt(index);
    if (char === '\\') {
      index += 1;
      continue;
    }
    if (char === '(' || char === '[') depth += 1;
    if (char === ')' || char === ']') depth -= 1;
    if (depth === 0 && /[\s>+~]/.test(char)) return [selector.slice(0, index), selector.slice(index)];
  }
  return [selector, ''];
}

function anchorOf(selector: string): Anchor {
  const trimmed = selector.trim();
  if (trimmed.startsWith(':host')) return { kind: 'host' };
  // A dark side's rules write their `:host` twins themselves, with the same conditions (0130).
  if (trimmed.includes('data-color-scheme')) return { kind: 'none' };
  const [compound, rest] = firstCompound(trimmed);
  const brand = /^\[data-brand(?:="[^"]*")?\]$/.exec(compound);
  if (brand !== null) return { kind: 'twin', twin: `:host(${compound})${rest}` };
  const root = /^(?::root|html|body)(?![\w-])/.exec(compound);
  if (root === null) return { kind: 'none' };
  const after = compound.slice(root[0].length);
  if (after === '') return { kind: 'twin', twin: `:host${rest}` };
  if (after === ':not([data-brand])') return { kind: 'twin', twin: `:host(:not([data-brand]))${rest}` };
  if (/^(?::has\(.*\)|\[style\*=(["'])--ir-bar-\1\]|\[data-ir-behind(?:="[^"]*")?\]|\[data-ir-fixed-(?:top|bottom)\])$/.test(after) && root[0] !== 'body') return { kind: 'document-only' };
  return { kind: 'unknown', anchor: compound };
}

/** Rules at the top of a sheet, or inside `@media`, `@supports` and `@layer`: not those nested in another rule. */
function topRules(root: postcss.Root): Rule[] {
  const out: Rule[] = [];
  root.walkRules(rule => {
    let parent = rule.parent;
    while (parent !== undefined && parent.type === 'atrule') parent = parent.parent;
    if (parent?.type === 'root') out.push(rule);
  });
  return out;
}

/** Adds the `:host` twin of each known anchor that lacks one, beside it in the same rule. */
export function withHostTwins(css: string): string {
  const root = postcss.parse(css);
  for (const rule of topRules(root)) {
    const selectors = rule.selectors.map(one => one.trim());
    const twins = selectors.flatMap(one => {
      const anchor = anchorOf(one);
      return anchor.kind === 'twin' && !selectors.includes(anchor.twin) ? [anchor.twin] : [];
    });
    if (twins.length > 0) rule.selectors = [...selectors, ...new Set(twins)];
  }
  return root.toString();
}

/**
 * What is wrong with a sheet a shadow-root part adopts: a document anchor outside the closed list, or a known anchor with
 * no `:host` twin in its rule. Empty when the sheet is fit for a part.
 */
export function anchorProblems(css: string, name = 'The stylesheet'): string[] {
  const out: string[] = [];
  for (const rule of topRules(postcss.parse(css))) {
    const selectors = rule.selectors.map(one => one.trim());
    for (const selector of selectors) {
      const anchor = anchorOf(selector);
      if (anchor.kind === 'unknown') out.push(`${name} has a rule anchored on the document with "${anchor.anchor}", which is not on the closed list (:root, html, body, [data-brand], :root:not([data-brand]), :root:has() and html:has()). It would never match inside a shadow-root part. Anchor it on a block's element instead.`);
      if (anchor.kind === 'twin' && !selectors.includes(anchor.twin)) out.push(`${name} has "${selector}" with no ":host" twin, so it would never match inside a shadow-root part. Run it through withHostTwins.`);
    }
  }
  return out;
}
