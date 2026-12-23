/**
 * Puts the runtime in a site that has none, so a swapped element draws: the release as a dependency, one folder that imports
 * and defines the atoms used and holds the brand's stylesheet, and the import of it in the app's entry when the entry is
 * certain. Nothing here runs before the person has said yes, and every write stays inside the site.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { RELEASE_VERSION } from '../../web/src/release.ts';
import { filesUnder, isInside, isSource, ProjectError } from './project.ts';
import { canWrite, findProgram, npmScript, programEnv, shown, writeInside } from './safe.ts';

/** The name sites and generated code import. On npm it is `@inregisterai/release`, installed under this name. */
export const PACKAGE = '@inregister/release';
/** The line every file of the mount folder starts with, so a later run knows the folder is its own. */
const OURS = '// Written by @inregisterai/migrate.';

export type Manager = 'npm' | 'pnpm' | 'yarn' | 'bun';
const LOCKS: readonly (readonly [file: string, manager: Manager])[] = [
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
];

export interface Mount {
  /** The mount folder, from the site's root, with forward slashes. */
  readonly folder: string;
  readonly framework: 'vite' | 'cra' | 'next' | 'other';
  readonly typescript: boolean;
  /** How the release is added, or undefined when the site already has it installed. */
  readonly install?: { readonly manager: Manager; readonly spec: string; readonly files: readonly string[] };
  /** The entry this run adds the import to, with what it will hold. */
  readonly entry?: { readonly file: string; readonly before: string; readonly after: string; readonly added: readonly string[] };
  /** The lines the person adds, when the entry is not certain. */
  readonly byHand: readonly string[];
  /** The atoms the folder imports, by name. */
  readonly atoms: readonly string[];
  /** True when the folder is there already, from an earlier run. Its brand stylesheet is kept. */
  readonly again: boolean;
}

/** Why there is no mount, in words for the plan. Undefined `why` means the site needs none. */
export type MountPlan = { readonly mount: Mount } | { readonly mount?: undefined; readonly why?: string };

export interface MountOptions {
  /** A release tarball or folder to install, in place of the one on npm. */
  readonly releasePackage?: string;
}

type Pack = { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; packageManager?: string };

function readPackage(root: string): Pack | undefined {
  try {
    return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Pack;
  } catch {
    return undefined;
  }
}

/** The package manager the site uses, by its lockfile, here or in a folder above it (a workspace). */
export function packageManager(root: string, pack: Pack): { manager: Manager; lock?: string } | { why: string } {
  const named = /^(npm|pnpm|yarn|bun)@/.exec(pack.packageManager ?? '')?.[1] as Manager | undefined;
  for (let folder = resolve(root); ; folder = dirname(folder)) {
    const locks = LOCKS.filter(([file]) => existsSync(join(folder, file)));
    if (locks.length > 0) {
      const managers = [...new Set(locks.map(([, manager]) => manager))];
      const lock = locks.find(([, manager]) => manager === (named ?? managers[0]));
      if (lock === undefined || (managers.length > 1 && named === undefined)) return { why: `There are lockfiles of ${managers.join(' and ')}, so the package manager is not certain.` };
      return { manager: lock[1], ...(folder === resolve(root) ? { lock: lock[0] } : {}) };
    }
    if (existsSync(join(folder, '.git')) || dirname(folder) === folder) return { manager: named ?? 'npm' };
  }
}

/** The import path from one of the site's files to another, without its ending. */
const specifier = (from: string, to: string): string => {
  const path = relative(dirname(from), to).split('\\').join('/').replace(/\.(tsx|ts|jsx|js)$/, '');
  return path.startsWith('.') ? path : `./${path}`;
};

