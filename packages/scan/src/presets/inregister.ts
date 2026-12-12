/**
 * The InRegisterAi preset. It reads the definition's own files (the shared list, the contract, the brand settings),
 * so InRegisterAi apps are scanned exactly as before the scanner learned config and presets.
 * This is the only place, with the command line, that knows about InRegisterAi.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { EMPTY_CONFIG, registerPreset } from '../config.ts';
import type { LoadContext, ResolvedConfig } from '../config.ts';
import type { ReportBrand } from '../report.ts';
import type { KnownCall, ScanOptions, SharedEntry } from '../types.ts';

export const SHARED_LIST = join('generated', 'registry', 'shared-list.json');
const TOKENS = join('generated', 'tokens', 'tokens.json');

/** The rules that make a scan an InRegisterAi scan, apart from what is read from the definition. */
export const INREGISTER_RULES = {
  messages: 'inregister',
  compositeMatch: 'half',
  /** Files the product writes out start with this line. They are the contract layer, not hand-written code. */
  skipMarks: ['Written out by InRegisterAi'],
  tagPrefixes: ['Ir'],
  customElementPrefix: 'ir-',
  translatedCalls: ['word'],
  /** Names the page renderer may go by. A use of any of them counts as coming from the shared list. */
  rendererTags: ['ir-page', 'ir-app', 'IrPage', 'PageRenderer', 'InRegisterPage'],
  rendererCalls: ['renderPage', 'mountPage'],
  roles: { button: 'button', 'text-field': 'text-field', heading: 'heading', card: 'card' },
} as const;

