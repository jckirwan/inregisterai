/** Imported first: the server document is global while the modules after this one are read, because blocks extend `HTMLElement`. */
import { Window } from 'happy-dom';
import { enterServerDom, provideServerWindow } from './scope.ts';
import { openServerNote } from './site-copy.ts';

const window = new Window({ url: 'http://localhost/' });
provideServerWindow(window);
openServerNote(window.HTMLElement as unknown as typeof HTMLElement);
enterServerDom();
