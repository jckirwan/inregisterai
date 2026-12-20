/**
 * The scanner's settings: what "shared" means in the codebase being scanned, where its API layer and colour tokens live,
 * and which files to read. A codebase writes them in `drift-scan.config.json`. A preset fills in the rest.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import type { KnownCall, SharedEntry } from './types.ts';

export const CONFIG_FILE = 'drift-scan.config.json';

export type Messages = 'inregister' | 'generic';
export type Role =
  | 'button' | 'text-field' | 'heading' | 'card'
  | 'select' | 'text-area' | 'checkbox' | 'radio' | 'slider' | 'file-field' | 'colour-field' | 'date-field' | 'time-field';
export const ROLES: readonly Role[] = [
  'button', 'text-field', 'heading', 'card',
  'select', 'text-area', 'checkbox', 'radio', 'slider', 'file-field', 'colour-field', 'date-field', 'time-field',
];

export const DEFAULT_WORD_ATTRIBUTES: readonly string[] = ['placeholder', 'title', 'alt', 'aria-label', 'aria-placeholder', 'label'];

/** One component package whose exports are shared. */
export interface PackageExports {
  readonly entry: string;
  readonly importPath: string;
  readonly composites?: string;
}

/** Every rule the scan follows, with nothing left to look up. */
export interface ResolvedConfig {
  readonly preset: string;
  readonly messages: Messages;
  /** `all`: a composite is suggested only when every word of its name matches. `half`: half the words are enough. */
  readonly compositeMatch: 'all' | 'half';
  /** What a folder is for the counts and the ratchet: a whole number of leading folders, or a glob such as `apps/plugins/*`. */
  readonly groupBy: string;
  /** Patterns relative to the scanned folder. */
  readonly include: readonly string[];
  readonly exclude: readonly string[];
  /** File names a generator stamps into every package. They are read but left out of likely copies. */
  readonly scaffolds: readonly string[];
  /** A file whose first 200 characters hold one of these is skipped and not counted. */
  readonly skipMarks: readonly string[];
  readonly shared: {
    readonly list: readonly SharedEntry[];
    readonly packageExports: readonly PackageExports[];
    /** Module specifiers, with `*` and a leading `!` to leave one out. */
    readonly importSources: readonly string[];
    /** PascalCase prefixes, such as `Ir` in `IrButton`. */
    readonly tagPrefixes: readonly string[];
    /** A custom element prefix, such as `ir-` in `<ir-button>`. */
    readonly customElementPrefix: string | null;
    /** When true, every element with the custom element prefix counts as shared, listed or not. A preset sets it. */
    readonly anyCustomElement: boolean;
    readonly rendererTags: readonly string[];
    /** Function names whose every call counts as one shared use, such as `mountApp`. */
    readonly rendererCalls: readonly string[];
    readonly roles: Readonly<Partial<Record<Role, string>>>;
  };
  readonly contract: {
    /** A file holding one of these is the API layer. */
    readonly markers: readonly string[];
    readonly calls: readonly KnownCall[];
    /** Address patterns that are never reported. */
    readonly allowCalls: readonly string[];
  };
  readonly tokens: {
    /** Colour settings by name, for example `{ "--color-action": "#2447F9" }`. */
    readonly settings: Readonly<Record<string, string>>;
    readonly css: readonly string[];
    readonly maxDistance: number;
    /**
     * Settings that hold only a default, which the brand files do not set themselves. When two settings are equally near a
     * typed-in colour, one the brand files set wins over one of these. A preset sets them.
     */
    readonly defaults: readonly string[];
    /** Absolute folders where no colour is reported, such as a definition's brand files. A preset sets them. */
    readonly skip: readonly string[];
  };
  /** Attributes whose text is read as words on screen. */
  readonly words: {
    readonly attributes: readonly string[];
    /** Function names whose result is already translated, such as `word`. Text inside such a call is not typed-in words. */
    readonly translatedCalls: readonly string[];
  };
  readonly copies: {
    readonly threshold: number;
    readonly minWords: number;
    readonly maxShingleUnits: number;
    readonly sameFolderOnly: boolean;
    /** Absolute folders left out of likely copies, such as a definition's registered blocks. A preset sets them. */
    readonly skip: readonly string[];
  };
  readonly overrides: OverridesConfig;
}

