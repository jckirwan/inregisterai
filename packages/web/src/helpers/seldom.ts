/**
 * The helpers only some pages use, all here at once: for a page built from this source, for a server and for tests. A release's
 * own files have a stand-in for this one, which holds none of them and loads each file when a page uses what is in it (0284).
 */
import { HELPERS as dates } from './dates.ts';
import { HELPERS as groups } from './groups.ts';
import { HELPERS as pages } from './pages.ts';
import { HELPERS as words } from './words.ts';

export const SELDOM = { ...dates, ...groups, ...pages, ...words };

/** Loads the files these helpers are in, and says whether any came. Nothing when there is nothing to wait for, as here. */
export const askHelpers = (_names: Iterable<string>): Promise<boolean> | undefined => undefined;
