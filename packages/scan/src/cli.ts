import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { renderMarkdown } from './markdown.ts';
import { renderReport } from './report.ts';
import type { CheckLine, FolderRow } from './report.ts';
import { ConfigError, findConfigFile, loadConfig } from './config.ts';
import type { ResolvedConfig } from './config.ts';
import { INREGISTER_BRAND, inregisterConfig, looksLikeInRegister, PresetError } from './presets/inregister.ts';
import { filesMatching } from './glob.ts';
import { readTokenFiles, themeFromTokens } from './tokens.ts';
import { scanInDetail } from './scan.ts';
import { BaselineError, compare, makeBaseline, readBaseline } from './baseline.ts';
import type { Baseline } from './baseline.ts';
import { isGroupBy } from './folders.ts';
import { withKeys } from './keys.ts';
import type { KeyedFinding } from './keys.ts';
import { renderSarif, SCAN_VERSION_TEXT } from './sarif.ts';
import { FINDING_KINDS } from './types.ts';
import type { Finding, FindingKind, ScanResult } from './types.ts';

const USAGE =
  'Usage: npx @inregisterai/scan <folder> [--config <file>] [--preset <name>] [--definition <dir>] [--copy-threshold <0-1>] [--report <file.html> | --no-report] [--json] [--format <text|json|sarif>] [--fail-on <kind,...>] [--group-by <depth|glob>] [--write-baseline <file>] [--baseline <file> --ratchet]';

/** Where a plain scan writes its report, from the current folder. A folder, so an app's own index.html is never touched. */
const DEFAULT_FOLDER = 'drift-scan';

/** The version of the `--json` output. See docs/scanning.md. */
export const JSON_FORMAT_VERSION = 1;

const NO_SHARED_NOTE =
  "No shared components are set, so every component counts as the app's own. Add drift-scan.config.json to name your component library. See https://www.npmjs.com/package/@inregisterai/scan.";
const CREDIT = 'Made with the <a href="https://www.inregisterai.dev">InRegisterAi scanner</a>.';

const LABELS: Readonly<Record<FindingKind, string>> = {
  'hand-rolled-control': 'Controls built by hand',
  'typed-in-colour': 'Colours typed in',
  'typed-in-words': 'Words typed in',
  'hand-written-call': 'Backend calls written by hand',
  'likely-copy': 'Likely copies',
  'accessibility-gap': 'Accessibility gaps',
  overrides: 'Host overrides',
  'hand-rolled-overlay': 'Overlays built by hand',
  'hand-rolled-behaviour': 'Key and focus handling by hand',
  'local-ui-state': 'Local state held by hand',
  'hand-formatted-value': 'Values formatted by hand',
};

interface Args {
  readonly folder: string;
  readonly definition: string | null;
  readonly config: string | null;
  readonly preset: string | null;
  readonly copyThreshold: number | null;
  readonly report: string | null;
  /** A plain scan also writes findings.json and findings.md next to its report, for scripts and AI tools. */
  readonly findingsFiles: boolean;
  readonly json: boolean;
  readonly sarif: boolean;
  /** What a folder is, or null to use the config's (or the baseline's, for a ratchet). */
  readonly groupBy: string | null;
  readonly writeBaseline: string | null;
  readonly baseline: string | null;
  readonly ratchet: boolean;
  readonly failOn: readonly FindingKind[];
}

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

function isKind(text: string): text is FindingKind {
  return (FINDING_KINDS as readonly string[]).includes(text);
}

