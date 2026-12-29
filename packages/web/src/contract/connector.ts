/**
 * How a site's own way of talking to a backend registers into the contract: Redux Toolkit, GraphQL, a site's existing functions
 * or anything else. The contract keeps the names, the shapes and the one cache. A connector only sends a call and gives back the
 * answer. It keeps no answer of its own, so there is never a second copy to go stale (0023).
 */

/** One call, ready to send. The path is filled in and every value the site gives is in place. */
export interface ConnectorRequest {
  /** The call's name in the contract, such as `books.list`. */
  readonly name: string;
  /** The API it goes to, or left out for the app's own backend. */
  readonly api?: string;
  /** For a call that names only its API, such as a GraphQL one, this is `POST`, `url` is the API's address, and `body` is the whole input. */
  readonly method: string;
  /** The whole address, with the query string. */
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  /** The JSON body, already written out. Left out for a call that sends files. */
  readonly body?: string;
  /** For a call that sends files (0158): the whole body as a form, for a tool that sends it as it is. No `content-type` is in `headers`: the tool sets it from the form. */
  readonly form?: FormData;
  /** For a call that sends files: the files alone, by field, for a tool with its own way to send them. They are not in `input`. */
  readonly files?: Readonly<Record<string, Blob | readonly Blob[]>>;
  /** What the caller gave, with the call's fixed values added, before any of it went into the address or the body. */
  readonly input: Readonly<Record<string, unknown>>;
  readonly signal?: AbortSignal;
}

/** Sends one call and answers with the parsed body. A refusal is thrown as an error with a numeric `status`. */
export type Connector = (request: ConnectorRequest) => Promise<unknown>;
