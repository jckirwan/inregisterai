import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { chromium } from '../browser/playwright.ts';
import { closeOpened, panelsOpen } from './close.mjs';

/** The gate closes what it opened, and still fails a panel that cannot be closed. */
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
});

/** A button that opens a panel over the page or in its flow, closed by Escape, by the button, by both or by neither. */
async function run(over: boolean, escape: boolean, toggles: boolean): Promise<{ said: string | null; left: number; expanded: string | null }> {
  const page = await browser.newPage();
  await page.setContent(`<button aria-expanded="false">Open</button><div ${over ? 'popover="manual"' : 'hidden'}>Panel</div>`);
  await page.evaluate(
    ([over, escape, toggles]) => {
      const button = document.querySelector('button')!;
      const panel = document.querySelector('div')!;
      const set = (open: boolean): void => {
        button.setAttribute('aria-expanded', String(open));
        if (over) panel.togglePopover(open);
        else panel.hidden = !open;
      };
      button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true' || !toggles));
      document.addEventListener('keydown', event => void (escape && event.key === 'Escape' && set(false)));
    },
    [over, escape, toggles],
  );
  const button = page.locator('button');
  const under = await panelsOpen(page);
  await button.click();
  const said = await closeOpened(page, button, under, async () => {});
  const out = { said, left: await panelsOpen(page), expanded: await button.getAttribute('aria-expanded') };
  await page.close();
  return out;
}

describe('the gate closes what it opened', () => {
  test('a panel that closes on Escape is left closed', async () => {
    expect(await run(true, true, true)).toEqual({ said: null, left: 0, expanded: 'false' });
  });

  test('a part in the flow is closed by its button', async () => {
    expect(await run(false, false, true)).toEqual({ said: null, left: 0, expanded: 'false' });
  });

  test('a panel over the page that does not close on Escape fails, even if its button would close it', async () => {
    expect((await run(true, false, true)).said).toBe('a panel over the page does not close on Escape');
  });

  test('what nothing closes fails', async () => {
    expect((await run(false, false, false)).said).toBe('what it opened does not close, by Escape or by its button');
  });
});
