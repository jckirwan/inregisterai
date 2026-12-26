import { useEffect, useLayoutEffect, useState } from 'react';
import type { BrandId } from '../../../generated/contract/names.ts';
import { useLiveDefinition } from './live.ts';

/** What a person can pick: what their device says, or one side held whatever it says (0130). */
export const SCHEMES = ['auto', 'light', 'dark'] as const;
export type Scheme = (typeof SCHEMES)[number];

/** The side a brand draws when it is held to one, read from the stylesheet the page is using. */
function drawnAs(brand: BrandId, held: 'light' | 'dark'): 'light' | 'dark' {
  const probe = document.createElement('div');
  probe.hidden = true;
  probe.dataset['brand'] = brand;
  probe.dataset['colorScheme'] = held;
  document.body.append(probe);
  const scheme = getComputedStyle(probe).getPropertyValue('--color-scheme').trim();
  probe.remove();
  return scheme === 'dark' ? 'dark' : 'light';
}

/**
 * The one side a brand always draws, or `undefined` when it has both. A brand with no dark side looks the same for everyone,
 * so there is nothing to pick. The stylesheet answers, so a side a registry sends while the page is open counts too.
 */
export function useOnlySide(brand: BrandId): 'light' | 'dark' | undefined {
  const definition = useLiveDefinition();
  const [only, setOnly] = useState<'light' | 'dark' | undefined>(undefined);
  useLayoutEffect(() => {
    const read = (): void => {
      const light = drawnAs(brand, 'light');
      setOnly(light === drawnAs(brand, 'dark') ? light : undefined);
    };
    read();
    // In a slow first load the stylesheet may come after this. A live brand change says so with `ir-brand`.
    window.addEventListener('load', read);
    document.addEventListener('ir-brand', read);
    return () => {
      window.removeEventListener('load', read);
      document.removeEventListener('ir-brand', read);
    };
  }, [brand, definition]);
  return only;
}

/** Holds the whole page to the picked side, on its root element. `auto` takes the hold away, so the device decides again. */
export function useHeldScheme(scheme: Scheme): void {
  useEffect(() => {
    if (scheme === 'auto') delete document.documentElement.dataset['colorScheme'];
    else document.documentElement.dataset['colorScheme'] = scheme;
  }, [scheme]);
}
