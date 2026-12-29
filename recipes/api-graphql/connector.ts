/**
 * A GraphQL connector over plain fetch: one document for each call in the contract. Copy this file into the site.
 * It keeps no answer. Every ask is a new request.
 */

/** How one call is asked for in GraphQL. */
export interface GraphQLCall {
  /** One operation: a query for a call that reads, a mutation for one that changes. */
  readonly document: string;
  /** Takes the call's answer out of `data`, in the shape the call card gives in `returns`. */
  readonly pick: (data: Record<string, unknown>) => unknown;
  /** Set it to take what came when some fields failed. Left out, any error refuses the whole answer. */
  readonly partial?: boolean;
}

/** What the connector reads of a request. The contract's `ConnectorRequest` fits it. */
export interface GraphQLRequest {
  readonly name: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly input: Readonly<Record<string, unknown>>;
  /** The files of a call that sends some, by field. */
  readonly files?: Readonly<Record<string, Blob | readonly Blob[]>>;
  readonly signal?: AbortSignal;
}

export interface GraphQLOptions<R extends GraphQLRequest> {
  /** The GraphQL address. */
  readonly endpoint: string;
  /** By call name. */
  readonly calls: Readonly<Record<string, GraphQLCall>>;
  /** The site's own fetch, such as one that adds a token. */
  readonly fetch?: (url: string, init: RequestInit) => Promise<Response>;
  readonly credentials?: RequestCredentials;
  /**
   * Sends every document by GET, for an API that is only read. A gateway sends only GET with a site's own token. The
   * variables are then in the address, where servers log them, so give it nothing private.
   */
  readonly useGet?: boolean;
  /** Sends the calls that have no document here, while a site moves over one call at a time. */
  readonly otherwise?: (request: R) => Promise<unknown>;
  /** For the site's logs. The server's error text is given here and never put on the thrown error. */
  readonly onRefusal?: (call: string, status: number, errors: readonly unknown[]) => void;
}

/** A call that was refused. Its message holds nothing the server said, so it is safe to show. */
export class GraphQLRefusal extends Error {
  readonly call: string;
  readonly status: number;
  constructor(call: string, status: number) {
    super(`The call "${call}" was refused with status ${status}.`);
    this.name = 'GraphQLRefusal';
    this.call = call;
    this.status = status;
  }
}

/** GraphQL gives an error no status. These are the codes many servers put in `extensions.code`. */
const BY_CODE: ReadonlyMap<unknown, number> = new Map([
  ['BAD_REQUEST', 400],
  ['BAD_USER_INPUT', 400],
  ['GRAPHQL_PARSE_FAILED', 400],
  ['GRAPHQL_VALIDATION_FAILED', 400],
  ['UNAUTHENTICATED', 401],
  ['FORBIDDEN', 403],
  ['NOT_FOUND', 404],
]);

/** The HTTP status when it says the call failed. With a success status: the first known code, or else 502. */
function statusOf(response: Response, errors: readonly unknown[]): number {
  if (!response.ok) return response.status;
  for (const error of errors) {
    const status = BY_CODE.get((error as { extensions?: { code?: unknown } } | null)?.extensions?.code);
    if (status !== undefined) return status;
  }
  return 502;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const MEDIA_TYPES = new Set(['application/graphql-response+json', 'application/json']);

/** The body, when it is JSON in one of the two media types of GraphQL over HTTP. */
async function bodyOf(response: Response, signal: AbortSignal | undefined): Promise<Record<string, unknown> | undefined> {
  const type = (response.headers.get('content-type') ?? '').split(';')[0] ?? '';
  if (!MEDIA_TYPES.has(type.trim().toLowerCase())) return undefined;
  try {
    const body: unknown = await response.json();
    return isRecord(body) ? body : undefined;
  } catch {
    signal?.throwIfAborted();
    // The parser's own message can quote the body, so it is not passed on.
    return undefined;
  }
}

/**
 * A document with files, as the GraphQL multipart request convention has it: the operation with a null where each file
 * goes, a map from each part to its place, then the files. The server must take it.
 */
function withFiles(document: string, input: Readonly<Record<string, unknown>>, files: Readonly<Record<string, Blob | readonly Blob[]>>): FormData {
  const places = Object.entries(files).flatMap(([field, given]) => (given instanceof Blob ? [[`variables.${field}`, given] as const] : given.map((file, index) => [`variables.${field}.${index}`, file] as const)));
  const holes = Object.fromEntries(Object.entries(files).map(([field, given]) => [field, given instanceof Blob ? null : given.map(() => null)]));
  const form = new FormData();
  form.append('operations', JSON.stringify({ query: document, variables: { ...input, ...holes } }));
  form.append('map', JSON.stringify(Object.fromEntries(places.map(([place], index) => [String(index), [place]]))));
  places.forEach(([, file], index) => form.append(String(index), file));
  return form;
}

export function graphqlConnector<R extends GraphQLRequest = GraphQLRequest>(options: GraphQLOptions<R>): (request: R) => Promise<unknown> {
  const send = options.fetch ?? ((url: string, init: RequestInit) => fetch(url, init));
  // The server must refuse one by GET too. This says so where it is written.
  const writes = options.useGet === true ? Object.entries(options.calls).find(([, call]) => /^\s*(?:#[^\n]*\n\s*)*mutation\b/.test(call.document)) : undefined;
  if (writes !== undefined) throw new Error(`The call "${writes[0]}" is a mutation, and "useGet" is for an API that is only read.`);
  return async request => {
    const call = Object.hasOwn(options.calls, request.name) ? options.calls[request.name] : undefined;
    if (call === undefined) {
      if (options.otherwise !== undefined) return options.otherwise(request);
      throw new Error(`The call "${request.name}" has no GraphQL document. Add it to "calls".`);
    }
    const headers = new Headers({ ...request.headers });
    headers.set('accept', 'application/graphql-response+json, application/json;q=0.9');
    const files = request.files !== undefined && Object.keys(request.files).length > 0 ? request.files : undefined;
    if (files !== undefined && options.useGet === true) throw new Error(`The call "${request.name}" sends files, and "useGet" is for an API that is only read.`);
    // With files, the type names the form's own boundary, so `fetch` writes it.
    if (files === undefined) headers.set('content-type', 'application/json');
    else headers.delete('content-type');
    // POST unless the site asks for GET: a document and its variables do not belong in an address.
    const parts = new URLSearchParams({ query: call.document, variables: JSON.stringify(request.input) });
    const response = await send(options.useGet === true ? `${options.endpoint}${options.endpoint.includes('?') ? '&' : '?'}${parts}` : options.endpoint, {
      ...(options.useGet === true ? { method: 'GET' } : { method: 'POST', body: files === undefined ? JSON.stringify({ query: call.document, variables: request.input }) : withFiles(call.document, request.input, files) }),
      headers,
      ...(options.credentials === undefined ? {} : { credentials: options.credentials }),
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    });
    const body = await bodyOf(response, request.signal);
    const said = body?.['errors'] ?? [];
    const errors: readonly unknown[] = Array.isArray(said) ? said : [said];
    const data = body?.['data'];
    const refuse = (): never => {
      const status = statusOf(response, errors);
      options.onRefusal?.(request.name, status, errors);
      throw new GraphQLRefusal(request.name, status);
    };
    if (!response.ok || (errors.length > 0 && call.partial !== true) || !isRecord(data)) return refuse();
    // With partial data, a root field that failed is null. When all of them are, nothing came.
    if (errors.length > 0 && Object.values(data).every(value => value === null)) return refuse();
    try {
      return call.pick(data);
    } catch {
      return refuse();
    }
  };
}
