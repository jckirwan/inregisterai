import type { WebDefinition } from './definition.ts';
import { findPage } from './lookup.ts';

/**
 * Routes: which page an address shows, and when a click on a link can change page without a full reload.
 *
 * Nothing here changes the address or draws anything. An app does that with what these give back.
 */

type Pages = Pick<WebDefinition, 'entries'>;

/** The route for the path of an address: no slash at the end, except for the root. `/demo/team/` gives `/demo/team`. */
export function routeOf(pathname: string): string {
  const trimmed = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/**
 * The route a link leads to, when it leads to a page of this site. Anything else gives `undefined`,
 * and the browser should be left to follow the link itself.
 *
 * `href` is the link as written. `base` is the full address of the page the link is on.
 */
export function inSiteRoute(source: Pages, href: string, base: string): string | undefined {
  let target: URL;
  let from: URL;
  try {
    from = new URL(base);
    target = new URL(href, from);
  } catch {
    return undefined;
  }
  if (target.origin !== from.origin) return undefined;
  const route = routeOf(target.pathname);
  return findPage(source, { route }) === undefined ? undefined : route;
}

/**
 * The route to go to for a click, when the click was a plain press on an in-site link.
 * A click with a modifier key, a click with another mouse button, and a link that opens elsewhere all give `undefined`.
 */
export function clickedRoute(source: Pages, event: MouseEvent): string | undefined {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return undefined;
  if (!(event.target instanceof Element)) return undefined;
  const link = event.target.closest('a[href]');
  if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download')) return undefined;
  if (link.target !== '' && link.target !== '_self') return undefined;
  return inSiteRoute(source, link.getAttribute('href') ?? '', link.ownerDocument.location.href);
}
