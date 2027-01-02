import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition, parseTokens } from '../../definition/src/index.ts';
import { applyOverlay, check } from '../src/index.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const root = join(import.meta.dir, '..', '..', '..');
// The brand here replaces brand a's look, so the sample's dark side of it (0130) is left out.
const { sides: _sides, ...definition } = loadDefinition(join(root, 'definition'));
const every = parseTokens(readFileSync(join(root, 'tools', 'a11y', 'every-setting.css'), 'utf8')).tokens;

describe('the brand that sets every optional setting', () => {
  test('writes each one, as something other than its default', () => {
    const left = Object.entries(definition.optionalSettings).filter(([name, setting]) => every[name] === undefined || every[name] === setting.default);
    expect(left.map(([name]) => name)).toEqual([]);
  });

  test('passes every floor and every rule', () => {
    const set = applyOverlay(definition, { brands: { a: every } }, 'every-setting.css');
    expect(check(set)).toEqual([]);
  });

  test('draws a stylesheet with the address of its card border picture', () => {
    const css = brandStylesheet(applyOverlay(definition, { brands: { a: every } }, 'every-setting.css'));
    expect(css).toMatch(/--card-border-image: url\("\/assets\/files\/[0-9a-f]{64}\.\w+"\) 30 stretch;/);
  });
});
