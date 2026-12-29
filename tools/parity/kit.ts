/**
 * Gets the libraries `bun run parity` measures against, as a site gets them, into the tool's own folder. None of their code
 * is kept in this repository, and none reaches a release.
 *
 * MUI and the packages under the components come from npm, at the versions in `kit/package.json` and `kit/bun.lock`.
 * shadcn/ui is code its registry hands out, with no version, so each answer must have the hash in `kit/shadcn.json`
 * (`pinned.ts`). A file that changed, or that nobody pinned, stops the run. `--pin` takes what is there now.
 *
 * None of the fetched code runs on the machine. esbuild only reads it: Bun's own bundler runs a macro a file asks for, with
 * `--no-macros` too. Packages install without their scripts. The code runs in Chromium, in its sandbox.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import { declarations, hashOf, verified } from './pinned.ts';
import type { Hashes } from './pinned.ts';

const REGISTRY = 'https://ui.shadcn.com/r';
const HERE = import.meta.dir;

interface Item {
  readonly registryDependencies?: readonly string[];
  readonly files: readonly { readonly path: string; readonly content: string }[];
}
interface Pinned {
  readonly style: string;
  readonly base: string;
  readonly components: readonly string[];
  readonly hashes: Hashes;
}

const pinnedFile = join(HERE, 'kit', 'shadcn.json');
const pinned = JSON.parse(readFileSync(pinnedFile, 'utf8')) as Pinned;

async function ask(path: string): Promise<string> {
  let failed = '';
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const answer = await fetch(`${REGISTRY}/${path}`, { signal: AbortSignal.timeout(20_000) });
      if (answer.ok) return await answer.text();
      failed = `it answered ${answer.status}`;
    } catch (problem) {
      failed = problem instanceof Error ? problem.message : String(problem);
    }
    await Bun.sleep(1000 * 2 ** attempt);
  }
  throw new Error(`Could not get ${path} from the shadcn/ui registry: ${failed}.`);
}

export interface Kit {
  /** The folder its packages and components are in. */
  readonly folder: string;
  /** The stylesheet of the shadcn/ui pages. */
  readonly stylesheet: string;
}

/** Installs and fetches the libraries into `folder`. With `pin` it writes the hashes of what came. */
export async function getKit(folder: string, pin: boolean): Promise<Kit> {
  mkdirSync(folder, { recursive: true });
  for (const file of ['package.json', 'bun.lock']) cpSync(join(HERE, 'kit', file), join(folder, file));
  const install = Bun.spawnSync(['bun', 'install', '--frozen-lockfile', '--ignore-scripts'], { cwd: folder, stdout: 'ignore', stderr: 'pipe', env: { ...process.env, BUN_INSTALL_CACHE_DIR: join(folder, 'cache') } });
  if (install.exitCode !== 0) throw new Error(`The libraries did not install. ${install.stderr.toString()}`);

  const source = join(folder, 'src');
  mkdirSync(join(source, 'ui'), { recursive: true });
  mkdirSync(join(source, 'hooks'), { recursive: true });
  const hashes: Record<string, string> = {};
  const trusted = async (path: string): Promise<unknown> => {
    const body = await ask(path);
    if (pin) hashes[path] = hashOf(body);
    else verified(path, body, pinned.hashes);
    return JSON.parse(body);
  };
  const wanted = [...pinned.components];
  for (let at = 0; at < wanted.length; at += 1) {
    const name = wanted[at] as string;
    const item = (await trusted(`styles/${pinned.style}/${name}.json`)) as Item;
    for (const needed of item.registryDependencies ?? []) if (/^[a-z][a-z0-9-]*$/.test(needed) && !wanted.includes(needed)) wanted.push(needed);
    for (const file of item.files) {
      const [, kind, base] = /\/(ui|hooks)\/([\w-]+\.tsx?)$/.exec(file.path) ?? [];
      if (kind === undefined || base === undefined) continue;
      writeFileSync(join(source, kind, base), file.content);
    }
  }
  const light = ((await trusted(`colors/${pinned.base}.json`)) as { cssVars: { light: Record<string, unknown> } }).cssVars.light;

  cpSync(join(HERE, 'reference'), join(source, 'reference'), { recursive: true });
  cpSync(join(HERE, 'pairs.ts'), join(source, 'pairs.ts'));
  writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify({ compilerOptions: { jsx: 'react-jsx', baseUrl: '.', paths: { '@/app/(create)/components/icon-placeholder': ['src/reference/icon'], '@/components/ui/*': ['src/ui/*'], [`@/registry/${pinned.style}/ui/*`]: ['src/ui/*'], [`@/registry/${pinned.style}/hooks/*`]: ['src/hooks/*'] } } }));

  if (pin) writeFileSync(pinnedFile, `${JSON.stringify({ ...pinned, hashes: Object.fromEntries(Object.entries(hashes).sort()) }, null, 2)}\n`);
  return { folder, stylesheet: await stylesheet(folder, source, light) };
}

/** The stylesheet a site has after the library's own set-up: Tailwind, its additions, and the colours of the theme. */
async function stylesheet(folder: string, source: string, colours: Readonly<Record<string, unknown>>): Promise<string> {
  const values = declarations(colours);
  const names = Object.keys(colours).filter(name => name !== 'radius');
  const input = [
    '@import "tailwindcss";',
    '@import "tw-animate-css";',
    '@import "shadcn/tailwind.css";',
    `@theme inline { --font-sans: 'Geist Variable', sans-serif; ${names.map(name => `--color-${name}: var(--${name});`).join(' ')}`,
    '--radius-sm: calc(var(--radius) * 0.6); --radius-md: calc(var(--radius) * 0.8); --radius-lg: var(--radius); --radius-xl: calc(var(--radius) * 1.4); --radius-4xl: calc(var(--radius) * 2.6); }',
    `:root { ${values} }`,
    '@layer base { * { @apply border-border outline-ring/50; } body { @apply bg-background text-foreground; } }',
  ].join('\n');
  const compiler = await compile(input, { base: folder, onDependency: () => {} });
  const scanner = new Scanner({ sources: [{ base: source, pattern: '**/*.{ts,tsx}', negated: false }] });
  return compiler.build(scanner.scan());
}

/** Writes one library's side into `out`, whole. esbuild has no macros, and no plugin is given to it. */
export function bundle(folder: string, library: string, out: string): void {
  const done = Bun.spawnSync(['node', join(folder, 'node_modules', 'esbuild', 'bin', 'esbuild'), join(folder, 'src', 'reference', `${library}-entry.tsx`), '--bundle', '--format=esm', '--jsx=automatic', `--tsconfig=${join(folder, 'tsconfig.json')}`, '--define:process.env.NODE_ENV="production"', '--log-level=error', `--outfile=${join(out, `${library}-entry.js`)}`], { cwd: folder, stdout: 'pipe', stderr: 'pipe' });
  if (done.exitCode !== 0) throw new Error(`The ${library} pages did not build. ${done.stderr.toString()}`);
}

/** Whether `folder` has a kit already, for `--again`. */
export const hasKit = (folder: string): boolean => existsSync(join(folder, 'node_modules'));
