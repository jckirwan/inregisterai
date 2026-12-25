/**
 * Hears each change of the address, whoever makes it. The browser's Navigation API says each one, a router's `pushState` too.
 * A browser without it says Back and Forward, and a link press is heard a moment after the router has had it.
 * Each window is listened to once, however many blocks ask.
 */
const watched = new WeakMap<Window, Set<() => void>>();

/** Calls `changed` after each change of the address. Returns the way to stop. */
export function onAddress(window: Window | null, changed: () => void): () => void {
  if (window === null) return () => undefined;
  let found = watched.get(window);
  if (found === undefined) {
    const all = new Set<() => void>();
    watched.set(window, (found = all));
    const tell = (): void => all.forEach(one => one());
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    if (navigation !== undefined) navigation.addEventListener('currententrychange', tell);
    else {
      window.addEventListener('popstate', tell);
      window.addEventListener('click', () => window.setTimeout(tell, 0), true);
    }
  }
  const listeners = found;
  listeners.add(changed);
  return () => void listeners.delete(changed);
}
