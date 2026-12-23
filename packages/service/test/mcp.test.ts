import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const ROOT = join(import.meta.dir, '..', '..', '..');
const CLI = join(import.meta.dir, '..', 'src', 'cli.ts');

let tmp = '';
let client: Client;
let transport: StdioClientTransport;
let pid: number | null = null;

const pagePath = (): string => join(tmp, 'definition', 'pages', 'home.json');

/** The text of a tool's answer, with the error flag. */
async function call(name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content.map(part => (part.type === 'text' ? part.text : '')).join('\n');
  return { text, isError: result.isError === true };
}

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-mcp-'));
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  transport = new StdioClientTransport({ command: process.execPath, args: [CLI, join(tmp, 'definition')], stderr: 'ignore' });
  client = new Client({ name: 'service-test', version: '0.0.0' });
  await client.connect(transport);
  pid = transport.pid;
}, 30_000);

afterAll(async () => {
  try {
    await client?.close();
  } finally {
    if (pid !== null) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // Already gone, which is what close() is meant to cause.
      }
    }
    rmSync(tmp, { recursive: true, force: true });
  }
});

// Each `register` runs the whole check, and some tests register five times: over the usual 5 seconds on a slow machine.
setDefaultTimeout(20_000);

describe('the MCP server over stdio', () => {
  test('lists exactly the tools find, get and register', async () => {
    const { tools } = await client.listTools();
    expect(tools.map(tool => tool.name).sort()).toEqual(['find', 'get', 'register']);
  });

  test('find returns text', async () => {
    const answer = await call('find', { query: 'button' });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain('button');
  });

  test('find opens with the release the registry runs, so an agent can tell which blocks it has', async () => {
    const answer = await call('find', { query: 'table' });
    expect(answer.text.split('\n')[0]).toBe('This registry runs release 0.0.0.');
  });

  test('find marks a block the release does not carry, and leaves a released block unmarked', async () => {
    const outside = await call('find', { query: 'wordmark' });
    expect(outside.text).toContain('registered here, not in the release');
    const inside = await call('get', { names: ['button'] });
    expect(inside.text.split('\n')[0]).not.toContain('not in release');
    const got = await call('get', { names: ['wordmark'] });
    expect(got.text.split('\n')[0]).toContain('registered here, not in release 0.0.0');
  });

  test('find with nonsense still answers in text', async () => {
    const answer = await call('find', { query: 'zzqqxx' });
    expect(answer.isError).toBe(false);
    expect(answer.text.length).toBeGreaterThan(0);
  });

  test('get of a page shows its outline and the words it uses', async () => {
    const answer = await call('get', { names: ['home-page'] });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain('Outline:');
    expect(answer.text).toContain('0.0.1.0  signup-panel');
    expect(answer.text).toContain('Words it uses:');
    expect(answer.text).toContain('Your name');
  });

  test('get with at and one name gives one placed block', async () => {
    const answer = await call('get', { names: ['home-page'], at: '0.0.1.0' });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain('signup-panel');
    expect(answer.text).not.toContain('Outline:');
  });

  test('get with several names gives each, separated by a blank line', async () => {
    const answer = await call('get', { names: ['heading', 'home-page'] });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain('heading (atoms/heading.json)');
    expect(answer.text).toContain('home-page (pages/home.json)');
    expect(answer.text).toContain('\n\nhome-page');
  });

  test('get with a real name and an unknown one is not an error overall', async () => {
    const answer = await call('get', { names: ['heading', 'no-such-thing'] });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain('heading (atoms/heading.json)');
    expect(answer.text).toContain('There is no entry called "no-such-thing"');
  });

  test('at is ignored when several names are given', async () => {
    const answer = await call('get', { names: ['home-page', 'heading'], at: '9.9' });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain('Outline:');
  });

  test('get of only unknown names is an error that says so', async () => {
    const answer = await call('get', { names: ['no-such-thing', 'nor-this'] });
    expect(answer.isError).toBe(true);
    expect(answer.text).toContain('There is no entry called "no-such-thing"');
    expect(answer.text).toContain('There is no entry called "nor-this"');
  });

  test('get looks words up by key or start, without opening the words file', async () => {
    const whole = await call('get', { words: ['signup.name'] });
    expect(whole.isError).toBe(false);
    expect(whole.text).toBe('signup.name: "Your name"');
    const start = await call('get', { words: ['role.'] });
    expect(start.text).toContain('role.owner: "Owner"');
    expect(start.text).toContain('role.viewer');
    expect(start.text).not.toContain('signup.name');
    const none = await call('get', { words: ['zz.nothing'] });
    expect(none.isError).toBe(true);
  });

  test('find says the settings, words, slots and events of what it finds, so nobody opens a generated file', async () => {
    const answer = await call('find', { query: 'heading' });
    expect(answer.text).toContain('settings:');
    expect(answer.text).toContain('words:');
  });

  test('get with no names is refused by the schema', async () => {
    const result = await client.callTool({ name: 'get', arguments: { names: [] } }).catch((problem: unknown) => problem);
    expect(result instanceof Error || (result as { isError?: boolean }).isError === true).toBe(true);
  });

  test('register takes no dryRun', async () => {
    const { tools } = await client.listTools();
    const register = tools.find(tool => tool.name === 'register');
    expect(Object.keys((register?.inputSchema.properties ?? {}) as Record<string, unknown>)).not.toContain('dryRun');
    expect(Object.keys((register?.inputSchema.properties ?? {}) as Record<string, unknown>)).toContain('languages');
  });

  test('register with a bad change is refused and nothing is written', async () => {
    const before = readFileSync(pagePath(), 'utf8');
    const answer = await call('register', { edits: [{ card: 'home-page', at: '0', append: { 'nope-block': {} } }] });
    expect(answer.isError).toBe(true);
    expect(answer.text.startsWith('Refused')).toBe(true);
    expect(answer.text).toContain('nope-block');
    expect(readFileSync(pagePath(), 'utf8')).toBe(before);
  });

  test('register with a good edit is accepted and the file on disk changes', async () => {
    const before = readFileSync(pagePath(), 'utf8');
    const answer = await call('register', { edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 2, text: '#signup.name' } } }] });
    expect(answer.isError).toBe(false);
    expect(answer.text.startsWith('Accepted')).toBe(true);
    expect(answer.text).toContain('version 2');
    expect(answer.text).toContain('pages/home.json');
    const after = readFileSync(pagePath(), 'utf8');
    expect(after).not.toBe(before);
    expect(after).toContain('"heading"');
    expect(after).not.toContain('"use":');
    const got = await call('get', { names: ['home-page'] });
    expect(got.text).toContain('0.1  heading');
  });

  test('register takes font and image entries beside icon sets, and refuses an unsafe name', async () => {
    const { tools } = await client.listTools();
    const assets = (tools.find(tool => tool.name === 'register')?.inputSchema.properties as Record<string, { properties?: Record<string, unknown> }>)['assets'];
    expect(Object.keys(assets?.properties ?? {}).sort()).toEqual(['fonts', 'iconSets', 'images']);
    const file = (JSON.parse(readFileSync(join(tmp, 'definition', 'assets', 'figtree.json'), 'utf8')) as { faces: { file: string; subset?: string }[] }).faces.find(face => face.subset === 'latin')?.file;
    const font = (name: string): Record<string, unknown> => ({ name, kind: 'font', family: 'Probe', fallback: 'sans', licence: 'Own test file', faces: [{ file, weight: '400', style: 'normal' }] });
    const refused = await call('register', { assets: { fonts: [font('../evil')] } });
    expect(refused.isError).toBe(true);
    expect(refused.text).toMatch(/safe file name/);
    const accepted = await call('register', { assets: { fonts: [font('probe-font')] } });
    expect(accepted.isError).toBe(false);
    expect(accepted.text).toContain('probe-font.json');
  });

  test('register stores font and image files sent as base64, by their own hash, in the same call as the entry (#83)', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" width="8" height="8"><rect width="8" height="8" fill="#123456"/></svg>';
    const hash = createHash('sha256').update(svg).digest('hex');
    const image = { name: 'probe-picture', kind: 'image', decorative: true, licence: 'Own test file', variants: { default: { file: hash, width: 8, height: 8 } } };
    const answer = await call('register', { files: [{ base64: Buffer.from(svg).toString('base64') }], assets: { images: [image] } });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain(`Stored ${hash} (svg)`);
    expect(answer.text).toContain('probe-picture.json');
    // Nothing shows the picture yet, so the check says so.
    expect(answer.text).toContain('IR830');
    expect(existsSync(join(tmp, 'definition', 'assets', 'files', `${hash}.svg`))).toBe(true);

    const again = await call('register', { files: [{ base64: Buffer.from(svg).toString('base64') }] });
    expect(again.text).toContain('already stored');
  });

  test('register refuses a file that is not a font or an image, and one that is not base64', async () => {
    const script = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    expect((await call('register', { files: [{ base64: Buffer.from(script).toString('base64') }] })).text).toContain('Refused file 1');
    expect((await call('register', { files: [{ base64: Buffer.from('plain words').toString('base64') }] })).isError).toBe(true);
    expect((await call('register', { files: [{ base64: 'not base64!' }] })).text).toContain('not base64');
  });

  test('register removes an asset and a file nothing uses, and refuses one that is still used (#84)', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" width="8" height="8"><rect width="8" height="8" fill="#654321"/></svg>';
    const hash = createHash('sha256').update(svg).digest('hex');
    const image = { name: 'probe-spare', kind: 'image', decorative: true, licence: 'Own test file', variants: { default: { file: hash, width: 8, height: 8 } } };
    expect((await call('register', { files: [{ base64: Buffer.from(svg).toString('base64') }], assets: { images: [image] } })).isError).toBe(false);

    // The file is still named by the image, so it cannot go on its own.
    const early = await call('register', { remove: { files: [hash] } });
    expect(early.isError).toBe(true);
    expect(early.text).toContain('IR818');

    const gone = await call('register', { remove: { assets: ['probe-spare'], files: [hash] } });
    expect(gone.isError).toBe(false);
    expect(existsSync(join(tmp, 'definition', 'assets', 'probe-spare.json'))).toBe(false);
    expect(existsSync(join(tmp, 'definition', 'assets', 'files', `${hash}.svg`))).toBe(false);

    const used = await call('register', { remove: { assets: ['figtree'] } });
    expect(used.isError).toBe(true);
    expect(used.text).toContain('a brand still draws in "Figtree"');
    expect((await call('register', { remove: { assets: ['lucide'] } })).isError).toBe(true);
    expect((await call('register', { remove: { assets: ['no-such-asset'] } })).text).toContain('no font, icon set or image called "no-such-asset"');
  });

  test('register takes a font the site loads itself, with no faces (#83)', async () => {
    const answer = await call('register', { assets: { fonts: [{ name: 'probe-site', kind: 'font', family: 'Probe Site', fallback: 'sans', licence: 'Own test file', loaded: 'site', variable: '--font-probe' }] } });
    expect(answer.isError).toBe(false);
    expect(JSON.parse(readFileSync(join(tmp, 'definition', 'assets', 'probe-site.json'), 'utf8')).loaded).toBe('site');
  });

  test('register carries locks to the door, which keeps locks.json for the maintainer (#187)', async () => {
    // Over stdio no one has signed in as the maintainer, so the door refuses it, and says why. Nothing is written.
    const answer = await call('register', { locks: { 'select-field': { 'choice.tap': 'Our forms keep one control height.' } } });
    expect(answer.isError).toBe(true);
    expect(answer.text).toContain('IR905');
    expect(existsSync(join(tmp, 'definition', 'locks.json'))).toBe(false);
  });

  test('a variant set sent to register is refused for a raw value, then accepted, then shown by find and get', async () => {
    const set = { name: 'mcp-probe-variants', kind: 'variants', block: 'badge', purpose: 'Probe looks for the badge.', variants: { calm: { settings: { wash: 'muted' } } } };
    const bad = await call('register', { cards: [{ ...set, variants: { calm: { settings: { wash: '#ff0000' } } } }] });
    expect(bad.isError).toBe(true);
    expect(bad.text).toContain('IR175');
    expect(existsSync(join(tmp, 'definition', 'variants', 'mcp-probe-variants.json'))).toBe(false);
    const good = await call('register', { cards: [set] });
    expect(good.isError).toBe(false);
    expect(good.text).toContain('variants/mcp-probe-variants.json');
    expect((await call('find', { query: 'mcp-probe' })).text).toContain('mcp-probe-variants: for badge, gives calm');
    expect((await call('get', { names: ['mcp-probe-variants'] })).text).toContain('"block": "badge"');
  });

  test('a third set gives default, text and link beside the shipped sets, within its own name (0070, #338)', async () => {
    const look = (settings: Record<string, string>) => ({ settings });
    const set = { name: 'antd-button-variants', kind: 'variants', block: 'button', as: 'antd', purpose: 'Third looks for the button.', variants: { default: look({ wash: 'muted' }), text: look({ wash: 'clear' }), link: look({ weight: 'bold' }) } };
    const unnamed = await call('register', { cards: [{ ...set, as: 'Ant D' }] });
    expect(unnamed.text).toContain('IR174');
    const good = await call('register', { cards: [set] });
    expect(good.isError).toBe(false);
    expect((await call('find', { query: 'antd-button' })).text).toContain('gives antd.default, antd.text, antd.link');
    // Sent again it replaces itself, and a set with bare names of its own sits beside it.
    expect((await call('register', { cards: [set] })).isError).toBe(false);
    const own = { name: 'site-button-variants', kind: 'variants', block: 'button', purpose: 'The site\'s own looks.', variants: { default: look({ wash: 'muted' }) } };
    expect((await call('register', { cards: [own] })).isError).toBe(false);
    const removed = await call('register', { removeCards: ['antd-button-variants', 'site-button-variants'] });
    expect(removed.isError).toBe(false);
  });
});
