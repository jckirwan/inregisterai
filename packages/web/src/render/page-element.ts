import type { ContractLayer } from '../contract/layer.ts';
import { defaultDefinition } from '../defaults.ts';
import type { WebDefinition, WebPageCard } from '../definition.ts';
import { findPage } from '../lookup.ts';
import type { ContractState } from '../contract/store.ts';
import { drawPage } from './render-page.ts';
import { pageFingerprint } from './uses.ts';
import type { ActionRequest, DrawnPage } from './render-page.ts';

/**
 * `ir-page`: draws a page from the definition.
 *
 * Attributes: `page` (a page name) or `route`, and `lang`. Changing `lang` is all it takes to
 * change language. The element sets its own `dir` to match.
 * Properties: `contract` (a contract layer, used for data, actions and shared state), or `data` handed in directly,
 * `content` (the page's content, when the app fetched it from a content system) and `definition`.
 * When shared state the page reads changes, only the places that read it are brought up to date. The page is not drawn again.
 * It also raises `ir-action` for every action a block asks for, so a host app can listen instead.
 */
export class IrPage extends HTMLElement {
  static readonly observedAttributes = ['page', 'route', 'lang'] as const;

  #contract: ContractLayer | undefined;
  #data: Readonly<Record<string, unknown>> | undefined;
  #content: unknown;
  #definition: WebDefinition | undefined;
  #queued = false;
  #drawing = false;
  #turn = 0;
  /** The data the contract layer last gave for a page, kept so a redraw for new shared state asks for nothing. */
  #loaded: { readonly page: string; readonly data: Readonly<Record<string, unknown>> } | undefined;
  /** The shared state the last drawing used. */
  #shown: ContractState | undefined;
  #unfollow: (() => void) | undefined;
  /** The page as drawn, which keeps itself up to date with shared state. */
  #drawn: DrawnPage | undefined;

  get contract(): ContractLayer | undefined {
    return this.#contract;
  }

  set contract(next: ContractLayer | undefined) {
    this.#contract = next;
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
    const before = this.#fingerprint();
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
    this.#follow();
    this.#queue();
  }

  disconnectedCallback(): void {
    this.#follow();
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
    const page = this.#page();
    if (page === undefined || this.#drawn === undefined || this.#drawn.page.name !== page.name) return;
    this.#shown = next;
    this.#drawn.update(next);
  }

  /** Several changes in one tick lead to one drawing. `reload` asks for the page's data again too. */
  #queue(reload = true): void {
    if (reload) this.#loaded = undefined;
    if (this.#queued || !this.isConnected) return;
    this.#queued = true;
    queueMicrotask(() => {
      this.#queued = false;
      void this.#refresh();
    });
  }

  async #load(page: WebPageCard): Promise<Readonly<Record<string, unknown>>> {
    if (this.#data !== undefined) return this.#data;
    if (this.#loaded?.page === page.name) return this.#loaded.data;
    const data = (await this.#contract?.load(page)) ?? {};
    this.#loaded = { page: page.name, data };
    return data;
  }

  async #refresh(): Promise<void> {
    if (!this.isConnected) return;
    const page = this.#page();
    if (page === undefined) return;

    const turn = ++this.#turn;
    const data = await this.#load(page);
    // A newer request started while the data was on its way. Let that one draw.
    if (turn !== this.#turn) return;

    const language = this.getAttribute('lang');
    // Entering a page is an effect, not drawing: the owners the page lists activate now, so an owner with no code of its
    // own is already in the state when the page is drawn. One with code is pending, and fills in when it is ready.
    this.#contract?.enter(page.name);
    const state = this.#contract?.state.get();
    this.#shown = state;
    this.#drawing = true;
    try {
      const draw = (): DrawnPage =>
        drawPage(this, {
          page: page.name,
          definition: this.definition,
          data,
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

  #ask(request: ActionRequest): Promise<unknown> | undefined {
    this.dispatchEvent(new CustomEvent('ir-action', { bubbles: true, composed: true, detail: request }));
    return this.#contract?.run(request);
  }
}

/** Registers `ir-page`. Safe to call more than once. */
export function definePage(registry: CustomElementRegistry = customElements): void {
  if (registry.get('ir-page') === undefined) registry.define('ir-page', IrPage);
}
