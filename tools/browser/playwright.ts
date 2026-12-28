/**
 * Chromium, and WebKit where it is installed, for code that Bun runs: `import { chromium } from '<here>/tools/browser/playwright.ts'`.
 *
 * Playwright driven from Bun hangs at random, in launch or goto, and `chromium.connect` to a browser server never
 * connects. So Node drives the browser. This is Playwright's own out-of-process mode, which its bindings for other
 * languages use: `playwright-core/cli.js run-driver` runs under Node and talks to the browser, and this process holds only
 * the client, over a pipe. The API is the same, so a test or tool changes its import and nothing else.
 *
 * Each launch has a driver of its own, stopped when its browser closes. A driver whose parent exits stops by itself and
 * takes its browser with it.
 */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { devices, webkit as theirs } from 'playwright';
import type { Browser, BrowserContextOptions, BrowserType, LaunchOptions } from 'playwright';

interface Driver {
  readonly playwright: { readonly chromium: BrowserType; readonly webkit: BrowserType };
  stop(): Promise<void>;
}

// `oop` is Playwright's own entry, but not in its public types: an upgrade that moves it fails here, at once.
const core = createRequire(Bun.resolveSync('playwright/package.json', import.meta.dir))('playwright-core/lib/coreBundle') as { oop: { start(): Promise<Driver> } };

function startDriver(): Promise<Driver> {
  const node = Bun.which('node');
  if (node === null) throw new Error('A browser is driven by Node, and no `node` is on the PATH. Install Node 20 or later.');
  // Playwright forks its driver with process.execPath, which here is Bun. It forks before its first await.
  const own = process.execPath;
  process.execPath = node;
  try {
    return core.oop.start();
  } finally {
    process.execPath = own;
  }
}

async function launch(engine: 'chromium' | 'webkit', options?: LaunchOptions): Promise<Browser> {
  const driver = await startDriver();
  try {
    const browser = await driver.playwright[engine].launch(options);
    const close = browser.close.bind(browser);
    browser.close = async given => {
      try {
        await close(given);
      } finally {
        await driver.stop();
      }
    };
    return browser;
  } catch (failed) {
    await driver.stop();
    throw failed;
  }
}

export const chromium: Pick<BrowserType, 'launch'> = { launch: options => launch('chromium', options) };
/** The engine of every browser on an iPhone. A test that uses it asks `webkitInstalled` first. */
export const webkit: Pick<BrowserType, 'launch'> = { launch: options => launch('webkit', options) };

/**
 * Whether WebKit is on this machine. Asking starts no browser. In CI its files may be there without what they need from the
 * system, so only the job that installs both says `USE_WEBKIT=1`. There a test runs whatever is found, so it fails and is not
 * left out.
 */
export const webkitInstalled = (): boolean => process.env['USE_WEBKIT'] === '1' || (process.env['CI'] === undefined && existsSync(theirs.executablePath()));
/** The screen, the touch and the name of an iPhone, for a new page. */
export const iPhone = devices['iPhone 15 Pro'] as BrowserContextOptions;
/** The screen, the touch and the name of an Android phone, for a new page. */
export const pixel = devices['Pixel 7'] as BrowserContextOptions;
