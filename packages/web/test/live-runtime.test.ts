import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { LIVE_EXPECTED, LIVE_HOSTS } from './live-expected.ts';

type Seen = Record<string, Record<string, unknown>>;
let report: Record<string, Seen> & { errors: string[] };

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'live-runtime.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  report = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof report;
  if (report.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

/** What each step proves. `bun run frameworks` holds a real browser to the same list (issue 184). */
const STEPS: Readonly<Record<string, string>> = {
  beside: 'a field keeps focus and typed text while a value beside it changes',
  when: 'a field inside a part shown by `when` keeps focus and typed text while a value in that part changes',
  reorder: 'a keyed list reorders without making any item again',
  remove: 'removing an item keeps the state of the others',
  composite: 'a composite given a new setting keeps its own field',
  language: 'a new language changes the words in place, and draws nothing again',
};

describe('one live, keyed runtime (0053): a person keeps their place while the page changes around them', () => {
  test('nothing is said on the console', () => {
    expect(report.errors).toEqual([]);
  });

  test('every step the real browser is held to is proved here too', () => {
    expect(Object.keys(STEPS).sort()).toEqual(Object.keys(LIVE_EXPECTED).sort());
  });

  for (const host of LIVE_HOSTS) {
    describe(`hosted by ${host === 'plain' ? 'ir-page in plain HTML' : host === 'react' ? 'React 19' : 'Vue 3'}`, () => {
      for (const [step, says] of Object.entries(STEPS)) {
        test(says, () => {
          expect(report[host]?.[step]).toEqual(LIVE_EXPECTED[step] as Record<string, unknown>);
        });
      }
    });
  }
});
