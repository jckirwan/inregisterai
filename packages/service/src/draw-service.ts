/**
 * Pages drawn to HTML for a site whose own server is not written in JavaScript (record 0085).
 *
 * The site runs this beside its server, on the same machine, and asks it for a page's HTML over HTTP:
 *
 *   POST http://127.0.0.1:<port>/draw
 *   Authorization: Bearer <INREGISTER_DRAW_KEY>
 *   { "page": "pricing-page", "language": "en", "data": { ... } }
 *
 * The answer's body is what `renderPageToHtml` gives for the same options, so the browser's runtime adopts it. One composition is
 * drawn too, for a page that is the site's own, such as a post (0149), and then the body is what `renderBlockToHtml` gives:
 *
 *   { "block": "plan-card", "id": "post-7-1", "props": { ... }, "text": { ... }, "slots": { ... } }
 *
 * It is given a visitor's data, so it is closed by default, and nothing opens it:
 * - It listens on the loopback address only. There is no option for another.
 * - It does not start without a key, and every request must show it.
 * - It turns away a request a browser made, whatever key it shows, and one that names another host.
 * - It keeps nothing: no page is cached, and every answer says `no-store`.
 * - It calls nobody but the registry it follows, and sends it only the name of the key it wants: `definition`.
 * - It logs a page's name, a status and a time. Never an option, a body or what a failed drawing said.
 * - A request cannot bring a definition. Pages come from the one design system, through its door.
 *
 * It starts from the definition the site was built with and then follows the registry, as a site's pages do (0004, 0006). So an
 * accepted change is in the next page it draws, with no new build and no restart. A definition that cannot be drawn is not
 * taken, and the last good one stays, as does the one it has while the registry is down.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { followRegistry } from '../../web/src/follow.ts';
import { askLiveTicket } from '../../web/src/server/live-ticket.ts';
import { take } from '../../web/src/last-good.ts';
import { whyNotDrawable } from '../../web/src/render/drawable.ts';
import { blockCard, blockProblems, isBlockId } from '../../web/src/render/block-page.ts';
import type { WebDefinition } from '../../web/src/definition.ts';
import { readLimited } from './body.ts';
import { MOST_NESTED, nestsPast } from '@inregister/definition/depth';
import { logLine, plainLog } from './log-line.ts';
import { DrawFailed, DrawTooLong, PageDrawer } from './drawer.ts';
import { DRAW_USAGE } from './usage.ts';

/** The most a request's body may be, in bytes. */
export const MAX_DRAW_BODY = 1024 * 1024;
/** The most HTML one page may come to, in bytes. */
export const MAX_DRAW_HTML = 8 * 1024 * 1024;
/** The longest one page may take to draw, in milliseconds. */
export const DRAW_WAIT = 5_000;
/** The most pages waiting for the one being drawn. */
export const MAX_DRAW_WAITING = 32;
/** The fewest characters a key may have. */
export const LEAST_DRAW_KEY = 32;
/** The most memory the drawing process may fill, in megabytes. */
export const DRAW_MEMORY = 512;
/** How many of the pages lately drawn a new definition must still draw before it is taken. */
const TRIED_PAGES = 8;
/** What a trial gives when its process died or ran out of time twice, so nothing is known of the definition. */
const NOT_JUDGED = Symbol('not judged');
const BODY_WAIT = 10_000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): boolean => typeof value === 'string';

type Fields = Readonly<Record<string, readonly [says: string, fits: (value: unknown) => boolean]>>;
/** What a request for a page and one for a block may both give, and how each must look. */
const SHARED: Fields = {
  language: ['text', isText],
  region: ['text', isText],
  partStylesheets: ['a list of text', value => Array.isArray(value) && value.every(isText)],
};
/** What a request for a page may give: the same options as `renderPageToHtml`, but for the definition and the route. */
const OPTIONS: Fields = {
  page: ['text', isText],
  ...SHARED,
  address: ['text', isText],
  content: ['any JSON', () => true],
  data: ['an object', isObject],
  status: ['an object', isObject],
  state: ['an object', isObject],
};
/** What a request for one composition may give (0149). It has no field for a visitor's data, state or a call's answer: a composition reads none. */
const BLOCK_OPTIONS: Fields = {
  block: ['text', isText],
  id: ['a lower-case letter, then letters, digits and "-", at most 64', isBlockId],
  props: ['an object', isObject],
  text: ['an object', isObject],
  slots: ['an object', isObject],
  ...SHARED,
};
/** The most settings one refusal names. */
const NAMED_PROBLEMS = 5;

