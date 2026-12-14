import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { holdPictures } from './pictures.ts';
import { blockTag } from './register.ts';

/**
 * The tab buttons sit in one row on a thin rule. They are quiet rows, muted until hovered. The chosen one is darker and
 * semibold and has a bar in the action colour over the rule, so it never rests on colour alone. The room to each side of a tab's
 * words is the brand's third space, or the step named by `tabpadding` (`--ir-tab-padding`, set by `ir-tabpadding-<step>`).
 */
const TAB = 'ir:[&_button]:w-auto ir:[&_button]:justify-center ir:[&_button]:px-[var(--ir-tab-padding,var(--space-3))] ir:[&_button]:font-medium ir:[&_button]:text-ir-muted ir:[&_button]:ir-motion-colour ir:[&_button:hover]:text-ir-ink ir:[&_button:focus-visible]:text-ir-ink';
const CHOSEN =
  "ir:[&_button[aria-selected=true]]:font-semibold ir:[&_button[aria-selected=true]]:text-ir-ink ir:[&_button[aria-selected=true]]:after:pointer-events-none ir:[&_button[aria-selected=true]]:after:absolute ir:[&_button[aria-selected=true]]:after:inset-x-0 ir:[&_button[aria-selected=true]]:after:bottom-[calc(var(--rule-width)*-1)] ir:[&_button[aria-selected=true]]:after:h-[max(2px,var(--rule-width))] ir:[&_button[aria-selected=true]]:after:bg-ir-action ir:[&_button[aria-selected=true]]:after:content-['']";
const UNDERLINE = `ir:flex ir:border-b-(length:--rule-width) ir:border-solid ir:border-ir-line ${TAB} ${CHOSEN}`;

/**
 * The pill look: no rule under the row. Each tab is a rounded shape in the brand's control radius, and the chosen one is filled
 * with the brand's highlight surface and is semibold, so it never rests on colour alone.
 */
const PILL_CHOSEN = 'ir:[&_button]:rounded-ir-control ir:[&_button[aria-selected=true]]:font-semibold ir:[&_button[aria-selected=true]]:text-ir-ink ir:[&_button[aria-selected=true]]:bg-ir-highlight';
const PILL = `ir:flex ${TAB} ${PILL_CHOSEN}`;

const LOOKS = ['underline', 'pill'] as const;

const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  underline: UNDERLINE,
  pill: PILL,
};

const OVERFLOWS = ['wrap', 'scroll'] as const;

/**
 * What the row does when the tabs do not fit on one line. Wrap puts them on a second line. Scroll keeps one line that scrolls
 * sideways, each tab as wide as its words. A scrolling box clips what lies outside it, so the chosen tab's bar sits just inside
 * the row, on top of the rule, instead of over it.
 */
const OVERFLOW_CLASSES: Readonly<Record<(typeof OVERFLOWS)[number], string>> = {
  wrap: 'ir:flex-wrap',
  scroll:
    'ir:flex-nowrap ir:overflow-x-auto ir:overscroll-x-contain ir:[scrollbar-width:thin] ir:[scrollbar-color:var(--color-muted)_transparent] ir:[&>*]:shrink-0 ir:[&_button]:whitespace-nowrap ir:[&_button[aria-selected=true]]:after:bottom-0',
};

const LABELS = ['plain', 'numbered'] as const;

/** Numbered tabs show 01, 02, 03 before their words, drawn by the stylesheet, so the block holds no words of its own. */
const LABEL_CLASSES: Readonly<Record<(typeof LABELS)[number], string>> = {
  plain: '',
  numbered: 'ir:ir-tabs-numbered',
};

/** A panel fades in briefly when it is shown. */
const FADE = 'ir:ir-motion-panel';

/** The panel sits a little way under the row of tabs. */
const PANEL = 'ir:pt-ir-4';

/** One tab: its button, its panel, and the block it was made from. The block stays where the page put it. */
interface Tab {
  readonly source: HTMLElement;
  readonly button: HTMLElement;
  readonly panel: HTMLElement;
}

