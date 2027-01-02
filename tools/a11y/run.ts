/**
 * `bun run a11y [section[,section]] [--group name] [--serial] [--skip-build] [--jobs N]`: the WCAG 2.2 AA gate.
 *
 * It builds the React demo, serves the build with the preview server on a free port, and runs the audit in a headless
 * browser (axe on every route, brand, language and width; every open state; scripted checks of focus, target size and
 * non-text contrast; every block inside the strong and inverse tones of a band). It exits 1 on any failure.
 *
 * With no section, every section runs, in the groups `GROUPS` names, side by side after one shared build: each group has
 * its own server, browser and reports (`tools/a11y/out/<group>/`), and its output goes to `tools/a11y/out/a11y-<group>.log`.
 * At most `--jobs N` (or `SHARD_JOBS`, or about half the CPU cores) run at once, since a busy machine made the gate flaky
 * before (#104). The summary names any group that failed. `--group name` runs one group (CI runs each on its own machine),
 * and `--serial` runs every section in one browser, one after another, as the gate did before.
 *
 * Every process it starts (the servers, the audits and their browsers) is stopped when it finishes, on success, on failure and on Ctrl-C.
 *
 * `section` is one of `axe`, `states`, `checks`, `controls`, `bands`, `layout`, `motion`, `panels`, `brand`, `print`, `part`, `set`, `redraw`, `live`, `dark` or `all`
 * (the default), or several joined by commas. `part` audits every sample page drawn inside a shadow-root part (record 0051), from the page `partPage` builds.
 * `redraw` draws every atom, changes each thing it watches, and fails if the control its card names is ever replaced (0053),
 * from the list `atomList` writes. `set` draws every sample page in a brand that sets every optional setting to something
 * other than its default (0129), from `every-setting.css`. `live` sets every brand setting, under its live name, on the element that carries the brand
 * and fails if nothing the page draws changes (#151), from the list `liveList` writes. `dark` draws every route for a reader who
 * prefers dark, in each brand with a dark side (0130).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadDefinition, parseTokens } from '../../packages/definition/src/index.ts';
import { applyOverlay } from '../../packages/check/src/overlay.ts';
import { blockElementNames, blocksStylesheet } from '../../packages/release/src/css.ts';
import { BUILT_SETTINGS, brandStylesheet, resolvedTokens, webSettingName } from '../../packages/generate/src/web.ts';
import { flag, jobsFrom, runShards } from '../shards/pool.ts';
import { BRANDS, GROUPS } from './groups.ts';

const root = resolve(import.meta.dir, '..', '..');
const args = process.argv.slice(2);
const skipBuild = args.includes('--skip-build');
// Set by the parent run for each group: the build and the lists are already made, and the group writes into its own folder.
const skipPrepare = args.includes('--skip-prepare');
const group = flag(args, '--group');
const valued = new Set(['--group', '--jobs', '--out'].map(name => args.indexOf(name) + 1).filter(at => at > 0));
const section = args.find((arg, at) => !arg.startsWith('--') && !valued.has(at)) ?? 'all';
const lists = resolve(root, 'tools/a11y/out');
const out = resolve(root, flag(args, '--out') ?? 'tools/a11y/out');

const started: Bun.Subprocess[] = [];

function stopAll(): void {
  for (const child of started) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    stopAll();
    process.exit(130);
  });
}
process.on('exit', stopAll);

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, fetch: () => new Response('') });
  const port = probe.port;
  await probe.stop(true);
  if (port === undefined) throw new Error('No free port found.');
  return port;
}

/**
 * Waits for the server to say it is listening, on its first line of output. That is the signal: once Bun.serve has
 * returned, the port is taken and answers. If the server stops first, it never will. The minute is only there to end a
 * run that has stuck; it is not how long the server is expected to take.
 */
async function listening(server: Bun.Subprocess<'ignore', 'pipe', 'inherit'>, address: string): Promise<void> {
  const reader = server.stdout.getReader();
  const said = (async (): Promise<boolean> => {
    const text = new TextDecoder();
    let heard = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return false;
      heard += text.decode(value, { stream: true });
      if (heard.includes(address)) return true;
    }
  })();
  const stuck = Bun.sleep(60_000).then(() => false);
  const up = await Promise.race([said, server.exited.then(() => false), stuck]);
  if (!up) throw new Error(`The preview server did not start at ${address}.`);
  reader.releaseLock();
  // Nobody reads the rest, so let it go rather than fill the pipe.
  void server.stdout.pipeTo(new WritableStream());
}

/**
 * The page the `part` section audits (record 0051): `dist/part/`, with the runtime, the release's atoms stylesheet and the
 * sample's brand stylesheet. Each sample page is drawn inside a shadow-root part, with nothing on the page itself.
 *
 * `dist/set/`, for the `set` section, is the same page with brand A drawn with every optional setting set (0129).
 */
