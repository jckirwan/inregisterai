import { afterAll, describe, expect, test } from 'bun:test';
import { currentDefinition, drawingWith, useDefinition } from '../src/defaults.ts';
import { definition } from '../src/definition.ts';
import type { WebDefinition } from '../src/definition.ts';

const named = (name: string): WebDefinition => ({ manifest: { name } }) as unknown as WebDefinition;

describe('the definition blocks read', () => {
  // Bun runs every test file in one process: put the sample back for the files after this one.
  afterAll(() => useDefinition(definition));

  test('a block that redraws after the page was drawn reads the definition the page was handed', () => {
    useDefinition(named('set once'));
    drawingWith(named('handed to the page'), () => undefined);
    // Later, outside the draw: pagination redrawing on resize, or an icon attribute changed.
    expect((currentDefinition()?.manifest as { name: string }).name).toBe('handed to the page');
  });

  test('a later useDefinition wins over an earlier draw', () => {
    drawingWith(named('handed to the page'), () => undefined);
    useDefinition(named('set later'));
    expect((currentDefinition()?.manifest as { name: string }).name).toBe('set later');
  });

  test('during a draw, the definition being drawn wins', () => {
    useDefinition(named('set once'));
    const seen = drawingWith(named('drawing'), () => (currentDefinition()?.manifest as { name: string }).name);
    expect(seen).toBe('drawing');
  });
});
