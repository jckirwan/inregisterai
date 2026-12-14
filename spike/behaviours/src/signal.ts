/**
 * SPIKE. The smallest signals that answer the question: a value that knows who read it, and an effect that runs again only
 * when a value it read changes. No framework. About forty lines, so the cost of "reactive without React" is plain to see.
 */

/** The effect running now. A value read while it runs adds it to its readers. */
let running: Effect | undefined;

interface Effect {
  run(): void;
  alive: boolean;
  /** The values it read last time, so it can leave them before it reads again. */
  readonly from: Set<Set<Effect>>;
}

/** How many times any effect has run. The spike reads it to show an update touched only the readers of what changed. */
export const counts = { effects: 0 };

export interface Signal<T> {
  /** Reads the value, and, inside an effect, follows it. */
  get(): T;
  /** Reads the value without following it. */
  peek(): T;
  /** Sets the value. Only the effects that read it run again, and only if it really changed. */
  set(next: T): void;
}

export function signal<T>(start: T): Signal<T> {
  let value = start;
  const readers = new Set<Effect>();
  return {
    get() {
      if (running !== undefined) {
        readers.add(running);
        running.from.add(readers);
      }
      return value;
    },
    peek: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const reader of [...readers]) if (reader.alive) reader.run();
    },
  };
}

/** Runs `body` now and again each time a value it read changes. Hands back a function that stops it. */
export function effect(body: () => void): () => void {
  const self: Effect = {
    alive: true,
    from: new Set(),
    run() {
      for (const readers of self.from) readers.delete(self);
      self.from.clear();
      const before = running;
      running = self;
      counts.effects += 1;
      try {
        body();
      } finally {
        running = before;
      }
    },
  };
  self.run();
  return () => {
    self.alive = false;
    for (const readers of self.from) readers.delete(self);
  };
}

/** Runs `body` without following anything it reads, as an event handler does. */
export function untracked<T>(body: () => T): T {
  const before = running;
  running = undefined;
  try {
    return body();
  } finally {
    running = before;
  }
}
