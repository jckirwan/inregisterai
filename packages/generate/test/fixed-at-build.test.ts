import { describe, expect, test } from 'bun:test';
import { followRegistry } from '../../web/src/follow.ts';
import { currentDefinition, useDefinition } from '../../web/src/defaults.ts';
import type { WebDefinition } from '../../web/src/definition.ts';
import { leftOutByMistake, requiredClasses, trimStylesheet } from '../src/fixed.ts';

describe('what a site fixed at build time may leave out (0089)', () => {
  test('a rule goes only when it needs a class that unused code alone writes', () => {
    const css = '@layer a{.ir\\:used:where(x){a:1}.ir\\:unused,.ir\\:used{b:2}@media (min-width:1px){.ir\\:unused{c:3}}.ir\\:built-at-run-time{d:4}:not(.ir\\:unused){e:5}}';
    const out = trimStylesheet(css, '"ir:used"', '"ir:used ir:unused"');
    expect(out).toContain('.ir\\:used:where(x)');
    expect(out).toContain('b:2');
    expect(out).not.toContain('c:3');
    expect(out).not.toContain('@media');
    expect(out).not.toContain('.ir\\:unused,');
    // No code spells it out, so it is not known to be unused.
    expect(out).toContain('d:4');
    expect(out).toContain('e:5');
  });

  test('a step at a screen size stays, for an atom joins it up while the page runs', () => {
    expect(trimStylesheet('.ir\\:md\\:ir-gap-4{a:1}', '', '"ir:md:ir-gap-4"')).toContain('a:1');
  });

  test('an animation goes with the rules that played it, and stays where a kept rule or the kept code plays it', () => {
    const css = '.ir\\:unused{animation:ir-a 1s}.ir\\:used{animation:ir-b 1s}@keyframes ir-a{to{a:1}}@keyframes ir-b{to{a:1}}@keyframes ir-c{to{a:1}}';
    const out = trimStylesheet(css, '"ir:used"', '"ir:used ir:unused"');
    expect(out).not.toContain('ir-a');
    expect(out).toContain('@keyframes ir-b');
    // Nothing in the sheet ever played it, so a brand or a script may.
    expect(out).toContain('@keyframes ir-c');
    expect(trimStylesheet(css, '"ir:used" "ir-a"', '"ir:used ir:unused"')).toContain('@keyframes ir-a');
  });

  test('reads the classes a selector needs, and not those inside brackets', () => {
    expect(requiredClasses('.ir\\:md\\:w-\\[1\\.5rem\\]:is(.ir\\:other *) .b')).toEqual(['ir:md:w-[1.5rem]', 'b']);
  });

  test('a card or behaviour that is still asked for, and was left out, is named so the build fails', () => {
    const whole = { entries: { home: { composition: [{ use: 'tag', behaviours: [{ use: 'dismiss' }] }] }, tag: {} }, behaviours: { dismiss: {} }, formatters: {} };
    const reached = { names: new Set(['home', 'tag']), behaviours: new Set<string>(), formatters: new Set<string>(), unknown: [] };
    expect(leftOutByMistake(whole, { entries: { home: whole.entries.home }, behaviours: {}, formatters: {} }, reached)).toEqual(['the card "tag"', 'the behaviour "dismiss"']);
    expect(leftOutByMistake(whole, whole, reached)).toEqual([]);
  });

  test('a fixed page does not follow a registry, and says why', () => {
    const errors: string[] = [];
    const was = console.error;
    const before = currentDefinition();
    console.error = (line: string) => void errors.push(line);
    try {
      useDefinition({ fixed: true } as WebDefinition);
      const following = followRegistry('https://registry.example.com', { keys: ['definition'], onState: () => undefined });
      following.subscribe(['brands']);
      following();
    } finally {
      console.error = was;
      // Back to what it was, nothing included: a half-filled definition would reach the tests that run after this one.
      useDefinition(before as WebDefinition);
    }
    expect(errors).toEqual([expect.stringContaining('fixed at build time')]);
  });
});
