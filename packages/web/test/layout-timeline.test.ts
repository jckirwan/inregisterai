import { expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** A timeline that alternates, turns round and dashes the line to what is pending, from the list alone. */
const { open, errors } = layoutHarness();
const entries = ['one', 'two', 'three'].map((key, index) => ({ key, tone: 'info', toneword: 'Done', title: `Step ${key}`, pending: index === 2 }));

const read = async (more: Record<string, unknown>) => {
  const { page, problems } = await open([{ timeline: { entries, ...more } }]);
  const rows = await page.$$eval('main [role=listitem], main li', items =>
    items.map(item => {
      const title = [...item.querySelectorAll('ir-text')].find(one => one.textContent!.startsWith('Step'))!;
      const marker = item.querySelector('ir-icon')!.getBoundingClientRect();
      const divider = item.querySelector('ir-divider');
      const style = divider === null ? '' : [divider, ...divider.querySelectorAll('*')].map(one => getComputedStyle(one)).flatMap(one => [one.borderInlineStartStyle, one.borderTopStyle]).find(one => one === 'dashed' || one === 'solid') ?? 'dashed-image';
      return { text: title.textContent, before: title.getBoundingClientRect().right <= marker.left, line: divider?.getAttribute('line') ?? '', drawn: style };
    }),
  );
  await page.close();
  return { rows, problems };
};

test('one side, with the line to the pending item dashed', async () => {
  const { rows, problems } = await read({});
  expect(problems.filter(one => /timeline/.test(one) && !one.startsWith('IR712'))).toEqual([]);
  expect(rows.map(row => [row.text, row.before, row.line])).toEqual([['Step one', false, 'solid'], ['Step two', false, 'dashed'], ['Step three', false, '']]);
}, 60_000);

test('alternate sides, and reversed in reading order', async () => {
  expect((await read({ sides: 'alternate' })).rows.map(row => [row.text, row.before, row.line])).toEqual([['Step one', false, 'solid'], ['Step two', true, 'dashed'], ['Step three', false, '']]);
  expect((await read({ reverse: true })).rows.map(row => [row.text, row.line])).toEqual([['Step three', 'dashed'], ['Step two', 'solid'], ['Step one', '']]);
}, 60_000);

test('nothing went wrong on the page', () => {
  expect(errors).toEqual([]);
});
