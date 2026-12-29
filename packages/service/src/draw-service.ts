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
 * and many at once at `/draw-blocks`, with a JSON answer that has each one's HTML, or why it has none, in the order they were asked for:
 *
 *   { "language": "en", "blocks": [{ "block": "plan-card", "id": "post-7-1", ... }, ...] }
 *
 * That answer says which pieces of the registry's `index` each was drawn from, with their hashes (0124), so a site that saved the HTML
 * knows when to ask again: `GET /pieces` gives every hash as it is now, for the same key.
 *
 * It is given a visitor's data, so it is closed by default:
 * - It listens on the loopback address only, unless it is started as a hosted service (below).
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
 *
 * Started with `hosted`, it is on another machine than the site, for a site that cannot run it (0149, proposed). It is then given public
 * content only, and is closed in these ways too:
 * - It draws compositions and no page, so there is no field a visitor's data could come in. Each ask must say `"public": true`.
 * - It answers to one host name, over TLS only, and turns away an ask with a cookie: a visitor's request that was passed on.
 * - Its key can only draw. It does not start with the project's key.
 * - Its limits are smaller, and the blocks drawn in a minute have one. Its log has a count, a status and a time.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { followRegistry } from '../../web/src/follow.ts';
import { askLiveTicket } from '../../web/src/server/live-ticket.ts';
import { take } from '../../web/src/last-good.ts';
import { whyNotDrawable } from '../../web/src/render/drawable.ts';
import { blockCard, blockProblems, isBlockId, piecesOfBlock } from '../../web/src/render/block-page.ts';
import type { GivenBlock } from '../../web/src/render/block-page.ts';
import type { WebDefinition } from '../../web/src/definition.ts';
import { piecesOf } from '@inregister/definition';
import { readLimited } from './body.ts';
import { RateWindow, addressGroup, clientAddress } from './rate.ts';
import { MOST_NESTED, nestsPast } from '@inregister/definition/depth';
import { logLine, plainLog } from './log-line.ts';
import { DrawFailed, DrawTooLarge, DrawTooLong, PageDrawer } from './drawer.ts';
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
/** The fewest different characters `--check` takes in a key. One made at random has at least this many. */
const LEAST_DIFFERENT = 8;
/** What a trial gives when its process died or ran out of time twice, so nothing is known of the definition. */
const NOT_JUDGED = Symbol('not judged');
/** What a drawing gives when the minute's drawing time is spent. */
const SPENT = Symbol('spent');
const BODY_WAIT = 10_000;
/** The most blocks one ask may name. */
export const MAX_BLOCKS = 50;
/** How long an ask for many blocks may go on starting new ones, in milliseconds. The rest say they were not drawn. */
export const BLOCKS_WAIT = 20_000;
/** The limits of a hosted service (0149). The first five are smaller than beside the site. The others are its own. */
export const HOSTED_LIMITS = {
  /** The body of an ask, and the HTML of one block, in bytes. */
  body: 256 * 1024,
  html: 1024 * 1024,
  /** How long one block may take to draw, in milliseconds. */
  wait: 2_000,
  waiting: 8,
  /** Past this much HTML, the blocks of an ask that are left are not drawn. In bytes. */
  answer: 2 * 1024 * 1024,
  /** The blocks drawn in a minute, and the time spent drawing them, in milliseconds. */
  perMinute: 600,
  drawing: 20_000,
  /** The refusals one address is told in a minute before its key is known. */
  strangers: 60,
  connections: 100,
  /** The most memory the drawing process may fill, in megabytes, so that both processes fit a small machine of 512. */
  memory: 256,
} as const;
/** What one block may be handed in a hosted service: the letters of one text, the length of one list, and the values in all. */
const HOSTED_VALUES = { text: 10_000, list: 200, all: 5_000 } as const;
/** The compositions a hosted service tries a new definition with. */
const TRIED_BLOCKS = 32;
const MINUTE = 60_000;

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
};
/** What stands beside a block, or beside a list of them. `public` says that anyone may read what is sent. A hosted service asks for it. */
const BESIDE: Fields = { public: ['true, and only for content anyone may read', value => value === true], ...SHARED };
/** A hosted service names no stylesheet for a caller: it takes values for a card and nothing else. */
const BESIDE_HOSTED: Fields = Object.fromEntries(Object.entries(BESIDE).filter(([name]) => name !== 'partStylesheets'));
const LISTED: Fields = { blocks: ['a list of blocks', value => Array.isArray(value) && value.length > 0 && value.every(isObject)] };
/** The pieces of the index a block may be drawn from (`piecesOfBlock`). The names of a site's pages and content are not among them. */
const OF_A_BLOCK = /^(?:atoms|library|assets|words:.+|block:.+)$/;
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
  /**
   * The project's key (0123). With `follow`, a one-time code is asked for with it before every connect. Give it without `follow` too:
   * a hosted service refuses to start when it is the same as `key`.
   */
  readonly followKey?: string;
  /** The key a request shows. At least LEAST_DRAW_KEY characters. */
  readonly key: string;
  /** The script of the drawing process, and what to hand it. */
  readonly drawerFile: string;
  readonly drawerArgs?: readonly string[];
  /** 0, the default, takes any free port. */
  readonly port?: number;
  readonly log?: (line: string) => void;
  /** The version of the release that draws, said with many blocks: another one may draw them another way. */
  readonly release?: string;
  /**
   * Draw public blocks for a site on another machine (0149). `host` is the name it is asked by, such as `draw.example.com`. `listen` is
   * the address it listens on, for the proxy in front of it that ends TLS. Default 127.0.0.1. Left out, nothing but this machine is answered.
   */
  readonly hosted?: { readonly host: string; readonly listen?: string };
  /** For tests: smaller limits. */
  readonly limits?: { readonly body?: number; readonly html?: number; readonly wait?: number; readonly waiting?: number; readonly bodyWait?: number; readonly blocksWait?: number; readonly perMinute?: number; readonly drawing?: number; readonly strangers?: number; readonly connections?: number };
}

