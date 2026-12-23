/**
 * `migrate` with no command. It works everything out on a copy of the site, shows what it would do, asks once, writes, scans
 * again and says what is left. The steps are draft, fix and swap, as the commands of the same names run them.
 */
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { draftDefinition } from './draft-definition.ts';
import type { DraftResult } from './draft-definition.ts';
import { importLineFor, PLAIN_TAG } from './codemods.ts';
import { planFixes, verifyCleared, writeFixes } from './fix.ts';
import type { FixOptions, FixResult } from './fix.ts';
import { leftToDo } from './left-to-do.ts';
import { libraryUsesIn, matchUses, readMatches } from './libraries.ts';
import type { RecipeMatch } from './libraries.ts';
import { unifiedDiff } from './line-diff.ts';
import { filesUnder, findReleases, importSourceFolders, isCss, isInside, isSource, projectFile, ProjectError, readProjectConfig } from './project.ts';
import type { ProjectConfig } from './project.ts';
import { drawable, findTokenFiles, holdsFiles, readSite, rescan, uncommitted } from './site.ts';
import type { Site } from './site.ts';
import { planSwaps, reactMajor } from './swap.ts';
import type { SwapLeft } from './swap.ts';

export interface GuidedOptions {
  readonly root: string;
  readonly recipes: string;
  /** Where the draft definition goes. Default: a folder beside the site, named for it. */
  readonly out?: string;
  readonly yes?: boolean;
  readonly allowDirty?: boolean;
  /** Swap library components even when the site cannot draw the `ir-` elements yet. */
  readonly swapAnyway?: boolean;
  /** Asks the one question. Left out when there is no terminal. */
  readonly ask?: (question: string) => Promise<string>;
  readonly say?: (line: string) => void;
}

interface Plan {
  readonly draft: DraftResult;
  readonly changed: readonly { file: string; before: string; after: string }[];
  readonly fix: FixResult;
  /** Uses moved to each `ir-` element. */
  readonly moved: ReadonlyMap<string, number>;
  /** Uses written although the site cannot draw the element yet, as `--swap` asks. */
  readonly empty: number;
  /** Uses that would move if the site could draw the element. */
  readonly held: ReadonlyMap<string, number>;
  readonly swapLeft: readonly SwapLeft[];
  /** shadcn/ui and MUI imports with no rule to rewrite them, by file. */
  readonly noRule: readonly { file: string; name: string; recipe?: string }[];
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
  });
}

