import type { ContractLayer } from '../contract/layer.ts';
import { defaultDefinition } from '../defaults.ts';
import type { WebDefinition, WebPageCard } from '../definition.ts';
import { findPage } from '../lookup.ts';
import type { ContractState } from '../contract/store.ts';
import { drawNow, forgetPage, keepTyped, restoreTyped } from './render-page.ts';
import { pagePlace } from './places.ts';
import { wakeInTurns } from './wake.ts';
import { pageFingerprint } from './uses.ts';
import type { ActionRequest, DrawnPage, Typed } from './render-page.ts';
import type { CallStatus } from './bindings.ts';
import { markAtom } from '../atoms.ts';
import { ElementBase } from '../blocks/element-base.ts';
import { followData, visitorStatus } from '../contract/follow-data.ts';
import type { FollowedData } from '../contract/follow-data.ts';

/** What `ir-page` has of a page's data so far: the data of one page, followed (0088). */
interface Loaded {
  readonly page: string;
  followed: FollowedData;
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

/**
 * `ir-page`: draws a page from the definition.
 *
 * Attributes: `page` (a page name) or `route`, `lang` and `region`. Changing `lang` is all it takes to
 * change language. The element sets its own `dir` to match. `region`, such as `NZ`, is the reader's: dates, money and
 * numbers are written for it. Left out, the definition's `defaultRegion` is used, and with none the language decides.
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

export class IrPage extends ElementBase {
  static readonly observedAttributes = ['page', 'route', 'lang', 'region'] as const;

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
    // Another layer counts its own visitors, so nothing is carried from the last one.
    this.#before = undefined;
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
    // Read before anything of it is drawn, also where this page looks the same: what it shuts is the site's, not a page's.
    this.#contract?.heed(next.contract);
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

  /**
   * The element of a place this page keeps for the site's own content (0106), such as the middle of a shell. Put anything in
   * it, such as another `ir-page`. It is the same element for the life of this page, before the page is drawn and after.
   */
  place(name: string): HTMLElement {
    return pagePlace(this, name);
  }

