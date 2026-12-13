/**
 * Writes a draft definition holding one brand built from a capture, runs the check on it, and takes back any
 * measured value the check refuses. The check is the only rulebook: nothing here knows a floor or a code.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { check } from '../../../check/src/index.ts';
import type { Problem } from '../../../check/src/index.ts';
import { loadDefinition, parseTokens, resolveToken } from '../../../definition/src/index.ts';
import { libraryFolder } from '../project.ts';
import { firstFamilyOf, fitBrand } from './fit.ts';
import type { FontDraft, How, Setting } from './fit.ts';
import { distance, hex, hsl, pxOf } from './styles.ts';
import type { StylesFile, Value } from './styles.ts';

/** The repository's own sample definition: the base brands a draft starts from when no other is named. */
export const SAMPLE_DEFINITION = resolve(import.meta.dir, '..', '..', '..', '..', 'definition');

export interface Reverted {
  readonly name: string;
  /** The value that was measured, and refused. */
  readonly value: string;
  /** What it went back to: the base brand's value, or the setting's default when it is optional. */
  readonly now: string;
  readonly problem: string;
}

export interface Unmatched {
  readonly category: string;
  readonly value: string;
  readonly count: number;
  readonly examples: readonly string[];
  /** The setting with the nearest colour, when one is close. */
  readonly near?: string;
}

export interface BrandDraft {
  readonly out: string;
  readonly baseBrand: string;
  readonly base: string;
  readonly library?: string;
  readonly settings: readonly Setting[];
  readonly reverted: readonly Reverted[];
  readonly fonts: readonly FontDraft[];
  readonly problems: readonly Problem[];
  readonly unmatched: readonly Unmatched[];
  readonly notes: readonly string[];
}

