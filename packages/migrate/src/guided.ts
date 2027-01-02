/**
 * `migrate` with no command. It works everything out on a copy of the site, shows what it would do, asks once, writes, scans
 * again and says what is left. The steps are draft, fix and swap, as the commands of the same names run them.
 */
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { readTokenFiles } from './brand.ts';
import { planMuiConnect, PROVIDER } from './connect-mui.ts';
import type { MuiConnect } from './connect-mui.ts';
import { connectFiles, hasDarkLook, meaningOf, withSiteSettings } from './connect.ts';
import type { ConnectPlan } from './connect.ts';
import { draftDefinition } from './draft-definition.ts';
import type { DraftResult } from './draft-definition.ts';
import { importLineFor, PLAIN_TAG } from './codemods.ts';
import { planFixes, verifyCleared, writeFixes } from './fix.ts';
import type { FixOptions, FixResult } from './fix.ts';
import { leftToDoFiles, REST_FILE, shell } from './left-to-do.ts';
import type { Connected } from './left-to-do.ts';
import { isUsual, libraryUsesIn, matchUses, readMatches } from './libraries.ts';
import { isTemplate, templateUses } from './templates.ts';
import type { RecipeMatch } from './libraries.ts';
import { unifiedDiff } from './line-diff.ts';
import { filesUnder, findReleases, importSourceFolders, isCss, isInside, isSource, projectFile, ProjectError, readProjectConfig, tokenFiles } from './project.ts';
import type { ProjectConfig } from './project.ts';
import { drawable, findTokenFiles, holdsFiles, readSite, rescan, SCAN_VERSION, uncommitted } from './site.ts';
import type { Site } from './site.ts';
import { reactMajor } from './react-major.ts';
import { serverFramework } from './server-drawn.ts';
import { canWrite, plain, reasonOf, writeInside } from './safe.ts';
import { brandStylesheet, canFollow, installRelease, lacksLooks, mountFolder, mountTargets, planMount, registryAddress, watchInstall, writeMount } from './mount.ts';
import type { Mount, MountPlan } from './mount.ts';
import type { planSwaps, SwapLeft } from './swap.ts';

export interface GuidedOptions {
  readonly root: string;
  readonly recipes: string;
  /** Where the draft definition goes. Default: a folder beside the site, named for it. */
  readonly out?: string;
  readonly yes?: boolean;
  readonly allowDirty?: boolean;
  /** Swap the library components that have one right answer, where the site can draw the element. Off by default. */
  readonly swap?: boolean;
  /** Never add the release to the site: hold swaps back as if it could not be added. */
  readonly noInstall?: boolean;
  /** A release tarball or folder to install, in place of the one on npm. */
  readonly releasePackage?: string;
  /** A registry the mount follows the brand from, as a plain origin. */
  readonly registry?: string;
  /** Asks the one question. Left out when there is no terminal. */
  readonly ask?: (question: string) => Promise<string>;
  readonly say?: (line: string) => void;
}

/** The site names ESLint in its package.json, so its build may run it. */
function lintsWithEslint(root: string): boolean {
  try {
    return /"eslint"\s*:/.test(readFileSync(join(root, 'package.json'), 'utf8'));
  } catch {
    return false;
  }
}

/** The changes to the site's source, with the runtime as it will be. */
interface Changes {
  readonly changed: readonly { file: string; before: string; after: string }[];
  /** Uses moved to each `ir-` element. */
  readonly moved: ReadonlyMap<string, number>;
  /** Uses that would move if the site could draw the element. */
  readonly held: ReadonlyMap<string, number>;
}

interface Plan extends Changes {
  readonly draft: DraftResult;
  /** Whether library components are swapped in this run. */
  readonly swapping: boolean;
  /** The site has a dark look, which a brand does not hold. */
  readonly dark: boolean;
  readonly fix: FixResult;
  /** What it takes to put the runtime in the site, when it can be done. */
  readonly mount?: Mount;
  /** Why it cannot, when the site needs it. */
  readonly noMount?: string;
  /** The changes when the runtime is not added after all. */
  readonly without: Changes;
  /** The settings this run connects to the brand, and those that stay. Empty when the site gets no brand stylesheet. */
  readonly connect: { readonly added: readonly string[]; readonly held: number; readonly joined: number; readonly left: readonly { name: string; reason: string }[] };
  /** Every setting that could read the brand, the ones connected before included. */
  readonly settings: ConnectPlan['connected'];
  /** The swap of the MUI provider, when it is made, or why it is not. */
  readonly mui: MuiConnect;
  readonly swapLeft: readonly SwapLeft[];
  /** Library imports, and elements in templates, with no rule to rewrite them, by file. */
  readonly noRule: readonly { file: string; name: string; recipe?: string; library?: string }[];
}

