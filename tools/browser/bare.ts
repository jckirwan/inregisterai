/**
 * Chromium with nothing of the debugger on, for a tool that times a page's own script.
 *
 * Playwright and DevTools turn the browser's `Runtime` domain on in every page. V8 then reads each script again for its source
 * positions, and evaluating a site's bundle looks about four times slower than it is for a visitor (issue 441). There is no way
 * to ask Playwright to leave it off. So this starts Chromium by itself and speaks to it over its own socket: only to open a page,
 * set its screen and its speed, and read at the end what the page has written down. The page does the measuring.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

/** How long the browser may take to start, or to answer. */
const WAIT = 30_000;

/** A slow phone's connection: 1.6 Mbps down, and 150 ms for each answer to begin. */
export const SLOW = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 } as const;

export interface Visit {
  readonly address: string;
  /** Runs in the page before any script of its own. */
  readonly before: string;
  /** Read in the page once `settle` has passed. It must give JSON. */
  readonly read: string;
  /** How long after the page is asked for to read it, in milliseconds. */
  readonly settle: number;
  /** How many times slower than this machine the processor is. */
  readonly slower: number;
}

export interface BareBrowser {
  /** Opens a page of its own, on a phone's screen, over a slow phone's connection and with nothing in its cache, and gives what `read` said. */
  visit<T>(visit: Visit): Promise<T>;
  close(): Promise<void>;
}

type Send = (method: string, params?: object, session?: string) => Promise<Record<string, unknown>>;

/** Asks over the browser's socket. Each question has a number, which its answer carries. */
async function ask(address: string): Promise<{ send: Send; close(): void }> {
  const socket = new WebSocket(address);
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve();
    socket.onerror = () => reject(new Error('Chromium did not open its socket.'));
  });
  const asked = new Map<number, { done(value: Record<string, unknown>): void; failed(error: Error): void }>();
  let last = 0;
  socket.onmessage = event => {
    const { id, result, error } = JSON.parse(String(event.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
    const waiting = id === undefined ? undefined : asked.get(id);
    if (waiting === undefined) return;
    asked.delete(id as number);
    if (error === undefined) waiting.done(result ?? {});
    else waiting.failed(new Error(`Chromium: ${error.message}`));
  };
  const send: Send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = (last += 1);
      const late = setTimeout(() => reject(new Error(`Chromium did not answer ${method}.`)), WAIT);
      asked.set(id, { done: value => (clearTimeout(late), resolve(value)), failed: error => (clearTimeout(late), reject(error)) });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId === undefined ? {} : { sessionId }) }));
    });
  return { send, close: () => socket.close() };
}

export async function launchBare(): Promise<BareBrowser> {
  const profile = mkdtempSync(join(tmpdir(), 'ir-bare-'));
  const browser = Bun.spawn([chromium.executablePath(), '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-extensions', '--disable-component-update', '--mute-audio', '--hide-scrollbars', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'], { stdout: 'ignore', stderr: 'pipe' });
  const stop = async (): Promise<void> => {
    browser.kill();
    await browser.exited;
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };
  try {
    const late = setTimeout(() => browser.kill(), WAIT);
    // It says its address on the way up. What it says later is not read.
    let said = '';
    const reader = browser.stderr.getReader();
    while (!/ws:\/\/\S+/.test(said)) {
      const { value, done } = await reader.read();
      if (done) throw new Error(`Chromium did not start. ${said.trim()}`);
      said += new TextDecoder().decode(value);
    }
    clearTimeout(late);
    void (async () => {
      while (!(await reader.read()).done);
    })();
    const { send, close } = await ask(/ws:\/\/\S+/.exec(said)?.[0] as string);
    return {
      async visit<T>({ address, before, read, settle, slower }: Visit): Promise<T> {
        const { browserContextId } = await send('Target.createBrowserContext');
        try {
          const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
          const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })) as { sessionId: string };
          const page = (method: string, params?: object): Promise<Record<string, unknown>> => send(method, params, sessionId);
          await page('Page.enable');
          await page('Page.addScriptToEvaluateOnNewDocument', { source: before });
          await page('Emulation.setDeviceMetricsOverride', { width: 412, height: 839, deviceScaleFactor: 2.625, mobile: true });
          await page('Emulation.setCPUThrottlingRate', { rate: slower });
          await page('Network.enable');
          await page('Network.emulateNetworkConditions', SLOW);
          await page('Page.navigate', { url: address });
          await Bun.sleep(settle);
          // Asked without turning the domain on, so nothing is read twice.
          const { result, exceptionDetails } = (await page('Runtime.evaluate', { expression: `JSON.stringify(${read})`, returnByValue: true })) as { result: { value?: string }; exceptionDetails?: unknown };
          if (exceptionDetails !== undefined || result.value === undefined) throw new Error(`The page could not be read: ${JSON.stringify(exceptionDetails)}`);
          return JSON.parse(result.value) as T;
        } finally {
          await send('Target.disposeBrowserContext', { browserContextId });
        }
      },
      async close() {
        close();
        await stop();
      },
    };
  } catch (failed) {
    await stop();
    throw failed;
  }
}
