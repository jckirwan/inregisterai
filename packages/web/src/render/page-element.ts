import { ownValue } from '../own.ts';
import type { ContractLayer } from '../contract/layer.ts';
import { defaultDefinition } from '../defaults.ts';
import type { WebDefinition, WebPageCard } from '../definition.ts';
import { findPage } from '../lookup.ts';
import type { ContractState } from '../contract/store.ts';
import { drawPage, forgetPage, keepTyped, restoreTyped } from './render-page.ts';
import { pageFingerprint } from './uses.ts';
import type { ActionRequest, DrawnPage, Typed } from './render-page.ts';
import type { CallStatus } from './bindings.ts';
import { markAtom } from '../atoms.ts';
import { inputOf } from '../contract/input.ts';
import { stableText } from '../contract/cache.ts';
import type { QuerySnapshot } from '../contract/cache.ts';

/** What `ir-page` has of a page's data so far: each answer that came, and where each call is. */
interface Loaded {
  readonly page: string;
  data: Readonly<Record<string, unknown>>;
  status: Readonly<Record<string, CallStatus>>;
  /** What is followed for each name, by the input it was asked with (0088). */
  readonly watching: Map<string, { readonly key: string; readonly stop: () => void }>;
}

/** What `ir-data` carries, once for each call on the page's card as it answers or fails. */
export interface DataDetail {
  /** The name the page gave the data, as in `data.<name>` and `status.<name>`. */
  readonly name: string;
  /** The call it came from. */
  readonly call: string;
  readonly status: 'ready' | 'error';
  /** Why it failed, when it did. */
  readonly reason?: string;
}

type PageData = NonNullable<WebPageCard['data']>[string];

/**
 * `ir-page`: draws a page from the definition.
 *
 * Attributes: `page` (a page name) or `route`, and `lang`. Changing `lang` is all it takes to
 * change language. The element sets its own `dir` to match.
 * Properties: `contract` (a contract layer, used for data, actions and shared state), or `data` handed in directly,
 * `content` (the page's content, when the app fetched it from a content system) and `definition`.
 * When shared state the page reads changes, only the places that read it are brought up to date. The page is not drawn again.
 * It also raises `ir-action` for every action a block asks for, so a host app can listen instead.
 *
 * The page is drawn at once, before its calls answer. A part that reads `data.<name>` fills in when that call answers, and
 * the page can read where each call is as `status.<name>`: `pending`, `ready` or `error`, to draw a busy part while it waits
 * and a message from its words when it fails. A failed call ends its wait: it never leaves a part busy. Each call that
 * answers or fails raises `ir-data` (see `DataDetail`), and a failure is also said on the console, naming the call.
 *
 * A call's input may be bound to shared state (0088). The call is asked again when that state changes. The last answer stays
 * shown while the next is on its way (`status.<name>` is `pending`) and when it fails (`error`), and only the answer to the
 * newest question is shown.
 */
/** How long what a visitor typed is kept after their session ran out, for them to have back when they sign in again. */
export const TYPED_KEEP = 15 * 60_000;

export class IrPage extends HTMLElement {
  static readonly observedAttributes = ['page', 'route', 'lang'] as const;

