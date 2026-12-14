import { IrBlock, reflect } from './base.ts';

const URGENCIES = ['polite', 'now'] as const;

/** How long the words of a part wait before they are said. A live region only speaks a change to something already on the page. */
const SETTLE = 100;

/** The words of a part, as a screen reader reads them: every piece of text in it, in order, with one space between. */
function wordsOf(part: Element): string {
  const pieces: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      const piece = (node.nodeValue ?? '').trim();
      if (piece !== '') pieces.push(piece);
      return;
    }
    for (const child of node.childNodes) walk(child);
  };
  walk(part);
  return pieces.join(' ');
}

/**
 * `ir-announce`: tells a screen reader about a change it cannot see. Props: `urgency`, `says`. Text slot: `text`.
 *
 * It draws a real `<output>` that is not shown. A screen reader reads the words each time they change.
 * Keep the block on the page and change its words: a screen reader only hears a change to something already there.
 *
 * With `says`, the id of a part (`@handle.name`, 0055), it reads that part's words in place of `text`: a moment after it
 * arrives, so the live region is on the page first, and again whenever they change. So a message says its tone, headline and
 * body, which a composition holds in its parts and slots, and the words are always the page's own.
 */
export class IrAnnounce extends IrBlock {
  static readonly observedAttributes = ['text', 'urgency', 'says'] as const;

  declare text: string;
  declare urgency: string;
  declare says: string;

  #part: Element | undefined;
  #watch: MutationObserver | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** The part `says` names, in this block's document or shadow root. */
  #find(id: string): Element | undefined {
    const tree = this.getRootNode() as Document | ShadowRoot;
    const found = typeof tree.getElementById === 'function' ? tree.getElementById(id) : null;
    return found ?? undefined;
  }

  /** Says the part's words a moment from now, once, however many changes come before then. */
  #later(output: HTMLOutputElement): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      // A block drawn before it is on the page (issue 184) could not find its part then, so it looks again now.
      const says = this.getAttribute('says') ?? '';
      if (says !== '' && this.#part === undefined) this.#follow(this.#find(says), output);
      const words = this.#part === undefined ? '' : wordsOf(this.#part);
      if (output.textContent !== words) output.textContent = words;
    }, SETTLE);
  }

  /** Follows the part `says` names, and only that one. */
  #follow(part: Element | undefined, output: HTMLOutputElement): void {
    if (part === this.#part) return;
    this.#watch?.disconnect();
    this.#part = part;
    if (part === undefined || typeof MutationObserver === 'undefined') return;
    this.#watch = new MutationObserver(() => this.#later(output));
    this.#watch.observe(part, { childList: true, characterData: true, subtree: true });
  }

  protected override update(): void {
    this.paint('ir:contents');
    const output = this.inner('output');
    output.className = 'ir:sr-only';
    output.setAttribute('aria-live', this.choice('urgency', URGENCIES, 'polite') === 'now' ? 'assertive' : 'polite');
    const says = this.getAttribute('says') ?? '';
    if (says === '') {
      this.#follow(undefined, output);
      const words = this.getAttribute('text') ?? '';
      if (output.textContent !== words) output.textContent = words;
      return;
    }
    this.#follow(this.#find(says), output);
    this.#later(output);
  }
}

reflect(IrAnnounce);
