/**
 * Brands, scale steps, APIs and maps through the door (#383): each is checked as the files are, `find` and `get` show
 * them, and each reaches a site over `/live`. Refused changes write nothing and do not move the version.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { WebSocket } from 'ws';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { loadDefinition } from '@inregister/definition';
import { libraryFiles } from '../../release/src/library.ts';
import { SOURCE_LIVE } from '../src/cli.ts';
import { mcpServer } from '../src/mcp.ts';
import { startLiveFor } from '../src/serve.ts';
import { MAX_SCALE_STEPS } from '../src/door-kinds.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let tmp = '';
let root = '';
let registry: Registry;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-kinds-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function snapshot(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(tmp, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files[join(entry.parentPath, entry.name)] = readFileSync(join(entry.parentPath, entry.name), 'utf8');
  }
  return files;
}

function refused(change: Change): string {
  const files = snapshot();
  const version = registry.version;
  const answer = registry.register(change, { who: 'write-key' });
  expect(answer.accepted).toBe(false);
  expect(answer.written).toEqual([]);
  expect(registry.version).toBe(version);
  expect(snapshot()).toEqual(files);
  return answer.problems.map(problem => `${problem.code} ${problem.where}: ${problem.message}`).join('\n');
}

/** Registers as a writer who is not the maintainer, and expects it to pass. */
function accepted(change: Change): readonly string[] {
  const version = registry.version;
  const answer = registry.register(change, { who: 'write-key' });
  expect(answer.problems.filter(problem => problem.severity === 'error')).toEqual([]);
  expect(answer.accepted).toBe(true);
  expect(registry.version).toBe(version + 1);
  return [...answer.written].sort();
}

const step: Change = { scales: { space: { steps: [9] } }, brands: { shared: { '--space-9': '8rem' } } };
const api: Change = {
  apis: { cms: { purpose: 'The content service.', base: { $setting: 'cms.url' }} },
  calls: { 'cms.posts': { purpose: 'The posts.', backend: { method: 'GET', path: '/posts', api: 'cms' }, returns: [{ title: 'string' }] } },
};
const map: Change = { ...api, maps: { 'post-cards': { purpose: 'Posts as cards.', from: 'cms.posts', shape: [{ title: 'string' }] } } };

describe('scale steps through the door', () => {
  test('a step is added with its brand setting, and read back', () => {
    expect(accepted(step)).toEqual(['brands/scales.json', 'brands/shared.css']);
    const again = loadDefinition(root);
    expect(again.scales['space']?.steps.map(String).at(-1)).toBe('9');
  });

  test('a step is placed where "after" says', () => {
    accepted({ scales: { space: { steps: ['6-5'], after: { '6-5': 6 } } }, brands: Object.fromEntries(['a', 'b', 'c'].map(brand => [brand, { '--space-6-5': 'var(--space-6)' }])) });
    const steps = loadDefinition(root).scales['space']!.steps.map(String);
    expect(steps[steps.indexOf('6') + 1]).toBe('6-5');
  });

  test('a step no brand sets is refused', () => {
    expect(refused({ scales: { space: { steps: [9] } } })).toContain('IR501');
  });

  test('a scale the definition does not have is refused', () => {
    expect(refused({ scales: { sparkle: { steps: ['big'] } } })).toContain('"sparkle"');
  });

  test('only steps and where they go are taken', () => {
    expect(refused({ scales: { space: { steps: [9], css: { gap: 'color' } } } } as unknown as Change)).toContain('"css"');
  });

  test('a step the scale has, a bad name and no steps are refused', () => {
    expect(refused({ scales: { space: { steps: [8] } } })).toContain('already');
    expect(refused({ scales: { space: { steps: ['}x{'] } } })).toContain('IR900');
    expect(refused({ scales: { space: { steps: [] } } })).toContain('IR900');
    expect(refused({ scales: { space: null } } as unknown as Change)).toContain('IR900');
  });

  test('a scale holds only so many steps, as the door cannot take one out', () => {
    const steps = Array.from({ length: MAX_SCALE_STEPS }, (_, index) => `x-${index}`);
    expect(refused({ scales: { space: { steps } } })).toContain(`${MAX_SCALE_STEPS}`);
  });

  test('a fill step brings the floors its scale asks for, and every brand is held to them', () => {
    const bad = refused({ scales: { wash: { steps: ['loud'] } }, brands: { shared: { '--wash-loud': '#FFFFFF', '--wash-loud-text': '#FFFFFF' } } });
    expect(bad).toContain('IR505');
  });

  test('a very long list is refused before it is searched', () => {
    registry.problems;
    const many = Array.from({ length: 150_000 }, (_, index) => `x-${index}`);
    for (const scales of [{ space: { steps: many } }, { space: { steps: ['9'], after: Object.fromEntries(many.map(step => [step, 8])) } }, Object.fromEntries(many.map(name => [name, {}]))]) {
      const from = performance.now();
      const answer = registry.register({ scales } as unknown as Change);
      expect(performance.now() - from).toBeLessThan(1500);
      expect(answer.accepted).toBe(false);
      expect(answer.problems.length).toBeLessThan(5);
    }
  });

  test('a fill step a brand can show is written with its floors', () => {
    const written = accepted({ scales: { wash: { steps: ['calm'] } }, brands: { shared: { '--wash-calm': '#FFFFFF', '--wash-calm-text': '#000000' } } });
    expect(written).toContain('brands/floors.json');
    expect(loadDefinition(root).floors.some(floor => floor.on === '--wash-calm' && floor.min === 4.5)).toBe(true);
  });

  test('a release built definition gains steps one change at a time', () => {
    const library = join(tmp, 'library');
    for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), '')) {
      mkdirSync(dirname(join(library, file.path)), { recursive: true });
      writeFileSync(join(library, file.path), file.content);
    }
    const project = join(tmp, 'project');
    mkdirSync(join(project, 'brands'), { recursive: true });
    mkdirSync(join(project, 'words'), { recursive: true });
    writeFileSync(join(project, 'inregister.json'), JSON.stringify({ name: 'p', brands: ['a'], defaultBrand: 'a', brandNames: { a: 'A' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: join(library, 'library') }));
    cpSync(join(ROOT, 'definition', 'brands', 'a.css'), join(project, 'brands', 'a.css'));
    writeFileSync(join(project, 'words', 'en.json'), '{}\n');
    registry = new Registry(project);
    accepted({ scales: { space: { steps: [9] } }, brands: { a: { '--space-9': '8rem' } } });
    accepted({ scales: { space: { steps: [10], after: { 10: 9 } } }, brands: { a: { '--space-10': '10rem' } } });
    expect(loadDefinition(project).scales['space']!.steps.map(String).slice(-3)).toEqual(['8', '9', '10']);
    expect(loadDefinition(project).siteSteps?.['space']?.map(String)).toEqual(['9', '10']);
  });
});

