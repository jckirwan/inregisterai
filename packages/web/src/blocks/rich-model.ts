/**
 * What the rich text editor holds: blocks of words with marks, as plain values. Every change to the text is a function from
 * one list of blocks to another, so none of it needs a page, and nothing in it is ever markup.
 */
import { isSafeAddress } from '../address.ts';
import { isAlign, isStep, MARK_NAMES, type Align, type MarkName, type Marks } from './rich-marks.ts';
import type { RichBlock, RichPart } from './rich-text.ts';

export interface Run extends Marks {
  /** A new line inside a block is the character `\n`. */
  readonly text: string;
  readonly link?: string;
  readonly opens?: 'here' | 'new';
  readonly leftOut?: string;
}

export const TEXT_KINDS = ['p', 'h2', 'h3', 'h4', 'h5', 'h6', 'quote', 'bullets', 'numbered', 'code'] as const;
export type TextKind = (typeof TEXT_KINDS)[number];

export interface TextBlock {
  readonly kind: TextKind;
  readonly runs: readonly Run[];
  /** How deep a list item sits, from 1 to 3. */
  readonly depth?: number;
  readonly align?: Align;
  readonly language?: RichBlock['language'];
}

/** A block the editor keeps as it is and cannot type in: a picture, a rule, a table, or what was left out. */
export interface OtherBlock {
  readonly kind: 'other';
  readonly raw: RichBlock;
}

export type Block = TextBlock | OtherBlock;

/** A place in the text: a block, and how many characters into it. */
export interface Place {
  readonly block: number;
  readonly offset: number;
}

export interface Changed {
  readonly blocks: Block[];
  readonly caret: Place;
}

export const textOf = (block: Block): string => (block.kind === 'other' ? '' : block.runs.map(run => run.text).join(''));
export const lengthOf = (block: Block): number => textOf(block).length;
const isList = (kind: TextKind): boolean => kind === 'bullets' || kind === 'numbered';
const isHeading = (kind: TextKind): boolean => /^h\d$/.test(kind);
export const empty = (kind: TextKind = 'p'): TextBlock => ({ kind, runs: [] });
const aligned = (block: { readonly align?: unknown }): { align?: Align } => (isAlign(block.align) ? { align: block.align } : {});

const sameLook = (a: Run, b: Run): boolean => {
  const { text: _a, ...left } = a;
  const { text: _b, ...right } = b;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key => (left as Record<string, unknown>)[key] === (right as Record<string, unknown>)[key]);
};

/** Runs with nothing empty, and neighbours that look the same made one. */
export function tidy(runs: readonly Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    if (run.text === '') continue;
    const last = out[out.length - 1];
    if (last !== undefined && sameLook(last, run)) out[out.length - 1] = { ...last, text: last.text + run.text };
    else out.push(run);
  }
  return out;
}

function cut(runs: readonly Run[], at: number): [Run[], Run[]] {
  const before: Run[] = [];
  const after: Run[] = [];
  let seen = 0;
  for (const run of runs) {
    const room = Math.max(0, Math.min(run.text.length, at - seen));
    if (room > 0) before.push({ ...run, text: run.text.slice(0, room) });
    if (room < run.text.length) after.push({ ...run, text: run.text.slice(room) });
    seen += run.text.length;
  }
  return [before, after];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A block the editor keeps as it came, without any link that would not be made one, however deep it lies. */
function safeLinks(value: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (Array.isArray(value)) return value.map(one => safeLinks(one, depth + 1));
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).flatMap(([name, one]) => (name === 'link' && typeof one === 'string' && !isSafeAddress(one) ? [] : [[name, safeLinks(one, depth + 1)]])));
}

function runOf(part: RichPart): Run | undefined {
  const text = part.break === true ? '\n' : typeof part.text === 'string' ? part.text : '';
  if (text === '') return undefined;
  const run: Record<string, unknown> = { text };
  for (const name of MARK_NAMES) if (part[name] === true) run[name] = true;
  if (isStep(part.wash)) run['wash'] = part.wash;
  if (isStep(part.tone)) run['tone'] = part.tone;
  if (typeof part.link === 'string' && isSafeAddress(part.link)) run['link'] = part.link;
  if (part.opens === 'new' || part.opens === 'here') run['opens'] = part.opens;
  if (typeof part.leftOut === 'string') run['leftOut'] = part.leftOut;
  return run as unknown as Run;
}

