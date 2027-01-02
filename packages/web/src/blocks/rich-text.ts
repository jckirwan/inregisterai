import { isSafeAddress } from '../address.ts';
import { CODE_CLASSES, held, isCodeLanguage, loadColour, type CodeLanguage } from '../code-colour-load.ts';
import { ALIGN_LOOKS, isAlign, markedWords, type Align, type Marks } from './rich-marks.ts';
import { IrBlock } from './base.ts';
import { stepIcon } from './icons.ts';
import { markOpens, newWindowIcon, newWindowWords, opensNew } from './opens.ts';
import { contentPicture, followBrand, holdOtherBrands, registeredPictures } from './pictures.ts';
import { onceLaidOut, onceWhole } from './once-whole.ts';
import type { ContentPicture } from './pictures.ts';

/**
 * One piece of a block of rich text: some words, which may be bold, emphasised or a link. Or a line break.
 * Words are always plain text. Rich text is never markup written as a string.
 */
export interface RichPart extends Marks {
  readonly text?: string;
  /** Where the words link to. Only an address that starts with `https:`, `http:`, `mailto:`, `tel:`, `/` or `#` is kept. */
  readonly link?: string;
  /** Where that link opens, as on `outside-link` (0048). `new` needs the block's `newwindowlabel` words, or it opens here. */
  readonly opens?: 'here' | 'new';
  /** A line break inside the paragraph. A part with `break` has no words. */
  readonly break?: boolean;
  /**
   * Something the source had here that rich-text cannot draw, in plain words, such as `the "underline" mark`.
   * Its words, if it has any, are still drawn. It is said on the console and by `contentProblems`, so nothing is lost in silence.
   */
  readonly leftOut?: string;
}

/** The kinds of list an item may be in. The same names as the `list` atom's `kind`. */
export const RICH_LIST_KINDS = ['bullets', 'numbered'] as const;
export type RichListKind = (typeof RICH_LIST_KINDS)[number];

/** The heading levels rich text may use. Level 1 is the page's own title, so content starts at 2. */
export const RICH_HEADINGS = [2, 3, 4, 5, 6] as const;
export type RichHeading = (typeof RICH_HEADINGS)[number];

/**
 * One block of rich text. With no other field it is a paragraph of `parts`.
 *
 * - `heading`: a heading of that level, made of `parts`.
 * - `quote`: a paragraph of a quotation. Ones side by side are one quotation.
 * - `code`: lines of code, coloured by `language`. `rule`: a line between two passages. `table`: rows of cells, each of parts.
 * - `item`: one item of a bulleted or numbered list, made of `parts`. Items next to each other of the same kind and
 *   depth are one list. `depth` (1 to 3, 1 when left out) puts an item in a list inside the item before it.
 * - `image`: a registered image, by name, as the `image` atom draws it (0014).
 * - `picture`: a picture from content, `{ src, alt, width?, height? }`, as the `image` atom's `picture` (0031). It is drawn
 *   only when its address is `https:` on a host listed in `pictureHosts` and its alt text is not blank.
 * - `leftOut`: a whole block the source had that rich-text cannot draw, in plain words. It draws nothing, and is said on
 *   the console and by `contentProblems`.
 */
/** A table inside rich text. `head` names the columns. Each cell is a list of parts. */
export interface RichTable {
  readonly caption?: string;
  readonly head?: readonly (readonly RichPart[])[];
  readonly rows: readonly (readonly (readonly RichPart[])[])[];
}

export interface RichBlock {
  readonly parts?: readonly RichPart[];
  readonly heading?: RichHeading;
  readonly item?: RichListKind;
  readonly depth?: 1 | 2 | 3;
  readonly image?: string;
  readonly picture?: ContentPicture;
  readonly leftOut?: string;
  readonly quote?: boolean;
  readonly code?: string;
  readonly language?: CodeLanguage;
  readonly rule?: boolean;
  /** Set in the middle, at the far side, or to both sides. Left out, it starts where the reading does. */
  readonly align?: Align;
  readonly table?: RichTable;
}

/** A paragraph: the first kind of block, and still the most common. */
export type RichParagraph = RichBlock;

