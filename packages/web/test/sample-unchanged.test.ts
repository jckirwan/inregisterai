import { beforeAll, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Record 0060 must change nothing for a public site with no sign-in: no gateway hop, no cookie, no new request and the
 * same bytes on the page. The pin was made by `dom/sample-unchanged.dom.ts` run on a copy of the product code before 0060
 * (main at 02a32f9), holding this site's own content: copy `definition/` and `registered/` into it, run `bun run
 * generate` there, then `bun packages/web/test/dom/sample-unchanged.dom.ts <that copy>` and `pinOf` below. Words and the
 * site's own blocks may change; the product code drawing them may not change a byte. Here the same script runs on this
 * code, and every page must send the same requests and draw the same HTML.
 *
 * The pin holds on every machine: the script fixes the time zone (a time atom shows its moment in the zone it runs in),
 * and each page names its language. Checked the same at UTC, UTC+13 and UTC-8, in English, French and German locales.
 */
interface Run {
  readonly pages: Readonly<Record<string, { readonly requests: readonly unknown[]; readonly html: string } | readonly string[]>>;
  readonly errors: readonly string[];
}

/** The requests in full, and each page's HTML by its hash, so the pin stays small. */
function pinOf(run: Run): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(run.pages).map(([name, seen]) => [name, Array.isArray(seen) ? seen : { requests: (seen as unknown as { requests: unknown[] }).requests, html: createHash("sha256").update((seen as unknown as { html: string }).html).digest('hex') }]),
  );
}

let run: Run;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'sample-unchanged.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  run = JSON.parse(lines[lines.length - 1] ?? '{}') as Run;
  if (run.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

describe('a public site is not changed by the gateway or the signed-in visitor (0060)', () => {
  const pin = JSON.parse(readFileSync(join(import.meta.dir, 'sample-unchanged.pin.json'), 'utf8')) as Record<string, unknown>;

  test('nothing is said on the console', () => {
    expect(run.errors).toEqual([]);
  });

  test('every sample page sends the same requests and draws the same HTML as before 0060', () => {
    expect(pinOf(run)).toEqual(pin);
  });

  test('no request goes to a gateway, and none carries a cookie or credentials', () => {
    for (const seen of Object.values(run.pages)) {
      if (Array.isArray(seen)) continue;
      for (const request of (seen as unknown as { requests: { url: string; credentials: unknown; headers: unknown }[] }).requests) {
        expect(request.url).not.toContain('ir-gateway');
        expect(request.credentials).toBeNull();
        expect(JSON.stringify(request.headers ?? {})).not.toMatch(/cookie|authorization/i);
      }
    }
  });

  test('shared state has no visitor slice', () => {
    expect(run.pages['state']).not.toContain('visitor');
  });
});