/** A value of `rich-text`, as blocks to edit. There is always at least one block to type in. */
export function toBlocks(value: unknown): Block[] {
  const blocks: Block[] = [];
  for (const raw of Array.isArray(value) ? (value as readonly unknown[]) : []) {
    if (!isRecord(raw)) continue;
    const block = raw as RichBlock;
    if (block.rule === true || block.table !== undefined || block.image !== undefined || block.picture !== undefined || block.leftOut !== undefined) {
      blocks.push({ kind: 'other', raw: safeLinks(block) as RichBlock });
      continue;
    }
    if (typeof block.code === 'string') {
      blocks.push({ kind: 'code', runs: tidy([{ text: block.code }]), ...(block.language === undefined ? {} : { language: block.language }) });
      continue;
    }
    const runs = tidy((Array.isArray(block.parts) ? block.parts : []).filter(isRecord).flatMap(part => runOf(part as RichPart) ?? []));
    const level = block.heading;
    const kind: TextKind = block.quote === true ? 'quote' : block.item !== undefined ? (block.item === 'numbered' ? 'numbered' : 'bullets') : level !== undefined && level >= 2 && level <= 6 ? (`h${level}` as TextKind) : 'p';
    blocks.push({ kind, runs, ...aligned(block), ...(isList(kind) ? { depth: Math.min(3, Math.max(1, Math.trunc(Number(block.depth ?? 1)) || 1)) } : {}) });
  }
  return blocks.length === 0 ? [empty()] : blocks;
}

function partsOf(runs: readonly Run[]): RichPart[] {
  return runs.flatMap(run => {
    const { text, ...look } = run;
    return text.split('\n').flatMap((line, index): RichPart[] => [...(index > 0 ? [{ break: true }] : []), ...(line === '' ? [] : [{ ...look, text: line }])]);
  });
}

/** The blocks as a value of `rich-text`. One empty paragraph alone is an empty value. */
export function toValue(blocks: readonly Block[]): RichBlock[] {
  if (blocks.length === 1 && blocks[0]?.kind === 'p' && lengthOf(blocks[0]) === 0) return [];
  return blocks.map(block => {
    if (block.kind === 'other') return block.raw;
    if (block.kind === 'code') return { code: textOf(block), ...(block.language === undefined ? {} : { language: block.language }) };
    const parts = partsOf(block.runs);
    const align = aligned(block);
    if (block.kind === 'quote') return { quote: true, ...align, parts };
    if (block.kind === 'bullets' || block.kind === 'numbered') return { item: block.kind, ...((block.depth ?? 1) > 1 ? { depth: block.depth as 2 | 3 } : {}), ...align, parts };
    if (isHeading(block.kind)) return { heading: Number(block.kind.slice(1)) as 2, ...align, parts };
    return { ...align, parts };
  });
}

/** Two places in the order they stand in the text. */
export function ordered(a: Place, b: Place): [Place, Place] {
  return a.block < b.block || (a.block === b.block && a.offset <= b.offset) ? [a, b] : [b, a];
}

export function deleteRange(blocks: readonly Block[], a: Place, b: Place): Changed {
  const [from, to] = ordered(a, b);
  const first = blocks[from.block];
  const last = blocks[to.block];
  if (first === undefined || last === undefined) return { blocks: [...blocks], caret: from };
  const head = first.kind === 'other' ? [] : cut(first.runs, from.offset)[0];
  const tail = last.kind === 'other' ? [] : cut(last.runs, to.offset)[1];
  const kept: TextBlock = first.kind === 'other' ? empty() : first;
  const next = [...blocks];
  next.splice(from.block, to.block - from.block + 1, { ...kept, runs: tidy([...head, ...tail]) });
  return { blocks: next, caret: { block: from.block, offset: head.reduce((sum, run) => sum + run.text.length, 0) } };
}

/** The look new words take at a place: that of the character before, without its link once the link has ended. */
export function marksAt(blocks: readonly Block[], at: Place): Omit<Run, 'text'> {
  const block = blocks[at.block];
  if (block === undefined || block.kind === 'other') return {};
  let seen = 0;
  for (const run of block.runs) {
    seen += run.text.length;
    if (at.offset <= seen) {
      const { text: _text, link, opens, leftOut: _left, ...marks } = run;
      return at.offset < seen && link !== undefined ? { ...marks, link, ...(opens === undefined ? {} : { opens }) } : marks;
    }
  }
  return {};
}

