import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, CompositionNode, PageCard } from '@inregister/definition';
import { checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const button = (props: Record<string, unknown>): CompositionNode => ({ use: 'button', props, text: { label: 'Go' } }) as unknown as CompositionNode;
const primary = button({ emphasis: 'primary' });
const words = { use: 'text', text: { text: 'Words' } } as unknown as CompositionNode;
const bar = (held: readonly unknown[]): CompositionNode => ({ use: 'bar', props: { stick: 'bottom', hug: true, bare: true }, slots: { body: held } }) as unknown as CompositionNode;
const card = (props: Record<string, unknown>): CompositionNode => ({ use: 'card', props, slots: { body: [words] } }) as unknown as CompositionNode;

/** The codes with an affix of the site's own, which holds whatever its slot is given, placed with these blocks in it. */
const placed = (held: readonly CompositionNode[], own: readonly unknown[] = [{ outlet: 'body' }]): string[] =>
  codes(
    checkWith(definition => {
      definition.entries['affix'] = { name: 'affix', level: 'block', kind: 'composition', purpose: 'A thing at the corner.', slots: ['body'], composition: [bar(own)] } as unknown as Mutable<BlockCard>;
      const page = entry(definition, 'atoms-screen-page') as Mutable<PageCard>;
      page.composition = [...page.composition!.slice(1), { use: 'affix', slots: { body: held } } as unknown as Mutable<CompositionNode>];
    }),
  );

describe('a bar with nothing behind it holds only what draws its own fill (0122)', () => {
  test('what a use puts in its slot is what is asked about', () => {
    expect(placed([primary])).not.toContain('IR188');
    expect(placed([card({})])).not.toContain('IR188');
    expect(placed([words])).toContain('IR188');
    expect(placed([button({})])).toContain('IR188');
    expect(placed([card({ emphasis: 'bare' })])).toContain('IR188');
  });

  test('a row or a stack is seen through', () => {
    const stack = (held: CompositionNode): CompositionNode => ({ use: 'stack', slots: { body: [held] } }) as unknown as CompositionNode;
    expect(placed([stack(primary)])).not.toContain('IR188');
    expect(placed([stack(words)])).toContain('IR188');
  });
});
