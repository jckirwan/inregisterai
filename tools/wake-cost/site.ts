/**
 * Pages of the demo site as a slow phone gets them: how long each of their tasks holds the page (issue 441). The landing page, and
 * the atoms page, which has every atom on it and is the longest (issue 445).
 *
 * The page the rest of this tool wakes is made for it. This is a real site, with a framework, a theme picker and its own
 * stylesheet. The page itself writes down each long task, in a browser with no debugger on (`tools/browser/bare.ts`): with one,
 * evaluating the site's script looks four times longer than a visitor's.
 */
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { launchBare } from '../browser/bare.ts';
import { mockAnswer, mockRoutes } from '../../packages/web/mock/routes.ts';

const ROOT = resolve(import.meta.dir, '..', '..');
const DIST = join(ROOT, 'apps', 'react-demo', 'dist');
/** Longer than the page takes to come, wake and hear from its calls. */
const SETTLE = 7_000;

const BEFORE = `
  window.tasks = [];
  new PerformanceObserver(list => { for (const one of list.getEntries()) window.tasks.push({ at: one.startTime, ms: one.duration }); }).observe({ type: 'longtask', buffered: true });
`;
const READ = `{ tasks: window.tasks, awake: document.querySelector('[data-ir-page]:not([data-ir-drawing])') !== null && customElements.get('ir-button') !== undefined }`;

export interface SiteRun {
  readonly [name: string]: number;
}

/** Builds the demo site, unless `built` says it is there, and loads its page at `route` `runs` times, the processor `slower` times slower. */
export async function siteRuns(route: string, runs: number, built: boolean, slower: number): Promise<SiteRun[]> {
  if (!built) {
    const env: Record<string, string | undefined> = { ...process.env };
    // The site by itself, with no registry to follow.
    delete env['INREGISTER_URL'];
    const build = Bun.spawnSync(['bun', 'run', '--cwd', 'apps/react-demo', 'build'], { cwd: ROOT, env, stdout: 'ignore', stderr: 'pipe' });
    if (build.exitCode !== 0) throw new Error(`The demo site did not build. ${build.stderr.toString()}`);
  }
  const calls = mockRoutes();
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname);
      const answer = mockAnswer(calls, request.method, path);
      if (answer !== undefined) return new Response(answer, { headers: { 'content-type': 'application/json' } });
      const file = Bun.file(join(DIST, /\.\w+$/.test(path) ? path : join(path, 'index.html')));
      if (path.includes('..') || !(await file.exists())) return new Response('', { status: 404 });
      // Sent as a host sends it. A font is packed already.
      if (path.endsWith('.woff2')) return new Response(file);
      return new Response(gzipSync(new Uint8Array(await file.arrayBuffer())), { headers: { 'content-type': file.type, 'content-encoding': 'gzip' } });
    },
  });
  try {
    const browser = await launchBare();
    try {
      const seen: SiteRun[] = [];
      for (let run = 0; run < runs; run += 1) {
        const { tasks, awake } = await browser.visit<{ tasks: { at: number; ms: number }[]; awake: boolean }>({ address: `http://localhost:${server.port}${route}`, before: BEFORE, read: READ, settle: SETTLE, slower });
        // A page that never woke has no long task either, and must not pass for a quick one.
        if (!awake) throw new Error(`The demo site's page at ${route} was not awake when it was read.`);
        seen.push({
          'longest task': Math.max(0, ...tasks.map(task => task.ms)),
          'blocking': tasks.reduce((sum, task) => sum + task.ms - 50, 0),
          'tasks over 50 ms': tasks.length,
        });
        if (process.argv.includes('--tasks')) console.log(`demo site, ${route}: ${tasks.map(task => `${task.ms.toFixed(0)} ms at ${task.at.toFixed(0)}`).join(', ')}`);
      }
      return seen;
    } finally {
      await browser.close();
    }
  } finally {
    await server.stop(true);
  }
}
