import { IrBlock, reflect } from './base.ts';
import { PILL_LINKS } from './nav-look.ts';
import { nextId } from './ids.ts';
import { blockTag } from './register.ts';

/** On a wide bar the links sit in the line. On a narrow one they take a line of their own, under the rest. */
const LINKS = 'order-last basis-full @2xl:order-none @2xl:basis-auto @2xl:grow';

/**
 * Wide, the links are ghost pills in the line. Folded, they are full rows like the sidebar's, the current page marked down the
 * inline-start edge. The brand name is in the heading font, semibold.
 */
const FOLDED_ROWS =
  "@max-2xl:[&_ir-row]:flex-col @max-2xl:[&_ir-row]:items-stretch @max-2xl:[&_ir-row]:gap-y-ir-1 @max-2xl:[&_ir-link]:block @max-2xl:[&_a]:flex @max-2xl:[&_a]:justify-start @max-2xl:[&_a]:px-ir-2 @max-2xl:[&_a[aria-current=page]]:after:hidden @max-2xl:[&_a[aria-current=page]]:bg-ir-highlight @max-2xl:[&_a[aria-current=page]]:shadow-[inset_3px_0_0_var(--color-action)] @max-2xl:rtl:[&_a[aria-current=page]]:shadow-[inset_-3px_0_0_var(--color-action)]";

/**
 * A `divider` among the links splits them into groups. Wide, it is a short upright line between two links. Folded, it is
 * the usual line across, between two rows.
 */
const GROUPS =
  '@2xl:[&_ir-divider]:mx-ir-2 @2xl:[&_ir-divider]:self-center @2xl:[&_ir-divider_hr]:h-5 @2xl:[&_ir-divider_hr]:w-px @2xl:[&_ir-divider_hr]:border-0 @2xl:[&_ir-divider_hr]:bg-ir-line @max-2xl:[&_ir-divider]:my-ir-1';

const BRAND = 'flex items-center gap-ir-2 font-ir-heading text-ir-size-body font-semibold text-ir-ink [&_a]:font-semibold [&_a]:text-ir-ink [&_a]:no-underline';

/** The menu button is quiet: no fill, no edge, a soft fill under it when a pointer is over it. */
const TOGGLE =
  '@2xl:hidden [&_button]:border-0 [&_button]:bg-transparent [&_button]:text-ir-ink [&_button]:shadow-none [&_button:hover]:bg-ir-highlight [&_button:focus-visible]:bg-ir-highlight';

/** The links fade in and slide down a little when a person opens them. */
const REVEAL = 'ir-motion-reveal';

/** The links are folded away on a narrow bar, until the toggle opens them. */
const FOLDED = '@max-2xl:hidden';

/**
 * `ir-navbar`: the bar across the top of a site. Text slots: `label` and `togglelabel` (both required).
 * Slots: `brand`, `links` and `actions` (their children).
 *
 * It is a `region` that is a header, holding the brand, a `region` that is a navigation holding the links in a `row`, and the
 * actions. Give `links` as `link` blocks, with a `divider` between two groups of them, and `actions` as `button` blocks. `label` names the navigation, such as "Main".
 *
 * The bar is a size container, so the screen's size plays no part. Wide enough, the links sit in the line with the rest.
 * Narrower, they fold away behind a button with the menu symbol, and that button says whether they are open
 * (`aria-expanded`) and points at them (`aria-controls`). The links in the panel are the same links, not a copy.
 * Escape closes the panel and puts focus back on the button. With no label or no toggle label nothing is drawn.
 */
export class IrNavbar extends IrBlock {
  static readonly observedAttributes = ['label', 'togglelabel'] as const;

  declare label: string;
  declare togglelabel: string;

  #header: HTMLElement | undefined;
  #brand: HTMLElement | undefined;
  #links: HTMLElement | undefined;
  #row: HTMLElement | undefined;
  #actions: HTMLElement | undefined;
  #toggle: HTMLElement | undefined;
  #open = false;

  /** Builds the bar once. */
  #build(): HTMLElement {
    const header = document.createElement(blockTag('region'));
    header.setAttribute('kind', 'header');
    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap items-center gap-x-ir-2 gap-y-ir-2 py-ir-2 @2xl:gap-x-ir-4';
    const brand = document.createElement('div');
    brand.className = BRAND;
    const links = document.createElement(blockTag('region'));
    links.id = nextId('ir-navbar-links');
    links.setAttribute('kind', 'navigation');
    links.className = `${LINKS} ${FOLDED} ${PILL_LINKS} ${FOLDED_ROWS} ${GROUPS}`;
    const row = document.createElement(blockTag('row'));
    row.setAttribute('narrow', 'wrap');
    links.append(row);
    const actions = document.createElement('div');
    actions.className = 'ms-auto flex flex-wrap items-center gap-ir-2';
    const toggle = document.createElement(blockTag('icon-button'));
    toggle.setAttribute('icon', 'menu');
    toggle.setAttribute('size', 'small');
    toggle.className = TOGGLE;
    toggle.addEventListener('press', () => this.#set(!this.#open));
    bar.append(brand, links, actions, toggle);
    header.append(bar);
    header.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.#open) {
        this.#set(false);
        toggle.querySelector('button')?.focus();
      }
    });
    this.#header = header;
    this.#brand = brand;
    this.#links = links;
    this.#row = row;
    this.#actions = actions;
    this.#toggle = toggle;
    return header;
  }

  /** Moves the blocks the page put in each slot into their place. */
  #take(): void {
    for (const child of [...this.children]) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.dataset.irSlot === 'brand') this.#brand?.append(child);
      else if (child.dataset.irSlot === 'links') this.#row?.append(child);
      else if (child.dataset.irSlot === 'actions') this.#actions?.append(child);
    }
  }

  /** Opens or folds the links, and says so on the button. */
  #set(open: boolean): void {
    this.#open = open;
    this.#links?.classList.toggle(FOLDED, !open);
    this.#links?.classList.toggle(REVEAL, open);
    this.#tie();
  }

  /** The button draws its real control a moment after it arrives, so this runs again then. */
  #tie(): void {
    const control = this.#toggle?.querySelector('button');
    control?.setAttribute('aria-expanded', String(this.#open));
    control?.setAttribute('aria-controls', this.#links?.id ?? '');
  }

  protected override update(): void {
    this.paint('@container block min-w-0');
    const header = this.#header ?? this.#build();
    this.#take();
    const label = this.getAttribute('label') ?? '';
    const toggleLabel = this.getAttribute('togglelabel') ?? '';
    if (label === '' || toggleLabel === '') {
      header.remove();
      this.dataset.irMissing = label === '' ? 'label' : 'togglelabel';
      return;
    }
    delete this.dataset.irMissing;
    if (header.parentElement !== this) this.prepend(header);
    this.#links?.setAttribute('label', label);
    this.#toggle?.setAttribute('label', toggleLabel);
    this.#tie();
    queueMicrotask(() => this.#tie());
  }
}

reflect(IrNavbar);
