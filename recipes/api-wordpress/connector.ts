/**
 * A connector for WordPress's built-in REST API (`/wp-json/wp/v2`). It sends one call with `fetch` and answers with the body.
 * It keeps nothing: the contract's one cache holds every answer. Its types are written out here so it compiles on its own.
 */

/** One call, ready to send, as the contract layer hands it over (`ConnectorRequest`). */
export interface WordPressRequest {
  readonly name: string;
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
  /** For a call that sends files: the whole body, as a form. */
  readonly form?: FormData;
  readonly signal?: AbortSignal;
}

export interface WordPressOptions {
  /** The calls that are lists. Each is answered `{ rows, total, pages }`, with the totals WordPress sends in headers. */
  readonly lists?: readonly string[];
  /**
   * The `wp_rest` nonce WordPress printed on the page, for calls as the signed-in WordPress user. It is sent only to the
   * page's own origin. Left out, every call is made as a visitor, with no cookie, and nothing is written.
   */
  readonly nonce?: () => string | undefined;
  /** The page's own origin. `location.origin` by default. */
  readonly origin?: string;
  readonly fetch?: (url: string, init: RequestInit) => Promise<Response>;
}

/** WordPress refused, or answered something that is not its REST API. `status` is what the contract layer reads. */
export class WordPressError extends Error {
  readonly call: string;
  readonly status: number;
  /** WordPress's own code, such as `rest_post_invalid_id`. */
  readonly code: string | undefined;
  /** WordPress's own message. It may hold HTML: show your own words, not this. */
  readonly detail: string | undefined;
  constructor(call: string, status: number, code?: string, detail?: string) {
    super(`The call "${call}" failed with status ${status}${code === undefined ? '' : ` (${code})`}.`);
    this.name = 'WordPressError';
    this.call = call;
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

const PAST_THE_END = 'rest_post_invalid_page_number';
/** The paged list's words for a direction, as WordPress writes them. */
const ORDERS: Readonly<Record<string, string>> = { ascending: 'asc', descending: 'desc' };

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** PHP writes empty custom fields as `[]`, and ACF as `false`. Both become `{}`, so one shape fits. */
function tidy(record: unknown): unknown {
  if (!isRecord(record)) return record;
  const empty = ['meta', 'acf'].filter(field => record[field] === false || (Array.isArray(record[field]) && (record[field] as unknown[]).length === 0));
  return empty.length === 0 ? record : { ...record, ...Object.fromEntries(empty.map(field => [field, {}])) };
}

export function wordpressConnector(options: WordPressOptions = {}): (request: WordPressRequest) => Promise<unknown> {
  const lists = new Set(options.lists ?? []);
  const send = options.fetch ?? ((url: string, init: RequestInit) => fetch(url, init));

  /** The address to ask. Without pretty permalinks it is `?rest_route=/wp/v2/posts`, so a second `?` becomes `&`. */
  function address(url: string, list: boolean): string {
    let at = url;
    const first = at.indexOf('?');
    if (first !== -1 && at.slice(first + 1).startsWith('rest_route=')) at = at.slice(0, first + 1) + at.slice(first + 1).replace('?', '&');
    return list ? at.replace(/([?&]order=)(ascending|descending)(?=&|$)/, (_all, before: string, word: string) => `${before}${ORDERS[word] ?? word}`) : at;
  }

  async function ask(request: WordPressRequest, url: string): Promise<{ body: unknown; headers: Headers }> {
    const here = options.origin ?? (globalThis as { location?: { origin?: string } }).location?.origin;
    const own = here !== undefined && new URL(url, here).origin === here;
    const nonce = own ? options.nonce?.() : undefined;
    const method = request.method.toUpperCase();
    if (method !== 'GET' && method !== 'HEAD' && !nonce) throw new WordPressError(request.name, 401, 'no_nonce', 'A write is sent only to this site, with its nonce.');
    for (const [header, value] of Object.entries(request.headers)) {
      // An application password never goes from a page. It belongs to the gateway's site-token source.
      if (header.toLowerCase() === 'authorization' && /^\s*basic\s/i.test(value)) throw new WordPressError(request.name, 401, 'password_in_page', 'Do not send an application password from a page.');
    }
    const response = await send(url, {
      method: request.method,
      headers: nonce ? { ...request.headers, 'X-WP-Nonce': nonce } : { ...request.headers },
      // The cookie goes only with the nonce. The browser's HTTP cache is passed by, so two asks send twice.
      credentials: nonce ? 'same-origin' : 'omit',
      cache: 'no-store',
      // A redirect would carry the nonce wherever it points.
      ...(nonce ? { redirect: 'error' as const } : {}),
      ...(request.form !== undefined ? { body: request.form } : request.body === undefined ? {} : { body: request.body }),
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    });
    // Done, and nothing to say. A 200 with no body is left to fail below: that is a PHP that stopped.
    if (response.status === 204) return { body: {}, headers: response.headers };
    let body: unknown;
    let readable = true;
    try {
      body = await response.json();
    } catch (error) {
      if (request.signal?.aborted) throw error;
      readable = false;
    }
    if (!response.ok) {
      const refusal = isRecord(body) ? body : {};
      const data = isRecord(refusal['data']) ? refusal['data'] : {};
      const stated = data['status'];
      const status = typeof stated === 'number' && Number.isInteger(stated) && stated >= 400 && stated <= 599 ? stated : response.status;
      throw new WordPressError(request.name, status, typeof refusal['code'] === 'string' ? refusal['code'] : undefined, typeof refusal['message'] === 'string' ? refusal['message'] : undefined);
    }
    // A PHP warning or a maintenance page in place of JSON.
    if (!readable) throw new WordPressError(request.name, 502, 'not_json');
    return { body, headers: response.headers };
  }

  function paged(request: WordPressRequest, body: unknown, headers: Headers): { rows: unknown[]; total: number; pages: number } {
    const count = (name: string): number => {
      const written = headers.get(name);
      // Never a made-up total. On another origin the headers must be exposed (see the README).
      if (written === null || !/^\d+$/.test(written)) throw new WordPressError(request.name, 502, 'no_totals', `The answer has no readable ${name} header.`);
      return Number(written);
    };
    if (!Array.isArray(body)) throw new WordPressError(request.name, 502, 'not_a_list');
    return { rows: body.map(tidy), total: count('X-WP-Total'), pages: count('X-WP-TotalPages') };
  }

  return async request => {
    const list = lists.has(request.name);
    const url = address(request.url, list);
    try {
      const { body, headers } = await ask(request, url);
      if (list) return paged(request, body, headers);
      return Array.isArray(body) ? body.map(tidy) : tidy(body);
    } catch (error) {
      // Past the last page is a 400 with no totals. Page 1 is asked for them, so the list can go to its last page.
      if (!(list && error instanceof WordPressError && error.code === PAST_THE_END)) throw error;
      const first = url.replace(/([?&]page=)\d+(?=&|$)/, '$11');
      if (first === url) throw error;
      const { body, headers } = await ask(request, first);
      return { ...paged(request, body, headers), rows: [] };
    }
  };
}
