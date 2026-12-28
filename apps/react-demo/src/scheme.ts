import { useEffect, useLayoutEffect, useState } from 'react';
import type { BrandId } from '../../../generated/contract/names.ts';

/** What a person can pick: what their device says, or one side held whatever it says (0130). */
export const SCHEMES = ['auto', 'light', 'dark'] as const;
export type Scheme = (typeof SCHEMES)[number];

type Side = 'light' | 'dark';

/**
 * The one side a brand always draws, or `undefined` when it draws both, read from the stylesheet the page is using. Both
 * sides go in before either is read, so the browser works out the page's styles once for the two answers (#418).
 */
function onlySideOf(brand: BrandId): Side | undefined {
  const probes = (['light', 'dark'] as const).map(held => {
    const probe = document.createElement('div');
    probe.hidden = true;
    probe.dataset['brand'] = brand;
    probe.dataset['colorScheme'] = held;
    return probe;
  });
  document.body.append(...probes);
  const [light, dark] = probes.map((probe): Side => (getComputedStyle(probe).getPropertyValue('--color-scheme').trim() === 'dark' ? 'dark' : 'light'));
  for (const probe of probes) probe.remove();
  return light === dark ? light : undefined;
}

/**
 * The one side a brand always draws, or `undefined` when it has both. A brand with no dark side looks the same for everyone,
 * so there is nothing to pick. The stylesheet answers, so a side a registry sends while the page is open counts too.
 */
export function useOnlySide(brand: BrandId): Side | undefined {
  const [only, setOnly] = useState<Side | undefined>(undefined);
  useLayoutEffect(() => {
    const read = (): void => setOnly(onlySideOf(brand));
    read();
    // In a slow first load the stylesheet may come after this. A live brand change says so with `ir-brand`, once for each.
    window.addEventListener('load', read);
    document.addEventListener('ir-brand', read);
    return () => {
      window.removeEventListener('load', read);
      document.removeEventListener('ir-brand', read);
    };
  }, [brand]);
  return only;
}

/** Holds the whole page to the picked side, on its root element. `auto` takes the hold away, so the device decides again. */
export function useHeldScheme(scheme: Scheme): void {
  useEffect(() => {
    if (scheme === 'auto') delete document.documentElement.dataset['colorScheme'];
    else document.documentElement.dataset['colorScheme'] = scheme;
  }, [scheme]);
}
