import { definition as built, followDefinition, useDefinition } from '@inregister/web';
import type { LiveApp, WebDefinition } from '@inregister/web';
import { useSyncExternalStore } from 'react';
import { whatItIs } from './live-message.ts';
import { carriedByTheSite, nameOfBrands, withPictures } from './own-address.ts';

/**
 * The address of this site's registry service, set when the site is built. Left empty, the site is drawn from the files
 * it was built with, and its calls go to the stand-in backend on the same address as the site.
 */
export const REGISTRY: string = (process.env['INREGISTER_URL'] ?? '').replace(/\/+$/, '');

const CARRIED = (process.env['CARRIED_FILES'] ?? '').split(' ');
/** The origin the registry writes its font and picture files on. */
const FILES_AT = REGISTRY === '' ? '' : new URL(REGISTRY).origin;
const own = (text: string): string => carriedByTheSite(text, FILES_AT, CARRIED);

// `built` itself keeps the registry's addresses: its pieces are compared with the registry's by hash.
let current: WebDefinition = built;
/** Makes a definition the one that is drawn, by the page and by an atom that wakes outside a drawing. */
const draw = (definition: WebDefinition): void => {
  current = withPictures(definition, own);
  useDefinition(current);
};
draw(built);
const listeners = new Set<() => void>();
const appListeners = new Set<(app: LiveApp) => void>();
let app: LiveApp | undefined;
let lost = false;

/** The keys followed one by one, such as `changed:team.list:<hash>`, and what to do when each one's value changes. */
const signals = new Map<string, { last: string | undefined; listeners: Set<(value: string) => void> }>();
const reconnects = new Set<() => void>();

const following =
  REGISTRY === ''
    ? undefined
    : // The site shows what it was built with first, then takes every change its registry accepts as it lands. Only what
      // changed is fetched, and the last good definition is kept in this browser for when the registry is down (0124).
      followDefinition(REGISTRY, {
        built,
        onDefinition: definition => {
          draw(definition);
          for (const listener of listeners) listener();
        },
        onApp: next => {
          app = next;
          for (const listener of appListeners) listener(next);
        },
        onConnection: connected => {
          if (!connected) lost = true;
          else if (lost) {
            lost = false;
            // A signal may have been missed while the connection was down, so what is cached is marked old.
            for (const listener of reconnects) listener();
          }
        },
        onState: ({ key, value }) => {
          // What each kind of message does is decided in live-message.ts, where it is tested.
          const kind = whatItIs(key, followed => signals.has(followed));
          if (kind === 'signal') {
            const signal = signals.get(key);
            if (signal === undefined) return;
            // The first value is where the count stands now. Only a change after it is news.
            const news = signal.last !== undefined && signal.last !== value;
            signal.last = value;
            if (news) for (const listener of signal.listeners) listener(value);
            return;
          }
          if (kind !== 'brands') return;
          const css = own(value);
          let sheet = document.getElementById('ir-live-brands');
          if (sheet === null) {
            // The brands the page was built with, sent again as the connection opens. Put on the page they change nothing, and the
            // browser styles and lays out all of it anew, about 170 ms for a long page on a slow phone (issue 445).
            if (nameOfBrands(css) === process.env['BUILT_BRANDS']) return;
            sheet = Object.assign(document.createElement('style'), { id: 'ir-live-brands' });
            // The registry's newer copy of the brand stylesheet the page was built with, not a second one (0051).
            sheet.setAttribute('data-ir-live', '');
            document.head.append(sheet);
          }
          // `followDefinition` raises `ir-brand` once this is done, for what reads the brand in script, such as the theme
          // picker. Raising it here too would make each of them read, and the browser work out every style, twice (#418).
          sheet.textContent = css;
        },
      });

/** Hear the registry's app state: the contract and the plan, for `layer.setContract`. One already received is handed over at once. */
export const onLiveApp = (listener: (app: LiveApp) => void): (() => void) => {
  appListeners.add(listener);
  if (app !== undefined) listener(app);
  return () => appListeners.delete(listener);
};

/** Hear every newer definition the registry's pieces come to. Listeners run in the order they were added. */
export const onLiveDefinition = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const subscribe = onLiveDefinition;

/** The definition as it stands now. Outside React, for code that runs when something happens. */
export const liveDefinition = (): WebDefinition => current;

/** The definition as it stands now. A component that uses it is drawn again when the registry accepts a change. */
export const useLiveDefinition = (): WebDefinition => useSyncExternalStore(subscribe, liveDefinition, liveDefinition);

/** Follows a live key of the registry, such as a `changed:` key. Runs `onSignal` with its value each time it changes after the first. Returns the way to stop. */
export const followKey = (key: string, onSignal: (value: string) => void): (() => void) => {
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
