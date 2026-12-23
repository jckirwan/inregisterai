/**
 * `useQuery` and `useName` for a Vue 3 site, over the contract layer's own listening interface. The answer stays in the
 * contract's one cache: these hold a `shallowRef` to what the cache says now, never a copy. Put this file in your own code.
 */
import { computed, getCurrentInstance, getCurrentScope, inject, onMounted, onScopeDispose, shallowRef, toValue, watch } from 'vue';
import type { InjectionKey, MaybeRefOrGetter } from 'vue';

export interface Snapshot {
  readonly status: 'pending' | 'ready' | 'failed';
  readonly value?: unknown;
  readonly error?: string;
  readonly at?: number;
  readonly stale: boolean;
  readonly fetching: boolean;
  readonly retryAt?: number;
  readonly failures?: number;
}

export type Answer =
  | { readonly status: 'ready'; readonly value: unknown }
  | { readonly status: 'pending'; readonly owner: string }
  | { readonly status: 'absent'; readonly closest: readonly string[] }
  | { readonly status: 'error'; readonly owner: string; readonly reason: string; readonly at: number };

/** The part of the contract layer used here. The layer from `createContractLayer` fits it. */
export interface Layer {
  query(call: string, input?: unknown): { get(): Snapshot; subscribe(listener: () => void): () => void; refetch(): void };
  ask(name: string): Answer;
  need(name: string, why: string): Promise<unknown>;
  readonly state: { subscribe(listener: () => void): () => void };
  onReport(listener: () => void): () => void;
}

/** `app.provide(contractKey, layer)`, once, where the app is made. */
export const contractKey: InjectionKey<Layer> = Symbol('contract');

export function useContract(): Layer {
  const layer = inject(contractKey, null);
  if (layer === null) throw new Error('This needs the contract layer: call app.provide(contractKey, layer).');
  return layer;
}

/**
 * Runs `start` where listening is safe, and `stop` when the scope ends. A server draws once and never ends its scope, so
 * nothing starts there. In a component it starts at the mount, not while drawing.
 */
function whileAlive(start: () => () => void): void {
  if (getCurrentScope() === undefined) throw new Error('This needs a component or an effect scope, so that it can stop listening.');
  let stop: (() => void) | undefined;
  let gone = false;
  onScopeDispose(() => {
    gone = true;
    stop?.();
  });
  if (typeof window === 'undefined') return;
  const run = (): void => {
    if (!gone) stop = start();
  };
  const instance = getCurrentInstance();
  if (instance === null || instance.isMounted) run();
  else onMounted(run);
}

/** One call and its input. Pass a ref or a getter for the input, and a change asks again. */
export function useQuery(call: MaybeRefOrGetter<string>, input?: MaybeRefOrGetter<unknown>, layer: Layer = useContract()) {
  // As text, so a change deep inside a reactive input is seen, and the same content again is not a change.
  const question = computed(() => JSON.stringify({ call: toValue(call), input: toValue(input) }));
  // The cache gets its own copy of the input: editing a form must not edit a question already asked.
  const open = (text: string) => {
    const asked = JSON.parse(text) as { call: string; input?: unknown };
    return layer.query(asked.call, asked.input);
  };
  let handle = open(question.value);
  let stop: (() => void) | undefined;
  let listening = false;
  const snapshot = shallowRef<Snapshot>(handle.get());
  const read = (): void => {
    snapshot.value = handle.get();
  };
  const listen = (): void => {
    stop = handle.subscribe(read);
    read();
  };
  watch(question, text => {
    stop?.();
    handle = open(text);
    read();
    if (listening) listen();
  });
  whileAlive(() => {
    listening = true;
    listen();
    return () => {
      listening = false;
      stop?.();
    };
  });
  return {
    data: computed(() => snapshot.value.value),
    status: computed(() => snapshot.value.status),
    error: computed(() => snapshot.value.error),
    stale: computed(() => snapshot.value.stale),
    fetching: computed(() => snapshot.value.fetching),
    refetch: (): void => handle.refetch(),
  };
}

/** What is known of a name: ready, pending, absent or error. Its owner is activated at the mount, never while drawing. */
export function useName(name: MaybeRefOrGetter<string>, why = 'component', layer: Layer = useContract()) {
  const answer = shallowRef<Answer>(layer.ask(toValue(name)));
  // An answer is a fresh object each time it is asked for, so it is only taken when it says something else.
  const read = (): void => {
    const next = layer.ask(toValue(name));
    if (JSON.stringify(next) !== JSON.stringify(answer.value)) answer.value = next;
  };
  let listening = false;
  const need = (): void => void layer.need(toValue(name), why);
  watch(
    () => toValue(name),
    () => {
      read();
      if (listening) need();
    },
  );
  whileAlive(() => {
    listening = true;
    const stopState = layer.state.subscribe(read);
    const stopReports = layer.onReport(read);
    read();
    need();
    return () => {
      listening = false;
      stopState();
      stopReports();
    };
  });
  return answer;
}
