import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brandFont, brandIconSet, drawableTargets, elementExport, fallbackFace, findIcon, firstFamily, fontMetrics, measuredFace, iconsUsed, isPage, knownTargets, ownValue, resolveToken, splitIconName, usedNames } from '@inregister/definition';
import type { Definition, FontAsset, IconNode, Tokens } from '@inregister/definition';
import type { SharedList } from './find.ts';
import { GENERATED_NOTE, type OutputFile } from './index.ts';

function block(selector: string, tokens: Tokens): string {
  const lines = Object.entries(tokens).map(([name, value]) => `  ${name}: ${value};`);
  return `${selector} {\n${lines.join('\n')}\n}\n`;
}

const FONT_ROLES = ['heading', 'body', 'code'] as const;

/** Where the web target serves font files from, in front of `/assets/files/<sha256>.woff2`. Empty is the site's own address. */
export const FONT_BASE = '';

/** The registered fonts some brand draws text in, by name, sorted. A font nobody uses writes nothing. */
export function usedFonts(definition: Definition): Map<string, FontAsset> {
  const names = new Set<string>();
  for (const id of definition.manifest.brands) {
    for (const role of FONT_ROLES) {
      const name = brandFont(definition, id, role);
      if (name !== undefined) names.add(name);
    }
  }
  return new Map([...names].sort().flatMap(name => (Object.hasOwn(definition.fonts, name) ? [[name, definition.fonts[name] as FontAsset] as const] : [])));
}

/** A ratio as the percentage CSS wants, to two places. */
const percent = (ratio: number): string => `${(ratio * 100).toFixed(2)}%`;

function fontUrl(file: string): string {
  return `${FONT_BASE}/assets/files/${file}.woff2`;
}

/** The fonts with a fallback: one whose measurements could be read. */
function fallbackFamilies(definition: Definition): Set<string> {
  const out = new Set<string>();
  for (const [name, font] of usedFonts(definition)) if (fontMetrics(definition, name) !== undefined) out.add(font.family);
  return out;
}

/**
 * The font rules: one `@font-face` for each face of each font a brand uses, and for each family one more face, named
 * "<family> Fallback", that draws a local font sized and shifted to take the same room. While the real font loads,
 * the page is set in the fallback, so the real font arriving moves nothing.
 */
export function fontFaces(definition: Definition): string {
  const parts: string[] = [];
  const drawn = fallbackInstances(definition);
  for (const [name, font] of usedFonts(definition)) {
    for (const face of font.faces) {
      const lines = [`  font-family: "${font.family}";`, `  src: url("${fontUrl(face.file)}") format("woff2");`, `  font-weight: ${face.weight};`, `  font-style: ${face.style};`];
      if (face.stretch !== undefined) lines.push(`  font-stretch: ${face.stretch};`);
      if (face.unicodeRange !== undefined) lines.push(`  unicode-range: ${face.unicodeRange};`);
      lines.push(`  font-display: ${font.display ?? 'swap'};`);
      parts.push(`@font-face {\n${lines.join('\n')}\n}\n`);
    }
    // One fallback for each weight and width the font is drawn at: a bold or narrow heading takes more or less room than body text.
    for (const at of drawn.get(font.family)?.values() ?? []) {
      const metrics = fontMetrics(definition, name, { wght: at.weight, wdth: at.width });
      if (metrics === undefined) continue;
      const fallback = fallbackFace(metrics, font.fallback, at.caps);
      parts.push(
        `@font-face {\n${[
          `  font-family: "${fallbackName(font.family, at)}";`,
          `  src: local("${fallback.local}");`,
          `  size-adjust: ${percent(fallback.sizeAdjust)};`,
          `  ascent-override: ${percent(fallback.ascentOverride)};`,
          `  descent-override: ${percent(fallback.descentOverride)};`,
          `  line-gap-override: ${percent(fallback.lineGapOverride)};`,
        ].join('\n')}\n}\n`,
      );
    }
  }
  return parts.join('\n');
}

/** A weight and width a font is drawn at. */
interface DrawnAt {
  readonly weight: number;
  readonly width: number;
  /** Set in capitals, as a heading with `--heading-case: uppercase` is. */
  readonly caps: boolean;
}

const BODY: DrawnAt = { weight: 400, width: 100, caps: false };