/** A scale's steps are held to the scale's kind, a step the door adds too (0129). */
describe('a scale step through the door takes only its kind', () => {
  test.each([
    ['space', '--space-99'],
    ['shadow', '--shadow-99'],
    ['radius', '--radius-99'],
  ])('a new %s step set to banana', (scale, setting) => {
    const said = refused({ scales: { [scale]: { steps: ['99'] } }, brands: { shared: { [setting]: 'banana' } } });
    expect(said).toContain(`IR536 brands/shared.css: ${setting}`);
  });

  test('a step the product requires takes no other kind either', () => {
    expect(refused({ brands: { a: { '--shadow-low': 'banana' } } })).toContain('IR536 brands/a.css: --shadow-low');
    expect(refused({ brands: { a: { '--radius-card': 'var(--color-text)' } } })).toContain('IR536 brands/a.css: --radius-card');
  });

  test('a shadow step is added with a real shadow, and another setting may name it', () => {
    accepted({ scales: { shadow: { steps: ['deep'] } }, brands: Object.fromEntries(['a', 'b', 'c'].map(brand => [brand, { '--shadow-deep': '0 24px 64px -8px rgb(0 0 0 / 0.3), inset 0 1px 2px var(--color-line)' }])) });
    accepted({ brands: { a: { '--switch-thumb-shadow': 'var(--shadow-deep)' } } });
    expect(refused({ brands: { a: { '--switch-thumb-shadow': '0 0 4px #000000' } } })).toContain('IR536');
  });
});

describe('a setting every brand sets takes only its kind', () => {
  test.each([
    ['--card-shadow', 'banana'],
    ['--color-scheme', 'banana'],
    ['--card-border-width', 'banana'],
  ])('%s: %s is refused', (setting, value) => {
    expect(refused({ brands: { a: { [setting]: value } } })).toContain(`IR536 brands/a.css: ${setting}`);
  });
});