const THEME = /\b(createTheme|extendTheme)\b/;
const total = (counts: ReadonlyMap<string, number>): number => [...counts.values()].reduce((a, b) => a + b, 0);

/** The `ir-` elements a text has more of than another. */
function added(before: string, after: string, into: Map<string, number>): void {
  const count = (text: string): Map<string, number> => {
    const out = new Map<string, number>();
    for (const [, tag] of text.matchAll(/<(ir-[a-z-]+)/g)) out.set(tag!, (out.get(tag!) ?? 0) + 1);
    return out;
  };
  const was = count(before);
  for (const [tag, n] of count(after)) if (n > (was.get(tag) ?? 0)) into.set(tag, (into.get(tag) ?? 0) + n - (was.get(tag) ?? 0));
}

const tagsOf = (match: RecipeMatch): string[] => {
  const rule = match.swap;
  if (rule === undefined || rule.leave !== undefined) return [];
  return rule.choose === undefined ? [rule.tag] : Object.values(rule.choose.values).flatMap(one => (one.leave === undefined ? [one.tag] : []));
};

/** The roles a site's scan config names, as the controls `fix` writes. Only plain names are ever written into code. */
function controls(config: ProjectConfig): Pick<FixOptions, 'button' | 'textField'> {
  const of = (role: string): FixOptions['button'] => {
    const tag = config.roles[role];
    if (tag === undefined || !PLAIN_TAG.test(tag)) return undefined;
    if (config.importPath === undefined) return { tag };
    const importLine = importLineFor(tag, config.importPath);
    return importLine === undefined ? undefined : { tag, importLine };
  };
  const button = of('button');
  const textField = of('text-field');
  return { ...(button === undefined ? {} : { button }), ...(textField === undefined ? {} : { textField }) };
}

/** Drafts the definition from the untouched copy of the site. Run once for the plan and once, the same, into its own folder. */
function draftInto(site: Site, options: GuidedOptions, scratch: string, out: string): DraftResult {
  const pristine = join(scratch, 'site');
  const tokens = readProjectConfig(site.root).tokenCss.length > 0 ? [] : findTokenFiles(site.root);
  const releases = findReleases(site.root);
  return draftDefinition(site.findings, {
    project: pristine,
    out,
    recipes: options.recipes,
    ...(tokens.length === 0 ? {} : { tokens: tokens.map(path => join(pristine, relative(site.root, path))) }),
    ...(releases.length === 1 ? { libraryRelease: releases[0]! } : {}),
    name: `Draft of ${basename(site.root)}`,
    readers: site.root,
  });
}