async function partPage(dist: string, folder: 'part' | 'set' = 'part'): Promise<void> {
  const at = join(dist, folder);
  mkdirSync(at, { recursive: true });
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'part-entry.ts')], outdir: at, target: 'browser', naming: 'part.js', define: { 'process.env.NODE_ENV': '"development"' } });
  if (!built.success) throw new AggregateError(built.logs, 'The part page did not build.');
  const definition = loadDefinition(join(root, 'definition'));
  writeFileSync(join(at, 'blocks.css'), await blocksStylesheet(join(root, 'packages', 'web', 'src'), blockElementNames(definition), (definition.manifest.registerFrom ?? []).map(folder => resolve(definition.root, folder))));
  const every = parseTokens(readFileSync(join(import.meta.dir, 'every-setting.css'), 'utf8')).tokens;
  writeFileSync(join(at, 'brands.css'), folder === 'part' ? readFileSync(join(root, 'generated', 'web', 'brands.css'), 'utf8') : brandStylesheet(applyOverlay(definition, { brands: { a: every } }, 'every-setting.css')));
  writeFileSync(join(at, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>A page in a shadow-root part</title></head><body><div id="part"></div><script type="module" src="part.js"></script></body></html>\n');
}

/** A few values to try for one setting or word of a card: each choice of a list, yes and no, a number, or some words. */
function tries(schema: unknown, images: readonly string[]): string[] {
  const one = (schema ?? {}) as { enum?: readonly unknown[]; type?: string; format?: string };
  if (one.format === 'image' && images.length > 0) return images.slice(0, 2);
  if (Array.isArray(one.enum)) return one.enum.map(String);
  if (one.type === 'boolean') return ['true', 'false'];
  if (one.type === 'number' || one.type === 'integer') return ['1', '3', '40'];
  if (one.format === 'icon') return ['close', 'down'];
  return ['Words', 'Other words'];
}

/**
 * The list the `redraw` section reads (0053): every atom, the control its card names, and for each thing it watches the
 * values to try. What the card requires is set first, and one child goes in each slot, so the atom has drawn its control
 * before anything changes.
 */
function atomList(out: string): void {
  const definition = loadDefinition(join(root, 'definition'));
  const images = Object.keys(definition.images);
  const atoms = Object.values(definition.entries)
    .filter(card => card.level === 'atom' && card.kind === 'coded')
    .map(card => {
      const props = (card.props?.properties ?? {}) as Readonly<Record<string, unknown>>;
      const needed = new Set<string>([...((card.props?.required ?? []) as readonly string[]), ...Object.entries(card.text ?? {}).filter(([, slot]) => slot.required === true).map(([name]) => name)]);
      const values: Record<string, string[]> = {};
      for (const [name, schema] of Object.entries(props)) values[name] = tries(schema, images);
      for (const name of Object.keys(card.text ?? {})) values[name] = tries(undefined, images);
      // A setting an atom draws nothing without, whose kind the card cannot say: a code's words, and a frame on a listed host.
      const given: Readonly<Record<string, Readonly<Record<string, string>>>> = { 'qr-code': { value: 'https://example.org/' }, embed: { src: `https://${definition.manifest.frameHosts?.[0]}/` } };
      for (const [name, value] of Object.entries(given[card.name] ?? {})) {
        values[name] = [value, `${value}other`];
        needed.add(name);
      }
      return { name: card.name, control: card.control ?? null, values, needed: [...needed], slots: card.slots ?? [], remakes: card.remakes ?? [] };
    });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'atoms.json'), JSON.stringify(atoms, null, 1));
}

/**
 * Another value of the same kind, for a setting that is the same in every brand: a colour, a number, a percentage, a time, a
 * length, or a curve. Nothing when the kind cannot be told.
 */