/** Puts plain words at a place. Each new line starts a block, except in code, where it is a new line of the code. */
export function insertText(blocks: readonly Block[], at: Place, words: string, marks: Omit<Run, 'text'> = marksAt(blocks, at)): Changed {
  const block = blocks[at.block];
  if (block === undefined) return { blocks: [...blocks], caret: at };
  const text = words.replace(/\r\n?/g, '\n');
  // Words cannot be typed in a picture or a table: they start a paragraph after it.
  if (block.kind === 'other') {
    const next = [...blocks];
    next.splice(at.block + 1, 0, empty());
    return insertText(next, { block: at.block + 1, offset: 0 }, text, marks);
  }
  const [head, tail] = cut(block.runs, at.offset);
  const lines = block.kind === 'code' ? [text] : text.split('\n');
  const look = block.kind === 'code' ? {} : marks;
  const made: TextBlock[] = lines.map((line, index) => ({
    ...block,
    kind: index > 0 && isHeading(block.kind) ? 'p' : block.kind,
    runs: tidy([...(index === 0 ? head : []), { ...look, text: line }, ...(index === lines.length - 1 ? tail : [])]),
  }));
  const next = [...blocks];
  next.splice(at.block, 1, ...made);
  const end = (lines[lines.length - 1] ?? '').length;
  return { blocks: next, caret: { block: at.block + lines.length - 1, offset: lines.length === 1 ? at.offset + end : end } };
}

/** Enter: the block is cut in two. In an empty list item or quotation it leaves the list or the quotation. */
export function splitBlock(blocks: readonly Block[], at: Place): Changed {
  const block = blocks[at.block];
  const next = [...blocks];
  if (block === undefined) return { blocks: next, caret: at };
  if (block.kind === 'other') {
    next.splice(at.block + 1, 0, empty());
    return { blocks: next, caret: { block: at.block + 1, offset: 0 } };
  }
  if (block.kind === 'code') {
    // A second Enter on the empty last line leaves the code.
    const words = textOf(block);
    if (at.offset === words.length && words.endsWith('\n')) {
      next.splice(at.block, 1, { ...block, runs: tidy([{ text: words.slice(0, -1) }]) }, empty());
      return { blocks: next, caret: { block: at.block + 1, offset: 0 } };
    }
    return insertText(blocks, at, '\n');
  }
  if (lengthOf(block) === 0 && (isList(block.kind) || block.kind === 'quote')) {
    next[at.block] = { ...empty(), ...aligned(block) };
    return { blocks: next, caret: at };
  }
  const [head, tail] = cut(block.runs, at.offset);
  const kind: TextKind = isHeading(block.kind) && tail.length === 0 ? 'p' : block.kind;
  next.splice(at.block, 1, { ...block, runs: head }, { kind, runs: tail, ...aligned(block), ...(isList(kind) ? { depth: block.depth ?? 1 } : {}) });
  return { blocks: next, caret: { block: at.block + 1, offset: 0 } };
}

/** Backspace at the start of a block: it joins the one before. A picture or a table before it is taken out. */
export function mergeBack(blocks: readonly Block[], index: number): Changed {
  const block = blocks[index];
  const before = blocks[index - 1];
  const next = [...blocks];
  // At the very start, a list item, a heading or a quotation becomes a paragraph.
  if (block !== undefined && block.kind !== 'other' && block.kind !== 'p' && (before === undefined || isList(block.kind))) {
    next[index] = { kind: 'p', runs: block.runs, ...aligned(block) };
    return { blocks: next, caret: { block: index, offset: 0 } };
  }
  if (block === undefined || before === undefined) return { blocks: next, caret: { block: index, offset: 0 } };
  if (before.kind === 'other' || block.kind === 'other') {
    next.splice(index - 1, 1);
    return { blocks: next, caret: { block: index - 1, offset: 0 } };
  }
  next.splice(index - 1, 2, { ...before, runs: tidy([...before.runs, ...block.runs]) });
  return { blocks: next, caret: { block: index - 1, offset: lengthOf(before) } };
}

/** Each block of a range, with the part of it the range covers. */
function covered(blocks: readonly Block[], from: Place, to: Place): { index: number; start: number; end: number; block: TextBlock }[] {
  const out: { index: number; start: number; end: number; block: TextBlock }[] = [];
  for (let index = from.block; index <= to.block; index += 1) {
    const block = blocks[index];
    if (block === undefined || block.kind === 'other') continue;
    out.push({ index, block, start: index === from.block ? from.offset : 0, end: index === to.block ? to.offset : lengthOf(block) });
  }
  return out;
}

