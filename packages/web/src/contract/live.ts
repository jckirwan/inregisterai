/**
 * A call that stays live: a site's own tool, such as a GraphQL subscription, says when there is a newer answer (0098).
 * The tool holds the connection, its token and its reconnecting. Nothing here opens one.
 */

/** Where a stream says what it knows. Neither does anything once the stream was ended. */
export interface LiveSink {
  /**
   * A newer answer to the call, whole, as the call `returns` it. Or a function from the last answer to the next, for a
   * stream that sends one change: it gives a new object, and never changes the one it is given. With no last answer, or
   * a fetch on its way, the function is not run and the call is asked again.
   */
  next(answer: unknown): void;
  /** Something changed and there is no answer with it, such as after a lost connection: the call is asked again. */
  changed(): void;
}

/**
 * Opens the stream for one question and returns the way to end it. It is opened when the first part of a page shows the
 * answer, and ended a moment after the last one stops (`LIVE_LINGER`), unless one shows it again by then.
 */
export type LiveCall = (input: Readonly<Record<string, unknown>>, sink: LiveSink) => () => void;
