/**
 * `bun run live-site [--url <address> [--registry <address>]] [--seconds <n>]`: the site, following a registry over `/live`, in a real browser.
 *
 * Every other gate builds the site without INREGISTER_URL, so it never follows a registry. This one does:
 *
 * 1. It starts the registry service from packages/service, serving this repository's definition on a free port, as a
 *    hosted registry with a backend key of its own, so the backend can say a call's data changed.
 * 2. It builds apps/react-demo with INREGISTER_URL pointing at it, and serves the build on another free port.
 * 3. In Chromium it loads every page route, waits for the registry's definition, brands and plan, and hands the page a
 *    value for a key it never followed. Then it walks between every page and back in one page, so `changed:` keys are
 *    followed and dropped, signals a change of every call that has change signals on each page, and hands the page one
 *    last value for each `changed:` key just after the page lets go of it (see pages.ts).
 *
 * It fails on any page error, any console error, any page whose main content goes empty after first paint, and any request a
 * page makes twice as it loads (0148).
 * For each page it also says how many nodes were taken out of the page while it loaded (issue 184). It does not fail on that
 * number, since a part that waits for a call gives way to its data; `bun run frameworks` holds every page's first draw to 0.
 *
 * A page the host's bot protection challenged (on Vercel, platform mitigation: `x-vercel-mitigated: challenge`) is not
 * failed: it is a warning, "the host challenged the watcher, not checked", and the page is skipped. When every page was
 * challenged, nothing about the site was seen. With `--registry` it then builds this commit's site here, following the
 * registry at that address, and watches that: what a visitor gets, but for the host. Without it, it fails, since a check
 * that saw nothing must not pass. See challenge.ts.
 *
 * With `--url` it builds and starts nothing: it watches the site at that address for about `--seconds` (30 by default),
 * loading every route and walking between them, and fails the same way. The deploy workflow runs it against the live
 * site after each deploy.
 *
 * Every process it starts is stopped when it finishes, on success, on failure and on Ctrl-C. Exits 1 on any failure.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '../browser/playwright.ts';
import { checkBadDefinitions, closeWithin } from './bad-definition.ts';
import { checkSite, pageRoutes } from './pages.ts';
import type { SiteResult } from './pages.ts';

const root = resolve(import.meta.dir, '..', '..');
const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args[at + 1];
};
const url = option('--url');
const liveRegistry = option('--registry');
const seconds = Number(option('--seconds') ?? 30);
if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('--seconds needs a number above zero.');
if (args.includes('--url') && (url === undefined || !/^https?:\/\//.test(url))) throw new Error('--url needs an address such as https://www.inregisterai.dev.');
if (args.includes('--registry') && (url === undefined || liveRegistry === undefined || !/^https?:\/\//.test(liveRegistry))) throw new Error('--registry needs the address of the registry the site at --url follows.');
const log = (line: string): void => console.log(line);

const started: Bun.Subprocess[] = [];

function stopAll(): void {
  for (const child of started) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    stopAll();
    process.exit(130);
  });
}
process.on('exit', stopAll);

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, fetch: () => new Response('') });
  const port = probe.port;
  await probe.stop(true);
  if (port === undefined) throw new Error('No free port found.');
  return port;
}

/**
 * Waits until a process says `words` on the stream given. If it stops first, it never will. The minute is only there to
 * end a run that has stuck; it is not how long a start is expected to take.
 */
async function says(child: Bun.Subprocess, stream: ReadableStream<Uint8Array>, words: string, what: string): Promise<void> {
  const reader = stream.getReader();
  const said = (async (): Promise<boolean> => {
    const text = new TextDecoder();
    let heard = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return false;
      const part = text.decode(value, { stream: true });
      heard += part;
      if (heard.includes(words)) return true;
    }
  })();
  const stuck = Bun.sleep(60_000).then(() => false);
  const up = await Promise.race([said, child.exited.then(() => false), stuck]);
  if (!up) throw new Error(`${what} did not start.`);
  reader.releaseLock();
  // Nobody reads the rest, so let it go rather than fill the pipe.
  void stream.pipeTo(new WritableStream());
}

/** The calls of the definition that the backend can say changed: those with `changes` in contract/calls.json. */
function signalledCalls(): string[] {
  const calls = JSON.parse(readFileSync(resolve(root, 'definition/contract/calls.json'), 'utf8')) as Record<string, { changes?: unknown }>;
  return Object.entries(calls)
    .filter(([, card]) => typeof card === 'object' && card !== null && card.changes !== undefined)
    .map(([name]) => name);
}

