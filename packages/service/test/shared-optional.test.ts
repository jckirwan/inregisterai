/**
 * An optional setting written in `brands/shared.css` (#375): every brand that leaves it out takes the shared value, and the
 * product's default only when the shared file has none. The door, a restart and `/live` all say the same.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { loadDefinition, parseTokens } from '@inregister/definition';
import { check } from '../../check/src/index.ts';
import { applyOverlay } from '../../check/src/overlay.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { SOURCE_LIVE } from '../src/cli.ts';
import { startLiveFor } from '../src/serve.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const INK = '--title-fill-ink';
const SMALL = '--tap-compact';
const made: string[] = [];
let tmp = '';
let root = '';

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-shared-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const write = (file: string, line: string): void => appendFileSync(join(root, 'brands', `${file}.css`), `\n${line}\n`);
const each = (registry: Registry, name: string): (string | undefined)[] => ['a', 'b', 'c'].map(brand => registry.definition.brands[brand]?.[name]);
const errors = (registry: Registry, change: Change): string => registry.register(change).problems.filter(problem => problem.severity === 'error').map(problem => `${problem.code} ${problem.where}: ${problem.message}`).join('\n');
const checked = (registry: Registry): string => check(registry.definition).filter(problem => problem.severity === 'error' && problem.code.startsWith('IR5')).map(problem => `${problem.code} ${problem.where}`).join('\n');
/** What the running registry holds is what a restart reads from the files. */
const restartsAlike = (registry: Registry): void => {
  const again = loadDefinition(root);
  expect(registry.definition.brands).toEqual(again.brands);
  expect(registry.definition.filled).toEqual(again.filled);
};

describe('an optional setting in the shared file', () => {
  test('a brand that leaves it out takes it, and a brand of its own wins', () => {
    write('shared', `${INK}: var(--color-text);\n${SMALL}: 30px;`);
    write('b', `${SMALL}: 40px;`);
    const registry = new Registry(root);
    expect(each(registry, SMALL)).toEqual(['30px', '40px', '30px']);
    expect(each(registry, INK)).toEqual(['var(--color-text)', 'var(--color-text)', 'var(--color-text)']);
    expect(brandStylesheet(registry.definition).split(`${INK}: var(--color-text)`).length).toBeGreaterThan(3);
    expect(checked(registry)).toBe('');
  });

  test('a shared value that points at a setting no brand has is said at the shared file', () => {
    write('shared', `${INK}: var(--color-nothing);`);
    const registry = new Registry(root);
    expect(checked(registry)).toContain(`IR503 brands/shared.css: ${INK}`);
  });

  test('a change to it reaches every brand that does not write it, the same as after a restart', () => {
    write('b', `${SMALL}: 40px;`);
    const registry = new Registry(root);
    expect(each(registry, SMALL)).toEqual(['32px', '40px', '32px']);
    expect(errors(registry, { brands: { shared: { [SMALL]: '30px' } } })).toBe('');
    expect(each(registry, SMALL)).toEqual(['30px', '40px', '30px']);
    restartsAlike(registry);
    // A brand takes one of its own, then gives it back.
    expect(errors(registry, { brands: { a: { [SMALL]: '36px' }, b: { [SMALL]: null } } })).toBe('');
    expect(each(registry, SMALL)).toEqual(['36px', '30px', '30px']);
    restartsAlike(registry);
    // Removed from the shared file, the default again.
    expect(errors(registry, { brands: { shared: { [SMALL]: null } } })).toBe('');
    expect(each(registry, SMALL)).toEqual(['36px', '32px', '32px']);
    restartsAlike(registry);
  });

  test('the door checks the value in each brand that takes it, and in no other', () => {
    write('a', `${SMALL}: 40px;`);
    const registry = new Registry(root);
    const said = errors(registry, { brands: { shared: { [SMALL]: '20px' } } });
    expect(said).toContain('brands/b.css');
    expect(said).toContain('brands/c.css');
    expect(said).not.toContain('brands/a.css');
    expect(each(registry, SMALL)).toEqual(['40px', '32px', '32px']);
  });

  test('a new brand takes it, and follows it', () => {
    write('shared', `${SMALL}: 30px;`);
    const registry = new Registry(root);
    const whole = parseTokens(readFileSync(join(root, 'brands', 'a.css'), 'utf8')).tokens;
    expect(errors(registry, { brands: { draft: whole } })).toBe('');
    expect(registry.definition.brands['draft']?.[SMALL]).toBe('30px');
    restartsAlike(registry);
    expect(errors(registry, { brands: { shared: { [SMALL]: '28px' } } })).toBe('');
    expect(registry.definition.brands['draft']?.[SMALL]).toBe('28px');
  });

  test('a change laid over a definition fills the same way', () => {
    const changed = applyOverlay(loadDefinition(root), { brands: { shared: { [SMALL]: '30px' }, c: { [SMALL]: '44px' } } }, '(test)');
    expect(['a', 'b', 'c'].map(brand => changed.brands[brand]?.[SMALL])).toEqual(['30px', '30px', '44px']);
  });

  test('a site following /live is sent the new value in every brand', async () => {
    const registry = new Registry(root);
    const live = await startLiveFor(registry, SOURCE_LIVE, {});
    const socket = new WebSocket(`${live.url.replace('http', 'ws')}/live`);
    const values: string[] = [];
    try {
      const sent = (wanted: (value: string) => boolean): Promise<string> =>
        new Promise(done => {
          const look = (): void => {
            const found = values.find(wanted);
            if (found === undefined) setTimeout(look, 20);
            else done(found);
          };
          look();
        });
      socket.on('message', data => values.push((JSON.parse(data.toString()) as { value?: string }).value ?? ''));
      await new Promise(open => socket.on('open', open));
      socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['brands'] }));
      await sent(value => value.includes(`${SMALL}: 32px`));
      expect(errors(registry, { brands: { shared: { [SMALL]: '30px' } } })).toBe('');
      const value = await sent(one => one.includes(`${SMALL}: 30px`));
      expect(value).not.toContain(`${SMALL}: 32px`);
    } finally {
      socket.close();
      await live.close();
    }
  });
});