/** Works out every change on a copy of the site's own files, so nothing here can touch the site. */
function plan(site: Site, options: GuidedOptions, out: string, scratch: string, swaps: typeof planSwaps): Plan {
  const { root } = site;
  const config = readProjectConfig(root);
  const pristine = join(scratch, 'site');
  const scanned = resolve(root, site.scanned);
  const tokens = config.tokenCss.length > 0 ? [] : findTokenFiles(root);
  const wanted = (name: string): boolean => isSource(name) || isCss(name) || name.endsWith('.json');
  const folders = [scanned, ...config.libraries.map(p => resolve(root, p)), ...importSourceFolders(root, config.importSources), ...config.tokenCss.map(p => resolve(root, p.replace(/\*.*$/, '')))];
  const beside = ['drift-scan.config.json', 'tsconfig.json', 'tsconfig.app.json', 'jsconfig.json'].flatMap(name => filesUnder(join(root, name), () => true));
  // Templates may stand outside the folder that was scanned. They are read only for the elements a recipe names.
  const matches = readMatches(options.recipes);
  const templates = matches.some(m => m.tag !== undefined) ? filesUnder(root, isTemplate).filter(path => !/^(?:vendor|drift-scan)[\\/]/.test(relative(root, path))) : [];
  const files = new Set([...templates, ...folders.filter(f => isInside(root, f)).flatMap(f => filesUnder(f, wanted)), ...tokens, ...beside]);
  mkdirSync(join(pristine, site.scanned), { recursive: true });
  for (const path of files) {
    // A link that leads out of the site is not the site's file.
    if (projectFile(root, relative(root, path)) === undefined) continue;
    const to = join(pristine, relative(root, path));
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(path, to);
  }
  const draft = draftInto(site, options, scratch, join(scratch, 'draft'));

  // The changes are made on a second copy, so the draft can be made again from the first.
  const copy = join(scratch, 'changed');
  cpSync(pristine, copy, { recursive: true });
  const tokenCopies = tokens.map(path => join(copy, relative(root, path)));
  const sources = filesUnder(join(copy, site.scanned), isSource);
  const read = (): Map<string, string> => new Map(filesUnder(copy, name => isSource(name) || isCss(name)).map(path => [path, readFileSync(path, 'utf8')]));
  const before = read();

  // Fix first, while the scan's line numbers still hold. A theme's colours are read by the library, which cannot read var().
  const themed = new Set(sources.filter(path => THEME.test(before.get(path) ?? '')).map(path => relative(copy, path).split('\\').join('/')));
  const findings = { ...site.findings, findings: site.findings.findings.filter(f => !(f.kind === 'typed-in-colour' && themed.has(f.file))) };
  const fix = planFixes(findings, { project: copy, ...(tokenCopies.length === 0 ? {} : { tokens: tokenCopies }), ...controls(config) });
  writeFixes(copy, fix);
  // The site's settings that would read the brand. Written only in the plan that loads the brand stylesheet.
  const sheets = readTokenFiles(tokenFiles(copy, tokenCopies, config)).read.filter(path => isInside(copy, path));
  const connect = connectFiles(sheets, root);

  // Then the swaps, on the files as the fixes left them.
  const can = drawable(root);
  const dark = hasDarkLook(filesUnder(root, isCss).filter(path => !/(^|[\\/])(vendor|\.next)[\\/]/.test(relative(root, path)) && projectFile(root, relative(root, path)) !== undefined).map(path => readFileSync(path, 'utf8')));
  // A brand is one look, so on a site with a dark one a swapped component would lose it.
  const swapping = options.swap === true && !dark;
  const source = join(copy, site.scanned);
  const spaces = [...tokenCopies, ...filesUnder(source, isCss)];
  // The copy has no package.json, so the React version, and whether a server draws the site, are read from the site.
  const react = reactMajor(resolve(root, site.scanned));
  const context = { brand: spaces, server: serverFramework(resolve(root, site.scanned)), ...(react === undefined ? {} : { react }) };
  const everything = swaps(source, matches, context);
  const fixed = read();
  const restore = (): void => {
    for (const [path, text] of fixed) writeFileSync(path, text);
  };
  writeFixes(source, everything);
  const all = new Map<string, number>();
  for (const [path, text] of read()) added(fixed.get(path) ?? '', text, all);
  restore();

  /** The changes when the site can draw what `draws` says it can. */
  const withSwaps = (draws: (tag: string) => boolean, connects = false): Changes => {
    const ready = matches.map(match => (swapping && tagsOf(match).every(draws) ? match : (({ swap: _, ...rest }) => rest)(match)));
    writeFixes(source, swaps(source, ready, context));
    if (connects) for (const edit of connect.edits) writeFileSync(edit.path, edit.after);
    const after = read();
    const moved = new Map<string, number>();
    for (const [path, text] of after) added(fixed.get(path) ?? '', text, moved);
    const held = new Map<string, number>();
    for (const [tag, n] of swapping ? all : []) if (n > (moved.get(tag) ?? 0)) held.set(tag, n - (moved.get(tag) ?? 0));
    const changed = [...after]
      .filter(([path, text]) => text !== before.get(path))
      .map(([path, text]) => ({ file: relative(copy, path).split('\\').join('/'), before: before.get(path) ?? '', after: text }))
      .sort((a, b) => a.file.localeCompare(b.file));
    restore();
    return { changed, moved, held };
  };

  // A site that cannot draw what would move is given the runtime, when that can be done.
  const atoms = [...(swapping ? all.keys() : [])].filter(tag => !can(tag)).map(tag => tag.replace(/^ir-/, ''));
  const connects = connect.added.length > 0;
  const mui = planMui(root);
  const themes = mui.edit !== undefined;
  const wants = atoms.length > 0 || connects || themes || options.registry !== undefined;
  const mounting: MountPlan =
    options.noInstall === true
      ? wants
        ? { why: 'You asked for nothing to be installed.' }
        : {}
      : planMount(root, atoms, {
          connect: connects,
          theme: themes,
          ...(options.releasePackage === undefined ? {} : { releasePackage: options.releasePackage }),
          ...(options.registry === undefined ? {} : { registry: options.registry }),
        });
  const without = withSwaps(can);
  const chosen = mounting.mount === undefined ? without : withSwaps(tag => can(tag) || mounting.mount!.atoms.includes(tag.replace(/^ir-/, '')), true);
  const at = (file: string): string => (site.scanned === '' ? file : `${site.scanned}/${file}`);
  // With swaps off every library use is left, so each is listed with its recipe.
  if (swapping) writeFixes(source, everything);
  const noRule = matchUses([...filesUnder(source, isSource).flatMap(path => libraryUsesIn(at(relative(source, path).split('\\').join('/')), readFileSync(path, 'utf8'), matches)), ...templateUses(copy, matches)], matches)
    .filter(entry => (!swapping || entry.swap === undefined) && entry.part !== true)
    .map(entry => ({ file: entry.use.file, name: entry.use.name, ...(entry.recipe === undefined ? {} : { recipe: entry.recipe }), ...(isUsual(entry.library ?? entry.use.library) ? {} : { library: entry.library ?? entry.use.library }) }));
  return {
    draft: { ...draft, out },
    swapping,
    dark,
    ...chosen,
    changed: withEntry(withEntry(chosen.changed, mounting.mount === undefined ? undefined : mui.edit), mounting.mount?.entry),
    settings: connect.connected,
    mui,
    fix,
    without,
    connect: {
      added: mounting.mount === undefined ? [] : connect.added,
      held: mounting.mount === undefined ? connect.added.length : 0,
      joined: draft.connect.joined.filter(name => connect.added.includes(name)).length,
      left: connect.left,
    },
    ...(mounting.mount === undefined ? (mounting.why === undefined ? {} : { noMount: mounting.why }) : { mount: mounting.mount }),
    swapLeft: (swapping ? everything.leftUses : []).map(l => ({ ...l, file: at(l.file) })),
    noRule,
  };
}

