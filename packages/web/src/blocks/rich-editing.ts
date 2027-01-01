/**
 * The editing itself, loaded the first time a page has an editor to type in, so no other page pays for it.
 *
 * The blocks are the truth. Plain typing is left to the browser and read back into them. Everything that could bring in
 * structure or looks of its own (paste, drop, Enter, formatting, joining blocks) is stopped, done to the blocks, and drawn
 * again. Pasted and dropped content is read as plain text only, so nothing from outside is ever markup.
 */
import { isSafeAddress } from '../address.ts';
import { isCodeLanguage } from '../code-colour-load.ts';
import { drawBlocks } from './rich-editor-draw.ts';
import { clearLook, deleteRange, empty, hasMark, insertRule, insertText, lengthOf, marksAt, mergeBack, ordered, setAlign, setKind, setLink, setMark, shiftDepth, splitBlock, textOf, tidy, toValue, type Block, type Changed, type Place, type Run, type TextBlock, type TextKind } from './rich-model.ts';
import { ALIGNS, isAlign, isStep, type Align, type MarkName } from './rich-marks.ts';

/** What a button may ask the editor to do. The card of the behaviour `format-text` lists the same names. */
export const COMMANDS = ['bold', 'emphasis', 'underline', 'strike', 'code', 'link', 'paragraph', 'heading-2', 'heading-3', 'heading-4', 'quote', 'bullets', 'numbered', 'code-block', 'indent', 'outdent', 'undo', 'redo', 'highlight', 'subscript', 'superscript', 'clear', 'rule', 'align-start', 'align-center', 'align-end', 'align-justify'] as const;
export type Command = (typeof COMMANDS)[number];

const MARKS: Partial<Record<Command, MarkName>> = { bold: 'bold', emphasis: 'emphasis', underline: 'underline', strike: 'strike', code: 'code', highlight: 'mark', subscript: 'sub', superscript: 'sup' };
const ALIGNED: Partial<Record<Command, Align | 'start'>> = { 'align-start': 'start', ...Object.fromEntries(ALIGNS.map(align => [`align-${align}`, align])) };
const KINDS: Partial<Record<Command, TextKind>> = { paragraph: 'p', 'heading-2': 'h2', 'heading-3': 'h3', 'heading-4': 'h4', quote: 'quote', bullets: 'bullets', numbered: 'numbered', 'code-block': 'code' };
const TYPES: Readonly<Record<string, Command>> = { formatBold: 'bold', formatItalic: 'emphasis', formatUnderline: 'underline', formatStrikeThrough: 'strike', historyUndo: 'undo', historyRedo: 'redo', formatSubscript: 'subscript', formatSuperscript: 'superscript', formatJustifyCenter: 'align-center', formatJustifyFull: 'align-justify', formatRemove: 'clear' };
const TAGS: Readonly<Record<string, MarkName>> = { strong: 'bold', b: 'bold', em: 'emphasis', i: 'emphasis', u: 'underline', del: 'strike', s: 'strike', strike: 'strike', code: 'code', kbd: 'key', mark: 'mark', sub: 'sub', sup: 'sup' };
/** How many steps back are kept, and how long a pause in typing starts a new one. */
const MOST_UNDO = 100;
const PAUSE = 1000;

export interface EditingHost {
  readonly surface: HTMLElement;
  blocks(): Block[];
  keep(blocks: Block[]): void;
  language(): string;
  /** Told after every change with the new value. */
  changed(value: unknown): void;
  /** Told when the selection moved or what it holds changed. */
  selected(): void;
  editable(): boolean;
}

export interface Editing {
  run(command: Command, address?: string): void;
  /** The commands that are on for the selection, such as `bold` in bold words. */
  active(): Command[];
  /** Forgets the selection and the steps back, for a new value from the page. */
  reset(): void;
  detach(): void;
}

interface Selected {
  readonly from: Place;
  readonly to: Place;
}

/** The text nodes and line breaks of one block, in order, without the lists inside it. */
function leaves(block: Node, out: Node[] = []): Node[] {
  for (const node of block.childNodes) {
    if (node.nodeType === 3) out.push(node);
    else if (node instanceof HTMLBRElement) {
      if (node.dataset['irFiller'] === undefined) out.push(node);
    } else if (node instanceof HTMLElement && !node.matches('ul, ol')) leaves(node, out);
  }
  return out;
}

