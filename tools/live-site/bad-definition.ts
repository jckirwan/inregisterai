/**
 * The scenario that guards the rule "a site never goes blank because of its registry" (issue 247).
 *
 * The registry's socket is stood in for: the page is handed an index with a composition missing (as the hosted
 * registry once served, when its image lacked the recipes), and then a message that is not JSON at all. Each time the
 * site must keep drawing its page, log exactly one console error that names the cause, and throw no page error.
 *
 * Unlike the rest of the gate, a console error here is expected: it is what is asserted.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Browser } from 'playwright';

const BAD_SHARED_LIST = 'the shared list has no entry named';
const BAD_JSON = 'the message is not valid JSON';

/** The index as the registry sent it, with the first composition that another card uses taken out of the list of pieces. */
export function withoutAComposition(text: string, definition: Definition = readDefinition()): string | undefined {
  const index = JSON.parse(text) as { pieces: Record<string, string> };
  const used = new Set<string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (typeof value === 'object' && value !== null) {
      for (const [key, inner] of Object.entries(value)) {
        if (key === 'use' && typeof inner === 'string') used.add(inner);
        else walk(inner);
      }
    }
  };
  for (const card of Object.values(definition.entries)) walk(card.composition);
  const name = [...used].find(candidate => Object.hasOwn(index.pieces, `block:${candidate}`));
  if (name === undefined) return undefined;
  delete index.pieces[`block:${name}`];
  return JSON.stringify(index);
}

interface Definition {
  readonly entries: Readonly<Record<string, { composition?: unknown }>>;
}

/** What the site was built from, to see which compositions its cards use. */
const readDefinition = (): Definition => JSON.parse(readFileSync(resolve(import.meta.dir, '..', '..', 'generated', 'web', 'definition.json'), 'utf8')) as Definition;

export async function checkBadDefinitions(browser: Browser, options: { base: string; route: string; log: (line: string) => void }): Promise<string[]> {
  const failures: string[] = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('crash', () => pageErrors.push('the page crashed'));
  let sentBad = false;
  await page.routeWebSocket(/\/live$/, ws => {
    const server = ws.connectToServer();
    ws.onMessage(message => server.send(message));
    server.onMessage(message => {
      if (typeof message !== 'string') return ws.send(message);
      try {
        const sent = JSON.parse(message) as { type?: string; key?: string; version?: number; value?: string };
        if (sent.type === 'state' && sent.key === 'index' && typeof sent.value === 'string') {
          const bad = withoutAComposition(sent.value);
          if (bad !== undefined) {
            sentBad = true;
            ws.send(JSON.stringify({ ...sent, version: (sent.version ?? 0) + 1, value: bad }));
            // And one that is not even JSON, as a different value so it is not taken for the same message.
            ws.send(JSON.stringify({ ...sent, version: (sent.version ?? 0) + 2, value: '{not json' }));
            return;
          }
        }
      } catch {
        // Passed on as it is.
      }
      ws.send(message);
    });
  });
  await page.goto(new URL(options.route, options.base).href, { waitUntil: 'load' });
  await page.waitForFunction(() => (document.querySelector('main')?.childElementCount ?? 0) > 0, undefined, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForTimeout(2_000);
  const drawn = await page.evaluate(() => (document.querySelector('main')?.childElementCount ?? 0) > 0);
  const cannot = errors.filter(text => text.includes(BAD_SHARED_LIST));
  const notJson = errors.filter(text => text.includes(BAD_JSON));
  if (!sentBad) failures.push('Bad definitions: the scenario found no composition to take out of the definition, so it checked nothing.');
  if (!drawn) failures.push(`Bad definitions: ${options.route} went blank after the registry sent a definition missing a composition.`);
  if (pageErrors.length > 0) failures.push(`Bad definitions: a page error was thrown: ${pageErrors[0]}`);
  if (cannot.length !== 1) failures.push(`Bad definitions: expected one console error naming the missing entry, saw ${cannot.length}.`);
  if (notJson.length !== 1) failures.push(`Bad definitions: expected one console error for the malformed message, saw ${notJson.length}.`);
  const others = errors.filter(text => !text.includes(BAD_SHARED_LIST) && !text.includes(BAD_JSON));
  if (others.length > 0) failures.push(`Bad definitions: an unexpected console error: ${others[0]}`);
  options.log(`Bad definitions: the page stayed drawn, ${cannot.length + notJson.length} console errors logged as expected.`);
  await closeWithin(() => context.close(), 5_000);
  return failures;
}

/**
 * Close a browser or a context, but never wait on it for long. In CI the context that routed the /live socket can hang
 * on close after the scenario has finished; the result is already known, so a slow close must not hold the gate.
 */
export async function closeWithin(close: () => Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    close().catch(() => undefined),
    new Promise<void>(done => { timer = setTimeout(done, ms); }),
  ]);
  if (timer !== undefined) clearTimeout(timer);
}
