/**
 * Follows a registry's brand, and nothing else: a page's own screens then look as the brand says, with no atom on them
 * (0099).
 *
 * The sheet is a constructed one the document adopts, as in `stylesheet.ts`. It comes after every `<link>` and `<style>` in
 * the cascade, and a `style-src` with no inline allows it. Without constructed sheets it is one `<style>` element. A copy of
 * the brand stylesheet on the page wins over neither, however it was loaded (see `brand-copies.ts`).
 */
import { BRANDS_INDEX_KEY } from '@inregister/definition/pieces';
import { brandChanged } from './blocks/brand-watch.ts';
import { renewCopies, restoreCopies, watchSheets } from './brand-copies.ts';
import { BRAND_COPIES, LIVE_SHEET, layerRootSettings } from './brand-layer.ts';
import { brandParts } from './brand-parts.ts';
import { followRegistry } from './follow.ts';
import type { FollowOptions, Following } from './follow.ts';

/** The resolved value of a brand setting, such as `--color-action`, on the document root. */
export type ReadSetting = (setting: string) => string | undefined;

export interface FollowBrandOptions {
  /** Called after each change is applied, and at once when the page holds a change already. */
  readonly onBrand?: (read: ReadSetting) => void;
  /** For a project on a hosted registry: see `followRegistry`. The first caller for an address gives it for all of them. */
  readonly ticket?: FollowOptions['ticket'];
}

interface Followed {
  readonly listeners: Set<FollowBrandOptions>;
  applied: boolean;
  stop(): void;
}

/** Every sheet ends with its mark, so one that was cut short, or is no brand sheet, has none. */
const WHOLE = /\n:where\(:root, :host\) \{\n\s*--ir-brands: [^\n]*;\n\}\s*$/;

// A brand's fonts are written under another name, so Tailwind's `--font-*` does not take them.
const read: ReadSetting = setting =>
  getComputedStyle(document.documentElement).getPropertyValue(setting.replace(/^--font-/, '--ir-font-')).trim() || undefined;

function tell(one: FollowBrandOptions): void {
  try {
    one.onBrand?.(read);
  } catch (problem) {
    console.error(problem);
  }
}

const renewals = (): Set<() => void> => ((globalThis as { [BRAND_COPIES]?: Set<() => void> })[BRAND_COPIES] ??= new Set());

function start(url: string, ticket: FollowOptions['ticket']): Followed {
  let sheet: (CSSStyleSheet & { [LIVE_SHEET]?: true }) | undefined;
  let style: HTMLStyleElement | undefined;
  const held = new Map<CSSStyleRule, string>();
  let unwatch: (() => void) | undefined;
  const renew = (): void => {
    const live = sheet ?? style?.sheet;
    if (live) renewCopies(live, held);
  };
  const put = (css: string): void => {
    if (typeof CSSStyleSheet.prototype.replaceSync === 'function' && 'adoptedStyleSheets' in document) {
      sheet ??= Object.assign(new CSSStyleSheet(), { [LIVE_SHEET]: true as const });
      sheet.replaceSync(css);
      // Last, so it also wins over a sheet adopted since.
      document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter(one => one !== sheet), sheet];
      return;
    }
    style ??= document.createElement('style');
    style.setAttribute('data-ir-live', '');
    style.textContent = css;
    document.head.append(style);
  };
  const apply = (value: string): void => {
    if (!WHOLE.test(value)) return;
    put(layerRootSettings(value));
    renew();
    if (unwatch === undefined) {
      unwatch = watchSheets(renew);
      renewals().add(renew);
    }
    followed.applied = true;
    for (const one of followed.listeners) tell(one);
  };
  // In parts, so a change to one brand sends that brand (0135). A registry with no index gives the whole sheet as `brands`.
  const parts = brandParts({
    following: () => following,
    onSheet: css => {
      apply(css);
      brandChanged();
    },
    onNoIndex: () => following.subscribe(['brands']),
  });
  const following: Following = followRegistry(url, {
    keys: [BRANDS_INDEX_KEY],
    ...(ticket === undefined ? {} : { ticket }),
    onState: state => {
      if (!parts.take(state) && state.key === 'brands') apply(state.value);
    },
    onMissing: key => void parts.missing(key),
  });
  const followed: Followed = {
    listeners: new Set(),
    applied: false,
    stop() {
      following();
      unwatch?.();
      renewals().delete(renew);
      restoreCopies(held);
      if (sheet !== undefined) document.adoptedStyleSheets = document.adoptedStyleSheets.filter(one => one !== sheet);
      style?.remove();
    },
  };
  return followed;
}

/**
 * Follows the brand of the registry at `url`. Returns the way to stop, which takes the live look away again. Callers of one
 * address share one connection and one sheet. On a server it does nothing.
 */
export function followBrand(url: string, options: FollowBrandOptions = {}): () => void {
  if (typeof document === 'undefined' || url === '') return () => undefined;
  // On the page itself, so a module loaded again (hot reload) finds what is there.
  const held = globalThis as { [key: symbol]: unknown };
  const all = (held[Symbol.for('inregister.follow-brand')] ??= new Map()) as Map<string, Followed>;
  let followed = all.get(url);
  if (followed === undefined) {
    try {
      followed = start(url, options.ticket);
    } catch (problem) {
      console.error(`InRegisterAi: the brand at ${url} is not followed: ${problem instanceof Error ? problem.message : String(problem)}`);
      return () => undefined;
    }
    all.set(url, followed);
  }
  const mine = { ...options };
  followed.listeners.add(mine);
  if (followed.applied) tell(mine);
  return () => {
    if (!followed.listeners.delete(mine) || followed.listeners.size > 0) return;
    followed.stop();
    all.delete(url);
  };
}