export interface DrawService {
  readonly url: string;
  readonly port: number;
  close(): Promise<void>;
}

/** How an ask went, and what it was for, as the log says it: a page's or a composition's name, or a count. */
type Outcome = { readonly status: number; readonly page?: string; /** Not logged. */ readonly quiet?: true };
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

/** The host name a hosted service answers to, and the address it listens on. Said wrong, it does not start: it never falls back to another. */
function hostedAt({ host, listen = '127.0.0.1' }: { readonly host: string; readonly listen?: string }, key: string, followKey: string | undefined): { host: string; listen: string } {
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d+)?$/i.test(host)) throw new Error('A hosted service needs the host name it is asked by, such as: --hosted draw.example.com');
  if (isIP(listen) === 0) throw new Error('The address to listen on must be an IP address, such as: --listen 0.0.0.0');
  // The project's key changes the design. A site that only needs blocks drawn must never hold it.
  if (followKey !== undefined && sameKey(key, followKey)) throw new Error("The draw key must not be the project's key. Make another with: openssl rand -hex 32");
  return { host: host.toLowerCase(), listen };
}

/** Why a block's values are more than a hosted service takes, or nothing. It says no value back. Nesting has its own limit, held before this. */
function tooMuch(block: unknown): string | undefined {
  let count = 0;
  const visit = (value: unknown): string | undefined => {
    if ((count += 1) > HOSTED_VALUES.all) return `A block may hold at most ${HOSTED_VALUES.all} values.`;
    if (typeof value === 'string') return value.length > HOSTED_VALUES.text ? `A text may be at most ${HOSTED_VALUES.text} characters.` : undefined;
    if (typeof value !== 'object' || value === null) return undefined;
    if (Array.isArray(value) && value.length > HOSTED_VALUES.list) return `A list may be at most ${HOSTED_VALUES.list} long.`;
    for (const inner of Object.values(value)) {
      const why = visit(inner);
      if (why !== undefined) return why;
    }
    return undefined;
  };
  return visit(block);
}

/** Counts what was drawn in the last minute, for one key: the blocks, or the milliseconds they took. */
class Allowance {
  #taken: { readonly at: number; readonly count: number }[] = [];
  constructor(readonly most: number) {}

