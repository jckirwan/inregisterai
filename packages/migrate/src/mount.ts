/**
 * Puts the runtime in a site that has none, so a swapped element draws: the release as a dependency, one folder that imports
 * and defines the atoms used and holds the brand's stylesheet, and the import of it in the app's entry when the entry is
 * certain. Nothing here runs before the person has said yes, and every write stays inside the site.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { layerRootSettings } from '../../web/src/brand-layer.ts';
import { RELEASE_VERSION } from '../../web/src/release.ts';
import { PROVIDER_FILE, providerFiles } from './connect-mui.ts';
import { filesUnder, isInside, isSource, ProjectError } from './project.ts';
import { canWrite, findProgram, npmScript, programEnv, shown, writeInside } from './safe.ts';

/** The name sites and generated code import. On npm it is `@inregisterai/release`, installed under this name. */
export const PACKAGE = '@inregister/release';
/** The line every file of the mount folder starts with, so a later run knows the folder is its own. */
const OURS = '// Written by @inregisterai/migrate.';
const isOurs = (text: string): boolean => text.startsWith(OURS);

export type Manager = 'npm' | 'pnpm' | 'yarn' | 'bun';
const LOCKS: readonly (readonly [file: string, manager: Manager])[] = [
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
];

/** The lockfile a package manager starts when there is none. */
const newLock = (manager: Manager): string => LOCKS.find(([, of]) => of === manager)![0];

export interface Mount {
  /** The mount folder, from the site's root, with forward slashes. */
  readonly folder: string;
  readonly framework: 'vite' | 'cra' | 'next' | 'other';
  readonly typescript: boolean;
  /** How the release is added, or undefined when the site already has it installed. */
  readonly install?: { readonly manager: Manager; readonly spec: string; readonly files: readonly string[] };
  /** The entry this run adds the import to. `into` adds it to the entry's text, as the run's other changes leave that. */
  readonly entry?: { readonly file: string; readonly before: string; readonly into: (text: string) => string; readonly added: readonly string[] };
  /** The lines the person adds, when the entry is not certain. */
  readonly byHand: readonly string[];
  /** The atoms the folder imports, by name. */
  readonly atoms: readonly string[];
  /** True when the folder is there already, from an earlier run. Its brand stylesheet is kept. */
  readonly again: boolean;
  /** The registry the brand is followed from. Empty until one is given. */
  readonly registry: string;
  /** The address `--registry` gave in this run. Without it, an address a person typed into the folder stays. */
  readonly given?: string;
  /** True when this run writes the MUI provider into the folder. */
  readonly theme?: boolean;
}

/** Why there is no mount, in words for the plan. Undefined `why` means the site needs none. */
export type MountPlan = { readonly mount: Mount } | { readonly mount?: undefined; readonly why?: string };

export interface MountOptions {
  /** A release tarball or folder to install, in place of the one on npm. */
  readonly releasePackage?: string;
  /** The site has settings to connect to the brand, so it needs the brand stylesheet even with no atom. */
  readonly connect?: boolean;
  /** A registry's address, as `registryAddress` gives it. */
  readonly registry?: string;
  /** The site's MUI provider is swapped, so its file goes in the folder. */
  readonly theme?: boolean;
}

/** A registry is a plain origin: https, or http on this machine. It is written into the site's code, so nothing else passes. */
export function registryAddress(given: string): string {
  const refuse = (): never => {
    throw new ProjectError('--registry must be a plain address such as https://registry.example.com, or http://localhost:8787, with no path, name or password.');
  };
  if (!/^https?:\/\/(\[[0-9a-f:]+\]|[a-z0-9.-]+)(:\d+)?\/?$/i.test(given)) return refuse();
  let url: URL;
  try {
    url = new URL(given);
  } catch {
    return refuse();
  }
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return refuse();
  return url.origin;
}

const LINE = /^(?:export )?const REGISTRY\b[^\n]*;$/m;
const DEFAULT_LINE = /= (''|"");$/;

