/**
 * Sends the contract's calls to a Laravel app: the site's own code, from the `api-laravel` recipe. It asks for JSON, carries
 * Sanctum's CSRF token on writes, writes a query the way PHP reads it, and throws each refusal with its status and, for
 * validation, the message of each field. It keeps no answer. It sends only to the page's own origin, or the one `origin` names,
 * and follows no redirect, so your token and cookies go nowhere else.
 */

/** One call, as the contract hands it over. The same shape as the contract's `ConnectorRequest`. */
export interface LaravelRequest {
  readonly name: string;
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
  /** For a call that sends files: the whole body, as a form. */
  readonly form?: FormData;
  readonly input: Readonly<Record<string, unknown>>;
  readonly signal?: AbortSignal;
}

export interface LaravelOptions {
  /** Default: the page's `fetch`. */
  readonly fetch?: typeof fetch;
  /** The cookies page code can read. Default `document.cookie`. */
  readonly cookies?: () => string;
  /** The one other origin to send to, exactly as `https://api.example.com`. The page's own is always taken. */
  readonly origin?: string;
  /** Sanctum's cookie route. Default `/sanctum/csrf-cookie` on the same address as the call. */
  readonly csrfCookie?: string;
  /** `include` when Laravel is on another subdomain than the page. Default `same-origin`. */
  readonly credentials?: RequestCredentials;
  /** The longest to wait for the cookie, in milliseconds. Default 10000. */
  readonly wait?: number;
}

/** A call Laravel refused. */
export class LaravelError extends Error {
  readonly call: string;
  readonly status: number;
  /** For a 422: each field's messages, by Laravel's name for it, such as `tags.0`. Otherwise empty. */
  readonly errors: Readonly<Record<string, readonly string[]>>;
  /** For a 429: the seconds Laravel asks you to wait. */
  readonly retryAfter?: number;
  constructor(call: string, status: number, message: string, errors: Readonly<Record<string, readonly string[]>> = {}, retryAfter?: number) {
    super(message);
    this.name = 'LaravelError';
    this.call = call;
    this.status = status;
    this.errors = errors;
    if (retryAfter !== undefined) this.retryAfter = retryAfter;
  }
}

