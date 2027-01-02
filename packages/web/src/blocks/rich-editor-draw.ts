/**
 * Draws the editor's blocks as the elements a person types in. Every word is set as plain text. Each text block says its
 * place in the list (`data-ir-b`), and a block that cannot be typed in says so too (`data-ir-other`), so reading the page
 * back keeps it as it was.
 */
import { isSafeAddress } from '../address.ts';
import type { Block, Run, TextBlock } from './rich-model.ts';
import { onceLaidOut, onceWhole } from './once-whole.ts';
import { ALIGN_LOOKS, markedWords } from './rich-marks.ts';
import { contentPicture, holdOtherBrands, registeredPictures } from './pictures.ts';

const LOOKS: Readonly<Record<TextBlock['kind'], string>> = {
  p: '',
  h2: 'ir:ir-type-heading-2 ir:font-(weight:--heading-weight) ir:leading-tight ir-size-heading',
  h3: 'ir:ir-type-heading-3 ir:font-(weight:--heading-weight) ir:leading-tight ir-size-title',
  h4: 'ir:ir-type-heading-4 ir:font-(weight:--heading-weight) ir:leading-tight ir-size-lede',
  h5: 'ir:ir-type-heading-4 ir:font-(weight:--heading-weight) ir:leading-tight ir-size-body',
  h6: 'ir:ir-type-heading-4 ir:font-(weight:--heading-weight) ir:leading-tight ir-size-body',
  quote: 'ir:ir-type-quote',
  bullets: '',
  numbered: '',
  code: 'ir:ir-frame-rule ir:overflow-x-auto ir:rounded-ir-card ir:bg-ir-highlight ir:p-ir-4 ir:font-ir-code ir:text-ir-size-small ir:leading-relaxed ir:whitespace-pre-wrap',
};
const LIST = 'ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-1 ir:ps-ir-5 ir:marker:text-ir-muted';

/** An empty block, or one that ends with a new line, needs a line break the browser can put the caret on. It is not text. */
function filler(): HTMLBRElement {
  const br = document.createElement('br');
  br.dataset['irFiller'] = '';
  return br;
}

function run(one: Run): Node[] {
  const { link, opens, wash, tone } = one;
  return one.text.split('\n').flatMap((words, index) => {
    const out: Node[] = index > 0 ? [document.createElement('br')] : [];
    if (words === '') return out;
    let node = markedWords(words, one);
    if (wash !== undefined || tone !== undefined) {
      const element = node as HTMLElement;
      // What was asked for is kept on the element it dresses, so reading the text back does not lose it.
      if (tone !== undefined) element.dataset['irTone'] = tone;
      if (wash !== undefined) (element.matches('mark') ? element : element.querySelector('mark'))?.setAttribute('data-ir-wash', wash);
    }
    if (link !== undefined) {
      const anchor = document.createElement('a');
      if (isSafeAddress(link)) anchor.href = link.trim();
      anchor.dataset['irLink'] = link;
      if (opens !== undefined) anchor.dataset['irOpens'] = opens;
      anchor.className = 'ir:underline ir:decoration-(length:--link-line-width) ir:underline-offset-(--link-underline-offset)';
      anchor.append(node);
      node = anchor;
    }
    out.push(node);
    return out;
  });
}

function fill(element: HTMLElement, block: TextBlock): void {
  if (block.align !== undefined) {
    // Kept on the element, so reading the text back does not lose it.
    element.dataset['irAlign'] = block.align;
    element.classList.add(ALIGN_LOOKS[block.align]);
  }
  element.append(...block.runs.flatMap(run));
  const last = block.runs[block.runs.length - 1]?.text;
  if (last === undefined || last.endsWith('\n')) element.append(filler());
}