/** Rich text: a list of blocks. */
export type RichText = readonly RichBlock[];

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads the value as rich text, keeping only the blocks and parts that have the right shape. */
function asRichText(value: unknown, warn: (message: string) => void): RichBlock[] {
  if (value === undefined || value === null || value === '') return [];
  if (!Array.isArray(value)) {
    warn('InRegisterAi: rich-text was given something that is not a list of blocks. Nothing is drawn.');
    return [];
  }
  const blocks: RichBlock[] = [];
  for (const block of value as readonly unknown[]) {
    if (!isRecord(block)) {
      warn('InRegisterAi: rich-text was given a block that is not an object. It is left out.');
      continue;
    }
    const parts = block['parts'];
    if (parts !== undefined && !Array.isArray(parts)) {
      warn('InRegisterAi: rich-text was given a block whose parts are not a list. It is left out.');
      continue;
    }
    blocks.push({ ...(block as RichBlock), parts: Array.isArray(parts) ? (parts as readonly unknown[]).filter(isRecord) : [] });
  }
  return blocks;
}

/** The look of a link inside rich text: the same as the `link` atom's. */
const LINK_LOOK = 'ir:ir-focus ir:underline ir:decoration-(length:--link-line-width) ir:decoration-(color:--link-line-colour) ir:underline-offset-(--link-underline-offset)';

/** The look of a list inside rich text: the same as the `list` atom's. */
const LIST_LOOK = 'ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-1 ir:ps-ir-5 ir:marker:text-ir-muted';

/** A heading inside rich text: the brand's heading face, sized by its level from the type scale. */
/** The brand's heading face, weight, case and tracking for each level. Level 5 and 6 take the smallest rank's. */
const HEADING_TYPE: Readonly<Record<RichHeading, string>> = { 2: 'ir:ir-type-heading-2', 3: 'ir:ir-type-heading-3', 4: 'ir:ir-type-heading-4', 5: 'ir:ir-type-heading-4', 6: 'ir:ir-type-heading-4' };

const HEADING_SIZE: Readonly<Record<RichHeading, string>> = { 2: 'ir-size-heading', 3: 'ir-size-title', 4: 'ir-size-lede', 5: 'ir-size-body', 6: 'ir-size-body' };

/** The element set where its block says, if it says. */
function aligned<T extends HTMLElement>(element: T, block: RichBlock): T {
  if (isAlign(block.align)) element.classList.add(ALIGN_LOOKS[block.align]);
  return element;
}

/** A list being drawn, and the item last added to it, which a deeper list goes inside. */
interface OpenList {
  readonly element: HTMLElement;
  readonly kind: RichListKind;
  readonly depth: number;
  last: HTMLElement | undefined;
}

/** Lines of code inside rich text, drawn as the `code-sample` atom draws them. */
function codeBlock(code: string, language: unknown): Node {
  const frame = document.createElement('pre');
  frame.dir = 'ltr';
  frame.tabIndex = 0;
  frame.className = 'ir:ir-focus ir:ir-frame-rule ir:max-w-full ir:overflow-x-auto ir:rounded-ir-card ir:bg-ir-highlight ir:p-ir-4 ir:text-start ir:font-ir-code ir:text-ir-size-small ir:leading-relaxed ir:text-ir-ink';
  const lines = document.createElement('code');
  lines.className = 'ir:font-ir-code';
  lines.textContent = code;
  if (isCodeLanguage(language)) {
    const paint = (): void => {
      // Text typed since it was asked for is left as it is.
      if (held.colour === undefined || lines.textContent !== code) return;
      lines.replaceChildren(...held.colour.colourCode(code, language).map(part => {
        if (part.kind === undefined) return document.createTextNode(part.text);
        const span = document.createElement('span');
        span.className = CODE_CLASSES[part.kind];
        span.textContent = part.text;
        return span;
      }));
    };
    if (held.colour !== undefined) paint();
    else loadColour(paint);
  }
  frame.append(lines);
  return frame;
}

