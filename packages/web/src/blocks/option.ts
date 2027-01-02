import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { KEY_LOOK } from './button.ts';
import { OPTION_CHANGED } from './options.ts';

/** The marks a behaviour that lists the choice writes on it (0053, answer 2: the atom is told what it is, never guesses). */
const TOLD = ['data-ir-listed-by', 'data-ir-typed', 'data-ir-chosen', 'data-ir-picked'] as const;

/**
 * `ir-option`: one choice inside a select, a list of suggestions, a listbox or a combobox. Props: `value`, `icon`, `size`,
 * `disabled`. Text slots: `label`, `description`, `reason`.
 *
 * Inside a select or a list of suggestions it is not shown. The block that holds it reads its value and its words and makes
 * the real `<option>`. This is how the words of a choice arrive through a text slot like every other word.
 *
 * A behaviour that lists it as a row it can see, such as `filter` in the combobox (0053), tells it so with marks: with
 * `data-ir-listed-by` the behaviour owns `hidden`, so the option leaves it alone (one owner, 0055); `data-ir-typed` names the
 * words typed so far, which it draws heavier where its own words contain them, keeping the words a screen reader says the same;
 * and `data-ir-chosen`, or `data-ir-picked` where several may be chosen, draws the brand's tick after its words, hidden from a
 * screen reader. Its look as a row comes from the atom that holds it, as the `options` look of a stack.
 *
 * A row may draw an icon before its words and a second line under them, and take a step of the size scale. A disabled one is
 * still reached and read, cannot be chosen, and always shows its `reason` in the row.
 */
export class IrOption extends IrBlock {
  static readonly observedAttributes = ['weight', 'tracking', 'label', 'value', 'icon', 'icontone', 'size', 'disabled', 'description', 'reason', 'hint', 'hintlook', 'ruled'] as const;

  declare label: string;
  declare value: string;
  declare icon: string;
  declare icontone: string;
  declare hint: string;
  declare hintlook: string;
  declare ruled: string;
  declare size: string;
  declare disabled: string;
  declare description: string;
  declare reason: string;

  #told: MutationObserver | undefined;