  connectedCallback(): void {
    // A page a server drew has every look already, by `data-ir-page`. The mark would have the browser style all of it anew,
    // which is a tenth of a second on a slow phone (issue 422).
    if (this.dataset.irPage === undefined) markAtom(this);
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
        loaded.followed.set(next);
      } finally {
        this.#taking = false;
      }
      this.#drawn.loaded(loaded.followed.data, loaded.followed.status, next);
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
    // What was public stays on screen while it is asked for again. The following itself takes off what was the visitor's.
    this.#before = this.#loaded ?? this.#before;
    this.#loaded = undefined;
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
  #load(page: WebPageCard): { readonly data: Readonly<Record<string, unknown>>; readonly status: Readonly<Record<string, CallStatus>> } {
    const names = Object.keys(page.data ?? {});
    if (this.#data !== undefined) return { data: this.#data, status: Object.fromEntries(names.map(name => [name, 'ready'])) };
    if (this.#loaded?.page === page.name) return this.#loaded.followed;
    this.#stopWatching();
    const contract = this.#contract;
    if (contract === undefined) {
      // With no contract layer and no data handed in, nothing will answer. Said once, and no part is left busy.
      if (names.length > 0) console.error(`InRegisterAi: "${page.name}" lists data, but ir-page was given no contract layer and no data. Set "contract" or "data".`);
      return { data: {}, status: Object.fromEntries(names.map(name => [name, 'error'])) };
    }
    // The same page asked for again starts from the answers it already shows. A call that failed is waited for again.
    const before = this.#before?.page === page.name ? this.#before.followed : undefined;
    this.#before = undefined;
    const loaded: Loaded = { page: page.name, followed: undefined as unknown as FollowedData };
    loaded.followed = followData(contract, { page: page.name, items: page.data ?? {}, keep: before, changed: ended => this.#report(loaded, ended) });
    this.#loaded = loaded;
    loaded.followed.set(contract.state.get());
    return loaded.followed;
  }

  /** Brings the drawn page up to date with where the calls are. Only the parts that read them change. */
  #report(loaded: Loaded, detail?: DataDetail): void {
    if (this.#loaded !== loaded) return;
    // The cache forgets before the store says the visitor left. `#drop` runs next and takes it all off, keeping what was
    // typed first, so the page is not redrawn under it here.
    if ((this.#contract?.visitor.left() ?? 0) !== this.#left) return;
    // While shared state is being taken in, the page is walked once, at the end.
    if (this.#drawn?.page.name === loaded.page && !this.#taking) this.#drawn.loaded(loaded.followed.data, loaded.followed.status);
    // An answer already to hand is reported while the page is being loaded, before it is on screen. What was typed goes back
    // only into the page itself; `#refresh` gives it back once that is drawn.
    if (this.#drawn?.page.name === loaded.page) this.#giveBackTyped(loaded.page, Object.values(loaded.followed.status).includes('pending'));
    if (detail !== undefined) this.dispatchEvent(new CustomEvent<DataDetail>('ir-data', { bubbles: true, composed: true, detail }));
  }

  #stopWatching(): void {
    this.#loaded?.followed.stop();
  }

  /** `woke` when the page's atoms have just woken a few at a time, so what the first draw sets off may take a turn of its own. */
  #refresh(woke = false): void {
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
    if (this.#wake(page)) return;
    this.#drawPage(page, woke);
    this.#giveBackTyped(page.name, Object.values(this.#loaded?.followed.status ?? {}).includes('pending'));
  }

  /** The page a server drew here, while its atoms wake a few at a time, before it is drawn (issue 422). */
  #waking: string | undefined;
  #woke: string | undefined;

  /** Whether the page is one a server drew whose atoms are waking now. It is drawn, with what is known by then, once they have. */
  #wake(page: WebPageCard): boolean {
    if (this.#waking === page.name) return true;
    this.#waking = undefined;
    if (this.#drawn !== undefined || this.#woke === page.name || this.dataset.irPage !== page.name) return false;
    const woken = wakeInTurns(this, this.definition, () => this.isConnected && this.#waking === page.name);
    if (woken === undefined) return false;
    this.#waking = page.name;
    this.setAttribute('data-ir-drawing', '');
    // Whatever goes wrong as they wake, such as a second stylesheet, is said, and the page is drawn.
    void woken.catch((error: unknown) => reportError(error)).then(() => {
      if (this.#waking !== page.name) return;
      this.#waking = undefined;
      // Once is enough: what did not wake then, wakes as the page is drawn.
      if (this.isConnected) this.#woke = page.name;
      // Taken off the page meanwhile, it wakes the rest when it comes back.
      this.#refresh(true);
    });
    return true;
  }

  /** Draws one page into this element: now, with what has come so far. The rest fills in as each call answers. */
  #drawPage(page: WebPageCard, woke = false): void {
    const language = this.getAttribute('lang');
    const region = this.getAttribute('region');
    // Entering a page is an effect, not drawing: the owners the page lists activate now, so an owner with no code of its
    // own is already in the state when the page is drawn. One with code is pending, and fills in when it is ready.
    // Before anything is asked or drawn: a definition from a registry may shut what this build holds as public (0060).
    this.#contract?.heed(this.definition.contract);
    this.#contract?.enter(page.name);
    const { data, status } = this.#load(page);
    const state = this.#contract?.state.get();
    this.#shown = state;
    this.#drawing = true;
    try {
      const draw = (): DrawnPage =>
        drawNow(this, {
          page: page.name,
          definition: this.definition,
          data,
          status,
          ...(this.#content === undefined ? {} : { content: this.#content }),
          ...(state === undefined ? {} : { state }),
          ...(language === null ? {} : { language }),
          ...(region === null ? {} : { region }),
          onAction: request => this.#ask(request),
          // What was typed goes back into the page as soon as it is drawn, so then every field is there at once.
          inSteps: this.#typed === undefined,
        }, undefined, woke);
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

/** Registers `ir-page`. Safe to call more than once. */
export function definePage(registry: CustomElementRegistry | undefined = globalThis.customElements): void {
  if (registry === undefined) return;
  if (registry.get('ir-page') === undefined) registry.define('ir-page', IrPage);
}