/**
 * `ir-rich-text`: paragraphs, headings, bulleted and numbered lists and pictures, with bold, emphasis, links and line
 * breaks, with quotations, code, rules and tables, and marks on words (`rich-marks.ts`). Text slot `strucklabel` is what a
 * screen reader hears before struck words. Props: `value`, `size` (a step of the brand's size scale, body when left out), `leading` (a step of the brand's
 * leading scale, or a step per screen, as on `text`), and one look for all its pictures:
 * `picturebacking` (a step of the surface scale), `picturepadding` (a step of the space scale), `pictureround` (a step of the radius
 * scale) and `pictureedge` (the brand's thin rule round each picture).
 *
 * `value` is structured data (see `RichText`), handed in as a property, or as JSON in the attribute.
 * Every word is drawn as plain text, so nothing in the content can become markup. A link to an address
 * that is not safe is drawn as plain words, with a warning on the console. A link with `opens: new` follows the rules of
 * `outside-link`: `rel="noopener noreferrer"`, the brand's new window symbol, and the words of the `newwindowlabel` text slot.
 * `tone` is a step of the tone scale for every word: paragraphs, headings, items and links. A link keeps its line under it, so
 * it is still known as a link when its colour is that of the words round it (WCAG 1.4.1).
 * `iconsize` and `icontone` are steps of the icon and tone scales for that symbol, as on `outside-link`. A picture is a registered image, named, or
 * a picture from content under the rules of 0031; one that cannot be drawn draws nothing, with a warning. What the source had and rich-text cannot draw is marked
 * `leftOut` in the value, and is said once on the console.
 */
export class IrRichText extends IrBlock {
  static readonly observedAttributes = ['value', 'size', 'tone', 'leading', 'newwindowlabel', 'strucklabel', 'iconsize', 'icontone', 'picturebacking', 'picturepadding', 'pictureround', 'pictureedge'] as const;