/** The address a file of ours holds, when it is one this tool would write. */
function addressIn(text: string): string | undefined {
  const said = /^(?:export )?const REGISTRY(?:: string)? = (['"])([^'"\\\n]*)\1;$/m.exec(text)?.[2];
  try {
    return said === undefined || said === '' ? undefined : registryAddress(said);
  } catch {
    return undefined;
  }
}

/** A file of ours written again, with the line a person typed into the old one, unless `--registry` gave another. */
function keepAddress(root: string, file: string, text: string, given: string | undefined): string {
  const was = existsSync(join(root, file)) ? LINE.exec(readText(root, file))?.[0] : undefined;
  return given === undefined && was !== undefined && !DEFAULT_LINE.test(was) ? text.replace(LINE, now => (now.startsWith('export ') && !was.startsWith('export ') ? `export ${was}` : was)) : text;
}

/** Where the mount folder goes, from the site's root. */
export const mountFolder = (root: string): string => (existsSync(join(root, 'src')) ? 'src/inregister' : 'inregister');

/** The MUI provider an earlier run wrote into the folder. */
function providerIn(root: string, folder: string): string | undefined {
  return [`${folder}/${PROVIDER_FILE}.ts`, `${folder}/${PROVIDER_FILE}.js`].find(file => existsSync(join(root, file)) && isOurs(readText(root, file)));
}

type Pack = { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; packageManager?: string };

function readPackage(root: string): Pack | undefined {
  try {
    return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Pack;
  } catch {
    return undefined;
  }
}

/** The package manager the site uses, by its lockfile, here or in a folder above it (a workspace), named from the site. */
export function packageManager(root: string, pack: Pack): { manager: Manager; lock?: string } | { why: string } {
  const named = /^(npm|pnpm|yarn|bun)@/.exec(pack.packageManager ?? '')?.[1] as Manager | undefined;
  for (let folder = resolve(root); ; folder = dirname(folder)) {
    const locks = LOCKS.filter(([file]) => existsSync(join(folder, file)));
    if (locks.length > 0) {
      const managers = [...new Set(locks.map(([, manager]) => manager))];
      const lock = locks.find(([, manager]) => manager === (named ?? managers[0]));
      if (lock === undefined || (managers.length > 1 && named === undefined)) return { why: `There are lockfiles of ${managers.join(' and ')}, so the package manager is not certain.` };
      return { manager: lock[1], lock: shown(resolve(root), join(folder, lock[0])) };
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
  return ['src/inregister', 'inregister'].some(folder => file.startsWith(`${folder}/`) && ['mount.ts', 'mount.tsx', 'mount.js', 'mount.jsx'].some(name => existsSync(join(root, folder, name)) && isOurs(readFileSync(join(root, folder, name), 'utf8'))));
}

/** The release's folder, where the site would resolve it from: its own `node_modules`, or one above it in a workspace. */
export function installedRelease(root: string, names: readonly string[] = [PACKAGE]): string | undefined {
  for (let folder = resolve(root); ; folder = dirname(folder)) {
    const found = names.map(name => join(folder, 'node_modules', ...name.split('/'))).find(path => existsSync(join(path, 'package.json')));
    if (found !== undefined || dirname(folder) === folder) return found;
  }
}

/** The atoms the folder of an earlier run imports already. */
const imported = (text: string): string[] => [...text.matchAll(/release\/blocks\/([a-z0-9-]+)'/g)].map(match => match[1]!);

/**
 * Works out what mounting the runtime takes, writing nothing and running nothing. `atoms` are the ones the swaps would use.
 * A site that mounts the release itself, in any way, is left as it is.
 */
export function planMount(root: string, atoms: readonly string[], options: MountOptions = {}): MountPlan {
  if (atoms.length === 0 && options.connect !== true && options.theme !== true && options.registry === undefined) return {};
  const pack = readPackage(root);
  if (pack === undefined) return { why: 'There is no package.json here to add the release to.' };
  const deps = { ...pack.dependencies, ...pack.devDependencies };
  const folder = mountFolder(root);
  const src = folder.startsWith('src/') ? 'src' : '';
  const typescript = existsSync(join(root, 'tsconfig.json'));
  const framework: Mount['framework'] = 'next' in deps ? 'next' : 'react-scripts' in deps ? 'cra' : 'vite' in deps ? 'vite' : 'other';
  const main = `${folder}/${framework === 'next' ? `mount.${typescript ? 'tsx' : 'jsx'}` : `mount.${typescript ? 'ts' : 'js'}`}`;
  const again = existsSync(join(root, main)) && isOurs(readText(root, main));
  if (existsSync(join(root, folder)) && !again) return { why: `There is a folder ${folder}/ already, and it is not one this tool wrote.` };
  const own = filesUnder(root, isSource).filter(file => !shown(root, file).startsWith(`${folder}/`) && !shown(root, file).split('/').includes('vendor'));
  if (!again && own.some(file => /['"](?:@inregister(?:ai)?\/release|[^'"\n]*inregister[^'"\n]*\/web\/)/.test(readFileSync(file, 'utf8'))))
    return { why: 'The site imports the release itself already, so how it mounts it is left as it is.' };

  let install: Mount['install'];
  if (installedRelease(root) === undefined) {
    const found = packageManager(root, pack);
    if ('why' in found) return { why: found.why };
    const from = options.releasePackage === undefined ? `npm:@inregisterai/release@${RELEASE_VERSION}` : `file:${resolve(options.releasePackage)}`;
    install = { manager: found.manager, spec: `${PACKAGE}@${from}`, files: ['package.json', found.lock ?? newLock(found.manager)] };
  }

  const define = `${folder}/${framework === 'next' ? `define.${typescript ? 'ts' : 'js'}` : main.slice(folder.length + 1)}`;
  const already = again && existsSync(join(root, define)) ? imported(readText(root, define)) : [];
  const all = [...new Set([...already, ...atoms])].sort();
  const provider = again ? providerIn(root, folder) : undefined;
  const written = [again ? main : undefined, provider].flatMap(one => (one === undefined ? [] : [addressIn(readText(root, one))]));
  // Nothing new to add to an earlier run's folder.
  if (atoms.length === 0 && options.connect !== true && options.theme !== true && (options.registry === undefined || (again && written.every(one => one === options.registry)))) return {};
  const registry = options.registry ?? written.find(one => one !== undefined) ?? '';

  const file = entryFile(root, framework);
  const line = (from: string): string => (framework === 'next' ? `import InRegisterAiMount from '${specifier(from, main)}';` : `import '${specifier(from, main)}';`);
  let entry: Mount['entry'];
  let byHand: string[] = [];
  const holds = (text: string): boolean => new RegExp(`['"][^'"\\n]*inregister/mount(?:\\.[jt]sx?)?['"]`).test(text);
  if (file !== undefined) {
    const before = readText(root, file);
    if (!holds(before)) {
      if (framework !== 'next') entry = { file, before, into: text => withImport(text, line(file)), added: [line(file)] };
      else if (before.split('</body>').length === 2)
        entry = { file, before, into: text => withImport(text.replace(/([ \t]*)<\/body>/, (_all, indent: string) => `${indent}  <InRegisterAiMount />\n${indent}</body>`), line(file)), added: [line(file), '<InRegisterAiMount />   (just before </body>)'] };
    }
  }
  if (entry === undefined && !own.some(path => holds(readFileSync(path, 'utf8'))))
    byHand = framework === 'next' ? [`import InRegisterAiMount from '<path to>/${main.replace(/\.[jt]sx$/, '')}';`, '<InRegisterAiMount />   (in your root layout, or in _app for the pages router)'] : [`import './${main.slice(src === '' ? 0 : src.length + 1).replace(/\.[jt]s$/, '')}';   (in your app's entry${src === '' ? '' : `, in ${src}/`})`];

  return { mount: { folder, framework, typescript, ...(install === undefined ? {} : { install }), ...(entry === undefined ? {} : { entry }), byHand, atoms: all, again, registry, ...(options.registry === undefined ? {} : { given: options.registry }), ...(options.theme === true ? { theme: true } : {}) } };
}

/** Whether the release the site has can follow a registry's brand. One that is not installed yet is the newest. */
export function canFollow(root: string): boolean {
  const release = installedRelease(root);
  if (release === undefined) return true;
  const core = join(release, 'web', 'core.js');
  return existsSync(core) && /\bfollowBrand\b/.test(readFileSync(core, 'utf8'));
}

/** The files of the mount folder, by name. The brand stylesheet is written beside them, by the release's own generator. */
export function mountFiles(mount: Mount, follows = true): Map<string, string> {
  const atoms = mount.atoms.length > 0;
  const about = `${OURS} It ${atoms ? 'puts the InRegisterAi atoms your screens use on the page' : "loads the brand your site's settings are read from"}.\n// Run migrate again to add more. The brand is brands.css, written from the draft definition.\n`;
  const imports = mount.atoms.map(atom => `import '${PACKAGE}/blocks/${atom}';`);
  const defining = 'for (const [name, element] of registeredBlocks()) if (!customElements.get(blockTag(name))) customElements.define(blockTag(name), element);';
  const styles = `${atoms ? `import '${PACKAGE}/ir-atoms.css';\n` : ''}import './brands.css';\n`;
  const constant = follows ? `\n// The registry the brand is followed from. While it is empty, brands.css is all there is.\nexport const REGISTRY${mount.typescript ? ': string' : ''} = '${mount.registry}';\n` : '';
  const end = mount.typescript ? 'ts' : 'js';
  if (mount.framework !== 'next') {
    const names = [...(atoms ? ['blockTag'] : []), ...(follows ? ['followBrand'] : []), ...(atoms ? ['registeredBlocks'] : [])];
    const core = names.length === 0 ? '' : `import { ${names.join(', ')} } from '${PACKAGE}/core';\n`;
    const define = atoms ? `${imports.join('\n')}\n\n${defining}\n` : '';
    const follow = follows ? `${constant}if (REGISTRY !== '' && typeof window !== 'undefined') followBrand(REGISTRY);\n` : '';
    return new Map([[`mount.${end}`, `${about}${styles}${core}${define}${follow}`]]);
  }
  const effect = [
    ...(atoms ? ["    void import('./define');"] : []),
    ...(follows ? [`    if (REGISTRY !== '') void import('${PACKAGE}/core').then(({ followBrand }) => followBrand(REGISTRY));`] : []),
  ];
  const react = effect.length === 0 ? '' : "import { useEffect } from 'react';\n";
  const body = effect.length === 0 ? '' : `  useEffect(() => {\n${effect.join('\n')}\n  }, []);\n`;
  const files = new Map([
    [
      `mount.${end}x`,
      `${about}'use client';\n\n${react}${styles}${constant}\n/** Atoms are custom elements, so they are defined in the browser, once React has taken over the page. */\nexport default function InRegisterAiMount()${mount.typescript ? ': null' : ''} {\n${body}  return null;\n}\n`,
    ],
  ]);
  if (atoms) files.set(`define.${end}`, `${about}import { blockTag, registeredBlocks } from '${PACKAGE}/core';\n${imports.join('\n')}\n\n${defining}\n`);
  return files;
}

/** One exact version, and no install script of any package: the release has none, and this run does not start the others. */
export function installArgs(install: NonNullable<Mount['install']>, yarn?: number): string[] {
  switch (install.manager) {
    case 'npm':
      return ['install', '--save-exact', '--ignore-scripts', install.spec];
    case 'pnpm':
      return ['add', '--save-exact', '--ignore-scripts', install.spec];
    case 'bun':
      return ['add', '--exact', '--ignore-scripts', install.spec];
    case 'yarn':
      return ['add', '--exact', yarn === 1 ? '--ignore-scripts' : '--mode=skip-build', install.spec];
  }
}

/**
 * The major version of the very yarn that will run. Yarn 1 does not know `--mode` and runs install scripts all the same, so
 * the flag is chosen by what runs and not by the site's files. Asking may start a yarn the site ships, so only after the yes.
 */
function yarnMajor(root: string, program: string): number | undefined {
  try {
    const said = execFileSync(program, ['--version'], { cwd: root, env: programEnv(root), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 });
    const major = /^(\d+)\.\d+\.\d+\S*$/.exec(said.trim())?.[1];
    // `yarn add --mode` came with Yarn 3.
    return major === undefined || major === '0' || major === '2' ? undefined : Number(major);
  } catch {
    return undefined;
  }
}

/** Adds the release with the site's own package manager. Every part is one argument; there is no shell. */
export function installRelease(root: string, install: NonNullable<Mount['install']>): void {
  // The package manager writes these itself, so they are checked first as every other write is. A lockfile may be above the site.
  for (const file of install.files) {
    const path = resolve(root, file);
    canWrite(isInside(root, path) ? root : dirname(path), path);
  }
  const script = install.manager === 'npm' ? npmScript(root) : undefined;
  const program = script === undefined ? findProgram(install.manager, root) : process.execPath;
  if (program === undefined) throw new ProjectError(`${install.manager} was not found outside this folder.`);
  const yarn = install.manager === 'yarn' ? yarnMajor(root, program) : undefined;
  if (install.manager === 'yarn' && yarn === undefined) throw new ProjectError(`this yarn did not say it is a version that can be told to run no install scripts, so nothing was installed. Add it yourself, then scan and run this again: yarn add --exact ${/\s/.test(install.spec) ? `"${install.spec}"` : install.spec}`);
  const args = installArgs(install, yarn);
  execFileSync(program, script === undefined ? args : [script, ...args], { cwd: root, env: programEnv(root), stdio: ['ignore', 'pipe', 'pipe'], timeout: 300_000 });
}

/** Remembers the files an install may write, and answers later with the ones that are no longer the same. */
export function watchInstall(root: string, install: NonNullable<Mount['install']>): () => string[] {
  const held = (file: string): string | undefined => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'base64') : undefined);
  const before = new Map([...new Set([...install.files, newLock(install.manager)])].map(file => [file, held(file)]));
  return () => [...before].filter(([file, was]) => held(file) !== was).map(([file]) => file);
}

/**
 * The brand stylesheet, written by the installed release's own generator from the draft's brand, so it is of the release the
 * site draws with. Every block of settings goes in the `inregister` layer: a custom property the site declares under the
 * same name is then the site's, and nothing here changes what the site's own styles draw.
 */
export function brandStylesheet(root: string, brandCss: string, scratch: string): string {
  const release = installedRelease(root);
  if (release === undefined) throw new ProjectError(`${PACKAGE} is not in node_modules, here or above.`);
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
  const css = layerRootSettings(readFileSync(join(out, 'web', 'brands.css'), 'utf8'));
  const types = join(out, 'web', 'jsx.d.ts');
  // A yes or no setting is typed as the attribute's words. In JSX a bare `disabled` is `true`, which the element takes too.
  writeFileSync(join(scratch, 'elements.d.ts'), existsSync(types) ? readFileSync(types, 'utf8').replaceAll("?: 'true' | 'false';", "?: boolean | 'true' | 'false';") : '');
  return css;
}

/** The line a stylesheet with the settings alone starts with. */
const SETTINGS_ONLY = '/* The brand settings only: no atom is mounted, so there is no look of one here. */';

/**
 * The part of a brand stylesheet a page with no atom needs: the fonts in use, the blocks of settings on a screen, and the
 * sheet's mark.
 */
export function settingsOnly(css: string): string {
  const screen = css.split(/^@media /m)[0]!;
  const fonts = screen.match(/^@font-face \{\n[\s\S]*?\n\}$/gm) ?? [];
  const settings = screen.match(/^@layer inregister \{\n(?::root|:host|\[data-brand)[\s\S]*?\n\}\n\}$/gm) ?? [];
  const mark = /\n\/\* Its mark[\s\S]*$/.exec(css)?.[0] ?? '\n';
  return `${SETTINGS_ONLY}\n${[...fonts, ...settings].join('\n\n')}\n${mark}`;
}

/** Whether an earlier run's stylesheet has too little for the atoms this mount defines. */
export const lacksLooks = (mount: Mount, held: string): boolean => mount.atoms.length > 0 && held.startsWith(SETTINGS_ONLY);

/** Writes the folder. The entry is one of the run's planned changes. `scratch` holds what `brandStylesheet` left there. */
export function writeMount(root: string, mount: Mount, brand: string | undefined, scratch: string): void {
  const at = (name: string): string => join(root, mount.folder, name);
  for (const [name, text] of mountFiles(mount, canFollow(root))) writeInside(root, at(name), keepAddress(root, `${mount.folder}/${name}`, text, mount.given));
  if (brand !== undefined) {
    writeInside(root, at('brands.css'), mount.atoms.length > 0 ? brand : settingsOnly(brand));
    const types = readFileSync(join(scratch, 'elements.d.ts'), 'utf8');
    if (mount.atoms.length > 0 && mount.typescript && types !== '') writeInside(root, at('elements.d.ts'), types);
  }
  if (mount.theme === true) {
    // The table of what the brand said is read from the stylesheet the folder holds, an earlier run's when that is kept.
    const sheet = readFileSync(at('brands.css'), 'utf8');
    for (const [name, text] of providerFiles({ brandCss: sheet, typescript: mount.typescript, next: mount.framework === 'next', registry: mount.registry }))
      writeInside(root, at(name), keepAddress(root, `${mount.folder}/${name}`, text, mount.given));
    return;
  }
  // A provider from an earlier run follows the new address, and keeps everything else.
  const provider = mount.given === undefined ? undefined : providerIn(root, mount.folder);
  if (provider !== undefined) writeInside(root, join(root, provider), readText(root, provider).replace(LINE, line => line.replace(/= .*;$/, () => `= ${JSON.stringify(mount.given)};`)));
}

/** Every file of the mount folder, so each is checked before any is written. */
export function mountTargets(mount: Mount): string[] {
  const provider = `${PROVIDER_FILE}.${mount.typescript ? 'ts' : 'js'}`;
  return [...mountFiles(mount).keys(), 'brands.css', ...(mount.atoms.length > 0 ? ['elements.d.ts'] : []), ...(mount.theme === true || mount.given !== undefined ? [provider] : [])].map(name => `${mount.folder}/${name}`);
}
