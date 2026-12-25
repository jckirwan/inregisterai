/** The page `shell-parts.test.ts` loads in Chromium: the atoms, defined, for each test to place. */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();
document.body.dataset.ready = 'true';
