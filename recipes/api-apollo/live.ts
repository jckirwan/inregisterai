/**
 * Keeps contract calls live with subscriptions, through the site's own Apollo Client 4. Copy this file into the site.
 * Apollo's link holds the connection, its sign-in and its reconnecting. Nothing is written to Apollo's cache.
 */
import type { ApolloClient, DocumentNode } from '@apollo/client';

/** The subscription of one call. The call's input becomes the variables. */
export interface LiveDocument {
  readonly document: DocumentNode;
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

export interface LiveOptions {
  readonly client: ApolloClient;
  /** By call name. */
  readonly calls: Readonly<Record<string, LiveDocument>>;
  /**
   * The `graphql-ws` client the site gave to `GraphQLWsLink`. Messages sent while the connection was down are lost, and
   * Apollo does not say it was, so this is how the call is asked again once it is back.
   */
  readonly socket?: { on(event: 'connected' | 'closed', listener: () => void): () => void };
  /** For the site's logs. What was shown stays. */
  readonly onProblem?: (call: string, problem: unknown) => void;
}

/**
 * Runs `run` each time the connection comes back after it was lost, and returns the way to stop. The client's own
 * `wasRetry` is not used: it is false after a normal close by the server.
 */
function onReconnect(socket: NonNullable<LiveOptions['socket']>, run: () => void): () => void {
  let lost = false;
  const stops = [
    socket.on('closed', () => {
      lost = true;
    }),
    socket.on('connected', () => {
      if (lost) run();
      lost = false;
    }),
  ];
  return () => stops.forEach(stop => stop());
}

/** For `live` of `createContractLayer`. */
export function apolloLive({ client, calls, socket, onProblem }: LiveOptions): Record<string, LiveCall> {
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
    const stopHearing = socket === undefined ? undefined : onReconnect(socket, () => sink.changed());
    const running = client.subscribe({ query: one.document, variables: { ...input }, fetchPolicy: 'no-cache' }).subscribe({
      next: ({ data, error }) => {
        const told = data as Record<string, unknown> | null | undefined;
        if (error !== undefined) onProblem?.(name, error);
        else if (told === undefined || told === null) return;
        else if (one.pick !== undefined) picked(name, () => one.pick?.(told), sink);
        else if (one.change !== undefined) sink.next((last: unknown) => one.change?.(last, told));
        else sink.changed();
      },
      error: problem => onProblem?.(name, problem),
    });
    return () => {
      stopHearing?.();
      running.unsubscribe();
    };
  };
  return Object.fromEntries(Object.entries(calls).map(([name, one]) => [name, open(name, one)]));
}