export interface BrandDraftOptions {
  readonly out: string;
  readonly styles: StylesFile;
  readonly fontsLoaded: ReadonlySet<string>;
  /** A definition folder whose brands a draft may start from. Default: the repository's sample definition. */
  readonly base?: string;
  /** A released library to build the draft on: a release folder, or its `library/` folder. */
  readonly libraryRelease?: string;
  readonly name?: string;
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
function write(file: string, text: string): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** The settings the check must not give up first: the colours every other one is measured against. */
const CENTRAL = ['--color-surface', '--color-text', '--font-body', '--text-body', '--color-action'];

function surfaceOf(styles: StylesFile): string {
  const page = [...styles.colours.background].filter(v => (v.in.page ?? 0) > 0).sort((a, b) => (b.in.page ?? 0) - (a.in.page ?? 0))[0];
  return page?.value ?? '#ffffff';
}

/** The base brand whose page colour is nearest in lightness to the site's, so a dark site starts from a dark brand. */
function pickBase(base: string, surface: string): { id: string; tokens: Record<string, string>; optional: Set<string> } {
  const definition = loadDefinition(base);
  const light = hsl(surface)?.lightness ?? 1;
  const ids = [...definition.manifest.brands];
  const lightness = (id: string): number => {
    const value = resolveToken('--color-surface', definition.brands[id] ?? {}, definition.sharedTokens);
    return value === undefined ? 1 : (hsl(value)?.lightness ?? 1);
  };
  const id = ids.sort((a, b) => Math.abs(lightness(a) - light) - Math.abs(lightness(b) - light))[0];
  if (id === undefined) throw new Error(`The base definition at ${base} has no brands.`);
  const tokens = parseTokens(readFileSync(join(base, 'brands', `${id}.css`), 'utf8')).tokens;
  return { id, tokens, optional: new Set(Object.keys(definition.optionalSettings)) };
}

const GROUPS: readonly [How, string][] = [
  ['measured', 'Measured on the site.'],
  ['follows', 'Follow another setting.'],
  ['base', 'Not seen on the site: the base brand\'s values. Set each one by eye.'],
];

function brandCss(settings: ReadonlyMap<string, Setting>, palette: Readonly<Record<string, string>>, baseId: string, url: string): string {
  const lines = [`/* A brand drafted from a capture of ${url.replace(/\*\//g, '')}. See capture.md for where each value came from. */`, ''];
  const used = new Set<string>();
  const walk = (value: string): void => {
    for (const m of value.matchAll(/var\(\s*(--palette-[\w-]+)\s*\)/g)) {
      const name = m[1] as string;
      if (used.has(name)) continue;
      used.add(name);
      walk(palette[name] ?? '');
    }
  };
  for (const s of settings.values()) walk(s.value);
  if (used.size > 0) {
    lines.push(`/* Raw values from base brand "${baseId}", still named below. */`);
    for (const name of [...used].sort()) lines.push(`${name}: ${palette[name]};`);
    lines.push('');
  }
  for (const [how, title] of GROUPS) {
    const group = [...settings.values()].filter(s => s.how === how).sort((a, b) => a.name.localeCompare(b.name));
    if (group.length === 0) continue;
    lines.push(`/* ${title} */`);
    for (const s of group) lines.push(`${s.name}: ${s.value};`);
    lines.push('');
  }
  return lines.join('\n');
}

function fontJson(font: FontDraft): unknown {
  return {
    name: font.name,
    kind: 'font',
    family: font.family,
    fallback: font.fallback,
    licence: 'Not known yet. The site loads this font itself; name its licence before release.',
    loaded: 'site',
  };
}

/** Writes the draft, checks it, and takes back what the check refuses until it passes or nothing is left to take back. */
export function writeBrandDraft(options: BrandDraftOptions): BrandDraft {
  const out = resolve(options.out);
  const base = resolve(options.base ?? SAMPLE_DEFINITION);
  const library = options.libraryRelease === undefined ? undefined : libraryFolder(options.libraryRelease);
  const surface = surfaceOf(options.styles);
  const picked = pickBase(base, surface);
  if (library !== undefined) {
    const libOptional = JSON.parse(readFileSync(join(library, 'brands', 'optional.json'), 'utf8')) as Record<string, unknown>;
    for (const name of Object.keys(libOptional)) picked.optional.add(name);
  }
  const palette = Object.fromEntries(Object.entries(picked.tokens).filter(([n]) => n.startsWith('--palette-')));
  const fit = fitBrand(options.styles, picked, options.fontsLoaded);
  const settings = new Map(fit.settings);

  rmSync(out, { recursive: true, force: true });
  write(
    join(out, 'inregister.json'),
    json({
      name: options.name ?? 'Draft from a capture',
      brands: ['draft'],
      defaultBrand: 'draft',
      brandNames: { draft: 'Draft' },
      languages: ['en'],
      defaultLanguage: 'en',
      rightToLeft: [],
      targets: ['web'],
      ...(library === undefined ? {} : { library: relative(out, library) }),
    }),
  );
  write(join(out, 'words', 'en.json'), json({}));
  for (const folder of ['blocks', 'compositions', 'pages', 'brands']) mkdirSync(join(out, folder), { recursive: true });
  if (library === undefined) {
    // With no library, the base definition's shared settings, floors, defaults and scales come along, so the check holds the draft to them.
    for (const file of ['shared.css', 'floors.json', 'optional.json', 'scales.json']) {
      const from = join(base, 'brands', file);
      if (existsSync(from)) copyFileSync(from, join(out, 'brands', file));
    }
  }

  const writeFonts = (): FontDraft[] => {
    rmSync(join(out, 'assets'), { recursive: true, force: true });
    const families = new Set([...settings.values()].filter(s => s.name.startsWith('--font-') && s.how === 'measured').map(s => firstFamilyOf(s.value)));
    const fonts = fit.fonts.filter(f => families.has(f.family));
    for (const f of fonts) if (f.loadedBySite && f.refused === undefined) write(join(out, 'assets', `${f.name}.json`), json(fontJson(f)));
    return fonts;
  };

  const reverted: Reverted[] = [];
  let fonts = writeFonts();
  let problems: Problem[] = [];
  for (let round = 0; round < 120; round++) {
    write(join(out, 'brands', 'draft.css'), brandCss(settings, palette, picked.id, options.styles.url));
    fonts = writeFonts();
    problems = check(loadDefinition(out));
    const errors = problems.filter(p => p.severity === 'error');
    if (errors.length === 0) break;
    let changed = false;
    for (const problem of errors) {
      const named = [...new Set(`${problem.where} ${problem.message}`.match(/--[\w-]+/g) ?? [])];
      const own = named.map(n => settings.get(n)).filter((s): s is Setting => s !== undefined && s.how !== 'base');
      const target = own.find(s => s.how === 'follows') ?? own.sort((a, b) => CENTRAL.indexOf(a.name) - CENTRAL.indexOf(b.name)).find(s => !CENTRAL.includes(s.name)) ?? own[own.length - 1];
      if (target === undefined) continue;
      const fallback = picked.tokens[target.name];
      if (fallback !== undefined && !picked.optional.has(target.name)) settings.set(target.name, { name: target.name, value: fallback, how: 'base', from: `the site's value was refused by the check; the base brand's value` });
      else settings.delete(target.name);
      reverted.push({ name: target.name, value: target.value, now: fallback !== undefined && !picked.optional.has(target.name) ? fallback : 'its default', problem: `${problem.message}${problem.fix === undefined ? '' : ` ${problem.fix}`}` });
      changed = true;
      break;
    }
    if (!changed) break;
  }

  const definition = loadDefinition(out);
  const brand = definition.brands.draft ?? {};
  const resolved = new Map<string, string>();
  for (const name of Object.keys(brand)) {
    const value = resolveToken(name, brand, definition.sharedTokens);
    if (value !== undefined) resolved.set(name, value);
  }
  for (const name of Object.keys(definition.sharedTokens)) {
    const value = resolveToken(name, {}, definition.sharedTokens);
    if (value !== undefined && !resolved.has(name)) resolved.set(name, value);
  }
  return {
    out,
    baseBrand: picked.id,
    base,
    ...(library === undefined ? {} : { library }),
    settings: [...settings.values()].sort((a, b) => a.name.localeCompare(b.name)),
    reverted,
    fonts,
    problems,
    unmatched: unmatchedValues(options.styles, resolved),
    notes: fit.notes,
  };
}

const MATCH: readonly { category: string; values: (s: StylesFile) => readonly Value[]; settings: RegExp; kind: 'colour' | 'length' | 'text' | 'family' | 'em' }[] = [
  { category: 'text colour', values: s => s.colours.text, settings: /./, kind: 'colour' },
  { category: 'background colour', values: s => s.colours.background, settings: /./, kind: 'colour' },
  { category: 'border colour', values: s => s.colours.border, settings: /./, kind: 'colour' },
  { category: 'font family', values: s => s.type.families, settings: /^--font-(body|heading|display|code)$/, kind: 'family' },
  { category: 'font size', values: s => s.type.sizes, settings: /^--(text-[\w-]+|heading-size|display-size|button-size)$/, kind: 'length' },
  { category: 'line height', values: s => s.type.lineHeights.filter(v => v.value !== 'normal'), settings: /^--leading-/, kind: 'text' },
  { category: 'letter spacing', values: s => s.type.letterSpacing, settings: /^--(tracking-[\w-]+|heading-tracking|button-tracking)$/, kind: 'em' },
  { category: 'font weight', values: s => s.type.weights, settings: /^--(weight-[\w-]+|heading-weight|button-weight)$/, kind: 'text' },
  { category: 'text transform', values: s => s.type.transforms.filter(v => v.value !== 'none'), settings: /^--(heading-case|button-case|heading-\d-case)$/, kind: 'text' },
  { category: 'space', values: s => [...s.space.padding, ...s.space.gap, ...s.space.margin], settings: /^--space-/, kind: 'length' },
  { category: 'corner radius', values: s => s.radius.values, settings: /^--radius-/, kind: 'length' },
  { category: 'shadow', values: s => s.shadows, settings: /shadow/, kind: 'text' },
  { category: 'border width', values: s => [...s.borderWidths.all, ...s.borderWidths.top], settings: /border-width|top-width|rule-width/, kind: 'length' },
  { category: 'control height', values: s => s.controlHeights, settings: /^--(tap-min|control-height[\w-]*|row-height)$/, kind: 'length' },
  { category: 'max width', values: s => s.maxWidths, settings: /^--(panel-[\w-]+|sidebar-width|drawer-width|overlay-width-max|menu-width-min|term-width)$/, kind: 'length' },
];

/** Every value the capture read that no setting of the draft holds, most used first. */
export function unmatchedValues(styles: StylesFile, resolved: ReadonlyMap<string, string>): Unmatched[] {
  const out: Unmatched[] = [];
  const merged = new Map<string, Value & { category: string }>();
  for (const m of MATCH) {
    const held = [...resolved].filter(([name]) => m.settings.test(name)).map(([, v]) => v);
    const norm = (v: string): string | undefined => {
      if (m.kind === 'colour') return hex(v);
      if (m.kind === 'length') {
        const px = pxOf(v);
        return px === undefined ? undefined : String(Math.round(px * 100) / 100);
      }
      if (m.kind === 'family') return firstFamilyOf(v).toLowerCase();
      if (m.kind === 'em') return String(Number.parseFloat(v === '0' ? '0' : v) || 0);
      return v.trim().replace(/\s+/g, ' ').toLowerCase();
    };
    const have = new Set(held.map(norm).filter((v): v is string => v !== undefined));
    for (const v of m.values(styles)) {
      const n = norm(v.value);
      if (n !== undefined && have.has(n)) continue;
      // Colours read as text, fill and edge are one list, so a colour with no setting is listed once.
      const key = m.kind === 'colour' ? `colour\u0000${v.value}` : `${m.category}\u0000${v.value}`;
      const at = merged.get(key);
      const category = m.kind === 'colour' ? 'colour' : m.category;
      if (at === undefined) merged.set(key, { ...v, category });
      else merged.set(key, { ...at, count: at.count + v.count, examples: [...new Set([...at.examples, ...v.examples])].slice(0, 3) });
    }
  }
  for (const v of merged.values()) {
    let near: string | undefined;
    if (v.category === 'colour') {
      const close = [...resolved]
        .map(([name, value]) => ({ name, d: distance(value, v.value) }))
        .filter((x): x is { name: string; d: number } => x.d !== undefined && x.d <= 24)
        .sort((a, b) => a.d - b.d)[0];
      if (close !== undefined) near = close.name;
    }
    out.push({ category: v.category, value: v.value, count: v.count, examples: v.examples, ...(near === undefined ? {} : { near }) });
  }
  return out.sort((a, b) => a.category.localeCompare(b.category) || b.count - a.count);
}
