import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { blockTag } from './register.ts';
import { focusedIn } from './root.ts';

const COLLAPSES = ['hide', 'rail'] as const;

/** The navigation fades in and slides down a little when a person opens it. */
const REVEAL = 'ir:ir-motion-reveal';

/**
 * How the navigation draws what is inside it. The group headings are small and quiet, and the links are full rows.
 * Each rule reaches the inner element of a block, and a selector on the navigation beats a block's own single class.
 * Every value is a brand setting.
 */
const NAVIGATION = [
  'ir:[&>*]:flex ir:[&>*]:flex-col ir:[&>*]:gap-ir-4',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:flex ir:[&_:is(h1,h2,h3,h4,h5,h6)]:min-h-(--group-label-height) ir:[&_:is(h1,h2,h3,h4,h5,h6)]:items-center ir:[&_:is(h1,h2,h3,h4,h5,h6)]:px-ir-2',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:font-ir-body ir:[&_:is(h1,h2,h3,h4,h5,h6)]:text-ir-size-small ir:[&_:is(h1,h2,h3,h4,h5,h6)]:font-medium',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:text-ir-muted ir:[&_:is(h1,h2,h3,h4,h5,h6)]:normal-case ir:[&_:is(h1,h2,h3,h4,h5,h6)]:tracking-normal',
  'ir:[&_:is(h1,h2,h3,h4,h5,h6)]:not-italic ir:[&_:is(h1,h2,h3,h4,h5,h6)]:[font-stretch:normal] ir:[&_:is(h1,h2,h3,h4,h5,h6)]:leading-normal',
  'ir:[&_ul]:m-0 ir:[&_ul]:list-none ir:[&_ul]:p-0 ir:[&_ul]:[paddinginline-start:0] ir:[&_li]:list-none',
  'ir:[&_ir-link]:block',
  'ir:[&_a]:relative ir:[&_a]:flex ir:[&_a]:min-h-(--row-height) ir:[&_a]:w-full ir:[&_a]:items-center ir:[&_a]:rounded-ir-control ir:[&_a]:px-ir-2',
  'ir:[&_a]:text-ir-size-small ir:[&_a]:text-ir-ink ir:[&_a]:no-underline ir:[&_a:hover]:bg-ir-highlight ir:[&_a:focus-visible]:bg-ir-highlight',
  'ir:[&_a[aria-current=page]]:bg-ir-highlight ir:[&_a[aria-current=page]]:font-semibold ir:[&_a[aria-current=page]]:text-ir-ink',
  'ir:[&_a[aria-current=page]]:shadow-[inset_3px_0_0_var(--color-action)] ir:rtl:[&_a[aria-current=page]]:shadow-[inset_-3px_0_0_var(--color-action)]',
].join(' ');

/** The fold button is quiet: no fill, no edge, and a soft fill under it when a pointer is over it. */
const TOGGLE =
  'ir:[&_button]:border-0 ir:[&_button]:bg-transparent ir:[&_button]:text-ir-ink ir:[&_button]:shadow-none ir:[&_button:hover]:bg-ir-highlight ir:[&_button:focus-visible]:bg-ir-highlight';

/** How wide the screen must be for the sidebar to start open. */
const WIDE = '(min-width: 48rem)';

/**
 * `ir-sidebar`: a navigation down the side of a page, with its links in groups. Props: `collapse`, `collapsed`, `toggletap` (a step of the tap scale,
 * the least size of its fold button alone; without it that button is drawn compact).
 * Text slots: `label` and `togglelabel` (both required). Slot: `groups` (its children, `heading` and `link` blocks).
 *
 * It is a `region` that is a navigation. A `heading` starts a group, and the `link` blocks after it belong to that group,
 * each group being a `list`. Links before the first heading make a group with no heading. The link to the page being shown is
 * marked with `aria-current="page"`, which the `link` block does itself. `label` names the navigation, such as "Section".
 *
 * A button with the menu symbol folds the navigation away, and says whether it is open (`aria-expanded`) and points at it
 * (`aria-controls`). Folded, the sidebar is only that button. With `collapse` set to `rail` it keeps a narrow strip down
 * the side, with a line beside it. With `hide` (the default) nothing is left but the button.
 * It starts open on a wide screen and folded on a narrow one. `collapsed` says how it starts instead.
 * With no label or no toggle label nothing is drawn.
 */
export class IrSidebar extends IrBlock {
  static readonly observedAttributes = ['label', 'togglelabel', 'collapse', 'collapsed', 'toggletap'] as const;

  declare label: string;
  declare togglelabel: string;
  declare collapse: string;
  declare collapsed: string;
  declare toggletap: string;

