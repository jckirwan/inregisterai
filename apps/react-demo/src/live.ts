import { definition as built, followRegistry, useDefinition } from '@inregister/web';
import type { WebDefinition } from '@inregister/web';
import { useSyncExternalStore } from 'react';

/**
 * The address of this site's registry service, set when the site is built. Left empty, the site is drawn from the files
 * it was built with, and its calls go to the stand-in backend on the same address as the site.
 */
export const REGISTRY: string = (process.env['INREGISTER_URL'] ?? '').replace(/\/+$/, '');

let current: WebDefinition = built;
const listeners = new Set<() => void>();

if (REGISTRY !== '') {
  // The site shows what it was built with first, then takes every change its registry accepts as it lands.
  followRegistry(REGISTRY, {
    keys: ['definition', 'brands'],
    onState: ({ key, value }) => {
      if (key === 'brands') {
        let sheet = document.getElementById('ir-live-brands');
        if (sheet === null) {
          sheet = Object.assign(document.createElement('style'), { id: 'ir-live-brands' });
          document.head.append(sheet);
        }
        sheet.textContent = value;
        return;
      }
      current = JSON.parse(value) as WebDefinition;
      useDefinition(current);
      for (const listener of listeners) listener();
    },
  });
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The definition as it stands now. Outside React, for code that runs when something happens. */
export const liveDefinition = (): WebDefinition => current;

/** The definition as it stands now. A component that uses it is drawn again when the registry accepts a change. */
export const useLiveDefinition = (): WebDefinition => useSyncExternalStore(subscribe, liveDefinition);
