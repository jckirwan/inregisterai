/** The same keys on both sides of a page, and what a screen reader could say after each. */
import type { Page } from 'playwright';
import { rolesOf } from './compare.ts';
import type { Step } from './compare.ts';
import type { Press } from './pairs.ts';

const KEYS: Readonly<Record<Press, readonly string[]>> = {
  press: ['Tab', 'Tab', 'Tab', 'Tab', 'Tab'],
  type: ['a', 'Tab'],
  tick: ['Space', 'Space', 'Tab'],
  radio: ['ArrowDown', 'ArrowDown', 'ArrowUp', 'Tab'],
  select: ['Enter', 'ArrowDown', 'Enter', 'Space', 'Escape'],
  window: ['Enter', 'Tab', 'Tab', 'Escape'],
  menu: ['Enter', 'ArrowDown', 'Escape', 'ArrowDown', 'Escape'],
  hover: ['Escape'],
  note: ['Enter'],
  tabs: ['ArrowRight', 'Home', 'End', 'Tab'],
  sections: ['Enter', 'Tab', 'Space', 'Enter'],
  links: ['Tab', 'Tab', 'Enter', 'Escape'],
};
/** Longer than any library here takes to move a window in or out with motion turned down. */
const REST = 400;

async function seen(page: Page, key: string): Promise<Step> {
  await page.waitForTimeout(REST);
  const roles = rolesOf(await page.locator('body').ariaSnapshot());
  const focused = page.locator(':focus');
  const focus = (await focused.count()) === 0 || (await focused.first().evaluate(element => element === document.body)) ? 'nothing' : (rolesOf(await focused.first().ariaSnapshot()).length === 0 ? 'no role' : (/^- (?:'|")?([a-z]+)/.exec(await focused.first().ariaSnapshot())?.[1] ?? 'no role'));
  return { key, focus, roles };
}

export async function walk(page: Page, press: Press): Promise<Step[]> {
  await page.keyboard.press('Tab');
  const steps = [await seen(page, 'Tab')];
  for (const key of KEYS[press]) {
    await page.keyboard.press(key);
    steps.push(await seen(page, key));
  }
  return steps;
}
