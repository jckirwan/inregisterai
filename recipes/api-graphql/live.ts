/**
 * Keeps contract calls live with GraphQL subscriptions, through the site's own `graphql-ws` client. Copy this file into the
 * site. The client holds the connection, its sign-in and its reconnecting. This only passes on what it says.
 */

/** What is used of a `graphql-ws` client. */
export interface SubscriptionClient {
  subscribe(
    payload: { query: string; variables?: Record<string, unknown> | null },
    sink: { next(result: { data?: Record<string, unknown> | null | undefined; errors?: readonly unknown[] | undefined }): void; error(problem: unknown): void; complete(): void },
  ): () => void;
  on(event: 'connected' | 'closed', listener: () => void): () => void;
}

/** The subscription of one call. The call's input becomes the variables. */
export interface LiveDocument {
  readonly document: string;
  /** The whole new answer, when each message holds one. */
  readonly pick?: (data: Record<string, unknown>) => unknown;
  /** The next answer from the last one, when a message holds one change. Give a new object. */
  readonly change?: (last: unknown, data: Record<string, unknown>) => unknown;
  // With neither, a message means "something changed", and the call is asked again.
}

export interface LiveSink {
  next(answer: unknown): void;
  changed(): void;
}
export type LiveCall = (input: Readonly<Record<string, unknown>>, sink: LiveSink) => () => void;

/**
 * Runs `run` each time the client's connection comes back after it was lost, and returns the way to stop. Messages sent
 * while it was down are lost. The client's own `wasRetry` is not used: it is false after a normal close by the server.
 */
function onReconnect(client: SubscriptionClient, run: () => void): () => void {
  let lost = false;
  const stops = [
    client.on('closed', () => {
      lost = true;
    }),
    client.on('connected', () => {
      if (lost) run();
      lost = false;
    }),
  ];
  return () => stops.forEach(stop => stop());
}

/** For `live` of `createContractLayer`. `onProblem` is for the site's logs: what was shown stays. */
export function graphqlLive(client: SubscriptionClient, calls: Readonly<Record<string, LiveDocument>>, onProblem?: (call: string, problem: unknown) => void): Record<string, LiveCall> {
  /** A tool may close its connection, and every stream on it, when a handler throws. So a `pick` that throws is only told. */
  const picked = (name: string, pick: () => unknown, sink: LiveSink): void => {
    let answer: unknown;
    try {
      answer = pick();
    } catch (problem) {
      onProblem?.(name, problem);
      return;
    }
    sink.next(answer);
  };
  const open = (name: string, one: LiveDocument): LiveCall => (input, sink) => {
    const stopHearing = onReconnect(client, () => sink.changed());
    const stop = client.subscribe(
      { query: one.document, variables: { ...input } },
      {
        next: ({ data, errors }) => {
          if (errors !== undefined && errors.length > 0) onProblem?.(name, errors);
          else if (data === undefined || data === null) return;
          else if (one.pick !== undefined) picked(name, () => one.pick?.(data), sink);
          else if (one.change !== undefined) sink.next((last: unknown) => one.change?.(last, data));
          else sink.changed();
        },
        error: problem => onProblem?.(name, problem),
        complete: () => undefined,
      },
    );
    return () => {
      stopHearing();
      stop();
    };
  };
  return Object.fromEntries(Object.entries(calls).map(([name, one]) => [name, open(name, one)]));
}