  #contract: ContractLayer | undefined;
  #data: Readonly<Record<string, unknown>> | undefined;
  #content: unknown;
  #definition: WebDefinition | undefined;
  #queued = false;
  #drawing = false;
  /** The data the contract layer has given so far for a page, kept so a redraw for new content asks for nothing. */
  #loaded: Loaded | undefined;
  /**
   * What was loaded before the data was asked for again. The same page starts from it, so a new definition from the
   * registry does not show a busy part where an answer was already shown. Each call is still asked again.
   */
  #before: Loaded | undefined;
  /** True while new shared state is being taken into the calls, so the page is walked once for both. */
  #taking = false;
  /** The shared state the last drawing used. */
  #shown: ContractState | undefined;
  #unfollow: (() => void) | undefined;
  /** The page as drawn, which keeps itself up to date with shared state. */
  #drawn: DrawnPage | undefined;
  /**
   * What the visitor had typed on a page whose session ran out (0060), kept in memory while the sign-in step is shown in its
   * place, and given back to the same fields when they sign in again. A sign-out by choice drops it.
   */
  #typed: { readonly page: string; readonly typed: Typed; readonly subject: string; readonly at: number } | undefined;
  /** The visitor's status the last drawing used. */
  #visitorShown: string | undefined;
  /** How many visitors had left when the page was last looked at (0075), and whose it last drew. */
  #left = 0;
  #who: string | undefined;
  /** Fields a person has typed in or changed while words are kept aside: what they hold now is newer. */
  #touched = new WeakSet<EventTarget>();
  readonly #typing = (event: Event): void => {
    const field = event.composedPath()[0];
    if (this.#typed !== undefined && field !== undefined) this.#touched.add(field);
  };
  constructor() {
    super();
    this.addEventListener('input', this.#typing, true);
    this.addEventListener('change', this.#typing, true);
  }
  /** True while this element said it is busy, waiting to hear who is signed in. Only then does it take `aria-busy` away. */
  #busy = false;

  get contract(): ContractLayer | undefined {
    return this.#contract;
  }

  set contract(next: ContractLayer | undefined) {
    this.#contract = next;
    this.#left = next?.visitor.left() ?? 0;
    this.#stopWatching();
    this.#loaded = undefined;
    this.#follow();
    this.#queue();
  }

  get data(): Readonly<Record<string, unknown>> | undefined {
    return this.#data;
  }

  set data(next: Readonly<Record<string, unknown>> | undefined) {
    this.#data = next;
    this.#queue();
  }

  /** The page's content, handed in by the app. It is checked against the shape on the page's card when the page is drawn. */
  get content(): unknown {
    return this.#content;
  }

  set content(next: unknown) {
    this.#content = next;
    this.#queue(false);
  }

  get definition(): WebDefinition {
    return this.#definition ?? defaultDefinition();
  }

  set definition(next: WebDefinition) {
    // With no definition of its own before, there may be no default to read either. Then there is nothing to compare with,
    // and drawing again is safe: the runtime brings the page up to date in place.
    const before = this.#definition === undefined ? undefined : this.#fingerprint();
    this.#definition = next;
    // A change to some other page, or to words this page does not use, is not a reason to draw this page again.
    const after = this.#fingerprint();
    if (before !== undefined && before === after && this.#drawn !== undefined) return;
    this.#queue();
  }

  #fingerprint(): string | undefined {
    const language = this.getAttribute('lang');
    return pageFingerprint(this.definition, {
      page: this.getAttribute('page') ?? undefined,
      route: this.getAttribute('route') ?? undefined,
      language: language ?? undefined,
    });
  }

  connectedCallback(): void {
    markAtom(this);
    this.#follow();
    this.#queue();
  }

  disconnectedCallback(): void {
    this.#follow();
    // Nothing is followed for a page that is not there. It is asked for again when it comes back.
    this.#stopWatching();
    this.#before = this.#loaded ?? this.#before;
    this.#loaded = undefined;
  }

  attributeChangedCallback(_name: string, before: string | null, after: string | null): void {
    // renderPage writes `lang` back onto this element. That is not a request to draw again.
    if (before !== after && !this.#drawing) this.#queue();
  }

  #page(): WebPageCard | undefined {
    return findPage(this.definition, {
      page: this.getAttribute('page') ?? undefined,
      route: this.getAttribute('route') ?? undefined,
    });
  }

  /** Listens to shared state while the element is on the page, and stops when it is not. */
  #follow(): void {
    this.#unfollow?.();
    this.#unfollow = this.isConnected ? this.#contract?.state.subscribe(next => this.#stateChanged(next)) : undefined;
  }

  /**
   * New shared state reaches only the places on the page that read what changed. The page is not drawn again,
   * so nothing flickers, focus stays where it is and what a person typed stays.
   */
  #stateChanged(next: ContractState): void {
    // Signing in or out decides what is drawn, so it is a reason to draw again. Nothing else in shared state is.
    const status = visitorStatus(next, this.#contract);
    if (this.#drop(status) || status !== this.#visitorShown) {
      // A visitor's calls that failed while no one was signed in are asked for now.
      this.#queue(status === 'signed-in' && this.#readsVisitor());
      return;
    }
    const page = this.#page();
    if (page === undefined || this.#drawn === undefined || this.#drawn.page.name !== page.name) return;
    this.#shown = next;
    // What the calls are asked with is brought up to date first, so the page is walked once with both.
    const loaded = this.#loaded;
    if (loaded?.page === page.name && this.#data === undefined && this.#contract !== undefined) {
      this.#taking = true;
      try {
        for (const [name, item] of Object.entries(page.data ?? {})) this.#watch(loaded, name, item, next);
      } finally {
        this.#taking = false;
      }
      this.#drawn.loaded(loaded.data, loaded.status, next);
    } else this.#drawn.update(next);
  }

  #readsVisitor(): boolean {
    return Object.values(this.#page()?.data ?? {}).some(item => this.#contract?.visitor.isVisitorCall(item.call) === true);
  }

  /**
   * A visitor who was shown has left: everything drawn goes at once, with its answers, typed words, local values and open
   * overlays. Typed words are kept aside for the same visitor, unless they signed out.
   */
  #drop(status: string): boolean {
    if (status === 'signed-out') this.#typed = undefined;
    const left = this.#contract?.visitor.left() ?? 0;
    if (left === this.#left) return false;
    this.#left = left;
    // Kept only for the same visitor (the gateway's opaque subject) and only for a while. With no subject, nothing is kept.
    const page = this.#drawn?.page.name;
    if (page !== undefined && status !== 'signed-out' && this.#who !== undefined) this.#typed = { page, typed: keepTyped(this), subject: this.#who, at: Date.now() };
    this.#touched = new WeakSet();
    forgetPage(this);
    this.#drawn = undefined;
    this.#stopWatching();
    this.#loaded = undefined;
    this.#before = undefined;
    return true;
  }

  /** Several changes in one tick lead to one drawing. `reload` asks for the page's data again too. */
  #queue(reload = true): void {
    if (reload) {
      this.#before = this.#loaded ?? this.#before;
      this.#stopWatching();
      this.#loaded = undefined;
    }
    if (this.#queued || !this.isConnected) return;
    this.#queued = true;
    queueMicrotask(() => {
      this.#queued = false;
      this.#refresh();
    });
  }

  /**
   * The page's data as it is now, and where each call is. Asking starts every call at once; each answer reaches the drawn
   * page on its own, so the page is never held back by its slowest call.
   */
  #load(page: WebPageCard): Pick<Loaded, 'data' | 'status'> {
    const names = Object.keys(page.data ?? {});
    if (this.#data !== undefined) return { data: this.#data, status: Object.fromEntries(names.map(name => [name, 'ready'])) };
    if (this.#loaded?.page === page.name) return this.#loaded;
    this.#stopWatching();
    const contract = this.#contract;
    if (contract === undefined) {
      // With no contract layer and no data handed in, nothing will answer. Said once, and no part is left busy.
      if (names.length > 0) console.error(`InRegisterAi: "${page.name}" lists data, but ir-page was given no contract layer and no data. Set "contract" or "data".`);
      return { data: {}, status: Object.fromEntries(names.map(name => [name, 'error'])) };
    }
    // The same page asked for again starts from the answers it already shows. A call that failed is waited for again.
    const before = this.#before?.page === page.name ? this.#before : undefined;
    this.#before = undefined;
    const data = Object.fromEntries(names.filter(name => ownValue(before?.status, name) === 'ready').map(name => [name, ownValue(before?.data, name)]));
    const loaded: Loaded = { page: page.name, data, status: Object.fromEntries(names.map(name => [name, Object.hasOwn(data, name) ? 'ready' : 'pending'])), watching: new Map() };
    this.#loaded = loaded;
    for (const [name, item] of Object.entries(page.data ?? {})) this.#watch(loaded, name, item, contract.state.get());
    return loaded;
  }

  /**
   * Follows the cache entry for what this data is asked with now. A new input is a new question: the old one is let go, so an
   * answer to it that comes late is never shown, and the answer already there stays until the new one comes.
   */
  #watch(loaded: Loaded, name: string, item: PageData, state: ContractState): void {
    const contract = this.#contract;
    if (contract === undefined) return;
    const asked = inputOf(item.input, state);
    const key = asked === undefined ? '' : stableText(asked.input ?? null);
    const before = loaded.watching.get(name);
    if (before?.key === key) return;
    before?.stop();
    loaded.watching.delete(name);
    if (asked === undefined) {
      loaded.status = { ...loaded.status, [name]: 'pending' };
      return;
    }
    const handle = contract.query(item.call, asked.input);
    /** Whether what is shown came from this question, so a question that is forgotten (a sign-out) takes it away. */
    let mine = false;
    let said: QuerySnapshot | undefined;
    const look = (): void => {
      const now = handle.get();
      // Only a new answer or a new failure is news: a fetch starting changes nothing that is shown.
      if (said !== undefined && now.status === said.status && Object.is(now.value, said.value) && now.error === said.error && now.status !== 'pending') return;
      said = now;
      if (now.status === 'ready') {
        mine = true;
        this.#settle(loaded, name, item, now.value);
      } else if (now.status === 'failed') {
        this.#settle(loaded, name, item, now.value, now.error ?? `The call "${item.call}" failed.`);
      } else {
        if (mine) {
          const { [name]: _gone, ...rest } = loaded.data;
          loaded.data = rest;
          mine = false;
        }
        // A visitor's call is not made while no one is signed in, so it is not waited for.
        const signedIn = visitorStatus(contract.state.get(), contract);
        if (!now.fetching && signedIn !== 'unknown' && signedIn !== 'signed-in' && contract.visitor.isVisitorCall(item.call)) this.#settle(loaded, name, item, undefined, 'No visitor is signed in.');
        else this.#report(loaded, name, 'pending');
      }
    };
    const stop = handle.subscribe(look);
    loaded.watching.set(name, { key, stop });
    look();
  }

  /** An answer, or a failure with what there was before it. A failed call keeps the data that was shown, and says it failed. */
  #settle(loaded: Loaded, name: string, item: PageData, value: unknown, reason?: string): void {
    let failure = reason;
    if (value !== undefined) {
      try {
        const turned = item.map === undefined ? value : this.#contract?.map(item.map, value);
        if (!Object.is(ownValue(loaded.data, name), turned)) loaded.data = { ...loaded.data, [name]: turned };
      } catch (error) {
        failure ??= error instanceof Error ? error.message : String(error);
      }
    }
    const status = failure === undefined ? 'ready' : 'error';
    if (failure !== undefined && ownValue(loaded.status, name) !== 'error') console.error(`InRegisterAi: the call "${item.call}" for "${name}" on "${loaded.page}" failed: ${failure}`);
    this.#report(loaded, name, status, { name, call: item.call, status, ...(failure === undefined ? {} : { reason: failure }) });
  }

  /** Brings the drawn page up to date with where one call is. Only the parts that read it change. */
  #report(loaded: Loaded, name: string, status: CallStatus, detail?: DataDetail): void {
    if (this.#loaded !== loaded) return;
    loaded.status = { ...loaded.status, [name]: status };
    // While shared state is being taken in, the page is walked once, at the end.
    if (this.#drawn?.page.name === loaded.page && !this.#taking) this.#drawn.loaded(loaded.data, loaded.status);
    this.#giveBackTyped(loaded.page, Object.values(loaded.status).includes('pending'));
    if (detail !== undefined) this.dispatchEvent(new CustomEvent<DataDetail>('ir-data', { bubbles: true, composed: true, detail }));
  }

  #stopWatching(): void {
    for (const watched of this.#loaded?.watching.values() ?? []) watched.stop();
    this.#loaded?.watching.clear();
  }

  #refresh(): void {
    if (!this.isConnected) return;
    const page = this.#page();
    if (page === undefined) return;
    const signedIn = visitorStatus(this.#contract?.state.get(), this.#contract);
    this.#drop(signedIn);
    this.#visitorShown = signedIn;
    if (signedIn === 'signed-in') this.#who = this.#contract?.visitor.subject();
    // A page that needs a signed-in visitor is not drawn, and asks for none of its data, until one is (0060).
    if (page.needs === 'signed-in' && signedIn !== 'signed-in') {
      this.#holdForSignIn(page, signedIn);
      return;
    }
    this.#notBusy();
    this.#drawPage(page);
    this.#giveBackTyped(page.name, Object.values(this.#loaded?.status ?? {}).includes('pending'));
  }

  /** Draws one page into this element: now, with what has come so far. The rest fills in as each call answers. */
  #drawPage(page: WebPageCard): void {
    const language = this.getAttribute('lang');
    // Entering a page is an effect, not drawing: the owners the page lists activate now, so an owner with no code of its
    // own is already in the state when the page is drawn. One with code is pending, and fills in when it is ready.
    this.#contract?.enter(page.name);
    const { data, status } = this.#load(page);
    const state = this.#contract?.state.get();
    this.#shown = state;
    this.#drawing = true;
    try {
      const draw = (): DrawnPage =>
        drawPage(this, {
          page: page.name,
          definition: this.definition,
          data,
          status,
          ...(this.#content === undefined ? {} : { content: this.#content }),
          ...(state === undefined ? {} : { state }),
          ...(language === null ? {} : { language }),
          onAction: request => this.#ask(request),
        });
      // While drawing, nothing may activate: reading is all a page does until an event or an effect asks.
      this.#drawn = this.#contract === undefined ? draw() : this.#contract.whileDrawing(draw);
    } finally {
      this.#drawing = false;
    }
  }

  /**
   * Shows the sign-in step in place of a page that needs a signed-in visitor: the page is not drawn, and none of its calls is
   * made. When the session ran out while the page was open, what the visitor typed on it is kept first, and given back
   * when they sign in again. While the gateway has not yet said who is signed in, nothing is drawn and the element says it is busy.
   */
  #holdForSignIn(page: WebPageCard, status: string): void {
    this.#drawn = undefined;
    this.#stopWatching();
    this.#loaded = undefined;
    this.#before = undefined;
    if (status === 'unknown') {
      this.replaceChildren();
      this.setAttribute('aria-busy', 'true');
      this.#busy = true;
      return;
    }
    this.#notBusy();
    const step = this.definition.manifest.signIn;
    const signIn = step === undefined ? undefined : findPage(this.definition, { page: step });
    if (signIn === undefined || signIn.needs !== undefined) {
      // The check refuses this (IR645, IR646). The page is still not shown.
      console.error(`InRegisterAi: "${page.name}" needs a signed-in visitor, and the definition names no sign-in step to show instead. Add "signIn" to inregister.json.`);
      this.replaceChildren();
      return;
    }
    // The sign-in step is drawn as any page is, with its own data, in the place of the page that needs a visitor.
    this.#drawPage(signIn);
  }

  #notBusy(): void {
    if (!this.#busy) return;
    this.removeAttribute('aria-busy');
    this.#busy = false;
  }

  /** Gives back what the visitor typed before their session ran out, to the same fields, once the page is drawn again. */
  #giveBackTyped(page: string, pending: boolean): void {
    // Given back only once someone is confirmed again, so it can be held to who that is.
    if (this.#typed?.page !== page || visitorStatus(this.#contract?.state.get(), this.#contract) !== 'signed-in') return;
    // Someone else signed in, or it was too long ago: what was typed is dropped, never shown.
    if (this.#typed.subject !== this.#contract?.visitor.subject() || Date.now() - this.#typed.at > TYPED_KEEP) {
      this.#typed = undefined;
      return;
    }
    restoreTyped(this, this.#typed.typed, this.#touched);
    if (!pending) this.#typed = undefined;
  }

  #ask(request: ActionRequest): Promise<unknown> | undefined {
    this.dispatchEvent(new CustomEvent('ir-action', { bubbles: true, composed: true, detail: request }));
    return this.#contract?.run(request);
  }
}

/** The visitor's status in shared state. With no contract layer, or one with no sign-in, no one is signed in. */
function visitorStatus(state: ContractState | undefined, contract: ContractLayer | undefined): string {
  if (contract === undefined || !contract.visitor.used) return 'signed-out';
  const value = state?.['visitor'];
  const status = typeof value === 'object' && value !== null ? (value as { status?: unknown }).status : undefined;
  return typeof status === 'string' ? status : 'unknown';
}

/** Registers `ir-page`. Safe to call more than once. */
export function definePage(registry: CustomElementRegistry = customElements): void {
  if (registry.get('ir-page') === undefined) registry.define('ir-page', IrPage);
}