function readArgs(argv: readonly string[]): Args {
  let folder: string | null = null;
  let definition: string | null = null;
  let config: string | null = null;
  let preset: string | null = null;
  let copyThreshold: number | null = null;
  let report: string | null = null;
  let json = false;
  let format: string | null = null;
  let groupBy: string | null = null;
  let writeBaseline: string | null = null;
  let baseline: string | null = null;
  let ratchet = false;
  let noReport = false;
  const failOn: FindingKind[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    const value = (): string => {
      const next = argv[++i];
      if (next === undefined) fail(`${arg} needs a value.\n${USAGE}`);
      return next;
    };
    if (arg === '--definition') definition = value();
    else if (arg === '--config') config = value();
    else if (arg === '--preset') preset = value();
    else if (arg === '--copy-threshold') {
      const text = value();
      const number = Number(text);
      if (text.trim() === '' || !Number.isFinite(number) || number < 0 || number > 1) fail(`--copy-threshold must be a number from 0 to 1, such as 0.35. It was "${text}".`);
      copyThreshold = number;
    }
    else if (arg === '--report') report = value();
    else if (arg === '--no-report') noReport = true;
    else if (arg === '--json') json = true;
    else if (arg === '--format') format = value();
    else if (arg === '--group-by') {
      groupBy = value();
      if (!isGroupBy(groupBy)) fail(`--group-by must be a whole number of 1 or more, such as 2, or a pattern with a *, such as apps/plugins/*. It was "${groupBy}".`);
    }
    else if (arg === '--write-baseline') writeBaseline = value();
    else if (arg === '--baseline') baseline = value();
    else if (arg === '--ratchet') ratchet = true;
    else if (arg === '--fail-on') {
      for (const kind of value().split(',').map(part => part.trim()).filter(part => part !== '')) {
        if (!isKind(kind)) fail(`"${kind}" is not a kind of finding. The kinds are: ${FINDING_KINDS.join(', ')}.`);
        failOn.push(kind);
      }
    } else if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      process.exit(0);
    } else if (arg.startsWith('--')) fail(`Unknown option ${arg}.\n${USAGE}`);
    else if (folder === null) folder = arg;
    else fail(`Only one folder can be scanned at a time.\n${USAGE}`);
  }
  if (folder === null) fail(USAGE);
  if (report !== null && noReport) fail(`--report and --no-report cannot both be given.\n${USAGE}`);
  if (format !== null && format !== 'text' && format !== 'json' && format !== 'sarif') fail(`--format must be text, json or sarif. It was "${format}".`);
  const sarif = format === 'sarif';
  if (format === 'json') json = true;
  if (sarif && (json || report !== null)) fail(`--format sarif prints to standard output and cannot be combined with --json, --format json or --report.\n${USAGE}`);
  if (ratchet && baseline === null) fail(`--ratchet needs --baseline <file>, the baseline to compare with.\n${USAGE}`);
  if (baseline !== null && !ratchet) fail(`--baseline needs --ratchet. To record today's findings, use --write-baseline <file>.\n${USAGE}`);
  if (ratchet && writeBaseline !== null) fail(`--ratchet and --write-baseline cannot both be given: one compares, the other records.\n${USAGE}`);
  // A plain scan writes the report, so there is always something to open. --json stays data only.
  const findingsFiles = report === null && !json && !sarif && !noReport;
  if (findingsFiles) report = join(DEFAULT_FOLDER, 'index.html');
  return { folder, definition, config, preset, copyThreshold, report, json, sarif, groupBy, writeBaseline, baseline, ratchet, failOn, findingsFiles };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Imports a package that sits beside the scanner's own source in this repository, or null. Nothing is looked for from the
 * current folder or the scanned one, so a scan never runs a file of the project it reads. The published package has none.
 */
async function importPackage(name: string): Promise<Record<string, unknown> | null> {
  if (!import.meta.url.endsWith('/packages/scan/src/cli.ts')) return null;
  const entry = new URL(`../../${name}/src/index.ts`, import.meta.url);
  if (!existsSync(entry)) return null;
  try {
    const loaded: unknown = await import(entry.href);
    return isRecord(loaded) ? loaded : null;
  } catch {
    return null;
  }
}

