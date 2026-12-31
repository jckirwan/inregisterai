/**
 * The live side of the registry: pages as HTML5, the resolved stylesheet, and a web socket that tells subscribers
 * when either has changed.
 *
 * Everything served is a piece of state with a key of its own:
 *
 *   stylesheet                 the blocks' stylesheet and every brand's settings, as one CSS text
 *   wordpress                  the list of the `wordpress` target's files, each with its hash (0189)
 *   brands                     every brand's settings alone, for a site that already has the blocks' stylesheet
 *   brands:index               the parts of `brands`, in order, each with its hash (0135)
 *   brands:part:<name>         one part with its hash. A change to one brand changes its own part and the closing mark
 *   definition                 the definition as the web runtime takes it, as JSON, for a site to draw its own pages from
 *   plan                       which owner of state each name belongs to, who is always active, and what each page activates
 *   index                      every piece of the definition with its hash, and the salt: what a site follows (0124)
 *   def:<piece>                one piece of the definition with its hash (see pieces.ts in packages/definition)
 *   page:<name>:<language>     one page, drawn to HTML
 *   page:<name>:<language>:<region>   the same, written for one of the definition's regions
 *   changed:<call>[:<hash>]    `<count>:<tag>`: how many signals the backend has sent for a call or one entry of it, and a tag
 *                              for the greatest version they gave (0148). `0` before the first. Never the data or the version.
 *                              On `changed:<call>:any`, a tag only for the whole call, and nothing about any one entry
 *
 * It also stands in for the backend. A definition may keep a canned answer for each of its calls, in
 * `contract/mock/<call name>.json`. Those are served at `/backend/<the call's own path>`, so a site's demo pages have
 * something to call, and they are what a page that needs data is drawn with here.
 *
 * A key is worked out when it is first asked for. After every accepted change to the registry, each key in use is
 * worked out again. If its value changed, its version goes up and it is sent to everyone subscribed to it.
 *
 * By default this is a service for one machine. It listens on the loopback address only, and turns away a request that
 * names another host or comes from a page on another site.
 *
 * Where the registry's owner asked for it, a visitor may also try a brand colour, at `/try/brand` (see trial.ts). Off by
 * default.
 *
 * With `public` it is a hosted service. Anyone may read: pages, the stylesheet, the web socket, and the looking tools
 * of the MCP server. Changing anything needs a sign-in (see auth.ts) or the write key, either sent as
 * `Authorization: Bearer <token or key>`. With neither set up, nothing can be changed at all.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
import { extname } from 'node:path';
import { createMcpHandler } from '@modelcontextprotocol/server';
import type { McpServer } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { BRAND_PART_PREFIX, BRANDS_INDEX_KEY } from '@inregister/definition/pieces';
import { ASSET_FILE, assetMime, changedKey, entryHash, INDEX_KEY, MAX_BY_VALUE, PIECE_PREFIX, piecesOf, planOf, ownValue, MOST_NESTED, nestsPast, withScreens } from '@inregister/definition';
import { signalValue, versionTag } from '@inregister/definition/plan';
import type { Definition, Piece } from '@inregister/definition';
import type { Problem } from '../../check/src/index.ts';
import { BRAND_PART_JOIN, brandStylesheet, brandStylesheetParts, ownerChunkAddress, ownerCode, webBundle } from '../../generate/src/web.ts';
import { ownerHeadTags } from '../../web/src/server/owner-links.ts';
import { fontHeadTags } from '../../web/src/server/font-links.ts';
import type { WebFonts } from '../../web/src/definition.ts';
import type { Auth } from './auth.ts';
import { readLimited } from './body.ts';
import { plainLog } from './log-line.ts';
import { createRegistryGateway } from './gateway.ts';
import { RateWindow, addressGroup, clientAddress } from './rate.ts';
import { MAX_ASSET_BYTES } from './registry.ts';
import { contentProblems } from './guard.ts';
import { answerWordpress, WORDPRESS_KEY, wordpressServed } from './wordpress-files.ts';
import type { ServedFiles } from './wordpress-files.ts';
import { createTrial } from './trial.ts';
import type { TrialOptions } from './trial.ts';
import type { SealedRecord } from './sealed.ts';
import type { Registry } from './registry.ts';

export interface LiveOptions {
  /** The port to listen on. 0, the default, takes any free port. */
  readonly port?: number;
  /** Draws a page to HTML. The options are the web target's server drawer's. */
  readonly draw: (options: Readonly<Record<string, unknown>>) => Promise<string>;
  /** The blocks' stylesheet, with no brand in it. Asked for again after every change to the registry. */
  readonly blocksCss: () => string | Promise<string>;
  /** Where to say what happens: connections opening and closing, and things that went wrong. */
  readonly log?: (line: string) => void;
  /**
   * Makes this a hosted service: it listens on every address and answers for the host names given.
   * `writeKey` is what a caller must show to change anything. Left out, nothing can be changed.
   */
  readonly public?: {
    readonly hosts: readonly string[];
    readonly writeKey?: string;
    /** The SHA-256 of a write key, in hex, so the key itself is never kept. A project's key is held this way. */
    readonly writeKeyHash?: string;
    readonly auth?: Auth;
    /** GitHub logins (`login` or `login:id`) that may change state/tiers.json. Read on every request. Each must also be a writer. */
    readonly maintainers?: () => readonly string[];
    /** The backend's own key, from `INREGISTER_BACKEND_KEY`. It can do one thing: say a call's data changed at `POST /changed`. */
    readonly backendKey?: string;
    /**
     * Only for a project: which of its named owners the front door let this request in as (record 0058). It is read from
     * the request object, never from a header, so a caller cannot claim it. An owner passes the owner rules here.
     */
    readonly owner?: (request: IncomingMessage) => { readonly login: string; readonly id: number } | undefined;
  };
  /** Where the gateway's tokens are kept past a restart, sealed (record 0136). Left out, they are held in memory only. */
  readonly gatewayTokens?: SealedRecord;
  /** The brand and settings a visitor may try (see trial.ts). Left out, `/try/brand` answers 404. */
  readonly trial?: TrialOptions;
  /** Do not listen. The caller routes requests to `handle` and upgrades to `upgrade`, as the projects of a hosted registry are. */
  readonly attach?: boolean;
  /** A proxy in front adds the caller's address as the last `X-Forwarded-For` entry. Used to tell sockets of one client from another. Default off. */
  readonly behindProxy?: boolean;
  /** The path this registry is reached under when it is attached, such as `/p/acme`. Said in addresses it gives out. */
  readonly urlPrefix?: string;
  /** Asked first for every request, after the host is checked. Answer it and return true to stop there. */
  readonly before?: (request: IncomingMessage, response: ServerResponse) => Promise<boolean>;
  /** Asked first for every web socket upgrade. Return true when it took the upgrade. */
  readonly beforeUpgrade?: (request: IncomingMessage, socket: Duplex, head: Buffer) => boolean;
  /** Whether accepted changes are being saved somewhere that outlasts this machine. Said by `/health`. */
  readonly saved?: boolean;
  /** The release of the product this registry runs, such as 0.11.0. Said by `/health`, so a caller can tell which blocks it has. */
  readonly release?: string;
  /** The commit this registry was built from, when the host says it (Render sets RENDER_GIT_COMMIT). Said by `/health`, so a deploy can wait for it. */
  readonly commit?: string;
  /**
   * The salt for entry hashes. Each registry has its own; `/live` gives it to sites with the plan. Left out, a new one is
   * made each time the registry starts, and sites take it up with the plan when they connect again.
   */
  readonly signalSalt?: string;
  /** The most `changed:` keys whose signal count is kept. Default 10000. */
  readonly maxSignalCounts?: number;
  /** The most a font file uploaded to `PUT /assets/files` may be, in bytes. Default 2 MB. Bytes are counted as they arrive, and the upload is refused as soon as it goes over. */
  readonly maxAssetBytes?: number;
  /** Builds the MCP server for one request, served at `/mcp`. `write` is false for a caller who may only look. `signIn` is true when a caller can sign in or show a key, so `register` is listed even to one who has not. `who` is the signed-in login, or "write-key". */
  readonly mcp?: (context: { readonly write: boolean; readonly signIn: boolean; readonly url: string; readonly who?: string; readonly maintainer?: boolean }) => McpServer;
}

/** Is this account on a list of `login:id` entries? Both the login and the account number must match. An entry with no number matches no one, so a renamed or reused login gets nothing. */
export function mayMaintain(entries: readonly string[], login: string, id: number): boolean {
  return entries.some(entry => {
    const [name, wanted, extra] = entry.trim().toLowerCase().split(':');
    return extra === undefined && name === login.toLowerCase() && wanted === String(id);
  });
}

