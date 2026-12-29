/**
 * The server document inside a browser's worker, for good (0170). A worker has no `document` of its own, so nothing is in the way, and a
 * block drawn there meets the same document as one drawn in Node: not the page's, its width, its styles or its elements.
 * `GlobalWindow` is happy-dom's window for a place with no `vm`. It draws the same.
 */
import './worker-globals.ts';
import { GlobalWindow } from 'happy-dom';
import { enterServerDom, provideServerWindow } from './scope.ts';

provideServerWindow(new GlobalWindow({ url: 'http://localhost/' }));
enterServerDom(true);
