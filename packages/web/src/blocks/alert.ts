import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { blockTag } from './register.ts';

const TONES = ['info', 'success', 'warning', 'danger'] as const;

const ANNOUNCES = ['polite', 'now'] as const;

/**
 * What each tone looks like. A tone is never shown by colour alone: each has its own symbol, and the tone's word is always there for a screen reader.
 * The symbol and the bar down the start edge take the tone's colour. The colours are the brand's own settings.
 */
const TONE_LOOK: Readonly<Record<(typeof TONES)[number], { readonly icon: string; readonly frame: string; readonly mark: string }>> = {
  info: { icon: 'info', frame: 'ir:border-s-ir-muted', mark: 'ir:text-ir-muted' },
  success: { icon: 'check', frame: 'ir:border-s-ir-action', mark: 'ir:text-ir-action' },
  warning: { icon: 'warning', frame: 'ir:border-s-ir-ink', mark: 'ir:text-ir-ink' },
  danger: { icon: 'close', frame: 'ir:border-s-ir-danger', mark: 'ir:text-ir-danger' },
};

/** How long the spoken copy waits before it is filled in. A live region only speaks a change to something that is already on the page. */
const SETTLE = 100;

/**
 * `ir-alert`: a message in the page that stays until it is dealt with. Props: `tone`, `announce`.
 * Text slots: `headline` and `toneword` (both required). Slots: `body` and `actions` (their children).
 *
 * `toneword` is the tone said in words, such as "Warning". It is hidden text before the headline, so a screen reader hears it.
 * The tone is shown by its own symbol and a bar down the start edge, never by colour alone. With no headline or no tone word nothing is drawn.
 * `actions` are the things to press, such as a button or a link. The block has no close of its own: a message that
 * goes away by itself is a toast, and that is left out on purpose. The page decides when the alert leaves.
 *
 * By default the alert has no live role. It is a static message and a screen reader finds it by reading the page.
 * With `announce`, an `announce` block is added, and a moment after the alert arrives it says the words aloud:
 * `polite` waits for the screen reader to finish, `now` cuts in. Use it for an alert that appears after the page has loaded.
 */
export class IrAlert extends IrBlock {
  static readonly observedAttributes = ['headline', 'toneword', 'tone', 'announce'] as const;

  declare headline: string;
  declare toneword: string;
  declare tone: string;
  declare announce: string;

  #box: HTMLElement | undefined;
  #mark: HTMLElement | undefined;
  #word: HTMLElement | undefined;
  #head: HTMLElement | undefined;
  #body: HTMLElement | undefined;
  #actions: HTMLElement | undefined;
  #voice: HTMLElement | undefined;
  #spoken = '';

  /** Builds the box once. */
  #build(): HTMLElement {
    const box = document.createElement('div');
    const mark = document.createElement(blockTag('icon'));
    mark.classList.add('ir:flex-none', 'ir:mt-px');
    const middle = document.createElement('div');
    middle.className = 'ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-2';
    const top = document.createElement('div');
    top.className = 'ir:[&_p]:font-semibold ir:[&_p]:leading-snug';
    const word = document.createElement(blockTag('hidden-text'));
    const head = document.createElement(blockTag('text'));
    top.append(word, head);
    const body = document.createElement('div');
    body.className = 'ir:flex ir:flex-col ir:gap-ir-2 ir:[&_p]:leading-normal ir:[&_p]:text-ir-muted';
    const actions = document.createElement('div');
    actions.className = 'ir:flex ir:flex-wrap ir:items-center ir:gap-ir-3';
    middle.append(top, body, actions);
    box.append(mark, middle);
    this.#box = box;
    this.#mark = mark;
    this.#word = word;
    this.#head = head;
    this.#body = body;
    this.#actions = actions;
    return box;
  }

  /** Moves the blocks the page put in each slot into their place. */
  #take(): void {
    for (const child of [...this.children]) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.dataset.irSlot === 'actions') this.#actions?.append(child);
      else if (child.dataset.irSlot === 'body') this.#body?.append(child);
    }
  }

  /** Adds, changes or takes away the block that says the alert aloud. */
  #speak(): void {
    const urgency = this.choice('announce', ANNOUNCES, 'polite');
    if (!this.hasAttribute('announce') || this.#box === undefined) {
      this.#voice?.remove();
      this.#voice = undefined;
      this.#spoken = '';
      return;
    }
    let voice = this.#voice;
    if (voice === undefined) {
      voice = document.createElement(blockTag('announce'));
      this.#voice = voice;
    }
    voice.setAttribute('urgency', urgency);
    if (voice.parentElement !== this) this.append(voice);
    const words = [this.getAttribute('toneword'), this.getAttribute('headline'), this.#body?.textContent].filter(part => part !== null && part !== undefined && part !== '').join(' ');
    if (words === this.#spoken) return;
    this.#spoken = words;
    // The live region is on the page first and its words come a moment later. That is the order a screen reader needs.
    setTimeout(() => {
      if (this.#voice === voice && this.#spoken === words) voice.setAttribute('text', words);
    }, SETTLE);
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const box = this.#box ?? this.#build();
    this.#take();
    const headline = this.getAttribute('headline') ?? '';
    const word = this.getAttribute('toneword') ?? '';
    if (headline === '' || word === '') {
      box.remove();
      this.#voice?.remove();
      this.dataset.irMissing = headline === '' ? 'headline' : 'toneword';
      return;
    }
    delete this.dataset.irMissing;
    if (box.parentElement !== this) this.prepend(box);
    const tone = this.choice('tone', TONES, 'info');
    const look = TONE_LOOK[tone];
    // The box is a named group, so a screen reader finds the alert as one thing. It is not live: `announce` does that.
    box.setAttribute('role', 'group');
    if (this.#head !== undefined) {
      this.#head.id = this.#head.id || nextId('ir-alert');
      box.setAttribute('aria-labelledby', this.#head.id);
    }
    box.className = `ir:flex ir:items-start ir:gap-ir-3 ir:rounded-ir-card ir:border-(length:--rule-width) ir:border-solid ir:border-ir-line ir:border-s-[length:max(4px,var(--rule-width))] ir:bg-ir-surface ir:p-ir-4 ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ${look.frame}`;
    this.#mark?.setAttribute('name', look.icon);
    this.#mark?.classList.remove('ir:text-ir-ink', 'ir:text-ir-muted', 'ir:text-ir-action', 'ir:text-ir-danger');
    this.#mark?.classList.add(look.mark);
    this.#word?.setAttribute('text', word);
    this.#head?.setAttribute('text', headline);
    // An empty part takes no room.
    if (this.#body !== undefined) this.#body.hidden = this.#body.childElementCount === 0;
    if (this.#actions !== undefined) this.#actions.hidden = this.#actions.childElementCount === 0;
    this.#speak();
  }
}

reflect(IrAlert);
