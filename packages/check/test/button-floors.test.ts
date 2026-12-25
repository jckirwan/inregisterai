import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (id: string, settings: Readonly<Record<string, string>>) => checkWith((d: Mutable<Definition>) => Object.assign(d.brands[id] ?? {}, settings));

describe('a button that keeps its own fill (#350)', () => {
  test('the sample passes: every tone it names is read on its button, and every fill is solid', () => {
    expect(codes(set('a', {}))).toEqual([]);
  });

  test('IR528: a tone that cannot be read on the fill of the button that names it, said once for each use', () => {
    const problems = set('a', { '--button-secondary-surface': 'var(--palette-ink)', '--button-secondary-text': 'var(--palette-white)' });
    expect(codes(problems)).toEqual(['IR528', 'IR528']);
    expect(problems[0]?.message).toContain('the tone "danger" on a secondary button');
    expect(problems[0]?.where).toEndWith('.props.tone');
    expect(problems[0]?.fix).toContain('--button-secondary-surface');
    // A tone taken from a value may be any step, and they are listed together.
    expect(problems[1]?.message).toContain('the tones "text", "muted"');
  });

  test('IR528: a see-through fill lets an inverse panel or a filled section show through, at rest, under a pointer and pressed', () => {
    const problems = set('a', { '--button-quiet-surface': 'transparent', '--button-quiet-hover-surface': 'transparent' });
    expect(codes(problems)).toEqual(['IR528', 'IR528', 'IR528']);
    expect(problems.map(one => one.where)).toEqual(['brands/a.css: --button-quiet-surface', 'brands/a.css: --button-quiet-hover-surface', 'brands/a.css: --button-quiet-press-surface']);
    expect(problems[0]?.fix).toContain('var(--color-surface)');
    expect(problems[0]?.message).toContain('inside an inverse panel');
    expect(problems[0]?.message).toContain('inside a stack with "wash": "action"');
  });

  test('IR528: a quiet button on an inverse panel takes settings of its own, held on the panel (0106)', () => {
    const own = set('a', { '--inverse-quiet-surface': 'transparent', '--inverse-quiet-text': 'var(--color-text)' });
    expect(codes(own)).toContain('IR528');
    expect(own[0]?.message).toContain('"--inverse-quiet-text" has a contrast');
    // Words that read on the panel leave only a button that names a page tone, which keeps that tone over a see-through fill.
    const light = set('a', { '--inverse-quiet-surface': 'transparent', '--inverse-quiet-text': 'var(--color-surface)' });
    expect(light.filter(one => one.message.includes('"--inverse-quiet-text"'))).toEqual([]);
  });

  test('IR528: a stack filled with the action colour is held on its own, with nothing drawn inverse', () => {
    const problems = checkWith((d: Mutable<Definition>) => {
      /** Takes every inverse surface and backing out, so only the filled stack is left to fail. */
      const lighten = (value: unknown): void => {
        if (typeof value !== 'object' || value === null) return;
        const record = value as Record<string, unknown>;
        for (const [key, one] of Object.entries(record)) {
          if (one === 'inverse') record[key] = 'page';
          else lighten(one);
        }
      };
      for (const card of Object.values(d.entries)) lighten(card.composition);
      Object.assign(d.brands['a'] ?? {}, { '--button-quiet-surface': 'transparent' });
    });
    const said = problems.filter(one => one.code === 'IR528').map(one => one.message).join(' ');
    expect(said).toContain('inside a stack with "wash": "action"');
    expect(said).not.toContain('inside an inverse panel');
  });

});