/** Whether every character of the range has the mark. */
export function hasMark(blocks: readonly Block[], a: Place, b: Place, name: MarkName): boolean {
  const [from, to] = ordered(a, b);
  const runs = covered(blocks, from, to).filter(one => one.block.kind !== 'code').flatMap(one => cut(cut(one.block.runs, one.end)[0], one.start)[1]);
  return runs.length > 0 && runs.every(run => run[name] === true);
}

/** Changes the runs of a range, leaving code as it is. */
function onRange(blocks: readonly Block[], a: Place, b: Place, change: (run: Run) => Run): Block[] {
  const [from, to] = ordered(a, b);
  const next = [...blocks];
  for (const { index, block, start, end } of covered(blocks, from, to)) {
    if (block.kind === 'code') continue;
    const [upTo, after] = cut(block.runs, end);
    const [before, inside] = cut(upTo, start);
    next[index] = { ...block, runs: tidy([...before, ...inside.map(change), ...after]) };
  }
  return next;
}

export function setMark(blocks: readonly Block[], a: Place, b: Place, name: MarkName, on: boolean): Block[] {
  return onRange(blocks, a, b, run => {
    const { [name]: _old, ...rest } = run;
    return on ? { ...rest, [name]: true } : (rest as Run);
  });
}

/** Takes every mark, colour and link off the words of a range. */
export function clearLook(blocks: readonly Block[], a: Place, b: Place): Block[] {
  return onRange(blocks, a, b, run => ({ text: run.text, ...(run.leftOut === undefined ? {} : { leftOut: run.leftOut }) }));
}

/** Sets the blocks of a range to one side or the middle, or back to the start with none. Code stays as it is. */
export function setAlign(blocks: readonly Block[], a: Place, b: Place, align: Align | undefined): Block[] {
  const [from, to] = ordered(a, b);
  const next = [...blocks];
  for (const { index, block } of covered(blocks, from, to)) {
    if (block.kind === 'code') continue;
    const { align: _old, ...rest } = block;
    next[index] = align === undefined ? rest : { ...rest, align };
  }
  return next;
}

/** A rule at a place: the block is cut in two round it, and the caret goes to what follows. */
export function insertRule(blocks: readonly Block[], at: Place): Changed {
  const block = blocks[at.block];
  if (block === undefined) return { blocks: [...blocks], caret: at };
  const whole = block.kind === 'other' || block.kind === 'code';
  const [head, tail] = whole ? [[], []] : cut(block.runs, at.offset);
  const before: Block[] = whole ? [block] : head.length === 0 ? [] : [{ ...block, runs: head }];
  const after: Block = whole ? empty() : { ...block, kind: isHeading(block.kind) && tail.length === 0 ? 'p' : block.kind, runs: tail };
  const next = [...blocks];
  next.splice(at.block, 1, ...before, { kind: 'other', raw: { rule: true } }, after);
  return { blocks: next, caret: { block: at.block + before.length + 1, offset: 0 } };
}

/** Links the range to an address, or takes its links off with none. */
export function setLink(blocks: readonly Block[], a: Place, b: Place, address: string | undefined): Block[] {
  return onRange(blocks, a, b, run => {
    const { link: _link, opens: _opens, ...rest } = run;
    return address === undefined ? rest : { ...rest, link: address };
  });
}

/** Turns the blocks of a range into a kind, or back into paragraphs when they are all of it already. */
export function setKind(blocks: readonly Block[], a: Place, b: Place, kind: TextKind): Block[] {
  const [from, to] = ordered(a, b);
  const all = covered(blocks, from, to);
  const off = all.every(one => one.block.kind === kind);
  const next = [...blocks];
  for (const { index, block } of all) {
    const wanted: TextKind = off ? 'p' : kind;
    const runs = wanted === 'code' ? tidy([{ text: textOf(block) }]) : block.runs;
    next[index] = { kind: wanted, runs, ...(wanted === 'code' ? {} : aligned(block)), ...(isList(wanted) ? { depth: block.depth ?? 1 } : {}) };
  }
  return next;
}

/** Moves list items of a range one level deeper or back. */
export function shiftDepth(blocks: readonly Block[], a: Place, b: Place, by: 1 | -1): Block[] {
  const [from, to] = ordered(a, b);
  const next = [...blocks];
  for (const { index, block } of covered(blocks, from, to)) {
    if (isList(block.kind)) next[index] = { ...block, depth: Math.min(3, Math.max(1, (block.depth ?? 1) + by)) };
  }
  return next;
}
