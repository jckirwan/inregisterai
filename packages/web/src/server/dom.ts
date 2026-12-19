/**
 * Puts the server document on `globalThis` for good. For a process that only draws, such as the drawing worker, and for
 * tests. A library that shares its process with a site must not use this: import `./scope-open.ts` first and `./scope-close.ts`
 * last instead, so the document is global only while blocks are defined and while a page is drawn.
 */
import { Window } from 'happy-dom';
import { enterServerDom, provideServerWindow } from './scope.ts';

provideServerWindow(new Window({ url: 'http://localhost/' }));
enterServerDom(true);
