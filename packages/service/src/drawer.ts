import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import type { DrawReply, DrawRequest } from './draw-loop.ts';

const DRAW_TIMEOUT = 15_000;

/**
 * Draws pages to HTML in a process of its own, started when the first page is asked for.
 * If that process dies it is started again for the next page. Whatever it prints goes to standard error.
 */
export class PageDrawer {
  readonly #file: string;
  readonly #args: readonly string[];
  #child: ChildProcess | undefined;
  #ready: Promise<void> | undefined;
  #next = 1;
  readonly #waiting = new Map<number, { resolve: (html: string) => void; reject: (problem: Error) => void; timer: ReturnType<typeof setTimeout> }>();

  /** `file` is the drawing process's script. `args` are handed to it. It is run by the same program as the service. */
  constructor(file: string, args: readonly string[] = []) {
    this.#file = file;
    this.#args = args;
  }

  #start(): Promise<void> {
    if (this.#ready !== undefined) return this.#ready;
    const child = spawn(process.execPath, [this.#file, ...this.#args], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    this.#child = child;
    child.stdout?.on('data', (chunk: Buffer) => process.stderr.write(chunk));
    child.stderr?.on('data', (chunk: Buffer) => process.stderr.write(chunk));
    this.#ready = new Promise<void>((resolve, reject) => {
      child.once('error', reject);
      child.on('message', (reply: DrawReply) => {
        if (reply.id === 0) return resolve();
        const waiting = this.#waiting.get(reply.id);
        if (waiting === undefined) return;
        this.#waiting.delete(reply.id);
        clearTimeout(waiting.timer);
        if ('error' in reply) waiting.reject(new Error(reply.error));
        else waiting.resolve(reply.html);
      });
      child.once('exit', code => {
        // After close() a new process may already be running. Only the current one is cleared.
        if (this.#child !== child) return;
        this.#child = undefined;
        this.#ready = undefined;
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

  /** Draws one page. `options` is what the web target's server drawer takes. */
  async draw(options: Readonly<Record<string, unknown>>): Promise<string> {
    await this.#start();
    const id = (this.#next += 1);
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        reject(new Error('Drawing the page took too long.'));
      }, DRAW_TIMEOUT);
      this.#waiting.set(id, { resolve, reject, timer });
      this.#child?.send({ id, options } satisfies DrawRequest);
    });
  }

  close(): void {
    const child = this.#child;
    this.#child = undefined;
    this.#ready = undefined;
    const gone = new Error('The drawing process was closed.');
    for (const waiting of this.#waiting.values()) {
      clearTimeout(waiting.timer);
      waiting.reject(gone);
    }
    this.#waiting.clear();
    child?.kill();
  }
}
