/**
 * Runs one capture and prints what it found as JSON. The capture test runs a second capture through this, in a process of its
 * own: a second browser launched in one test process stalls now and then, part way through a page.
 * Arguments: the site's address, the folder to write to, then the routes.
 */
import '../../../tools/browser/product-code.ts';
import { runCapture } from '../src/capture/run.ts';

const [url, out, ...routes] = process.argv.slice(2);
if (url === undefined || out === undefined || routes.length === 0) throw new Error('Give the address, the folder and at least one route.');
const result = await runCapture({ url, routes, widths: [1024], out });
process.stdout.write(JSON.stringify(result));