  /** Takes `count` from what is left, or takes nothing and says so. */
  take(count: number, now = Date.now()): boolean {
    if (this.#sum(now) + count > this.most) return false;
    this.add(count, now);
    return true;
  }

  /** Counts what was spent already, which is known only after it is. */
  add(count: number, now = Date.now()): void {
    this.#taken.push({ at: now, count });
  }

  /** Whether all of it is spent. */
  spent(now = Date.now()): boolean {
    return this.#sum(now) >= this.most;
  }

  #sum(now: number): number {
    this.#taken = this.#taken.filter(({ at }) => at > now - MINUTE);
    return this.#taken.reduce((sum, { count }) => sum + count, 0);
  }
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
  const hosted = options.hosted === undefined ? undefined : hostedAt(options.hosted, options.key, options.followKey);
  // The browser of such a site follows nothing, so a page drawn here from the registry's definition would not be the one it has.
  if (options.follow !== undefined && options.definition['fixed'] === true) throw new Error('This site is fixed at build time ("fixedAtBuild" in inregister.json, which is experimental), so its pages follow no registry. Take "fixedAtBuild" out and build again to follow one, which is the normal way, or start without --follow.');
  let definition = options.definition as unknown as DrawnDefinition;
  const usual = hosted === undefined ? { body: MAX_DRAW_BODY, html: MAX_DRAW_HTML, wait: DRAW_WAIT, waiting: MAX_DRAW_WAITING, answer: MAX_DRAW_HTML, memory: DRAW_MEMORY } : HOSTED_LIMITS;
  const { body: mostBody = usual.body, html: mostHtml = usual.html, wait = usual.wait, waiting: mostWaiting = usual.waiting, bodyWait = BODY_WAIT, blocksWait = BLOCKS_WAIT, perMinute = HOSTED_LIMITS.perMinute, drawing = HOSTED_LIMITS.drawing, strangers = HOSTED_LIMITS.strangers, connections = HOSTED_LIMITS.connections } = options.limits ?? {};
  const released = options.release === undefined ? {} : { release: options.release };
  const allowance = hosted === undefined ? undefined : new Allowance(perMinute);
  const drawingTime = hosted === undefined ? undefined : new Allowance(drawing);
  const knocks = hosted === undefined ? undefined : new RateWindow(strangers, MINUTE);
  const beside = hosted === undefined ? BESIDE : BESIDE_HOSTED;
  const log = plainLog(options.log ?? ((): void => undefined));
  const drawerFor = (held: Readonly<Record<string, unknown>>, timeout = wait): PageDrawer => new PageDrawer(options.drawerFile, options.drawerArgs ?? [], { timeout, silent: true, memory: usual.memory, most: mostHtml, held });
  const drawer = drawerFor({ definition: options.definition });
  /** The names of the pages last drawn, or of the compositions when hosted, newest last. Names only: nothing one was drawn with is kept. */
  const drawnLately = new Set<string>();
  const mostTried = hosted === undefined ? TRIED_PAGES : TRIED_BLOCKS;
  const drewLately = (name: string): void => {
    drawnLately.delete(name);
    drawnLately.add(name);
    for (const oldest of drawnLately) if (drawnLately.size > mostTried) drawnLately.delete(oldest);
  };