/**
 * `ir-tabs`: one panel of several shown at a time, chosen by a row of tabs. Props: `selected`, `density`, `look` (`underline` or `pill`),
 * `labels` (`plain` or `numbered`, which shows 01, 02, 03 before each tab's words), `face` (a step of the face scale), `case`,
 * `tracking` (a step of the tracking scale), `size` (a step of the size scale, for the tabs' words), `overflow` (`wrap` or `scroll`,
 * for a row that does not fit on one line), and the room in the row, each a step of the space scale or one per screen: `gap` (between
 * the tabs), `tabpadding` (to each side of a tab's words) and `numbergap` (after a tab's number). `numbertone` (a step of the tone
 * scale) colours the numbers. Text slot: `label` (required).
 * Slot: `items` (its children, `disclosure` blocks). Event: `change` with `{ selected }`. Children: `keyed`.
 *
 * It follows the tabs pattern. Each `disclosure` you give is one tab: its summary is what the tab says, and what is inside it
 * is the panel. The disclosure stays where the page put it, out of sight, and the block builds the tab and the panel beside it. So a
 * framework that owns the disclosures can add, remove and reorder them, each with a stable key, and the tab and panel follow. What
 * is inside a disclosure is taken once, so keep it to one wrapper child and change what is inside that.
 * The tabs are `button` blocks with the role `tab`, in a `tablist`, and each panel has the role `tabpanel` and is named by its
 * tab. `selected` is the place of the chosen tab, counted from 1 (the first when it is left out). The page can change it at any time,
 * and a choice made with the mouse or the keys is raised as `change`. The Left and Right keys move to the next and last tab and choose it
 * at once (they turn round in a language that reads the other way), and Home and End go to the first and last. Only the chosen tab is in
 * the Tab key's path, and Tab goes on into its panel. The label names the row of tabs. With no label, or no disclosure, nothing is drawn.
 */
export class IrTabs extends IrBlock {
  static readonly observedAttributes = ['label', 'selected', 'density', 'look', 'labels', 'face', 'case', 'tracking', 'size', 'overflow', 'gap', 'tabpadding', 'numbergap', 'numbertone', 'tap'] as const;

  declare density: string;
  declare face: string;
  declare case: string;
  declare tracking: string;
  declare overflow: string;
  declare size: string;
  declare gap: string;
  declare tabpadding: string;
  declare numbergap: string;
  declare numbertone: string;
  declare look: string;
  declare labels: string;

  declare label: string;
  declare selected: string;

  #list: HTMLElement | undefined;
  readonly #tabs: Tab[] = [];
  #chosen: HTMLElement | undefined;
  #applied: string | null = null;
  #watch: MutationObserver | undefined;
  #pictures: MutationObserver | undefined;
  /** Pictures that have been in a shown panel. They have loaded, or are loading, so they are never held again. */
  readonly #shown = new WeakSet<Element>();

