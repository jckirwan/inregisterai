import { describe, expect, spyOn, test } from 'bun:test';
import { addressText, claimId, handleId } from '../src/handles.ts';
import type { PartAddress } from '../src/handles.ts';

const address: PartAddress = { registry: 'Sample company', composition: 'select-field', place: '0.main.1>select-field', handle: 'size' };

describe('a handle id is a short hash of the part address (0053)', () => {
  test('the same address always gives the same id, with no counter', () => {
    const first = handleId(address);
    for (let index = 0; index < 5; index += 1) handleId({ ...address, place: `elsewhere-${index}` });
    expect(handleId({ ...address })).toBe(first);
    expect(first).toMatch(/^ir-size-[0-9a-z]{6,14}$/);
  });

  test('a change in any of the four parts of the address gives another id', () => {
    const ids = new Set([
      handleId(address),
      handleId({ ...address, registry: 'Another company' }),
      handleId({ ...address, composition: 'select-field-2' }),
      handleId({ ...address, place: '0.main.2>select-field' }),
      handleId({ ...address, handle: 'size-2' }),
      handleId({ ...address, repeat: [0] }),
      handleId({ ...address, repeat: [1] }),
    ]);
    expect(ids.size).toBe(7);
  });

  test('the parts of the address cannot run into each other', () => {
    expect(addressText({ registry: 'a', composition: 'b c', place: '', handle: 'd' })).not.toBe(addressText({ registry: 'a b', composition: 'c', place: '', handle: 'd' }));
    expect(handleId({ registry: 'a', composition: 'bc', place: '1', handle: 'd' })).not.toBe(handleId({ registry: 'ab', composition: 'c', place: '1', handle: 'd' }));
  });

  test('ten thousand places give ten thousand ids', () => {
    const ids = new Set<string>();
    for (let index = 0; index < 10_000; index += 1) ids.add(handleId({ ...address, place: `0.main.${index}>select-field` }));
    expect(ids.size).toBe(10_000);
  });
});

describe('an id is checked free before it is used', () => {
  test('a free id is given back', () => {
    expect(claimId('ir-size-abc', () => false, 'development')).toBe('ir-size-abc');
  });

  test('a taken id stops the drawing in development and in CI, with a fix', () => {
    expect(() => claimId('ir-size-abc', () => true, 'development')).toThrow(/ir-size-abc.*already on the page/);
  });

  test('a taken id is said once in production, and the drawing goes on', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      expect(claimId('ir-size-once', () => true, 'production')).toBe('ir-size-once');
      expect(claimId('ir-size-once', () => true, 'production')).toBe('ir-size-once');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain('ir-size-once');
    } finally {
      warn.mockRestore();
    }
  });
});
