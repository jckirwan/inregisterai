import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CompositionNode } from '@inregister/definition';
import { checkPage, ROOT, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

describe('two settings that cannot both be asked', () => {
  test("a button cannot take the words' colour round it and keep the brand's own", () => {
    const button = { use: 'button', props: { emphasis: 'text', inheritink: true, ownlook: true }, text: { label: { $word: 'plans.choose' } } } as unknown as CompositionNode;
    expect(checkPage([button]).map(one => one.message).join(' ')).toContain('ownlook');
  });

  test('the tabs recipe refuses the bar and rail settings with every look that has neither', () => {
    const recipe = JSON.parse(readFileSync(join(ROOT, 'recipes/tabs/blocks/tabs.json'), 'utf8')) as { together: { if: string; refuses?: { look?: string[] } }[] };
    const refused = (setting: string) => recipe.together.find(rule => rule.if === setting)?.refuses?.look;
    expect(refused('barthickness')).toEqual(refused('barside'));
    expect(refused('railthickness')).toEqual(refused('barside'));
  });
});
