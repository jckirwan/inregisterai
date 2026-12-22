import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { logLine } from './log-line.ts';
import type { DrawReply, DrawRequest } from './draw-loop.ts';

const DRAW_TIMEOUT = 15_000;

/** A page that took longer than its time to draw. */
export class DrawTooLong extends Error {
  constructor() {
    super('Drawing the page took too long.');
  }
}

/** The drawing itself failed: the process answered, and would answer the same again. Any other failure is the process's own. */
export class DrawFailed extends Error {}

export interface PageDrawerSettings {
  /** The most one page may take, in milliseconds. Default 15 seconds. */
  readonly timeout?: number;
  /** End the drawing process when a page takes too long, so a page that never ends holds nothing up. The next page starts a new one. */
  readonly endLate?: boolean;
  /** Drop what the drawing process prints. A page's problems can quote its content, so a drawer given a visitor's data says nothing. */
  readonly silent?: boolean;
  /** Options every page is drawn with, such as the definition. Sent once to each drawing process, not with each page. */
  readonly held?: Readonly<Record<string, unknown>>;
  /** The most memory a drawing process may fill, in megabytes. Past it Node ends the process, and the next page starts a new one. */
  readonly memory?: number;
}

/**
 * Draws pages to HTML in a process of its own, started when the first page is asked for.
 * If that process dies it is started again for the next page. Whatever it prints goes to standard error.
 */
export class PageDrawer {
  readonly #file: string;
  readonly #args: readonly string[];
  readonly #settings: PageDrawerSettings;
  #held: Readonly<Record<string, unknown>> | undefined;
  #child: ChildProcess | undefined;
  #ready: Promise<void> | undefined;
  #isReady = false;
  #next = 1;
  readonly #waiting = new Map<number, { resolve: (html: string) => void; reject: (problem: Error) => void; timer: ReturnType<typeof setTimeout> }>();

  /** `file` is the drawing process's script. `args` are handed to it. It is run by the same program as the service. */
  constructor(file: string, args: readonly string[] = [], settings: PageDrawerSettings = {}) {
    this.#file = file;
    this.#args = args;
    this.#settings = settings;
    this.#held = settings.held;
  }

  #start(): Promise<void> {
    if (this.#ready !== undefined) return this.#ready;
    const child = spawn(process.execPath, [...(this.#settings.memory === undefined || process.versions['bun'] !== undefined ? [] : [`--max-old-space-size=${this.#settings.memory}`]), this.#file, ...this.#args], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    this.#child = child;
    for (const stream of [child.stdout, child.stderr] as (Readable | null)[]) {
      if (this.#settings.silent === true) stream?.resume();
      // What it prints can quote a page's content, so each line is made plain and says where it came from.
      else if (stream !== null) createInterface({ input: stream }).on('line', line => process.stderr.write(`drawing: ${logLine(line)}\n`));
    }
    this.#ready = new Promise<void>((resolve, reject) => {
      child.on('error', reject);
      child.on('message', (reply: DrawReply) => {
        if (reply.id === 0) {
          if (this.#child !== child) return;
          this.#isReady = true;
          this.#hand(child);
          return resolve();
        }
        const waiting = this.#waiting.get(reply.id);
        if (waiting === undefined) return;
        this.#waiting.delete(reply.id);
        clearTimeout(waiting.timer);
        if ('error' in reply) waiting.reject(new DrawFailed(reply.error));
        else waiting.resolve(reply.html);
      });
      child.once('exit', code => {
        // After close() a new process may already be running. Only the current one is cleared.
        if (this.#child !== child) return;
        this.#child = undefined;
        this.#ready = undefined;
        this.#isReady = false;
        const gone = new Error(`The drawing process stopped${code === null ? '' : ` with code ${code}`}.`);
        reject(gone);
        for (const waiting of this.#waiting.values()) {
          clearTimeout(waiting.timer);
          waiting.reject(gone);
        }
        this.#waiting.clear();
      });
    });
    return this.#ready;
  }

  #hand(child: ChildProcess | undefined): void {
    if (this.#held !== undefined) child?.send({ id: 0, options: this.#held } satisfies DrawRequest);
  }

  /** The drawing process's id, while one runs. */
  get pid(): number | undefined {
    return this.#child?.pid;
  }

  /** Holds other options for every page asked for from now on, such as a new definition. */
  hold(held: Readonly<Record<string, unknown>>): void {
    this.#held = held;
    // A process still starting is handed them once it is ready.
    if (this.#isReady) this.#hand(this.#child);
  }

  /** Draws one page. `options` is what the web target's server drawer takes. */
  async draw(options: Readonly<Record<string, unknown>>): Promise<string> {
    await this.#start();
    const id = (this.#next += 1);
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        reject(new DrawTooLong());
        if (this.#settings.endLate === true) this.close('SIGKILL');
      }, this.#settings.timeout ?? DRAW_TIMEOUT);
      this.#waiting.set(id, { resolve, reject, timer });
      try {
        this.#child?.send({ id, options } satisfies DrawRequest);
      } catch (problem) {
        // Nothing was sent, so nothing is waited for: a timer left behind would end the process under another page.
        clearTimeout(timer);
        this.#waiting.delete(id);
        reject(problem instanceof Error ? problem : new Error(String(problem)));
      }
    });
  }

  close(signal: NodeJS.Signals = 'SIGTERM'): void {
    const child = this.#child;
    this.#child = undefined;
    this.#ready = undefined;
    this.#isReady = false;
    const gone = new Error('The drawing process was closed.');
    for (const waiting of this.#waiting.values()) {
      clearTimeout(waiting.timer);
      waiting.reject(gone);
    }
    this.#waiting.clear();
    child?.kill(signal);
  }
}