function otherValue(value: string): string | undefined {
  const text = value.trim();
  if (/^(#|rgb|hsl|oklch|oklab|lab\(|lch\(|color|transparent$|white$|black$)/i.test(text)) return text.toLowerCase() === '#7a1fa2' ? '#1fa27a' : '#7a1fa2';
  if (/^\d{3}$/.test(text)) return text === '300' ? '700' : '300';
  if (/^-?\d*\.?\d+$/.test(text)) return String(Number(text) + 0.37);
  if (/^-?\d*\.?\d+%$/.test(text)) return text === '37%' ? '63%' : '37%';
  if (/^-?\d*\.?\d+m?s$/.test(text)) return text === '777ms' ? '333ms' : '777ms';
  if (/^-?\d*\.?\d+(deg|turn|rad)$/.test(text)) return text === '45deg' ? '20deg' : '45deg';
  if (/^(cubic-bezier|steps|linear|ease)/.test(text)) return 'cubic-bezier(0.9, 0, 0.1, 1)';
  if (/^(-?\d*\.?\d+(px|rem|em|vw|vh|ch)|0|calc\(|clamp\(|min\(|max\()/.test(text) && !/\s/.test(text.replace(/\([^)]*\)/g, ''))) return `calc(${text === '0' ? '0px' : text} + 3px)`;
  return undefined;
}

/** Values of many kinds, tried in turn after the first two when a setting changes nothing: one of them is of its kind. */
const ANY_KIND = ['#7a1fa2', 'linear-gradient(#7a1fa2, #1fa27a)', '37% 63%', '33px', '13pt', 'uppercase', 'serif', '0.37em', '2', '45deg', '0 4px 12px #7a1fa2', 'wrap', 'border-box'];

/**
 * The list the `live` section reads (#151): for each brand, every setting it has (its own and the shared ones) that a page
 * may change live, the name a page changes it under, and new values to try in turn: another brand's, one of the same kind, then
 * one of each kind.
 */
function liveList(out: string): void {
  const definition = loadDefinition(join(root, 'definition'));
  const resolved = resolvedTokens(definition);
  // While you work on a setting: A11Y_LIVE_ONLY=--one,--two sweeps those alone, in seconds. CI sets none, so it sweeps them all.
  const only = (process.env['A11Y_LIVE_ONLY'] ?? '').split(',').filter(name => name !== '');
  const brands: Record<string, { name: string; live: string; value: string; tries: string[] }[]> = {};
  for (const id of definition.manifest.brands) {
    const own = resolved[id] ?? {};
    brands[id] = Object.keys(own)
      .filter(name => !BUILT_SETTINGS.includes(name) && (only.length === 0 || only.includes(name)))
      .sort()
      .map(name => {
        const value = own[name] ?? '';
        const other = definition.manifest.brands.map(brand => resolved[brand]?.[name]).find(one => one !== undefined && one.trim() !== value.trim());
        const tries = [other, otherValue(value), ...ANY_KIND].filter((one, at, all): one is string => one !== undefined && one.trim() !== value.trim() && all.indexOf(one) === at);
        return { name, live: webSettingName(name), value, tries };
      });
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'live.json'), JSON.stringify(brands, null, 1));
}

/** Each group in its own process, at most `--jobs` at once, after the one build and the lists made above. */
async function groups(names: readonly string[]): Promise<number> {
  const unknown = names.filter(name => GROUPS[name] === undefined);
  if (unknown.length > 0) throw new Error(`No group named ${unknown.join(', ')}. The groups: ${Object.keys(GROUPS).join(', ')}.`);
  const shards = names.map(name => ({
    name: `a11y-${name}`,
    command: ['bun', 'tools/a11y/run.ts', GROUPS[name]!.sections.join(','), '--skip-build', '--skip-prepare', '--out', join(lists, name)],
    env: { A11Y_BRANDS: (GROUPS[name]!.brands ?? BRANDS).join(','), ...(GROUPS[name]!.share === undefined ? {} : { A11Y_LIVE_SHARE: GROUPS[name]!.share.join('/') }) },
  }));
  const results = await runShards(shards, { cwd: root, folder: lists, jobs: jobsFrom(args), stream: true, what: 'The WCAG 2.2 AA gate' });
  const failed = results.filter(result => result.code !== 0);
  console.log(failed.length === 0 ? '\nWCAG 2.2 AA gate passed in every group: 0 failures' : `\nWCAG 2.2 AA gate FAILED in ${failed.map(result => result.name).join(', ')}`);
  return failed.length === 0 ? 0 : 1;
}

async function main(): Promise<number> {
  if (!skipBuild) {
    const build = Bun.spawn(['bun', 'run', '--cwd', 'apps/react-demo', 'build'], { cwd: root, stdout: 'ignore', stderr: 'inherit' });
    started.push(build);
    if ((await build.exited) !== 0) {
      console.error('The site did not build.');
      return 1;
    }
  }
  if (!skipPrepare) {
    await partPage(resolve(root, 'apps/react-demo/dist'));
    await partPage(resolve(root, 'apps/react-demo/dist'), 'set');
    atomList(lists);
    liveList(lists);
  }
  if (group !== undefined) return await groups(group.split(','));
  if (section === 'all' && !args.includes('--serial')) return await groups(Object.keys(GROUPS));
  const port = await freePort();
  const server = Bun.spawn(['bun', 'packages/web/mock/serve.ts', 'apps/react-demo/dist', String(port)], { cwd: root, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' });
  started.push(server);
  const base = `http://localhost:${port}`;
  await listening(server, base);
  console.log(`Auditing ${base} (${section}${process.env.A11Y_BRANDS === undefined ? '' : `; brands ${process.env.A11Y_BRANDS}`})`);
  const audit = Bun.spawn(['node', 'tools/a11y/a11y.mjs', section], {
    cwd: root,
    stdout: 'inherit',
    stderr: 'inherit',
    env: { ...process.env, BASE: base, OUT: out, IN: lists },
  });
  started.push(audit);
  return await audit.exited;
}

let code = 1;
try {
  code = await main();
} catch (problem) {
  console.error(problem instanceof Error ? problem.message : String(problem));
} finally {
  stopAll();
}
process.exit(code);
