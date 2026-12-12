import { definition as built, followRegistry, useDefinition } from '@inregister/web';
import type { WebDefinition } from '@inregister/web';
import { useSyncExternalStore } from 'react';

/**
 * The address of this site's registry service, set when the site is built. Left empty, the site is drawn from the files
 * it was built with, and its calls go to the stand-in backend on the same address as the site.
 */
export const REGISTRY: string = (process.env['INREGISTER_URL'] ?? '').replace(/\/+$/, '');

/**
 * A definition as the registry sends it: the same JSON, without the note the generator writes at the top of its file.
 * Comparing these texts tells a copy that matches what is drawn from a real change, without walking either one.
 */
const asSent = (definition: WebDefinition): string => {
  const { note: _note, ...rest } = definition as WebDefinition & { readonly note?: unknown };
  return JSON.stringify(rest);
};

let current: WebDefinition = built;
let currentText = asSent(built);
const listeners = new Set<() => void>();
const planListeners = new Set<(plan: string) => void>();
let planText: string | undefined;

if (REGISTRY !== '') {
  // The site shows what it was built with first, then takes every change its registry accepts as it lands.
  followRegistry(REGISTRY, {
    keys: ['definition', 'brands', 'plan'],
    onState: ({ key, value }) => {
      if (key === 'plan') {
        planText = value;
        for (const listener of planListeners) listener(value);
        return;
      }
      if (key === 'brands') {
        let sheet = document.getElementById('ir-live-brands');
        if (sheet === null) {
          sheet = Object.assign(document.createElement('style'), { id: 'ir-live-brands' });
          document.head.append(sheet);
        }
        sheet.textContent = value;
        return;
      }
      // The registry's first message is usually the very definition the site was built with. Drawing it again would
      // tear the page down and build it back the same, which shows as a flash. Only a real change is drawn.
      if (value === currentText) return;
      current = JSON.parse(value) as WebDefinition;
      currentText = value;
      useDefinition(current);
      for (const listener of listeners) listener();
    },
  });
}

/** Hear the registry's plan (which owner of state each name belongs to, and what each page activates) as JSON text. A plan already received is handed over at once. */
export const onLivePlan = (listener: (plan: string) => void): (() => void) => {
  planListeners.add(listener);
  if (planText !== undefined) listener(planText);
  return () => planListeners.delete(listener);
};

/** Hear every definition the registry sends that differs from the one drawn. Listeners run in the order they were added. */
export const onLiveDefinition = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const subscribe = onLiveDefinition;

/** The definition as it stands now. Outside React, for code that runs when something happens. */
export const liveDefinition = (): WebDefinition => current;

/** The definition as it stands now. A component that uses it is drawn again when the registry accepts a change. */
export const useLiveDefinition = (): WebDefinition => useSyncExternalStore(subscribe, liveDefinition);