/** Works out every change on a copy of the site's own files, so nothing here can touch the site. */
function plan(site: Site, options: GuidedOptions, out: string, scratch: string): Plan {
  const { root } = site;
  const config = readProjectConfig(root);
  const pristine = join(scratch, 'site');
  const scanned = resolve(root, site.scanned);
  const tokens = config.tokenCss.length > 0 ? [] : findTokenFiles(root);
  const wanted = (name: string): boolean => isSource(name) || isCss(name) || name.endsWith('.json');
  const folders = [scanned, ...config.libraries.map(p => resolve(root, p)), ...importSourceFolders(root, config.importSources), ...config.tokenCss.map(p => resolve(root, p.replace(/\*.*$/, '')))];
  const beside = ['drift-scan.config.json', 'tsconfig.json', 'tsconfig.app.json', 'jsconfig.json'].flatMap(name => filesUnder(join(root, name), () => true));
  const files = new Set([...folders.filter(f => isInside(root, f)).flatMap(f => filesUnder(f, wanted)), ...tokens, ...beside]);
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

  // Then the swaps, on the files as the fixes left them.
  const matches = readMatches(options.recipes);
  const can = drawable(root);
  const ready = matches.map(match => (options.swapAnyway === true || tagsOf(match).every(can) ? match : (({ swap: _, ...rest }) => rest)(match)));
  const source = join(copy, site.scanned);
  const spaces = [...tokenCopies, ...filesUnder(source, isCss)];
  // The copy has no package.json, so the React version is read from the site.
  const react = reactMajor(resolve(root, site.scanned));
  const context = { brand: spaces, ...(react === undefined ? {} : { react }) };
  const everything = planSwaps(source, matches, context);
  const swaps = planSwaps(source, ready, context);
  const moved = new Map<string, number>();
  const held = new Map<string, number>();
  const fixed = read();
  writeFixes(source, everything);
  const all = new Map<string, number>();
  for (const [path, text] of read()) added(fixed.get(path) ?? '', text, all);
  for (const [path, text] of fixed) writeFileSync(path, text);
  writeFixes(source, swaps);
  const after = read();
  for (const [path, text] of after) added(fixed.get(path) ?? '', text, moved);
  for (const [tag, n] of all) if (n > (moved.get(tag) ?? 0)) held.set(tag, n - (moved.get(tag) ?? 0));

  const changed = [...after]
    .filter(([path, text]) => text !== before.get(path))
    .map(([path, text]) => ({ file: relative(copy, path).split('\\').join('/'), before: before.get(path) ?? '', after: text }))
    .sort((a, b) => a.file.localeCompare(b.file));
  const at = (file: string): string => (site.scanned === '' ? file : `${site.scanned}/${file}`);
  const noRule = matchUses(filesUnder(source, isSource).flatMap(path => libraryUsesIn(at(relative(source, path).split('\\').join('/')), readFileSync(path, 'utf8'))), matches)
    .filter(entry => entry.swap === undefined && entry.part !== true)
    .map(entry => ({ file: entry.use.file, name: entry.use.name, ...(entry.recipe === undefined ? {} : { recipe: entry.recipe }) }));
  const empty = [...moved].reduce((n, [tag, count]) => n + (can(tag) ? 0 : count), 0);
  return { draft: { ...draft, out }, changed, fix, moved, empty, held, swapLeft: everything.leftUses.map(l => ({ ...l, file: at(l.file) })), noRule };
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const list = (counts: ReadonlyMap<string, number>): string => [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tag, n]) => `${n} to ${tag}`).join(', ');

/** The plan on screen, always under 40 lines. */
function summary(site: Site, result: Plan, writesDraft: boolean, out: string): string[] {
  const lines = [`Plan for ${site.findings.findings.length} findings in ${site.scanned === '' ? 'this folder' : `${site.scanned}/`}.`, ''];
  if (result.changed.length === 0) lines.push('No file of the site would change.');
  else {
    lines.push(`Would change ${plural(result.changed.length, 'file')}:`);
    for (const one of result.changed.slice(0, 10)) lines.push(`  ${one.file}`);
    if (result.changed.length > 10) lines.push(`  and ${result.changed.length - 10} more, all in drift-scan/plan.diff`);
  }
  const fixed = result.fix.changes.reduce((n, c) => n + c.findings.length, 0);
  lines.push('', `Library components that move to atoms: ${total(result.moved)}${result.moved.size === 0 ? '' : ` (${list(result.moved)})`}.`, `Findings with one right answer, which would be fixed: ${fixed}.`);
  if (result.empty > 0) lines.push(`Warning: ${plural(result.empty, 'of these draws', 'of these draw')} nothing. They are empty boxes until the site has the release. drift-scan/left-to-do.md says how.`);
  if (total(result.held) > 0) lines.push(`Held back: ${plural(total(result.held), 'use')} (${list(result.held)}). The site cannot draw them yet, and they would be empty boxes. See drift-scan/left-to-do.md.`);
  const kinds = new Map<string, number>();
  const cleared = new Set(result.fix.changes.flatMap(c => c.findings));
  for (const one of site.findings.findings) kinds.set(one.kind, (kinds.get(one.kind) ?? 0) + 1);
  for (const one of cleared) kinds.set(one.kind, (kinds.get(one.kind) ?? 1) - 1);
  lines.push('', 'Left for a person or an AI tool:');
  for (const [kind, n] of [...kinds].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 8)) lines.push(`  ${String(n).padStart(4)}  ${kind}`);
  if (result.swapLeft.length > 0) lines.push(`  ${String(result.swapLeft.length).padStart(4)}  library components that stay, each with its reason in drift-scan/left-to-do.md`);
  if (result.noRule.length > 0) lines.push(`  ${String(result.noRule.length).padStart(4)}  library imports that cannot be swapped yet`);
  lines.push('', writesDraft ? `Would write a draft definition to ${out}.` : `The draft definition at ${out} is kept as it is.`);
  if (result.changed.length > 0) lines.push('The whole diff is in drift-scan/plan.diff.');
  return lines;
}

