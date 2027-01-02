import { describe, expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** A field checked as it is left, whose own error stands before the one a refused send shows, in Chromium. */
const drawn = layoutHarness();
const words = (purpose: string) => ({ shape: 'plain', required: true, purpose });
const FORM = {
  name: 'left-form',
  level: 'block',
  kind: 'composition',
  purpose: 'A form with one address.',
  props: {},
  text: { label: words('Names the field.'), missing: words('No address.'), wrong: words('Not an address.'), send: words('The send button.') },
  local: {
    email: { shape: 'string', start: '', purpose: 'As typed.' },
    tried: { shape: 'boolean', start: false, purpose: 'A send was refused.' },
    never: { shape: 'boolean', start: false, purpose: 'Keeps the summary from being drawn.' },
  },
  composition: [
    {
      form: {
        behaviours: [{ 'gather-errors': { summary: '@handle.none', links: '@handle.none' } }],
        'on refused': { set: { 'local.tried': true } },
        children: [
          {
            stack: {
              behaviours: [{ 'focus-restore': { active: '@local.tried', into: true } }],
              children: [
                { 'text-field': { handle: 'email', field: '@handle.email', name: 'email', kind: 'email', required: true, label: '@text.label', invalid: '@text.wrong', behaviours: [{ 'live-value': {} }, { 'check-on-leave': { error: '@handle.left' } }], 'on value': { set: { 'local.email': '@event.value' } } } },
                { 'field-error': { for: '@handle.email', handle: 'left' } },
                { 'field-error': { for: '@handle.email', when: { '@local.tried': 'match', to: true, then: { '@local.email': 'equals', to: '' }, else: false }, text: '@text.missing' } },
              ],
            },
          },
          { button: { submits: true, label: '@text.send' } },
          { stack: { handle: 'none', when: '@local.never', children: [{ text: { text: '@text.label' } }] } },
        ],
      },
    },
  ],
};

describe('a field checked as it is left', () => {
  test('is marked and described by the words a refused send shows under it, at the first send and the next', async () => {
    const { page, problems } = await drawn.open([{ 'left-form': { label: 'Email', missing: 'Enter an address', wrong: 'Not an address', send: 'Send' } }], { cards: [FORM] });
    expect(problems.filter(one => !one.startsWith('IR201') && !one.startsWith('IR30'))).toEqual([]);
    const said = () => page.$eval('input', one => [one.getAttribute('aria-invalid'), (one.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.textContent ?? '').join('')]);
    for (let send = 0; send < 2; send += 1) {
      await page.locator('ir-button button').click();
      await page.waitForTimeout(150);
      expect(await said()).toEqual(['true', 'Enter an address']);
    }
    await page.context().close();
  });
});
