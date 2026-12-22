import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import type { Overlay } from '../src/index.ts';
import { SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function page(use: Readonly<Record<string, unknown>>): string[] {
  const overlay: Overlay = {
    entries: [{ name: 'compact-page', level: 'page', kind: 'composition', route: '/compact', purpose: 'Test.', composition: [{ use: 'page-shell', slots: { main: [use] } }] } as never],
  };
  return codes(check(applyOverlay(SAMPLE, overlay, 'test')));
}

const word = { $word: 'plans.choose' };

describe('IR321: a value written short inside the long form is not read (#356)', () => {
  const press = (on: unknown): string[] => page({ use: 'button', text: { label: word }, on: { press: on } });

  test('an action\'s args', () => {
    expect(press({ action: 'session.choosePlan', args: { plan: '@event.value' } })).toContain('IR321');
    expect(press([{ action: 'session.choosePlan', args: { plan: '@state.session.chosenPlan' } }])).toContain('IR321');
  });

  test('the long bind and plain words pass', () => {
    expect(press({ action: 'session.choosePlan', args: { plan: { $bind: 'state.session.chosenPlan' } } })).not.toContain('IR321');
    expect(press({ action: 'session.choosePlan', args: { plan: '@example.com' } })).not.toContain('IR321');
  });
});