  /** Builds the row of tabs once. */
  #build(): HTMLElement {
    const list = document.createElement('div');
    list.setAttribute('role', 'tablist');
    list.addEventListener('keydown', event => this.#onKey(event));
    // A dialog set to reset its tabs asks for the first tab each time it opens. The setting follows, as it does a person's choice.
    list.addEventListener('ir-first', () => {
      const first = this.#tabs[0]?.source;
      if (first === undefined) return;
      this.#applied = '1';
      this.setAttribute('selected', '1');
      this.#choose(first, false);
    });
    this.#list = list;
    if (typeof MutationObserver === 'function') {
      this.#watch = new MutationObserver(() => this.#words());
      // A lazy picture in a hidden panel would never load and would keep anything that waits for every picture waiting, so it is
      // held until its panel opens (see `holdPictures`). One drawn in a hidden panel later, such as one an image draws again, is held too.
      this.#pictures = new MutationObserver(records => {
        for (const panel of new Set(records.map(record => (record.target instanceof Element ? record.target.closest('[role=tabpanel]') : null)))) {
          if (panel instanceof HTMLElement && panel.hidden) holdPictures(panel, true, this.#shown);
        }
      });
    }
    return list;
  }

  /** Makes a tab and a panel for a disclosure the block has not seen. The disclosure stays, out of sight. */
  #adopt(source: HTMLElement): Tab {
    const button = document.createElement(blockTag('button'));
    // The tabs tell the button it is a row of their list, before it first draws. A button never looks round to guess (0053).
    button.dataset.irRow = '';
    this.#hand(button);
    const panel = document.createElement('div');
    panel.id = nextId('ir-tab-panel');
    panel.setAttribute('role', 'tabpanel');
    panel.tabIndex = 0;
    panel.className = PANEL;
    // A disclosure that has already drawn itself keeps its body in the details. One that has not holds it directly.
    const body = source.querySelector('details')?.lastElementChild ?? source;
    panel.append(...body.childNodes);
    this.#pictures?.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    button.addEventListener('press', () => this.#choose(this.#tabs.find(tab => tab.button === button)?.source, true));
    // Important, because the blocks' stylesheet is (see generate/src/layer.ts), and a host element's own style must still hide it.
    source.style.setProperty('display', 'none', 'important');
    return { source, button, panel };
  }

  /** Brings the tabs in line with the disclosures the page has now: new ones are adopted, ones that left take their tab and panel with them, and the order follows the page. */
  #sync(): void {
    const sources = [...this.children].filter((child): child is HTMLElement => child.localName === blockTag('disclosure'));
    for (const tab of [...this.#tabs]) {
      if (sources.includes(tab.source)) continue;
      tab.button.remove();
      tab.panel.remove();
      this.#tabs.splice(this.#tabs.indexOf(tab), 1);
    }
    for (const source of sources) if (!this.#tabs.some(tab => tab.source === source)) this.#tabs.push(this.#adopt(source));
    this.#tabs.sort((a, b) => sources.indexOf(a.source) - sources.indexOf(b.source));
    if (this.#chosen === undefined || !sources.includes(this.#chosen)) this.#chosen = sources[0];
    if (this.#watch !== undefined) {
      this.#watch.disconnect();
      for (const source of sources) this.#watch.observe(source, { attributes: true, attributeFilter: ['summary'] });
    }
  }

  /** Hands the tab settings a button has of its own (`density`, `case`, `tracking` and `size`) to one tab's button. */
  #hand(button: HTMLElement): void {
    // Only what changed is set, so a button is not drawn again on every draw of the tabs.
    for (const name of ['density', 'case', 'tracking', 'size']) if (button.getAttribute(name) !== this.getAttribute(name)) this.pass(button, name, this.getAttribute(name));
  }

  /** Reads each tab's words again from the disclosure it was made from. */
  #words(): void {
    for (const tab of this.#tabs) tab.button.setAttribute('label', tab.source.getAttribute('summary') ?? '');
  }

  /** Gives each real button its role, and shows only the chosen panel. */
  #dress(): void {
    for (const tab of this.#tabs) {
      const chosen = tab.source === this.#chosen;
      const control = tab.button.querySelector('button');
      if (control !== null) {
        // The face is a step of the face scale, drawn on the real button so it beats the button's own face.
        for (const name of [...control.classList].filter(one => one.startsWith('ir-face-'))) control.classList.remove(name);
        const face = this.scaleStep('face', '');
        if (face !== '') control.classList.add(`ir-face-${face}`);
        control.setAttribute('role', 'tab');
        control.setAttribute('aria-selected', String(chosen));
        control.setAttribute('aria-controls', tab.panel.id);
        control.tabIndex = chosen ? 0 : -1;
        if (control.id === '') control.id = nextId('ir-tab');
        tab.panel.setAttribute('aria-labelledby', control.id);
      }
      tab.panel.hidden = !chosen;
      holdPictures(tab.panel, !chosen, this.#shown);
    }
  }

  /** Puts the row of tabs first and the panels after it, moving only what is out of place. */
  #place(list: HTMLElement): void {
    const buttons = this.#tabs.map(tab => tab.button);
    if (list.childElementCount !== buttons.length || buttons.some((button, index) => list.children[index] !== button)) list.replaceChildren(...buttons);
    if (this.firstElementChild !== list) this.prepend(list);
    const panels = this.#tabs.map(tab => tab.panel);
    const there = [...this.children].filter(child => panels.includes(child as HTMLElement));
    if (there.length !== panels.length || panels.some((panel, index) => there[index] !== panel)) this.append(...panels);
  }

  #choose(source: HTMLElement | undefined, byPerson: boolean): void {
    if (source === undefined || !this.#tabs.some(tab => tab.source === source)) return;
    const changed = source !== this.#chosen;
    this.#chosen = source;
    this.#dress();
    const tab = this.#tabs.find(item => item.source === source);
    // A panel the person has just chosen fades in. The one shown at the start does not.
    if (changed && byPerson) tab?.panel.classList.add(FADE);
    if (byPerson) tab?.button.querySelector('button')?.focus();
    this.#reveal(tab?.button);
    if (byPerson && changed) {
      const place = this.#tabs.findIndex(item => item.source === source) + 1;
      // The setting follows the choice, so a page that sets it again to the same place changes nothing.
      this.#applied = String(place);
      this.setAttribute('selected', String(place));
      this.raise('change', { selected: place });
    }
  }

  /** In a row that scrolls, brings the chosen tab into view, sideways only, so the page itself never moves. */
  #reveal(button: HTMLElement | undefined): void {
    const list = this.#list;
    if (button === undefined || list === undefined || this.choice('overflow', OVERFLOWS, 'wrap') !== 'scroll') return;
    const tab = button.getBoundingClientRect();
    const row = list.getBoundingClientRect();
    if (tab.left < row.left) list.scrollLeft -= row.left - tab.left;
    else if (tab.right > row.right) list.scrollLeft += tab.right - row.right;
  }

  #onKey(event: KeyboardEvent): void {
    const backwards = this.closest('[dir]')?.getAttribute('dir') === 'rtl';
    const last = this.#tabs.length - 1;
    const at = this.#tabs.findIndex(tab => tab.source === this.#chosen);
    const places: Readonly<Record<string, number>> = {
      ArrowRight: at + (backwards ? -1 : 1),
      ArrowLeft: at + (backwards ? 1 : -1),
      Home: 0,
      End: last,
    };
    const next = places[event.key];
    if (next === undefined) return;
    event.preventDefault();
    this.#choose(this.#tabs[next < 0 ? last : next > last ? 0 : next]?.source, true);
  }

  /** Follows the `selected` setting when it changes, not on every draw, so a choice made since is kept. */
  #follow(): void {
    const given = this.getAttribute('selected');
    if (given === this.#applied) return;
    this.#applied = given;
    const place = this.count('selected');
    if (place !== undefined) this.#choose(this.#tabs[Math.round(place) - 1]?.source, false);
  }

  protected override update(): void {
    this.paint('ir:flex ir:min-w-0 ir:flex-col');
    const label = this.getAttribute('label') ?? '';
    const list = this.#list ?? this.#build();
    this.#sync();
    this.watchChildren(() => this.update());
    if (label === '' || this.#tabs.length === 0) {
      list.remove();
      for (const tab of this.#tabs) tab.panel.remove();
      this.dataset.irMissing = label === '' ? 'label' : 'items';
      return;
    }
    delete this.dataset.irMissing;
    // The room between the tabs is the brand's first space, or the step named. The other steps set what the tabs and their numbers read.
    const numbered = this.choice('labels', LABELS, 'plain') === 'numbered';
    const room = `${this.space(['gap']) || 'ir:gap-ir-1'} ${this.space(numbered ? ['tabpadding', 'numbergap', 'numbertone'] : ['tabpadding'])}`;
    list.className = `${LOOK_CLASSES[this.choice('look', LOOKS, 'underline')]} ${OVERFLOW_CLASSES[this.choice('overflow', OVERFLOWS, 'wrap')]} ${LABEL_CLASSES[this.choice('labels', LABELS, 'plain')]} ${room}`.trim();
    for (const tab of this.#tabs) this.#hand(tab.button);
    list.setAttribute('aria-label', label);
    this.#place(list);
    this.#words();
    this.#follow();
    this.#dress();
    // The buttons draw their real controls a moment after they arrive, so the roles are given again then.
    queueMicrotask(() => this.#dress());
  }
}

reflect(IrTabs);