/** A picture, a rule or a table: shown, kept, and not typed in. */
function other(block: Extract<Block, { kind: 'other' }>, at: number, language: string): HTMLElement {
  const box = document.createElement('div');
  box.dataset['irOther'] = String(at);
  box.className = 'ir:min-w-0';
  const { raw } = block;
  if (raw.rule === true) {
    const rule = document.createElement('hr');
    rule.className = 'ir:w-full ir:ir-frame-rule ir:border-x-0 ir:border-b-0';
    box.append(rule);
  } else if (typeof raw.image === 'string') {
    const drawn = registeredPictures(raw.image, language, 'ir:h-auto');
    if (!('missing' in drawn)) box.append(...drawn.pictures);
  } else if (raw.picture !== undefined) {
    const drawn = contentPicture(raw.picture, 'ir:h-auto');
    if (!('missing' in drawn)) box.append(...drawn.pictures);
  } else if (raw.table !== undefined && Array.isArray(raw.table.rows)) {
    const table = document.createElement('table');
    const body = document.createElement('tbody');
    for (const cells of [...(raw.table.head === undefined ? [] : [raw.table.head]), ...raw.table.rows]) {
      const row = document.createElement('tr');
      for (const parts of Array.isArray(cells) ? cells : []) {
        const cell = document.createElement('td');
        cell.className = 'ir:ir-rich-cell';
        cell.textContent = (Array.isArray(parts) ? parts : []).map(part => part?.text ?? '').join('');
        row.append(cell);
      }
      body.append(row);
    }
    table.append(body);
    box.append(table);
  }
  return box;
}

export function drawBlocks(surface: HTMLElement, blocks: readonly Block[], language: string): void {
  const drawn: HTMLElement[] = [];
  /** The open lists, outermost first. */
  let lists: { element: HTMLElement; kind: string }[] = [];
  let quotation: HTMLElement | undefined;
  blocks.forEach((block, at) => {
    if (block.kind === 'bullets' || block.kind === 'numbered') {
      quotation = undefined;
      const depth = block.depth ?? 1;
      lists = lists.slice(0, depth);
      if (lists.length === depth && lists[depth - 1]?.kind !== block.kind) lists.pop();
      while (lists.length < depth) {
        const element = document.createElement(block.kind === 'numbered' ? 'ol' : 'ul');
        element.className = `${LIST} ${block.kind === 'numbered' ? 'ir:list-decimal' : 'ir:list-disc'}`;
        const holder = lists[lists.length - 1]?.element.lastElementChild;
        if (holder == null) drawn.push(element);
        else holder.append(element);
        lists.push({ element, kind: block.kind });
      }
      const item = document.createElement('li');
      item.dataset['irB'] = String(at);
      fill(item, block);
      lists[lists.length - 1]?.element.append(item);
      return;
    }
    lists = [];
    if (block.kind === 'quote') {
      if (quotation === undefined) {
        quotation = document.createElement('blockquote');
        quotation.className = 'ir:ir-frame-quote ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-2 ir:py-ir-1 ir:ps-ir-4';
        drawn.push(quotation);
      }
    } else quotation = undefined;
    if (block.kind === 'other') {
      drawn.push(other(block, at, language));
      return;
    }
    const element = block.kind === 'code' ? document.createElement('pre') : block.kind === 'quote' || block.kind === 'p' ? document.createElement('p') : document.createElement(block.kind);
    element.className = LOOKS[block.kind];
    element.dataset['irB'] = String(at);
    if (block.kind === 'code') {
      element.dir = 'ltr';
      if (block.language !== undefined) element.dataset['irLanguage'] = block.language;
    }
    fill(element, block);
    if (block.kind === 'quote') quotation?.append(element);
    else drawn.push(element);
  });
  // The same words over a server's page take nothing out (issue 184).
  const now = surface.childNodes;
  const same = now.length === drawn.length && drawn.every((node, at) => now[at]?.isEqualNode(node) === true);
  if (!same) surface.replaceChildren(...drawn);
  // Another brand's picture is hidden, so it would never load (issue 134). Which one it is takes a computed style, so it is asked
  // once the page is whole, and over a server's page once that is laid out (issues 375, 445).
  if (surface.querySelector('img[class*="ir-img-"]') !== null) (same ? onceLaidOut : onceWhole)(surface, () => holdOtherBrands(surface, false));
}