/** The one question, saying what yes does. */
const question = (files: number, draft: boolean): string =>
  files === 0 ? 'Write the draft definition? Your site is not changed. [y/N] ' : `Change ${plural(files, 'file')}${draft ? ' and write the draft definition' : ''}? [y/N] `;

/** Runs the whole migration. Answers with the exit code. */
export async function runGuided(options: GuidedOptions): Promise<number> {
  const say = options.say ?? ((line: string) => console.log(line));
  const root = resolve(options.root);
  const site = readSite(root);
  const out = resolve(options.out ?? join(dirname(root), `${basename(root)}-inregister`));
  if (isInside(root, out)) throw new ProjectError(`The draft must not be written inside the site (${root}). Choose another folder with --out.`);
  const writesDraft = !holdsFiles(out);
  const scratch = mkdtempSync(join(tmpdir(), 'inregister-migrate-'));
  try {
    const result = plan(site, options, out, scratch);
    const reports = join(root, 'drift-scan');
    // Line numbers are those of the files as they are now, so the uses left alone are read from the site each time.
    const todo = (findings: Site['findings']): void => {
      const source = join(root, site.scanned);
      const swapLeft = planSwaps(source, readMatches(options.recipes), { brand: filesUnder(source, isCss) }).leftUses.map(l => ({ ...l, file: site.scanned === '' ? l.file : `${site.scanned}/${l.file}` }));
      writeFileSync(join(reports, 'left-to-do.md'), leftToDo({ findings, swapLeft, noRule: result.noRule, fixLeft: result.fix.left, held: result.held, draft: holdsFiles(out) ? out : undefined, scanned: site.scanned }));
    };
    for (const line of summary(site, result, writesDraft, out)) say(line);
    writeFileSync(join(reports, 'plan.diff'), result.changed.map(one => unifiedDiff(one.file, one.before, one.after)).join(''));
    todo(site.findings);

    if (result.changed.length === 0 && !writesDraft) {
      say('Nothing to change. What is left is in drift-scan/left-to-do.md.');
      return 0;
    }
    const dirty = uncommitted(root, result.changed.map(one => one.file));
    const blocked = options.allowDirty !== true && (dirty === undefined || dirty.length > 0) && result.changed.length > 0;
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
      if (!/^y(es)?$/i.test((await options.ask(question(result.changed.length, writesDraft))).trim())) {
        say('Nothing was changed.');
        return 0;
      }
    }

    // A file may have changed while the question waited.
    const paths = result.changed.map(one => {
      const path = projectFile(root, one.file);
      if (path === undefined || readFileSync(path, 'utf8') !== one.before) throw new ProjectError(`${one.file} changed after the plan was made, so nothing was written. Run the scan again, then this.`);
      return { path, after: one.after };
    });
    for (const { path, after } of paths) writeFileSync(path, after);
    if (writesDraft) {
      draftInto(site, options, scratch, out);
      say(`Wrote the draft definition to ${out}.`);
    }
    if (paths.length === 0) {
      todo(site.findings);
      say('What is left is in drift-scan/left-to-do.md.');
      return 0;
    }
    say(`Changed ${plural(paths.length, 'file')}. Scanning again.`);
    try {
      rescan(site);
    } catch (error) {
      say(`The changes are written, but the scan could not run again: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`);
      say(`Run npx @inregisterai/scan ${site.scanned === '' ? '.' : site.scanned} to see where the site stands.`);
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
    say('What is left, and what the site still needs to draw the new elements, is in drift-scan/left-to-do.md.');
    return check.stillThere.length > 0 ? 1 : 0;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