/** The fallback face of a family drawn at a weight and width: "<family> Fallback" for body text, else "<family> Fallback 900 75". */
function fallbackName(family: string, at: DrawnAt): string {
  if (at.weight === BODY.weight && at.width === BODY.width && !at.caps) return `${family} Fallback`;
  return `${family} Fallback ${at.weight}${at.width === 100 ? '' : ` ${at.width}`}${at.caps ? ' caps' : ''}`;
}

/** The widths CSS names by keyword, as percentages. */
const STRETCH_KEYWORDS: Readonly<Record<string, number>> = {
  'ultra-condensed': 50, 'extra-condensed': 62.5, condensed: 75, 'semi-condensed': 87.5, normal: 100,
  'semi-expanded': 112.5, expanded: 125, 'extra-expanded': 150, 'ultra-expanded': 200,
};

/** A brand setting, its own or the shared one. */
function setting(definition: Definition, brand: string, name: string): string | undefined {
  const own = definition.brands[brand];
  return (own !== undefined && Object.hasOwn(own, name) ? own[name] : undefined) ?? (Object.hasOwn(definition.sharedTokens, name) ? definition.sharedTokens[name] : undefined);
}

/** The ends of the range a font's faces cover for one property, such as "100 900" or "62% 125%". Nothing for a single value. */
function coverage(font: FontAsset, read: (face: FontAsset['faces'][number]) => string | undefined): [number, number] | undefined {
  const parts = font.faces.map(read).find(value => value !== undefined)?.trim().split(/\s+/).map(part => Number.parseFloat(part));
  return parts === undefined || parts.length !== 2 || parts.some(Number.isNaN) ? undefined : [parts[0] as number, parts[1] as number];
}

/**
 * The weight and width a brand draws its headings at, as the browser will draw this font: `--heading-weight` and
 * `--heading-stretch`, each held to what the font's faces cover. A font with no range of its own is drawn as it comes.
 */
function headingDrawnAt(definition: Definition, brand: string, font: FontAsset): DrawnAt {
  const weightValue = (setting(definition, brand, '--heading-weight') ?? '400').trim();
  const askedWeight = /^\d+$/.test(weightValue) ? Number(weightValue) : weightValue === 'bold' ? 700 : 400;
  const weights = coverage(font, face => face.weight);
  const weight = weights === undefined ? askedWeight : Math.round(Math.min(weights[1], Math.max(weights[0], askedWeight)));
  const stretchValue = (setting(definition, brand, '--heading-stretch') ?? 'normal').trim();
  const askedWidth = /^\d+(\.\d+)?%$/.test(stretchValue) ? Number.parseFloat(stretchValue) : (STRETCH_KEYWORDS[stretchValue] ?? 100);
  const widths = coverage(font, face => face.stretch);
  const width = widths === undefined ? 100 : Math.round(Math.min(widths[1], Math.max(widths[0], askedWidth)));
  const caps = (setting(definition, brand, '--heading-case') ?? 'none').trim() === 'uppercase';
  return { weight, width, caps };
}

/** For each family, every weight and width some brand draws it at, so each gets a fallback that takes the same room. */
function fallbackInstances(definition: Definition): Map<string, Map<string, DrawnAt>> {
  const out = new Map<string, Map<string, DrawnAt>>();
  const add = (family: string, at: DrawnAt): void => {
    const known = out.get(family) ?? new Map<string, DrawnAt>();
    known.set(fallbackName(family, at), at);
    out.set(family, known);
  };
  for (const font of usedFonts(definition).values()) add(font.family, BODY);
  for (const id of definition.manifest.brands) {
    const name = brandFont(definition, id, 'heading');
    const font = name === undefined ? undefined : definition.fonts[name];
    if (font !== undefined) add(font.family, headingDrawnAt(definition, id, font));
  }
  return out;
}

/**
 * A brand's font setting with its font's fallback put right after the family. A stack that starts with a family nobody
 * registered is left as it is.
 */
function withFallback(name: string, value: string, withFallbacks: ReadonlySet<string>, headingAt: (family: string) => DrawnAt): string {
  if (!name.startsWith('--font-')) return value;
  const family = firstFamily(value);
  if (family === undefined || !withFallbacks.has(family)) return value;
  const rest = value.slice(value.indexOf(',') + 1).trim();
  const own = value.indexOf(',') === -1 ? '' : `, ${rest}`;
  return `"${family}", "${fallbackName(family, name === '--font-heading' ? headingAt(family) : BODY)}"${own}`;
}

