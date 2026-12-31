import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/** A set of fields that says its own words and its own reason (0192). */
const withSet = (node: unknown) =>
  codes(
    checkWith((d: Mutable<Definition>) => {
      (entry(d, 'signup-form').composition as CompositionNode[]).push(node as CompositionNode);
    }),
  );

const box = (props: Record<string, unknown> = {}) => ({ use: 'checkbox', props: { name: 'news', ...props }, text: { label: { $word: 'signup.submit' } } });
const set = (props: Record<string, unknown>, text: Record<string, unknown>, body: unknown[]) => ({ use: 'field-group', props, text: { legend: { $word: 'signup.submit' }, ...text }, slots: { body } });
const words = { $word: 'signup.submit' };

describe('a set of fields', () => {
  test('a required set of checkboxes passes once it has words for none ticked', () => {
    expect(withSet(set({ required: true }, {}, [box()]))).toContain('IR328');
    expect(withSet(set({ required: true }, { invalid: words }, [box()]))).not.toContain('IR328');
  });

  test('a set that is off gives its reason to what it holds', () => {
    expect(withSet(set({}, {}, [box({ disabled: true })]))).toContain('IR215');
    expect(withSet(set({ disabled: true }, { reason: words }, [box({ disabled: true })]))).not.toContain('IR215');
    expect(withSet(set({ disabled: true }, {}, [box()]))).toContain('IR215');
  });
});
