/** No rule of the atoms' stylesheet stands inside another rule's list of selectors. */
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('no comment stands inside a list of selectors, where a rule put in would take the first ones over', () => {
  // A new rule once landed between the two selectors of the label `within` a field. Its first selector took the new rule's
  // declarations, and the label lay over the value.
  const css = readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8');
  const split = [...css.matchAll(/^([^\n/{};]*[\])\w'>]),\n\s*\/\*/gm)].map(([, line = '']) => line.trim());
  expect(split.filter(line => !/^[a-z-]+:\s/.test(line))).toEqual([]);
});
