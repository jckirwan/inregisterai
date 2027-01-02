import { describe, expect, test } from 'bun:test';
import { inBlocksLayer, madeImportant } from '../src/layer.ts';

describe("the blocks' cascade layer (#78)", () => {
  test("puts the brand stylesheet's classes in the layer, important, but not custom properties or what code and animations set", () => {
    const css = inBlocksLayer('/* Steps */\n.ir-gap-4{gap:var(--space-4);--ir-gap:var(--space-4)}\n.ir-ratio-wide{--ir-ratio:1.7778;aspect-ratio:16/9}\n.ir-set-lucide{display:var(--ir-show-lucide,none)}\n.ir-x{opacity:var(--o)}\n');
    expect(css).toBe('@layer inregister {\n/* Steps */\n.ir-gap-4{gap:var(--space-4)!important}\n.ir-ratio-wide{--ir-ratio:1.7778;aspect-ratio:16/9!important}\n.ir-set-lucide{display:var(--ir-show-lucide,none)!important}\n.ir-x{opacity:var(--o)}\n}\n');
  });

  test('says which properties are made important', () => {
    expect(madeImportant('padding')).toBe(true);
    expect(madeImportant('display')).toBe(true);
    expect(madeImportant('--space-4')).toBe(false);
    expect(madeImportant('translate')).toBe(false);
  });
});
