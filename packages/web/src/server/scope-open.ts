/** Imported first: the server document is global while the modules after this one are read, because blocks extend `HTMLElement`. */
import { Window } from 'happy-dom';
import { enterServerDom, provideServerWindow } from './scope.ts';

provideServerWindow(new Window({ url: 'http://localhost/' }));
enterServerDom();
