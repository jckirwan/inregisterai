import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

/**
 * Focus in a part with a shadow root of its own (0051) goes where it goes in the page (issue 454, WCAG 2.4.3), in Chromium. The
 * document sees only the part's host as focused, so whatever asks what has focus must ask the tree the control is in.
 *
 * A press or a key in such a part does what it does in the page too (issue 457): the document hears it as made on the host, so
 * whatever asks where it was made must read the event's path.
 */
const ROOT = join(import.meta.dir, '..', '..', '..');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'ir-focus-in-part-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'focus-in-part-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brands.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(join(import.meta.dir, '..', 'src'), blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      return new Response('<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Focus</title></head><body><script type="module" src="/app.js"></script></body></html>', { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

async function open(): Promise<Page> {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => {
    throw error;
  });
  await page.goto(`http://localhost:${server.port}/t`);
  await page.waitForSelector('body[data-ready]');
  return page;
}

/** The words of what has focus, looked for inside parts too. */
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    let at = document.activeElement;
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    return at === null || at === document.body ? 'nothing' : (at.getAttribute('aria-label') ?? at.textContent?.trim() ?? '') || (at.getAttribute('name') ?? at.localName);
  });
const rest = (page: Page): Promise<void> => page.waitForTimeout(200);
const named = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const keys = async (page: Page, ...pressed: string[]): Promise<void> => {
  for (const key of pressed) {
    await page.keyboard.press(key);
    await rest(page);
  }
};
const enter = async (page: Page, name: string): Promise<void> => {
  await named(page, name).focus();
  await keys(page, 'Enter');
};

test('each part has a shadow root of its own', async () => {
  const page = await open();
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-ir-part=""]')].map(one => one.shadowRoot?.querySelectorAll('dialog').length))).toEqual([0, 2]);
  await page.close();
});

for (const where of ['page', 'part']) {
  describe(`in the ${where}`, () => {
    for (const how of ['keys', 'click'] as const) {
      test(`a window closed gives focus back to what opened it, by ${how}`, async () => {
        const page = await open();
        if (how === 'keys') await enter(page, `${where} first`);
        else await named(page, `${where} first`).click();
        await rest(page);
        expect(await focused(page)).toBe(`${where} close`);
        await keys(page, 'Escape');
        expect(await focused(page)).toBe(`${where} first`);
        await page.close();
      }, 30_000);
    }

    test('a window opened from an item of a menu gives focus back to the button of the menu', async () => {
      const page = await open();
      await enter(page, `${where} menu`);
      await page.getByText(`${where} rename`, { exact: true }).focus();
      await keys(page, 'Enter');
      expect(await focused(page)).toBe(`${where} close`);
      await keys(page, 'Escape');
      expect(await focused(page)).toBe(`${where} menu`);
      await page.close();
    }, 30_000);

    test('Tab goes through a window and round', async () => {
      const page = await open();
      await enter(page, `${where} first`);
      const seen = [await focused(page)];
      for (let at = 0; at < 3; at += 1) {
        await keys(page, 'Tab');
        seen.push(await focused(page));
      }
      expect(seen).toEqual(['close', 'one', 'two', 'close'].map(name => `${where} ${name}`));
      await keys(page, 'Shift+Tab');
      expect(await focused(page)).toBe(`${where} two`);
      await page.close();
    }, 30_000);

    test('a popover takes focus in, and gives it back', async () => {
      const page = await open();
      await enter(page, `${where} popover`);
      expect(await focused(page)).toContain(`${where} inside`);
      await keys(page, 'Escape');
      expect(await focused(page)).toBe(`${where} popover`);
      await page.close();
    }, 30_000);

    test('an item moved to the end with the keys keeps focus on its own move buttons', async () => {
      const page = await open();
      await named(page, `Down ${where} b`).focus();
      await keys(page, 'Alt+ArrowDown');
      expect(await focused(page)).toBe(`Up ${where} b`);
      await page.close();
    }, 30_000);

    test('the first choice is ready while a person types', async () => {
      const page = await open();
      const field = page.getByRole('combobox', { name: `${where} city` });
      await field.focus();
      await page.keyboard.type('nap');
      await rest(page);
      await keys(page, 'Enter');
      expect(await field.inputValue()).toBe('Napier');
      await page.close();
    }, 30_000);

    test('a note with focus in it does not go by itself', async () => {
      const page = await open();
      const start = named(page, 'Start the clock').nth(where === 'page' ? 0 : 1);
      await start.evaluate(button => (button.closest('ir-stack') as HTMLElement).style.setProperty('--notice-time', '300ms'));
      await start.focus();
      await keys(page, 'Enter');
      await page.waitForTimeout(700);
      expect(await page.getByText('Time is up').count()).toBe(0);
      await named(page, `${where} last`).focus();
      await page.waitForTimeout(700);
      expect(await page.getByText('Time is up').count()).toBe(1);
      await page.close();
    }, 30_000);

    test('the reason of a disabled button stays while the button has focus, as the pointer leaves', async () => {
      const page = await open();
      const off = named(page, `${where} off`);
      const reason = page.getByRole('tooltip').filter({ hasText: `${where} reason` });
      await off.focus();
      await off.hover({ force: true });
      expect(await reason.count()).toBe(1);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(500);
      expect(await reason.count()).toBe(1);
      await page.close();
    }, 30_000);

    for (const name of ['floating', 'pick']) {
      test(`the label in a field lifts while the field has focus: ${name}`, async () => {
        const page = await open();
        const field = page.locator(`:is(input, select)[name="${where}-${name}"]`);
        const label = (): Promise<string> => field.evaluate(input => (input.closest('ir-text-field, ir-select')?.querySelector('label') as HTMLElement).className);
        const resting = await label();
        await field.focus();
        await rest(page);
        expect(await label()).not.toBe(resting);
        await page.close();
      }, 30_000);
    }
  });
}

