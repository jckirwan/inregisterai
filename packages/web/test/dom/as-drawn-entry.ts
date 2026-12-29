/** What `as-drawn.test.ts` loads in Chromium. */
import { drawAll, take } from './as-drawn-page.ts';

Object.assign(window, { drawAll, take });