/** The value of a `brands:part:<name>` key, as JSON. */
interface BrandPiece {
  readonly hash: string;
  readonly value: string;
}

export interface StateValue {
  readonly key: string;
  /** Goes up by one each time the value changes. */
  readonly version: number;
  readonly value: string;
}

export interface Live {
  /** Answers one request. Only for an attached registry. */
  readonly handle?: (request: IncomingMessage, response: ServerResponse) => Promise<void>;
  /** Takes one web socket upgrade. Only for an attached registry. */
  readonly upgrade?: (request: IncomingMessage, socket: Duplex, head: Buffer) => void;
  /** Closes every open web socket, so a caller who held one must connect again. */
  dropSubscribers(): void;
  readonly port: number;
  readonly url: string;
  /** The current value of a key, worked out now if it has not been asked for before. `undefined` for a key that names nothing. */
  state(key: string): Promise<StateValue | undefined>;
  /**
   * Content for a page whose content comes from a content system. Kept in memory, for previews. It gets the check a
   * `register` of the same content would get: what is wrong is answered, and then nothing changes.
   */
  setContent(page: string, content: unknown): Promise<readonly Problem[]>;
  /** How many open sockets follow a key. For checks. */
  watching(key: string): number;
  /** How many `changed:` keys are held, each for a socket that follows it. */
  heldChanged(): number;
  close(): Promise<void>;
}

/** The version of the messages on the web socket. The first field of every message. */
export const PROTOCOL = 1;
const HEARTBEAT = 30_000;
/** A subscriber that has this much waiting to be sent is too slow to keep. */
const MAX_WAITING = 4 * 1024 * 1024;
const MAX_MESSAGE = 64 * 1024;
const MAX_KEYS = 64;
/** The most `changed:` keys the service holds at once, each kept only while a socket follows it. A key no socket follows is let go first; when every key is followed, a new follow is refused. */
const MAX_HELD_CHANGED = 1000;
/** The most `changed:` keys whose signal count the service keeps. Held keys always keep theirs; past this, the oldest of the rest is let go. */
const MAX_SIGNAL_COUNTS = 10_000;
/** The most `changed:` keys the sockets of one client address (an IPv6 /64 counts as one) may follow together: a fiftieth of the pool, so filling the pool takes at least 50 address groups. */
const MAX_CHANGED_PER_ADDRESS = MAX_HELD_CHANGED / 50;
/** The most new `changed:` follows one client address may start in a minute. */
const CHANGED_FOLLOW_RATE = 600;
const MAX_BODY = 2 * 1024 * 1024;
const CHANGED_BODY = 8 * 1024;
const CHANGED_ITEMS = 50;
const CHANGED_RATE = 120;
const CHANGED_JOIN = 250;
/** App-defined close codes. */
const CLOSE_TOO_SLOW = 4001;
const CLOSE_BAD_MESSAGE = 4002;

const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
/**
 * A page's own `<title>` (WCAG 2.4.2): the words of its first rank 1 heading, then the site's name.
 * A page with no heading is named by its purpose.
 */
const titleOf = (html: string, purpose: string, site: string): string => {
  const found = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
  const heading = found
    ?.replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_all, code: string) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[⁠​﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return heading === undefined || heading === '' ? purpose : `${heading} | ${site}`;
};
/** The name of a stored asset file: the SHA-256 of its bytes in lower case hex, then its type. Nothing else is ever looked up on disk. */
const ASSET_FILE_NAME = ASSET_FILE;
const local = (host: string | undefined): boolean => host !== undefined && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
const hostName = (host: string | undefined): string => (host ?? '').replace(/:\d+$/, '').toLowerCase();

/** True when two texts are the same, taking the same time whether or not they are. */
export function sameKey(given: string, wanted: string): boolean {
  const one = Buffer.from(given);
  const two = Buffer.from(wanted);
  return one.length === two.length && timingSafeEqual(one, two);
}
const localOrigin = (origin: string | undefined): boolean => origin === undefined || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

/**
 * What the generator is told about where this registry lives. When the service knows its public address (its first
 * host name), font addresses are written absolute to that origin, so a site that does not proxy `/assets/files/` still
 * loads its fonts from the registry. With no host (only this machine is answered), nothing: addresses stay relative.
 * Every `brandStylesheet` and `webBundle` call takes these options.
 */
export function generatorOptionsFor(hosts: readonly string[]): { fontBase?: string } {
  const host = hosts.map(item => item.trim()).find(item => item !== '');
  return host === undefined ? {} : { fontBase: `https://${host.toLowerCase()}` };
}

/** The definition as the web target's drawer takes it: the same function the build uses for `web/definition.json`. */
const webDefinition = webBundle;

/**
 * The script a served page carries. It subscribes to the page and the stylesheet and puts each new value in place.
 * It reconnects by itself, waiting longer each time, with some chance in the wait so many pages do not return at once.
 */
function liveScript(pageKey: string): string {
  return `(() => {
  const keys = ['stylesheet', ${JSON.stringify(pageKey)}];
  let wait = 500;
  const connect = () => {
    const socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/live');
    socket.addEventListener('open', () => { wait = 500; socket.send(JSON.stringify({ v: ${PROTOCOL}, type: 'subscribe', keys })); });
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.v !== ${PROTOCOL} || message.type !== 'state') return;
      if (message.key === 'stylesheet') document.getElementById('ir-stylesheet').textContent = message.value;
      else document.getElementById('ir-page').innerHTML = message.value;
      document.documentElement.dataset.irVersion = message.key + '@' + message.version;
    });
    socket.addEventListener('close', () => { setTimeout(connect, wait + Math.random() * wait); wait = Math.min(wait * 2, 15000); });
  };
  connect();
})();`;
}

