import { definition as built, followRegistry, keep, kept, keptKey, take, useDefinition, whyNotDrawable } from '@inregister/web';
import type { Keeper } from '@inregister/web';
import type { WebDefinition } from '@inregister/web';
import { useSyncExternalStore } from 'react';
import { asSent, whatItIs } from './live-message.ts';

/**
 * The address of this site's registry service, set when the site is built. Left empty, the site is drawn from the files
 * it was built with, and its calls go to the stand-in backend on the same address as the site.
 */
export const REGISTRY: string = (process.env['INREGISTER_URL'] ?? '').replace(/\/+$/, '');

/** Where this browser keeps the last definition it drew from this registry, so a reload while the registry is down still draws it. */
const keeper: Keeper | undefined = (() => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
})();
const keptAt = keptKey(REGISTRY, built.manifest.name);
/** Whether a definition from the registry (or kept from it) is drawn now. Until then the one built into the site is. */
let good = false;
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
      if (!connected) {
        lost = true;
        // The registry is down at first load: draw the last good definition kept here, rather than only the built one.
        fallBack();
      } else if (lost) {
        lost = false;
        // A signal may have been missed while the connection was down, so what is cached is marked old.
        for (const listener of reconnects) listener();
      }
    },
    onState: ({ key, value }) => {
      // What each kind of message does is decided in live-message.ts, where it is tested.
      const kind = whatItIs(key, value, { follows: followed => signals.has(followed), drawn: currentText });
      if (kind === 'signal') {
        const signal = signals.get(key);
        if (signal === undefined) return;
        // The first value is where the count stands now. Only a change after it is news.
        const news = signal.last !== undefined && signal.last !== value;
        signal.last = value;
        if (news) for (const listener of signal.listeners) listener();
        return;
      }
      if (kind === 'plan') {
        planText = value;
        for (const listener of planListeners) listener(value);
        return;
      }
      if (kind === 'brands') {
        let sheet = document.getElementById('ir-live-brands');
        if (sheet === null) {
          sheet = Object.assign(document.createElement('style'), { id: 'ir-live-brands' });
          // The registry's newer copy of the brand stylesheet the page was built with, not a second one (0051).
          sheet.setAttribute('data-ir-live', '');
          document.head.append(sheet);
        }
        sheet.textContent = value;
        return;
      }
      // The registry's first message is usually the very definition the site was built with. Drawing it again would
      // tear the page down and build it back the same, which shows as a flash. Only a real change is drawn. A value for a
      // key the site does not follow, such as a `changed:` key it just let go of, is never drawn as a page.
      if (kind !== 'definition') return;
      // Only a definition that can be drawn is swapped in. Otherwise the site keeps the one it draws, and says why once.
      const taken = take(value, whyNotDrawable);
      if ('cause' in taken) {
        console.error(`The registry at ${REGISTRY} sent a definition this site cannot draw: ${taken.cause}. Still drawing the last good definition.`);
        fallBack();
        return;
      }
      draw(taken.value, value);
    },
  });

/** Draws a definition and keeps it as the last good one. If drawing it throws, the one drawn before comes back. */
function draw(next: WebDefinition, text: string): void {
  const before = { definition: current, text: currentText };
  try {
    current = next;
    currentText = text;
    useDefinition(next);
    for (const listener of listeners) listener();
    good = true;
    keep(keeper, keptAt, text);
  } catch (problem) {
    console.error(`The registry at ${REGISTRY} sent a definition that failed to draw: ${problem instanceof Error ? problem.message : String(problem)}. Still drawing the last good definition.`);
    current = before.definition;
    currentText = before.text;
    useDefinition(current);
    for (const listener of listeners) listener();
  }
}

/** After a bad message, or a registry that never answered: the last good definition kept in this browser, when the site is not already drawing one. */
function fallBack(): void {
  if (good) return;
  const last = kept(keeper, keptAt, whyNotDrawable);
  if (last !== undefined && last.text !== currentText) draw(last.value, last.text);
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
