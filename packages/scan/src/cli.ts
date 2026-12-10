import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderReport } from './report.ts';
import type { CheckLine } from './report.ts';
import { INREGISTER_BRAND, PresetError, readCalls, readSettings, readSharedList } from './presets/inregister.ts';
import { scanInDetail } from './scan.ts';
import { FINDING_KINDS } from './types.ts';
import type { Finding, FindingKind, ScanResult } from './types.ts';

const USAGE = 'Usage: bun packages/scan/src/cli.ts <folder> [--definition <dir>] [--report <file.html>] [--json] [--fail-on <kind,...>]';

const LABELS: Readonly<Record<FindingKind, string>> = {
  'hand-rolled-control': 'Controls built by hand',
  'typed-in-colour': 'Colours typed in',
  'typed-in-words': 'Words typed in',
  'hand-written-call': 'Backend calls written by hand',
  'likely-copy': 'Likely copies',
  'accessibility-gap': 'Accessibility gaps',
};

interface Args {
  readonly folder: string;
  readonly definition: string | null;
  readonly report: string | null;
  readonly json: boolean;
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
  let report: string | null = null;
  let json = false;
  const failOn: FindingKind[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    const value = (): string => {
      const next = argv[++i];
      if (next === undefined) fail(`${arg} needs a value.\n${USAGE}`);
      return next;
    };
    if (arg === '--definition') definition = value();
    else if (arg === '--report') report = value();
    else if (arg === '--json') json = true;
    else if (arg === '--fail-on') {
      for (const kind of value().split(',').map(part => part.trim()).filter(part => part !== '')) {
        if (!isKind(kind)) fail(`"${kind}" is not a kind of finding. The kinds are: ${FINDING_KINDS.join(', ')}.`);
        failOn.push(kind);
      }
    } else if (arg.startsWith('--')) fail(`Unknown option ${arg}.\n${USAGE}`);
    else if (folder === null) folder = arg;
    else fail(`Only one folder can be scanned at a time.\n${USAGE}`);
  }
  if (folder === null) fail(USAGE);
  return { folder, definition, report, json, failOn };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Imports a workspace package by name, or from its folder when the workspace has not been linked yet. */
async function importPackage(name: string): Promise<Record<string, unknown> | null> {
  const entry = resolve('packages', name, 'src', 'index.ts');
  const places: readonly string[] = [`@inregister/${name}`, ...(existsSync(entry) ? [pathToFileURL(entry).href] : [])];
  for (const place of places) {
    try {
      const loaded: unknown = await import(place);
      if (isRecord(loaded)) return loaded;
    } catch {
      // Not there, or not ready. The next place is tried, and the caller copes with nothing.
    }
  }
  return null;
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

/** The first few findings of each kind, so every kind is seen. */
function topFindings(findings: readonly Finding[], perKind: number): Finding[] {
  return FINDING_KINDS.flatMap(kind => findings.filter(finding => finding.kind === kind).slice(0, perKind));
}

function printText(result: ScanResult, onScreen: number, checkLines: readonly CheckLine[] | null): void {
  const share = Math.round(result.fromSharedList * 100);
  console.log(`InRegisterAi scan of ${result.folder}`);
  console.log(`Files read: ${result.filesRead}`);
  console.log(`From the shared list: ${share}% of ${onScreen} controls and sections on screen`);
  console.log('');
  for (const kind of FINDING_KINDS) {
    const extra =
      kind === 'typed-in-colour'
        ? `  (${result.colours.distinct} distinct, ${result.colours.nearIdenticalGroups} groups of near-identical ones)`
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
  let sharedList;
  try {
    sharedList = readSharedList(args.definition, cwd);
  } catch (problem) {
    if (problem instanceof PresetError) fail(problem.message);
    throw problem;
  }
  const detail = scanInDetail(args.folder, sharedList, { settings: readSettings(args.definition, cwd), calls: readCalls(args.definition, cwd) });
  const { sharedUses, builtByHand, buttons: _buttons, colourGroups: _groups, copies: _copies, ...result } = detail;
  const checkLines = args.definition !== null && (args.report !== null || !args.json) ? await runCheck(args.definition) : null;

  if (args.report !== null) {
    const generatedOn = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const html = renderReport(detail, {
      generatedOn,
      brand: INREGISTER_BRAND,
      ...(checkLines !== null && args.definition !== null ? { check: { definition: args.definition, lines: checkLines } } : {}),
    });
    mkdirSync(dirname(resolve(args.report)), { recursive: true });
    writeFileSync(args.report, html);
  }

  if (args.json) console.log(JSON.stringify(result, null, 2));
  else {
    printText(result, sharedUses + builtByHand, checkLines);
    if (args.report !== null) console.log(`\nHealth report written to ${args.report}`);
  }

  const blocking = args.failOn.filter(kind => result.counts[kind] > 0);
  if (blocking.length > 0) {
    console.error(`\nBlocked. Found: ${blocking.map(kind => `${result.counts[kind]} ${LABELS[kind].toLowerCase()}`).join(', ')}.`);
    process.exit(1);
  }
}

await main();
