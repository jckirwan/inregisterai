import { findPage, routeOf } from '@inregister/web';
import { useLiveDefinition } from './live.ts';
import { useSyncExternalStore } from 'react';

/** The browser tells us about Back and Forward with this event. `navigate` raises it too, so there is one thing to listen to. */
const MOVED = 'popstate';

const subscribe = (listener: () => void): (() => void) => {
  window.addEventListener(MOVED, listener);
  return () => window.removeEventListener(MOVED, listener);
};

const currentRoute = (): string => routeOf(window.location.pathname);

/** Goes to another page of the site without a full reload. The address changes, so Back, Forward and reload all work. */
export const navigate = (route: string): void => {
  if (route === currentRoute()) return;
  window.history.pushState(null, '', route);
  window.dispatchEvent(new PopStateEvent(MOVED));
  window.scrollTo(0, 0);
};

/**
 * The route of the page to show, read from the address with the browser's own history. No router library.
 * `built` is the route the build draws for, where there is no address to read.
 * An address that is not a page of the definition shows the root page.
 */
export const useRoute = (built?: string): string => {
  const route = useSyncExternalStore(subscribe, currentRoute, () => built ?? currentRoute());
  const definition = useLiveDefinition();
  return findPage(definition, { route }) === undefined ? '/' : route;
};