  #box: HTMLElement | undefined;
  #nav: HTMLElement | undefined;
  #toggle: HTMLElement | undefined;
  #folded: boolean | undefined;
  #applied: string | null | undefined;
  #last: HTMLElement | undefined;

  /** Builds the sidebar once. */
  #build(): HTMLElement {
    const box = document.createElement('div');
    const nav = document.createElement(blockTag('region'));
    nav.id = nextId('ir-sidebar');
    nav.setAttribute('kind', 'navigation');
    nav.className = NAVIGATION;
    const toggle = document.createElement(blockTag('icon-button'));
    toggle.setAttribute('icon', 'menu');
    toggle.setAttribute('size', 'small');
    toggle.className = TOGGLE;
    toggle.addEventListener('press', () => this.#fold(this.#folded !== true));
    box.append(toggle, nav);
    box.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.#folded !== true && nav.contains(focusedIn(this))) {
        this.#fold(true);
        toggle.querySelector('button')?.focus();
      }
    });
    this.#box = box;
    this.#nav = nav;
    this.#toggle = toggle;
    return box;
  }

  /** Puts each heading and link the page gave into its group. A heading starts a group. */
  #group(): void {
    const nav = this.#nav;
    if (nav === undefined) return;
    for (const child of [...this.children]) {
      if (!(child instanceof HTMLElement) || child === this.#box) continue;
      if (child.localName === blockTag('heading')) {
        const group = document.createElement('div');
        group.className = 'ir:flex ir:flex-col';
        child.id = nextId('ir-sidebar-heading');
        group.append(child);
        nav.append(group);
        this.#last = group;
      } else if (child.localName === blockTag('link')) {
        let group = this.#last;
        if (group === undefined || group.parentElement !== nav) {
          group = document.createElement('div');
          group.className = 'ir:flex ir:flex-col';
          nav.append(group);
          this.#last = group;
        }
        let list = group.querySelector(blockTag('list'));
        if (list === null) {
          list = document.createElement(blockTag('list'));
          group.append(list);
          const heading = group.querySelector(blockTag('heading'));
          // The list is named by the heading above it.
          if (heading !== null) list.setAttribute('aria-labelledby', heading.id);
        }
        list.append(child);
      }
    }
  }

  /** Folds or opens the navigation, and says so on the button. */
  #fold(folded: boolean): void {
    this.#folded = folded;
    // The navigation fades in and slides down a little when a person opens it. It is not drawn that way at the start.
    this.#nav?.classList.toggle(REVEAL, !folded);
    this.#paint();
  }

  #paint(): void {
    const folded = this.#folded === true;
    const rail = this.choice('collapse', COLLAPSES, 'hide') === 'rail';
    if (this.#nav !== undefined) this.#nav.hidden = folded;
    // Open, the box is the width of a navigation and has a line down its end. Folded to a rail it keeps the line and is only the button.
    const line = 'ir:border-e-(length:--rule-width) ir:border-solid ir:border-ir-line';
    this.#box?.setAttribute('class', `ir:flex ir:h-full ir:flex-col ir:gap-ir-1 ir:p-ir-2 ${folded ? (rail ? `ir:w-fit ${line}` : 'ir:w-fit') : `ir:w-full ir:max-w-(--sidebar-width) ${line}`}`);
    const control = this.#toggle?.querySelector('button');
    control?.setAttribute('aria-expanded', String(!folded));
    control?.setAttribute('aria-controls', this.#nav?.id ?? '');
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const box = this.#box ?? this.#build();
    this.#group();
    const label = this.getAttribute('label') ?? '';
    const toggleLabel = this.getAttribute('togglelabel') ?? '';
    if (label === '' || toggleLabel === '') {
      box.remove();
      this.dataset.irMissing = label === '' ? 'label' : 'togglelabel';
      return;
    }
    delete this.dataset.irMissing;
    if (box.parentElement !== this) this.prepend(box);
    this.#nav?.setAttribute('label', label);
    this.#toggle?.setAttribute('label', toggleLabel);
    // A `toggletap` step is the button's own least size, so the button is drawn at that size and not compact (the two fight).
    if (this.hasAttribute('toggletap') && this.getAttribute('toggletap') !== '') this.#toggle?.removeAttribute('size');
    else this.#toggle?.setAttribute('size', 'small');
    this.passSetting(this.#toggle, 'toggletap', 'tap');
    // `collapsed` says how it starts. After that, the person decides. Without it the screen decides.
    const wanted = this.getAttribute('collapsed');
    if (this.#folded === undefined || wanted !== this.#applied) {
      this.#applied = wanted;
      const wide = typeof matchMedia === 'function' ? matchMedia(WIDE).matches : true;
      this.#folded = wanted === null ? !wide : wanted === 'true';
    }
    this.#paint();
    queueMicrotask(() => this.#paint());
  }
}

reflect(IrSidebar);