interface DrawnDefinition {
  readonly entries: Readonly<Record<string, { readonly level?: string }>>;
  readonly words: Readonly<Record<string, unknown>>;
}
/** The names of what a definition has that can be drawn: its pages, or its compositions. */
const blocksOf = (source: DrawnDefinition): string[] => Object.keys(source.entries).filter(name => blockCard(source as unknown as WebDefinition, name) !== undefined);

export interface DrawServiceOptions {
  /** What `generate` wrote to `web/definition.json`. */
  readonly definition: Readonly<Record<string, unknown>>;
  /** The registry to follow, such as `https://registry.example.com`. Left out, pages are drawn from `definition` alone. */
  readonly follow?: string;
  /** The key of the project `follow` names (0123). With it, a one-time code is asked for before every connect. */
  readonly followKey?: string;
  /** The key a request shows. At least LEAST_DRAW_KEY characters. */
  readonly key: string;
  /** The script of the drawing process, and what to hand it. */
  readonly drawerFile: string;
  readonly drawerArgs?: readonly string[];
  /** 0, the default, takes any free port. */
  readonly port?: number;
  readonly log?: (line: string) => void;
  /** For tests: smaller limits. */
  readonly limits?: { readonly body?: number; readonly html?: number; readonly wait?: number; readonly waiting?: number; readonly bodyWait?: number };
}

export interface DrawService {
  readonly url: string;
  readonly port: number;
  close(): Promise<void>;
}

type Outcome = { readonly status: number; readonly page?: string };
type Refuse = (status: number, error: string, extra?: Readonly<Record<string, string>>) => Outcome;

/** Compared by their hashes, so neither the time taken nor the length tells anything of the key. */
function sameKey(given: string, wanted: string): boolean {
  const hash = (text: string): Buffer => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(given), hash(wanted));
}

/** A registry on another machine is followed over TLS only: whoever could change what it says would write the site's pages. */
function checkRegistry(address: string): void {
  let url: URL | undefined;
  try {
    url = new URL(address);
  } catch {
    // Said below, with the rest.
  }
  const here = url !== undefined && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
  if (url?.protocol !== 'https:' && !(url?.protocol === 'http:' && here)) throw new Error('The registry to follow needs an https:// address, or http:// on this machine.');
}

/** For Node 20, which has no WebSocket of its own. As a browser's does, one that cannot connect only closes: it never ends the process. */
class QuietSocket extends WebSocket {
  constructor(address: string) {
    super(address);
    this.on('error', () => undefined);
  }
}