const sizeOf = (node: Node): number => (node.nodeType === 3 ? (node.textContent?.length ?? 0) : 1);

/** Reads the words of one element into runs, with the marks of what stands round them. Only strings are ever kept. */
function read(node: Node, look: Omit<Run, 'text'>, into: Run[]): void {
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      // A browser may type a space as one that does not break, to keep it seen.
      const text = (child.textContent ?? '').replace(/\u00a0/g, ' ');
      if (text !== '') into.push({ ...look, text });
      continue;
    }
    if (!(child instanceof HTMLElement) || child.matches('ul, ol, script, style, template')) continue;
    if (child.localName === 'br') {
      if (child.dataset['irFiller'] === undefined) into.push({ ...look, text: '\n' });
      continue;
    }
    const next: Record<string, unknown> = { ...look };
    const mark = TAGS[child.localName];
    if (mark !== undefined) next[mark] = true;
    const { irTone, irWash, irLink, irOpens } = child.dataset;
    if (isStep(irTone)) next['tone'] = irTone;
    if (isStep(irWash)) next['wash'] = irWash;
    if (child.localName === 'a') {
      const link = irLink ?? child.getAttribute('href') ?? '';
      if (link !== '') next['link'] = link;
      if (irOpens === 'new' || irOpens === 'here') next['opens'] = irOpens;
    }
    read(child, next as Omit<Run, 'text'>, into);
  }
}

/** The page's elements read back into blocks. What cannot be typed in is taken from the blocks as they were. */
export function readBlocks(surface: HTMLElement, held: readonly Block[]): Block[] {
  const out: Block[] = [];
  const text = (element: Node, kind: TextKind, extra: Partial<TextBlock> = {}): void => {
    const runs: Run[] = [];
    read(element, {}, runs);
    const align = (element as HTMLElement).dataset?.['irAlign'];
    out.push({ kind, runs: tidy(kind === 'code' ? [{ text: runs.map(one => one.text).join('') }] : runs), ...(isAlign(align) ? { align } : {}), ...extra });
  };
  const walk = (node: Node, depth: number, quoted: boolean): void => {
    let loose: Node[] = [];
    const flush = (): void => {
      if (loose.length === 0) return;
      const runs: Run[] = [];
      read({ childNodes: loose } as unknown as Node, {}, runs);
      if (runs.length > 0) out.push({ kind: quoted ? 'quote' : 'p', runs: tidy(runs) });
      loose = [];
    };
    for (const child of node.childNodes) {
      if (!(child instanceof HTMLElement) || !child.matches('ul, ol, blockquote, pre, h1, h2, h3, h4, h5, h6, p, div')) {
        loose.push(child);
        continue;
      }
      flush();
      const kept = child.dataset['irOther'];
      if (kept !== undefined) {
        const block = held[Number(kept)];
        if (block?.kind === 'other') out.push(block);
      } else if (child.matches('ul, ol')) {
        const kind: TextKind = child.localName === 'ol' ? 'numbered' : 'bullets';
        for (const item of child.children) {
          text(item, kind, { depth: Math.min(3, depth) });
          for (const inner of item.querySelectorAll(':scope > ul, :scope > ol')) walk({ childNodes: [inner] } as unknown as Node, depth + 1, false);
        }
      } else if (child.localName === 'blockquote') walk(child, depth, true);
      else if (child.localName === 'pre') {
        const language = child.dataset['irLanguage'];
        text(child, 'code', isCodeLanguage(language) ? { language } : {});
      } else if (/^h\d$/.test(child.localName)) text(child, `h${Math.min(6, Math.max(2, Number(child.localName.slice(1))))}` as TextKind);
      else text(child, quoted ? 'quote' : 'p');
    }
    flush();
  };
  walk(surface, 1, false);
  return out.length === 0 ? [empty()] : out;
}