function fontStacks(definition: Definition, brand: string, tokens: Tokens, withFallbacks: ReadonlySet<string>): Tokens {
  const headingAt = (family: string): DrawnAt => {
    const font = Object.values(definition.fonts).find(candidate => candidate.family === family);
    return font === undefined ? BODY : headingDrawnAt(definition, brand, font);
  };
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [name, withFallback(name, value, withFallbacks, headingAt)]));
}

/** What each brand's first screen preloads: its body font's Latin upright face, and its heading font's when that is another file. */
export function fontPreload(definition: Definition): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const id of definition.manifest.brands) {
    const files: string[] = [];
    for (const role of ['body', 'heading'] as const) {
      const name = brandFont(definition, id, role);
      const face = name === undefined ? undefined : measuredFace(definition.fonts[name] as FontAsset);
      if (face !== undefined && !files.includes(face.file)) files.push(face.file);
    }
    out[id] = files.map(fontUrl);
  }
  return out;
}

/**
 * One stylesheet that holds every brand.
 *
 * Every brand is equal: each is switched on by `data-brand`, on the page, on any section,
 * or on the host of a sealed-off section. The default brand also applies to a page that sets none.
 * An author never writes these selectors. They come from the list of brands.
 */
export function brandStylesheet(definition: Definition): string {
  const { manifest, brands, sharedTokens } = definition;
  const sets = iconSetNames(definition);
  // Each brand block says which set is shown. Nested brand sections work because the variable is inherited, so no selector
  // below ever joins a brand to a set class.
  const shown = (id: string): Tokens => Object.fromEntries(sets.map(set => [`--ir-show-${set}`, set === brandIconSet(definition, id) ? 'inline-flex' : 'none']));
  const withFallbacks = fallbackFamilies(definition);
  const faces = fontFaces(definition);
  // The browser must not invent a bold or an italic the font does not have: the check warns about the weight, and this keeps it honest.
  // The setting is inherited, so it reaches every block, including a block inside a sealed-off section.
  const parts = [`/* ${GENERATED_NOTE} */\n`, ...(faces === '' ? [] : [`/* Fonts: each face of each font a brand uses, and for each a local fallback that takes the same room. */\n${faces}`]), block(':root, :host', { ...fontStacks(definition, manifest.defaultBrand, sharedTokens, withFallbacks), ...shown(manifest.defaultBrand), 'font-synthesis': 'none' })];
  for (const id of manifest.brands) {
    const gates = [`[data-brand="${id}"]`, `:host([data-brand="${id}"])`];
    if (id === manifest.defaultBrand) gates.unshift(':root:not([data-brand])');
    parts.push(`/* Brand ${id}: ${manifest.brandNames[id] ?? id} */\n${block(gates.join(',\n'), { ...fontStacks(definition, id, brands[id] ?? {}, withFallbacks), ...shown(id) })}`);
  }
  if (sets.length > 0) {
    const rules = sets.map(set => `.ir-set-${set}{display:var(--ir-show-${set},none)}\n`);
    parts.push(`/* Icon sets: a set's icons show where the brand in force shows that set. */\n${rules.join('')}.ir-set-pinned{display:inline-flex}\n`);
  }
  return parts.join('\n');
}

type WebIconSetData = { style: 'line' | 'fill'; viewBox: string; flip: string[]; icons: Record<string, IconNode[]> };

/** The sets the web target carries: each one some brand picks, or some icon in use is pinned to. Sorted. */
function iconSetNames(definition: Definition): string[] {
  const names = new Set(definition.manifest.brands.map(id => brandIconSet(definition, id)));
  for (const name of iconsUsed(definition)) {
    const set = splitIconName(name).set;
    if (set !== undefined) names.add(set);
  }
  return [...names].filter(name => ownValue(definition.iconSets, name) !== undefined).sort();
}

/** The icons in use, in each set the web target carries, keyed by shared name (a pin by `set:name`, only in the pinned set). */
export function webIcons(definition: Definition): { sets: Record<string, WebIconSetData>; brands: Record<string, string>; base: string; aliases: Record<string, string> } {
  const used = iconsUsed(definition);
  const sets: Record<string, WebIconSetData> = {};
  for (const name of iconSetNames(definition)) {
    const set = ownValue(definition.iconSets, name);
    if (set === undefined) continue;
    const icons: Record<string, IconNode[]> = {};
    const flip: string[] = [];
    for (const key of used) {
      const pin = splitIconName(key).set;
      if (pin !== undefined && pin !== name) continue;
      const found = findIcon(definition, name, key);
      if (found === undefined) continue;
      icons[key] = [...found.nodes];
      if (set.flip?.includes(found.own)) flip.push(key);
    }
    sets[name] = { style: set.style, viewBox: set.viewBox, flip, icons };
  }
  const brands = Object.fromEntries(definition.manifest.brands.map(id => [id, brandIconSet(definition, id)]));
  // All of the base set's aliases, not only those whose target is used: there are few, and an old name must still be found.
  const aliases = { ...(ownValue(definition.iconSets, definition.baseIconSet)?.aliases ?? {}) };
  return { sets, brands, base: definition.baseIconSet, aliases };
}

