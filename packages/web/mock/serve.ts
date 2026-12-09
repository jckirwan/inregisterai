import { resolve } from 'node:path';
import { MOCK_WRITE_DELAY, isPageRequest, mockAnswer, mockRoutes } from './routes.ts';

/**
 * Serves a built demo together with the stand-in backend.
 *
 * A request is answered, in this order, by: the stand-in backend, a built file, the folder's own
 * `index.html` (one HTML file per page), and last the app's root page for any other page route.
 *
 * Usage: `bun packages/web/mock/serve.ts <built folder> <port>`
 */
const [folder = 'dist', port = '4300'] = process.argv.slice(2);
const root = resolve(folder);
const routes = mockRoutes();

async function fileAt(pathname: string): Promise<Response | undefined> {
  const target = resolve(root, `.${pathname}`);
  if (!target.startsWith(root)) return undefined;
  for (const candidate of [target, `${target}/index.html`]) {
    const file = Bun.file(candidate);
    if ((await file.exists()) && (await file.stat()).isFile()) return new Response(file);
  }
  return undefined;
}

const server = Bun.serve({
  port: Number(port),
  async fetch(request) {
    const { pathname } = new URL(request.url);
    const answer = mockAnswer(routes, request.method, pathname);
    if (answer !== undefined) {
      // Like the dev server, a change takes a moment, so a working button shows it here too.
      if (request.method.toUpperCase() !== 'GET') await new Promise(done => setTimeout(done, MOCK_WRITE_DELAY));
      return new Response(answer, { headers: { 'content-type': 'application/json' } });
    }
    const file = await fileAt(decodeURIComponent(pathname));
    if (file !== undefined) return file;
    // Any other page route gets the app, which works out the page from the address.
    const app = isPageRequest(request.method, request.headers.get('accept'), pathname) ? await fileAt('/index.html') : undefined;
    return app ?? new Response('Not found', { status: 404 });
  },
});

console.log(`Serving ${root} with the stand-in backend at http://localhost:${server.port}`);