export function startEditing(host: EditingHost): Editing {
  const { surface } = host;
  const doc = surface.ownerDocument;
  let selected: Selected | undefined;
  /** Marks asked for with nothing selected, for the next words typed. */
  let pending: Omit<Run, 'text'> | undefined;
  let undo: { blocks: Block[]; at: Selected | undefined }[] = [];
  let redo: { blocks: Block[]; at: Selected | undefined }[] = [];
  let typed = { type: '', when: 0 };
  let composing = false;

  const blockElement = (index: number): HTMLElement | null => surface.querySelector(`[data-ir-b="${index}"], [data-ir-other="${index}"]`);

  const placeOf = (node: Node, offset: number): Place | undefined => {
    const holder = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('[data-ir-b]');
    if (holder == null || !surface.contains(holder)) return undefined;
    // Everything before the point, counted.
    const target = node.nodeType === 3 ? node : (node.childNodes[offset] ?? null);
    let seen = 0;
    for (const leaf of leaves(holder)) {
      if (leaf === target) return { block: Number(holder.dataset['irB']), offset: seen + (node.nodeType === 3 ? offset : 0) };
      const before = target === null ? node.contains(leaf) || (leaf.compareDocumentPosition(node) & 4) !== 0 : (leaf.compareDocumentPosition(target) & 4) !== 0;
      if (before) seen += sizeOf(leaf);
    }
    return { block: Number(holder.dataset['irB']), offset: seen };
  };

  const current = (): Selected | undefined => {
    const selection = doc.getSelection();
    if (selection === null || selection.rangeCount === 0 || selection.anchorNode === null || selection.focusNode === null) return undefined;
    if (!surface.contains(selection.anchorNode) || !surface.contains(selection.focusNode)) return undefined;
    const a = placeOf(selection.anchorNode, selection.anchorOffset);
    const b = placeOf(selection.focusNode, selection.focusOffset);
    if (a === undefined || b === undefined) {
      // Everything selected: the point is on the box itself.
      const blocks = host.blocks();
      const last = blocks.length - 1;
      return selection.isCollapsed ? undefined : { from: { block: 0, offset: 0 }, to: { block: last, offset: lengthOf(blocks[last] ?? empty()) } };
    }
    const [from, to] = ordered(a, b);
    return { from, to };
  };

  const point = (place: Place): [Node, number] => {
    const element = blockElement(place.block);
    if (element === null) return [surface, 0];
    let left = place.offset;
    for (const leaf of leaves(element)) {
      const size = sizeOf(leaf);
      if (leaf.nodeType === 3 && left <= size) return [leaf, left];
      if (leaf.nodeType !== 3 && left === 0) return [leaf.parentNode as Node, [...(leaf.parentNode as Node).childNodes].indexOf(leaf as ChildNode)];
      left -= size;
    }
    const filled = element.querySelector(':scope > br[data-ir-filler]');
    return [element, filled === null ? element.childNodes.length : [...element.childNodes].indexOf(filled)];
  };

  const put = (at: Selected): void => {
    selected = at;
    // The person's place is not taken from them: a toolbar button keeps focus, and the place waits for the text to be back.
    if (doc.activeElement !== surface) return;
    const [start, from] = point(at.from);
    const [end, to] = point(at.to);
    doc.getSelection()?.setBaseAndExtent(start, from, end, to);
  };

  const remember = (): void => {
    undo.push({ blocks: host.blocks(), at: selected });
    if (undo.length > MOST_UNDO) undo.shift();
    redo = [];
  };

  const tell = (): void => {
    host.changed(toValue(host.blocks()));
    host.selected();
  };

  const redraw = (at: Selected): void => {
    drawBlocks(surface, host.blocks(), host.language());
    for (const kept of surface.querySelectorAll<HTMLElement>('[data-ir-other]')) kept.contentEditable = 'false';
    put(at);
  };

  const apply = (blocks: Block[], at: Selected): void => {
    remember();
    typed = { type: '', when: 0 };
    host.keep(blocks.length === 0 ? [empty()] : blocks);
    redraw(at);
    tell();
  };

  const at = (changed: Changed): void => apply(changed.blocks, { from: changed.caret, to: changed.caret });

  const collapsed = (range: Selected): boolean => range.from.block === range.to.block && range.from.offset === range.to.offset;

  /** The selection with nothing in it any more. */
  const cleared = (range: Selected): Changed => (collapsed(range) ? { blocks: host.blocks(), caret: range.from } : deleteRange(host.blocks(), range.from, range.to));

  const insert = (words: string, range: Selected): void => {
    if (words === '') return;
    const gone = cleared(range);
    at(insertText(gone.blocks, gone.caret, words, pending ?? marksAt(gone.blocks, gone.caret)));
    pending = undefined;
  };

  const step = (from: typeof undo, to: typeof undo): void => {
    const found = from.pop();
    if (found === undefined) return;
    to.push({ blocks: host.blocks(), at: selected });
    host.keep(found.blocks);
    typed = { type: '', when: 0 };
    redraw(found.at ?? { from: { block: 0, offset: 0 }, to: { block: 0, offset: 0 } });
    tell();
  };

  const run = (command: Command, address?: string): void => {
    if (!host.editable()) return;
    if (command === 'undo') return step(undo, redo);
    if (command === 'redo') return step(redo, undo);
    const range = current() ?? selected;
    if (range === undefined) return;
    const blocks = host.blocks();
    const mark = MARKS[command];
    if (mark !== undefined) {
      if (collapsed(range)) {
        const now = pending ?? marksAt(blocks, range.from);
        const { [mark]: on, ...rest } = now;
        // Words are set above the line or below it, never both.
        const { sub: _sub, sup: _sup, ...plain } = now;
        pending = on === true ? rest : { ...(mark === 'sub' || mark === 'sup' ? plain : rest), [mark]: true };
        selected = range;
        host.selected();
        return;
      }
      const on = !hasMark(blocks, range.from, range.to, mark);
      const other: MarkName | undefined = mark === 'sub' ? 'sup' : mark === 'sup' ? 'sub' : undefined;
      return apply(setMark(on && other !== undefined ? setMark(blocks, range.from, range.to, other, false) : blocks, range.from, range.to, mark, on), range);
    }
    if (command === 'link') {
      const wanted = (address ?? '').trim();
      if (collapsed(range) || (wanted !== '' && !isSafeAddress(wanted))) return;
      return apply(setLink(blocks, range.from, range.to, wanted === '' ? undefined : wanted), range);
    }
    if (command === 'clear') {
      if (!collapsed(range)) return apply(clearLook(blocks, range.from, range.to), range);
      // With nothing selected, the words typed next take none.
      pending = {};
      selected = range;
      return host.selected();
    }
    if (command === 'rule') {
      const gone = cleared(range);
      return at(insertRule(gone.blocks, gone.caret));
    }
    const side = ALIGNED[command];
    if (side !== undefined) return apply(setAlign(blocks, range.from, range.to, side === 'start' ? undefined : side), range);
    if (command === 'indent' || command === 'outdent') return apply(shiftDepth(blocks, range.from, range.to, command === 'indent' ? 1 : -1), range);
    const kind = KINDS[command];
    if (kind !== undefined) apply(setKind(blocks, range.from, range.to, kind), range);
  };

  const beforeInput = (event: InputEvent): void => {
    if (!host.editable()) {
      event.preventDefault();
      return;
    }
    const type = event.inputType;
    const range = current() ?? selected;
    if (range !== undefined) selected = range;
    const stop = (): void => event.preventDefault();
    if (TYPES[type] !== undefined) {
      stop();
      return run(TYPES[type] as Command);
    }
    if (type === 'insertCompositionText') return;
    if (range === undefined) return stop();
    if (type === 'insertParagraph' || type === 'insertLineBreak') {
      stop();
      const gone = cleared(range);
      return at(type === 'insertParagraph' ? splitBlock(gone.blocks, gone.caret) : insertText(gone.blocks, gone.caret, '\n', {}));
    }
    if (type === 'insertFromPaste' || type === 'insertFromDrop' || type === 'insertReplacementText' || type === 'insertFromYank' || type === 'insertFromPasteAsQuotation') {
      stop();
      // A spelling correction says which word it takes the place of.
      const target = event.getTargetRanges?.()[0];
      const from = target === undefined ? undefined : placeOf(target.startContainer, target.startOffset);
      const to = target === undefined ? undefined : placeOf(target.endContainer, target.endOffset);
      return insert(event.dataTransfer?.getData('text/plain') ?? event.data ?? '', from === undefined || to === undefined ? range : { from, to });
    }
    // Anything else that would bring in structure or looks of its own.
    if (type.startsWith('format') || /^insert(?!Text)/.test(type)) return stop();
    const across = range.from.block !== range.to.block;
    if (type.startsWith('delete')) {
      const block = host.blocks()[range.from.block];
      if (across) {
        stop();
        return at(deleteRange(host.blocks(), range.from, range.to));
      }
      if (collapsed(range) && type.endsWith('Backward') && range.from.offset === 0) {
        stop();
        return at(mergeBack(host.blocks(), range.from.block));
      }
      if (collapsed(range) && type.endsWith('Forward') && block !== undefined && range.from.offset === lengthOf(block)) {
        stop();
        if (range.from.block + 1 < host.blocks().length) at(mergeBack(host.blocks(), range.from.block + 1));
        return;
      }
    } else if (type === 'insertText' && (across || pending !== undefined)) {
      stop();
      return insert(event.data ?? '', range);
    }
    // Plain typing is the browser's. A new step back starts after a pause or a change of kind.
    const now = Date.now();
    if (typed.type !== type || now - typed.when > PAUSE) remember();
    typed = { type, when: now };
  };

  const input = (): void => {
    if (composing) return;
    const range = current();
    host.keep(readBlocks(surface, host.blocks()));
    // Anything the browser added that the blocks do not hold, such as a look of its own, goes.
    if (surface.querySelector('[data-ir-b] [style], [data-ir-b] font, [data-ir-b] span:not([data-ir-tone])') !== null && range !== undefined) redraw(range);
    else if (range !== undefined) selected = range;
    pending = undefined;
    tell();
  };

  const paste = (event: ClipboardEvent | DragEvent): void => {
    event.preventDefault();
    if (!host.editable()) return;
    const data = 'clipboardData' in event ? event.clipboardData : (event as DragEvent).dataTransfer;
    const range = current() ?? selected;
    if (range !== undefined) insert(data?.getData('text/plain') ?? '', range);
  };
  const noDrag = (event: Event): void => event.preventDefault();
  const starts = (): void => {
    composing = true;
    remember();
  };
  const ends = (): void => {
    composing = false;
    input();
  };
  const moved = (): void => {
    const range = current();
    if (range === undefined) return;
    if (selected === undefined || selected.from.block !== range.from.block || selected.from.offset !== range.from.offset) pending = undefined;
    selected = range;
    host.selected();
  };
  // A pointer puts the caret where it presses. Focus by the keyboard goes back to where the person was.
  let pressed = false;
  const down = (): void => {
    pressed = true;
    setTimeout(() => (pressed = false));
  };
  const back = (): void => {
    if (!pressed && selected !== undefined) put(selected);
  };
  surface.addEventListener('pointerdown', down);

  surface.addEventListener('beforeinput', beforeInput);
  surface.addEventListener('input', input);
  surface.addEventListener('paste', paste);
  surface.addEventListener('drop', paste);
  surface.addEventListener('dragstart', noDrag);
  surface.addEventListener('compositionstart', starts);
  surface.addEventListener('compositionend', ends);
  surface.addEventListener('focus', back);
  doc.addEventListener('selectionchange', moved);

  return {
    run,
    active() {
      const range = selected;
      if (range === undefined) return [];
      const blocks = host.blocks();
      const block = blocks[range.from.block];
      const marks = pending ?? marksAt(blocks, range.from);
      const on: Command[] = (Object.entries(MARKS) as [Command, MarkName][]).filter(([, name]) => (collapsed(range) ? marks[name] === true : hasMark(blocks, range.from, range.to, name))).map(([command]) => command);
      for (const [command, kind] of Object.entries(KINDS) as [Command, TextKind][]) if (block?.kind === kind) on.push(command);
      if (block !== undefined && block.kind !== 'other' && block.kind !== 'code') on.push(`align-${block.align ?? 'start'}`);
      if (marksAt(blocks, { block: range.from.block, offset: range.from.offset + (collapsed(range) ? 0 : 1) }).link !== undefined && block !== undefined && textOf(block) !== '') on.push('link');
      return on;
    },
    reset() {
      selected = undefined;
      pending = undefined;
      undo = [];
      redo = [];
    },
    detach() {
      surface.removeEventListener('beforeinput', beforeInput);
      surface.removeEventListener('input', input);
      surface.removeEventListener('paste', paste);
      surface.removeEventListener('drop', paste);
      surface.removeEventListener('dragstart', noDrag);
      surface.removeEventListener('compositionstart', starts);
      surface.removeEventListener('compositionend', ends);
      surface.removeEventListener('focus', back);
      surface.removeEventListener('pointerdown', down);
      doc.removeEventListener('selectionchange', moved);
    },
  };
}