/** Starts the live side of a registry. */
export async function startLive(registry: Registry, options: LiveOptions): Promise<Live> {
  const log = plainLog(options.log ?? ((): void => undefined));
  const states = new Map<string, StateValue>();
  const subscribers = new Map<string, Set<WebSocket>>();
  /** The `changed:` keys held in `states`. A key is held only while a socket follows it. */
  const heldChanged = new Set<string>();
  /** Content handed in for a page, with what the check said of it against one definition. */
  const handedIn = new Map<string, { readonly content: unknown; definition: Definition; problems: readonly Problem[] }>();
  /** The handed-in content of a page, checked again when the definition has changed. Throws rather than draw what now fails. */
  const handedContent = (page: string): { readonly content?: unknown } => {
    const held = handedIn.get(page);
    // A page that no longer takes content is drawn without it.
    if (held === undefined || pageCard(page)?.contentKey === undefined) return {};
    if (held.definition !== registry.definition) {
      held.problems = contentProblems(registry.definition, page, held.content);
      held.definition = registry.definition;
    }
    const [first] = held.problems;
    if (first !== undefined) throw new Error(`the content handed in for "${page}" now fails the check: ${first.code}: ${first.message} Hand it in again.`);
    return { content: held.content };
  };
  const trial = options.trial === undefined ? undefined : createTrial(registry, options.trial, options.behindProxy === true);
  // The registry's own gateway, for site tokens only (0060). Its tokens are this registry's: a project has its own.
  const gateway = createRegistryGateway({ definition: () => registry.definition, behindProxy: options.behindProxy === true, log, ...(options.gatewayTokens === undefined ? {} : { kept: options.gatewayTokens }) });
  if (options.gatewayTokens !== undefined) await gateway.open();
  const hosted = options.public;
  const hosts = (hosted?.hosts ?? []).map(host => host.toLowerCase());
  // Font addresses point at this registry's own origin when it knows it, so a site that does not proxy still loads them.
  const generatorOptions = generatorOptionsFor(hosts);

  /** May this request be answered at all? Locally: this machine only. Hosted: the host names it was given. */
  const allowed = (request: IncomingMessage): boolean => {
    if (hosted === undefined) return local(request.headers.host) && localOrigin(request.headers.origin);
    return local(request.headers.host) || hosts.includes(hostName(request.headers.host));
  };
  /**
   * Who is this request? Locally: a writer. Hosted: a writer with the write key or a sign-in token, anonymous with no
   * Authorization header, and `bad` for a bearer that is neither (or a header that is not a bearer at all).
   */
  const identify = (request: IncomingMessage): { kind: 'anonymous' | 'bad' } | { kind: 'writer'; who: string; id?: number; owner?: true } => {
    if (hosted === undefined) return { kind: 'writer', who: 'local' };
    // A project's named owner, as its front door let them in. Asked first: the front door also puts the project's inner key in the header.
    const owner = hosted.owner?.(request);
    if (owner !== undefined) return { kind: 'writer', who: owner.login, id: owner.id, owner: true };
    const header = request.headers.authorization;
    if (header === undefined) return { kind: 'anonymous' };
    const shown = /^Bearer (.+)$/.exec(header)?.[1];
    if (shown === undefined) return { kind: 'bad' };
    if (hosted.writeKey !== undefined && hosted.writeKey !== '' && sameKey(shown, hosted.writeKey)) return { kind: 'writer', who: 'write-key' };
    if (hosted.writeKeyHash !== undefined && hosted.writeKeyHash !== '' && sameKey(createHash('sha256').update(shown).digest('hex'), hosted.writeKeyHash)) return { kind: 'writer', who: 'write-key' };
    const signedIn = hosted.auth?.whoIsWithId(shown);
    return signedIn === undefined ? { kind: 'bad' } : { kind: 'writer', who: signedIn.login, id: signedIn.id };
  };
  /**
   * May this writer change the tiers file? A registry on one machine has one user, who is the maintainer. Hosted, only a
   * signed-in login on the maintainers list is: the write key, a writer who is not listed, and an empty list are not.
   */
  const isMaintainer = (who: string, id?: number): boolean => {
    if (hosted === undefined) return true;
    // The write key is no one in particular, so it can never be the maintainer.
    if (who === 'write-key' || id === undefined) return false;
    return mayMaintain(hosted.maintainers?.() ?? [], who, id);
  };
  /** Can anyone sign in or show a key here? When no, a hosted registry is read-only and nothing is worth challenging. */
  const canWrite = hosted !== undefined && (hosted.auth !== undefined || (hosted.writeKey !== undefined && hosted.writeKey !== '') || (hosted.writeKeyHash !== undefined && hosted.writeKeyHash !== ''));
  /** The 401 that tells a tool how to sign in, per the MCP authorization spec. */
  const challenge = (response: ServerResponse, invalid: boolean): void => {
    const parts = [...(invalid ? ['error="invalid_token"'] : []), ...(hosted?.auth === undefined ? [] : [`resource_metadata="${hosted.auth.resourceMetadataUrl}"`])];
    response.writeHead(401, { 'www-authenticate': `Bearer${parts.length === 0 ? '' : ` ${parts.join(', ')}`}`, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'www-authenticate' });
    response.end(JSON.stringify(invalid ? { error: 'invalid_token', error_description: 'That is not the write key.' } : { error: 'unauthorized', error_description: 'Sign in to change the registry.' }));
  };
  /** Does this JSON-RPC body call the register tool? A batch is looked through. */
  const callsRegister = (body: unknown): boolean => (Array.isArray(body) ? body : [body]).some(message => typeof message === 'object' && message !== null && (message as { method?: unknown }).method === 'tools/call' && (message as { params?: { name?: unknown } }).params?.name === 'register');

  const pageCard = (name: string): { purpose: string; contentKey: string | undefined } | undefined => {
    const card = ownValue(registry.definition.entries, name);
    if (card === undefined || card.level !== 'page') return undefined;
    return { purpose: card.purpose, contentKey: 'content' in card ? card.content?.key : undefined };
  };

  /** The canned answer the definition keeps for a call, as JSON text. `undefined` when it keeps none. */
  const cannedAnswer = (call: string): string | undefined => {
    const answer = registry.cannedAnswer(call);
    return answer === undefined ? undefined : JSON.stringify(answer, null, 2);
  };
  /** The data a page asks for, by the names on its card, from the canned answers. */
  const cannedData = (name: string): Record<string, unknown> => {
    const card = ownValue(registry.definition.entries, name);
    const wanted = card !== undefined && 'data' in card ? (card.data ?? {}) : {};
    const data: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(wanted)) {
      const answer = registry.cannedAnswer(item.call);
      if (answer !== undefined) data[key] = structuredClone(answer);
    }
    return data;
  };

  /**
   * What the signals for each `changed:` key came to: how many there were, the greatest version they gave, and its tag.
   * A key nobody follows is counted too, so a later follower sees it, but the counts are bounded: past `maxSignalCounts`,
   * the oldest of a key no socket holds is let go first. A key that is held is never let go from under its socket.
   *
   * Versions only grow, so a signal with a lower one is old news, and is neither counted nor sent (0148). The greatest
   * version is forgotten in three cases: with its count, when the service starts again, and when the call's `changes`
   * does, since the numbers may then mean something else. After that any version is taken as new. So forgetting
   * fails toward asking: an old signal is sent with an old tag, and a page that holds newer data asks once more than it
   * had to. It is never left with old data.
   *
   * A call's `any` key is for a page that holds too many entries to follow each by its hash. It counts every signal of the
   * call. Anyone may follow it, so it says nothing of which entry changed: that would get round the few keys one address may
   * follow. It has the whole call's tag when only the whole call was signalled since it was last sent (`open` until then).
   * Beside a signal for an entry it has none, or a page would take the tag to mean its entry had not changed.
   */
  interface Signalled {
    readonly count: number;
    /** The call's `changes` as it was, which says what the versions count. */
    readonly means: string;
    readonly tag: string | undefined;
    readonly greatest?: number;
    readonly open?: boolean;
  }
  const signalCounts = new Map<string, Signalled>();
  const maxSignalCounts = options.maxSignalCounts ?? MAX_SIGNAL_COUNTS;
  /** Keeps what a key's signals came to, in the order last signalled, so the oldest is first and is let go first. */
  const keepSignalled = (key: string, next: Signalled): void => {
    if (!signalCounts.delete(key) && signalCounts.size >= maxSignalCounts) {
      for (const old of signalCounts.keys()) {
        if (heldChanged.has(old)) continue;
        signalCounts.delete(old);
        break;
      }
    }
    signalCounts.set(key, next);
  };
  /** Counts a signal on the key it names. False for old news, which changes nothing. */
  const countSignal = (key: string, means: string, version: number, tag: string): boolean => {
    const before = signalCounts.get(key);
    if (before?.greatest !== undefined && before.means === means && version < before.greatest) return false;
    keepSignalled(key, { count: (before?.count ?? 0) + 1, means, tag, greatest: version });
    return true;
  };
  /** Counts a message's signals for a call on its `any` key. No tag when one of them was about an entry. Old news has been left out. */
  const countAny = (key: string, means: string, tag: string | undefined): void => {
    const before = signalCounts.get(key);
    const beside = before?.open === true && before.tag === undefined;
    keepSignalled(key, { count: (before?.count ?? 0) + 1, means, tag: beside ? undefined : tag, open: true });
  };
  /** A key's value was sent, so its next signal speaks for itself. One counted since that value was worked out is not in it, and is still to be sent. */
  const signalSent = (key: string, count: number): void => {
    const signalled = signalCounts.get(key);
    // Set in place, so the order last signalled is kept.
    if (signalled?.open === true && signalled.count === count) signalCounts.set(key, { ...signalled, open: false });
  };
  /** This registry's salt for entry hashes, so a hash means nothing on any other registry. */
  const signalSalt = options.signalSalt ?? randomBytes(16).toString('hex');
  const signalJoin = new Map<string, ReturnType<typeof setTimeout>>();
  /** Sends a key's value to its followers in a moment. Signals for one key close together are joined into one send. */
  const sendSoon = (key: string): void => {
    if (signalJoin.has(key)) return;
    const timer = setTimeout(() => {
      signalJoin.delete(key);
      void inTurn(async () => {
        const signalled = signalCounts.get(key);
        if (states.has(key)) await refreshKeys([key]);
        // Nobody holds the `any` key, so its tag is let go. It would speak of the last signal only, and a page may have missed others.
        else if (signalled?.open === true) signalCounts.set(key, { ...signalled, tag: undefined, open: false });
      });
    }, CHANGED_JOIN);
    timer.unref();
    signalJoin.set(key, timer);
  };
  /** Messages are hashed and counted one at a time, in the order they came, so a long one is not counted after a newer short one. */
  let signalTurn: Promise<unknown> = Promise.resolve();
  const backendRate = new RateWindow(CHANGED_RATE, 60_000);

  /**
   * The web definition of the registry as it stands, and its pieces, each worked out once for each version however many
   * keys and connections ask. A Map, so a key a caller wrote finds only a piece.
   */
  let built: { readonly of: Definition; readonly at: number; bundle?: ReturnType<typeof webDefinition>; pieces?: ReadonlyMap<string, Piece>; brands?: ReadonlyMap<string, BrandPiece>; wordpress?: { readonly files: ServedFiles | undefined } } | undefined;
  const current = (): NonNullable<typeof built> => {
    if (built?.of !== registry.definition || built.at !== registry.version) built = { of: registry.definition, at: registry.version };
    return built;
  };
  const bundle = (): ReturnType<typeof webDefinition> => (current().bundle ??= webDefinition(registry.definition, generatorOptions));
  const pieces = (): ReadonlyMap<string, Piece> => (current().pieces ??= new Map(Object.entries(piecesOf(bundle()))));

  /** The brands' stylesheet in its parts, each with its hash, worked out once for each version. In the cascade's order. */
  const brandPieces = (): ReadonlyMap<string, BrandPiece> =>
    (current().brands ??= new Map(brandStylesheetParts(registry.definition, generatorOptions).map(({ name, text }) => [name, { hash: createHash('sha256').update(text).digest('hex').slice(0, 16), value: text }])));
  const brandSheet = (): string => [...brandPieces().values()].map(part => part.value).join(BRAND_PART_JOIN);

  /** The `wordpress` target's files, worked out once for each version. Nothing when the manifest does not name it, or they cannot be made. */
  const wordpress = (): ServedFiles | undefined => {
    const now = current();
    if (now.wordpress === undefined) {
      // Noted before it is worked out, so a version whose files cannot be made is tried once, and not again for each reader.
      now.wordpress = { files: undefined };
      now.wordpress = { files: wordpressServed(registry.definition) };
    }
    return now.wordpress.files;
  };

  /** The version of a `changed:` key, from its value: one more than its count. */
  const changedVersion = (value: string): number => Number.parseInt(value, 10) + 1;

  /** Works a key's value out from the registry as it stands. `undefined` for a key that names nothing. */
  const compute = async (key: string): Promise<string | undefined> => {
    if (key.startsWith('changed:')) {
      const [, call, hash, extra] = key.split(':');
      if (call === undefined || extra !== undefined || (hash !== undefined && hash !== 'any' && !/^[0-9a-f]{64}$/.test(hash))) return undefined;
      if (ownValue(registry.definition.contract.calls, call)?.changes === undefined) return undefined;
      const signalled = signalCounts.get(key);
      return signalValue(signalled?.count ?? 0, signalled?.tag);
    }
    if (key === 'stylesheet') return `${withScreens(await options.blocksCss(), registry.definition.manifest.screens)}\n${brandStylesheet(registry.definition, generatorOptions)}`;
    if (key === 'brands') return brandSheet();
    if (key === BRANDS_INDEX_KEY) return JSON.stringify({ parts: [...brandPieces()].map(([name, part]) => [name, part.hash]) });
    if (key.startsWith(BRAND_PART_PREFIX)) {
      const part = brandPieces().get(key.slice(BRAND_PART_PREFIX.length));
      return part === undefined ? undefined : JSON.stringify(part);
    }
    if (key === 'definition') return JSON.stringify(bundle());
    if (key === WORDPRESS_KEY) return wordpress()?.list;
    if (key === 'plan') return JSON.stringify({ ...planOf(registry.definition), salt: signalSalt });
    if (key === INDEX_KEY) return JSON.stringify({ salt: signalSalt, pieces: Object.fromEntries([...pieces()].map(([name, piece]) => [name, piece.hash])) });
    if (key.startsWith(PIECE_PREFIX)) {
      const piece = pieces().get(key.slice(PIECE_PREFIX.length));
      return piece === undefined ? undefined : JSON.stringify(piece);
    }
    const [kind, name, language, region, ...more] = key.split(':');
    if (kind !== 'page' || name === undefined || language === undefined || pageCard(name) === undefined) return undefined;
    if (!registry.definition.manifest.languages.includes(language)) return undefined;
    // Only a region the definition lists has a page of its own, so nobody can have it draw and hold pages without end.
    if (more.length > 0 || (region !== undefined && registry.definition.manifest.regions?.includes(region) !== true)) return undefined;
    return options.draw({ definition: webDefinition(registry.definition, generatorOptions), page: name, language, ...(region === undefined ? {} : { region }), data: cannedData(name), ...handedContent(name) });
  };

  const send = (socket: WebSocket, message: Readonly<Record<string, unknown>>): void => {
    if (socket.readyState !== socket.OPEN) return;
    // A subscriber that cannot keep up is let go. It reconnects and is sent the latest values, which is all it needs.
    if (socket.bufferedAmount > MAX_WAITING) {
      log(`live: closing a subscriber that is too slow (${socket.bufferedAmount} bytes waiting)`);
      socket.close(CLOSE_TOO_SLOW, 'too slow');
      return;
    }
    socket.send(JSON.stringify({ v: PROTOCOL, ...message }));
  };

  /** The highest version each key has had, kept when a key goes away, so a key that comes back keeps counting up. */
  const versions = new Map<string, number>();

  /** What working a key out came to. Nothing is stored or sent until `apply`. */
  type Worked = { key: string; kind: 'kept' } | { key: string; kind: 'gone' } | { key: string; kind: 'value'; value: string };

  const work = async (key: string): Promise<Worked> => {
    try {
      const value = await compute(key);
      return value === undefined ? { key, kind: 'gone' } : { key, kind: 'value', value };
    } catch (problem) {
      log(`live: ${key} could not be worked out: ${problem instanceof Error ? problem.message : String(problem)}`);
      return { key, kind: 'kept' };
    }
  };

  /** Stores a worked-out value, and when it changed raises its version and tells its subscribers. Does not wait for anything. */
  const apply = (worked: Worked): StateValue | undefined => {
    const { key } = worked;
    if (worked.kind === 'kept') return states.get(key);
    if (worked.kind === 'gone') {
      heldChanged.delete(key);
      if (states.delete(key)) {
        // The version is kept, so the key counts on from here if it comes back. Those who followed it are told and let go.
        const message = key.startsWith(BRAND_PART_PREFIX) ? `There is no part "${key.slice(BRAND_PART_PREFIX.length)}" of the brands any more. It was taken out of the registry.` : key.startsWith(PIECE_PREFIX) ? `There is no piece "${key.slice(PIECE_PREFIX.length)}" any more. It was taken out of the registry.` : key === WORDPRESS_KEY ? 'The definition no longer names the "wordpress" target, so there are no WordPress files.' : `The page for "${key}" is gone. It was taken out of the registry.`;
        for (const socket of subscribers.get(key) ?? []) send(socket, { type: 'error', key, message });
        subscribers.delete(key);
      }
      return undefined;
    }
    const before = states.get(key);
    if (before !== undefined && before.value === worked.value) return before;
    // A `changed:` key's version follows its count, so nothing is kept about it once it is let go.
    const changed = key.startsWith('changed:');
    const version = changed ? changedVersion(worked.value) : Math.max(before?.version ?? 0, versions.get(key) ?? 0) + 1;
    if (changed) {
      heldChanged.add(key);
      signalSent(key, version - 1);
    } else versions.set(key, version);
    const next: StateValue = { key, version, value: worked.value };
    states.set(key, next);
    for (const socket of subscribers.get(key) ?? []) send(socket, { type: 'state', ...next });
    return next;
  };

  /** Works a key out again and applies it. */
  const refresh = async (key: string): Promise<StateValue | undefined> => apply(await work(key));

  /** Works every key out first, then applies them all in one pass, so related keys reach a subscriber together. */
  const refreshKeys = async (keys: readonly string[]): Promise<void> => {
    const worked = await Promise.all(keys.map(work));
    for (const one of worked) apply(one);
  };

  // One piece of work at a time. Two changes close together cannot send an older value after a newer one, and a key
  // first asked for while a change lands is worked out before that change's refresh, which then brings it up to date.
  // Work inside a turn must never call `state`, which waits for a turn: it would wait for itself.
  let turn: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const result = turn.then(work);
    turn = result.catch(() => undefined);
    return result;
  };
  // Always in the turn, so a read right after a change waits for that change's refresh and is never stale.
  // A `changed:` key that is not held is answered without being kept: only a socket that follows it holds it.
  const state = (key: string): Promise<StateValue | undefined> =>
    inTurn(async () => {
      const held = states.get(key);
      if (held !== undefined) return held;
      if (!key.startsWith('changed:')) return refresh(key);
      const worked = await work(key);
      return worked.kind === 'value' ? { key, version: changedVersion(worked.value), value: worked.value } : undefined;
    });
  /** What a socket gets when its address already follows as many `changed:` keys as one address may. */
  const ADDRESS_FULL = Symbol('address full');
  /** What a socket gets when its address has started too many follows in a minute. */
  const FOLLOW_SLOW = Symbol('follow slow');
  /** What a socket gets when the service holds as many `changed:` keys as it will and every one is followed. */
  const POOL_FULL = Symbol('pool full');
  const followRate = new RateWindow(CHANGED_FOLLOW_RATE, 60_000);
  /** One connection: where it came from, the keys it asked for, and the `changed:` keys it holds a claim on. */
  interface Session {
    readonly address: string;
    readonly own: Set<string>;
    readonly claimed: Set<string>;
  }
  const sessions = new Map<WebSocket, Session>();
  /** How many sockets follow each held `changed:` key. */
  const claimCount = new Map<string, number>();
  /** The `changed:` keys each client address follows, with how many of its sockets follow each. */
  const perAddress = new Map<string, Map<string, number>>();

  const claim = (session: Session, key: string): void => {
    if (session.claimed.has(key)) return;
    session.claimed.add(key);
    claimCount.set(key, (claimCount.get(key) ?? 0) + 1);
    const mine = perAddress.get(session.address) ?? new Map<string, number>();
    mine.set(key, (mine.get(key) ?? 0) + 1);
    perAddress.set(session.address, mine);
  };
  const unclaim = (session: Session, key: string): void => {
    if (!session.claimed.delete(key)) return;
    const left = (claimCount.get(key) ?? 1) - 1;
    if (left > 0) claimCount.set(key, left);
    else claimCount.delete(key);
    const mine = perAddress.get(session.address);
    const here = (mine?.get(key) ?? 1) - 1;
    if (here > 0) mine?.set(key, here);
    else mine?.delete(key);
    if (mine !== undefined && mine.size === 0) perAddress.delete(session.address);
  };
  /** Stops holding a `changed:` key, whoever followed it. */
  const drop = (key: string): void => {
    states.delete(key);
    heldChanged.delete(key);
    subscribers.delete(key);
    claimCount.delete(key);
  };
  /** Lets go of one held `changed:` key that no socket follows. False when every held key is followed: none is ever let go from under a socket. */
  const makeRoom = (): boolean => {
    for (const key of heldChanged) {
      if ((claimCount.get(key) ?? 0) === 0) {
        drop(key);
        return true;
      }
    }
    return false;
  };
  /** Like `state`, but a `changed:` key is kept for the socket that is about to follow it, within its address's share and the service's total. */
  const follow = (session: Session, key: string): Promise<StateValue | undefined | typeof ADDRESS_FULL | typeof FOLLOW_SLOW | typeof POOL_FULL> =>
    !key.startsWith('changed:')
      ? state(key)
      : inTurn(async () => {
          const held = states.get(key);
          if (held !== undefined && session.claimed.has(key)) return held;
          const mine = perAddress.get(session.address);
          if (mine?.has(key) !== true && (mine?.size ?? 0) >= MAX_CHANGED_PER_ADDRESS) return ADDRESS_FULL;
          if (followRate.over(session.address)) return FOLLOW_SLOW;
          // The key is worked out first: one that names nothing costs nothing and lets go of nothing.
          const worked = held === undefined ? await work(key) : undefined;
          if (held === undefined && worked?.kind !== 'value') return undefined;
          if (held === undefined && heldChanged.size >= MAX_HELD_CHANGED && !makeRoom()) return POOL_FULL;
          const value = held ?? (worked === undefined ? undefined : apply(worked));
          if (value !== undefined) claim(session, key);
          return value;
        });
  /** A socket stops following a `changed:` key. The key is let go once no socket follows it. */
  const leave = (session: Session, key: string): void => {
    if (!key.startsWith('changed:')) return;
    void inTurn(async () => {
      unclaim(session, key);
      if ((claimCount.get(key) ?? 0) === 0 && heldChanged.has(key)) drop(key);
    });
  };
  // The keys are read when the work starts, not when it is asked for, so one worked out meanwhile is included.
  const refreshAll = (): Promise<unknown> => inTurn(() => refreshKeys([...states.keys()]));
  const stopListening = registry.subscribe(() => void refreshAll());

  // An owner's script is turned into plain JavaScript once per registry version. A new definition drops what was kept.
  let scriptsFor: Definition | undefined;
  let scriptsAt = -1;
  const scripts = new Map<string, string>();
  const ownerScript = (name: string): string | undefined => {
    if (scriptsFor !== registry.definition || scriptsAt !== registry.version) {
      scripts.clear();
      scriptsFor = registry.definition;
      scriptsAt = registry.version;
    }
    const kept = scripts.get(name);
    if (kept !== undefined) return kept;
    const made = ownerCode(registry.definition, name);
    if (made !== undefined) scripts.set(name, made);
    return made;
  };

  const document = async (name: string, language: string, region: string | undefined, brand: string, live: boolean, pageOrigin?: string): Promise<string | undefined> => {
    // The card, the page and the stylesheet are read in one turn, so they all come from the same version of the registry.
    const pageKey = `page:${name}:${language}${region === undefined ? '' : `:${region}`}`;
    const read = await inTurn(async () => ({
      card: pageCard(name),
      page: states.get(pageKey) ?? (await refresh(pageKey)),
      sheet: states.get('stylesheet') ?? (await refresh('stylesheet')),
      manifest: registry.definition.manifest,
      // From the cached definition, not worked out again: a page request must not build the whole bundle.
      fonts: (JSON.parse((states.get('definition') ?? (await refresh('definition')))?.value ?? '{}') as { fonts?: WebFonts }).fonts,
    }));
    const { card, page, sheet, manifest, fonts } = read;
    if (card === undefined || page === undefined || sheet === undefined) return undefined;
    // Before the stylesheet, so the browser starts the brand's first fonts before it parses the faces.
    const fontTags = fontHeadTags(fonts, brand, pageOrigin);
    // The code of the owners this page warms is downloaded, not run. Same address the page loads it from when the owner activates.
    const plan = planOf(registry.definition);
    const ownerTags = ownerHeadTags(plan, Object.fromEntries(Object.keys(plan.owners).map(owner => [owner, ownerChunkAddress(owner)])), name);
    const direction = manifest.rightToLeft.includes(language) ? ' dir="rtl"' : '';
    return `<!doctype html>
<html lang="${escapeHtml(language)}"${direction} data-brand="${escapeHtml(brand)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(titleOf(page.value, card.purpose, manifest.name))}</title>
${fontTags === '' ? '' : `${fontTags}\n`}${ownerTags === '' ? '' : `${ownerTags}\n`}<style id="ir-stylesheet">${sheet.value.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
<div id="ir-page">${page.value}</div>${live ? `\n<script>${liveScript(pageKey)}</script>` : ''}
</body>
</html>
`;
  };

  const index = (): string => {
    const { manifest, entries } = registry.definition;
    const pages = Object.values(entries).filter(card => card.level === 'page').sort((a, b) => a.name.localeCompare(b.name));
    const items = pages.map(card => `<li><a href="/pages/${encodeURIComponent(card.name)}">${escapeHtml(card.name)}</a>: ${escapeHtml(card.purpose)}</li>`);
    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(manifest.name)}: pages</title></head>