  /** What the page drew for the row itself, in `content`. */
  #own(): HTMLElement[] {
    // With one slot nothing is marked: the page's blocks are the ones that are not this atom's own parts.
    return [...this.children].filter((one): one is HTMLElement => one.localName.startsWith('ir-'));
  }

  /** In a row of words and a tick, the reason has a line of its own. */
  protected override readonly reasonClasses = 'ir:basis-full!';

  /** A row has no one control to open a box beside, so its reason is always drawn in it. */
  protected override get reasonOnRequest(): boolean {
    return false;
  }

  protected override update(): void {
    const off = this.flag('disabled');
    // A row of two lines keeps its height in a list that scrolls, and a disabled one has room for its reason.
    this.paint(`${this.space(['size'])} ${this.looks(['weight', 'tracking'])} ${off || this.hasAttribute('description') ? 'ir:shrink-0' : ''} ${off ? 'ir:flex-wrap' : ''}`);
    // The option is its own control (self), so it says it is disabled on itself.
    if (off) {
      this.setAttribute('aria-disabled', 'true');
      this.dataset['irDisabled'] = '';
    } else if (this.dataset['irDisabled'] !== undefined) {
      this.removeAttribute('aria-disabled');
      delete this.dataset['irDisabled'];
    }
    this.watchChildren(() => {
      if (this.#own().length > 0) this.#draw();
    });
    this.#draw();
    this.raise(OPTION_CHANGED, {});
    if (this.#told === undefined && typeof MutationObserver !== 'undefined') {
      this.#told = new MutationObserver(() => this.#draw());
      this.#told.observe(this, { attributes: true, attributeFilter: [...TOLD] });
    }
  }

  #words: HTMLSpanElement | undefined;
  #lead: HTMLElement | undefined;
  #tick: HTMLElement | undefined;
  #far: HTMLElement | undefined;
  /** What the words were last drawn from, so a mark that changes nothing draws nothing. */
  #drawn = '';

  /** Short words or a key at the far end of the row, such as a command's shortcut: part of the row, and so of its name. */
  #hint(): void {
    const words = this.getAttribute('hint') ?? '';
    const drawn = [...this.querySelectorAll<HTMLElement>(':scope > [data-ir-hint]')];
    const look = this.choice('hintlook', ['words', 'key'] as const, 'words');
    const made = document.createElement('span');
    made.dataset['irHint'] = look;
    made.className = look === 'key' ? `${KEY_LOOK} ir:ms-auto` : 'ir:ms-auto ir:text-ir-size-small ir:text-ir-muted';
    made.textContent = words;
    // One drawn on a server is kept only when it is just the one made now (0170).
    if (words !== '') this.#far ??= drawn.find(one => one.isEqualNode(made)) ?? made;
    for (const one of drawn) if (words === '' || one !== this.#far) one.remove();
    const far = this.#far;
    if (words === '' || far === undefined) return;
    if (!far.isEqualNode(made)) {
      far.dataset['irHint'] = look;
      far.className = made.className;
      far.textContent = words;
    }
    const before = this.querySelector(':scope > [data-ir-icon]:not([data-ir-lead]), :scope > [data-ir-reason]');
    if (far.parentElement !== this || far.nextElementSibling !== before) this.insertBefore(far, before);
  }

  /** Its words, with the typed part heavier, and a tick when it is chosen. Hidden unless a behaviour lists it. */
  #draw(): void {
    const listed = this.hasAttribute('data-ir-listed-by');
    if (!listed && !this.hidden) this.hidden = true;
    const label = this.getAttribute('label') ?? '';
    const typed = listed ? (this.getAttribute('data-ir-typed') ?? '') : '';
    const description = this.getAttribute('description') ?? '';
    // The words are made once and kept; only what is inside them changes (0053, answer 1).
    let server: HTMLSpanElement | null = null;
    if (this.#words === undefined) {
      // One drawn on a server holds its words, its icon and its tick already (issue 421). The words are drawn anew, and the
      // server's are kept only when they are the same, so what was changed in them does not stay (0170).
      server = this.querySelector<HTMLSpanElement>(':scope > span:not([data-ir-icon], [data-ir-lead], [data-ir-reason], [data-ir-hint])');
      this.#words = document.createElement('span');
      this.#words.className = 'ir:min-w-0 ir:flex-1';
      const lead = this.querySelector<HTMLElement>(':scope > [data-ir-lead]');
      if (lead !== null) this.#lead = asMade(lead, leadIcon(lead.getAttribute('data-ir-icon') ?? ''));
      const tick = this.querySelector<HTMLElement>(':scope > [data-ir-icon]:not([data-ir-lead])');
      if (tick !== null) this.#tick = asMade(tick, drawIcon('check'));
    }
    let words = this.#words;
    if (server === null && words.parentElement !== this) this.prepend(words);
    // A row the site draws is a picture of the words, which stay to be read and matched. Inert, so nothing in it is pressed alone.
    const own = this.#own();
    for (const one of own) {
      one.inert = true;
      one.setAttribute('aria-hidden', 'true');
      one.classList.add('ir:order-first', 'ir:min-w-0', 'ir:flex-1');
    }
    const drawn = listed && own.length > 0;
    if (drawn) words.classList.add('ir:sr-only');
    else words.classList.remove('ir:sr-only');
    const icon = drawn ? '' : (this.getAttribute('icon') ?? '');
    if (this.#lead !== undefined && (icon === '' || this.#lead.getAttribute('data-ir-icon') !== icon)) {
      this.#lead.remove();
      this.#lead = undefined;
    }
    if (icon !== '' && this.#lead === undefined) this.#lead = leadIcon(icon);
    if (this.#lead !== undefined) {
      // The icon alone takes the step of the tones, such as a colour square beside a name; the words say which one it is.
      const tone = this.scaleStep('icontone', '');
      for (const old of [...this.#lead.classList]) if (old.startsWith('ir-tone-')) this.#lead.classList.remove(old);
      if (tone !== '') this.#lead.classList.add(`ir-tone-${tone}`);
    }
    if (this.#lead !== undefined && this.#lead.nextSibling !== (server ?? words)) this.insertBefore(this.#lead, server ?? words);
    const key = JSON.stringify([label, typed, description]);
    if (key !== this.#drawn) {
      this.#drawn = key;
      const at = typed === '' ? -1 : label.toLowerCase().indexOf(typed.toLowerCase());
      let shown: (string | Node)[] = [label];
      if (at >= 0) {
        const hit = document.createElement('span');
        hit.className = 'ir:font-semibold';
        hit.textContent = label.slice(at, at + typed.length);
        shown = [label.slice(0, at), hit, label.slice(at + typed.length)].filter(piece => piece !== '');
      }
      if (description !== '') {
        const second = document.createElement('span');
        second.className = 'ir:block ir:text-ir-size-small ir:text-ir-muted';
        const found = typed === '' ? -1 : description.toLowerCase().indexOf(typed.toLowerCase());
        if (found < 0) second.textContent = description;
        else {
          const hit = document.createElement('span');
          hit.className = 'ir:font-semibold';
          hit.textContent = description.slice(found, found + typed.length);
          second.append(description.slice(0, found), hit, description.slice(found + typed.length));
        }
        shown.push(second);
      }
      words.replaceChildren(...shown);
    }
    if (server?.isEqualNode(words) === true) words = this.#words = server;
    else server?.replaceWith(words);
    const picked = this.getAttribute('data-ir-picked');
    const chosen = listed && (picked === null ? this.hasAttribute('data-ir-chosen') : picked === 'true');
    if (chosen && this.#tick === undefined) this.#tick = drawIcon('check');
    if (chosen && this.#tick !== undefined && this.#tick.parentElement !== this) this.insertBefore(this.#tick, this.querySelector(':scope > [data-ir-reason]'));
    if (!chosen) this.#tick?.remove();
    // The row has one lead and one tick, its own, whatever a server's HTML was given.
    for (const one of this.querySelectorAll(':scope > [data-ir-lead], :scope > [data-ir-icon]')) if (one !== this.#lead && one !== this.#tick) one.remove();
    this.#hint();
  }
}

reflect(IrOption);

/** The icon that stands before the words. */
function leadIcon(name: string): HTMLElement {
  const icon = drawIcon(name);
  icon.dataset['irLead'] = '';
  return icon;
}

/** A part a server drew, kept when it is just the one made now, and else replaced by it (0170). */
function asMade(server: HTMLElement, made: HTMLElement): HTMLElement {
  if (server.isEqualNode(made)) return server;
  server.replaceWith(made);
  return made;
}
