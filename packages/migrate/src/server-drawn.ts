/**
 * Whether a site's pages come from a server as HTML that React then takes over. An atom draws its own elements as it wakes, and
 * React throws away a tree that holds elements it did not draw. Waiting for the page's first hydration is not enough: React takes
 * over what is inside a Suspense boundary later, on its own, and says nothing when it has.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const FRAMEWORKS = ['next', 'gatsby', 'astro', 'vike', 'vite-plugin-ssr', '@remix-run/react', '@react-router/dev', '@react-router/node', '@react-router/serve', '@tanstack/react-start', '@tanstack/start'];
/** React's own calls that take over a server's HTML, or write it. Static markup (an email, say) is never taken over. */
const CALLS = /\b(?:hydrateRoot|ReactDOM\.hydrate|renderToString|renderToPipeableStream|renderToReadableStream)\s*\(/;

/** By the nearest package.json. One that cannot be read says nothing, so it counts as drawn on a server. */
export function serverFramework(folder: string): boolean {
  for (let at = resolve(folder); ; at = dirname(at)) {
    const file = join(at, 'package.json');
    if (existsSync(file)) {
      try {
        const pack = JSON.parse(readFileSync(file, 'utf8')) as { dependencies?: Record<string, unknown>; devDependencies?: Record<string, unknown> };
        const names = { ...pack.dependencies, ...pack.devDependencies };
        return FRAMEWORKS.some(name => Object.hasOwn(names, name));
      } catch {
        return true;
      }
    }
    if (dirname(at) === at) return false;
  }
}

/** By the source itself. */
export const callsServerDrawing = (text: string): boolean => CALLS.test(text);
