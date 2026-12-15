import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const KEY = 'secret-key-123';
const HOST = 'demo.example';
const OVER = 2 * 1024 * 1024 + 1;
let folder = '';
let live: Live;

function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-body-limits-${crypto.randomUUID().slice(0, 8)}`);
  folder = tmp;
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  for (const [dir, from, to] of [
    [join(tmp, 'definition', 'blocks'), '"../../packages/', '"../../../../packages/'],
    [join(tmp, 'registered'), "'../../packages/", "'../../../../packages/"],
  ] as const) {
    for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
      const path = join(dir, file);
      const text = readFileSync(path, 'utf8');
      if (text.includes(from)) writeFileSync(path, text.replaceAll(from, to));
    }
  }
  return realpathSync(join(tmp, 'definition'));
}

beforeAll(async () => {
  live = await startLiveFor(new Registry(copySample()), SOURCE_LIVE, { version: '0.5.0', public: { hosts: [HOST], writeKey: KEY } });
});
afterAll(async () => {
  await live.close();
  rmSync(folder, { recursive: true, force: true });
});

/** Sends raw bytes over a socket and gives back what came back. `pieces` are written one after another. */
function raw(head: string, pieces: Buffer[], after = 1500): Promise<{ text: string; closed: boolean }> {
  return new Promise(resolve => {
    const socket = connect({ host: '127.0.0.1', port: live.port });
    let text = '';
    socket.on('data', chunk => (text += chunk.toString('latin1')));
    socket.on('error', () => undefined);
    socket.on('close', () => resolve({ text, closed: true }));
    socket.write(head);
    for (const piece of pieces) socket.write(piece);
    setTimeout(() => {
      socket.destroy();
      resolve({ text, closed: false });
    }, after).unref();
  });
}

const mcpHead = (extra: string, key = true): string => `POST /mcp HTTP/1.1\r\nhost: ${HOST}\r\n${key ? `authorization: Bearer ${KEY}\r\n` : ''}content-type: application/json\r\naccept: application/json, text/event-stream\r\n${extra}\r\n`;
const mcpHeaders = { host: HOST, authorization: `Bearer ${KEY}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' };

describe('POST /mcp body size', () => {
  test('a declared length over the limit is refused with 413 before the body is read', async () => {
    // It says it will send 500 MB and sends one piece. A server that read on would wait for the rest.
    const reply = await raw(mcpHead('content-length: 500000000\r\n'), [Buffer.alloc(64 * 1024)]);
    expect(reply.text).toMatch(/^HTTP\/1\.1 413 /);
    expect(reply.text.toLowerCase()).toContain('connection: close');
    expect(reply.closed).toBe(true);
  });

  test('a chunked body with no Content-Length is refused once it passes the limit', async () => {
    const chunk = Buffer.alloc(512 * 1024, 0x20);
    const framed = Buffer.concat([Buffer.from(`${chunk.length.toString(16)}\r\n`), chunk, Buffer.from('\r\n')]);
    const reply = await raw(mcpHead('transfer-encoding: chunked\r\n'), [framed, framed, framed, framed, framed]);
    expect(reply.text).toMatch(/^HTTP\/1\.1 413 /);
  });

  test('a body just over the limit is refused, and a normal one is read and answered', async () => {
    const big = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', pad: 'x'.repeat(OVER) });
    const refused = await fetch(`http://127.0.0.1:${live.port}/mcp`, { method: 'POST', headers: mcpHeaders, body: big });
    expect(refused.status).toBe(413);
    const ok = await fetch(`http://127.0.0.1:${live.port}/mcp`, {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '0' } } }),
    });
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain('serverInfo');
  });

  test('an anonymous caller is held to the same limit', async () => {
    const reply = await raw(mcpHead('content-length: 500000000\r\n', false), [Buffer.alloc(1024)]);
    expect(reply.text).toMatch(/^HTTP\/1\.1 413 /);
  });
});
