/** What the check no longer refuses, drawn as a site draws it. */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { drawnCases, type DrawnCases } from './dom/drawn-cases.ts';

setDefaultTimeout(90_000);

let pages: DrawnCases;
beforeAll(async () => {
  pages = await drawnCases('schedule-drawn-entry.ts', {
    sheet: { composition: [{ button: { label: 'Open', 'on press': { open: 's' } } }, { overlay: { handle: 's', side: 'bottom', width: 'full', height: 'fit', label: 'S', body: [{ button: { label: 'One' } }] } }] },
    meter: { composition: [{ meter: { look: 'ring', label: 'Used', sections: [{ value: 0.27, ring: 0, name: 'a' }] } }] },
  });
}, 120_000);
afterAll(async () => {
  await pages?.close();
});

describe('a fair case as a site draws it', () => {
  test('a sheet at full width with height fit fills the width and is as tall as what is in it', async () => {
    const page = await pages.open('sheet', { width: 800, height: 800 });
    await page.getByRole('button', { name: 'Open' }).click();
    const box = (await page.locator('dialog[open]').boundingBox())!;
    expect(box.width).toBe(800);
    expect(box.height).toBeLessThan(200);
    await page.close();
  });

  test('a ring of parts with no reading draws no mark across it', async () => {
    const page = await pages.open('meter');
    // The track and the one part.
    expect(await page.locator('ir-meter path').count()).toBe(2);
    await page.close();
  });
});