/** The swap of the site's one MUI provider, read from the site's own source. */
function planMui(root: string): MuiConnect {
  const files = filesUnder(root, isSource)
    .filter(path => !/(^|[\\/])(vendor|\.next)[\\/]/.test(relative(root, path)) && projectFile(root, relative(root, path)) !== undefined)
    .map(path => ({ file: relative(root, path).split('\\').join('/'), text: readFileSync(path, 'utf8') }));
  const plan = planMuiConnect(files, { folder: mountFolder(root), next: nextSite(root) });
  // A release that is there and cannot follow a registry would leave the provider asking for what it has not got.
  return plan.edit !== undefined && !canFollow(root) ? { why: 'The release this site has cannot follow a registry yet.' } : plan;
}

function nextSite(root: string): boolean {
  try {
    const pack = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { dependencies?: object; devDependencies?: object };
    return 'next' in { ...pack.dependencies, ...pack.devDependencies };
  } catch {
    return false;
  }
}

/** The planned changes with one more edit among them (the entry's import, or the MUI provider), made to the file as the others leave it. */
function withEntry(changed: Changes['changed'], entry: Mount['entry']): Changes['changed'] {
  if (entry === undefined) return changed;
  const own = changed.find(one => one.file === entry.file) ?? { file: entry.file, before: entry.before, after: entry.before };
  return [...changed.filter(one => one !== own), { ...own, after: entry.into(own.after) }].sort((a, b) => a.file.localeCompare(b.file));
}

/** The lines that say what mounting the runtime will do. */
function mountSummary(mount: Mount): string[] {
  const lines = [''];
  if (mount.install !== undefined) lines.push(`Would add ${mount.install.spec} with ${mount.install.manager}, to ${mount.install.files.join(' and ')}. It uses this site's own ${mount.install.manager} settings, and runs no install scripts.`);
  const atoms = mount.atoms.length === 0 ? "it holds the brand's stylesheet and loads it" : `it imports and defines ${mount.atoms.map(a => `ir-${a}`).join(', ')}, and holds the brand's stylesheet`;
  lines.push(`Would write ${mount.folder}/: ${atoms}.`);
  if (mount.theme === true) lines.push(`It would hold ${PROVIDER}, which lays the brand's changes over your MUI theme.`);
  if (mount.registry !== '') lines.push(`It would follow the brand of ${mount.registry}.`);
  if (mount.entry !== undefined) lines.push(`Would add to ${mount.entry.file}:`, ...mount.entry.added.map(line => `  ${line}`));
  if (mount.byHand.length > 0) lines.push(mount.atoms.length === 0 ? 'Your entry is not certain. Add this yourself, first of its imports, or the brand is not loaded:' : 'Your entry is not certain. Add this yourself, or the new elements are empty boxes:', ...mount.byHand.map(line => `  ${line}`));
  return lines;
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const list = (counts: ReadonlyMap<string, number>): string => [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tag, n]) => `${n} to ${tag}`).join(', ');

