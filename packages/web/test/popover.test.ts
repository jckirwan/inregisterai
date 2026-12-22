import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

let seen: Record<string, unknown> & { errors: string[] };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'popover.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('the popover, a composition of atoms and behaviours (0053)', () => {
  test('its card is a composition with no code and no passes', () => {
    const card = SAMPLE.entries['popover'];
    expect([card?.kind, card?.level, 'passes' in (card ?? {})]).toEqual(['composition', 'block', false]);
    expect(card?.slots).toEqual(['body']);
    expect(Object.keys(card?.text ?? {})).toEqual(['label', 'badgelabel']);
  });

  test('is a button and a closed panel that is a dialog named by the button (#226); the button takes its own tap step', () => {
    expect(seen['before']).toEqual({ hidden: true, expanded: 'false', top: false, controls: true, role: 'dialog', name: null, trigger: 'Open panel', tap: 'roomy' });
  });

  test('is drawn as the coded one was: the overlay box, not a card, and a button as wide as its words with an arrow', () => {
    expect(seen['looks']).toEqual({ overlayBox: true, natural: true, arrow: true });
  });

  test('opens when the button is pressed, in the top layer beside the button, and may hold things to press', () => {
    expect(seen['open']).toEqual({ hidden: false, expanded: 'true', top: true, body: 'Inside wordsInside button', inner: 1, placed: 'fixed' });
  });

  test('closes on Escape, on the button or inside it, and puts focus back on the button', () => {
    expect(seen['escapeOnButton']).toEqual({ hidden: true, expanded: 'false', top: false, focusBack: true });
    expect(seen['escapeInside']).toEqual({ hidden: true, expanded: 'false', top: false, focusBack: true });
  });

  test('the button opens and closes it; a press on the button is not a press away', () => {
    expect(seen['toggle']).toEqual({ hidden: true, expanded: 'false', top: false });
  });

  test('closes on a press away', () => {
    expect(seen['away']).toEqual({ hidden: true, expanded: 'false', top: false });
  });

  test('two on one page keep their own state and ids', () => {
    expect(seen['two']).toEqual({ first: true, second: false, ids: true });
  });

  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });
});