/** The first message of each field of a refused save. Empty for any other error. */
export function fieldErrors(error: unknown): Readonly<Record<string, string>> {
  if (!(error instanceof LaravelError)) return {};
  return Object.fromEntries(Object.entries(error.errors).flatMap(([field, messages]) => (messages[0] === undefined ? [] : [[field, messages[0]]])));
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** `tags[]=a`, `filter[author]=x`, `1` and `0` for yes and no, which Laravel's `boolean` rule takes and `true` it does not. */
function write(query: URLSearchParams, name: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    const stem = name.replace(/\[\]$/, '');
    value.forEach((one: unknown, index) => write(query, typeof one === 'object' && one !== null ? `${stem}[${index}]` : `${stem}[]`, one));
  } else if (isRecord(value)) {
    for (const [key, one] of Object.entries(value)) write(query, `${name}[${key}]`, one);
  } else query.append(name, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
}

/** The address with its query written again from what the caller gave, so no type is lost. */
function address(request: LaravelRequest): string {
  const at = request.url.indexOf('?');
  if (at === -1) return request.url;
  const given = new URLSearchParams(request.url.slice(at + 1));
  const query = new URLSearchParams();
  for (const name of new Set(given.keys())) {
    if (Object.hasOwn(request.input, name)) write(query, name, request.input[name]);
    else for (const value of given.getAll(name)) query.append(name, value);
  }
  return `${request.url.slice(0, at)}?${query.toString()}`;
}

/** Waits for `promise`, and stops waiting when the caller aborts. The promise itself goes on: others may be waiting. */
function until(promise: Promise<void>, signal: AbortSignal | undefined): Promise<void> {
  if (signal === undefined) return promise;
  return new Promise((resolve, reject) => {
    const abort = (): void => reject(signal.reason);
    if (signal.aborted) return abort();
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

async function refused(call: string, response: Response): Promise<LaravelError> {
  const body: unknown = await response.json().catch(() => undefined);
  const message = isRecord(body) && typeof body['message'] === 'string' && body['message'] !== '' ? body['message'] : `The call "${call}" failed with status ${response.status}.`;
  const errors = isRecord(body) && isRecord(body['errors']) ? body['errors'] : {};
  const fields = Object.fromEntries(Object.entries(errors).flatMap(([field, said]) => (Array.isArray(said) ? [[field, said.filter((one): one is string => typeof one === 'string')]] : [])));
  const after = Number(response.headers.get('retry-after') ?? Number.NaN);
  return new LaravelError(call, response.status, message, fields, Number.isFinite(after) ? after : undefined);
}

export function laravelConnector(options: LaravelOptions = {}): (request: LaravelRequest) => Promise<unknown> {
  const send = options.fetch ?? ((input: string, init?: RequestInit) => fetch(input, init));
  const cookies = options.cookies ?? ((): string => document.cookie);
  const credentials = options.credentials ?? 'same-origin';
  /** One ask for the cookie per address, shared by every write waiting for it. */
  const asked = new Map<string, Promise<void>>();

  /** The address as `fetch` would read it, refused unless it is the page's origin or the named one. What is checked is what is sent. */
  const trusted = (address: string, call: string): string => {
    const page = (globalThis as { readonly location?: { readonly href: string; readonly origin: string } }).location;
    let target: URL | undefined;
    try {
      target = new URL(address, page?.href);
    } catch {
      target = undefined;
    }
    if (target === undefined || !/^https?:$/.test(target.protocol) || (target.origin !== page?.origin && target.origin !== options.origin)) {
      throw new Error(`The call "${call}" was not sent: its origin is neither the page's nor the one "origin" names.`);
    }
    return target.href;
  };

  const ask = (route: string): Promise<void> => {
    const asking = (async (): Promise<void> => {
      const response = await send(route, { credentials, redirect: 'error', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(options.wait ?? 10_000) });
      if (!response.ok) throw await refused('csrf-cookie', response);
    })();
    asked.set(route, asking);
    // A failure is not kept: the next write asks again.
    asking.catch(() => {
      if (asked.get(route) === asking) asked.delete(route);
    });
    return asking;
  };

  const token = (): string | undefined => {
    const found = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(cookies())?.[1];
    if (found === undefined) return undefined;
    try {
      return decodeURIComponent(found);
    } catch {
      // A cookie that cannot be read is no token: Laravel answers 419 and a new one is asked for.
      return undefined;
    }
  };

  return async request => {
    const writes = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
    const url = trusted(address(request), request.name);
    // Both addresses are checked before anything goes out.
    const route = trusted(options.csrfCookie ?? new URL('/sanctum/csrf-cookie', url).href, request.name);
    const once = (): Promise<Response> => {
      const csrf = writes ? token() : undefined;
      return send(url, {
        method: request.method,
        headers: { ...request.headers, accept: 'application/json', ...(csrf === undefined ? {} : { 'x-xsrf-token': csrf }) },
        credentials,
        // A redirect would take the token, and on a 307 the body, to wherever it points.
        redirect: 'error',
        ...(request.form !== undefined ? { body: request.form } : request.body === undefined ? {} : { body: request.body }),
        ...(request.signal === undefined ? {} : { signal: request.signal }),
      });
    };
    let had: Promise<void> | undefined;
    if (writes) {
      had = asked.get(route) ?? ask(route);
      await until(had, request.signal);
    }
    request.signal?.throwIfAborted();
    let response = await once();
    // 419: the token ran out. Nothing was done, so the write is safe to send once more with a new one.
    if (writes && response.status === 419) {
      const newer = asked.get(route);
      await until(newer === undefined || newer === had ? ask(route) : newer, request.signal);
      request.signal?.throwIfAborted();
      response = await once();
    }
    if (!response.ok) throw await refused(request.name, response);
    // Laravel's `noContent()` has nothing to parse.
    if (response.status === 204) return {};
    return (await response.json()) as unknown;
  };
}