/** What happens to the site's own settings, in two or three lines. */
function connectSummary({ added, held, joined, left }: Plan['connect']): string[] {
  if (added.length === 0 && held === 0 && left.length === 0) return [];
  const reasons = new Map<string, number>();
  for (const one of left) reasons.set(one.reason, (reasons.get(one.reason) ?? 0) + 1);
  const lines = [''];
  if (held > 0) lines.push(`${plural(held, 'setting')} of your own could read the brand, and ${held === 1 ? 'is' : 'are'} not connected, since the release is not added.`);
  if (added.length > 0)
    lines.push(`Would connect ${plural(added.length, 'setting')} of your own to the brand, with today's value as the fallback. ${joined} of them ${joined === 1 ? 'is' : 'are'} joined to a product setting.`);
  if (left.length > 0) lines.push(`${plural(left.length, 'setting stays', 'settings stay')} as ${left.length === 1 ? 'it is' : 'they are'}: ${[...reasons].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([reason, n]) => `${n} ${reason}`).join('; ')}.`);
  return lines;
}

/** The plan on screen, always under 40 lines. */
function summary(site: Site, result: Plan, writesDraft: boolean, out: string, swapAsked: boolean): string[] {
  const lines = [`Plan for ${site.findings.findings.length} findings in ${site.scanned === '' ? 'this folder' : `${site.scanned}/`}.`, ''];
  if (result.changed.length === 0) lines.push('No file of the site would change.');
  else {
    lines.push(`Would change ${plural(result.changed.length, 'file')}:`);
    for (const one of result.changed.slice(0, 10)) lines.push(`  ${one.file}`);
    if (result.changed.length > 10) lines.push(`  and ${result.changed.length - 10} more, all in drift-scan/plan.diff`);
  }
  const fixed = result.fix.changes.reduce((n, c) => n + c.findings.length, 0);
  lines.push(...connectSummary(result.connect));
  if (result.mui.edit !== undefined) lines.push('', ...(result.mount === undefined ? ['Your MUI theme is not connected, since the release is not added.'] : [`Would connect your MUI theme, in ${result.mui.edit.file}:`, ...result.mui.edit.added.map(line => `  ${line}`)]));
  if (result.mui.why !== undefined) lines.push('', `Your MUI theme is not connected: ${result.mui.why}`);
  lines.push('');
  if (result.swapping) lines.push(`Library components that move to atoms: ${total(result.moved)}${result.moved.size === 0 ? '' : ` (${list(result.moved)})`}.`);
  else if (swapAsked)
    lines.push('No library component is swapped: the site has a dark look, which a brand does not hold, so a swapped one would lose it.');
  else lines.push('No library component is swapped. --swap moves the ones with one right answer.');
  if (result.dark) lines.push('The site has a dark look. It does not follow the brand yet: add a dark brand before a screen moves there.');
  lines.push(`Findings with one right answer, which would be fixed: ${fixed}.`);
  if (total(result.held) > 0) lines.push(`Held back: ${plural(total(result.held), 'use')} (${list(result.held)}). The site cannot draw them yet, and they would be empty boxes. See drift-scan/left-to-do.md.`);
  if (result.noMount !== undefined) lines.push(`The release is not added: ${result.noMount}`);
  if (result.mount !== undefined) lines.push(...mountSummary(result.mount));
  const kinds = new Map<string, number>();
  const cleared = new Set(result.fix.changes.flatMap(c => c.findings));
  for (const one of site.findings.findings) kinds.set(one.kind, (kinds.get(one.kind) ?? 0) + 1);
  for (const one of cleared) kinds.set(one.kind, (kinds.get(one.kind) ?? 1) - 1);
  lines.push('', 'Left for a person or an AI tool:');
  for (const [kind, n] of [...kinds].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 8)) lines.push(`  ${String(n).padStart(4)}  ${kind}`);
  if (result.swapLeft.length > 0) lines.push(`  ${String(result.swapLeft.length).padStart(4)}  library components that stay, each with its reason in drift-scan/left-to-do.md`);
  if (result.noRule.length > 0) lines.push(`  ${String(result.noRule.length).padStart(4)}  ${result.swapping ? 'library imports that cannot be swapped yet' : 'library uses, each with its recipe in drift-scan/left-to-do.md'}`);
  lines.push('', writesDraft ? `Would write a draft definition to ${out}.` : `The draft definition at ${out} is kept as it is.`);
  if (result.changed.length > 0) lines.push('The whole diff is in drift-scan/plan.diff.');
  return lines;
}