export async function startDrawService(options: DrawServiceOptions): Promise<DrawService> {
  if (options.key.length < LEAST_DRAW_KEY) throw new Error(`The key needs at least ${LEAST_DRAW_KEY} characters. Make one with: openssl rand -hex 32`);
  const cause = whyNotDrawable(options.definition);
  if (cause !== undefined) throw new Error(`This definition cannot be drawn: ${logLine(cause)}. Give the web/definition.json that generate writes.`);
  if (options.follow !== undefined) checkRegistry(options.follow);
  // The browser of such a site follows nothing, so a page drawn here from the registry's definition would not be the one it has.
  if (options.follow !== undefined && options.definition['fixed'] === true) throw new Error('This site is fixed at build time ("fixedAtBuild" in inregister.json, which is experimental), so its pages follow no registry. Take "fixedAtBuild" out and build again to follow one, which is the normal way, or start without --follow.');
  let definition = options.definition as unknown as DrawnDefinition;
  const { body: mostBody = MAX_DRAW_BODY, html: mostHtml = MAX_DRAW_HTML, wait = DRAW_WAIT, waiting: mostWaiting = MAX_DRAW_WAITING, bodyWait = BODY_WAIT } = options.limits ?? {};
  const log = plainLog(options.log ?? ((): void => undefined));
  const drawerFor = (held: Readonly<Record<string, unknown>>, timeout = wait): PageDrawer => new PageDrawer(options.drawerFile, options.drawerArgs ?? [], { timeout, silent: true, memory: DRAW_MEMORY, held });
  const drawer = drawerFor({ definition: options.definition });
  /** The names of the pages last drawn, newest last. Names only: nothing a page was drawn with is kept. */
  const drawnLately = new Set<string>();

  const isPageOf = (source: DrawnDefinition, name: string): boolean => Object.hasOwn(source.entries, name) && source.entries[name]?.level === 'page';
  let trial: PageDrawer | undefined;
  /**
   * Draws pages from a new definition in a process of its own, so one that cannot be drawn never takes the place of one that can.
   * Each page lately drawn, that the new definition still has, must draw; with none, one page of it must. A definition with no page,
   * for a site whose pages are its own (0149), must draw one of its compositions. They are drawn with no
   * data, as a page is before its calls answer (0046). Gives why it is not taken, or nothing. A process that dies or runs out of
   * time says nothing about the definition, so the page is tried once more; the second time, `NOT_JUDGED` is given.
   */
  const whyNotDrawn = async (next: DrawnDefinition): Promise<string | typeof NOT_JUDGED | undefined> => {
    const asked = [...drawnLately].filter(name => isPageOf(next, name));
    const pages = Object.keys(next.entries).filter(name => isPageOf(next, name));
    const names = (asked.length > 0 ? asked : pages.length > 0 ? pages : blocksOf(next)).slice(0, TRIED_PAGES);
    trial = drawerFor({ definition: next }, wait * 2);
    const apart = trial;
    let again = true;
    const drawn = async (page: string): Promise<boolean | typeof NOT_JUDGED> => {
      try {
        await apart.draw(isPageOf(next, page) ? { page } : { block: page, id: 'trial' });
        return true;
      } catch (problem) {
        if (problem instanceof DrawFailed) return false;
        if (!again || closed) return NOT_JUDGED;
        again = false;
        return drawn(page);
      }
    };
    try {
      let failed = 'it has no page and no composition';
      for (const name of names) {
        const drew = await drawn(name);
        if (drew === NOT_JUDGED) return NOT_JUDGED;
        if (drew && asked.length === 0) return undefined;
        if (!drew) failed = `the ${pages.length > 0 ? 'page' : 'composition'} "${name}" could not be drawn from it`;
        if (!drew && asked.length > 0) return failed;
      }
      return asked.length > 0 ? undefined : failed;
    } finally {
      trial.close('SIGKILL');
      trial = undefined;
    }
  };

  /** Definitions are tried one at a time. One that comes while another is tried waits, and only the newest waits. */
  let arrived: { readonly version: number; readonly value: string } | undefined;
  /** The last definition that was taken, or shown to be wrong. One whose trial ended by chance is not remembered. */
  let judged: string | undefined;
  let trying = false;
  let closed = false;
  const tryArrived = async (): Promise<void> => {
    if (trying) return;
    trying = true;
    while (arrived !== undefined && !closed) {
      const { version, value } = arrived;
      arrived = undefined;
      if (value === judged) continue;
      const taken = take(value, whyNotDrawable);
      const why = 'cause' in taken ? taken.cause : await whyNotDrawn(taken.value as unknown as DrawnDefinition).catch((): typeof NOT_JUDGED => NOT_JUDGED);
      if (closed) break;
      if (why === NOT_JUDGED) {
        log(`draw: the registry's definition ${version} could not be tried, so the last good one stays until it is sent again`);
        continue;
      }
      judged = value;
      if (why !== undefined || 'cause' in taken) {
        log(`draw: the registry's definition ${version} cannot be drawn, so the last good one stays: ${why ?? ''}`);
        continue;
      }
      definition = taken.value as unknown as DrawnDefinition;
      drawer.hold({ definition: taken.value });
      log(`draw: following the registry, definition ${version}`);
    }
    trying = false;
  };

  /** One page is drawn at a time, so each has the whole of its time and one that is ended takes no other with it. */
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
    const mine = last.then(job);
    last = mine.catch(() => undefined);
    return mine;
  };

  const answer = (response: ServerResponse, status: number, body: string, type: string, extra: Readonly<Record<string, string>> = {}): void => {
    if (response.destroyed || response.headersSent) return;
    response.writeHead(status, { 'content-type': type, 'content-length': String(Buffer.byteLength(body)), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra });
    response.end(body);
  };

  /** Requests with the key that are not answered yet, from before their body is read, so what is held at once has a limit. */
  let held = 0;
  /** Answers one request. Gives the status, and the page's name once it is known to be one of the definition's. */
  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<Outcome> => {
    const refuse: Refuse = (status, error, extra = {}) => {
      // What is left of a refused body is not read: the connection ends with the answer.
      answer(response, status, JSON.stringify({ error }), 'application/json; charset=utf-8', { connection: 'close', ...extra });
      return { status };
    };
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(request.headers.host ?? '')) return refuse(403, 'This answers only its own machine.');
    // A browser says where a request came from, and a page's script cannot leave that out. No browser has a reason to ask here.
    if (request.headers.origin !== undefined || request.headers['sec-fetch-site'] !== undefined) return refuse(403, 'This answers a server, never a browser.');
    const shown = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (shown === undefined || !sameKey(shown, options.key)) return refuse(401, 'Send the key as "Authorization: Bearer <key>".', { 'www-authenticate': 'Bearer' });
    if (request.url !== '/draw') return refuse(404, 'Pages are drawn at /draw.');
    if (request.method !== 'POST') return refuse(405, 'Use POST.', { allow: 'POST' });
    if (!/^application\/json\s*(;|$)/i.test(request.headers['content-type'] ?? '')) return refuse(415, 'Send JSON, as application/json.');
    if (held > mostWaiting) return refuse(503, 'Too many pages are waiting.', { 'retry-after': '1' });
    held += 1;
    try {
      return await drawAsked(request, response, refuse);
    } finally {
      held -= 1;
    }
  };

  const drawAsked = async (request: IncomingMessage, response: ServerResponse, refuse: Refuse): Promise<Outcome> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'too-slow'>(done => {
      timer = setTimeout(() => done('too-slow'), bodyWait);
    });
    const text = await Promise.race([readLimited(request, mostBody), late]).finally(() => clearTimeout(timer));
    if (text === 'too-large') return refuse(413, `The body may be at most ${mostBody} bytes.`);
    if (text === 'too-slow') return refuse(408, 'The body took too long to arrive.');

    let asked: unknown;
    try {
      asked = JSON.parse(text.toString('utf8'));
    } catch {
      return refuse(400, 'The body is not JSON.');
    }
    if (nestsPast(asked, MOST_NESTED)) return refuse(400, `The body nests more than ${MOST_NESTED} deep.`);
    if (!isObject(asked)) return refuse(400, 'The body must be a JSON object.');
    const forBlock = Object.hasOwn(asked, 'block');
    const fields = forBlock ? BLOCK_OPTIONS : OPTIONS;
    if (Object.keys(asked).some(name => !Object.hasOwn(fields, name))) return refuse(400, `Only these may be given for a ${forBlock ? 'block' : 'page'}: ${Object.keys(fields).join(', ')}.`);
    for (const [name, [says, fits]] of Object.entries(fields)) if (Object.hasOwn(asked, name) && !fits(asked[name])) return refuse(400, `"${name}" must be ${says}.`);
    // Its name, once it is known to be one of the definition's. Nothing else of a request is ever logged.
    const page = asked[forBlock ? 'block' : 'page'];
    if (typeof page !== 'string' || !(forBlock ? blockCard(definition as unknown as WebDefinition, page) !== undefined : isPageOf(definition, page))) return refuse(404, `The definition has no such ${forBlock ? 'composition' : 'page'}.`);
    if (forBlock) {
      if (!Object.hasOwn(asked, 'id')) return refuse(400, 'A block needs an "id" of its own on its page.');
      const { block, props, text: words, slots } = asked;
      const problems = blockProblems(definition as unknown as WebDefinition, { block, ...(props === undefined ? {} : { props }), ...(words === undefined ? {} : { text: words }), ...(slots === undefined ? {} : { slots }) });
      // Each says where on the card, and never what was sent.
      if (problems.length > 0) return { ...refuse(400, `The block does not fit its card: ${problems.slice(0, NAMED_PROBLEMS).map(({ at, problem }) => `${at === '' ? 'the block' : at} ${problem}`).join('; ')}.`), page };
    }
    const language = asked['language'];
    if (typeof language === 'string' && !Object.hasOwn(definition.words, language)) return refuse(400, 'The definition has no such language.');

    try {
      // A caller that has gone away is not drawn for.
      const html = await inTurn(async () => (response.destroyed ? undefined : drawer.draw(asked as Record<string, unknown>)));
      if (html === undefined) return { status: 499, page };
      if (Buffer.byteLength(html) > mostHtml) return { ...refuse(500, `The page came to more than ${mostHtml} bytes.`), page };
      answer(response, 200, html, 'text/html; charset=utf-8');
      drawnLately.delete(page);
      // A block that a new definition can no longer draw is refused when it is next asked for. The site has its saved HTML.
      if (!forBlock) drawnLately.add(page);
      for (const oldest of drawnLately) if (drawnLately.size > TRIED_PAGES) drawnLately.delete(oldest);
      return { status: 200, page };
    } catch (problem) {
      // Why a drawing failed can quote what it was given, so it is said nowhere.
      if (problem instanceof DrawTooLong) return { ...refuse(504, 'The page took too long to draw.'), page };
      return { ...refuse(500, 'The page could not be drawn.'), page };
    }
  };

  const server = createServer((request, response) => {
    const start = Date.now();
    handle(request, response).then(
      ({ status, page }) => log(`draw: ${page ?? '-'} ${status} ${Date.now() - start}ms`),
      () => {
        log(`draw: - 400 ${Date.now() - start}ms`);
        response.destroy();
      },
    );
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as AddressInfo;
  if (options.follow !== undefined && !('WebSocket' in globalThis)) Reflect.set(globalThis, 'WebSocket', QuietSocket);
  let lost = false;
  const stop =
    options.follow === undefined
      ? undefined
      : followRegistry(options.follow, {
          keys: ['definition'],
          remember: false,
          ...(options.followKey === undefined ? {} : { ticket: (signal: AbortSignal) => askLiveTicket(options.follow as string, options.followKey as string, signal) }),
          onState: ({ version, value }) => {
            arrived = { version, value };
            void tryArrived();
          },
          // Said once each time it is lost, not at every try to reach it.
          onConnection: connected => {
            if (!connected && !lost) log('draw: the registry is not answering, so the last good definition stays');
            lost = !connected;
          },
        });
  return {
    port,
    url: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise(resolve => {
        closed = true;
        stop?.();
        trial?.close('SIGKILL');
        server.close(() => resolve());
        server.closeAllConnections();
        drawer.close();
      }),
  };
}

/** `inregister draw`: runs until it is stopped. */
export async function runDraw(args: readonly string[], parts: Pick<DrawServiceOptions, 'drawerFile' | 'drawerArgs'>): Promise<number> {
  const given: Record<string, string | undefined> = {};
  const rest: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? '';
    if (arg === '--port' || arg === '--follow') given[arg] = args[(index += 1)] ?? '';
    else rest.push(arg);
  }
  const [file] = rest;
  const port = Number(given['--port'] || Number.NaN);
  const follow = given['--follow'];
  if (file === undefined || rest.length > 1 || file.startsWith('--') || !Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`Use: ${DRAW_USAGE}`);
  const key = process.env['INREGISTER_DRAW_KEY'] ?? '';
  if (key === '') throw new Error('Set INREGISTER_DRAW_KEY to a key of your own, and give your server the same one. Make one with: openssl rand -hex 32');
  // The drawing process inherits the environment, and has no use for the key.
  delete process.env['INREGISTER_DRAW_KEY'];
  // For a project on a hosted registry. A shared registry asks for none.
  const followKey = process.env['INREGISTER_PROJECT_KEY'] ?? '';
  delete process.env['INREGISTER_PROJECT_KEY'];
  const service = await startDrawService({ ...parts, definition: JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>, key, port, ...(follow === undefined ? {} : { follow }), ...(follow === undefined || followKey === '' ? {} : { followKey }), log: line => console.error(line) });
  console.error(`Pages are drawn at ${service.url}/draw, for this machine only.${follow === undefined ? ' No registry is followed (--follow), so a change needs a new build and a restart.' : ''}`);
  return new Promise(resolve => {
    const stop = (): void => void service.close().then(() => resolve(0));
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}