  const isPageOf = (source: DrawnDefinition, name: string): boolean => Object.hasOwn(source.entries, name) && source.entries[name]?.level === 'page';
  let trial: PageDrawer | undefined;
  /**
   * Draws pages from a new definition in a process of its own, so one that cannot be drawn never takes the place of one that can.
   * Each page lately drawn, that the new definition still has, must draw; with none, one page of it must. A definition with no page,
   * for a site whose pages are its own (0149), must draw one of its compositions. A hosted service draws compositions alone, so it tries
   * those, and one the definition in use cannot draw this way either says nothing of the new one. They are drawn with no
   * data, as a page is before its calls answer (0046). Gives why it is not taken, or nothing. A process that dies or runs out of
   * time says nothing about the definition, so the page is tried once more; the second time, `NOT_JUDGED` is given.
   */
  const whyNotDrawn = async (next: DrawnDefinition): Promise<string | typeof NOT_JUDGED | undefined> => {
    const pages = hosted === undefined ? Object.keys(next.entries).filter(name => isPageOf(next, name)) : [];
    const drawable = new Set(pages.length > 0 ? pages : blocksOf(next));
    const asked = [...drawnLately].filter(name => drawable.has(name));
    const names = asked.length > 0 ? asked : [...drawable].slice(0, TRIED_PAGES);
    const trialOf = (name: string): Record<string, unknown> => (pages.length > 0 ? { page: name } : { block: name, id: 'trial' });
    const drawsNow = (name: string): Promise<boolean> => inTurn(() => drawer.draw(trialOf(name))).then(() => true, () => false);
    trial = drawerFor({ definition: next }, wait * 2);
    const apart = trial;
    let again = true;
    const drawn = async (page: string): Promise<boolean | typeof NOT_JUDGED> => {
      try {
        await apart.draw(trialOf(page));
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
        if (!drew && asked.length > 0 && (hosted === undefined || (await drawsNow(name)))) return failed;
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

  /** The hash of each piece of a definition, worked out once for each one that is drawn from. */
  const hashes = new WeakMap<DrawnDefinition, ReadonlyMap<string, string>>();
  const hashesOf = (source: DrawnDefinition): ReadonlyMap<string, string> => {
    const known = hashes.get(source) ?? new Map(Object.entries(piecesOf(source as unknown as Record<string, unknown>)).map(([name, { hash }]) => [name, hash]));
    hashes.set(source, known);
    return known;
  };
  /** What a block is drawn from, by piece, as the registry's `index` names and hashes them. */
  const drawnFrom = (source: DrawnDefinition, block: GivenBlock, language: string | undefined): Record<string, string> =>
    Object.fromEntries(piecesOfBlock(source as unknown as WebDefinition, block, language).map(name => [name, hashesOf(source).get(name) ?? '']));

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
    // For the host's own check that it runs. It says nothing else, and is asked by whatever name and way the host likes.
    if (hosted !== undefined && request.url === '/health' && request.method === 'GET') {
      answer(response, 200, '{"ok":true}', 'application/json; charset=utf-8');
      return { status: 200, quiet: true };
    }
    /** Refuses an ask that has not shown the key. One address that goes on is told only that, and is not logged, so it cannot fill the log. It never holds back an ask with the key. */
    const turnAway: Refuse = (status, error, extra) =>
      knocks?.over(addressGroup(clientAddress(request, true))) === true ? { ...refuse(429, 'Too many asks without the key.', { 'retry-after': '60' }), quiet: true } : refuse(status, error, extra);
    const named = (request.headers.host ?? '').toLowerCase();
    if (hosted === undefined && !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(named)) return turnAway(403, 'This answers only its own machine.');
    if (hosted !== undefined && named !== hosted.host && named !== `${hosted.host}:443`) return turnAway(403, 'This does not answer to that name.');
    // The last entry is the one the proxy in front wrote. Any before it are the caller's.
    if (hosted !== undefined && String(request.headers['x-forwarded-proto'] ?? '').split(',').at(-1)?.trim().toLowerCase() !== 'https') return turnAway(403, 'This answers over https only.');
    // A browser says where a request came from, and a page's script cannot leave that out. No browser has a reason to ask here.
    if (request.headers.origin !== undefined || request.headers['sec-fetch-site'] !== undefined) return turnAway(403, 'This answers a server, never a browser.');
    const shown = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (shown === undefined || !sameKey(shown, options.key)) return turnAway(401, 'Send the key as "Authorization: Bearer <key>".', { 'www-authenticate': 'Bearer' });
    if (hosted !== undefined && request.headers.cookie !== undefined) return refuse(400, "Send no cookie. A visitor's request must never be passed on.");
    if (request.url === '/pieces') {
      if (request.method !== 'GET') return refuse(405, 'Use GET.', { allow: 'GET' });
      answer(response, 200, JSON.stringify({ ...released, pieces: Object.fromEntries([...hashesOf(definition)].filter(([name]) => OF_A_BLOCK.test(name))) }), 'application/json; charset=utf-8');
      return { status: 200 };
    }
    if (request.url !== '/draw' && request.url !== '/draw-blocks') return refuse(404, 'Drawing is at /draw, and at /draw-blocks for many blocks.');
    if (request.method !== 'POST') return refuse(405, 'Use POST.', { allow: 'POST' });
    if (!/^application\/json\s*(;|$)/i.test(request.headers['content-type'] ?? '')) return refuse(415, 'Send JSON, as application/json.');
    if (held > mostWaiting) return refuse(503, 'Too many pages are waiting.', { 'retry-after': '1' });
    held += 1;
    try {
      const asked = await readAsk(request, refuse);
      if ('refused' in asked) return asked.refused;
      if (request.url === '/draw-blocks') return await drawBlocks(asked.body, response, refuse);
      return await drawAsked(asked.body, response, refuse);
    } finally {
      held -= 1;
    }
  };

  /** The JSON object in the body, or how it was refused. */
  const readAsk = async (request: IncomingMessage, refuse: Refuse): Promise<{ readonly body: Record<string, unknown> } | { readonly refused: Outcome }> => {
    const refused = (status: number, error: string): { refused: Outcome } => ({ refused: refuse(status, error) });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'too-slow'>(done => {
      timer = setTimeout(() => done('too-slow'), bodyWait);
    });
    const text = await Promise.race([readLimited(request, mostBody), late]).finally(() => clearTimeout(timer));
    if (text === 'too-large') return refused(413, `The body may be at most ${mostBody} bytes.`);
    if (text === 'too-slow') return refused(408, 'The body took too long to arrive.');

    let asked: unknown;
    try {
      asked = JSON.parse(text.toString('utf8'));
    } catch {
      return refused(400, 'The body is not JSON.');
    }
    if (nestsPast(asked, MOST_NESTED)) return refused(400, `The body nests more than ${MOST_NESTED} deep.`);
    if (!isObject(asked)) return refused(400, 'The body must be a JSON object.');
    return { body: asked };
  };

  /** Why what was given does not fit `fields`, in words that say nothing of it back. */
  const unfit = (given: Record<string, unknown>, fields: Fields, what: string): string | undefined => {
    if (Object.keys(given).some(name => !Object.hasOwn(fields, name))) return `Only these may be given for ${what}: ${Object.keys(fields).join(', ')}.`;
    for (const [name, [says, fits]] of Object.entries(fields)) if (Object.hasOwn(given, name) && !fits(given[name])) return `"${name}" must be ${says}.`;
    const language = given['language'];
    if (typeof language === 'string' && !Object.hasOwn(definition.words, language)) return 'The definition has no such language.';
    if (hosted !== undefined && Object.hasOwn(fields, 'public') && !Object.hasOwn(given, 'public')) return 'Say "public": true, and only for content anyone may read.';
    return undefined;
  };

  /** Why one block is not drawn, held to its card. An atom, a page and a name that is not there are told apart by nobody. */
  const misfit = ({ block, props, text: words, slots }: Record<string, unknown>): { readonly status: number; readonly error: string } | undefined => {
    if (blockCard(definition as unknown as WebDefinition, block) === undefined) return { status: 404, error: 'The definition has no such composition.' };
    const more = hosted === undefined ? undefined : tooMuch([props, words, slots]);
    if (more !== undefined) return { status: 400, error: more };
    const problems = blockProblems(definition as unknown as WebDefinition, { block, ...(props === undefined ? {} : { props }), ...(words === undefined ? {} : { text: words }), ...(slots === undefined ? {} : { slots }) });
    if (problems.length === 0) return undefined;
    // Each says where on the card, and never what was sent.
    return { status: 400, error: `The block does not fit its card: ${problems.slice(0, NAMED_PROBLEMS).map(({ at, problem }) => `${at === '' ? 'the block' : at} ${problem}`).join('; ')}.` };
  };

  /** Draws one page or block, in its turn. Why a drawing failed can quote what it was given, so it is said nowhere. A caller that has gone away is not drawn for. */
  const drawOne = async (asked: Record<string, unknown>, response: ServerResponse, what: 'page' | 'block'): Promise<{ readonly html: string; readonly source: DrawnDefinition } | { readonly status: number; readonly error: string }> => {
    try {
      const { public: _said, ...options } = asked;
      // Read as it is handed over. Should a newer one be taken before it is drawn, the hashes said are the older ones, so the site asks again. Never the other way round.
      let source = definition;
      const html = await inTurn(async () => {
        source = definition;
        if (response.destroyed) return undefined;
        if (drawingTime?.spent() === true) return SPENT;
        const start = performance.now();
        return drawer.draw(options).finally(() => drawingTime?.add(performance.now() - start));
      });
      if (html === undefined) return { status: 499, error: '' };
      if (html === SPENT) return { status: 429, error: `At most ${drawing / 1000} seconds are spent drawing in a minute.` };
      if (hosted !== undefined) drewLately(asked['block'] as string);
      return { html, source };
    } catch (problem) {
      if (problem instanceof DrawTooLarge) return { status: 500, error: `The ${what} came to more than ${mostHtml} bytes.` };
      return problem instanceof DrawTooLong ? { status: 504, error: `The ${what} took too long to draw.` } : { status: 500, error: `The ${what} could not be drawn.` };
    }
  };
  const AGAIN_IN_A_MINUTE = { 'retry-after': '60' };
  const tooMany = (refuse: Refuse): Outcome => refuse(429, `At most ${perMinute} blocks are drawn in a minute.`, AGAIN_IN_A_MINUTE);

  const drawAsked = async (asked: Record<string, unknown>, response: ServerResponse, refuse: Refuse): Promise<Outcome> => {
    // A hosted service has no way to ask for a page, so it says what a block takes.
    const forBlock = hosted !== undefined || Object.hasOwn(asked, 'block');
    const wrong = unfit(asked, forBlock ? { ...BLOCK_OPTIONS, ...beside } : OPTIONS, forBlock ? 'a block' : 'a page');
    if (wrong !== undefined) return refuse(400, wrong);
    const name = asked[forBlock ? 'block' : 'page'];
    if (!forBlock && (typeof name !== 'string' || !isPageOf(definition, name))) return refuse(404, 'The definition has no such page.');
    if (forBlock && !Object.hasOwn(asked, 'id')) return refuse(400, 'A block needs an "id" of its own on its page.');
    const bad = forBlock ? misfit(asked) : undefined;
    // Its name is logged once it is known to be one of the definition's, and only on the site's own machine. Nothing else of a request ever is.
    const page = hosted !== undefined ? '1 block' : bad?.status === 404 ? undefined : (name as string);
    const said = (outcome: Outcome): Outcome => (page === undefined ? outcome : { ...outcome, page });
    if (bad !== undefined) return said(refuse(bad.status, bad.error));
    if (allowance?.take(1) === false) return said(tooMany(refuse));

    const drawn = await drawOne(asked, response, forBlock ? 'block' : 'page');
    if (!('html' in drawn)) return said(drawn.status === 499 ? { status: 499 } : refuse(drawn.status, drawn.error, drawn.status === 429 ? AGAIN_IN_A_MINUTE : {}));
    answer(response, 200, drawn.html, 'text/html; charset=utf-8');
    // Beside the site, a block that a new definition can no longer draw is refused when it is next asked for. The site has its saved HTML.
    if (!forBlock) drewLately(name as string);
    return said({ status: 200 });
  };

  /** Draws many blocks, such as those of one post or of many. One that cannot be drawn says so in its own place, and the others are drawn. */
  const drawBlocks = async (asked: Record<string, unknown>, response: ServerResponse, refuse: Refuse): Promise<Outcome> => {
    const wrong = unfit(asked, { ...LISTED, ...beside }, 'many blocks');
    if (wrong !== undefined) return refuse(400, wrong);
    const { blocks, ...shared } = asked as { blocks?: Record<string, unknown>[] };
    if (blocks === undefined) return refuse(400, 'Give "blocks", a list of blocks.');
    if (blocks.length > MAX_BLOCKS) return refuse(400, `At most ${MAX_BLOCKS} blocks are drawn for one ask.`);
    for (const [index, one] of blocks.entries()) {
      const why = unfit(one, BLOCK_OPTIONS, 'a block in the list') ?? (Object.hasOwn(one, 'id') ? undefined : 'A block needs an "id" of its own on its page.');
      if (why !== undefined) return refuse(400, `blocks[${index}]: ${why}`);
    }
    // Two of one id would share every id inside them, whichever posts they are for.
    if (new Set(blocks.map(one => one['id'])).size < blocks.length) return refuse(400, 'Each block needs an "id" of its own in the ask.');
    const page = `${blocks.length} ${blocks.length === 1 ? 'block' : 'blocks'}`;
    if (allowance?.take(blocks.length) === false) return { ...tooMany(refuse), page };

    const until = Date.now() + blocksWait;
    let bytes = 0;
    const language = asked['language'] as string | undefined;
    const answers: ({ readonly id: unknown; readonly html: string; readonly pieces: Readonly<Record<string, string>> } | { readonly id: unknown; readonly status: number; readonly error: string })[] = [];
    for (const one of blocks) {
      const { id } = one;
      if (response.destroyed) return { status: 499, page };
      const drawn =
        misfit(one) ??
        (Date.now() > until
          ? { status: 504, error: 'The ask ran out of time before this block. Ask for it again.' }
          : bytes > usual.answer
            ? { status: 507, error: 'The answer is full. Ask for this block again.' }
            : await drawOne({ ...shared, ...one }, response, 'block'));
      if ('html' in drawn) {
        bytes += Buffer.byteLength(drawn.html);
        answers.push({ id, html: drawn.html, pieces: drawnFrom(drawn.source, one as unknown as GivenBlock, language) });
      } else answers.push({ id, ...drawn });
    }
    if (response.destroyed) return { status: 499, page };
    answer(response, 200, JSON.stringify({ ...released, blocks: answers }), 'application/json; charset=utf-8');
    return { status: 200, page };
  };

  // From another machine, headers that never end are let go of sooner than Node does by itself.
  const server = createServer(hosted === undefined ? {} : { headersTimeout: bodyWait, requestTimeout: 2 * bodyWait, connectionsCheckingInterval: 5_000 }, (request, response) => {
    const start = Date.now();
    handle(request, response).then(
      ({ status, page, quiet }) => (quiet === true ? undefined : log(`draw: ${page ?? '-'} ${status} ${Date.now() - start}ms`)),
      () => {
        log(`draw: - 400 ${Date.now() - start}ms`);
        response.destroy();
      },
    );
  });
  // Someone with no key can hold a connection open for as long as its headers may take. Past this many, a new one is let go at once.
  if (hosted !== undefined) server.maxConnections = connections;
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 0, hosted?.listen ?? '127.0.0.1', resolve);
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
    url: `http://${hosted === undefined ? '127.0.0.1' : isIP(hosted.listen) === 6 ? `[${hosted.listen}]` : hosted.listen}:${port}`,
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

/** How long a registry may take to answer with its definition at start. A small host may have to wake first. */
const FIRST_DEFINITION_WAIT = 60_000;
/** The most a registry's answer may weigh, in bytes. */
const MOST_DEFINITION = 32 * 1024 * 1024;

/** The definition a registry has now, for a service that is started with no file of its own. What it throws never names the key. */
async function definitionAt(registry: string, key: string | undefined): Promise<Record<string, unknown>> {
  checkRegistry(registry);
  let answered: Response;
  let text: string;
  try {
    // A redirect is not followed: the key goes to the address that was given and nowhere else.
    answered = await fetch(`${registry.replace(/\/+$/, '')}/state/definition`, { redirect: 'manual', signal: AbortSignal.timeout(FIRST_DEFINITION_WAIT), headers: key === undefined ? {} : { authorization: `Bearer ${key}` } });
    if (Number(answered.headers.get('content-length') ?? 0) > MOST_DEFINITION) throw new Error('too large');
    text = await answered.text();
  } catch {
    throw new Error('The registry could not be asked for its definition.');
  }
  if (!answered.ok) throw new Error(`The registry answered ${answered.status} to the ask for its definition.${[401, 403, 404].includes(answered.status) ? ' A project on a hosted registry needs its address, with /p/ and its name, and INREGISTER_PROJECT_KEY.' : ''}`);
  try {
    const { value } = JSON.parse(text) as { value?: unknown };
    const definition: unknown = typeof value === 'string' ? JSON.parse(value) : value;
    if (isObject(definition)) return definition;
  } catch {
    // Said below.
  }
  throw new Error('The registry did not answer with a definition.');
}

/** One line of `inregister draw --check`. A `note` is something to know, and stops nothing. */
export interface HostedFinding {
  readonly is: 'ok' | 'wrong' | 'note';
  readonly says: string;
}

/** Whether a hosted service with these settings is safe to go live. It says nothing of any key but whether it will do. */
export async function checkHostedDraw(settings: { readonly host: string; readonly listen?: string; readonly key: string; readonly follow?: string; readonly followKey?: string; readonly read: () => Promise<Record<string, unknown>> }): Promise<HostedFinding[]> {
  const { host, listen = '127.0.0.1', key, follow, followKey, read } = settings;
  const found: HostedFinding[] = [];
  const say = (is: HostedFinding['is'], says: string): void => void found.push({ is, says });
  const holds = (fits: () => unknown): string | undefined => {
    try {
      fits();
      return undefined;
    } catch (problem) {
      return problem instanceof Error ? problem.message : String(problem);
    }
  };
  // The keys are held against each other below, so each problem has a line of its own.
  const name = holds(() => hostedAt({ host, listen }, key, undefined));
  if (name !== undefined) say('wrong', name);
  else if (/^localhost(:|$)/i.test(host) || isIP(host) !== 0) say('note', `It answers to "${host}", which is for a trial on this machine. A site elsewhere needs a name of its own.`);
  else say('ok', `It answers to "${host}" and to no other name.`);
  say('ok', 'It answers only what its proxy got over https. The proxy must set X-Forwarded-Proto itself.');
  if (name === undefined && !/^(?:127\.|::1$)/.test(listen)) say('note', `It listens on ${listen}, so other machines can reach its port. Let only the proxy reach it.`);

  if (key === '') say('wrong', 'INREGISTER_DRAW_KEY is not set. Make one with: openssl rand -hex 32');
  else if (key.length < LEAST_DRAW_KEY) say('wrong', `INREGISTER_DRAW_KEY needs at least ${LEAST_DRAW_KEY} characters. Make one with: openssl rand -hex 32`);
  else if (new Set(key).size < LEAST_DIFFERENT) say('wrong', 'INREGISTER_DRAW_KEY repeats a few characters, so it can be guessed. Make one with: openssl rand -hex 32');
  else say('ok', 'The draw key is set and long enough.');
  if (followKey !== undefined) {
    if (key !== '' && sameKey(key, followKey)) say('wrong', "INREGISTER_DRAW_KEY is the project's key, which can change the design. Make another with: openssl rand -hex 32");
    else say('ok', "The draw key is not the project's key.");
    say('note', "INREGISTER_PROJECT_KEY is on this machine, and it can change the design. Keep it as safe as the registry's own settings.");
  }

  const registry = follow === undefined ? undefined : holds(() => checkRegistry(follow));
  if (registry !== undefined) say('wrong', registry);
  else {
    if (follow === undefined) say('note', 'No registry is followed, so a change to the design needs a new definition file and a restart.');
    else say('ok', 'It follows its registry over a safe address.');
    try {
      const definition = await read();
      const why = whyNotDrawable(definition);
      const blocks = why === undefined ? blocksOf(definition as unknown as DrawnDefinition).length : 0;
      if (why !== undefined) say('wrong', `The definition cannot be drawn: ${logLine(why)}`);
      else if (blocks === 0) say('wrong', 'The definition has no composition, so there is nothing to draw.');
      else say('ok', `The definition can be read. It has ${blocks} ${blocks === 1 ? 'composition' : 'compositions'}.`);
    } catch (problem) {
      say('wrong', problem instanceof Error ? logLine(problem.message) : 'The definition could not be read.');
    }
  }
  const { body, html, wait, perMinute, drawing, connections } = HOSTED_LIMITS;
  say('ok', `Limits: a body of ${body / 1024} KB, a block of ${html / 1024 / 1024} MB of HTML drawn in ${wait / 1000} seconds, ${perMinute} blocks and ${drawing / 1000} seconds of drawing in a minute, ${connections} connections.`);
  return found;
}

/** `inregister draw`: runs until it is stopped. With `--check` it says whether a hosted service is safe to start, and ends. */
export async function runDraw(args: readonly string[], parts: Pick<DrawServiceOptions, 'drawerFile' | 'drawerArgs' | 'release'>): Promise<number> {
  const given: Record<string, string | undefined> = {};
  const rest: string[] = [];
  let checks = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? '';
    if (arg === '--check') {
      checks = true;
      continue;
    }
    if (['--port', '--follow', '--hosted', '--listen'].includes(arg)) given[arg] = args[(index += 1)] ?? '';
    else rest.push(arg);
  }
  const [file] = rest;
  // A check opens no port.
  const port = Number(given['--port'] || (checks ? 0 : Number.NaN));
  const { '--follow': follow, '--hosted': host, '--listen': listen } = given;
  // With no file, the definition is read from the registry that is followed.
  if ((file === undefined && !follow) || rest.length > 1 || file?.startsWith('--') === true || (checks && host === undefined) || !Number.isInteger(port) || port < 0 || port > 65535 || (listen !== undefined && host === undefined)) throw new Error(`Use: ${DRAW_USAGE}`);
  const key = process.env['INREGISTER_DRAW_KEY'] ?? '';
  if (key === '' && !checks) throw new Error('Set INREGISTER_DRAW_KEY to a key of your own, and give your server the same one. Make one with: openssl rand -hex 32');
  // Taken out of the environment once read, so nothing started from here is given it.
  delete process.env['INREGISTER_DRAW_KEY'];
  // For a project on a hosted registry. A shared registry asks for none. Handed over with or without --follow, so it is always held against the draw key.
  const followKey = process.env['INREGISTER_PROJECT_KEY'] ?? '';
  delete process.env['INREGISTER_PROJECT_KEY'];
  const read = async (): Promise<Record<string, unknown>> => {
    if (file === undefined) return definitionAt(follow ?? '', followKey === '' ? undefined : followKey);
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      throw new Error(`There is no file ${file} to read the definition from.`);
    }
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new Error(`${file} is not JSON. Give the web/definition.json that generate writes.`);
    }
  };
  if (checks && host !== undefined) {
    const found = await checkHostedDraw({ host, key, read, ...(listen === undefined ? {} : { listen }), ...(follow === undefined ? {} : { follow }), ...(followKey === '' ? {} : { followKey }) });
    for (const { is, says } of found) console.log(`${is.padEnd(5)}  ${says}`);
    const wrong = found.filter(({ is }) => is === 'wrong').length;
    console.log(wrong === 0 ? 'Safe to go live.' : `Not safe to go live: ${wrong} to put right.`);
    return wrong === 0 ? 0 : 1;
  }
  const service = await startDrawService({ ...parts, definition: await read(), key, port, ...(host === undefined ? {} : { hosted: { host, ...(listen === undefined ? {} : { listen }) } }), ...(follow === undefined ? {} : { follow }), ...(followKey === '' ? {} : { followKey }), log: line => console.error(line) });
  const drawnAt = host === undefined ? `Pages are drawn at ${service.url}/draw, for this machine only.` : `Public blocks are drawn at https://${host}/draw and https://${host}/draw-blocks. It listens at ${service.url}, for a proxy in front of it that ends TLS.`;
  console.error(`${drawnAt}${follow === undefined ? ' No registry is followed (--follow), so a change needs a new build and a restart.' : ''}`);
  return new Promise(resolve => {
    const stop = (): void => void service.close().then(() => resolve(0));
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}