/** Builds the site to follow a registry and serves it on this machine. Gives its address, or nothing when it did not build. */
async function serveSite(registryUrl: string): Promise<string | undefined> {
  const build = Bun.spawn(['bun', 'run', '--cwd', 'apps/react-demo', 'build'], { cwd: root, env: { ...process.env, INREGISTER_URL: registryUrl }, stdout: 'ignore', stderr: 'inherit' });
  started.push(build);
  if ((await build.exited) !== 0) return undefined;
  const sitePort = await freePort();
  const server = Bun.spawn(['bun', 'packages/web/mock/serve.ts', 'apps/react-demo/dist', String(sitePort)], { cwd: root, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' });
  started.push(server);
  const base = `http://localhost:${sitePort}`;
  await says(server, server.stdout, base, 'The preview server');
  log(`The site is at ${base}, following ${registryUrl}.`);
  return base;
}

/** The site at an address, or this commit's site built here when `followed` names the registry it must hear from. */
async function watchDeployed(address: string, followed?: string): Promise<SiteResult> {
  const base = followed === undefined ? address : await serveSite(followed);
  if (base === undefined) return { failures: ['The site did not build.'], challenged: [], pages: 0 };
  const routes = pageRoutes(resolve(root, 'definition'));
  // Each route is loaded once, then walked to and back: about the time asked for in all.
  const stay = Math.max(500, Math.round((seconds * 1000) / (routes.length * 3 + 1)));
  log(`Watching ${base} for about ${seconds} seconds (${routes.length} routes).`);
  const browser = await chromium.launch();
  try {
    return await checkSite(browser, { base, routes, poke: false, needLive: followed !== undefined, stay, log, bypass: followed === undefined ? process.env['VERCEL_AUTOMATION_BYPASS_SECRET'] : undefined });
  } finally {
    await browser.close();
  }
}

async function buildAndWatch(): Promise<SiteResult> {
  // 1. The registry, hosted on this machine only, with a backend key no one else knows.
  const registryPort = await freePort();
  const backendKey = randomBytes(24).toString('hex');
  const env: Record<string, string | undefined> = { ...process.env, INREGISTER_BACKEND_KEY: backendKey };
  // The registry keeps changes in memory, answers this machine only, and asks no site to build.
  for (const name of ['DATABASE_URL', 'MONGODB_URI', 'INREGISTER_STORE_MODULE', 'INREGISTER_HOSTS', 'INREGISTER_BUILD_HOOK', 'INREGISTER_WRITE_KEY', 'INREGISTER_PROJECTS', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET']) delete env[name];
  const registry = Bun.spawn(['bun', 'packages/service/src/cli.ts', 'definition', '--public', '--port', String(registryPort)], { cwd: root, env, stdin: 'ignore', stdout: 'inherit', stderr: 'pipe' });
  started.push(registry);
  await says(registry, registry.stderr, 'Hosted at', 'The registry');
  const registryUrl = `http://localhost:${registryPort}`;
  log(`The registry is at ${registryUrl}.`);

  // 2. The site, built to follow it.
  const base = await serveSite(registryUrl);
  if (base === undefined) return { failures: ['The site did not build.'], challenged: [], pages: 0 };

  // 3. The pages, while the backend says its data changed on every page.
  const calls = signalledCalls();
  const failures: string[] = [];
  let signals = 0;
  let version = 0;
  const signal = async (): Promise<void> => {
    if (calls.length === 0) return;
    // Each signal is about a newer version than the last, and than the sample's answers have.
    version = Math.max(Date.now(), version + 1);
    const answer = await fetch(`${registryUrl}/changed`, {
      method: 'POST',
      headers: { authorization: `Bearer ${backendKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ changes: calls.map(call => ({ call, version })) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!answer.ok) failures.push(`The registry turned down a change signal: ${answer.status} ${await answer.text()}`);
    else signals += 1;
  };
  const routes = pageRoutes(resolve(root, 'definition'));
  const browser = await chromium.launch();
  let result: SiteResult;
  try {
    result = await checkSite(browser, { base, routes, poke: true, askedOnce: true, needLive: true, stay: 1_500, onRoute: signal, log });
    log(`Change signals sent for ${calls.join(', ') || 'no call'}: ${signals}.`);
    // 4. A registry that sends a definition the site cannot draw: the site stays drawn and says so (issue 247).
    // It uses the same browser: launching a second one while the first closes made the second drop now and then.
    failures.push(...(await checkBadDefinitions(browser, { base, route: routes[0] ?? '/', log })));
  } finally {
    await closeWithin(() => browser.close(), 10_000);
  }
  return { ...result, failures: [...failures, ...result.failures] };
}

let code = 1;
try {
  let seen = url === undefined ? await buildAndWatch() : await watchDeployed(url);
  const shut = ({ failures, challenged, pages }: SiteResult): boolean => failures.length === 0 && pages > 0 && challenged.length === pages;
  if (url !== undefined && liveRegistry !== undefined && shut(seen)) {
    console.warn(`WARNING: the host challenged the watcher on every page (${seen.pages} of ${seen.pages}), so ${url} itself was not seen. This is the host's bot protection, not the site. This commit's site is built here instead, following ${liveRegistry}.`);
    seen = await watchDeployed(url, liveRegistry);
  }
  const { failures, challenged, pages } = seen;
  for (const failure of failures) console.error(`FAIL ${failure}`);
  if (failures.length === 0) {
    if (shut(seen)) {
      console.error(`FAIL the host challenged the watcher on every page (${pages} of ${pages}), so nothing about the site was checked. Give --registry to watch this commit's site here instead.`);
    } else {
      if (challenged.length > 0) console.warn(`WARNING: the host challenged the watcher on ${challenged.length} of ${pages} pages, which were skipped, not checked.`);
      log('The site stayed drawn while it followed its registry: no page errors, no console errors, no blank pages.');
      code = 0;
    }
  }
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
} finally {
  stopAll();
}
process.exit(code);
