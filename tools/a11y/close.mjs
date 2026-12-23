/** How many panels lie over the page: popovers shown in the top layer, and open dialogs. */
export const panelsOpen = (page) => page.locator(':popover-open, dialog[open]').count();

/**
 * Closes what a press on `button` opened, as a person would, so it never lies over the next thing to press. Escape first.
 * A panel in the flow of the page, such as a disclosure, is closed by its button. A panel over the page must close on
 * Escape, so one that stays is said, and then taken out of the way so the run can go on. Nothing when all is well.
 */
export async function closeOpened(page, button, under, settle) {
  await page.keyboard.press('Escape');
  await settle(page);
  if ((await panelsOpen(page)) > under) {
    await page.evaluate(() => {
      document.querySelectorAll(':popover-open').forEach((one) => one.hidePopover());
      document.querySelectorAll('dialog[open]').forEach((one) => one.close());
    });
    return 'a panel over the page does not close on Escape';
  }
  if ((await button.getAttribute('aria-expanded')) !== 'true') return null;
  await button.click();
  await settle(page);
  return (await button.getAttribute('aria-expanded')) === 'true' ? 'what it opened does not close, by Escape or by its button' : null;
}
