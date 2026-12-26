/**
 * The InRegisterAi preset. It reads the definition's own files (the shared list, the contract, the brand settings),
 * so InRegisterAi apps are scanned exactly as before the scanner learned config and presets.
 * This is the only place, with the command line, that knows about InRegisterAi.
 */
// The base config is data the scanner reads, inlined when it is built. No code of the rest comes with it.
import baseOptional from '../../../definition/base/brands/optional.json';
import baseScales from '../../../definition/base/brands/scales.json';
import baseShared from '../../../definition/base/brands/shared.css' with { type: 'text' };
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
  roles: {
    button: 'button', 'text-field': 'text-field', heading: 'heading', card: 'card',
    select: 'select', 'text-area': 'text-area', checkbox: 'checkbox', radio: 'radio', slider: 'slider',
    'file-field': 'file-field', 'colour-field': 'colour-field', 'date-field': 'date-field', 'time-field': 'time-field',
  },
  /** The element and class prefixes a host rule must not reach into. `ir:` is a class written with a colon. */
  overrideClassPrefixes: ['ir-', 'ir:'],
  /** What generate and the release write out. They are the product's own files, not the site's. */
  overrideSkip: ['**/inregister/**', '**/generated/**'],
  /**
   * A CSS property, or a brand setting, and the setting of a use that does the same job. Used only when the block's
   * card has that setting, so the advice never names one a block does not take.
   */
  useSettings: {
    '--tap-min': 'tap',
    '--tap-compact': 'tap',
    '--tap-roomy': 'tap',
    padding: 'padding',
    'padding-inline': 'paddinginline',
    'padding-block': 'paddingblock',
    gap: 'gap',
    'border-radius': 'round',
    'font-size': 'size',
    'font-weight': 'weight',
    'letter-spacing': 'tracking',
    'line-height': 'leading',
    'font-family': 'face',
    'text-transform': 'case',
    'text-align': 'align',
    color: 'tone',
  },
} as const;

