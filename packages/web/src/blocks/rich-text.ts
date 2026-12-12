import { isSafeAddress } from '../address.ts';
import { IrBlock } from './base.ts';

/**
 * One piece of a paragraph: some words, which may be bold, emphasised or a link. Or a line break.
 * Words are always plain text. Rich text is never markup written as a string.
 */
export interface RichPart {
  readonly text?: string;
  readonly bold?: boolean;
  readonly emphasis?: boolean;
  /** Where the words link to. Only an address that starts with `https:`, `http:`, `mailto:`, `tel:`, `/` or `#` is kept. */
  readonly link?: string;
  /** A line break inside the paragraph. A part with `break` has no words. */
  readonly break?: boolean;
}

export interface RichParagraph {
  readonly parts: readonly RichPart[];
}

/** Rich text: paragraphs, each made of parts. */
export type RichText = readonly RichParagraph[];

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads the value as rich text, keeping only the paragraphs and parts that have the right shape. */
function asRichText(value: unknown, warn: (message: string) => void): RichParagraph[] {
  if (value === undefined || value === null || value === '') return [];
  if (!Array.isArray(value)) {
    warn('InRegisterAi: rich-text was given something that is not a list of paragraphs. Nothing is drawn.');
    return [];
  }
  const paragraphs: RichParagraph[] = [];
  for (const paragraph of value as readonly unknown[]) {
    if (!isRecord(paragraph) || !Array.isArray(paragraph['parts'])) {
      warn('InRegisterAi: rich-text was given a paragraph with no list of parts. It is left out.');
      continue;
    }
    paragraphs.push({ parts: (paragraph['parts'] as readonly unknown[]).filter(isRecord) });
  }
  return paragraphs;
}

/** The look of a link inside rich text: the same as the `link` atom's. */
const LINK_LOOK = 'ir-focus text-ir-ink underline decoration-(length:--rule-width) underline-offset-(--space-1)';

/**
 * `ir-rich-text`: paragraphs with bold, emphasis, links and line breaks. Props: `value`, and `size` (a step of the brand's
 * size scale, body when left out).
 *
 * `value` is structured data (see `RichText`), handed in as a property, or as JSON in the attribute.
 * Every word is drawn as plain text, so nothing in the content can become markup. A link to an address
 * that is not safe is drawn as plain words, with a warning on the console.
 */
export class IrRichText extends IrBlock {
  static readonly observedAttributes = ['value', 'size'] as const;

  #value: unknown;

  get value(): unknown {
    if (this.#value !== undefined) return this.#value;
    const raw = this.getAttribute('value');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      console.warn('InRegisterAi: the value attribute of rich-text is not JSON. Nothing is drawn.');
      return undefined;
    }
  }

  set value(next: unknown) {
    this.#value = next;
    if (this.isConnected) this.update();
  }

  protected override update(): void {
    const size = this.scaleStep('size', '');
    this.paint(`flex min-w-0 flex-col gap-ir-3 font-ir-body ${size === '' ? 'text-ir-size-body' : `ir-size-${size}`} text-ir-ink`);
    const warn = (message: string): void => console.warn(message);
    const drawn = asRichText(this.value, warn).map(paragraph => {
      const element = document.createElement('p');
      for (const part of paragraph.parts) element.append(this.#part(part, warn));
      return element;
    });
    this.replaceChildren(...drawn);
  }

  #part(part: RichPart, warn: (message: string) => void): Node {
    if (part.break === true) return document.createElement('br');
    let node: Node = document.createTextNode(typeof part.text === 'string' ? part.text : '');
    if (part.emphasis === true) {
      const emphasis = document.createElement('em');
      emphasis.append(node);
      node = emphasis;
    }
    if (part.bold === true) {
      const bold = document.createElement('strong');
      bold.className = 'font-bold';
      bold.append(node);
      node = bold;
    }
    if (typeof part.link === 'string') {
      if (!isSafeAddress(part.link)) {
        warn(`InRegisterAi: rich-text left out a link to ${JSON.stringify(part.link)}. Only https:, http:, mailto:, tel:, / and # addresses are kept. The words are still shown.`);
        return node;
      }
      const link = document.createElement('a');
      link.href = part.link.trim();
      link.className = LINK_LOOK;
      link.append(node);
      node = link;
    }
    return node;
  }
}
