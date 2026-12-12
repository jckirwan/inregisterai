import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { blockTag } from './register.ts';

/**
 * The tab buttons sit in one row on a thin rule. They are quiet rows, muted until hovered. The chosen one is darker and
 * semibold and has a bar in the action colour over the rule, so it never rests on colour alone.
 */
const TAB = '[&_button]:w-auto [&_button]:justify-center [&_button]:px-ir-3 [&_button]:font-medium [&_button]:text-ir-muted [&_button]:ir-motion-colour [&_button:hover]:text-ir-ink [&_button:focus-visible]:text-ir-ink';
const CHOSEN =
  "[&_button[aria-selected=true]]:font-semibold [&_button[aria-selected=true]]:text-ir-ink [&_button[aria-selected=true]]:after:pointer-events-none [&_button[aria-selected=true]]:after:absolute [&_button[aria-selected=true]]:after:inset-x-0 [&_button[aria-selected=true]]:after:bottom-[calc(var(--rule-width)*-1)] [&_button[aria-selected=true]]:after:h-[max(2px,var(--rule-width))] [&_button[aria-selected=true]]:after:bg-ir-action [&_button[aria-selected=true]]:after:content-['']";
const LIST = `flex flex-wrap gap-ir-1 border-b-(length:--rule-width) border-solid border-ir-line ${TAB} ${CHOSEN}`;

/** A panel fades in briefly when it is shown. */
const FADE = 'ir-motion-panel';

/** The panel sits a little way under the row of tabs. */
const PANEL = 'pt-ir-4';

/** One tab: its button, its panel, and the block it was made from. */
interface Tab {
  readonly source: HTMLElement;
  readonly button: HTMLElement;
  readonly panel: HTMLElement;
}

/**
 * `ir-tabs`: one panel of several shown at a time, chosen by a row of tabs. Text slot: `label` (required).
 * Slot: `items` (its children, `disclosure` blocks).
 *
 * It follows the tabs pattern. Each `disclosure` you give is one tab: its summary is what the tab says, and what is inside it
 * is the panel. The disclosure itself is not drawn. The tabs are `button` blocks with the role `tab`, in a `tablist`, and each
 * panel has the role `tabpanel` and is named by its tab. The first tab starts chosen. The Left and Right keys move to the next
 * and last tab and choose it at once (they turn round in a language that reads the other way), and Home and End go to the
 * first and last. Only the chosen tab is in the Tab key's path, and Tab goes on into its panel. The label names the row of tabs.
 * With no label, or no disclosure, nothing is drawn.
 */
export class IrTabs extends IrBlock {
  static readonly observedAttributes = ['label', 'density'] as const;

  declare density: string;

  declare label: string;

  #list: HTMLElement | undefined;
  readonly #tabs: Tab[] = [];
  #chosen = 0;
  #watch: MutationObserver | undefined;

  /** Builds the row of tabs once. */
  #build(): HTMLElement {
    const list = document.createElement('div');
    list.setAttribute('role', 'tablist');
    list.className = LIST;
    list.addEventListener('keydown', event => this.#onKey(event));
    this.#list = list;
    if (typeof MutationObserver === 'function') this.#watch = new MutationObserver(() => this.#words());
    return list;
  }

  /** Takes each disclosure the page gave and turns it into a tab and a panel. The disclosure leaves the page. */
  #adopt(): void {
    for (const source of [...this.children].filter((child): child is HTMLElement => child.localName === blockTag('disclosure'))) {
      const button = document.createElement(blockTag('button'));
      if (this.hasAttribute('density')) button.setAttribute('density', this.getAttribute('density') ?? '');
      const panel = document.createElement('div');
      panel.id = nextId('ir-tab-panel');
      panel.setAttribute('role', 'tabpanel');
      panel.tabIndex = 0;
      panel.className = PANEL;
      // A disclosure that has already drawn itself keeps its body in the details. One that has not holds it directly.
      const body = source.querySelector('details')?.lastElementChild ?? source;
      panel.append(...body.childNodes);
      button.addEventListener('press', () => this.#choose(this.#tabs.findIndex(tab => tab.button === button), false));
      source.remove();
      this.#watch?.observe(source, { attributes: true, attributeFilter: ['summary'] });
      this.#tabs.push({ source, button, panel });
    }
  }

  /** Reads each tab's words again from the disclosure it was made from. */
  #words(): void {
    for (const tab of this.#tabs) tab.button.setAttribute('label', tab.source.getAttribute('summary') ?? '');
  }

  /** Gives each real button its role, and shows only the chosen panel. */
  #dress(): void {
    for (const [place, tab] of this.#tabs.entries()) {
      const chosen = place === this.#chosen;
      const control = tab.button.querySelector('button');
      if (control !== null) {
        control.setAttribute('role', 'tab');
        control.setAttribute('aria-selected', String(chosen));
        control.setAttribute('aria-controls', tab.panel.id);
        control.tabIndex = chosen ? 0 : -1;
        if (control.id === '') control.id = nextId('ir-tab');
        tab.panel.setAttribute('aria-labelledby', control.id);
      }
      tab.panel.hidden = !chosen;
    }
  }

  #choose(place: number, focus: boolean): void {
    if (place < 0 || place >= this.#tabs.length) return;
    this.#chosen = place;
    this.#dress();
    // A panel the person has just chosen fades in. The one shown at the start does not.
    this.#tabs[place]?.panel.classList.add(FADE);
    if (focus) this.#tabs[place]?.button.querySelector('button')?.focus();
  }

  #onKey(event: KeyboardEvent): void {
    const backwards = this.closest('[dir]')?.getAttribute('dir') === 'rtl';
    const last = this.#tabs.length - 1;
    const places: Readonly<Record<string, number>> = {
      ArrowRight: this.#chosen + (backwards ? -1 : 1),
      ArrowLeft: this.#chosen + (backwards ? 1 : -1),
      Home: 0,
      End: last,
    };
    const next = places[event.key];
    if (next === undefined) return;
    event.preventDefault();
    this.#choose(next < 0 ? last : next > last ? 0 : next, true);
  }

  disconnectedCallback(): void {
    this.#watch?.disconnect();
  }

  protected override update(): void {
    this.paint('flex min-w-0 flex-col');
    const label = this.getAttribute('label') ?? '';
    const list = this.#list ?? this.#build();
    this.#adopt();
    if (label === '' || this.#tabs.length === 0) {
      list.remove();
      for (const tab of this.#tabs) tab.panel.remove();
      this.dataset.irMissing = label === '' ? 'label' : 'items';
      return;
    }
    delete this.dataset.irMissing;
    list.setAttribute('aria-label', label);
    list.replaceChildren(...this.#tabs.map(tab => tab.button));
    this.prepend(list);
    for (const tab of this.#tabs) if (tab.panel.parentElement !== this) this.append(tab.panel);
    this.#words();
    this.#dress();
    // The buttons draw their real controls a moment after they arrive, so the roles are given again then.
    queueMicrotask(() => this.#dress());
  }
}

reflect(IrTabs);
