/**
 * Sends the contract's calls with the functions the site already wrote for TanStack Query (`queryFn`, `mutationFn`) or SWR
 * (the fetcher). Only the function is used, never the tool's cache: the contract's cache is the only one.
 * A call with no function yet is sent as the contract's own client would send it, so calls can move one at a time.
 */

/** What the connector reads of a request the contract client hands it. */
export interface ContractRequest {
  readonly name: string;
  readonly method: string;
  /** The whole address, with the query string. */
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

/** One of the site's functions. It must throw when the backend refuses, and should hand `signal` to its request. */
export type SiteFunction = (input: Record<string, unknown>, context: { readonly signal: AbortSignal | undefined }) => unknown;

export interface FunctionsOptions {
  /** Where the status is on what the site's functions throw, when it is not `status` or `response.status`. */
  readonly statusOf?: (error: unknown) => number | undefined;
  /** Sends a call that has no function here. Default: a plain fetch. */
  readonly otherwise?: (request: ContractRequest) => Promise<unknown>;
}

const refused = (status: number, cause?: unknown): Error => Object.assign(new Error(`The call was refused with status ${status}.`, { cause }), { status });

async function plain(request: ContractRequest): Promise<unknown> {
  const response = await fetch(request.url, {
    method: request.method,
    headers: { ...request.headers },
    ...(request.form !== undefined ? { body: request.form } : request.body === undefined ? {} : { body: request.body }),
    ...(request.signal === undefined ? {} : { signal: request.signal }),
  });
  if (!response.ok) throw refused(response.status);
  // A success with no body, such as a 204, is an empty answer.
  const text = await response.text();
  return text === '' ? {} : (JSON.parse(text) as unknown);
}

function usualStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const { status, response } = error as { status?: unknown; response?: { status?: unknown } | null };
  const found = response?.status ?? status;
  return typeof found === 'number' ? found : undefined;
}

/** Rejects as soon as the signal does, even when the site's function never looks at it. */
function untilAborted(work: Promise<unknown>, signal: AbortSignal | undefined): Promise<unknown> {
  if (signal === undefined) return work;
  return new Promise((resolve, reject) => {
    const stop = (): void => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
    if (signal.aborted) stop();
  });
}

export function functionsConnector(functions: Readonly<Record<string, SiteFunction>>, options: FunctionsOptions = {}): (request: ContractRequest) => Promise<unknown> {
  return async request => {
    const own = Object.hasOwn(functions, request.name) ? functions[request.name] : undefined;
    if (own === undefined) return (options.otherwise ?? plain)(request);
    const { signal } = request;
    signal?.throwIfAborted();
    try {
      return await untilAborted((async () => own({ ...request.input, ...request.files }, { signal }))(), signal);
    } catch (error) {
      if (signal?.aborted === true) throw error;
      const status = options.statusOf?.(error) ?? usualStatus(error);
      if (status === undefined || (error instanceof Error && (error as Error & { status?: unknown }).status === status)) throw error;
      throw refused(status, error);
    }
  };
}
