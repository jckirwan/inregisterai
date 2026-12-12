import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
    const outside = await call('find', { query: 'tooltip' });
    expect(outside.text).toContain('registered here, not in the release');
    const inside = await call('get', { names: ['button'] });
    expect(inside.text.split('\n')[0]).not.toContain('not in release');
    const got = await call('get', { names: ['tooltip'] });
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
    expect(answer.text).toContain('heading (blocks/heading.json)');
    expect(answer.text).toContain('home-page (pages/home.json)');
    expect(answer.text).toContain('\n\nhome-page');
  });

  test('get with a real name and an unknown one is not an error overall', async () => {
    const answer = await call('get', { names: ['heading', 'no-such-thing'] });
    expect(answer.isError).toBe(false);
    expect(answer.text).toContain('heading (blocks/heading.json)');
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
});