/** Runs the definition's own check when `@inregister/check` exists. Quietly gives `null` when it does not. */
async function runCheck(definition: string): Promise<CheckLine[] | null> {
  const checker = await importPackage('check');
  const loader = await importPackage('definition');
  const check = checker?.['check'];
  const loadDefinition = loader?.['loadDefinition'];
  if (typeof check !== 'function' || typeof loadDefinition !== 'function') return null;
  try {
    const result: unknown = await check(await loadDefinition(definition));
    if (!Array.isArray(result)) return null;
    const lines: CheckLine[] = [];
    for (const item of result as readonly unknown[]) {
      if (!isRecord(item)) continue;
      const where = item['where'];
      const fix = item['fix'];
      lines.push({
        code: String(item['code'] ?? ''),
        severity: String(item['severity'] ?? 'warning'),
        message: String(item['message'] ?? ''),
        where: typeof where === 'string' ? where : where === undefined ? '' : JSON.stringify(where),
        ...(typeof fix === 'string' ? { fix } : {}),
      });
    }
    return lines;
  } catch {
    return null;
  }
}

/** The findings by folder, most first. */
function folderRows(findings: readonly KeyedFinding[]): FolderRow[] {
  const rows = new Map<string, FolderRow & { counts: Record<FindingKind, number>; total: number }>();
  for (const finding of findings) {
    let row = rows.get(finding.folder);
    if (row === undefined) {
      row = { folder: finding.folder, counts: Object.fromEntries(FINDING_KINDS.map(kind => [kind, 0])) as Record<FindingKind, number>, total: 0 };
      rows.set(finding.folder, row);
    }
    row.counts[finding.kind] += 1;
    row.total += 1;
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || a.folder.localeCompare(b.folder));
}

/** The first few findings of each kind, so every kind is seen. */
function topFindings(findings: readonly Finding[], perKind: number): Finding[] {
  return FINDING_KINDS.flatMap(kind => findings.filter(finding => finding.kind === kind).slice(0, perKind));
}