  #value: unknown;
  /** Whether the block has been given a value, and drawn it, at least once. */
  #given = false;
  /** Whether it woke over text a server drew. */
  #served = false;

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
    // Over HTML a server drew, the text is there before the page hands the block its value: it is kept until then (issue 184).
    if (this.value === undefined && !this.#given && this.childNodes.length > 0) {
      this.#served = true;
      return;
    }
    this.#given = this.value !== undefined || this.#given;
    const size = this.scaleStep('size', '');
    this.paint(`ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-3 ir:font-ir-body ${size === '' ? 'ir:text-ir-size-body' : `ir-size-${size}`} ${this.#tone() || 'ir:text-ir-ink'} ${this.space(['leading'])}`);
    const said = new Set<string>();
    const warn = (message: string): void => {
      if (said.has(message)) return;
      said.add(message);
      console.warn(message);
    };
    const drawn: Node[] = [];
    let lists: OpenList[] = [];
    let quotation: HTMLElement | undefined;
    for (const block of asRichText(this.value, warn)) {
      if (block.quote === true && block.leftOut === undefined) {
        lists = [];
        if (quotation === undefined) {
          quotation = document.createElement('blockquote');
          quotation.className = 'ir:ir-frame-quote ir:ir-type-quote ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-2 ir:py-ir-1 ir:ps-ir-4';
          drawn.push(quotation);
        }
        const paragraph = document.createElement('p');
        this.#parts(paragraph, block, warn);
        quotation.append(aligned(paragraph, block));
        continue;
      }
      quotation = undefined;
      if (block.item !== undefined) {
        this.#item(block, lists, drawn, warn);
        continue;
      }
      lists = [];
      const node = this.#block(block, warn);
      if (node !== undefined) drawn.push(node);
    }
    // The same text drawn again, or over the server's, takes nothing out.
    this.fillWith(this, drawn);
    this.#holdOtherBrands();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A block drawn off the page could not tell which brand is in force; now it can (issue 134).
    this.#holdOtherBrands();
  }

  disconnectedCallback(): void {
    followBrand(this, undefined);
  }

  /** A picture with one picture per brand keeps the ones the brand in force does not show held, and follows the brand (issue 134). */
  #holdOtherBrands(): void {
    const branded = this.querySelector('img[class*="ir-img-"]') !== null;
    const again = (): void => holdOtherBrands(this, false);
    // A server's picture that the brand hides asks for no file before the page is laid out (issue 445).
    if (branded && this.isConnected) (this.#served ? onceLaidOut : onceWhole)(this, again);
    followBrand(this, branded ? again : undefined);
  }

  /** The class of the tone every word takes, or nothing. */
  #tone(): string {
    return this.space(['tone']);
  }

  /**
   * The look every picture in the text shares: a backing (a step of the surface scale), room round it (a step of the space scale),
   * a corner (a step of the radius scale) and the brand's thin rule round it. Left out, a picture is drawn as it always was.
   */
  #pictureLook(): string {
    const step = (name: string, prefix: string): string => {
      const value = this.scaleStep(name, '');
      return value === '' ? '' : `${prefix}-${value}`;
    };
    const backed = this.hasAttribute('picturebacking') || this.hasAttribute('picturepadding') ? 'ir:box-border' : '';
    return ['ir:h-auto', step('picturebacking', 'ir-backing'), step('picturepadding', 'ir-padding'), step('pictureround', 'ir-round'), this.flag('pictureedge') ? 'ir:ir-frame-rule' : '', backed].filter(name => name !== '').join(' ');
  }

  /** A block that is not a list item: a heading, a picture, a paragraph, or nothing for a block left out. */
  #block(block: RichBlock, warn: (message: string) => void): Node | undefined {
    if (typeof block.leftOut === 'string') {
      warn(`InRegisterAi: rich-text was given ${block.leftOut}, which it does not draw. It is left out.`);
      return undefined;
    }
    if (typeof block.image === 'string') {
      const drawn = registeredPictures(block.image, this.language(), this.#pictureLook());
      if ('missing' in drawn) {
        const why = drawn.missing === 'name' ? 'is not a registered image' : 'has no alt text in this language';
        warn(`InRegisterAi: rich-text left out the picture ${JSON.stringify(block.image)}, which ${why}.`);
        return undefined;
      }
      const box = document.createElement('div');
      box.className = 'ir:min-w-0';
      box.append(...drawn.pictures);
      return box;
    }
    if (block.picture !== undefined) {
      const drawn = contentPicture(block.picture, this.#pictureLook());
      if ('missing' in drawn) {
        warn(`InRegisterAi: rich-text left out a picture ${drawn.why}.`);
        return undefined;
      }
      const box = document.createElement('div');
      box.className = 'ir:min-w-0';
      box.append(...drawn.pictures);
      return box;
    }
    if (block.rule === true) {
      const rule = document.createElement('hr');
      rule.className = 'ir:w-full ir:ir-frame-rule ir:border-x-0 ir:border-b-0';
      return rule;
    }
    if (typeof block.code === 'string') return codeBlock(block.code, block.language);
    if (block.table !== undefined) return this.#table(block.table, warn);
    if (block.heading !== undefined) {
      const level = (RICH_HEADINGS as readonly unknown[]).includes(block.heading) ? block.heading : undefined;
      if (level === undefined) warn(`InRegisterAi: rich-text was given a heading of level ${JSON.stringify(block.heading)}. Only 2 to 6 are drawn as headings, so it is drawn as a paragraph.`);
      else {
        const heading = document.createElement(`h${level}`);
        heading.className = `${HEADING_TYPE[level]} ir:font-(weight:--heading-weight) ir:leading-tight ${this.#tone() === '' ? 'ir:text-ir-ink ' : ''}${HEADING_SIZE[level]}`;
        this.#parts(heading, block, warn);
        return aligned(heading, block);
      }
    }
    const paragraph = document.createElement('p');
    this.#parts(paragraph, block, warn);
    return aligned(paragraph, block);
  }

  /** A table, in a box that scrolls sideways and is reached from the keyboard, so it never widens the page. */
  #table(table: RichTable, warn: (message: string) => void): Node | undefined {
    const rows: unknown = (table as { rows?: unknown } | null)?.rows;
    if (!Array.isArray(rows)) {
      warn('InRegisterAi: rich-text was given a table with no list of rows. It is left out.');
      return undefined;
    }
    const row = (cells: unknown, tag: 'th' | 'td'): HTMLTableRowElement => {
      const line = document.createElement('tr');
      for (const parts of Array.isArray(cells) ? (cells as readonly unknown[]) : []) {
        const cell = tag === 'th' ? document.createElement('th') : document.createElement('td');
        if (tag === 'th') cell.setAttribute('scope', 'col');
        cell.className = `ir:ir-rich-cell ${tag === 'th' ? 'ir:font-(weight:--weight-bold)' : ''}`;
        this.#parts(cell, { parts: Array.isArray(parts) ? (parts as readonly unknown[]).filter(isRecord) : [] }, warn);
        line.append(cell);
      }
      return line;
    };
    const drawn = document.createElement('table');
    drawn.className = 'ir:w-full ir:border-collapse ir:text-start';
    if (typeof table.caption === 'string' && table.caption !== '') {
      const caption = document.createElement('caption');
      caption.className = 'ir:pb-ir-2 ir:text-start ir:text-ir-muted';
      caption.textContent = table.caption;
      drawn.append(caption);
    }
    if (Array.isArray(table.head) && table.head.length > 0) {
      const head = document.createElement('thead');
      head.append(row(table.head, 'th'));
      drawn.append(head);
    }
    const body = document.createElement('tbody');
    body.append(...rows.map(cells => row(cells, 'td')));
    drawn.append(body);
    const box = document.createElement('div');
    box.className = 'ir:ir-focus ir:min-w-0 ir:overflow-x-auto';
    box.tabIndex = 0;
    box.append(drawn);
    return box;
  }

  /** One list item. It joins the open list of its kind and depth, or starts one, inside the item before it when deeper. */
  #item(block: RichBlock, lists: OpenList[], drawn: Node[], warn: (message: string) => void): void {
    const kind: RichListKind = block.item === 'numbered' ? 'numbered' : 'bullets';
    if (!(RICH_LIST_KINDS as readonly unknown[]).includes(block.item)) warn(`InRegisterAi: rich-text was given a list item of the kind ${JSON.stringify(block.item)}. It is drawn as a bulleted item.`);
    const depth = Math.min(3, Math.max(1, Math.trunc(Number(block.depth ?? 1)) || 1));
    while (lists.length > 0 && (lists[lists.length - 1]?.depth ?? 0) > depth) lists.pop();
    const top = lists[lists.length - 1];
    if (top !== undefined && top.depth === depth && top.kind !== kind) lists.pop();
    let open = lists[lists.length - 1];
    if (open === undefined || open.depth < depth) {
      const element = document.createElement(kind === 'numbered' ? 'ol' : 'ul');
      element.className = `${LIST_LOOK} ${kind === 'numbered' ? 'ir:list-decimal' : 'ir:list-disc'}`;
      const parent = open?.last;
      if (parent === undefined) drawn.push(element);
      else {
        element.classList.add('ir:pt-ir-1');
        parent.append(element);
      }
      open = { element, kind, depth, last: undefined };
      lists.push(open);
    }
    const item = document.createElement('li');
    this.#parts(item, block, warn);
    aligned(item, block);
    open.element.append(item);
    open.last = item;
  }

  #parts(into: HTMLElement, block: RichBlock, warn: (message: string) => void): void {
    for (const part of block.parts ?? []) {
      const node = this.#part(part, warn);
      if (node !== undefined) into.append(node);
    }
  }

  #part(part: RichPart, warn: (message: string) => void): Node | undefined {
    const words = typeof part.text === 'string' && part.text !== '';
    if (typeof part.leftOut === 'string') warn(`InRegisterAi: rich-text was given ${part.leftOut}, which it does not draw. ${words ? 'Its words are kept.' : 'It is left out.'}`);
    if (part.break === true) return document.createElement('br');
    if (!words || typeof part.text !== 'string') return typeof part.leftOut === 'string' ? undefined : document.createTextNode('');
    let node: Node = markedWords(part.text, part, this.getAttribute('strucklabel') ?? '');
    if (typeof part.link === 'string') {
      if (!isSafeAddress(part.link)) {
        warn(`InRegisterAi: rich-text left out a link to ${JSON.stringify(part.link)}. Only https:, http:, mailto:, tel:, / and # addresses are kept. The words are still shown.`);
        return node;
      }
      const link = document.createElement('a');
      link.href = part.link.trim();
      link.className = LINK_LOOK.replace('ir:underline', `${this.#tone() || 'ir:text-ir-ink'} ir:underline`);
      link.append(node);
      const fresh = opensNew(this, part.opens);
      markOpens(link, fresh);
      if (fresh) {
        // The symbol sits in a box of no height, centred on the small letters, so a line is as high with the link as without.
        const box = document.createElement('span');
        box.className = 'ir:ms-ir-1 ir:inline-flex ir:h-0 ir:items-center ir:align-middle';
        box.append(stepIcon(newWindowIcon(), this.scaleStep('iconsize', ''), this.scaleStep('icontone', '')));
        link.append(box, newWindowWords(this));
      }
      node = link;
    }
    return node;
  }
}