describe('APIs and maps through the door', () => {
  test('an API and a call to it are added by any writer', () => {
    expect(accepted(api)).toEqual(['contract/apis.json', 'contract/calls.json']);
    expect(loadDefinition(root).contract.apis?.['cms']?.base).toEqual({ $setting: 'cms.url' });
  });

  test('a map is added', () => {
    expect(accepted(map)).toContain('contract/maps.json');
    expect(loadDefinition(root).contract.maps?.['post-cards']?.from).toBe('cms.posts');
  });

  test('the check holds an API to its rules', () => {
    expect(refused({ apis: { cms: { purpose: 'x', base: 'https://example.com' } } })).toContain('IR633');
    expect(refused({ apis: { cms: { purpose: 'x', base: { $setting: 'cms.url' }, session: { source: 'site-token' } } } })).toContain('IR642');
    expect(refused({ apis: { cms: { purpose: 'x', base: { $setting: 'cms.url' }, headers: { Authorization: 'Bearer abc' } } } })).toContain('IR632');
  });

  test('a shape the door cannot read is refused', () => {
    for (const bad of [{ apis: { cms: 'https://example.com' } }, { apis: { cms: { base: { $setting: 'a' } } } }, { apis: { cms: { purpose: 'x', base: { $setting: 'a' }, sesion: {} } } }, { maps: { m: { purpose: 'x', from: 'team.list' } } }, { apis: [] }, { maps: { constructor: map.maps!['post-cards'] } }]) {
      expect(refused(bad as unknown as Change)).toContain('IR900');
    }
  });

  test('a map for a call that is not there is refused', () => {
    expect(refused({ maps: { m: { purpose: 'x', from: 'no.such', shape: 'string' } } })).toContain('IR635');
  });

  test('null takes one out, and one still used stays', () => {
    accepted(map);
    expect(refused({ apis: { cms: null } })).toContain('IR633');
    expect(refused({ maps: { nothing: null } })).toContain('There is no "nothing"');
    accepted({ maps: { 'post-cards': null }, calls: { 'cms.posts': null }, apis: { cms: null } });
    expect(loadDefinition(root).contract.apis).toEqual({});
  });
});

describe('a brand that is in use', () => {
  test('the door cannot take a brand out, and says so', () => {
    expect(refused({ brands: { b: null } } as unknown as Change)).toContain('cannot take a brand out');
  });
});

describe('MCP', () => {
  async function connect(): Promise<(name: string, args: Record<string, unknown>) => Promise<string>> {
    const [near, far] = InMemoryTransport.createLinkedPair();
    await mcpServer(registry, '0.0.0').connect(far);
    const client = new Client({ name: 'kinds-test', version: '0.0.0' });
    await client.connect(near);
    return async (name, args) => (await client.callTool({ name, arguments: args })).content.map(part => (part.type === 'text' ? part.text : '')).join('\n');
  }

  test('register takes each, and find and get show them', async () => {
    const call = await connect();
    expect(await call('register', { ...map, ...step })).toStartWith('Accepted.');
    expect(await call('find', { query: 'brand' })).toContain('Calm and corporate');
    expect(await call('find', { query: 'space steps' })).toContain('space: ');
    expect(await call('find', { query: 'content service api' })).toContain('cms');
    expect(await call('find', { query: 'posts map' })).toContain('post-cards');
    expect(await call('get', { names: ['b'] })).toContain('--color-action');
    expect(await call('get', { names: ['space'] })).toContain('--space-{step}');
    expect(await call('get', { names: ['cms'] })).toContain('cms.url');
    expect(await call('get', { names: ['post-cards'] })).toContain('cms.posts');
    // A name a block and a scale share gives both.
    const icon = await call('get', { names: ['icon'] });
    expect(icon).toContain('brands/scales.json');
    expect(icon).toContain('atoms/icon.json');
  });
});

describe('a site following /live', () => {
  test('is sent a new step, API and map', async () => {
    const live = await startLiveFor(registry, SOURCE_LIVE, {});
    const socket = new WebSocket(`${live.url.replace('http', 'ws')}/live`);
    const latest: Record<string, string> = {};
    try {
      const sent = (key: string, wanted: string): Promise<void> =>
        new Promise((done, fail) => {
          const until = Date.now() + 15_000;
          const look = (): void => void (latest[key]?.includes(wanted) === true ? done() : Date.now() > until ? fail(new Error(`${key} never held ${wanted}: ${latest[key]?.slice(0, 200)}`)) : setTimeout(look, 20));
          look();
        });
      socket.on('message', data => {
        const message = JSON.parse(data.toString()) as { key?: string; value?: string };
        if (message.key !== undefined && message.value !== undefined) latest[message.key] = message.value;
      });
      await new Promise(open => socket.on('open', open));
      socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['brands', 'definition'] }));
      await sent('brands', 'data-brand="a"');
      expect(registry.register(step).accepted).toBe(true);
      await sent('brands', '.ir-gap-9{gap:var(--space-9)');
      expect(registry.register(api).accepted).toBe(true);
      await sent('definition', '"apis":{"cms"');
      expect(registry.register({ maps: map.maps! }).accepted).toBe(true);
      await sent('definition', '"post-cards"');
    } finally {
      socket.close();
      await live.close();
    }
  });
});