function printText(result: ScanResult, onScreen: number, checkLines: readonly CheckLine[] | null, inregister: boolean): void {
  const share = Math.round(result.fromSharedList * 100);
  console.log(`${inregister ? 'InRegisterAi scan' : 'Drift scan'} of ${result.folder}`);
  console.log(`Files read: ${result.filesRead}`);
  if (result.apiTools !== undefined) console.log(`Ways of reaching a backend seen: ${result.apiTools.join(', ')}.`);
  const { lowConfidence, skipped } = result.coverage;
  if (lowConfidence.length + skipped.length > 0) {
    console.log(`Not fully understood: ${lowConfidence.length} read with low confidence, ${skipped.length} not read. A count of zero in those files is not a clean result.`);
    for (const item of [...lowConfidence, ...skipped].slice(0, 5)) console.log(`  ${item.file} (${item.ecosystem}): ${item.reason}`);
    const more = lowConfidence.length + skipped.length - 5;
    if (more > 0) console.log(`  and ${more} more, in findings.json and findings.md.`);
  }
  console.log(`From ${inregister ? 'the shared list' : 'your component library'}: ${share}% of ${onScreen} controls and sections on screen`);
  console.log('');
  for (const kind of FINDING_KINDS) {
    const extra =
      kind === 'typed-in-colour'
        ? `  (${result.colours.distinct} distinct, ${result.colours.nearIdenticalGroups} groups of near-identical ones)`
        : kind === 'overrides' && (result.allowedOverrides?.length ?? 0) > 0
          ? `  (${result.allowedOverrides?.length ?? 0} more kept on purpose)`
          : '';
    console.log(`  ${String(result.counts[kind]).padStart(4)}  ${LABELS[kind]}${extra}`);
  }
  if (checkLines !== null) {
    const errors = checkLines.filter(line => line.severity === 'error').length;
    console.log('');
    console.log(`The definition's own check: ${errors} errors, ${checkLines.length - errors} warnings`);
  }
  const top = topFindings(result.findings, 3);
  if (top.length > 0) {
    console.log('');
    console.log('Top findings');
    for (const finding of top) {
      console.log(`  ${finding.file}:${finding.line}  ${finding.what}`);
      console.log(`      ${finding.instead}`);
    }
    const rest = result.findings.length - top.length;
    if (rest > 0) console.log(`  and ${rest} more. Use --json for all of them, or --report for the health report.`);
  }
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (!existsSync(args.folder)) fail(`There is no folder at ${args.folder}.`);
  const cwd = process.cwd();
  const context = { definition: args.definition, cwd };
  let config: ResolvedConfig;
  let detail;
  let keyed: KeyedFinding[];
  let baseline: Baseline | null = null;
  try {
    const file = args.config ?? findConfigFile(args.folder, cwd);
    if (file !== null || args.preset !== null) config = loadConfig(file, context, args.preset ?? undefined);
    else if (args.definition !== null || looksLikeInRegister(cwd)) config = inregisterConfig(context);
    else config = loadConfig(null, context, 'generic-react');
    if (args.copyThreshold !== null) config = { ...config, copies: { ...config.copies, threshold: args.copyThreshold } };
    if (args.baseline !== null) {
      baseline = readBaseline(args.baseline);
      if (args.groupBy !== null && args.groupBy !== baseline.groupBy) {
        fail(`--group-by ${args.groupBy} is not what ${args.baseline} was written with (${baseline.groupBy}), so the counts would not compare. Leave --group-by out to use the baseline's, or write the baseline again.`);
      }
    }
    // A ratchet counts folders the way its baseline did, so the counts compare.
    const groupBy = baseline?.groupBy ?? args.groupBy ?? config.groupBy;
    if (!isGroupBy(groupBy)) throw new ConfigError(`groupBy must be a whole number of 1 or more, or a pattern with a *. It was "${groupBy}".`);
    config = { ...config, groupBy };
    detail = scanInDetail(args.folder, [], { config });
    keyed = withKeys(args.folder, detail.findings, groupBy);
  } catch (problem) {
    if (problem instanceof ConfigError || problem instanceof PresetError || problem instanceof BaselineError) fail(problem.message);
    // Anything else, such as a file that cannot be read, is still a setup problem, not drift: exit 2, not 1.
    fail(`The scan could not run: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
  if (config.include.length > 0 && detail.filesRead === 0) {
    console.error(`Warning: include matched no files in ${args.folder}: ${config.include.join(', ')}.`);
  }
  for (const pattern of config.tokens.css) {
    if (filesMatching(pattern).length === 0) console.error(`Warning: tokens.css pattern ${pattern} matched no files.`);
  }
  const inregister = config.preset === 'inregister';
  const shared = config.shared;
  if (shared.list.length === 0 && shared.packageExports.length === 0 && shared.importSources.length === 0 && shared.tagPrefixes.length === 0 && shared.customElementPrefix === null) {
    // Keep --json output parseable: the note goes to the error stream there.
    if (args.json || args.sarif || args.ratchet) console.error(NO_SHARED_NOTE);
    else console.log(NO_SHARED_NOTE);
  }
  const { sharedUses, builtByHand, buttons: _buttons, colourGroups: _groups, copies: _copies, ...unkeyed } = detail;
  const result = { ...unkeyed, findings: keyed };
  const checkLines = inregister && args.definition !== null && (args.report !== null || !args.json) ? await runCheck(args.definition) : null;

  if (args.report !== null) {
    const generatedOn = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const html = renderReport(detail, {
      generatedOn,
      ...(inregister
        ? { brand: INREGISTER_BRAND }
        : (() => {
            const theme = themeFromTokens(readTokenFiles(config.tokens.css));
            return { brand: { title: 'Drift scan', ...(theme === undefined ? {} : { theme }) }, messages: 'generic' as const, credit: CREDIT };
          })()),
      folders: folderRows(keyed),
      ...(checkLines !== null && args.definition !== null ? { check: { definition: args.definition, lines: checkLines } } : {}),
    });
    mkdirSync(dirname(resolve(args.report)), { recursive: true });
    writeFileSync(args.report, html);
  }

  // formatVersion goes up only when a field is renamed or removed. New fields may be added within a version.
  const asJson = `${JSON.stringify({ formatVersion: JSON_FORMAT_VERSION, ...result }, null, 2)}\n`;
  if (args.findingsFiles) {
    const generatedOn = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    mkdirSync(DEFAULT_FOLDER, { recursive: true });
    writeFileSync(join(DEFAULT_FOLDER, 'findings.json'), asJson);
    const words = { title: inregister ? 'InRegisterAi scan' : 'Drift scan', shared: inregister ? 'the shared list' : 'your component library', labels: LABELS, generatedOn };
    writeFileSync(join(DEFAULT_FOLDER, 'findings.md'), renderMarkdown(result, sharedUses + builtByHand, words));
  }
  if (args.writeBaseline !== null) {
    mkdirSync(dirname(resolve(args.writeBaseline)), { recursive: true });
    writeFileSync(args.writeBaseline, `${JSON.stringify(makeBaseline(keyed, config.groupBy), null, 2)}\n`);
  }
  if (args.sarif) process.stdout.write(`${JSON.stringify(renderSarif(keyed, LABELS, { name: '@inregisterai/scan', version: SCAN_VERSION_TEXT }), null, 2)}\n`);
  else if (args.json) process.stdout.write(asJson);
  else if (args.ratchet) {
    // Only the new findings are printed, so a pull request shows just what it added.
  } else {
    printText(result, sharedUses + builtByHand, checkLines, inregister);
    if (args.report !== null) console.log(`\nHealth report written to ${args.report}. Open it in a browser.`);
    if (args.findingsFiles) console.log(`For scripts and AI tools: ${join(DEFAULT_FOLDER, 'findings.json')} and ${join(DEFAULT_FOLDER, 'findings.md')}.`);
  }

  let failed = false;
  if (baseline !== null && args.baseline !== null) {
    const say = args.json || args.sarif ? console.error : console.log;
    const outcome = compare(baseline, keyed);
    if (outcome.passed) {
      say('Ratchet passed. No new findings since the baseline.');
      if (outcome.fewer > 0) say(`${outcome.fewer} fewer ${outcome.fewer === 1 ? 'finding' : 'findings'} than the baseline. Run with --write-baseline ${args.baseline} to lock that in.`);
    } else {
      failed = true;
      const n = outcome.newFindings.length;
      say(`Ratchet failed. ${n} new ${n === 1 ? 'finding' : 'findings'} since the baseline.`);
      for (const finding of outcome.newFindings) {
        say(`  ${finding.file}:${finding.line}  ${finding.what}`);
        say(`      ${finding.instead}`);
      }
      for (const rise of outcome.risen) say(`  ${rise.folder}: ${LABELS[rise.kind].toLowerCase()} went from ${rise.was} to ${rise.now}.`);
      say('Fix these, or run with --write-baseline to accept them.');
    }
  }
  const blocking = args.failOn.filter(kind => result.counts[kind] > 0);
  if (blocking.length > 0) {
    console.error(`\nBlocked. Found: ${blocking.map(kind => `${result.counts[kind]} ${LABELS[kind].toLowerCase()}`).join(', ')}.`);
    failed = true;
  }
  if (failed) process.exit(1);
}

// A pipe is written after the command ends on some systems, so an exit would cut the report short. Writes wait instead.
for (const stream of [process.stdout, process.stderr]) (stream as { _handle?: { setBlocking?(on: boolean): void } })._handle?.setBlocking?.(true);
await main();
