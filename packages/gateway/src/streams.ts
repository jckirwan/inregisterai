/**
 * A live answer held open by the gateway (0159): the backend's stream on one side, one page's request on the other. The
 * token stays on this side. Nothing is shared between two requests, so what one visitor is sent never reaches another.
 *
 * What goes to the page is one JSON object on each line: `{"next": answer}`, `{"changed": true}`, and last `{"end": why}`.
 * An empty line now and then says the line is still open.
 */

/** What a backend's stream says: the whole newest answer, or only that it changed, and the page asks the call again. */
export type GatewaySaid = { readonly next: unknown } | { readonly changed: true };

/**
 * Why a stream ended. `renew`: its session is no longer good, so the page asks the call, which renews it or finds the
 * visitor gone. `later`: it was open for as long as one may be. `failed`: the backend's stream did. After any of them
 * the page may open another. `signed-out` is never written: the line is cut, and what was not read yet goes with it.
 */
export type StreamEnd = 'renew' | 'later' | 'failed' | 'signed-out';

export interface StreamOptions {
  /** How often the session is asked about again, in milliseconds, so a sign-out on another copy of the server ends it here. Default 30 seconds. */
  readonly recheck?: number;
  /** The longest one is open, in milliseconds, after which the page opens another with the session it has then. Default 5 minutes. */
  readonly life?: number;
  /** The most one visitor may have open at once, across their tabs, in this copy of the server. Default 8. */
  readonly each?: number;
  /** The most open at once in this copy of the server. Default 1000. */
  readonly atOnce?: number;
}

export const STREAM_RECHECK = 30_000;
export const STREAM_LIFE = 5 * 60_000;
export const STREAMS_EACH = 8;
export const STREAMS_AT_ONCE = 1000;
/** How often an empty line is sent. A page that hears nothing for three of them takes the stream as lost. */
export const STREAM_BEAT = 15_000;
/** How much may wait for a slow page to read, in bytes. Past it, nothing more is taken from the backend. */
const WAITING = 64 * 1024;
/** The most one event of a backend may be, in characters. */
const MOST_EVENT = 1024 * 1024;

export interface HeldStream {
  readonly body: ReadableStream<Uint8Array>;
  end(why: StreamEnd): void;
}

export interface StreamToHold {
  /** Opens the backend's stream. The signal aborts when this one ends, whatever ended it. */
  readonly open: (signal: AbortSignal) => AsyncIterable<GatewaySaid>;
  /** Is the session still good? A throw is "cannot tell", which ends it too: the page then goes by its calls. */
  readonly good?: () => Promise<boolean>;
  /** Signed out here. Asked with nothing awaited between it and each thing written. */
  readonly gone: () => boolean;
  /** Why the backend's stream stopped with an error: its token was refused, or anything else. */
  readonly refused: () => boolean;
  readonly recheck: number;
  readonly life: number;
  readonly beat?: number;
  /** Runs once, when it has ended. */
  readonly done: (why: StreamEnd) => void;
}

const written = new TextEncoder();
const lineOf = (value: unknown): Uint8Array => written.encode(`${JSON.stringify(value)}\n`);
/** A timer of a stream must not keep a program running. */
const quiet = <T>(timer: T): T => {
  (timer as { unref?: () => void }).unref?.();
  return timer;
};

export function holdStream(held: StreamToHold): HeldStream {
  const over = new AbortController();
  let ended = false;
  let room: (() => void) | undefined;
  let page: ReadableStreamDefaultController<Uint8Array> | undefined;
  let stopped: () => void = () => undefined;
  const stop = new Promise<'over'>(done => (stopped = () => done('over')));
  const timers: ReturnType<typeof setInterval>[] = [];

  const end = (why: StreamEnd): void => {
    if (ended) return;
    ended = true;
    for (const timer of timers) clearInterval(timer);
    stopped();
    room?.();
    try {
      // After a sign-out nothing more is given, also of what is waiting to be read.
      if (why === 'signed-out') page?.error(new Error('The stream ended.'));
      else {
        page?.enqueue(lineOf({ end: why }));
        page?.close();
      }
    } catch {
      // The page has left already.
    }
    held.done(why);
    over.abort();
  };

  const body = new ReadableStream<Uint8Array>(
    {
      start(controller) {
        page = controller;
        // Said at once, so the page and anything between knows it is open.
        controller.enqueue(written.encode('\n'));
      },
      pull() {
        room?.();
        room = undefined;
      },
      cancel: () => end('later'),
    },
    new ByteLengthQueuingStrategy({ highWaterMark: WAITING }),
  );

  const pump = async (): Promise<void> => {
    const said = held.open(over.signal)[Symbol.asyncIterator]();
    for (;;) {
      const step = await Promise.race([said.next(), stop]);
      if (step === 'over') {
        // Not waited for: a stream that takes no notice of its signal must hold nothing here.
        void Promise.resolve(said.return?.()).catch(() => undefined);
        return;
      }
      if (step.done === true) return end('later');
      while (!ended && (page?.desiredSize ?? 0) <= 0) await new Promise<void>(go => (room = go));
      if (ended) return;
      if (held.gone()) return end('signed-out');
      page?.enqueue(lineOf('next' in step.value ? { next: step.value.next } : { changed: true }));
    }
  };

  timers.push(
    quiet(
      setInterval(() => {
        if ((page?.desiredSize ?? 0) > 0) page?.enqueue(written.encode('\n'));
      }, held.beat ?? STREAM_BEAT),
    ),
    // A little less for some, so streams opened together do not all open again together.
    quiet(setTimeout(() => end('later'), held.life * (0.9 + Math.random() * 0.1))),
  );
  const { good } = held;
  if (good !== undefined) {
    let asking = false;
    timers.push(
      quiet(
        setInterval(() => {
          // The last ask has had this long and said nothing.
          if (asking) return end('renew');
          asking = true;
          good().then(
            yes => {
              asking = false;
              if (!yes) end('renew');
            },
            () => end('renew'),
          );
        }, held.recheck),
      ),
    );
  }
  pump().catch(() => end(held.refused() ? 'renew' : 'failed'));
  return { body, end };
}

/** One event of a backend that streams server-sent events. */
export interface StreamEvent {
  /** Its name, or `message` when it has none. */
  readonly event: string;
  readonly data: string;
}

/** Reads an answer of server-sent events (`text/event-stream`), one event at a time. A refusal is thrown with its `status`. */
export async function* eventsOf(answer: Response): AsyncGenerator<StreamEvent, void, undefined> {
  if (!answer.ok || answer.body === null) {
    await answer.body?.cancel();
    throw Object.assign(new Error(`The stream was refused with status ${answer.status}.`), { status: answer.status });
  }
  const reader = answer.body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  let event = '';
  let data: string[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      // An event the backend did not finish is not one.
      if (done) return;
      rest += decoder.decode(value, { stream: true });
      // A lone "\r" at the very end may be the first half of "\r\n", so it waits for what follows.
      const lines = rest.split(/\r\n|\n|\r(?=[^])/);
      rest = lines.pop() ?? '';
      for (const line of lines) {
        if (line === '') {
          if (data.length > 0) yield { event: event === '' ? 'message' : event, data: data.join('\n') };
          event = '';
          data = [];
          size = 0;
          continue;
        }
        const colon = line.indexOf(':');
        const field = colon < 0 ? line : line.slice(0, colon);
        const text = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
        if (field === 'event') event = text;
        if (field === 'data') {
          data.push(text);
          size += text.length;
        }
      }
      if (rest.length + size > MOST_EVENT) throw new Error('An event of the stream is too large.');
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