/** The one question, saying what yes does. */
const question = (files: number, draft: boolean, mounts: boolean): string =>
  files === 0 ? (mounts ? 'Write the files listed above? [y/N] ' : 'Write the draft definition? Your site is not changed. [y/N] ') : `Change ${plural(files, 'file')}${draft ? ' and write the draft definition' : ''}? [y/N] `;

/** The draft brand the site's stylesheet is written from: the person's own draft when there is one and it is whole, else a fresh one. */
function brandFor(site: Site, options: GuidedOptions, scratch: string, out: string): string {
  const own = join(out, 'brands', 'draft.css');
  // A draft made before the release was there has no starter, so it cannot be a whole brand.
  if (existsSync(own) && readFileSync(own, 'utf8').includes('Starter: not from your site.')) return withSiteNames(site, options, readFileSync(own, 'utf8'));
  const fresh = join(scratch, 'brand-draft');
  draftInto(site, options, scratch, fresh);
  return readFileSync(join(fresh, 'brands', 'draft.css'), 'utf8');
}

/** A kept draft brand, with a line for each connected name it does not hold yet. */
function withSiteNames(site: Site, options: GuidedOptions, brand: string): string {
  const config = readProjectConfig(site.root);
  const tokens = config.tokenCss.length > 0 ? [] : findTokenFiles(site.root);
  const sheets = readTokenFiles(tokenFiles(site.root, tokens, config)).read.filter(path => isInside(site.root, path));
  return withSiteSettings(brand, connectFiles(sheets, site.root)).css;
}

/**
 * The site's settings for the work list. `applied` says this run's changes are written: before that, only what an earlier
 * run connected reads the brand.
 */
function connectedFor(result: Plan, applied: boolean): Connected {
  const now = result.settings.filter(one => (applied && result.mount !== undefined) || !result.connect.added.includes(one.name));
  const joined = now.filter(one => result.draft.connect.joined.includes(one.name)).map(one => one.name);
  const own = now
    .filter(one => !joined.includes(one.name))
    .map(one => {
      const setting = meaningOf(one.name);
      const moved = result.draft.moved.find(move => move.setting === setting);
      const why = one.parts
        ? `held as ${one.site}, three numbers for hsl(). A product setting is a whole colour, so these are not joined to one`
        : moved !== undefined
          ? `held as ${one.site} at ${one.value}. The check moved ${moved.setting} from ${moved.was} to ${moved.now}, so joining them would change the look`
          : `held as ${one.site} at ${one.value}`;
      return { name: one.name, why };
    });
  const left = result.connect.left.map(one => ({ name: one.name, why: one.reason }));
  const theme = result.mui.why ?? (result.mui.edit !== undefined && result.mount === undefined ? 'The release is not added.' : undefined);
  return { joined, own, left: [...left, ...(theme === undefined ? [] : [{ name: 'MUI theme', why: theme }])] };
}

/** Writes the work list, and its second file for a big site. An earlier run's second file is removed when there is none. */
function writeTodo(root: string, reports: string, files: { readonly top: string; readonly rest?: string }): void {
  writeInside(root, join(reports, 'left-to-do.md'), files.top);
  const rest = join(reports, REST_FILE);
  if (files.rest !== undefined) writeInside(root, rest, files.rest);
  else if (lstatSync(rest, { throwIfNoEntry: false })?.isFile() === true && readFileSync(rest, 'utf8').startsWith('# Left to do, the rest')) {
    canWrite(root, rest);
    rmSync(rest);
  }
}

