import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkButtonFills } from '../src/button-floors.ts';
import { SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A brand whose text button is written in the colour a filled stack is washed in, so on the stack it is lost. */
const onTheBar = (inherit: boolean) => {
  const d = structuredClone(SAMPLE) as Mutable<Definition>;
  delete (d as { sides?: unknown }).sides;
  Object.assign(d.brands['a'] ?? {}, { '--wash-action': '#2447F9', '--wash-action-text': '#FFFFFF', '--button-bare-text': '#2447F9', '--button-bare-surface': 'transparent' });
  const button = { use: 'button', props: { emphasis: 'text', ...(inherit ? { inheritink: true } : {}) }, text: { label: 'Go' } };
  (d.entries as Record<string, unknown>)['bar-of-words'] = { name: 'bar-of-words', kind: 'composition', level: 'block', file: 'compositions/bar-of-words.json', purpose: 'x', props: {}, slots: [], composition: [{ use: 'stack', props: { wash: 'action' }, slots: { items: [button] } }] };
  return checkButtonFills(d as Definition).filter(one => one.code === 'IR528');
};

describe('a button that takes the colour of the words round it (0258)', () => {
  test('without it, the brand\'s own words are lost on the fill', () => {
    expect(onTheBar(false).length).toBeGreaterThan(0);
  });

  test('with it, there is nothing of its own to hold', () => {
    expect(onTheBar(true)).toEqual([]);
  });
});
