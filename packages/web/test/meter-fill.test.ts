/** A meter and a progress bar draw the data colour their `fill` names, in every browser's own inner parts. */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';

const css = postcss.parse(readFileSync(join(import.meta.dir, '..', 'src', 'styles.css'), 'utf8'));
const paints: { readonly selector: string; readonly value: string }[] = [];
css.walkAtRules('utility', rule => {
  if (rule.params !== 'ir-bar') return;
  rule.walkDecls(/^background/, decl => void paints.push({ selector: String((decl.parent as { selector?: string }).selector), value: decl.value }));
});

describe('the colour of a meter and a progress bar', () => {
  test('every part that shows the value takes the colour of the bar, which `fill` sets', () => {
    // The track, a segment that slides with no value, and a reading worse than low and high allow keep their own colour.
    const values = paints.filter(one => /value|meter-bar/.test(one.selector) && !/even-less-good|indeterminate|::-webkit-meter-bar$/.test(one.selector));
    expect(values.map(one => one.selector).some(selector => selector.includes('-webkit-meter-optimum-value'))).toBe(true);
    expect(values.map(one => one.selector).some(selector => selector.includes('-moz-meter-bar'))).toBe(true);
    for (const one of values) expect({ selector: one.selector, value: one.value }).toEqual({ selector: one.selector, value: 'currentColor' });
  });
});