/** Runs the whole migration. Answers with the exit code. */
export async function runGuided(options: GuidedOptions): Promise<number> {
  const print = options.say ?? ((line: string) => console.log(line));
  const say = (line: string): void => print(plain(line));
  const root = resolve(options.root);
  const site = readSite(root);
  if (options.registry !== undefined) options = { ...options, registry: registryAddress(options.registry) };
  const out = resolve(options.out ?? join(dirname(root), `${basename(root)}-inregister`));
  if (isInside(root, out)) throw new ProjectError(`The draft must not be written inside the site (${root}). Choose another folder with --out.`);
  const writesDraft = !holdsFiles(out);
  const scratch = mkdtempSync(join(tmpdir(), 'inregister-migrate-'));
  let altered = (): string[] => [];
  const sayAltered = (): void => {
    const files = altered();
    if (files.length > 0) say(`${files.join(' and ')} ${files.length === 1 ? 'was' : 'were'} changed by adding the release, and ${files.length === 1 ? 'is' : 'are'} left that way.`);
  };
  try {
    // The swap brings a parser with it, which is large, so it is loaded only here.
    const { planSwaps: swaps } = await import('./swap.ts');
    const planned = plan(site, options, out, scratch, swaps);
    let result = planned;
    const reports = join(root, 'drift-scan');
    // Line numbers are those of the files as they are now, so the uses left alone are read from the site each time.
    let applied = false;
    const todo = (findings: Site['findings']): void => {
      const source = join(root, site.scanned);
      const swapLeft = (result.swapping ? swaps(source, readMatches(options.recipes), { brand: filesUnder(source, isCss) }).leftUses : []).map(l => ({ ...l, file: site.scanned === '' ? l.file : `${site.scanned}/${l.file}` }));
      writeTodo(root, reports, leftToDoFiles({ findings, swapLeft, noRule: result.noRule, fixLeft: result.fix.left, held: result.held, draft: holdsFiles(out) ? out : undefined, scanned: site.scanned, recipes: options.recipes, connected: connectedFor(result, applied), ...(result.dark ? { dark: true } : {}) }));
    };
    for (const line of summary(site, result, writesDraft, out, options.swap === true)) say(line);
    writeInside(root, join(reports, 'plan.diff'), result.changed.map(one => unifiedDiff(one.file, one.before, one.after)).join(''));
    todo(site.findings);

    if (result.changed.length === 0 && !writesDraft && result.mount === undefined) {
      say('Nothing to change. What is left is in drift-scan/left-to-do.md.');
      return 0;
    }
    const touched = [...result.changed.map(one => one.file), ...(result.mount === undefined ? [] : [...mountTargets(result.mount), ...(result.mount.install?.files ?? [])])];
    const dirty = uncommitted(root, touched);
    const blocked = options.allowDirty !== true && (dirty === undefined || dirty.length > 0) && touched.length > 0;
    const whyBlocked = dirty === undefined ? 'This folder is not in git, so a change could not be undone.' : `These files have work that is not committed: ${dirty.slice(0, 5).join(', ')}${dirty.length > 5 ? ` and ${dirty.length - 5} more` : ''}.`;
    if (blocked) {
      say(`${whyBlocked} Nothing was changed. Commit first, or add --allow-dirty.`);
      return options.yes === true || options.ask !== undefined ? 2 : 0;
    }
    if (options.yes !== true) {
      if (options.ask === undefined) {
        say('This is not a terminal, so nothing was changed. Run again with --yes to make the changes.');
        return 0;
      }
      if (!/^y(es)?$/i.test((await options.ask(question(result.changed.length, writesDraft, result.mount !== undefined))).trim())) {
        say('Nothing was changed.');
        return 0;
      }
    }

    // A file may have changed while the question waited.
    const stillAsPlanned = (changes: Changes['changed']): { path: string; after: string }[] =>
      changes.map(one => {
        const path = projectFile(root, one.file);
        if (path === undefined || readFileSync(path, 'utf8') !== one.before) throw new ProjectError(`${plain(one.file)} changed after the plan was made, so no source file was written. Run the scan again, then this.`);
        const named = join(root, one.file);
        canWrite(root, named);
        return { path: named, after: one.after };
      });
    stillAsPlanned(result.changed);
    let brand: string | undefined;
    if (result.mount !== undefined) {
      const mount = result.mount;
      for (const file of mountTargets(mount)) canWrite(root, join(root, file));
      try {
        if (mount.install !== undefined) {
          say(`Adding ${mount.install.spec} with ${mount.install.manager}.`);
          altered = watchInstall(root, mount.install);
          installRelease(root, mount.install);
        }
        // An earlier run's stylesheet is kept, unless it lacks a name this run connects.
        const sheet = join(root, mount.folder, 'brands.css');
        const held = mount.again && existsSync(sheet) ? readFileSync(sheet, 'utf8') : undefined;
        if (held === undefined || lacksLooks(mount, held) || result.settings.some(one => result.connect.added.includes(one.name) && !held.includes(`${one.site}:`))) brand = brandStylesheet(root, brandFor(site, options, scratch, out), scratch);
      } catch (error) {
        say(`The release could not be added: ${reasonOf(error)}`);
        sayAltered();
        say(result.swapping ? 'Swaps are held back. The other fixes are made.' : 'The other fixes are made.');
        const { mount: _mount, ...rest } = result;
        result = { ...rest, ...result.without, connect: { ...rest.connect, added: [] } };
      }
    }
    const paths = stillAsPlanned(result.changed);
    for (const { path, after } of paths) writeInside(root, path, after);
    applied = true;
    if (result.mount !== undefined) {
      writeMount(root, result.mount, brand, scratch);
      say(`Wrote ${result.mount.folder}/${result.mount.entry === undefined ? '' : ` and added its import to ${result.mount.entry.file}`}.`);
      if (result.mount.registry !== '' && !canFollow(root)) say(`The release this site has cannot follow a registry yet, so ${result.mount.registry} was not written. Update the release, then run this again with --registry.`);
      if (result.mount.byHand.length > 0) for (const line of [result.mount.atoms.length === 0 ? 'Add this yourself, or the brand is not loaded:' : 'Add this yourself, or the new elements are empty boxes:', ...result.mount.byHand.map(one => `  ${one}`)]) say(line);
    }
    if (writesDraft) {
      draftInto(site, options, scratch, out);
      say(`Wrote the draft definition to ${out}.`);
    } else if (result.connect.added.length > 0) {
      // The registry gets the draft, so a kept one must hold the new names too.
      const own = join(out, 'brands', 'draft.css');
      if (existsSync(own)) {
        const before = readFileSync(own, 'utf8');
        const after = withSiteNames(site, options, before);
        if (after !== before) {
          writeInside(out, own, after);
          say(`Added the site's own names to ${own}.`);
        }
      }
    }
    if (paths.length === 0) {
      todo(site.findings);
      say('What is left is in drift-scan/left-to-do.md.');
      return 0;
    }
    const code = paths.map(one => relative(root, one.path)).concat(result.mount?.entry?.file ?? [], result.mount?.folder ?? []).filter(file => file === result.mount?.folder || /\.[cm]?[jt]sx?$/.test(file));
    if (code.length > 0 && lintsWithEslint(root)) say(`Your linter may want the new imports in its own order, and a build that runs it may stop there. To sort them: npx eslint --fix ${[...new Set(code)].map(shell).join(' ')}`);
    say(`Changed ${plural(paths.length, 'file')}. Scanning again.`);
    try {
      rescan(site, scratch);
    } catch (error) {
      const fixed = new Set(result.fix.expected);
      todo({ ...site.findings, findings: site.findings.findings.filter(f => f.key === undefined || !fixed.has(f.key)) });
      say(`The changes are written. The second scan was not made: ${reasonOf(error)}`);
      say(`To make it, run npx @inregisterai/scan@${SCAN_VERSION} ${site.scanned === '' ? '.' : shell(site.scanned)}. Until then drift-scan/left-to-do.md has the line numbers of the first scan.`);
      return 2;
    }
    const now = readSite(root);
    const check = verifyCleared(site.findings, now.findings, result.fix.expected);
    // A finding's key changes when its line does, so new drift is counted by kind, not by key.
    const of = (rows: Site['findings']['findings'], kind: string): number => rows.filter(f => f.kind === kind).length;
    const fresh = [...new Set(now.findings.findings.map(f => f.kind))].flatMap(kind => {
      const more = of(now.findings.findings, kind) - of(site.findings.findings, kind);
      return more > 0 ? [`${more} ${kind}`] : [];
    });
    todo(now.findings);
    const confirmed = result.fix.expected.length === 0 ? '' : ` ${check.cleared.length} of ${result.fix.expected.length} fixes confirmed.`;
    say(`Scan now: ${now.findings.findings.length} findings, ${site.findings.findings.length} before.${confirmed}${fresh.length > 0 ? ` More than before: ${fresh.join(', ')}. See drift-scan/left-to-do.md.` : ''}`);
    say(total(result.moved) === 0 ? 'What is left is in drift-scan/left-to-do.md.' : 'What is left, and what the site still needs to draw the new elements, is in drift-scan/left-to-do.md.');
    return check.stillThere.length > 0 ? 1 : 0;
  } catch (error) {
    sayAltered();
    throw error;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
