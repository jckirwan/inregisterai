/**
 * Notices two contract layers for one contract on one page (0148). Each has a cache of its own, so a question both ask is
 * sent twice. They are not joined: each has its own client, state and visitor, and an answer must not pass between them.
 */
import type { Call } from '@inregister/definition';
import { stableText } from './cache.ts';

interface Asking {
  readonly keepAs: string;
  readonly calls: Readonly<Record<string, Call>>;
}

interface Layers {
  /** The layers that have asked the backend something and are not closed. */
  readonly asking: Set<Asking>;
  /** Said once for a page. */
  said: boolean;
  /** Said once for a page: signals come with no value. */
  bare?: boolean;
}

/** One list for the page, also when the page holds two copies of this code. */
const LAYERS = Symbol.for('inregister.contract-layers');

const layersHere = (): Layers => ((globalThis as Record<symbol, unknown>)[LAYERS] ??= { asking: new Set(), said: false }) as Layers;

/** Says, once for a page, that the site's own `follow` leaves out the value of a live key, so no signal can be told from another (0148). */
export function signalsAreBare(say: (reason: string) => void): void {
  if (typeof document === 'undefined') return;
  const layers = layersHere();
  if (layers.bare === true) return;
  layers.bare = true;
  say('The "follow" given to this contract layer calls "onSignal" with no value. The value says which version the data has, so without it a page asks again for a change it has already. Hand the key\'s new value on: onSignal(value).');
}

/**
 * Takes note that a layer asks the backend something, and says so when another for the same contract already did. A layer
 * that never asks is not counted, such as the spare one a framework makes while developing. Nor is one on a server, which
 * makes one for each request, or one the site gave another `keepAs`. Returns the way to take it off the list.
 */
export function layerAsks(one: Asking, say: (reason: string) => void): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const layers = layersHere();
  if (!layers.said && [...layers.asking].some(other => other.keepAs === one.keepAs && (other.calls === one.calls || stableText(other.calls) === stableText(one.calls)))) {
    layers.said = true;
    say('This page has two contract layers for one contract. Each has its own cache, so a call both ask is sent twice. Make one and share it, close the one you are done with, or give each its own "keepAs" when they are meant to be apart.');
  }
  layers.asking.add(one);
  return () => void layers.asking.delete(one);
}