/** One host rule kept on purpose. It names a selector, a file, or both, and always says why. */
export interface AllowRule {
  /** A selector as written in the host's code, or a setting name. Whitespace does not matter. */
  readonly selector?: string;
  /** A file pattern from the scanned folder, with `*`, `**` and `?`. */
  readonly file?: string;
  readonly reason: string;
}

/** What counts as host code restyling the shared pieces from outside. A preset fills the names in. */
export interface OverridesConfig {
  /** A custom element prefix, such as `ir-`. A host rule that targets an element with it is an override. */
  readonly elementPrefix: string | null;
  /** Class prefixes, such as `ir-` and `ir:`. A host rule that targets a class with one is an override. */
  readonly classPrefixes: readonly string[];
  /** Brand settings by name, such as `--tap-min`. A host rule that sets one is an override. */
  readonly settings: readonly string[];
  /** Files left out of the check, such as the shared system's own written-out files. Patterns from the scanned folder. */
  readonly skip: readonly string[];
  /** Host rules kept on purpose, each with a reason. They are counted as allowed, not as drift. */
  readonly allow: readonly AllowRule[];
  /** For each shared piece, the settings of its use that can be changed, each with the steps it takes. A preset sets it. */
  readonly pieces: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
  /** A CSS property or a brand setting, and the setting of a use that does the same job. A preset sets it. */
  readonly useSettings: Readonly<Record<string, string>>;
  /**
   * For a shared piece that draws another piece itself, which a page cannot reach: the setting of the outer piece that sets
   * a setting of the inner one, by outer piece, inner piece and inner setting, such as dialog, close-button, tap: closetap.
   * A rule that reaches the inner piece through the outer one is then told to use that setting. A preset sets it.
   */
  readonly parts: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>>;
  /**
   * Settings of a shared piece its owner locked, each with the reason, by piece and then the setting named in `parts`, such as
   * size-picker, choice.tap: "Our forms keep one control height." A rule that reaches the inner piece through a locked setting
   * is told it is locked and why, not to set it. A preset sets it.
   */
  readonly locked: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/** A settings file as written. Every key may be left out. */
export interface RawConfig {
  readonly preset?: string;
  readonly messages?: Messages;
  readonly compositeMatch?: 'all' | 'half';
  readonly groupBy?: string;
  readonly include?: readonly string[];
  readonly exclude?: readonly string[];
  readonly scaffolds?: readonly string[];
  readonly skipMarks?: readonly string[];
  readonly shared?: {
    readonly list?: string | readonly SharedEntry[];
    readonly packageExports?: readonly PackageExports[];
    readonly importSources?: readonly string[];
    readonly tagPrefixes?: readonly string[];
    readonly customElementPrefix?: string | null;
    readonly rendererTags?: readonly string[];
    readonly rendererCalls?: readonly string[];
    readonly roles?: Readonly<Partial<Record<Role, string>>>;
  };
  readonly contract?: { readonly markers?: readonly string[]; readonly calls?: string | readonly KnownCall[]; readonly allowCalls?: readonly string[] };
  readonly tokens?: { readonly css?: readonly string[]; readonly maxDistance?: number };
  readonly words?: { readonly attributes?: readonly string[]; readonly translatedCalls?: readonly string[] };
  readonly copies?: { readonly threshold?: number; readonly minWords?: number; readonly maxShingleUnits?: number; readonly sameFolderOnly?: boolean };
  readonly overrides?: {
    readonly elementPrefix?: string | null;
    readonly classPrefixes?: readonly string[];
    readonly settings?: readonly string[];
    readonly skip?: readonly string[];
    readonly allow?: readonly AllowRule[];
  };
}

/** A settings problem. The message names the key and says what was expected. */
export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

/** The rules when nothing is set. Presets and settings files are laid over these. */
export const EMPTY_CONFIG: ResolvedConfig = {
  preset: 'generic-react',
  messages: 'generic',
  compositeMatch: 'all',
  groupBy: '1',
  include: [],
  exclude: [],
  scaffolds: [],
  skipMarks: [],
  shared: { list: [], packageExports: [], importSources: [], tagPrefixes: [], customElementPrefix: null, anyCustomElement: false, rendererTags: [], rendererCalls: [], roles: {} },
  contract: { markers: [], calls: [], allowCalls: [] },
  tokens: { settings: {}, css: [], maxDistance: 25, skip: [], defaults: [] },
  words: { attributes: DEFAULT_WORD_ATTRIBUTES, translatedCalls: [] },
  copies: { threshold: 0.35, minWords: 60, maxShingleUnits: 40, sameFolderOnly: false, skip: [] },
  overrides: { elementPrefix: null, classPrefixes: [], settings: [], skip: [], allow: [], pieces: {}, useSettings: {}, parts: {}, locked: {} },
};

// ---- checking a settings file -------------------------------------------------------------------------------

type Shape =
  | 'string'
  | 'number'
  | 'strings'
  | 'nullableString'
  | 'boolean'
  | { readonly oneOf: readonly string[] }
  | { readonly object: Readonly<Record<string, Shape>> }
  | { readonly list: Readonly<Record<string, Shape>>; readonly optional?: readonly string[] }
  | { readonly fileOrList: Readonly<Record<string, Shape>>; readonly optional?: readonly string[] }
  | { readonly roles: true };

const ENTRY: Readonly<Record<string, Shape>> = { name: 'string', purpose: 'string', level: 'string', importPath: 'string' };
const CALL: Readonly<Record<string, Shape>> = { name: 'string', method: 'string', path: 'string', hook: 'string' };

const SCHEMA: Readonly<Record<string, Shape>> = {
  preset: 'string',
  messages: { oneOf: ['inregister', 'generic'] },
  compositeMatch: { oneOf: ['all', 'half'] },
  groupBy: 'string',
  include: 'strings',
  exclude: 'strings',
  scaffolds: 'strings',
  skipMarks: 'strings',
  shared: {
    object: {
      list: { fileOrList: ENTRY, optional: ['purpose', 'level', 'importPath'] },
      packageExports: { list: { entry: 'string', importPath: 'string', composites: 'string' }, optional: ['composites'] },
      importSources: 'strings',
      tagPrefixes: 'strings',
      customElementPrefix: 'nullableString',
      rendererTags: 'strings',
      rendererCalls: 'strings',
      roles: { roles: true },
    },
  },
  contract: { object: { markers: 'strings', calls: { fileOrList: CALL, optional: ['hook'] }, allowCalls: 'strings' } },
  tokens: { object: { css: 'strings', maxDistance: 'number' } },
  words: { object: { attributes: 'strings', translatedCalls: 'strings' } },
  copies: { object: { threshold: 'number', minWords: 'number', maxShingleUnits: 'number', sameFolderOnly: 'boolean' } },
  overrides: {
    object: {
      elementPrefix: 'nullableString',
      classPrefixes: 'strings',
      settings: 'strings',
      skip: 'strings',
      allow: { list: { selector: 'string', file: 'string', reason: 'string' }, optional: ['selector', 'file'] },
    },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkFields(value: unknown, fields: Readonly<Record<string, Shape>>, optional: readonly string[], where: string, source: string): void {
  if (!isRecord(value)) throw new ConfigError(`${source}: ${where} must be an object.`);
  for (const [key, inner] of Object.entries(value)) {
    const shape = fields[key];
    if (shape === undefined) throw new ConfigError(`${source}: ${where}.${key} is not a setting. The settings here are: ${Object.keys(fields).join(', ')}.`);
    checkShape(inner, shape, `${where}.${key}`, source);
  }
  for (const key of Object.keys(fields)) {
    if (!optional.includes(key) && !(key in value)) throw new ConfigError(`${source}: ${where} needs ${key}.`);
  }
}

function checkShape(value: unknown, shape: Shape, where: string, source: string): void {
  if (shape === 'string') {
    if (typeof value !== 'string') throw new ConfigError(`${source}: ${where} must be text.`);
  } else if (shape === 'nullableString') {
    if (value !== null && typeof value !== 'string') throw new ConfigError(`${source}: ${where} must be text or null.`);
  } else if (shape === 'boolean') {
    if (typeof value !== 'boolean') throw new ConfigError(`${source}: ${where} must be true or false.`);
  } else if (shape === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new ConfigError(`${source}: ${where} must be a number.`);
  } else if (shape === 'strings') {
    if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) throw new ConfigError(`${source}: ${where} must be a list of text.`);
  } else if ('oneOf' in shape) {
    if (typeof value !== 'string' || !shape.oneOf.includes(value)) throw new ConfigError(`${source}: ${where} must be one of: ${shape.oneOf.join(', ')}.`);
  } else if ('object' in shape) {
    if (!isRecord(value)) throw new ConfigError(`${source}: ${where} must be an object.`);
    for (const [key, inner] of Object.entries(value)) {
      const field = shape.object[key];
      if (field === undefined) throw new ConfigError(`${source}: ${where}.${key} is not a setting. The settings here are: ${Object.keys(shape.object).join(', ')}.`);
      checkShape(inner, field, `${where}.${key}`, source);
    }
  } else if ('roles' in shape) {
    if (!isRecord(value)) throw new ConfigError(`${source}: ${where} must be an object.`);
    for (const [key, inner] of Object.entries(value)) {
      if (!(ROLES as readonly string[]).includes(key)) throw new ConfigError(`${source}: ${where}.${key} is not a role. The roles are: ${ROLES.join(', ')}.`);
      if (typeof inner !== 'string') throw new ConfigError(`${source}: ${where}.${key} must be text.`);
    }
  } else {
    const fields = 'list' in shape ? shape.list : shape.fileOrList;
    if ('fileOrList' in shape && typeof value === 'string') return;
    if (!Array.isArray(value)) throw new ConfigError(`${source}: ${where} must be a list${'fileOrList' in shape ? ' or the path of a JSON file holding one' : ''}.`);
    value.forEach((item: unknown, index) => checkFields(item, fields, shape.optional ?? [], `${where}[${index}]`, source));
  }
}

/** Reads a settings file and checks every key. Throws a ConfigError that names the problem. */
export function parseConfigFile(file: string): RawConfig {
  if (!existsSync(file)) throw new ConfigError(`There is no settings file at ${file}.`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown;
  } catch (problem) {
    throw new ConfigError(`${file} is not valid JSON: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
  if (!isRecord(parsed)) throw new ConfigError(`${file} must hold one JSON object.`);
  for (const [key, value] of Object.entries(parsed)) {
    const shape = SCHEMA[key];
    if (shape === undefined) throw new ConfigError(`${file}: ${key} is not a setting. The settings are: ${Object.keys(SCHEMA).join(', ')}.`);
    checkShape(value, shape, key, file);
  }
  const allow = isRecord(parsed['overrides']) ? parsed['overrides']['allow'] : undefined;
  if (Array.isArray(allow)) {
    (allow as readonly Record<string, unknown>[]).forEach((entry, index) => {
      const where = `overrides.allow[${index}]`;
      if (typeof entry['reason'] !== 'string' || entry['reason'].trim() === '') throw new ConfigError(`${file}: ${where} needs a reason, in a sentence, so the next writer knows why it is kept.`);
      if (entry['selector'] === undefined && entry['file'] === undefined) throw new ConfigError(`${file}: ${where} needs a selector, a file, or both, to say what is kept.`);
    });
  }
  return parsed as RawConfig;
}

// ---- laying settings over a preset -------------------------------------------------------------------------

function readListFile<T>(path: string, configDir: string, fields: Readonly<Record<string, Shape>>, optional: readonly string[], key: string): T[] {
  const file = isAbsolute(path) ? path : resolve(configDir, path);
  if (!existsSync(file)) throw new ConfigError(`${key} names ${path}, but there is no file at ${file}.`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown;
  } catch (problem) {
    throw new ConfigError(`${file} is not valid JSON: ${problem instanceof Error ? problem.message : String(problem)}`);
  }
  // A shared list written out by a generator may hold its entries under `entries`.
  const list = isRecord(parsed) && Array.isArray(parsed['entries']) ? parsed['entries'] : parsed;
  checkShape(list, { list: fields, optional }, key, file);
  return list as T[];
}

function fromConfigDir(paths: readonly string[], configDir: string): string[] {
  return paths.map(path => (isAbsolute(path) ? path : resolve(configDir, path)));
}

/** Lays a settings file over a base. Lists replace lists, and paths in the file are read from the file's folder. */
export function overlay(base: ResolvedConfig, raw: RawConfig, configDir: string): ResolvedConfig {
  const shared = raw.shared ?? {};
  const contract = raw.contract ?? {};
  const list =
    shared.list === undefined
      ? base.shared.list
      : typeof shared.list === 'string'
        ? readListFile<SharedEntry>(shared.list, configDir, ENTRY, ['purpose', 'level', 'importPath'], 'shared.list')
        : shared.list;
  const calls =
    contract.calls === undefined
      ? base.contract.calls
      : typeof contract.calls === 'string'
        ? readListFile<KnownCall>(contract.calls, configDir, CALL, ['hook'], 'contract.calls')
        : contract.calls;
  return {
    preset: base.preset,
    messages: raw.messages ?? base.messages,
    compositeMatch: raw.compositeMatch ?? base.compositeMatch,
    groupBy: raw.groupBy ?? base.groupBy,
    include: raw.include ?? base.include,
    exclude: raw.exclude ?? base.exclude,
    scaffolds: raw.scaffolds ?? base.scaffolds,
    skipMarks: raw.skipMarks ?? base.skipMarks,
    shared: {
      list: list.map(entry => ({ ...entry, purpose: entry.purpose ?? '', level: entry.level ?? 'atom' })),
      packageExports:
        shared.packageExports === undefined
          ? base.shared.packageExports
          : shared.packageExports.map(item => ({
              ...item,
              entry: resolve(configDir, item.entry),
              ...(item.composites === undefined ? {} : { composites: resolve(configDir, item.composites) }),
            })),
      importSources: shared.importSources ?? base.shared.importSources,
      tagPrefixes: shared.tagPrefixes ?? base.shared.tagPrefixes,
      customElementPrefix: shared.customElementPrefix === undefined ? base.shared.customElementPrefix : shared.customElementPrefix,
      anyCustomElement: base.shared.anyCustomElement,
      rendererTags: shared.rendererTags ?? base.shared.rendererTags,
      rendererCalls: shared.rendererCalls ?? base.shared.rendererCalls,
      roles: { ...base.shared.roles, ...shared.roles },
    },
    contract: {
      markers: contract.markers ?? base.contract.markers,
      calls,
      allowCalls: contract.allowCalls ?? base.contract.allowCalls,
    },
    tokens: {
      settings: base.tokens.settings,
      css: raw.tokens?.css === undefined ? base.tokens.css : fromConfigDir(raw.tokens.css, configDir),
      maxDistance: raw.tokens?.maxDistance ?? base.tokens.maxDistance,
      skip: base.tokens.skip,
      defaults: base.tokens.defaults,
    },
    words: {
      attributes: raw.words?.attributes ?? base.words.attributes,
      translatedCalls: raw.words?.translatedCalls ?? base.words.translatedCalls,
    },
    copies: { ...base.copies, ...raw.copies },
    overrides: {
      elementPrefix: raw.overrides?.elementPrefix === undefined ? base.overrides.elementPrefix : raw.overrides.elementPrefix,
      classPrefixes: raw.overrides?.classPrefixes ?? base.overrides.classPrefixes,
      settings: raw.overrides?.settings ?? base.overrides.settings,
      skip: raw.overrides?.skip ?? base.overrides.skip,
      allow: raw.overrides?.allow ?? base.overrides.allow,
      pieces: base.overrides.pieces,
      useSettings: base.overrides.useSettings,
      parts: base.overrides.parts,
      locked: base.overrides.locked,
    },
  };
}

// ---- finding and loading -----------------------------------------------------------------------------------


/** What the command line knows that a settings file may need. */
export interface LoadContext {
  /** The definition folder, for a preset that reads one. */
  readonly definition: string | null;
  readonly cwd: string;
}

/** Builds a preset by name or path. `inregister` is code, because it reads the definition's own files. */
export type PresetBuilder = (context: LoadContext) => ResolvedConfig;

const builders = new Map<string, PresetBuilder>();

/**
 * The preset for a React app with one component package and RTK Query or `fetch`. It is held here, not read
 * from a file, so the scanner works the same when it is bundled for npm.
 */
export const GENERIC_REACT: RawConfig = {
  messages: 'generic',
  compositeMatch: 'all',
  contract: { markers: ['.injectEndpoints(', '.enhanceEndpoints(', 'createApi('] },
};
builders.set('generic-react', context => ({ ...overlay(EMPTY_CONFIG, GENERIC_REACT, context.cwd), preset: 'generic-react' }));

/** Lets a preset written in code be used by name. */
export function registerPreset(name: string, build: PresetBuilder): void {
  builders.set(name, build);
}

function presetBase(name: string, fromDir: string, context: LoadContext, seen: readonly string[]): ResolvedConfig {
  const build = builders.get(name);
  if (build !== undefined) return build(context);
  if (!name.endsWith('.json')) {
    throw new ConfigError(`There is no preset called ${name}. The presets are: ${[...builders.keys()].join(', ')}, or the path of a preset JSON file.`);
  }
  const file = resolve(fromDir, name);
  if (seen.includes(file)) throw new ConfigError(`The preset ${file} names itself, through ${seen.join(' then ')}.`);
  return resolveFile(file, context, [...seen, file]);
}

function resolveFile(file: string, context: LoadContext, seen: readonly string[]): ResolvedConfig {
  const raw = parseConfigFile(file);
  const dir = dirname(file);
  const base = presetBase(raw.preset ?? 'generic-react', dir, context, seen);
  const resolved = overlay(base, raw, dir);
  return { ...resolved, preset: raw.preset ?? base.preset };
}

/**
 * Loads the settings. With a file, its preset (generic-react when it names none) is laid under it.
 * With no file, the named preset is used as it is.
 */
export function loadConfig(file: string | null, context: LoadContext, preset?: string): ResolvedConfig {
  if (file === null) return presetBase(preset ?? 'generic-react', context.cwd, context, []);
  const raw = parseConfigFile(file);
  const dir = dirname(file);
  const name = preset ?? raw.preset ?? 'generic-react';
  const base = presetBase(name, dir, context, [resolve(file)]);
  return { ...overlay(base, raw, dir), preset: name };
}

/** `drift-scan.config.json` in the scanned folder, then in the current folder. */
export function findConfigFile(scanned: string, cwd: string): string | null {
  for (const folder of [scanned, cwd]) {
    const file = join(folder, CONFIG_FILE);
    if (existsSync(file)) return file;
  }
  return null;
}