/** The rules for an InRegisterAi scan, given the shared list and what was read from the definition. */
export function inregisterDefaults(sharedList: readonly SharedEntry[], options: Pick<ScanOptions, 'settings' | 'calls' | 'definition'> = {}): ResolvedConfig {
  return {
    ...EMPTY_CONFIG,
    preset: 'inregister',
    messages: INREGISTER_RULES.messages,
    compositeMatch: INREGISTER_RULES.compositeMatch,
    skipMarks: INREGISTER_RULES.skipMarks,
    shared: {
      ...EMPTY_CONFIG.shared,
      list: sharedList,
      tagPrefixes: INREGISTER_RULES.tagPrefixes,
      customElementPrefix: INREGISTER_RULES.customElementPrefix,
      // With a definition, every ir-* element is a block it holds or one it will register, so it is shared.
      anyCustomElement: options.definition !== undefined,
      rendererTags: INREGISTER_RULES.rendererTags,
      rendererCalls: INREGISTER_RULES.rendererCalls,
      roles: INREGISTER_RULES.roles,
    },
    contract: { ...EMPTY_CONFIG.contract, calls: options.calls ?? [] },
    tokens: { ...EMPTY_CONFIG.tokens, settings: options.settings ?? {}, skip: options.definition === undefined ? [] : [options.definition] },
    // The words function of the contract layer returns text already translated.
    words: { ...EMPTY_CONFIG.words, translatedCalls: INREGISTER_RULES.translatedCalls },
    // Registered coded blocks are built from the same atoms on purpose. Their card, not their code, says what they are.
    copies: { ...EMPTY_CONFIG.copies, skip: options.definition === undefined ? [] : [join(options.definition, 'blocks')] },
    // InRegisterAi apps do not use the generic API-layer markers. The written-out mark covers its contract files.
  };
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8')) as unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Thrown when the shared list cannot be found or read. The command line prints it and stops. */
export class PresetError extends Error {
  override readonly name = 'PresetError';
}

/** Reads the shared list. Runs generate first when the list is not there yet and generate is to hand. */
export function readSharedList(definition: string | null, cwd: string): SharedEntry[] {
  const listFile = resolve(cwd, SHARED_LIST);
  if (!existsSync(listFile)) {
    const generate = resolve(cwd, 'packages', 'generate', 'src', 'cli.ts');
    const source = definition ?? 'definition';
    if (existsSync(generate) && existsSync(resolve(cwd, source))) {
      console.error(`${SHARED_LIST} is missing. Running generate first.`);
      spawnSync('bun', [generate, source, 'generated'], { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
    }
  }
  if (!existsSync(listFile)) throw new PresetError(`${SHARED_LIST} is missing. Run "bun run generate" from the top folder, then scan again.`);
  // The file holds the entries under `entries`, next to the targets and the things left out on purpose.
  const file = readJson(listFile);
  const raw = isRecord(file) ? file['entries'] : file;
  if (!Array.isArray(raw)) throw new PresetError(`${SHARED_LIST} is not a list.`);
  const list: SharedEntry[] = [];
  for (const entry of raw as readonly unknown[]) {
    if (isRecord(entry) && typeof entry['name'] === 'string') {
      list.push({ name: entry['name'], purpose: typeof entry['purpose'] === 'string' ? entry['purpose'] : '', level: typeof entry['level'] === 'string' ? entry['level'] : 'atom' });
    }
  }
  return list;
}

/** The default brand's settings, so a typed-in colour can be matched to the nearest one. */
export function readSettings(definition: string | null, cwd: string): Record<string, string> {
  const tokensFile = resolve(cwd, TOKENS);
  if (!existsSync(tokensFile)) return {};
  const tokens = readJson(tokensFile);
  const brands = isRecord(tokens) && isRecord(tokens['brands']) ? tokens['brands'] : {};
  let brand = Object.keys(brands)[0];
  const manifestFile = definition === null ? null : resolve(cwd, definition, 'inregister.json');
  if (manifestFile !== null && existsSync(manifestFile)) {
    const manifest = readJson(manifestFile);
    if (isRecord(manifest) && typeof manifest['defaultBrand'] === 'string') brand = manifest['defaultBrand'];
  }
  const chosen = brand === undefined ? undefined : brands[brand];
  const settings: Record<string, string> = {};
  if (isRecord(chosen)) for (const [name, value] of Object.entries(chosen)) if (typeof value === 'string') settings[name] = value;
  return settings;
}

/** The calls in the definition's contract, so a hand-written call can be matched to one. */
export function readCalls(definition: string | null, cwd: string): KnownCall[] {
  const file = definition === null ? null : resolve(cwd, definition, 'contract', 'calls.json');
  if (file === null || !existsSync(file)) return [];
  const raw = readJson(file);
  const calls: KnownCall[] = [];
  if (!isRecord(raw)) return calls;
  for (const [name, call] of Object.entries(raw)) {
    const backend = isRecord(call) ? call['backend'] : undefined;
    if (isRecord(backend) && typeof backend['method'] === 'string' && typeof backend['path'] === 'string') {
      calls.push({ name, method: backend['method'], path: backend['path'] });
    }
  }
  return calls;
}

/** The whole InRegisterAi preset, read from the definition. */
export function inregisterConfig(context: LoadContext): ResolvedConfig {
  return inregisterDefaults(readSharedList(context.definition, context.cwd), {
    settings: readSettings(context.definition, context.cwd),
    calls: readCalls(context.definition, context.cwd),
    ...(context.definition !== null && existsSync(resolve(context.cwd, context.definition, 'inregister.json')) ? { definition: resolve(context.cwd, context.definition) } : {}),
  });
}

registerPreset('inregister', inregisterConfig);

/** Says whether a folder looks like an InRegisterAi project, so the preset can be picked with no settings file. */
export function looksLikeInRegister(cwd: string): boolean {
  return existsSync(resolve(cwd, SHARED_LIST));
}

const MARK = `<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="10" fill="none" stroke="#FFB400" stroke-width="3"/><path d="M17 1v32M1 17h32" stroke="#FFFFFF" stroke-width="2"/></svg>`;

/** How the health report looks under the InRegisterAi preset. */
export const INREGISTER_BRAND: ReportBrand = {
  title: 'InRegisterAi',
  masthead: `<div class="brand">${MARK}<div><div class="brand-name">InRegister<b>Ai</b></div><div class="brand-line">Assertive Interfaces for Agentic Frontends</div></div></div>`,
};
