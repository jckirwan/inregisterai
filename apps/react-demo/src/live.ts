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

let lost = false;
let current: WebDefinition = built;
let currentText = asSent(built);
const listeners = new Set<() => void>();
const planListeners = new Set<(plan: string) => void>();
let planText: string | undefined;

/** The keys followed one by one, such as `changed:team.list:<hash>`, and what to do when each one's value changes. */
const signals = new Map<string, { last: string | undefined; listeners: Set<() => void> }>();
const reconnects = new Set<() => void>();

const following =
  REGISTRY === ''
    ? undefined
    : followRegistry(REGISTRY, {
    // The site shows what it was built with first, then takes every change its registry accepts as it lands.
    keys: ['definition', 'brands', 'plan'],
    onConnection: connected => {
      if (!connected) lost = true;
      else if (lost) {
        lost = false;
        // A signal may have been missed while the connection was down, so what is cached is marked old.
        for (const listener of reconnects) listener();
      }
    },
    onState: ({ key, value }) => {
      const signal = signals.get(key);
      if (signal !== undefined) {
        // The first value is where the count stands now. Only a change after it is news.
        const news = signal.last !== undefined && signal.last !== value;
        signal.last = value;
        if (news) for (const listener of signal.listeners) listener();
        return;
      }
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
      // Only the definition key holds a definition. A key the site no longer follows, such as a `changed:` key the cache
      // let go of when the registry's salt changed, can still deliver one last value; it must never be drawn as a page.
      if (key !== 'definition') return;
      if (value === currentText) return;
      current = JSON.parse(value) as WebDefinition;
      currentText = value;
      useDefinition(current);
      for (const listener of listeners) listener();
    },
  });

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

/** Follows a live key of the registry, such as a `changed:` key. Runs `onSignal` each time its value changes after the first. Returns the way to stop. */
export const followKey = (key: string, onSignal: () => void): (() => void) => {
  if (following === undefined) return () => undefined;
  let signal = signals.get(key);
  if (signal === undefined) {
    signal = { last: undefined, listeners: new Set() };
    signals.set(key, signal);
    following.subscribe([key]);
  }
  signal.listeners.add(onSignal);
  const mine = signal;
  return () => {
    mine.listeners.delete(onSignal);
    if (mine.listeners.size === 0 && signals.get(key) === mine) {
      signals.delete(key);
      following.unsubscribe([key]);
    }
  };
};

/** Hear the connection to the registry come back after it was lost. */
export const onReconnect = (listener: () => void): (() => void) => {
  reconnects.add(listener);
  return () => reconnects.delete(listener);
};
