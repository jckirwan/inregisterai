import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a text field holds what is typed to its rules, and says its own words for them (0104)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'field-rules.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const seen: unknown = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) || '{}');
  expect(seen, run.stderr.toString()).toEqual({
    attributes: { pattern: '[0-9]*', inputmode: 'numeric', minlength: '6', maxlength: '6' },
    letters: 'Six digits.',
    good: '',
    // A message something else put on the input is left alone.
    theirs: 'Said elsewhere.',
  });
}, 60_000);
