/** The code for long rows, there at once: for a server, which draws a page in one go, and for tests. */
import * as windowed from './windowed.ts';
import { held } from './windowed-load.ts';

held.windowed = windowed;
