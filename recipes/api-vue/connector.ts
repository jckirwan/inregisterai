/**
 * Sends the calls of the InRegisterAi contract through what a Vue site already has: a function per call, such as the
 * request under a Pinia action or a Vue Query `queryFn`, and an ofetch instance (or Nuxt's `$fetch`) for the rest.
 * It keeps no answer. A refusal is an error with a numeric `status`. Put this file in your own code.
 */

/** One call, ready to send, as the contract's client hands it to a connector. */
export interface Request {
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

/** A function of your own that sends one call. Give it the signal to your request, so an abort stops it. */
export type Ask = (input: Readonly<Record<string, unknown>>, options: { readonly signal: AbortSignal | undefined; readonly request: Request }) => Promise<unknown>;

/** The part of an ofetch instance that is used. */
export type Fetcher = (url: string, options: { method: string; headers: Record<string, string>; body?: string | FormData; signal?: AbortSignal; retry: 0; baseURL: '' }) => Promise<unknown>;

export interface VueConnectorOptions {
  /** By call name, such as `books.list`. These come first. */
  readonly calls?: Readonly<Record<string, Ask>>;
  /** Sends every call that `calls` does not name, to the address the contract gives. */
  readonly fetcher?: Fetcher;
  /** The API `fetcher` is for, by its name in the contract. Left out, it is your own backend, and a call to any other API is refused. */
  readonly api?: string;
}

export function vueConnector({ calls = {}, fetcher, api }: VueConnectorOptions): (request: Request) => Promise<unknown> {
  return async request => {
    const { signal } = request;
    signal?.throwIfAborted();
    const own = Object.hasOwn(calls, request.name) ? calls[request.name] : undefined;
    let send: () => Promise<unknown>;
    if (own !== undefined) send = () => own({ ...request.input, ...request.files }, { signal, request });
    else if (fetcher !== undefined) {
      // An instance may add your token to everything it sends, so it is never used for an API it was not given for.
      if (request.api !== api) throw new Error(`The call "${request.name}" was not sent: it goes to ${request.api === undefined ? 'your own backend' : `the API "${request.api}"`}, and this "fetcher" is for ${api === undefined ? 'your own backend' : `"${api}"`}.`);
      send = () =>
        fetcher(request.url, {
          method: request.method,
          headers: { ...request.headers },
          ...(request.form !== undefined ? { body: request.form } : request.body === undefined ? {} : { body: request.body }),
          ...(signal === undefined ? {} : { signal }),
          // ofetch tries a failed read again by itself. The contract's cache already decides when to ask again.
          retry: 0,
          // The address is already whole. An instance's own base address must not go in front of it.
          baseURL: '',
        });
    } else throw new Error(`Nothing here sends the call "${request.name}". Add it to "calls", or give a "fetcher".`);
    try {
      return await (signal === undefined ? send() : unlessAborted(send, signal));
    } catch (error) {
      throw withStatus(error);
    }
  };
}

/** Rejects as soon as the signal aborts, even when the function underneath takes no notice of it. */
function unlessAborted(send: () => Promise<unknown>, signal: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const stop = (): void => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
    new Promise(sent => sent(send())).then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

/** ofetch's FetchError already has `status`. axios keeps it on `response`, others say `statusCode`. */
function withStatus(error: unknown): unknown {
  if (typeof error !== 'object' || error === null) return error;
  const held = error as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } };
  if (typeof held.status === 'number') return error;
  const status = [held.statusCode, held.response?.status].find(found => typeof found === 'number');
  if (status === undefined) return error;
  return Object.assign(new Error(error instanceof Error ? error.message : `The call was refused with status ${status}.`, { cause: error }), { status });
}
