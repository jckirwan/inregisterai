/** What `as-drawn.test.ts` loads in Chromium. */
import { pagePlace } from '../../src/render/places.ts';
import { breakLamp, drawAll, presses, take } from './as-drawn-page.ts';

Object.assign(window, { breakLamp, drawAll, take, pagePlace, presses });
