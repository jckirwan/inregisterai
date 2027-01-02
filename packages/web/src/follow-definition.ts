/**
 * Following a registry's definition in pieces (record 0124). The registry lists every piece with its hash under `index`.
 * A site holds what it was built with, fetches only the pieces that differ, and swaps only when every hash matches the
 * newest index, so what it draws is one version of the registry. It is built on `followRegistry`: one socket, one client.
 *
 * With no index (an older build or an older registry) it follows the whole `definition` and `plan` instead.
 *
 * The `brands` key is followed in parts too (record 0135), and `onState` is still handed the whole sheet as `brands`.
 */
import { assemble, BRANDS_INDEX_KEY, cutPieces, INDEX_KEY, PIECE_PREFIX, pieceKey } from '@inregister/definition/pieces';
import type { Piece, PieceIndex } from '@inregister/definition/pieces';
import type { Plan } from '@inregister/definition/plan';
import { brandChanged } from './blocks/brand-watch.ts';
import { brandParts } from './brand-parts.ts';
import { useDefinition } from './defaults.ts';
import type { WebContract, WebDefinition } from './definition.ts';
import { followRegistry } from './follow.ts';
import { helpersIn, loadHelpers } from './helpers.ts';
import type { FollowOptions, Following, RegistryState } from './follow.ts';
import { keep, kept, keptKey, take } from './last-good.ts';
import type { Drawable, Keeper } from './last-good.ts';
import { whyNotDrawable } from './render/drawable.ts';

/** The app state a registry holds: what `layer.setContract(contract, plan)` takes. The plan carries the registry's salt. */
export interface LiveApp {
  readonly contract: WebContract;
  readonly plan: Plan;
}

export interface FollowDefinitionOptions {
  /** What the site was built with: `web/definition.json`. For `only: 'app'`, its manifest, contract, plan and index are enough. */
  readonly built: WebDefinition | Pick<WebDefinition, 'manifest' | 'contract' | 'plan' | 'index'>;
  /** A newer definition was made the one in use (`useDefinition`). Draw again from it. Throwing puts the one before back. */
  readonly onDefinition?: (definition: WebDefinition) => void;
  /**
   * Called once, when the registry is first found to hold exactly what is drawn, so there is nothing to draw again. A
   * page that waits for the registry before it draws, such as one a server drew, draws on this or on `onDefinition`.
   */
  readonly onInStep?: () => void;
  /** Newer app state. Called before `onDefinition`, in the same turn. */
  readonly onApp?: (app: LiveApp) => void;
  /** `app` takes the app state and no definition, for a site that draws its own screens. */
  readonly only?: 'app';
  /** Other keys to follow on the same socket, handed to `onState`. Default `brands`, or none with `only: 'app'`. */
  readonly keys?: readonly string[];
  readonly onState?: (state: RegistryState) => void;
  readonly onConnection?: (connected: boolean) => void;
  /** See `followRegistry`. */
  readonly ticket?: FollowOptions['ticket'];
  readonly ticketWait?: number;
  /** Where the last good definition is kept across reloads. Default the browser's local storage. */
  readonly keeper?: Keeper;
  /** Says why a definition cannot be drawn. Default `whyNotDrawable`. */
  readonly drawable?: Drawable;
  /** The longest a set of pieces may take to be complete, in milliseconds. Default `PIECES_WAIT`. */
  readonly wait?: number;
}

/** The longest a set of pieces may take to be complete before the site connects again. */
const PIECES_WAIT = 15_000;
/** The most pieces asked for at once, and the most keys the registry lets one connection hold. */
const AT_A_TIME = 60;
const MOST_KEYS = 64;

type Pieces = Map<string, Piece>;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A definition's pieces, each with the hash its own `index` names it by. A definition with no index gives none. */
function piecesIn(definition: FollowDefinitionOptions['built']): Pieces {
  const hashes = definition.index?.pieces ?? {};
  return new Map(cutPieces(definition as unknown as Record<string, unknown>).flatMap(([name, value]) => (Object.hasOwn(hashes, name) ? [[name, { hash: hashes[name] as string, value }] as const] : [])));
}

/** The text the registry's `definition` key would have for this definition. */
const asSent = (definition: FollowDefinitionOptions['built']): string => {
  const { note: _note, index: _index, ...rest } = definition as WebDefinition & { readonly note?: unknown };
  return JSON.stringify(rest);
};

