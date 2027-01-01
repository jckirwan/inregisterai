import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { readColour, writeColour } from '../src/colour.ts';

interface Seen {
  sent: string[];
  chip: { hidden: boolean; tick: boolean };
  card: { drawn: boolean };
  star: { marks: number };
  toggled: { words: string[]; ring: boolean };
  slider: { value: string; paint: string };
  panel: { now: string; controls: number; bad: string; system: string };
}

let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'choices-gaps.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('choices, sliders and colours', () => {
  test('a choice that is off is not sent', () => expect(seen.sent).toEqual(['terms']));
  test('a chip hides its box and has a tick for when it is chosen', () => expect(seen.chip).toEqual({ hidden: true, tick: true }));
  test('a card that says where its circle goes draws it', () => expect(seen.card.drawn).toBe(true));
  test('a symbol stands for the box, empty and filled', () => expect(seen.star.marks).toBe(2));
  test('a switch holds its words and draws its knob as asked', () => expect(seen.toggled).toEqual({ words: ['On', 'Off'], ring: true }));
  test('Shift with an arrow takes the larger step, and nofill paints the rail alone', () => expect(seen.slider).toEqual({ value: '30', paint: 'var(--slider-rail)' }));
  test('a colour area is one slider, says bad words and hands the browser control six digits', () => expect(seen.panel).toEqual({ now: '210°', controls: 0, bad: 'Not a colour', system: '#336699' }));

  test('a colour is read and written, and other words are no colour', () => {
    const colour = readColour('#33669980');
    expect(colour && writeColour(colour, 'hexa')).toBe('#33669980');
    expect(colour && writeColour(colour, 'hsl')).toBe('hsl(210, 50%, 40%)');
    expect(readColour('url(x)')).toBeUndefined();
    expect(readColour('#12')).toBeUndefined();
  });
});