const shown = (page: Page, name: string): Promise<boolean> => page.getByText(name, { exact: true }).isVisible();
const run = <T>(page: Page, script: string): Promise<T> => page.evaluate(script) as Promise<T>;
/** Clicks an element where it is, as a finger or a mouse does. */
const press = async (page: Page, words: string): Promise<void> => {
  await page.getByText(words, { exact: true }).click();
  await rest(page);
};

for (const where of ['page', 'part']) {
  describe(`a press or a key in the ${where}`, () => {
    test('inside an open popover keeps it open, and outside closes it', async () => {
      const page = await open();
      await press(page, `${where} popover`);
      for (const words of ['words', 'inside too']) {
        await press(page, `${where} ${words}`);
        expect([words, await shown(page, `${where} inside`)]).toEqual([words, true]);
      }
      await press(page, `${where} middle`);
      expect(await shown(page, `${where} inside`)).toBe(false);
      await press(page, `${where} popover`);
      await page.mouse.click(1, 1);
      await rest(page);
      expect(await shown(page, `${where} inside`)).toBe(false);
      await press(page, `${where} popover`);
      await keys(page, 'Escape');
      expect(await shown(page, `${where} inside`)).toBe(false);
      await page.close();
    }, 30_000);

    test('on the button of an open popover closes it, once', async () => {
      const page = await open();
      await press(page, `${where} popover`);
      await press(page, `${where} popover`);
      expect(await shown(page, `${where} inside`)).toBe(false);
      await page.close();
    }, 30_000);

    test('Tab past the end of an open popover closes it', async () => {
      const page = await open();
      await enter(page, `${where} popover`);
      await named(page, `${where} inside`).focus();
      await keys(page, 'Tab');
      expect([await focused(page), await shown(page, `${where} inside`)]).toEqual([`${where} inside too`, true]);
      await keys(page, 'Tab');
      expect(await shown(page, `${where} inside`)).toBe(false);
      await page.close();
    }, 30_000);

    test('focus that goes from an open popover out to the other tree closes it', async () => {
      const page = await open();
      await enter(page, `${where} popover`);
      await named(page, `${where === 'page' ? 'part' : 'page'} middle`).focus();
      await rest(page);
      expect(await shown(page, `${where} inside`)).toBe(false);
      await page.close();
    }, 30_000);

    test('on an item of an open menu acts, one that ticks keeps it open, and outside closes it', async () => {
      const page = await open();
      await press(page, `${where} menu`);
      await press(page, `${where} tick`);
      expect(await page.getByRole('menuitemcheckbox', { name: `${where} tick` }).isChecked()).toBe(true);
      expect(await shown(page, `${where} rename`)).toBe(true);
      await press(page, `${where} middle`);
      expect(await shown(page, `${where} rename`)).toBe(false);
      await press(page, `${where} menu`);
      await keys(page, 'Escape');
      expect(await shown(page, `${where} rename`)).toBe(false);
      await press(page, `${where} menu`);
      await press(page, `${where} rename`);
      expect(await focused(page)).toBe(`${where} close`);
      await page.close();
    }, 30_000);

    test('inside a window keeps it open, and on its backdrop closes it', async () => {
      const page = await open();
      await press(page, `${where} first`);
      await press(page, `${where} two`);
      expect(await shown(page, `${where} two`)).toBe(true);
      await page.mouse.click(2, 2);
      await rest(page);
      expect(await shown(page, `${where} two`)).toBe(false);
      await page.close();
    }, 30_000);

    test('Escape folds what a button showed, and puts focus on the button', async () => {
      const page = await open();
      await press(page, `${where} more`);
      await named(page, `${where} shown`).focus();
      await keys(page, 'Escape');
      expect([await shown(page, `${where} shown`), await focused(page)]).toEqual([false, `${where} more`]);
      await page.close();
    }, 30_000);

    test('the button of a row folded on a narrow screen shows it, and Escape folds it', async () => {
      const page = await open();
      await page.setViewportSize({ width: 400, height: 800 });
      await rest(page);
      expect(await shown(page, `${where} folded`)).toBe(false);
      await press(page, `${where} links`);
      expect(await shown(page, `${where} folded`)).toBe(true);
      await named(page, `${where} folded`).focus();
      await keys(page, 'Escape');
      expect([await shown(page, `${where} folded`), await focused(page)]).toEqual([false, `${where} links`]);
      await page.close();
    }, 30_000);

    test('on a disabled button keeps its reason shown, and elsewhere puts it away', async () => {
      const page = await open();
      const reason = page.getByRole('tooltip').filter({ hasText: `${where} reason` });
      await named(page, `${where} off`).hover({ force: true });
      await page.waitForTimeout(500);
      expect(await reason.count()).toBe(1);
      await page.mouse.down();
      expect(await reason.count()).toBe(1);
      await page.mouse.up();
      await press(page, `${where} middle`);
      expect(await reason.count()).toBe(0);
      await page.close();
    }, 30_000);

    test('on a cell with cut words keeps the note of them shown, and elsewhere puts it away', async () => {
      const page = await open();
      const note = page.locator('[data-ir-words-note]:not([hidden])');
      const cell = page.locator('td p').filter({ hasText: `${where} note` });
      await cell.hover();
      await page.waitForTimeout(500);
      expect(await note.count()).toBe(1);
      await page.mouse.down();
      expect(await note.count()).toBe(1);
      await page.mouse.up();
      await press(page, `${where} middle`);
      expect(await note.count()).toBe(0);
      await page.close();
    }, 30_000);

    test('on a link to a page of the site gives the site its route', async () => {
      const page = await open();
      await press(page, `${where} link`);
      expect(await run<string[]>(page, 'test.routes')).toEqual(['/t']);
      await page.close();
    }, 30_000);

    test('windows opened by code and closed together give focus back to what had it', async () => {
      const page = await open();
      await named(page, `${where} first`).focus();
      await run(page, `test.open('${where}-window')`);
      await rest(page);
      expect(await focused(page)).toBe(`${where} close`);
      await enter(page, `${where} one`);
      expect(await focused(page)).toBe(`${where} close sure`);
      await run(page, `test.close('${where}-window')`);
      await rest(page);
      expect(await focused(page)).toBe(`${where} first`);
      await page.close();
    }, 30_000);
  });
}

test('a window that holds a part keeps the keyboard in it, the part among its stops, and gives focus back', async () => {
  const page = await open();
  await enter(page, 'Open holder');
  const seen = [await focused(page)];
  for (let at = 0; at < 5; at += 1) {
    await keys(page, 'Tab');
    seen.push(await focused(page));
  }
  expect(seen).toEqual(['Close holder', 'Before', 'Held one', 'Held two', 'After', 'Close holder']);
  await named(page, 'Held two').focus();
  await keys(page, 'Escape');
  expect(await focused(page)).toBe('Open holder');
  await page.close();
}, 30_000);
