import { expect, test } from 'bun:test';
import { readOnce } from '../read-once.ts';

const long = (words: string): string => `/*${words.repeat(6000)}*/`;

test('puts the big parts of a bundle in brackets, and the script does the same', () => {
  const script = `var parts={12(a){a.one=function(){return 1};${long('one ')}},7(a){a.two=2},900(a,b,c){a.three=c(12).one()+c(7).two;${long('two ')}}};function get(n){var a={};parts[n](a,a,get);return a}get(900).three`;
  const now = readOnce(script);
  expect(now).toContain('{12:(function(a){');
  expect(now).toContain(',7(a){a.two=2},900:(function(a,b,c){');
  expect((0, eval)(now)).toBe(3);
});

test('leaves a script with no such parts as it is', () => {
  const script = `var tools={open(a){return a;${long('tool ')}}};`;
  expect(readOnce(script)).toBe(script);
});
