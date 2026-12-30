import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { logLine } from './log-line.ts';
import type { DrawReply, DrawRequest } from './draw-loop.ts';

const DRAW_TIMEOUT = 15_000;
/** The first pause before a new process, once two in a row were ended with no page drawn between. Each one after is twice as long. */
const FIRST_PAUSE = 1_000;
const LONGEST_PAUSE = 5_000;

/**
 * The variables of the service's own environment that a drawing process is given: what a program needs to run, the time zone and
 * language a date is written in, and the mode. Any other is left out, by not being on this list, since the service may hold keys, a
 * database's address and whatever its host sets, and drawing needs none of them.
 */
const GIVEN_ENV = ['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'TMPDIR', 'TEMP', 'TMP', 'LD_LIBRARY_PATH', 'TZ', 'LANG', 'LC_ALL', 'NODE_ENV'];
const drawingEnv = (): Record<string, string> => Object.fromEntries(GIVEN_ENV.flatMap(name => (process.env[name] === undefined ? [] : [[name, process.env[name]]])));

/** A page that took longer than its time to draw. */
export class DrawTooLong extends Error {
  constructor() {
    super('Drawing the page took too long.');
  }
}

/** The drawing itself failed: the process answered, and would answer the same again. Any other failure is the process's own. */
export class DrawFailed extends Error {}

/** The page came to more HTML than `most` allows. It was measured where it was drawn, and never sent. */
export class DrawTooLarge extends DrawFailed {}

export interface PageDrawerSettings {
  /** The most one page may take to draw, in milliseconds. Its process is then ended, and the next page starts a new one. Default 15 seconds. */
  readonly timeout?: number;
  /** The most a page may wait for its turn, in milliseconds. Default four times `timeout`, and the longest pause. */
  readonly longestWait?: number;
  /** Drop what the drawing process prints. A page's problems can quote its content, so a drawer given a visitor's data says nothing. */
  readonly silent?: boolean;
  /** Options every page is drawn with, such as the definition. Sent once to each drawing process, not with each page. */
  readonly held?: Readonly<Record<string, unknown>>;
  /** The most memory a drawing process may fill, in megabytes. Past it Node ends the process, and the next page starts a new one. */
  readonly memory?: number;
  /** The most bytes of HTML one page may come to. Left out, there is no limit. */
  readonly most?: number;
}

/** A page asked for. */
interface Asked {
  readonly id: number;
  readonly options: Readonly<Record<string, unknown>>;
  readonly resolve: (html: string) => void;
  readonly reject: (problem: Error) => void;
  /** Runs while it waits for its turn, and then again while it is drawn. */
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Draws pages to HTML in a process of its own, started when the first page is asked for. Whatever it prints goes to standard error.
 *
 * The process is given one page at a time, so the page that takes too long, or ends the process, is known, and it alone fails:
 * the pages waiting are drawn in a new process. A process ended with no page drawn since the last one was brings a pause first.
 */
export class PageDrawer {
  readonly #file: string;
  readonly #args: readonly string[];
  readonly #settings: PageDrawerSettings;
  #held: Readonly<Record<string, unknown>> | undefined;
  #child: ChildProcess | undefined;
  #isReady = false;
  #next = 0;
  readonly #waiting: Asked[] = [];
  #drawing: Asked | undefined;
  /** How many processes in a row were ended with no page drawn between them. */
  #ended = 0;
  #pause: ReturnType<typeof setTimeout> | undefined;

  /** `file` is the drawing process's script. `args` are handed to it. It is run by the same program as the service. */
  constructor(file: string, args: readonly string[] = [], settings: PageDrawerSettings = {}) {
    this.#file = file;
    this.#args = args;
    this.#settings = settings;
    this.#held = settings.held;
  }

  get #longestWait(): number {
    return this.#settings.longestWait ?? 4 * (this.#settings.timeout ?? DRAW_TIMEOUT) + LONGEST_PAUSE;
  }

  #start(): void {
    const child = spawn(process.execPath, [...(this.#settings.memory === undefined || process.versions['bun'] !== undefined ? [] : [`--max-old-space-size=${this.#settings.memory}`]), this.#file, ...this.#args], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: drawingEnv() });
    this.#child = child;
    for (const stream of [child.stdout, child.stderr] as (Readable | null)[]) {
      if (this.#settings.silent === true) stream?.resume();
      // What it prints can quote a page's content, so each line is made plain and says where it came from.
      else if (stream !== null) createInterface({ input: stream }).on('line', line => process.stderr.write(`drawing: ${logLine(line)}\n`));
    }
    // A process that is not ready in the longest any page waits is not waited for either.
    const starting = setTimeout(() => {
      if (this.#child !== child) return;
      child.kill('SIGKILL');
      this.#gone(child, new Error('The drawing process did not start in time.'));
    }, this.#longestWait);
    child.on('message', (reply: DrawReply) => {
      // A process that was ended may still have said something. Only the current one is heard.
      if (this.#child !== child) return;
      if (reply.id === 0) {
        clearTimeout(starting);
        this.#isReady = true;
        this.#hand(child);
        return this.#turn();
      }
      const drawn = this.#drawing;
      if (drawn?.id !== reply.id) return;
      this.#ended = 0;
      this.#drawing = undefined;
      clearTimeout(drawn.timer);
      if ('error' in reply) drawn.reject(reply.tooLarge === true ? new DrawTooLarge(reply.error) : new DrawFailed(reply.error));
      else drawn.resolve(reply.html);
      this.#turn();
    });
    child.on('error', problem => {
      clearTimeout(starting);
      this.#gone(child, problem);
    });
    child.once('exit', code => {
      clearTimeout(starting);
      this.#gone(child, new Error(`The drawing process stopped${code === null ? '' : ` with code ${code}`}.`));
    });
  }

  /** The current process is no more. The page it was drawing fails. One that never got ready would not the next time either, so then every page does. */
  #gone(child: ChildProcess, problem: Error): void {
    if (this.#child !== child) return;
    const failed = this.#isReady ? [] : this.#waiting.splice(0);
    if (this.#drawing !== undefined) failed.push(this.#drawing);
    this.#leave();
    for (const asked of failed) {
      clearTimeout(asked.timer);
      asked.reject(problem);
    }
    this.#turn();
  }

  /** Lets go of the current process, so nothing it still does is heard. */
  #leave(): ChildProcess | undefined {
    const child = this.#child;
    this.#child = undefined;
    this.#isReady = false;
    this.#drawing = undefined;
    this.#ended += 1;
    return child;
  }

  /** Gives the process the next page, when it has none, and starts one when there is none. */
  #turn(): void {
    if (this.#drawing !== undefined || this.#waiting.length === 0) return;
    if (this.#child === undefined) {
      if (this.#pause !== undefined) return;
      if (this.#ended < 2) return this.#start();
      this.#pause = setTimeout(() => {
        this.#pause = undefined;
        if (this.#waiting.length > 0) this.#start();
      }, Math.min(FIRST_PAUSE * 2 ** (this.#ended - 2), LONGEST_PAUSE));
      return;
    }
    if (!this.#isReady) return;
    const asked = this.#waiting.shift() as Asked;
    clearTimeout(asked.timer);
    this.#drawing = asked;
    asked.timer = setTimeout(() => {
      this.#leave()?.kill('SIGKILL');
      asked.reject(new DrawTooLong());
      this.#turn();
    }, this.#settings.timeout ?? DRAW_TIMEOUT);
    try {
      this.#child.send({ id: asked.id, options: asked.options } satisfies DrawRequest);
    } catch (problem) {
      // Nothing was sent, so nothing is waited for: a timer left behind would end the process under another page.
      clearTimeout(asked.timer);
      this.#drawing = undefined;
      asked.reject(problem instanceof Error ? problem : new Error(String(problem)));
      this.#turn();
    }
  }

  #hand(child: ChildProcess | undefined): void {
    const { most } = this.#settings;
    if (this.#held !== undefined || most !== undefined) child?.send({ id: 0, options: this.#held ?? {}, ...(most === undefined ? {} : { most }) } satisfies DrawRequest);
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
  draw(options: Readonly<Record<string, unknown>>): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const id = (this.#next += 1);
      const timer = setTimeout(() => {
        this.#waiting.splice(this.#waiting.findIndex(one => one.id === id), 1);
        reject(new Error('The page waited too long for the pages asked for before it. Ask for it again.'));
      }, this.#longestWait);
      this.#waiting.push({ id, options, resolve, reject, timer });
      this.#turn();
    });
  }

  close(signal: NodeJS.Signals = 'SIGTERM'): void {
    const failed = [...(this.#drawing === undefined ? [] : [this.#drawing]), ...this.#waiting.splice(0)];
    const child = this.#leave();
    this.#ended = 0;
    clearTimeout(this.#pause);
    this.#pause = undefined;
    const gone = new Error('The drawing process was closed.');
    for (const asked of failed) {
      clearTimeout(asked.timer);
      asked.reject(gone);
    }
    child?.kill(signal);
  }
}
