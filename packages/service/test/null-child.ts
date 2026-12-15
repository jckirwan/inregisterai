// Starts a hosted live server in this process, sends the JSON text `null` on the web socket, and says whether the process is still alive.
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const tmp = join(ROOT, 'generated', process.argv[2] ?? 'test-hosted-null');
mkdirSync(tmp, { recursive: true });
cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
for (const [folder, from, to] of [
  [join(tmp, 'definition', 'blocks'), '"../../packages/', '"../../../../packages/'],
  [join(tmp, 'definition', 'behaviours'), '"../../packages/', '"../../../../packages/'],
  [join(tmp, 'registered'), "'../../packages/", "'../../../../packages/"],
] as const) {
  for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
    const path = join(folder, file);
    const text = readFileSync(path, 'utf8');
    if (text.includes(from)) writeFileSync(path, text.replaceAll(from, to));
  }
}
const live = await startLiveFor(new Registry(realpathSync(join(tmp, 'definition'))), SOURCE_LIVE, { public: { hosts: ['demo.example'] } });
const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { Host: 'demo.example' } });
await new Promise<void>(resolve => socket.once('open', () => resolve()));
socket.send('null');
await Bun.sleep(700);
const answer = await fetch(`http://127.0.0.1:${live.port}/health`);
console.log(`STILL ALIVE ${answer.status}`);
await live.close();
process.exit(0);
