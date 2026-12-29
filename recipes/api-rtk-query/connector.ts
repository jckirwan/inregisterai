/**
 * Sends contract calls through the RTK Query endpoints a site already has, so its own baseQuery (address, auth headers,
 * retries), queryFn and transformResponse still run. The contract keeps the one cache: every query is asked again and its
 * entry is taken out of RTK Query's cache once it has answered. Needs @reduxjs/toolkit 2.16 or newer.
 */

/** The same shape as InRegisterAi's `Connector` and `ConnectorRequest`. Written here so this file stands alone. */
export interface SiteRequest {
  readonly name: string;
  readonly api?: string;
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
  /** For a call that sends files: the whole body, as a form. */
  readonly form?: FormData;
  /** And the files alone, by field. A function of yours is given them with the rest of the input. */
  readonly files?: Readonly<Record<string, Blob | readonly Blob[]>>;
  readonly input: Readonly<Record<string, unknown>>;
  readonly signal?: AbortSignal;
}
export type SiteConnector = (request: SiteRequest) => Promise<unknown>;

/** What is used of a `createApi` result. */
export interface RtkApi {
  readonly endpoints: object;
  readonly util: { readonly getRunningQueryThunk: unknown; readonly removeQueryData: unknown };
}

type Arg = (input: Readonly<Record<string, unknown>>) => unknown;

/** Which endpoint answers a call. `arg` turns the call's input into the endpoint's argument, when they differ. */
export type Route<Endpoint extends string> =
  | { readonly query: Endpoint; readonly arg?: Arg }
  | { readonly mutation: Endpoint; readonly arg?: Arg };

interface Started extends PromiseLike<unknown> {
  abort(): void;
  unwrap(): Promise<unknown>;
}

interface Used {
  readonly endpoints: Readonly<Record<string, { initiate(arg: unknown, options: object): unknown }>>;
  readonly util: {
    getRunningQueryThunk(endpoint: string, arg: unknown): unknown;
    removeQueryData(endpoint: string, arg: unknown, options: { onlyIfUnused: boolean }): unknown;
  };
}

/** A call with no route yet is sent as the contract wrote it, as the generated client would. */
const sendAsWritten: SiteConnector = async request => {
  const response = await fetch(request.url, {
    method: request.method,
    headers: { ...request.headers },
    ...(request.form !== undefined ? { body: request.form } : request.body === undefined ? {} : { body: request.body }),
    ...(request.signal === undefined ? {} : { signal: request.signal }),
  });
  if (!response.ok) throw Object.assign(new Error(`The call "${request.name}" failed with status ${response.status}.`), { status: response.status });
  // A success with no body, such as a 204, is an empty answer.
  const text = await response.text();
  return text === '' ? {} : (JSON.parse(text) as unknown);
};

/** RTK Query's error shapes, as the error the contract reads: a numeric `status` when the backend refused. */
function asError(call: string, problem: unknown): Error {
  const { status, originalStatus, message } = (problem ?? {}) as { status?: unknown; originalStatus?: unknown; message?: unknown };
  // A refusal whose body is not JSON comes as PARSING_ERROR, with the real status beside it.
  const code = typeof status === 'number' ? status : status === 'PARSING_ERROR' && typeof originalStatus === 'number' && originalStatus >= 400 ? originalStatus : undefined;
  const why = code !== undefined ? ` with status ${code}` : typeof status === 'string' ? `: ${status}` : typeof message === 'string' ? `: ${message}` : '';
  return Object.assign(new Error(`The call "${call}" failed${why}.`, { cause: problem }), code === undefined ? {} : { status: code });
}

/** Waits for a request that was already on its way, unless this ask is aborted first. */
function waitFor(work: PromiseLike<unknown>, signal: AbortSignal | undefined): Promise<unknown> {
  if (signal === undefined) return Promise.resolve(work);
  return new Promise((resolve, reject) => {
    const stop = (): void => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
    void Promise.resolve(work).then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

export function rtkQueryConnector<Api extends RtkApi>(
  api: Api,
  dispatch: (action: never) => unknown,
  routes: Readonly<Record<string, Route<keyof Api['endpoints'] & string>>>,
  rest: SiteConnector = sendAsWritten,
): SiteConnector {
  const used = api as unknown as Used;
  const run = dispatch as (action: unknown) => unknown;

  /** The answer of a request this connector started. An abort is passed on to it. */
  async function answer(call: string, started: Started, signal: AbortSignal | undefined): Promise<unknown> {
    const stop = (): void => started.abort();
    signal?.addEventListener('abort', stop, { once: true });
    try {
      // fetchBaseQuery writes a success with no body as null. The contract's empty answer is {}.
      return (await started.unwrap()) ?? {};
    } catch (problem) {
      signal?.throwIfAborted();
      throw asError(call, problem);
    } finally {
      signal?.removeEventListener('abort', stop);
    }
  }

  return async request => {
    const { name, signal } = request;
    const route = Object.hasOwn(routes, name) ? routes[name] : undefined;
    if (route === undefined) return rest(request);
    signal?.throwIfAborted();
    const endpointName: string = 'query' in route ? route.query : route.mutation;
    const endpoint = used.endpoints[endpointName];
    if (endpoint === undefined) throw new Error(`The call "${name}" is routed to the endpoint "${endpointName}", which the api does not have.`);
    const input = { ...request.input, ...request.files };
    const arg = route.arg === undefined ? input : route.arg(input);

    // `track: false`: the mutation's result is not put in the store.
    if ('mutation' in route) return answer(name, run(endpoint.initiate(arg, { track: false })) as Started, signal);

    const running = (): Started | undefined => run(used.util.getRunningQueryThunk(endpointName, arg)) as Started | undefined;
    // RTK Query hands a running request to whoever asks next. It was sent before this ask, so wait for it, then send ours.
    for (let other = running(); other !== undefined; other = running()) {
      await waitFor(other, signal);
      signal?.throwIfAborted();
    }
    const started = run(endpoint.initiate(arg, { subscribe: false, forceRefetch: true })) as Started;
    try {
      return await answer(name, started, signal);
    } finally {
      // Out of RTK's cache, unless a part of the site that has not moved yet is showing it, or has asked again.
      if (running() === undefined) run(used.util.removeQueryData(endpointName, arg, { onlyIfUnused: true }));
    }
  };
}