<body><main><h1>${escapeHtml(manifest.name)}</h1><p>The registry is at version ${registry.version}.</p><ul>${items.join('')}</ul></main></body>
</html>
`;
  };

  let mcpHandler: ReturnType<typeof createMcpHandler> | undefined;
  let nodeMcp: ReturnType<typeof toNodeHandler> | undefined;

  const answer = (response: ServerResponse, status: number, type: string, body: string): void => {
    // What a hosted service serves is public and read-only, so a page on any site may read it.
    const open = hosted === undefined ? {} : { 'access-control-allow-origin': '*' };
    response.writeHead(status, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...open });
    response.end(body);
  };

  /** The body as text, or 'too-large' once it is over `most`. The same limit reader every route uses. */
  const readBody = async (request: IncomingMessage, most = MAX_BODY): Promise<string | 'too-large'> => {
    const body = await readLimited(request, most);
    return body === 'too-large' ? body : body.toString('utf8');
  };
  /** Says a body is too large and ends the connection, so a sender that goes on is cut off. */
  const tooLarge = (response: ServerResponse, request: IncomingMessage, type: string, body: string): void => {
    response.writeHead(413, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', connection: 'close', ...(hosted === undefined ? {} : { 'access-control-allow-origin': '*' }) });
    response.end(body, () => request.destroy());
  };

  const maxAssetBytes = options.maxAssetBytes ?? MAX_ASSET_BYTES;
  /** Takes a font or image file in at the door. Needs a writer. See `Registry.addAssetFile`. */
  const putAssetFile = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const who = identify(request);
    if (who.kind !== 'writer') {
      // The body is not read, however long it is: the answer closes the connection, so the sender is cut off.
      response.writeHead(401, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(hosted === undefined ? {} : { 'access-control-allow-origin': '*' }), connection: 'close' });
      response.end('Uploading a file needs the write key.', () => request.destroy());
      return;
    }
    const body = await readLimited(request, maxAssetBytes);
    const refuse = (status: number, message: string, close = false): void => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(hosted === undefined ? {} : { 'access-control-allow-origin': '*' }), ...(close ? { connection: 'close' } : {}) });
      response.end(JSON.stringify({ error: message }));
    };
    if (body === 'too-large') return refuse(413, `That file is too large. The most is ${maxAssetBytes} bytes. Use a smaller file, such as a font subset or a compressed image.`, true);
    const added = registry.addAssetFile(body, { who: who.who, maxBytes: maxAssetBytes });
    if (!added.accepted) return refuse(added.status, added.message);
    if (added.created) log(`assets: ${who.who} stored the ${added.type} file ${added.file}`);
    response.writeHead(added.created ? 201 : 200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(hosted === undefined ? {} : { 'access-control-allow-origin': '*' }) });
    response.end(JSON.stringify({ file: added.file, url: `/assets/files/${added.file}.${added.type}` }));
  };

  /**
   * A stored asset file. Its address holds the hash of its bytes, so it never changes: it is cached for a year and marked
   * immutable. Fonts and images are public brand assets and a font from another origin needs CORS, so any site may load
   * them. Only the type the file was stored as is ever served, with its own content type, and `nosniff` stops a browser
   * from guessing otherwise. An SVG is also served locked down (no script, no outside request, no framing of itself),
   * so a drawing opened on its own cannot do anything but draw.
   */
  const getAssetFile = async (response: ServerResponse, name: string, head: boolean): Promise<void> => {
    // Only a name of exactly this shape is looked up, and it is looked up in the registry's own list, never joined into a path.
    const match = ASSET_FILE_NAME.exec(name);
    const hash = match?.[1];
    const found = hash === undefined ? undefined : ownValue(registry.definition.assetFiles, hash);
    const type = match?.[2] as string | undefined;
    if (found === undefined || type === undefined || extname(found.path) !== `.${type}`) return answer(response, 404, 'text/plain', 'There is no file with that name. A file is named for the hash its upload answered with and its type, such as <64 hex letters>.woff2.');
    let bytes: Buffer;
    try {
      bytes = await readFile(found.path);
    } catch {
      return answer(response, 404, 'text/plain', 'There is no file with that name.');
    }
    response.writeHead(200, {
      'content-type': assetMime(type) ?? 'application/octet-stream',
      'content-length': bytes.length,
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff',
      ...(type === 'svg' ? { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}),
    });
    response.end(head ? undefined : bytes);
  };

  /**
   * `POST /changed`: the backend says a call's data changed. Only the backend's own key is taken (never the write key
   * or a sign-in), and never a request from a page. The message names a call and the fields that pick out entries,
   * never data. The fields stay here: the signal goes out on a hash key, only to sites that hold that entry. It gives the
   * version the data now has, a number that only grows. That stays here too: only its tag goes out.
   */
  const changed = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const say = (status: number, body: Readonly<Record<string, unknown>>, more: Readonly<Record<string, string>> = {}): void => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more });
      response.end(JSON.stringify(body));
    };
    const key = hosted?.backendKey;
    if (key === undefined || key === '') {
      request.resume();
      return say(404, { error: 'This registry has no backend key, so it takes no change signals.' });
    }
    if (request.method !== 'POST') {
      request.resume();
      return say(405, { error: 'Only POST is answered here.' }, { allow: 'POST' });
    }
    // A browser always sends Origin, so a page cannot send this, even with a leaked key.
    if (request.headers.origin !== undefined) {
      request.resume();
      return say(403, { error: 'A page cannot send change signals. Send them from the backend.' });
    }
    const shown = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (shown === undefined || !sameKey(shown, key)) {
      request.resume();
      return say(401, { error: 'Send the backend key as "Authorization: Bearer <key>".' }, { 'www-authenticate': 'Bearer' });
    }
    if (backendRate.over('backend')) {
      request.resume();
      return say(429, { error: 'Too many signals. At most 120 messages a minute are taken.' }, { 'retry-after': '30' });
    }
    const text = await readBody(request, CHANGED_BODY);
    if (text === 'too-large') return say(413, { error: 'The message is too large. The most is 8 KB.' }, { connection: 'close' });
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return say(400, { error: 'The body must be JSON such as { "changes": [ { "call": "team.list", "where": { "teamId": "t-42" }, "version": 18 } ] }.' });
    }
    const list = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as { changes?: unknown }).changes : undefined;
    if (!Array.isArray(list) || list.length === 0) return say(400, { error: 'Send "changes": a list of one or more { "call", "where", "version" }.' });
    if (list.length > CHANGED_ITEMS) return say(400, { error: `A message may carry at most ${CHANGED_ITEMS} changes.` });
    const signals: { readonly call: string; readonly by: readonly string[]; readonly means: string; readonly fields?: Record<string, unknown>; readonly version: number }[] = [];
    for (const [index, item] of list.entries()) {
      const at = `changes[${index}]`;
      if (typeof item !== 'object' || item === null || Array.isArray(item)) return say(400, { error: `${at} must be { "call", "where", "version" }.` });
      const { call, where, version } = item as { call?: unknown; where?: unknown; version?: unknown };
      const card = typeof call === 'string' && Object.hasOwn(registry.definition.contract.calls, call) ? registry.definition.contract.calls[call] : undefined;
      if (typeof call !== 'string' || card?.changes === undefined) return say(400, { error: `${at}.call must name a call whose "changes" is set in contract/calls.json.` });
      // The version itself is never said back, here or in the log.
      const answers = card.changes.version === undefined ? "the same number the call's answer gives" : `the same number the call's answer gives in "${card.changes.version}"`;
      if (version === undefined) return say(400, { error: `${at} has no "version". Add the version the data now has, such as "version": 18: a whole number that grows with every change, and ${answers}.` });
      // Past the safe whole numbers JSON loses digits, so two versions could look the same.
      if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 0) return say(400, { error: `${at}.version must be a whole number from 0 to ${Number.MAX_SAFE_INTEGER}, sent as a number and not as text. Send ${answers}.` });
      const means = JSON.stringify([card.changes.by, card.changes.version]);
      if (where === undefined) {
        signals.push({ call, by: card.changes.by, means, version });
        continue;
      }
      if (typeof where !== 'object' || where === null || Array.isArray(where)) return say(400, { error: `${at}.where must be an object of fields.` });
      const fields = where as Record<string, unknown>;
      for (const [field, value] of Object.entries(fields)) {
        if (!card.changes.by.includes(field)) return say(400, { error: `${at}.where names "${field}", which is not in the call's "changes.by": ${card.changes.by.join(', ') || 'nothing'}.` });
        if ((typeof value !== 'string' && typeof value !== 'number') || String(value).length > MAX_BY_VALUE) return say(400, { error: `${at}.where.${field} must be a string or number of at most ${MAX_BY_VALUE} characters.` });
      }
      signals.push({ call, by: card.changes.by, means, fields, version });
    }
    // Only the call and the count are logged, never the values.
    log(`live: change signal for ${new Set(list.map(item => String((item as { call?: unknown }).call))).size} call(s), ${list.length} item(s)`);
    const counted = signalTurn.then(async () => {
      // Each key once for the message, with the greatest version its items gave.
      const named = new Map<string, { readonly call: string; readonly means: string; readonly hash: string | undefined; readonly version: number }>();
      for (const { call, by, means, fields, version } of signals) {
        const hash = fields === undefined ? undefined : await entryHash(call, by, fields, signalSalt);
        const signalKey = changedKey(call, hash);
        if (version >= (named.get(signalKey)?.version ?? 0)) named.set(signalKey, { call, means, hash, version });
      }
      const tagged = await Promise.all([...named].map(async ([signalKey, one]) => ({ ...one, signalKey, anyKey: changedKey(one.call, 'any'), tag: await versionTag(signalKey, one.version, signalSalt) })));
      const anyTags = new Map(await Promise.all(tagged.filter(one => one.hash === undefined).map(async one => [one.anyKey, await versionTag(one.anyKey, one.version, signalSalt)] as const)));
      // Nothing waits from here on, so a send never has part of a message.
      const anys = new Map<string, { readonly means: string; readonly tag: string | undefined }>();
      let old = 0;
      for (const { signalKey, anyKey, means, hash, version, tag } of tagged) {
        if (!countSignal(signalKey, means, version, tag)) {
          old += 1;
          continue;
        }
        sendSoon(signalKey);
        // Every signal also goes on the call's `any` key, where one about an entry is only counted.
        const tagless = hash !== undefined || (anys.has(anyKey) && anys.get(anyKey)?.tag === undefined);
        anys.set(anyKey, { means, tag: tagless ? undefined : anyTags.get(anyKey) });
      }
      for (const [anyKey, { means, tag }] of anys) {
        countAny(anyKey, means, tag);
        sendSoon(anyKey);
      }
      if (old > 0) log(`live: ${old} change signal(s) not sent on: each gave a version lower than one already heard`);
    });
    signalTurn = counted.catch(() => undefined);
    await counted;
    return say(202, { accepted: list.length });
  };

  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    // A host's own health check does not name the service's public address, so it is answered before the host is looked at.
    if (url.pathname === '/health') {
      // A definition that fails the check is not served as fine: a deploy that waits on this stops before the site follows it (issue 247).
      // Asked first: a hosted registry looks at its files again here.
      const held = registry.held;
      const failing = registry.problems.filter(problem => problem.severity === 'error');
      const reason = failing[0] === undefined ? {} : { reason: `${failing[0].code}: ${failing[0].message} (${failing[0].where})`, problems: failing.length };
      return answer(response, failing.length === 0 ? 200 : 503, 'application/json', JSON.stringify({ ok: failing.length === 0, ...reason, version: registry.version, release: options.release ?? '0.0.0', saved: options.saved === true, ...(held === undefined ? {} : { held }), ...(options.commit === undefined || options.commit === '' ? {} : { commit: options.commit }) }));
    }
    if (!allowed(request)) return answer(response, 403, 'text/plain', hosted === undefined ? 'This service answers its own machine only.' : 'This service does not answer for that host name.');
    if (options.before !== undefined && (await options.before(request, response))) return;
    let parts: string[];
    try {
      parts = url.pathname.split('/').filter(part => part !== '').map(decodeURIComponent);
    } catch {
      return answer(response, 404, 'text/plain', 'Nothing is served at this address.');
    }
    const manifest = registry.definition.manifest;

    if (parts.length === 1 && parts[0] === 'changed') return changed(request, response);
    if (parts[0] === 'gateway') {
      const who = identify(request);
      // Any writer may set a token; only a project's owner or the maintainer may say where it is sent (0058).
      const owner = who.kind === 'writer' && (who.owner === true || isMaintainer(who.who, who.id));
      return gateway.handle(request, response, parts.slice(1), { writer: who.kind === 'writer', owner });
    }
    // The trial of a brand colour, apart from every real change: at its own address, and as a call of the stand-in backend.
    const path = parts.join('/');
    if (path === 'try/brand' || path === 'backend/try/brand') {
      if (trial?.on() !== true) return answer(response, 404, 'text/plain', 'No trial of a brand colour is turned on here.');
      return trial.handle(request, response, parts[0] === 'backend');
    }

    // The stand-in backend: a call's own method and path, under /backend.
    if (parts[0] === 'backend') {
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' };
      if (request.method === 'OPTIONS') {
        response.writeHead(204, cors);
        return void response.end();
      }
      const path = `/${parts.slice(1).join('/')}`;
      const call = Object.entries(registry.definition.contract.calls).find(([, item]) => item.backend.method === request.method && item.backend.path === path)?.[0];
      const canned = call === undefined ? undefined : cannedAnswer(call);
      // What a caller sends is read and dropped: the stand-in keeps nothing.
      request.resume();
      response.writeHead(canned === undefined ? 404 : 200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors });
      return void response.end(canned ?? JSON.stringify({ error: `The definition has no canned answer for ${request.method ?? ''} ${path}.` }));
    }

    if (hosted?.auth !== undefined && (await hosted.auth.handle(request, response, url))) return;

    if (parts[0] === 'mcp' && parts.length === 1) {
      if (nodeMcp === undefined) return answer(response, 404, 'text/plain', 'Nothing is served at this address.');
      const who = identify(request);
      if (who.kind === 'bad') return challenge(response, true);
      let body: unknown;
      if (request.method === 'POST') {
        // The body is read here, with a limit, for every caller. The MCP library is given it parsed and never reads the stream itself.
        const text = await readBody(request);
        if (text === 'too-large') return tooLarge(response, request, 'application/json', JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'The body is too large. The most is 2 MB. Send the change in parts.' } }));
        try {
          body = JSON.parse(text);
        } catch {
          return answer(response, 400, 'application/json', JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'The body must be JSON, and under 2 MB.' } }));
        }
        // The door says IR182 of a change that nests too deep. One deeper still is refused before anything here walks it.
        if (nestsPast(body, MOST_NESTED * 10)) return answer(response, 400, 'application/json', JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: `The body nests more than ${MOST_NESTED * 10} deep. A card may nest ${MOST_NESTED} deep.` } }));
        // A caller who has not signed in may look. Trying to register is where the sign-in starts.
        if (who.kind === 'anonymous' && canWrite && callsRegister(body)) return challenge(response, false);
      }
      // Who may write is settled here, before the request is handed over. The MCP library checks nothing itself.
      if (who.kind === 'writer') Object.assign(request, { auth: { token: '', clientId: who.who, scopes: ['write'], expiresAt: Math.floor(Date.now() / 1000) + 3600, ...(who.id === undefined ? {} : { extra: { githubId: who.id, ...(who.owner === true ? { projectOwner: true } : {}) } }) } });
      return nodeMcp(request as unknown as Parameters<typeof nodeMcp>[0], response as unknown as Parameters<typeof nodeMcp>[1], body);
    }

    if (request.method === 'PUT' && parts[0] === 'assets' && parts[1] === 'files' && parts.length === 2) return putAssetFile(request, response);
    if (request.method === 'PUT' && parts[0] === 'content' && parts[1] !== undefined && parts.length === 2) {
      const who = identify(request);
      if (who.kind !== 'writer') return answer(response, 401, 'text/plain', 'Handing in content needs the write key.');
      if (pageCard(parts[1]) === undefined) return answer(response, 404, 'text/plain', `There is no page called "${parts[1]}".`);
      let content: unknown;
      try {
        const text = await readBody(request);
        if (text === 'too-large') return tooLarge(response, request, 'text/plain', 'The content is too large. The most is 2 MB.');
        content = JSON.parse(text);
        if (nestsPast(content, MOST_NESTED)) return answer(response, 400, 'text/plain', `The content nests more than ${MOST_NESTED} deep.`);
      } catch {
        return answer(response, 400, 'text/plain', 'The content must be JSON, and under 2 MB.');
      }
      const problems = await live.setContent(parts[1], content);
      if (problems.length > 0) return answer(response, 422, 'application/json', JSON.stringify({ accepted: false, problems: problems.map(({ code, message, where, fix }) => ({ code, message, where, ...(fix === undefined ? {} : { fix }) })) }));
      log(`content: ${who.who} handed in content for ${parts[1]}`);
      return answer(response, 200, 'text/plain', `Content for "${parts[1]}" is in place.`);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return answer(response, 405, 'text/plain', 'Only GET, and PUT for /content/<page> and /assets/files.');

    if (parts[0] === 'assets' && parts[1] === 'files' && parts.length === 3 && parts[2] !== undefined) return getAssetFile(response, parts[2], request.method === 'HEAD');
    if (parts.length === 0) return answer(response, 200, 'text/html', index());
    // One owner's code at its stable address, for a page to warm and to load. Anyone may read it, from any site.
    if (parts[0] === 'owners' && parts.length === 2 && parts[1] !== undefined && /^[A-Za-z0-9_-]+\.js$/.test(parts[1])) {
      const code = request.method === 'GET' || request.method === 'HEAD' ? ownerScript(parts[1].slice(0, -3)) : undefined;
      if (code === undefined) return answer(response, 404, 'text/plain', 'There is no code for that owner.');
      response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
      return void response.end(request.method === 'HEAD' ? undefined : code);
    }
    if (parts[0] === 'stylesheet.css' && parts.length === 1) return answer(response, 200, 'text/css', (await state('stylesheet'))?.value ?? '');
    if (parts[0] === WORDPRESS_KEY && parts.length > 1) {
      // In the turn, so a read right after a change is never the files from before it.
      const served = await inTurn(async () => wordpress());
      if (answerWordpress(request, response, served, parts.slice(1).join('/'), hosted !== undefined)) return;
      return answer(response, 404, 'text/plain', served === undefined ? 'The definition does not name the "wordpress" target in inregister.json, so there are no WordPress files.' : 'There is no such WordPress file. /wordpress/index.json lists them.');
    }
    if (parts[0] === 'state' && parts.length === 2 && parts[1] !== undefined) {
      // Reading a `changed:` key counts as a follow, so guessed entries cannot be tried faster here than on the web socket.
      if (parts[1].startsWith('changed:') && followRate.over(addressGroup(clientAddress(request, options.behindProxy === true)))) {
        response.setHeader('retry-after', '60');
        return answer(response, 429, 'text/plain', `One address can ask for ${CHANGED_FOLLOW_RATE} change keys a minute. Wait a little.`);
      }
      const found = await state(parts[1]);
      return found === undefined ? answer(response, 404, 'text/plain', `There is no state with the key "${parts[1]}".`) : answer(response, 200, 'application/json', JSON.stringify(found));
    }
    if (parts[0] === 'pages' && parts.length === 2 && parts[1] !== undefined) {
      const language = url.searchParams.get('lang') ?? manifest.defaultLanguage;
      const brand = url.searchParams.get('brand') ?? manifest.defaultBrand;
      if (!manifest.brands.includes(brand)) return answer(response, 404, 'text/plain', `There is no brand called "${brand}". The brands are ${manifest.brands.join(', ')}.`);
      const region = url.searchParams.get('region') ?? undefined;
      if (region !== undefined && manifest.regions?.includes(region) !== true) return answer(response, 404, 'text/plain', `There is no region called "${region}". ${manifest.regions === undefined ? 'This definition has no regions.' : `The regions are ${manifest.regions.join(', ')}.`}`);
      const html = await document(parts[1], language, region, brand, url.searchParams.get('live') !== '0', request.headers.host === undefined ? undefined : `${local(request.headers.host) ? 'http' : 'https'}://${request.headers.host}`);
      if (html === undefined) return answer(response, 404, 'text/plain', `There is no page called "${parts[1]}" in the language "${language}".`);
      return answer(response, 200, 'text/html', html);
    }
    return answer(response, 404, 'text/plain', 'Nothing is served at this address.');
  };

  const server: Server = createServer((request, response) => {
    handle(request, response).catch((problem: unknown) => {
      log(`live: ${request.method ?? ''} ${request.url ?? ''} failed: ${problem instanceof Error ? problem.message : String(problem)}`);
      if (!response.headersSent) answer(response, 500, 'text/plain', 'The page could not be drawn.');
      else response.end();
    });
  });

  // The web socket. Who may connect is settled in the handshake: this machine only, and no page from another site.
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE });
  const upgrade = (request: IncomingMessage, socket: Duplex, head: Buffer): void => {
    if (options.beforeUpgrade?.(request, socket, head) === true) return;
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (path !== '/live' || !allowed(request)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(request, socket, head, accepted => sockets.emit('connection', accepted, request));
  };
  server.on('upgrade', upgrade);

  const alive = new WeakSet<WebSocket>();
  let connection = 0;
  sockets.on('connection', (socket: WebSocket, upgraded: IncomingMessage) => {
    const id = (connection += 1);
    const session: Session = { address: addressGroup(clientAddress(upgraded, options.behindProxy === true)), own: new Set(), claimed: new Set() };
    const own = session.own;
    sessions.set(socket, session);
    alive.add(socket);
    log(`live: subscriber ${id} connected`);
    socket.on('pong', () => alive.add(socket));
    socket.on('message', (data, isBinary) => {
      let message: { v?: unknown; type?: unknown; keys?: unknown };
      // Checked here as well, because not every runtime's web socket holds to the limit it is given.
      if ((data as Buffer).length > MAX_MESSAGE) return socket.close(1009, 'too large');
      try {
        const parsed: unknown = JSON.parse(isBinary ? '' : data.toString());
        // JSON that is not an object, such as the word null, is as wrong as text that is not JSON at all.
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return socket.close(CLOSE_BAD_MESSAGE, 'not a message');
        message = parsed as typeof message;
      } catch {
        return socket.close(CLOSE_BAD_MESSAGE, 'not JSON');
      }
      const keys = Array.isArray(message.keys) ? message.keys.filter((key): key is string => typeof key === 'string') : [];
      if (message.v !== PROTOCOL) return send(socket, { type: 'error', message: `This service speaks version ${PROTOCOL} of the protocol.` });
      if (message.type === 'subscribe') {
        for (const key of keys) {
          if (own.size >= MAX_KEYS) return send(socket, { type: 'error', message: `One connection can subscribe to ${MAX_KEYS} keys.` });
          own.add(key);
          // The current value is sent at once, so a subscriber that reconnects is never left behind. The subscriber is
          // added only once that value is known, so it is not also sent the same value as a change.
          void follow(session, key).then(found => {
            // A socket that closed while its value was being worked out is not kept.
            // A socket that closed or let go meanwhile has had its claim taken back by `leave`.
            if (!own.has(key) || socket.readyState !== socket.OPEN) return;
            if (found === ADDRESS_FULL) {
              own.delete(key);
              return send(socket, { type: 'error', key, message: `One address can follow ${MAX_CHANGED_PER_ADDRESS} change keys. Let some go first.` });
            }
            if (found === FOLLOW_SLOW || found === POOL_FULL) {
              own.delete(key);
              return send(socket, { type: 'error', key, message: found === FOLLOW_SLOW ? `One address can start ${CHANGED_FOLLOW_RATE} change-key follows a minute. Wait a little.` : `The service follows as many change keys as it can (${MAX_HELD_CHANGED}). Try again later.` });
            }
            if (found === undefined) {
              own.delete(key);
              return send(socket, { type: 'error', key, message: `There is no state with the key "${key}".` });
            }
            let set = subscribers.get(key);
            if (set === undefined) subscribers.set(key, (set = new Set()));
            set.add(socket);
            send(socket, { type: 'state', ...(states.get(key) ?? found) });
          });
        }
      } else if (message.type === 'unsubscribe') {
        for (const key of keys) {
          own.delete(key);
          subscribers.get(key)?.delete(socket);
          leave(session, key);
        }
      } else send(socket, { type: 'error', message: 'A message is { "v": 1, "type": "subscribe" or "unsubscribe", "keys": [...] }.' });
    });
    socket.on('close', (code: number) => {
      sessions.delete(socket);
      for (const key of new Set([...own, ...session.claimed])) {
        subscribers.get(key)?.delete(socket);
        leave(session, key);
      }
      log(`live: subscriber ${id} closed with code ${code}`);
    });
    socket.on('error', problem => log(`live: subscriber ${id}: ${problem.message}`));
  });

  // A connection that has gone quiet behind a proxy or a sleeping laptop is found by the heartbeat and dropped.
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!alive.has(socket)) {
        socket.terminate();
        continue;
      }
      alive.delete(socket);
      socket.ping();
    }
  }, HEARTBEAT);
  heartbeat.unref();

  if (options.attach !== true) {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(options.port ?? 0, hosted === undefined ? '127.0.0.1' : '0.0.0.0', resolve);
    });
  }
  const port = options.attach === true ? 0 : (server.address() as AddressInfo).port;
  const publicUrl = `${hosts[0] === undefined ? `http://127.0.0.1:${port}` : `https://${hosts[0]}`}${options.urlPrefix ?? ''}`;
  if (options.mcp !== undefined) {
    const build = options.mcp;
    // A project's owner is the maintainer of that project only: `projectOwner` is set above from `hosted.owner`, which only a project's live side has.
    const ownerHere = (extra: Record<string, unknown> | undefined): boolean => hosted?.owner !== undefined && extra?.['projectOwner'] === true;
    mcpHandler = createMcpHandler(context => build({ write: context.authInfo !== undefined, signIn: canWrite, url: publicUrl, ...(context.authInfo === undefined ? {} : { who: context.authInfo.clientId, maintainer: ownerHere(context.authInfo.extra) || isMaintainer(context.authInfo.clientId, typeof context.authInfo.extra?.['githubId'] === 'number' ? context.authInfo.extra['githubId'] : undefined) }) }), { onerror: problem => log(`live: mcp: ${problem.message}`) });
    nodeMcp = toNodeHandler(mcpHandler, { onerror: problem => log(`live: mcp: ${problem.message}`) });
  }

  const live: Live = {
    ...(options.attach === true ? { handle, upgrade } : {}),
    port,
    url: publicUrl,
    state,
    dropSubscribers() {
      for (const socket of sockets.clients) socket.close(1008, 'the key was changed');
    },
    watching: key => subscribers.get(key)?.size ?? 0,
    heldChanged: () => heldChanged.size,
    async setContent(page, content) {
      const problems = contentProblems(registry.definition, page, content);
      if (problems.length > 0) return problems;
      handedIn.set(page, { content, definition: registry.definition, problems });
      // What it names is in use, so the clean-up of unused files leaves it (0135). Before anything is awaited.
      registry.noteContent(page, content);
      await inTurn(() => refreshKeys([...states.keys()].filter(key => key.startsWith(`page:${page}:`))));
      return [];
    },
    async close() {
      stopListening();
      clearInterval(heartbeat);
      await mcpHandler?.close();
      for (const socket of sockets.clients) socket.close(1001, 'the service is stopping');
      await new Promise<void>(resolve => sockets.close(() => resolve()));
      server.closeAllConnections();
      await new Promise<void>(resolve => server.close(() => resolve()));
      await gateway.close();
    },
  };
  return live;
}
