import { describe, expect, test } from 'bun:test';
import { deleteRange, hasMark, insertText, mergeBack, setKind, setLink, setMark, splitBlock, toBlocks, toValue } from '../src/blocks/rich-model.ts';

const VALUE = [{ heading: 2 as const, parts: [{ text: 'Title' }] }, { parts: [{ text: 'one ' }, { text: 'two', bold: true }, { break: true }, { text: 'three', link: '/x' }] }, { item: 'bullets' as const, parts: [{ text: 'item' }] }, { rule: true }, { code: 'a\n  b' }];
const at = (block: number, offset: number) => ({ block, offset });

describe('what the rich text editor holds (0210)', () => {
  test('a value comes back as it went in', () => {
    expect(toValue(toBlocks(VALUE))).toEqual(VALUE);
  });

  test('pasted words are plain words, however they look, and each line is a paragraph', () => {
    const { blocks } = insertText(toBlocks([]), at(0, 0), '<img src=x onerror=alert(1)>\r\nsecond');
    expect(toValue(blocks)).toEqual([{ parts: [{ text: '<img src=x onerror=alert(1)>' }] }, { parts: [{ text: 'second' }] }]);
  });

  test('a mark goes on a range and comes off again', () => {
    const blocks = toBlocks([{ parts: [{ text: 'one two' }] }]);
    const marked = setMark(blocks, at(0, 4), at(0, 7), 'bold', true);
    expect(toValue(marked)).toEqual([{ parts: [{ text: 'one ' }, { bold: true, text: 'two' }] }]);
    expect(hasMark(marked, at(0, 4), at(0, 7), 'bold')).toBe(true);
    expect(toValue(setMark(marked, at(0, 4), at(0, 7), 'bold', false))).toEqual([{ parts: [{ text: 'one two' }] }]);
  });

  test('a link is put on words and taken off', () => {
    const linked = setLink(toBlocks([{ parts: [{ text: 'here' }] }]), at(0, 0), at(0, 4), '/a');
    expect(toValue(linked)).toEqual([{ parts: [{ link: '/a', text: 'here' }] }]);
    expect(toValue(setLink(linked, at(0, 0), at(0, 4), undefined))).toEqual([{ parts: [{ text: 'here' }] }]);
  });

  test('Enter splits, an empty item leaves its list, and Backspace joins', () => {
    const split = splitBlock(toBlocks([{ item: 'bullets', parts: [{ text: 'ab' }] }]), at(0, 1));
    expect(toValue(split.blocks)).toEqual([{ item: 'bullets', parts: [{ text: 'a' }] }, { item: 'bullets', parts: [{ text: 'b' }] }]);
    expect(splitBlock(toBlocks([{ item: 'bullets', parts: [] }]), at(0, 0)).blocks[0]?.kind).toBe('p');
    const joined = mergeBack(toBlocks([{ parts: [{ text: 'a' }] }, { parts: [{ text: 'b' }] }]), 1);
    expect(toValue(joined.blocks)).toEqual([{ parts: [{ text: 'ab' }] }]);
    expect(joined.caret).toEqual(at(0, 1));
  });

  test('a range across blocks is taken out, and blocks take a kind', () => {
    const two = toBlocks([{ parts: [{ text: 'abc' }] }, { parts: [{ text: 'def' }] }]);
    expect(toValue(deleteRange(two, at(0, 1), at(1, 2)).blocks)).toEqual([{ parts: [{ text: 'af' }] }]);
    expect(toValue(setKind(two, at(0, 0), at(1, 0), 'numbered'))).toEqual([{ item: 'numbered', parts: [{ text: 'abc' }] }, { item: 'numbered', parts: [{ text: 'def' }] }]);
  });
});
