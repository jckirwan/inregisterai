import { readdirSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';

/**
 * A stand-in backend for the demos. It runs in the dev server and the preview server, never in a page.
 *
 * It answers the contract's own paths (`/v2/pricing/plans` and so on) with the canned answers in
 * `definition/contract/mock/<call name>.json`.
 *
 * It also holds what a server needs to know about pages: which routes exist, and when a request is for a page.
 */

const DEFINITION_ROOT = fileURLToPath(new URL('../../../definition/', import.meta.url));

interface CallTarget {
  /** A call that names only its API has no method and path, so there is nothing to answer for it. */
  readonly backend: { readonly method?: string; readonly path?: string };
}

/** Maps `"GET /v2/pricing/plans"` to the file that holds its canned answer. */
export function mockRoutes(definitionRoot: string = DEFINITION_ROOT): ReadonlyMap<string, string> {
  const calls = JSON.parse(readFileSync(`${definitionRoot}contract/calls.json`, 'utf8')) as Readonly<Record<string, CallTarget>>;
  return new Map(Object.entries(calls).filter(([, call]) => call.backend.method !== undefined).map(([name, call]) => [`${call.backend.method} ${call.backend.path}`, `${definitionRoot}contract/mock/${name}.json`]));
}

/** The canned answer for a request, as JSON text, or `undefined` when the contract has no such path. */
export function mockAnswer(routes: ReadonlyMap<string, string>, method: string, pathname: string): string | undefined {
  const file = routes.get(`${method.toUpperCase()} ${pathname}`);
  return file === undefined ? undefined : readFileSync(file, 'utf8');
}

/** The route of every page in the definition, such as `/` and `/demo/pricing`. A server uses it to know which addresses are pages. */
export function pageRoutes(definitionRoot: string = DEFINITION_ROOT): string[] {
  const folder = `${definitionRoot}pages/`;
  return readdirSync(folder)
    .filter(name => name.endsWith('.json'))
    .sort()
    .map(name => (JSON.parse(readFileSync(`${folder}${name}`, 'utf8')) as { readonly route: string }).route);
}

/** The HTML file a server-style site keeps for a route: `/` is `index.html`, and `/demo/pricing` is `demo/pricing/index.html`. */
export function htmlFileFor(route: string): string {
  const folder = route.replace(/^\/+|\/+$/g, '');
  return folder === '' ? 'index.html' : `${folder}/index.html`;
}

/** What a browser sends when it asks for a page, as opposed to a script, a stylesheet or data. */
export const PAGE_ACCEPT = ['text/html', 'application/xhtml+xml'] as const;

/**
 * Whether a request is a browser asking for a page. Such a request is answered with the app, whatever its path,
 * so that typing an address or reloading works on every route.
 * A request for a file (the last part of the path has a dot) or for data is not one.
 */
export function isPageRequest(method: string, accept: string | null | undefined, pathname: string): boolean {
  if (method.toUpperCase() !== 'GET') return false;
  if (!PAGE_ACCEPT.some(kind => (accept ?? '').includes(kind))) return false;
  return !(pathname.split('/').pop() ?? '').includes('.');
}

/** How long the stand-in backend takes to answer something that changes data, in milliseconds. A real backend takes a moment, and a working button shows it. */
export const MOCK_WRITE_DELAY = 800;

/** The same thing as a middleware for the Rspack dev server. */
export function mockMiddleware(definitionRoot: string = DEFINITION_ROOT): (request: IncomingMessage, response: ServerResponse, next: () => void) => void {
  const routes = mockRoutes(definitionRoot);
  return (request, response, next) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    const answer = mockAnswer(routes, request.method ?? 'GET', pathname);
    if (answer === undefined) {
      next();
      return;
    }
    const send = (): void => {
      response.statusCode = 200;
      response.setHeader('content-type', 'application/json');
      response.end(answer);
    };
    if ((request.method ?? 'GET').toUpperCase() === 'GET') send();
    else setTimeout(send, MOCK_WRITE_DELAY);
  };
}
