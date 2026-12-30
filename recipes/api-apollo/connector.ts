/**
 * A connector for a site that already has an Apollo Client 4. Copy this file into the site.
 * Every query and mutation is `no-cache`, so Apollo's cache never holds a second copy of an answer. The site's own link
 * chain runs as always.
 */
import { ApolloLink } from '@apollo/client/link';
import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client/errors';
import type { ApolloClient, DefaultContext, DocumentNode, OperationVariables } from '@apollo/client';

/** How one call is asked for with Apollo. */
export interface ApolloCall {
  /** One operation: a query for a call that reads, a mutation for one that changes. `gql` or a generated document. */
  readonly document: DocumentNode;
  /** Takes the call's answer out of `data`, in the shape the call card gives in `returns`. */
  readonly pick: (data: Record<string, unknown>) => unknown;
  /** Set it to take what came when some fields failed. Left out, any error refuses the whole answer. */
  readonly partial?: boolean;
}

/** What the connector reads of a request. The contract's `ConnectorRequest` fits it. */
export interface ApolloRequest {
  readonly name: string;
  readonly headers: Readonly<Record<string, string>>;
  /** The files of a call that sends some, by field. */
  readonly files?: Readonly<Record<string, Blob | readonly Blob[]>>;
  readonly input: Readonly<Record<string, unknown>>;
  readonly signal?: AbortSignal;
}

export interface ApolloOptions<R extends ApolloRequest> {
  /** The site's own client. It is not changed. */
  readonly client: ApolloClient;
  /** By call name. */
  readonly calls: Readonly<Record<string, ApolloCall>>;
  /** Sends the calls that have no document here, while a site moves over one call at a time. */
  readonly otherwise?: (request: R) => Promise<unknown>;
  /** Say so when a link of the client sends files in variables, such as an upload link. Left out, a call with files is refused: the usual link would send an empty object for each. */
  readonly sendsFiles?: boolean;
}

/** A call that was refused. Its message holds nothing the server said, so it is safe to show. */
export class ApolloRefusal extends Error {
  readonly call: string;
  readonly status: number;
  constructor(call: string, status: number) {
    super(`The call "${call}" was refused with status ${status}.`);
    this.name = 'ApolloRefusal';
    this.call = call;
    this.status = status;
  }
}

/** Where `statusLink` leaves the way to read the response, in an operation's context. */
const HELD = 'inRegister';
interface Held {
  response?: () => unknown;
}

/**
 * Put it first in the client's link chain. A server that answers 401 with `application/graphql-response+json` reaches
 * Apollo as GraphQL errors with no status, and this is how the connector still learns it.
 */
export const statusLink = new ApolloLink((operation, forward) => {
  const held = operation.getContext()[HELD] as Held | undefined;
  if (held !== undefined) held.response = () => operation.getContext()['response'];
  return forward(operation);
});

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

const failed = (status: unknown): status is number => typeof status === 'number' && (status < 200 || status >= 300);

/** Apollo's error as a refusal with a status. An abort, a network failure and a link's own error are passed on. */
function refusalOf(call: string, error: unknown, held: Held): unknown {
  const http = (held.response?.() as { status?: unknown } | undefined)?.status;
  if (CombinedGraphQLErrors.is(error)) {
    const code = error.errors.map(one => BY_CODE.get(one.extensions?.['code'])).find(status => status !== undefined);
    return new ApolloRefusal(call, failed(http) ? http : (code ?? 502));
  }
  if (ServerError.is(error) || ServerParseError.is(error)) return new ApolloRefusal(call, failed(error.statusCode) ? error.statusCode : 502);
  return error;
}

/** Rejects as soon as the signal aborts, also when a link in the site's chain does not listen to it. */
function orAborted<T>(work: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (signal === undefined) return work;
  return new Promise((resolve, reject) => {
    const stop = (): void => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

export function apolloConnector<R extends ApolloRequest = ApolloRequest>(options: ApolloOptions<R>): (request: R) => Promise<unknown> {
  const { client } = options;
  return async request => {
    const call = Object.hasOwn(options.calls, request.name) ? options.calls[request.name] : undefined;
    if (call === undefined) {
      if (options.otherwise !== undefined) return options.otherwise(request);
      throw new Error(`The call "${request.name}" has no GraphQL document. Add it to "calls".`);
    }
    const operation = call.document.definitions.find(definition => definition.kind === 'OperationDefinition')?.operation;
    if (operation !== 'query' && operation !== 'mutation') throw new Error(`The call "${request.name}" needs a query or a mutation, not a ${operation ?? 'fragment'}.`);
    if (request.files !== undefined && options.sendsFiles !== true) throw new Error(`The call "${request.name}" sends files, and this Apollo client was not said to. Give it a link that can, then "sendsFiles: true".`);
    request.signal?.throwIfAborted();

    const held: Held = {};
    // A context given here replaces the one in the client's defaults, so that one is carried over.
    const defaults = (operation === 'query' ? client.defaultOptions.query?.context : client.defaultOptions.mutate?.context) as DefaultContext | undefined;
    const context: DefaultContext = {
      ...defaults,
      headers: { ...(defaults?.['headers'] as Record<string, string> | undefined), ...request.headers },
      fetchOptions: { ...(defaults?.['fetchOptions'] as RequestInit | undefined), ...(request.signal === undefined ? {} : { signal: request.signal }) },
      // Without this, two asks made at once share one request.
      queryDeduplication: false,
      [HELD]: held,
    };
    const shared = { variables: { ...request.input, ...request.files } as OperationVariables, context, fetchPolicy: 'no-cache', errorPolicy: call.partial === true ? 'all' : 'none' } as const;

    let result: { data?: unknown; error?: unknown };
    try {
      const work: Promise<{ data?: unknown; error?: unknown }> =
        operation === 'query' ? client.query({ ...shared, query: call.document }) : client.mutate({ ...shared, mutation: call.document });
      result = await orAborted(work, request.signal);
    } catch (error) {
      request.signal?.throwIfAborted();
      throw refusalOf(request.name, error, held);
    }
    request.signal?.throwIfAborted();
    const data = result.data as Record<string, unknown> | null | undefined;
    // With `partial`, Apollo answers where it would have thrown. With no data at all it is still a refusal.
    if (data === null || data === undefined || (result.error !== undefined && Object.values(data).every(value => value === null))) {
      throw refusalOf(request.name, result.error, held) ?? new ApolloRefusal(request.name, 502);
    }
    try {
      return call.pick(data);
    } catch {
      throw new ApolloRefusal(request.name, 502);
    }
  };
}
