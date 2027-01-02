/** Imported last: the server document leaves `globalThis` once every block is defined. Drawing puts it back for its own time. */
import { leaveServerDom } from './scope.ts';
import { closeServerNote } from './site-copy.ts';

leaveServerDom();
closeServerNote();
