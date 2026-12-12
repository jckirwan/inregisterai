import { describe, expect, test } from 'bun:test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContractLayer } from '../src/contract/layer.ts';
import { definition } from '../src/definition.ts';

/**
 * What each sample page activates, pinned beside this test. Adding an owner to a page fails the test until the pin is
 * updated, so the change is seen in review. Run with `UPDATE_PINS=1` to write the pin again.
 */
const PIN = join(import.meta.dir, 'activation-budget.pin.json');

function activeAfterEntering(page: string): string[] {
  const { plan, contract } = definition;
  if (plan === undefined) throw new Error('the sample bundle has no plan');
  const layer = createContractLayer({ state: contract.state, actions: contract.actions, plan, keepAs: `budget-${page}`, throwOnDrawing: true });
  layer.enter(page);
  const active = [...layer.active()].sort();
  layer.close();
  return active;
}

describe('what each page activates', () => {
  const pages = Object.keys(definition.plan?.pages ?? {}).sort();

  test('is pinned for every page of the sample', () => {
    const now = Object.fromEntries(pages.map(page => [page, activeAfterEntering(page)]));
    if (process.env['UPDATE_PINS'] === '1') writeFileSync(PIN, `${JSON.stringify(now, null, 2)}\n`);
    expect(now).toEqual(JSON.parse(readFileSync(PIN, 'utf8')) as Record<string, string[]>);
  });

  test('the atoms page activates session and atoms and nothing else', () => {
    expect(activeAfterEntering('atoms-page')).toEqual(['atoms', 'session']);
  });

  test('no page is over its budget', () => {
    const budget = definition.manifest.state?.budget ?? 6;
    for (const page of pages) expect(activeAfterEntering(page).length).toBeLessThanOrEqual(budget);
  });
});
