/**
 * Sends the contract's calls through the site's own axios instance, so its interceptors, base address, params serializer,
 * XSRF settings and refresh logic still run. It keeps no answer: the contract's cache is the only one.
 */
import type { AxiosInstance, AxiosRequestConfig } from 'axios';

/** What the connector reads of a request the contract client hands it. */
export interface ContractRequest {
  readonly name?: string;
  readonly api?: string;
  readonly method: string;
  /** The whole address, with the query string. */
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
  /** For a call that sends files: the whole body, as a form. */
  readonly form?: FormData;
  readonly input: Readonly<Record<string, unknown>>;
  readonly signal?: AbortSignal;
}

export interface AxiosConnectorOptions {
  /** Say true when a response interceptor of the instance already resolves with the data, not the response. */
  readonly unwrapped?: boolean;
  /** The API this instance is for, by its name in the contract. Left out, it is your own backend, and a call to any other API is refused. */
  readonly api?: string;
}

/** The address as the instance should be given it, so its base address is in it exactly once. */
function address(url: string, base: string | undefined): { url: string; baseURL?: string } {
  const root = base?.replace(/\/+$/, '') ?? '';
  if (root !== '' && url.startsWith(`${root}/`)) return { url: url.slice(root.length) };
  // Another host, or another path of this one, given whole: nothing goes in front of it.
  return /^([a-z][a-z\d+.-]*:)?\/\//i.test(url) ? { url, baseURL: '' } : { url };
}

/** The query as values, for the site's own serializer. A field the caller gave as a list stays a list. */
function query(url: string, input: Readonly<Record<string, unknown>>): { url: string; params?: Record<string, string | string[]> } {
  const at = url.indexOf('?');
  if (at === -1) return { url };
  const found = new URLSearchParams(url.slice(at + 1));
  const params = Object.fromEntries([...new Set(found.keys())].map(field => [field, Array.isArray(input[field]) ? found.getAll(field) : (found.get(field) ?? '')]));
  return { url: url.slice(0, at), params };
}

/** The HTTP status on whatever was thrown, if it carries one. */
function statusOn(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const { status, response } = error as { status?: unknown; response?: { status?: unknown } | null };
  const found = response?.status ?? status;
  return typeof found === 'number' ? found : undefined;
}

/** A refusal with a numeric `status`, even when an interceptor threw something else in its place. */
function refusal(error: unknown, status: number): Error {
  if (error instanceof Error && (error as Error & { status?: unknown }).status === status) return error;
  return Object.assign(new Error(`The call was refused with status ${status}.`, { cause: error }), { status });
}

const succeeded = (status: number): boolean => status >= 200 && status < 300;

export function axiosConnector(api: AxiosInstance, options: AxiosConnectorOptions = {}): (request: ContractRequest) => Promise<unknown> {
  return async request => {
    // The instance adds your headers and tokens to everything it sends, so it is never used for an API it was not given for.
    if (request.api !== options.api) throw new Error(`The call "${request.name ?? request.url}" was not sent: it goes to ${request.api === undefined ? 'your own backend' : `the API "${request.api}"`}, and this axios instance is for ${options.api === undefined ? 'your own backend' : `"${options.api}"`}.`);
    const to = address(request.url, api.defaults.baseURL);
    // Only a site with its own serializer has the address taken apart. Without one it is sent exactly as it was written.
    const split = api.defaults.paramsSerializer === undefined ? { url: to.url } : query(to.url, request.input);
    // Heard before any interceptor, so the status is known however the instance reshapes its errors.
    let refused: number | undefined;
    const config: AxiosRequestConfig = {
      ...to,
      ...split,
      method: request.method,
      headers: { ...request.headers },
      // Given as a value, so the instance's interceptors and transforms see what they are used to seeing.
      ...(request.form !== undefined ? { data: request.form } : request.body === undefined ? {} : { data: JSON.parse(request.body) as unknown }),
      ...(request.signal === undefined ? {} : { signal: request.signal }),
      responseType: 'json',
      validateStatus: status => {
        refused = succeeded(status) ? undefined : status;
        return succeeded(status);
      },
    };
    let result: unknown;
    try {
      result = await api.request(config);
    } catch (error) {
      const status = request.signal?.aborted === true ? undefined : (statusOn(error) ?? refused);
      throw status === undefined ? error : refusal(error, status);
    }
    // axios writes a success with no body as "". The contract's empty answer is {}.
    if (options.unwrapped === true) return result === '' ? {} : result;
    const response = result as { status?: unknown; data?: unknown } | undefined;
    // An interceptor that resolves a failed response has not made it an answer.
    if (typeof response?.status === 'number' && !succeeded(response.status)) throw refusal(result, response.status);
    return response?.data === '' ? {} : response?.data;
  };
}
