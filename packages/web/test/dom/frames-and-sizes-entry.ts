/** The page `frames-and-sizes.test.ts` loads in Chromium: the test writes the blocks, the atoms draw them (issue 375). */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();
(window as unknown as { draw: (html: string) => void }).draw = html => {
  document.body.innerHTML = html;
};
document.body.dataset.ready = 'true';
