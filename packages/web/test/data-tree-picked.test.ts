import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

describe('the tree says what is ticked with its words (0214)', () => {
  test('tick carries picked, so a composition can draw a tag for each', () => {
    expect(JSON.stringify(SAMPLE.entries['data-tree']?.events?.['tick'])).toContain('picked');
  });
});