const browserKeeper = (): Keeper | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export function followDefinition(url: string, options: FollowDefinitionOptions): Following {
  const { built, onApp } = options;
  const whole = options.only !== 'app';
  const drawable = options.drawable ?? whyNotDrawable;
  const keeper = options.keeper ?? browserKeeper();
  const keptAt = keptKey(url, built.manifest.name);
  const mine = new Set(options.keys ?? (whole ? ['brands'] : []));
  const wait = options.wait ?? PIECES_WAIT;
  /** The whole definition is followed, and not the index: the build or the registry has none. */
  let byWhole = built.index === undefined;
  const WHOLE_KEYS = onApp === undefined ? ['definition'] : ['definition', 'plan'];

  /** What is drawn now, and the hashes of its pieces where they are known. */
  let drawn: { definition: FollowDefinitionOptions['built']; pieces: Pieces } = { definition: built, pieces: piecesIn(built) };
  let app: LiveApp = { contract: built.contract, plan: built.plan as Plan };
  /** Names the app state handed over last, so it is handed over again only when it or the salt differs. */
  let appKey = `${built.index?.pieces['app']}\n`;
  /** A definition from the registry, or kept from it, has been confirmed or drawn. */
  let good = false;
  /** The caller has been told what to draw: by `onDefinition`, or by `onInStep`. */
  let told = false;
  const inStep = (): void => {
    if (told || !whole) return;
    told = true;
    options.onInStep?.();
  };

  let latest: PieceIndex | undefined;
  /** The build's pieces, or the kept copy's when it matches the first index better. */
  let base: Pieces | undefined;
  const fetched: Pieces = new Map();
  /** The pieces asked for and not yet in step with the index. */
  const pending = new Set<string>();
  /** Pieces the registry said are not there, until the next index. */
  const gone = new Set<string>();
  let dropped: string | undefined;
  let connected = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let complained = false;
  let planText: string | undefined;

  const stopTimer = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };

  const wantedBy = (index: PieceIndex): [string, string][] => Object.entries(index.pieces).filter(([name]) => whole || name === 'app');
  const have = (name: string, hash: string): Piece | undefined => [fetched.get(name), base?.get(name), drawn.pieces.get(name)].find(piece => piece?.hash === hash);

  /** Hands over the app state and the definition in one turn, app state first. False, with the one before put back, when it throws. */
  const apply = (definition: WebDefinition | undefined, next: LiveApp, key: string): boolean => {
    const before = { app, definition: drawn.definition as WebDefinition };
    const newApp = onApp !== undefined && key !== appKey;
    try {
      if (newApp) onApp(next);
      if (definition !== undefined) {
        useDefinition(definition);
        told = true;
        options.onDefinition?.(definition);
      }
      app = next;
      appKey = key;
      return true;
    } catch (problem) {
      console.error(`InRegisterAi: the registry at ${url} sent a definition that failed to draw: ${problem instanceof Error ? problem.message : String(problem)}. Still drawing the last good definition.`);
      try {
        if (newApp) onApp(before.app);
        if (definition !== undefined) {
          useDefinition(before.definition);
          options.onDefinition?.(before.definition);
        }
      } catch {
        // What was drawn before drew once. There is nothing further back to go to.
      }
      return false;
    }
  };

  /** After a bad definition, or a registry that never answered: the kept one, when nothing from the registry is drawn. */
  const fallBack = (): void => {
    if (good || !whole) return;
    const last = kept(keeper, keptAt, drawable);
    if (last === undefined || asSent(last.value) === asSent(drawn.definition)) return;
    const next: LiveApp = { contract: last.value.contract, plan: last.value.plan as Plan };
    if (!apply(last.value, next, `${last.value.index?.pieces['app']}\n`)) return;
    drawn = { definition: last.value, pieces: piecesIn(last.value) };
    good = true;
  };

  const cannotDraw = (cause: string): void => {
    console.error(`InRegisterAi: the registry at ${url} sent a definition this site cannot draw: ${cause}. Still drawing the last good definition.`);
    fallBack();
  };

  /** Every piece of the newest index is here: it is put together, checked, drawn and kept. */
  const swap = (index: PieceIndex): void => {
    const wanted = wantedBy(index);
    const appPiece = have('app', index.pieces['app'] ?? '');
    const value = appPiece?.value as LiveApp | undefined;
    const next: LiveApp = value === undefined ? app : { contract: value.contract, plan: index.salt === undefined ? value.plan : { ...value.plan, salt: index.salt } };
    const key = `${appPiece?.hash}\n${index.salt ?? ''}`;
    const same = wanted.every(([name, hash]) => drawn.pieces.get(name)?.hash === hash) && (!whole || wanted.length === drawn.pieces.size);
    if (same || !whole) {
      if (apply(undefined, next, key)) {
        good = true;
        inStep();
      }
      return;
    }
    const signature = JSON.stringify(wanted);
    if (signature === dropped) return;
    const pieces: Pieces = new Map(wanted.map(([name, hash]) => [name, have(name, hash) as Piece]));
    const definition = { ...assemble(Object.fromEntries([...pieces].map(([name, piece]) => [name, piece.value]))), index: { pieces: Object.fromEntries(wanted) } } as unknown as WebDefinition;
    let cause: string | undefined;
    try {
      cause = drawable(definition);
    } catch {
      cause = 'the definition could not be read';
    }
    if (cause !== undefined) {
      dropped = signature;
      return cannotDraw(cause);
    }
    if (waitsForHelpers(definition, signature, compare)) return;
    if (!apply(definition, next, key)) {
      dropped = signature;
      return;
    }
    drawn = { definition, pieces };
    fetched.clear();
    good = true;
    keep(keeper, keptAt, JSON.stringify(definition));
  };

  /** How many keys are followed beside the pieces, under the registry's limit for one connection. */
  const others = (): number => 1 + mine.size + parts.pending;

  const letGo = (names: readonly string[]): void => {
    for (const name of names) pending.delete(name);
    following.unsubscribe(names.map(pieceKey));
  };

  /** Compares what is held with the newest index: asks for what is missing, and swaps when nothing is. */
  const compare = (): void => {
    if (byWhole || latest === undefined) return;
    const index = latest;
    const missing = wantedBy(index).filter(([name, hash]) => have(name, hash) === undefined).map(([name]) => name);
    const needed = new Set(missing);
    letGo([...pending].filter(name => !needed.has(name)));
    if (missing.length === 0) {
      stopTimer();
      complained = false;
      return swap(index);
    }
    if (connected) timer ??= setTimeout(late, wait);
    const room = Math.min(AT_A_TIME, MOST_KEYS - others()) - pending.size;
    const ask = missing.filter(name => !pending.has(name) && !gone.has(name)).slice(0, Math.max(0, room));
    for (const name of ask) pending.add(name);
    following.subscribe(ask.map(pieceKey));
  };

  /** What was waiting for the helpers' code last, so a definition waits for it once, whether or not it came. */
  let helped: string | undefined;
  /** Loads the helpers a new definition names (0284), so it is drawn whole. True while it waits, and then `again` is called. */
  const waitsForHelpers = (definition: unknown, name: string, again: () => void): boolean => {
    if (helped === name) return false;
    const coming = loadHelpers(helpersIn(definition));
    if (coming === undefined) return false;
    void coming.then(() => {
      helped = name;
      again();
    });
    return true;
  };

  const late = (): void => {
    timer = undefined;
    if (!complained) console.warn(`InRegisterAi: the pieces from ${url} were not complete within ${wait} ms. The site keeps what it draws and connects again.`);
    complained = true;
    letGo([...pending]);
    gone.clear();
    following.reconnect();
  };

  const read = (text: string): unknown => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      cannotDraw('the message is not valid JSON');
      return undefined;
    }
  };

  const onIndex = (text: string): void => {
    const value = read(text);
    if (!isRecord(value) || !isRecord(value['pieces'])) return;
    if (byWhole) {
      byWhole = false;
      following.unsubscribe(WHOLE_KEYS.filter(key => !mine.has(key)));
    }
    latest = value as unknown as PieceIndex;
    gone.clear();
    if (base === undefined) {
      const first = latest;
      const matches = (pieces: Pieces): number => wantedBy(first).filter(([name, hash]) => pieces.get(name)?.hash === hash).length;
      const own = piecesIn(built);
      // The kept copy is only read when the build is not already everything the index lists.
      const last = whole && matches(own) < wantedBy(first).length ? kept(keeper, keptAt, drawable) : undefined;
      const stored = last === undefined ? undefined : piecesIn(last.value);
      base = stored !== undefined && matches(stored) > matches(own) ? stored : own;
    }
    compare();
  };

  /** A key of the site's as the registry is asked for it: `brands` is asked for by its index. */
  const asked = (key: string): string => (key === 'brands' ? BRANDS_INDEX_KEY : key);
  const parts = brandParts({
    following: () => following,
    room: () => MOST_KEYS - 1 - mine.size - pending.size - parts.pending,
    onSheet: (value, version) => {
      options.onState?.({ key: 'brands', version, value });
      brandChanged();
    },
    // An older registry: the whole sheet, as before.
    onNoIndex: () => following.subscribe(['brands']),
  });

  const onPiece = (name: string, text: string): void => {
    const value = read(text);
    if (!isRecord(value) || typeof value['hash'] !== 'string') return;
    // One out of step with the index is held, never drawn. Its key stays followed until the two agree.
    fetched.set(name, { hash: value['hash'], value: value['value'] });
    if (latest?.pieces[name] !== value['hash']) return;
    if (pending.has(name)) letGo([name]);
    compare();
  };

  /** The whole definition, as a site followed it before there were pieces. */
  let wholeText: string | undefined;
  const onWhole = (text: string): void => {
    wholeText = text;
    if (!whole) {
      const value = read(text);
      if (!isRecord(value) || !isRecord(value['contract'])) return;
      const contract = value['contract'] as unknown as WebContract;
      apply(undefined, { contract, plan: planText === undefined ? (value['plan'] as Plan) : (JSON.parse(planText) as Plan) }, `${JSON.stringify(contract)}\n${planText ?? ''}`);
      return;
    }
    if (text === asSent(drawn.definition)) {
      good = true;
      inStep();
      return;
    }
    const taken = take(text, drawable);
    if ('cause' in taken) return cannotDraw(taken.cause);
    // A newer one may have come while this one waited.
    if (waitsForHelpers(taken.value, text, () => wholeText === text && byWhole && onWhole(text))) return;
    const { contract, plan } = taken.value;
    const next: LiveApp = { contract, plan: planText === undefined ? (plan as Plan) : (JSON.parse(planText) as Plan) };
    if (!apply(taken.value, next, `${JSON.stringify(contract)}\n${planText ?? ''}`)) return;
    drawn = { definition: taken.value, pieces: new Map() };
    good = true;
    keep(keeper, keptAt, text);
  };

  const onPlan = (text: string): void => {
    const value = read(text);
    if (!isRecord(value)) return;
    planText = text;
    apply(undefined, { contract: app.contract, plan: value as unknown as Plan }, `${JSON.stringify(app.contract)}\n${text}`);
  };

  const toWhole = (): void => {
    if (byWhole) return;
    byWhole = true;
    latest = undefined;
    base = undefined;
    stopTimer();
    letGo([...pending]);
    following.subscribe(WHOLE_KEYS);
  };

  const following: Following = followRegistry(url, {
    keys: [...(byWhole ? WHOLE_KEYS : [INDEX_KEY]), ...[...mine].map(asked)],
    ...(options.ticket === undefined ? {} : { ticket: options.ticket }),
    ...(options.ticketWait === undefined ? {} : { ticketWait: options.ticketWait }),
    onConnection: up => {
      connected = up;
      if (up) compare();
      else {
        stopTimer();
        fallBack();
      }
      options.onConnection?.(up);
    },
    onMissing: key => {
      if (parts.missing(key)) return;
      if (key === INDEX_KEY) return toWhole();
      if (!key.startsWith(PIECE_PREFIX)) return;
      const name = key.slice(PIECE_PREFIX.length);
      gone.add(name);
      letGo([name]);
      compare();
    },
    onState: state => {
      const { key, value } = state;
      // A part of the brands gave up a place, which pieces still to come may take.
      if (parts.take(state)) return timer === undefined ? undefined : compare();
      if (key === INDEX_KEY) return onIndex(value);
      if (key.startsWith(PIECE_PREFIX)) {
        onPiece(key.slice(PIECE_PREFIX.length), value);
        // A place a piece gave up may be one a part of the brands waits for.
        return parts.more();
      }
      if (byWhole && key === 'definition') onWhole(value);
      if (byWhole && key === 'plan') onPlan(value);
      if (mine.has(key)) options.onState?.(state);
    },
  });

  const stop = (): void => {
    stopTimer();
    following();
  };
  return Object.assign(stop, {
    subscribe(keys: readonly string[]) {
      for (const key of keys) mine.add(key);
      // The site's own keys come first: pieces give up their places, and are asked for again as others arrive.
      parts.release();
      letGo([...pending].slice(0, Math.max(0, others() + pending.size - MOST_KEYS)));
      following.subscribe(keys.map(asked));
      parts.more();
    },
    unsubscribe(keys: readonly string[]) {
      for (const key of keys) mine.delete(key);
      if (keys.includes('brands')) parts.stop();
      following.unsubscribe(keys);
    },
    reconnect: following.reconnect,
  });
}
