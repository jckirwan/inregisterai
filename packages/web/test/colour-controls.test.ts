import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown>;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'colour-controls.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || `{"failed":${JSON.stringify(run.stderr.toString())}}`) as Record<string, unknown>;
});

describe('the dial, the colour area and the gradient stops keep one control each', () => {
  test('the dial is one range input that wraps, and sends nothing when off', () => {
    expect(seen['turned']).toEqual({ controls: 1, type: 'range', name: 'angle', value: '0' });
    expect(seen['off']).toBeNull();
  });
  test('a colour area is one slider, and a grey keeps its hue', () => {
    expect(seen['hue']).toBe('1');
    expect(seen['grey']).toBe('hsl(120, 0%, 75%)');
    expect(seen['controls']).toBe(0);
    expect(seen['clear']).toBe('#33669900');
  });
  test('a chip says bad words, and the browser control takes six digits', () => {
    expect(seen['bad']).toBe('Not a colour');
    expect(seen['system']).toBe('#336699');
  });
  test('stops are added and taken away by key or by value, never under two', () => {
    expect(seen['first']).toEqual([2, '#000000 0, #ffffff 100']);
    expect(seen['added']).toEqual([3, '#000000 0, #808080 50, #ffffff 100']);
    expect(seen['removed']).toEqual([2, '#000000 0, #ffffff 100']);
    expect(seen['moved']).toBe('#000000 1, #ffffff 100');
    expect(seen['joined']).toEqual([3, '#000000 1, #808080 51, #ffffff 100']);
    expect(seen['kept']).toBe(3);
  });
  test('the gradient editor adds on the first press, and a button that can do nothing is off and says why', () => {
    expect(seen['two']).toEqual({ stops: 2, off: ['', 'removereason'] });
    expect(seen['three']).toEqual({ stops: 3, off: ['', ''] });
    expect(seen['again']).toEqual({ stops: 2, off: ['', 'removereason'] });
    expect(seen['most']).toEqual({ stops: 32, off: ['addreason', ''] });
    expect(seen['taken']).toEqual({ stops: 3, off: ['', ''] });
  });
});
