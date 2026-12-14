import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { PAGE_EXPECTED } from '../../../tools/frameworks/page-expected.ts';
import type { Report } from '../../../apps/react-demo/test/scenario.ts';

describe('a page and its calls, in a fake DOM (#147, #137)', () => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'page-calls.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  const report = JSON.parse(lines[lines.length - 1] ?? '{}') as Report;

  test('it ran without an error', () => {
    expect(report.errors ?? [run.stderr.toString()]).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  test('the page is drawn at once, a slow call keeps only its own part busy, and a failed call ends its busy part', () => {
    for (const name of ['firstPaint', 'busyIsStatus', 'waitingFirst', 'afterFailure', 'afterAnswer', 'waitingAfter', 'sameAlways', 'focusKept']) expect([name, report.checks?.[name]]).toEqual([name, PAGE_EXPECTED[name]]);
  });

  test('a button in a list opens a dialog through an action whose sets reads "@args.id"', () => {
    for (const name of ['dialogTitle', 'dialogOpen', 'storedItem']) expect([name, report.checks?.[name]]).toEqual([name, PAGE_EXPECTED[name]]);
  });

  test('the composed accordion gives every section one group (#174); the browser closing the other is checked in Chromium', () => {
    expect(report.checks?.['accordionJoins']).toBe(PAGE_EXPECTED['accordionJoins']);
  });

  test('the composed pagination and segmented, drawn through a page (#174)', () => {
    for (const name of ['pagination', 'segmented', 'breadcrumb']) expect([name, report.checks?.[name]]).toEqual([name, PAGE_EXPECTED[name]]);
  });
});
