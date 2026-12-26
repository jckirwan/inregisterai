import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';

// The tutorial is the source. This test reads docs/getting-started.md, runs its commands, and
// holds what it shows to what really happens. When the sample changes and the doc does not,
// this fails and says which step.

setDefaultTimeout(120_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const DOC = readFileSync(join(ROOT, 'docs', 'getting-started.md'), 'utf8');

type Block = { lang: string; text: string };
const blocks: Block[] = [...DOC.matchAll(/```(\w*)\n([\s\S]*?)```/g)].map(m => ({ lang: m[1]!, text: m[2]!.replace(/\n$/, '') }));

/** The sh block holding a command, and the block shown right after it. */
function step(command: string): { command: string; shown: string } {
  const at = blocks.findIndex(b => b.lang === 'sh' && (/^(bun|curl|cp) /.test(command) ? b.text.split('\n').some(l => l.startsWith(command)) : b.text.includes(command)));
  if (at < 0) throw new Error(`getting-started.md has no sh block with: ${command}`);
  return { command: blocks[at]!.text, shown: blocks[at + 1]?.text ?? '' };
}

/** Digits that change with the sample (counts, sizes) are held loosely. */
const loose = (line: string): string => line.replace(/\d+ entries/, 'N entries').replace(/\d+ chars/g, 'N chars');

/** Every line the doc shows is in the real output. A line ending in "..." is a prefix, and a line that is only "..." is skipped. */
function expectShown(real: string, shown: string, where: string): void {
  const realLines = real.split('\n').map(line => loose(line.trim()));
  for (const raw of shown.split('\n')) {
    let line = loose(raw.trim());
    if (line === '') continue;
    const cut = line.endsWith('...');
    if (cut) line = line.slice(0, -3).trimEnd();
    if (line === '') continue;
    const found = cut ? realLines.some(r => r.startsWith(line)) : realLines.includes(line);
    if (!found) throw new Error(`${where}: the doc shows a line the real output does not have.\ndoc:  ${raw}\nreal:\n${real}`);
  }
}

async function run(cmd: string[]): Promise<{ out: string; code: number }> {
  const proc = Bun.spawn(cmd, { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { out: out + err, code };
}

test('the empty definition on the base passes the check, as written', async () => {
  const made = step('mkdir -p my-definition');
  // The release is built into dist/release, which a test must not write over: it is built into a folder of its own.
  const scratch = mkdtempSync(join(tmpdir(), 'inregister-empty-'));
  try {
    const script = made.command.replace('bun run release\n', `'${process.execPath}' packages/release/src/cli.ts '${join(scratch, 'dist', 'release')}' >/dev/null\n`);
    const commands = script.replace('packages/release/src/cli.ts', join(ROOT, 'packages', 'release', 'src', 'cli.ts'));
    const proc = Bun.spawn(['sh', '-ec', commands], { cwd: scratch, stdout: 'pipe', stderr: 'pipe' });
    const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
    expect([code, err]).toEqual([0, '']);
    expectShown(out, made.shown, 'Start an empty definition');
    expect(readdirSync(join(scratch, 'my-definition', 'brands'))).toEqual(['neutral.css']);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

/** `bun run find modal` as shown in the doc, run for real. The first lines are the runner's echo. */
async function bunRun(command: string): Promise<{ out: string; code: number }> {
  const result = await run(inTemp(command.split(/\s+/)));
  return { out: result.out.split('\n').filter(l => !l.startsWith('$ ') && !l.startsWith('error: script')).join('\n'), code: result.code };
}

/**
 * Nothing here writes into the repository. The doc's `bun run generate` and `bun run find` use the repo's own
 * `generated/`, so the test runs the same programs with the output folder in a private temp folder.
 */
const TEMP = realpathSync(mkdtempSync(join(tmpdir(), 'getting-started-')));
const SITE = join(TEMP, 'site');
const GENERATED = join(SITE, 'generated');
function inTemp(cmd: string[]): string[] {
  if (cmd.join(' ') === 'bun run generate') return ['bun', 'packages/generate/src/cli.ts', join(SITE, 'definition'), GENERATED];
  if (cmd[0] === 'bun' && cmd[1] === 'run' && cmd[2] === 'find') return ['bun', 'packages/generate/src/find-cli.ts', ...cmd.slice(3), '--list', join(GENERATED, 'registry', 'shared-list.json')];
  return cmd;
}

/** A private copy of the sample's folders, with each card's path into the product made absolute so it still reaches it from here. */
function copySampleInto(folder: string): string {
  for (const name of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, name), join(folder, name), { recursive: true });
  for (const name of ['definition', 'registered']) {
    for (const file of readdirSync(join(folder, name), { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.json') || f.endsWith('.ts'))) {
      const path = join(folder, name, file);
      const text = readFileSync(path, 'utf8');
      // A path in a card or an import in a source file is read from the folder of the file that holds it.
      const from = dirname(path);
      const fixed = text.replace(/(["'])(?:\.\.\/)+packages\//g, `$1${relative(from, join(ROOT, 'packages'))}/`);
      if (fixed !== text) writeFileSync(path, fixed);
    }
  }
  return join(folder, 'definition');
}

mkdirSync(SITE);
copySampleInto(SITE);

async function freePort(): Promise<number> {
  return await new Promise(resolve => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => resolve(port));
    });
  });
}

describe('docs/getting-started.md', () => {
  afterAll(() => rmSync(TEMP, { recursive: true, force: true }));

  test('step 2: the check passes and the mistake is refused as shown', async () => {
    const ok = step('bun run check');
    const pass = await bunRun('bun run check');
    expect(pass.code).toBe(0);
    expectShown(pass.out, ok.shown, 'step 2, bun run check');

    const mistake = step('bun run check:mistake');
    const refused = await bunRun(mistake.command.trim());
    expect(refused.code).toBe(1);
    expectShown(refused.out, mistake.shown, 'step 2, check:mistake');
    expect(DOC).toContain('The exit code is 1.');
  });

  test('step 3: find shows what the doc shows', async () => {
    expect((await bunRun('bun run generate')).code).toBe(0);
    for (const word of ['modal', 'hover-card']) {
      const s = step(`bun run find ${word}`);
      const result = await bunRun(`bun run find ${word}`);
      expect(result.code).toBe(0);
      expectShown(result.out, s.shown, `step 3, find ${word}`);
    }
  });

  describe('steps 5 to 7: a registry on a copy', () => {
    let work = '';
    let copy = '';
    let port = 0;
    let proc: ReturnType<typeof Bun.spawn> | undefined;
    let banner = '';
    const url = (text: string): string => text.replaceAll('4320', String(port));

    async function mcp(curl: string): Promise<{ text: string; isError: boolean }> {
      const body = /-d '([\s\S]*)'\s*$/.exec(curl)![1]!;
      const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body,
      });
      const raw = await response.text();
      const data = raw.split('\n').find(l => l.startsWith('data: '))!;
      const result = JSON.parse(data.slice(6)).result;
      return { text: result.content[0].text, isError: result.isError === true };
    }
    const health = async (): Promise<{ version: number; release: string; saved: boolean; ok: boolean }> =>
      (await fetch(`http://127.0.0.1:${port}/health`)).json() as never;

    beforeAll(async () => {
      expect((await bunRun('bun run generate')).code).toBe(0);
      port = await freePort();
      work = TEMP;
      // The doc copies `definition` to `definition-copy` in the top folder, beside `registered`. Same here, in a private folder.
      const cp = step('cp -R definition definition-copy').command;
      expect(cp).toContain('cp -R definition definition-copy');
      // The doc copies `definition` beside `registered`. Same here, in the private folder, under the doc's name.
      copy = join(SITE, 'definition-copy');
      cpSync(join(SITE, 'definition'), copy, { recursive: true });
      const serve = step('bun run serve definition-copy').command.split('\n').find(l => l.startsWith('bun run serve'))!;
      const args = serve.replace('bun run serve', '').trim().split(/\s+/).map(a => (a === 'definition-copy' ? copy : a === 'generated' ? GENERATED : a === '4320' ? String(port) : a));
      proc = Bun.spawn(['bun', 'packages/service/src/cli.ts', ...args], { cwd: ROOT, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' });
      const reader = (proc.stderr as ReadableStream<Uint8Array>).getReader();
      const decoder = new TextDecoder();
      const until = Date.now() + 90_000;
      while (!banner.includes('Pages are served') && Date.now() < until) {
        const { value, done } = await reader.read();
        if (done) break;
        banner += decoder.decode(value);
      }
      expect(banner).toContain('Pages are served');
    });

    afterAll(() => {
      proc?.kill();
    });

    test('step 5: the banner and /health are as shown', async () => {
      const shown = step('bun run serve definition-copy').shown;
      expectShown(banner.replaceAll(String(port), '4320'), shown, 'step 5, the banner');
      const h = step('curl http://127.0.0.1:4320/health');
      expect(await health()).toEqual(JSON.parse(h.shown));
    });

    test('step 6: the refused change writes nothing, the accepted one lands, and the outline has the address', async () => {
      const before = (await health()).version;
      const refusedStep = step('"--button-text":"#c2185b"');
      const refused = await mcp(refusedStep.command);
      expect(refused.isError).toBe(true);
      expectShown(refused.text, refusedStep.shown, 'step 6, the refused change');
      expect((await health()).version).toBe(before);

      const accepted = step('"docs.hello"');
      const got = await mcp(accepted.command);
      expect(got.isError).toBe(false);
      expectShown(got.text, accepted.shown, 'step 6, the accepted change');
      expect((await health()).version).toBe(before + 1);
      const page = await (await fetch(`http://127.0.0.1:${port}/pages/how-it-works-page`)).text();
      expect(page).toContain('Hello from the registry');

      const outline = step('"name":"get"');
      const shown = await mcp(outline.command);
      expectShown(shown.text.replaceAll(String(port), '4320'), outline.shown, 'step 6, the outline');
      // The address the doc names is in the outline the doc shows.
      const address = /Where did `([\d.]+)` come from/.exec(DOC)![1]!;
      expect(outline.shown).toContain(`${address}  text`);
      expect(accepted.command).toContain(`"at":"${address}"`);
    });

    test('step 7: the socket sends the first values at once, then only the stylesheet changes', async () => {
      const watch = blocks.find(b => b.lang === 'ts' && b.text.includes('WebSocket'))!;
      const file = join(mkdtempSync(join(tmpdir(), 'watch-')), 'watch.ts');
      writeFileSync(file, url(watch.text));
      const child = Bun.spawn(['bun', file], { stdout: 'pipe', stderr: 'pipe' });
      const reader = (child.stdout as ReadableStream<Uint8Array>).getReader();
      const decoder = new TextDecoder();
      let seen = '';
      const wait = async (lines: number): Promise<void> => {
        const until = Date.now() + 30_000;
        while (seen.split('\n').filter(Boolean).length < lines && Date.now() < until) {
          const { value, done } = await reader.read();
          if (done) break;
          seen += decoder.decode(value);
        }
      };
      try {
        await wait(2);
        const change = step('--palette-blue');
        expect((await mcp(change.command)).isError).toBe(false);
        await wait(3);
      } finally {
        child.kill();
        rmSync(join(file, '..'), { recursive: true, force: true });
      }
      const shown = blocks.find(b => b.lang === 'text' && b.text.startsWith('state stylesheet version 1'))!;
      const real = seen.split('\n').filter(Boolean).map(loose);
      expect(real.length).toBeGreaterThanOrEqual(3);
      // The two first lines come in either order. The third is the stylesheet, one version on.
      const docLines = shown.text.split('\n').map(loose);
      expect([...real.slice(0, 2)].sort()).toEqual(docLines.slice(0, 2).sort());
      expect(real[2]).toBe(docLines[2]);
    });
  });
});