/** Where a new import goes: after the comments and the `'use client'` or `'use strict'` lines a file opens with. */
function withImport(text: string, line: string): string {
  const head = /^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(['"])use [a-z ]+\1;?)*/.exec(text)?.[0] ?? '';
  const at = head === '' ? 0 : head.length;
  const before = text.slice(0, at);
  return `${before}${before === '' || before.endsWith('\n') ? '' : '\n'}${line}\n${text.slice(at)}`;
}

const readText = (root: string, file: string): string => readFileSync(join(root, file), 'utf8');

/** The app's entry, when there is exactly one it can be. */
function entryFile(root: string, framework: Mount['framework']): string | undefined {
  const there = (files: readonly string[]): string | undefined => {
    const found = files.filter(file => existsSync(join(root, file)));
    return found.length === 1 ? found[0] : undefined;
  };
  const endings = ['tsx', 'jsx', 'ts', 'js'];
  if (framework === 'next') return there(['app', 'src/app'].flatMap(folder => ['tsx', 'jsx', 'js'].map(end => `${folder}/layout.${end}`)));
  if (framework === 'cra') return there(endings.map(end => `src/index.${end}`));
  if (framework !== 'vite' || !existsSync(join(root, 'index.html'))) return undefined;
  const html = readText(root, 'index.html').replace(/<!--[\s\S]*?-->/g, '');
  const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map(match => match[0]).filter(tag => /type=["']module["']/.test(tag));
  const src = scripts.flatMap(tag => /\bsrc=["']\/?([^"':]+\.(?:tsx|jsx|ts|js))["']/.exec(tag)?.[1] ?? []);
  const file = src.length === 1 && scripts.length === 1 ? src[0]!.replace(/^\.\//, '') : undefined;
  return file !== undefined && isInside(root, resolve(root, file)) && existsSync(join(root, file)) ? file : undefined;
}

/** True for a file in a mount folder this tool wrote. Its values are the product's generated ones, so they are not the site's drift. */
export function inMountFolder(root: string, file: string): boolean {
  return ['src/inregister', 'inregister'].some(folder => file.startsWith(`${folder}/`) && ['mount.ts', 'mount.tsx', 'mount.js', 'mount.jsx'].some(name => existsSync(join(root, folder, name)) && readFileSync(join(root, folder, name), 'utf8').startsWith(OURS)));
}

/** The atoms the folder of an earlier run imports already. */
const imported = (text: string): string[] => [...text.matchAll(/release\/blocks\/([a-z0-9-]+)'/g)].map(match => match[1]!);

/**
 * Works out what mounting the runtime takes, writing nothing and running nothing. `atoms` are the ones the swaps would use.
 * A site that mounts the release itself, in any way, is left as it is.
 */
export function planMount(root: string, atoms: readonly string[], options: MountOptions = {}): MountPlan {
  if (atoms.length === 0) return {};
  const pack = readPackage(root);
  if (pack === undefined) return { why: 'There is no package.json here to add the release to.' };
  const deps = { ...pack.dependencies, ...pack.devDependencies };
  const src = existsSync(join(root, 'src')) ? 'src' : '';
  const folder = src === '' ? 'inregister' : `${src}/inregister`;
  const typescript = existsSync(join(root, 'tsconfig.json'));
  const framework: Mount['framework'] = 'next' in deps ? 'next' : 'react-scripts' in deps ? 'cra' : 'vite' in deps ? 'vite' : 'other';
  const main = `${folder}/${framework === 'next' ? `mount.${typescript ? 'tsx' : 'jsx'}` : `mount.${typescript ? 'ts' : 'js'}`}`;
  const again = existsSync(join(root, main)) && readText(root, main).startsWith(OURS);
  if (existsSync(join(root, folder)) && !again) return { why: `There is a folder ${folder}/ already, and it is not one this tool wrote.` };
  const own = filesUnder(root, isSource).filter(file => !shown(root, file).startsWith(`${folder}/`) && !shown(root, file).split('/').includes('vendor'));
  if (!again && own.some(file => /['"](?:@inregister(?:ai)?\/release|[^'"\n]*inregister[^'"\n]*\/web\/)/.test(readFileSync(file, 'utf8'))))
    return { why: 'The site imports the release itself already, so how it mounts it is left as it is.' };

  const installed = existsSync(join(root, 'node_modules', ...PACKAGE.split('/'), 'package.json'));
  let install: Mount['install'];
  if (!installed) {
    const found = packageManager(root, pack);
    if ('why' in found) return { why: found.why };
    const from = options.releasePackage === undefined ? `npm:@inregisterai/release@${RELEASE_VERSION}` : `file:${resolve(options.releasePackage)}`;
    install = { manager: found.manager, spec: `${PACKAGE}@${from}`, files: ['package.json', ...(found.lock === undefined ? [] : [found.lock])] };
  }

  const define = `${folder}/${framework === 'next' ? `define.${typescript ? 'ts' : 'js'}` : main.slice(folder.length + 1)}`;
  const already = again && existsSync(join(root, define)) ? imported(readText(root, define)) : [];
  const all = [...new Set([...already, ...atoms])].sort();

  const file = entryFile(root, framework);
  const line = (from: string): string => (framework === 'next' ? `import InRegisterAiMount from '${specifier(from, main)}';` : `import '${specifier(from, main)}';`);
  let entry: Mount['entry'];
  let byHand: string[] = [];
  const holds = (text: string): boolean => new RegExp(`['"][^'"\\n]*inregister/mount(?:\\.[jt]sx?)?['"]`).test(text);
  if (file !== undefined) {
    const before = readText(root, file);
    if (!holds(before)) {
      if (framework !== 'next') entry = { file, before, after: withImport(before, line(file)), added: [line(file)] };
      else if (before.split('</body>').length === 2)
        entry = { file, before, after: withImport(before.replace(/([ \t]*)<\/body>/, (_all, indent: string) => `${indent}  <InRegisterAiMount />\n${indent}</body>`), line(file)), added: [line(file), '<InRegisterAiMount />   (just before </body>)'] };
    }
  }
  if (entry === undefined && !own.some(path => holds(readFileSync(path, 'utf8'))))
    byHand = framework === 'next' ? [`import InRegisterAiMount from '<path to>/${main.replace(/\.[jt]sx$/, '')}';`, '<InRegisterAiMount />   (in your root layout, or in _app for the pages router)'] : [`import './${main.slice(src === '' ? 0 : src.length + 1).replace(/\.[jt]s$/, '')}';   (in your app's entry${src === '' ? '' : `, in ${src}/`})`];

  return { mount: { folder, framework, typescript, ...(install === undefined ? {} : { install }), ...(entry === undefined ? {} : { entry }), byHand, atoms: all, again } };
}

/** The files of the mount folder, by name. The brand stylesheet is written beside them, by the release's own generator. */
export function mountFiles(mount: Mount): Map<string, string> {
  const about = `${OURS} It puts the InRegisterAi atoms your screens use on the page.\n// Run migrate again to add more. The brand is brands.css, written from the draft definition.\n`;
  const define = [
    `import { blockTag, registeredBlocks } from '${PACKAGE}/core';`,
    ...mount.atoms.map(atom => `import '${PACKAGE}/blocks/${atom}';`),
    '',
    'for (const [name, element] of registeredBlocks()) if (!customElements.get(blockTag(name))) customElements.define(blockTag(name), element);',
    '',
  ].join('\n');
  const styles = `import '${PACKAGE}/ir-atoms.css';\nimport './brands.css';\n`;
  const end = mount.typescript ? 'ts' : 'js';
  if (mount.framework !== 'next') return new Map([[`mount.${end}`, `${about}${styles}${define}`]]);
  return new Map([
    [
      `mount.${end}x`,
      `${about}'use client';\n\nimport { useEffect } from 'react';\n${styles}\n/** Atoms are custom elements, so they are defined in the browser, once React has taken over the page. */\nexport default function InRegisterAiMount()${mount.typescript ? ': null' : ''} {\n  useEffect(() => {\n    void import('./define');\n  }, []);\n  return null;\n}\n`,
    ],
    [`define.${end}`, `${about}${define}`],
  ]);
}

/** Yarn 2 and later write `__metadata:` in their lockfile, and take other flags than Yarn 1. */
function newerYarn(root: string): boolean {
  for (let folder = resolve(root); ; folder = dirname(folder)) {
    const lock = join(folder, 'yarn.lock');
    if (existsSync(join(folder, '.yarnrc.yml')) || (existsSync(lock) && readFileSync(lock, 'utf8').includes('__metadata:'))) return true;
    if (existsSync(lock) || existsSync(join(folder, '.git')) || dirname(folder) === folder) return false;
  }
}

/** One exact version, and no install script of any package: the release has none, and this run does not start the others. */
export function installArgs(root: string, install: NonNullable<Mount['install']>): string[] {
  switch (install.manager) {
    case 'npm':
      return ['install', '--save-exact', '--ignore-scripts', install.spec];
    case 'pnpm':
      return ['add', '--save-exact', '--ignore-scripts', install.spec];
    case 'bun':
      return ['add', '--exact', '--ignore-scripts', install.spec];
    case 'yarn':
      return ['add', '--exact', newerYarn(root) ? '--mode=skip-build' : '--ignore-scripts', install.spec];
  }
}

/** Adds the release with the site's own package manager. Every part is one argument; there is no shell. */
export function installRelease(root: string, install: NonNullable<Mount['install']>): void {
  // The package manager writes these itself, so they are checked first as every other write is.
  for (const file of install.files) canWrite(root, join(root, file));
  const args = installArgs(root, install);
  const script = install.manager === 'npm' ? npmScript(root) : undefined;
  const program = script === undefined ? findProgram(install.manager, root) : process.execPath;
  if (program === undefined) throw new ProjectError(`${install.manager} was not found outside this folder.`);
  execFileSync(program, script === undefined ? args : [script, ...args], { cwd: root, env: programEnv(root), stdio: ['ignore', 'pipe', 'pipe'], timeout: 300_000 });
}

/**
 * The brand stylesheet, written by the installed release's own generator from the draft's brand, so it is of the release the
 * site draws with. The settings at `:root` go in the `inregister` layer: a custom property the site declares under the same
 * name is then the site's, and nothing here changes what the site's own styles draw.
 */
export function brandStylesheet(root: string, brandCss: string, scratch: string): string {
  const release = join(root, 'node_modules', ...PACKAGE.split('/'));
  const definition = join(scratch, 'brand-definition');
  const out = join(scratch, 'brand-out');
  const put = (file: string, text: string): void => {
    mkdirSync(dirname(join(definition, file)), { recursive: true });
    writeFileSync(join(definition, file), text);
  };
  put('brands/draft.css', brandCss);
  put('brands/shared.css', '/* Settings every brand shares. */\n');
  put('words/en.json', '{}\n');
  put(
    'inregister.json',
    `${JSON.stringify({ name: 'Mount', brands: ['draft'], defaultBrand: 'draft', brandNames: { draft: 'Draft' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: relative(definition, join(release, 'library')) })}\n`,
  );
  try {
    execFileSync(process.execPath, [join(release, 'cli.mjs'), 'generate', definition, out], { cwd: scratch, env: programEnv(root), stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 });
  } catch (error) {
    const said = `${(error as { stdout?: Buffer }).stdout?.toString() ?? ''}${(error as { stderr?: Buffer }).stderr?.toString() ?? ''}`;
    throw new ProjectError(`The brand stylesheet could not be written. ${said.split('\n').filter(Boolean).slice(0, 3).join(' ')}`);
  }
  const css = readFileSync(join(out, 'web', 'brands.css'), 'utf8').replace(/^:root, :host \{\n[\s\S]*?\n\}$/m, block => `@layer inregister {\n${block}\n}`);
  const types = join(out, 'web', 'jsx.d.ts');
  // A yes or no setting is typed as the attribute's words. In JSX a bare `disabled` is `true`, which the element takes too.
  writeFileSync(join(scratch, 'elements.d.ts'), existsSync(types) ? readFileSync(types, 'utf8').replaceAll("?: 'true' | 'false';", "?: boolean | 'true' | 'false';") : '');
  return css;
}

/** Writes the folder, and the entry when it is certain. `scratch` holds what `brandStylesheet` left there. */
export function writeMount(root: string, mount: Mount, brand: string | undefined, scratch: string): void {
  const at = (name: string): string => join(root, mount.folder, name);
  for (const [name, text] of mountFiles(mount)) writeInside(root, at(name), text);
  if (brand !== undefined) {
    writeInside(root, at('brands.css'), brand);
    const types = readFileSync(join(scratch, 'elements.d.ts'), 'utf8');
    if (mount.typescript && types !== '') writeInside(root, at('elements.d.ts'), types);
  }
  if (mount.entry !== undefined) writeInside(root, join(root, mount.entry.file), mount.entry.after);
}

/** Every file of the site a mount writes, so each is checked before any is written. */
export function mountTargets(mount: Mount): string[] {
  return [...[...mountFiles(mount).keys(), 'brands.css', 'elements.d.ts'].map(name => `${mount.folder}/${name}`), ...(mount.entry === undefined ? [] : [mount.entry.file])];
}