/**
 * The definition as the web target takes it: what `web/definition.json` holds, and what the registry serves live as its
 * `definition` key. One function, so a page registered live brings its icons the same way a build does.
 */
export function webBundle(definition: Definition): Record<string, unknown> & { icons: ReturnType<typeof webIcons>; fonts: { base: string; preload: Record<string, string[]> } } {
  const { manifest, entries, words, content, contract } = definition;
  const cards = Object.fromEntries(
    Object.entries(entries).map(([name, card]) => {
      const { file: _file, ...rest } = card;
      return [name, rest];
    }),
  );
  // Everything the web target needs to draw pages, in one file. The backend's own description is left out.
  return {
    manifest,
    entries: cards,
    words,
    content,
    contract: { calls: contract.calls, actions: contract.actions, state: contract.state },
    helpers: definition.helpers,
    icons: webIcons(definition),
    fonts: { base: FONT_BASE, preload: fontPreload(definition) },
  };
}

/** Every setting's final value, per brand, as plain data. This is what other platforms read. */
export function resolvedTokens(definition: Definition): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const id of definition.manifest.brands) {
    const brand = definition.brands[id] ?? {};
    const resolved: Record<string, string> = {};
    for (const name of [...Object.keys(definition.sharedTokens), ...Object.keys(brand)]) {
      const value = resolveToken(name, brand, definition.sharedTokens);
      if (value !== undefined) resolved[name] = value;
    }
    out[id] = resolved;
  }
  return out;
}

/**
 * Where the web target keeps `register`, inside the product. The generated list of registrations imports it from here.
 * Worked out from this file's own address, so it works under plain Node as well as bun.
 */
function webRegister(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', 'src', 'blocks', 'register.ts');
}

/** A path written into a generated file: always with forward slashes, always starting with a dot. */
function importPath(from: string, to: string): string {
  const path = relative(from, to).split('\\').join('/');
  return path.startsWith('.') ? path : `./${path}`;
}

/**
 * The web target's list of registrations: one `register` call for each coded card that names web code.
 * The product's own blocks and a company's blocks are written here the same way, from their cards.
 */
export function webRegistrations(definition: Definition, outDir: string): string {
  const from = join(outDir, 'web');
  // A released library's blocks are registered inside the library's own web code, so only the definition's own are listed.
  const coded = Object.values(definition.entries)
    .filter(card => card.kind === 'coded' && !definition.locked.includes(card.name) && definition.sources[card.name]?.['web'] !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name));
  const registerFrom = definition.library === undefined ? importPath(from, webRegister()) : definition.library.package;
  const lines = [`// ${GENERATED_NOTE}`];
  if (coded.length === 0) return `${lines.join('\n')}\n// This definition has no coded blocks of its own.\nexport {};\n`;
  lines.push(`import { register } from '${registerFrom}';`);
  for (const card of coded) {
    const source = resolve(definition.root, dirname(card.file), card.targets?.['web'] ?? '');
    lines.push(`import { ${elementExport(card.name)} } from '${importPath(from, source)}';`);
  }
  lines.push('');
  for (const card of coded) lines.push(`register({ name: '${card.name}', element: ${elementExport(card.name)} });`);
  return `${lines.join('\n')}\n`;
}

/**
 * The coded blocks the definition's pages use, at any depth: inside composites, and the blocks a coded block's own code makes
 * (its `madeFrom`). Sorted by name. This is what a site needs to load, and nothing more.
 */
export function usedBlocks(definition: Definition): string[] {
  const seen = new Set<string>();
  const visit = (name: string): void => {
    if (seen.has(name)) return;
    seen.add(name);
    const card = definition.entries[name];
    if (card === undefined) return;
    for (const inner of usedNames(card.composition)) visit(inner);
    for (const inner of card.madeFrom ?? []) visit(inner);
  };
  for (const card of Object.values(definition.entries)) if (isPage(card)) visit(card.name);
  return [...seen].filter(name => definition.entries[name]?.kind === 'coded').sort();
}

