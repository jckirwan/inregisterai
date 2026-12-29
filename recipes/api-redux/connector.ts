/**
 * Sends contract calls through the API functions a site already has: the ones its thunks (createAsyncThunk or hand-written)
 * or sagas call. Register the functions, not the thunks. The contract keeps the one cache, so these keep no answer.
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

/** One of the site's functions, fitted to a call. It gives back the parsed body, not a Response or a wrapper. */
export type SiteFunction = (input: Readonly<Record<string, unknown>>, options: { readonly signal?: AbortSignal }) => Promise<unknown>;

/** A call with no function yet is sent as the contract wrote it, as the generated client would. */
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

/** The contract reads a numeric `status` on a refusal. Common places a status is kept are looked in. */
function asError(call: string, problem: unknown): unknown {
  const { status, statusCode, response } = (problem ?? {}) as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } };
  if (problem instanceof Error && typeof status === 'number') return problem;
  const code = [status, response?.status, statusCode].find(one => typeof one === 'number');
  if (code === undefined) return problem;
  return Object.assign(new Error(`The call "${call}" failed with status ${code}.`, { cause: problem }), { status: code });
}

/** Rejects as soon as the ask is aborted, also when the site's function takes no signal. */
function orAborted(work: Promise<unknown>, signal: AbortSignal | undefined): Promise<unknown> {
  if (signal === undefined) return work;
  return new Promise((resolve, reject) => {
    const stop = (): void => reject(signal.reason);
    if (signal.aborted) stop();
    signal.addEventListener('abort', stop, { once: true });
    void work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

export function reduxApiConnector(functions: Readonly<Record<string, SiteFunction>>, rest: SiteConnector = sendAsWritten): SiteConnector {
  return async request => {
    const { name, signal } = request;
    const send = Object.hasOwn(functions, name) ? functions[name] : undefined;
    if (send === undefined) return rest(request);
    signal?.throwIfAborted();
    try {
      return await orAborted(send({ ...request.input, ...request.files }, signal === undefined ? {} : { signal }), signal);
    } catch (problem) {
      signal?.throwIfAborted();
      throw asError(name, problem);
    }
  };
}