/** What the preset reads from a definition to give the advice for host overrides. */
export interface OverrideKnowledge {
  /** Every brand setting a brand file sets or may set. */
  readonly brandSettings?: readonly string[];
  /** For each block, composition and page, its settings, and the steps each one takes. */
  readonly pieces?: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
  /**
   * For each composition, the setting that reaches each setting of a part it names with a handle (`choice.tap`, 0053), or
   * the composition's own setting that it hands on to that part.
   */
  readonly parts?: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>>;
  /** The settings the application owner locked, by composition and `<handle>.<setting>`, with the reason, from `locks.json`. */
  readonly locked?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/** The rules for an InRegisterAi scan, given the shared list and what was read from the definition. */
export function inregisterDefaults(
  sharedList: readonly SharedEntry[],
  options: Pick<ScanOptions, 'settings' | 'defaults' | 'calls' | 'definition'> & OverrideKnowledge = {},
): ResolvedConfig {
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
    tokens: { ...EMPTY_CONFIG.tokens, settings: options.settings ?? {}, defaults: options.defaults ?? [], skip: options.definition === undefined ? [] : [options.definition] },
    // The words function of the contract layer returns text already translated.
    words: { ...EMPTY_CONFIG.words, translatedCalls: INREGISTER_RULES.translatedCalls },
    // Registered coded blocks are built from the same atoms on purpose. Their card, not their code, says what they are.
    // The definition's atoms are in `atoms/`, or in `blocks/` before record 0066.
    copies: { ...EMPTY_CONFIG.copies, skip: options.definition === undefined ? [] : [join(options.definition, 'atoms'), join(options.definition, 'blocks')] },
    overrides: {
      ...EMPTY_CONFIG.overrides,
      elementPrefix: INREGISTER_RULES.customElementPrefix,
      classPrefixes: INREGISTER_RULES.overrideClassPrefixes,
      settings: [...new Set([...(options.brandSettings ?? []), ...Object.keys(options.settings ?? {})])].sort(),
      skip: INREGISTER_RULES.overrideSkip,
      pieces: options.pieces ?? {},
      useSettings: INREGISTER_RULES.useSettings,
      parts: options.parts ?? {},
      locked: options.locked ?? {},
    },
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

/** Folders that may hold `generated/`: the current folder, then the definition's own folder and the one above it. */
function generatedRoots(definition: string | null, cwd: string): string[] {
  const roots = [resolve(cwd)];
  if (definition !== null) roots.push(resolve(cwd, definition), resolve(cwd, definition, '..'));
  return roots;
}

/** The generated file where it already is, so a registry that wrote it beside the definition is found. */
function findGenerated(file: string, definition: string | null, cwd: string): string | null {
  for (const root of generatedRoots(definition, cwd)) if (existsSync(resolve(root, file))) return resolve(root, file);
  return null;
}

/** The json files directly inside a folder, in name order. A missing folder holds none. */
function jsonIn(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter(name => name.endsWith('.json'))
    .sort()
    .map(name => join(folder, name));
}

/** The folders of a definition that hold cards: the library's blocks, its own blocks, compositions and pages, and the folders it registers from. */
function cardFolders(definition: string, cwd: string): string[] | null {
  const root = resolve(cwd, definition);
  const manifestFile = join(root, 'inregister.json');
  if (!existsSync(manifestFile)) return null;
  const manifest = readJson(manifestFile);
  const folders = ['atoms', 'blocks', 'compositions', 'pages'].map(name => join(root, name));
  if (isRecord(manifest)) {
    if (typeof manifest['library'] === 'string') folders.unshift(join(resolve(root, manifest['library']), 'atoms'), join(resolve(root, manifest['library']), 'blocks'));
    const registerFrom = manifest['registerFrom'];
    if (Array.isArray(registerFrom)) for (const item of registerFrom as readonly unknown[]) if (typeof item === 'string') folders.push(resolve(root, item));
  }
  return folders;
}

/** A definition built on no release stands on the product's base config (0132), so what the base declares is read with its own. */
function onBase(definition: string, cwd: string): boolean {
  const file = resolve(cwd, definition, 'inregister.json');
  const manifest = existsSync(file) ? readJson(file) : undefined;
  return isRecord(manifest) && typeof manifest['library'] !== 'string';
}

const cssNames = (css: string): string[] => [...css.replace(/\/\*[\s\S]*?\*\//g, ' ').matchAll(/(--[\w-]+)\s*:/g)].map(match => match[1] ?? '');

/** The names a brand sets or may set: every custom property in its brand files and the base's, and every optional one with a default. */
export function readBrandSettings(definition: string | null, cwd: string): string[] {
  if (definition === null) return [];
  const brands = resolve(cwd, definition, 'brands');
  if (!existsSync(brands)) return [];
  const names = new Set<string>(onBase(definition, cwd) ? [...cssNames(baseShared), ...Object.keys(baseOptional).filter(key => key.startsWith('--'))] : []);
  for (const name of readdirSync(brands).sort()) {
    const file = join(brands, name);
    if (name.endsWith('.css')) {
      for (const found of cssNames(readFileSync(file, 'utf8'))) names.add(found);
    } else if (name === 'optional.json') {
      const optional = readJson(file);
      if (isRecord(optional)) for (const key of Object.keys(optional)) if (key.startsWith('--')) names.add(key);
    }
  }
  return [...names].sort();
}

/** The steps a setting of a use takes: the steps of its scale, or the values of its enum. A setting with no steps takes any value. */
function stepsOf(value: unknown, scales: Record<string, readonly string[]>): readonly string[] {
  if (typeof value === 'string') {
    if (value.startsWith('scale:')) return scales[value.slice('scale:'.length).split(/\s/)[0] ?? ''] ?? [];
    return value.includes(' | ') ? value.split(' | ').map(item => item.trim()) : [];
  }
  if (isRecord(value) && Array.isArray(value['enum'])) return (value['enum'] as readonly unknown[]).filter((item): item is string => typeof item === 'string');
  return [];
}

/** For each card of a definition, the settings of a use it takes (`tap`, `padding`, `round`) and the steps each one takes. */
export function readPieces(definition: string | null, cwd: string): Record<string, Record<string, readonly string[]>> {
  const folders = definition === null ? null : cardFolders(definition, cwd);
  if (definition === null || folders === null) return {};
  const scales: Record<string, readonly string[]> = {};
  const scalesFile = resolve(cwd, definition, 'brands', 'scales.json');
  for (const read of [...(onBase(definition, cwd) ? [baseScales as unknown] : []), ...(existsSync(scalesFile) ? [readJson(scalesFile)] : [])]) {
    const all = isRecord(read) && isRecord(read['scales']) ? read['scales'] : {};
    for (const [name, scale] of Object.entries(all)) {
      if (!isRecord(scale) || !Array.isArray(scale['steps'])) continue;
      const steps = (scale['steps'] as readonly unknown[]).map(step => String(step));
      // A scale held whole (with `reads`) is the list; any other entry adds its steps to the base's.
      scales[name] = typeof scale['reads'] === 'string' ? steps : [...new Set([...(scales[name] ?? []), ...steps])];
    }
  }
  const pieces: Record<string, Record<string, readonly string[]>> = {};
  for (const folder of folders) {
    for (const file of jsonIn(folder)) {
      const card = readJson(file);
      if (!isRecord(card) || typeof card['name'] !== 'string' || pieces[card['name']] !== undefined || !isRecord(card['props'])) continue;
      const props: Record<string, readonly string[]> = {};
      for (const [key, value] of Object.entries(card['props'])) props[key.replace(/\?$/, '')] = stepsOf(value, scales);
      pieces[card['name']] = props;
    }
  }
  // A use of a composition may set any setting of a part it names with a handle, as `<handle>.<setting>` (0053).
  for (const [name, handles] of Object.entries(readHandles(definition, cwd))) {
    const own: Record<string, readonly string[]> = { ...pieces[name] };
    for (const [handle, part] of Object.entries(handles)) {
      // A setting the composition hands on from one of its own (`"tap": "@props.closetap"`) is set by that one, already listed.
      for (const [setting, steps] of Object.entries(pieces[part.block] ?? {})) if (!part.tied.includes(setting) && part.fromProps[setting] === undefined) own[`${handle}.${setting}`] = steps;
    }
    pieces[name] = own;
  }
  return pieces;
}

/** One part a composition names with a handle: the block it places, and the settings the composition ties to a part's id. */
interface HandledPart {
  readonly block: string;
  readonly tied: readonly string[];
  /** The part's settings the composition hands on from one of its own, by the part's setting: `{ tap: 'closetap' }`. */
  readonly fromProps: Readonly<Record<string, string>>;
}

/** The composition's own setting a value hands on: `"@props.closetap"` in the shorthand, `{ "$bind": "props.closetap" }` in the long form. */
function ownSetting(value: unknown): string | undefined {
  const path = typeof value === 'string' ? (value.startsWith('@props.') ? value.slice(1) : undefined) : isRecord(value) && typeof value['$bind'] === 'string' ? value['$bind'] : undefined;
  const name = path?.startsWith('props.') ? path.slice('props.'.length) : undefined;
  return name !== undefined && /^[a-z][a-z0-9]*$/.test(name) ? name : undefined;
}

/** A value that points at a part's id: `"@handle.choice"` in the shorthand, `{ "$bind": "handle.choice" }` in the long form. */
function pointsAtAHandle(value: unknown): boolean {
  if (typeof value === 'string') return value.startsWith('@handle.');
  return isRecord(value) && typeof value['$bind'] === 'string' && value['$bind'].startsWith('handle.');
}

/** The handled parts of a composition as written, in the shorthand or the long form, in the order they are met. */
function handlesIn(nodes: unknown, found: Record<string, HandledPart>): void {
  if (!Array.isArray(nodes)) return;
  for (const node of nodes as readonly unknown[]) {
    if (!isRecord(node)) continue;
    let block: unknown;
    let body: Record<string, unknown>;
    let settings: Record<string, unknown>;
    let children: unknown[];
    if (typeof node['use'] === 'string') {
      block = node['use'];
      body = node;
      settings = isRecord(node['props']) ? node['props'] : {};
      children = [...(isRecord(node['slots']) ? Object.values(node['slots']) : []), node['otherwise']];
    } else {
      const keys = Object.keys(node);
      if (keys.length !== 1) continue;
      block = keys[0];
      const written = node[keys[0] ?? ''];
      body = isRecord(written) ? written : {};
      settings = body;
      children = Array.isArray(written) ? [written] : Object.values(body).filter(value => Array.isArray(value));
    }
    const handle = body['handle'];
    if (typeof handle === 'string' && typeof block === 'string' && block !== 'outlet' && found[handle] === undefined) {
      const fromProps: Record<string, string> = {};
      for (const [key, value] of Object.entries(settings)) {
        const own = ownSetting(value);
        if (own !== undefined) fromProps[key] = own;
      }
      found[handle] = { block, tied: Object.entries(settings).filter(([, value]) => pointsAtAHandle(value)).map(([key]) => key), fromProps };
    }
    for (const list of children) handlesIn(list, found);
  }
}

/** For each composition of a definition, the parts it names with `handle` (0053). */
function readHandles(definition: string | null, cwd: string): Record<string, Record<string, HandledPart>> {
  const folders = definition === null ? null : cardFolders(definition, cwd);
  if (folders === null) return {};
  const all: Record<string, Record<string, HandledPart>> = {};
  for (const folder of folders) {
    for (const file of jsonIn(folder)) {
      const card = readJson(file);
      if (!isRecord(card) || typeof card['name'] !== 'string' || all[card['name']] !== undefined || card['kind'] !== 'composition' || card['level'] === 'page') continue;
      const found: Record<string, HandledPart> = {};
      handlesIn(card['composition'], found);
      if (Object.keys(found).length > 0) all[card['name']] = found;
    }
  }
  return all;
}

/**
 * The settings the application owner locked, from `locks.json` at the root of their definition (0053): by composition, then
 * `<handle>.<setting>`, the reason. An entry that is not a reason in words is left out; the check refuses it (IR307).
 */
export function readLocks(definition: string | null, cwd: string): Record<string, Record<string, string>> {
  const file = definition === null ? null : resolve(cwd, definition, 'locks.json');
  if (file === null || !existsSync(file)) return {};
  const read = readJson(file);
  const locks: Record<string, Record<string, string>> = {};
  if (!isRecord(read)) return locks;
  for (const [name, settings] of Object.entries(read)) {
    if (!isRecord(settings)) continue;
    const own = Object.fromEntries(Object.entries(settings).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== '' && entry[0].includes('.')));
    if (Object.keys(own).length > 0) locks[name] = own;
  }
  return locks;
}

/**
 * For each composition that names a part with a handle, the setting that reaches each setting of that part, by block and
 * setting: `{ 'select-field': { select: { tap: 'choice.tap' } } }` (0053). A setting the composition hands on to the part
 * from one of its own, such as a dialog's `closetap`, wins over the handle.
 */
export function readParts(definition: string | null, cwd: string): Record<string, Record<string, Record<string, string>>> {
  if (definition === null || cardFolders(definition, cwd) === null) return {};
  const parts: Record<string, Record<string, Record<string, string>>> = {};
  // Two handled parts of one block cannot be told apart by a selector, so an open one is named before a locked one.
  const pieces = readPieces(definition, cwd);
  const locks = readLocks(definition, cwd);
  for (const [name, handles] of Object.entries(readHandles(definition, cwd))) {
    const own: Record<string, Record<string, string>> = {};
    const fromHandle = new Set<string>();
    for (const [handle, part] of Object.entries(handles)) {
      for (const setting of Object.keys(pieces[part.block] ?? {})) {
        if (part.tied.includes(setting)) continue;
        const key = `${part.block}.${setting}`;
        // Handed on from the composition's own setting, such as the dialog's closetap (0056): that setting is the way, and it wins.
        const handedOn = part.fromProps[setting];
        if (handedOn !== undefined) {
          own[part.block] = { ...own[part.block], [setting]: handedOn };
          fromHandle.add(key);
          continue;
        }
        const named = own[part.block]?.[setting];
        const lockedNow = named !== undefined && locks[name]?.[named] !== undefined;
        if (fromHandle.has(key) && !(lockedNow && locks[name]?.[`${handle}.${setting}`] === undefined)) continue;
        own[part.block] = { ...own[part.block], [setting]: `${handle}.${setting}` };
        fromHandle.add(key);
      }
    }
    parts[name] = own;
  }
  return parts;
}

/**
 * The shared list read straight from a definition folder: every card in its blocks, compositions and pages,
 * in the library its manifest names, and in the folders it registers from. Used when no generated list exists.
 */
function listFromDefinition(definition: string, cwd: string): SharedEntry[] | null {
  const folders = cardFolders(definition, cwd);
  if (folders === null) return null;
  const byName = new Map<string, SharedEntry>();
  for (const folder of folders) {
    for (const file of jsonIn(folder)) {
      const card = readJson(file);
      if (!isRecord(card) || typeof card['name'] !== 'string' || byName.has(card['name'])) continue;
      byName.set(card['name'], { name: card['name'], purpose: typeof card['purpose'] === 'string' ? card['purpose'] : '', level: typeof card['level'] === 'string' ? card['level'] : 'atom' });
    }
  }
  return [...byName.values()];
}

/**
 * Reads the shared list. It looks for the generated file in the current folder and beside the definition,
 * and then reads the definition's own cards. A scan reads files and runs nothing from the project.
 */
export function readSharedList(definition: string | null, cwd: string): SharedEntry[] {
  const listFile = findGenerated(SHARED_LIST, definition, cwd);
  if (listFile === null) {
    const built = definition === null ? null : listFromDefinition(definition, cwd);
    if (built !== null) return built;
    throw new PresetError(`${SHARED_LIST} is missing. Run "bun run generate" from the top folder, or give --definition a definition folder, then scan again.`);
  }
  // The file holds the entries under `entries`, next to the targets and the things left out on purpose.
  const file = readJson(listFile);
  const raw = isRecord(file) ? file['entries'] : file;
  if (!Array.isArray(raw)) throw new PresetError(`${SHARED_LIST} is not a list.`);
  const list: SharedEntry[] = [];
  for (const entry of raw as readonly unknown[]) {
    if (isRecord(entry) && typeof entry['name'] === 'string') {
      const holds = Array.isArray(entry['holds']) ? (entry['holds'] as readonly unknown[]).filter((name): name is string => typeof name === 'string') : [];
      list.push({ name: entry['name'], purpose: typeof entry['purpose'] === 'string' ? entry['purpose'] : '', level: typeof entry['level'] === 'string' ? entry['level'] : 'atom', ...(holds.length === 0 ? {} : { holds }) });
    }
  }
  return list;
}

/** The default brand's settings, so a typed-in colour can be matched to the nearest one. */
export function readSettings(definition: string | null, cwd: string): Record<string, string> {
  const tokensFile = findGenerated(TOKENS, definition, cwd);
  if (tokensFile === null) return {};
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

/**
 * The optional settings the default brand's file does not set itself, so each holds only the product's default. A typed-in
 * colour equally near one of these and a setting the brand chose is pointed at the brand's own.
 */
export function readDefaults(definition: string | null, cwd: string): string[] {
  if (definition === null) return [];
  const brands = resolve(cwd, definition, 'brands');
  const optionalFile = join(brands, 'optional.json');
  const base = onBase(definition, cwd);
  const own = existsSync(optionalFile) ? readJson(optionalFile) : undefined;
  const optional = { ...(base ? (baseOptional as Record<string, unknown>) : {}), ...(isRecord(own) ? own : {}) };
  if (Object.keys(optional).length === 0) return [];
  let brand: string | undefined;
  const manifestFile = resolve(cwd, definition, 'inregister.json');
  if (existsSync(manifestFile)) {
    const manifest = readJson(manifestFile);
    if (isRecord(manifest) && typeof manifest['defaultBrand'] === 'string') brand = manifest['defaultBrand'];
  }
  brand ??= existsSync(brands) ? readdirSync(brands).filter(file => file.endsWith('.css') && file !== 'shared.css').sort()[0]?.slice(0, -'.css'.length) : undefined;
  // The brand's own file, and the settings every brand shares.
  const files = [...(brand === undefined ? [] : [`${brand}.css`]), 'shared.css'].map(file => join(brands, file)).filter(file => existsSync(file));
  const set = new Set([...(base ? [baseShared] : []), ...files.map(file => readFileSync(file, 'utf8'))].flatMap(cssNames));
  return Object.keys(optional).filter(name => !set.has(name));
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
    defaults: readDefaults(context.definition, context.cwd),
    calls: readCalls(context.definition, context.cwd),
    brandSettings: readBrandSettings(context.definition, context.cwd),
    pieces: readPieces(context.definition, context.cwd),
    parts: readParts(context.definition, context.cwd),
    locked: readLocks(context.definition, context.cwd),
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