/**
 * For a definition built on a released library: the library's blocks its pages use, as imports of the library's own block
 * modules. A site imports this file and the release's `web/core.js`, and loads only what its pages draw.
 */
export function libraryBlocksFile(definition: Definition, outDir: string): string | undefined {
  const library = definition.manifest.library;
  if (library === undefined) return undefined;
  const from = join(outDir, 'web');
  const blocksDir = join(resolve(definition.root, library), '..', 'web', 'blocks');
  const used = usedBlocks(definition).filter(name => definition.locked.includes(name));
  return [
    `// ${GENERATED_NOTE}`,
    `// The ${used.length} blocks of the library that this definition's pages use. Importing each one registers it.`,
    ...used.map(name => `import '${importPath(from, join(blocksDir, `${name}.js`))}';`),
    '',
  ].join('\n');
}

/** Tells Tailwind to read the class names in web code that sits in a folder named in `registerFrom`. */
export function webSources(definition: Definition, outDir: string): string {
  const from = join(outDir, 'web');
  const folders = (definition.manifest.registerFrom ?? []).map(folder => importPath(from, resolve(definition.root, folder)));
  return `/* ${GENERATED_NOTE} */\n${folders.map(folder => `@source "${folder}";\n`).join('')}`;
}

/** The shared list on its own: what exists, what it is also called, who can draw it, and what was left out on purpose. */
export function sharedList(definition: Definition): SharedList {
  const able = drawableTargets(definition);
  return {
    note: GENERATED_NOTE,
    targets: knownTargets(definition),
    entries: Object.values(definition.entries).map(card => ({
      name: card.name,
      aliases: [...(card.aliases ?? [])],
      level: card.level,
      purpose: card.purpose,
      kind: card.kind,
      targets: able[card.name] ?? [],
      ...(card.madeFrom === undefined ? {} : { madeFrom: [...card.madeFrom] }),
      ...(card.builtOn === undefined ? {} : { builtOn: card.builtOn }),
      text: Object.keys(card.text ?? {}),
      props: card.props?.properties === undefined ? [] : Object.keys(card.props.properties),
      slots: [...(card.slots ?? [])],
      events: Object.keys(card.events ?? {}),
    })),
    leftOut: definition.leftOut.map(item => ({ name: item.name, aliases: [...(item.aliases ?? [])], reason: item.reason, instead: item.instead, use: [...(item.use ?? [])] })),
  };
}

export function webFiles(definition: Definition, outDir: string): OutputFile[] {
  const { manifest, words } = definition;
  const bundle ={ note: GENERATED_NOTE, ...webBundle(definition) };
  const files: OutputFile[] = [
    { path: 'web/brands.css', content: brandStylesheet(definition) },
    { path: 'web/definition.json', content: `${JSON.stringify(bundle, null, 2)}\n` },
    { path: 'tokens/tokens.json', content: `${JSON.stringify({ note: GENERATED_NOTE, brands: resolvedTokens(definition) }, null, 2)}\n` },
    // The shared list on its own: what exists, for people and AI tools to look things up in.
    { path: 'registry/shared-list.json', content: `${JSON.stringify(sharedList(definition), null, 2)}\n` },
    // The one list of registrations for the web, and the folders outside the product that Tailwind must read.
    { path: 'web/registered.ts', content: webRegistrations(definition, outDir) },
    { path: 'web/sources.css', content: webSources(definition, outDir) },
  ];
  for (const language of manifest.languages) {
    files.push({ path: `web/words.${language}.json`, content: `${JSON.stringify(words[language] ?? {}, null, 2)}\n` });
  }
  // The font files a brand uses, byte for byte, under the hash that names them. Served as they are, they never change.
  const written = new Set<string>();
  for (const font of usedFonts(definition).values()) {
    for (const face of font.faces) {
      const stored = Object.hasOwn(definition.assetFiles, face.file) ? definition.assetFiles[face.file] : undefined;
      if (stored === undefined || written.has(face.file)) continue;
      written.add(face.file);
      files.push({ path: `web/assets/files/${face.file}.woff2`, content: new Uint8Array(readFileSync(stored.path)) });
    }
  }
  const libraryBlocks = libraryBlocksFile(definition, outDir);
  if (libraryBlocks !== undefined) files.push({ path: 'web/blocks.js', content: libraryBlocks });
  return files;
}
