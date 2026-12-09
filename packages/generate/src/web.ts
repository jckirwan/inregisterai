import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawableTargets, elementExport, isPage, knownTargets, resolveToken, usedNames } from '@inregister/definition';
import type { Definition, Tokens } from '@inregister/definition';
import type { SharedList } from './find.ts';
import { GENERATED_NOTE, type OutputFile } from './index.ts';

function block(selector: string, tokens: Tokens): string {
  const lines = Object.entries(tokens).map(([name, value]) => `  ${name}: ${value};`);
  return `${selector} {\n${lines.join('\n')}\n}\n`;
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
  const parts = [`/* ${GENERATED_NOTE} */\n`, block(':root, :host', sharedTokens)];
  for (const id of manifest.brands) {
    const gates = [`[data-brand="${id}"]`, `:host([data-brand="${id}"])`];
    if (id === manifest.defaultBrand) gates.unshift(':root:not([data-brand])');
    parts.push(`/* Brand ${id}: ${manifest.brandNames[id] ?? id} */\n${block(gates.join(',\n'), brands[id] ?? {})}`);
  }
  return parts.join('\n');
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
  const { manifest, entries, words, content, contract } = definition;
  const cards = Object.fromEntries(
    Object.entries(entries).map(([name, card]) => {
      const { file: _file, ...rest } = card;
      return [name, rest];
    }),
  );
  // Everything the web target needs to draw pages, in one file. The backend's own description is left out.
  const bundle = {
    note: GENERATED_NOTE,
    manifest,
    entries: cards,
    words,
    content,
    contract: { calls: contract.calls, actions: contract.actions, state: contract.state },
    helpers: definition.helpers,
  };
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
  const libraryBlocks = libraryBlocksFile(definition, outDir);
  if (libraryBlocks !== undefined) files.push({ path: 'web/blocks.js', content: libraryBlocks });
  return files;
}
