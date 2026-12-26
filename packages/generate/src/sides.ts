/**
 * A brand's dark side in the brand stylesheet (0130): only what differs from the brand, under selectors that give it to a
 * reader who prefers dark on a screen, and to whatever a site holds to dark. Paper is never dark.
 *
 * `data-color-scheme` is read on the root element and on a part's host (0051), and wins over the reader's setting.
 */
import { resolveToken, sideOf, withSide } from '@inregister/definition';
import type { Definition, Tokens } from '@inregister/definition';
import { BLOCKS_LAYER } from './layer.ts';

const LIGHT = '[data-color-scheme="light"]';
const DARK = '[data-color-scheme="dark"]';

/** The brands with a dark side. A side of no brand draws nothing. */
export function darkBrands(definition: Definition): string[] {
  return definition.manifest.brands.filter(id => sideOf(definition, id, 'dark') !== undefined);
}

interface Gates {
  /** While the reader prefers dark, unless something holds light. */
  readonly reader: readonly string[];
  /** Held light inside a part: its own shadow root cannot see the host by the first list. */
  readonly heldLight: readonly string[];
  /** Held dark, whatever the reader prefers. */
  readonly heldDark: readonly string[];
}

function gates(id: string, isDefault: boolean): Gates {
  const brand = `[data-brand="${id}"]`;
  const lightUp = `${LIGHT}, ${LIGHT} *`;
  return {
    reader: [...(isDefault ? [`:root:not([data-brand]):where(:not(${LIGHT}))`, `:host(:not([data-brand]):not(${LIGHT}))`] : []), `${brand}:where(:not(${lightUp}))`, `:host(${brand}:not(${LIGHT}))`],
    heldLight: [`:host(${LIGHT}) ${brand}:where(:not(${DARK}, ${DARK} *))`],
    heldDark: [
      ...(isDefault ? [`:root:not([data-brand]):where(${DARK})`, `:host(:not([data-brand])${DARK})`] : []),
      // A part held light inside a page held dark stays light.
      `${brand}:where(${DARK}, ${DARK} *):where(:not(${DARK} ${LIGHT}, ${DARK} ${LIGHT} *))`,
      `:host(${brand}${DARK})`,
      `:host(${DARK}) ${brand}:where(:not(${lightUp}))`,
    ],
  };
}

/** The canvas rules sit in the blocks' layer, as the light ones do, so a site's own rule for its document still wins. */
const canvas = (selector: string, surface: string): string => `@layer ${BLOCKS_LAYER} {\n${selector}{background-color:${surface}}\n}\n`;

const lines = (tokens: Tokens, name: (setting: string) => string): string => Object.entries(tokens).map(([setting, value]) => `  ${name(setting)}: ${value};`).join('\n');
const rule = (selectors: readonly string[], tokens: Tokens, name: (setting: string) => string): string => `${selectors.join(',\n')} {\n${lines(tokens, name)}\n}\n`;

/** How the stylesheet writes one brand's block, and the name it gives a setting. */
export interface BlockWriter {
  readonly block: (definition: Definition, brand: string, side?: 'dark') => Tokens;
  readonly name: (setting: string) => string;
  readonly value: (value: string) => string;
}

/** What one brand's block differs by on the dark side, and what puts the light values back. */
export function darkDifference(definition: Definition, id: string, writer: BlockWriter): { readonly dark: Tokens; readonly light: Tokens } {
  const light = writer.block(definition, id);
  const dark = writer.block(withSide(definition, id, 'dark'), id, 'dark');
  const changed = Object.keys({ ...light, ...dark }).filter(setting => light[setting] !== dark[setting]);
  const of = (tokens: Tokens): Tokens => Object.fromEntries(changed.map(setting => [setting, tokens[setting] ?? 'initial']));
  const scheme = (tokens: Tokens): string => (resolveToken('--color-scheme', tokens, definition.sharedTokens) ?? 'normal').trim();
  return {
    // The property itself too, so scroll bars and the browser's own controls are drawn in the side.
    dark: { ...of(dark), 'color-scheme': 'dark' },
    light: { ...of(light), 'color-scheme': scheme(definition.brands[id] ?? {}) },
  };
}

/** The dark sides of every brand that has one, or nothing where none has. */
export function darkStylesheet(definition: Definition, writer: BlockWriter): string {
  const { manifest, brands, sharedTokens } = definition;
  const ids = darkBrands(definition);
  if (ids.length === 0) return '';
  const reader: string[] = [];
  const held: string[] = [];
  const still = { reader: [] as string[], held: [] as string[] };
  for (const id of ids) {
    const { dark, light } = darkDifference(definition, id, writer);
    const at = gates(id, id === manifest.defaultBrand);
    reader.push(rule(at.reader, dark, writer.name), rule(at.heldLight, light, writer.name));
    held.push(rule(at.heldDark, dark, writer.name));
    // The canvas behind a framed page, which reads the brand's surface written out (issue 146).
    const surface = resolveToken('--color-surface', withSide(definition, id, 'dark').brands[id] ?? brands[id] ?? {}, sharedTokens);
    if (surface === undefined) continue;
    const behind = `:root[data-ir-behind="${id}"]`;
    reader.push(canvas(`${behind}:where(:not(${LIGHT}))`, writer.value(surface)));
    held.push(canvas(`${behind}:where(${DARK})`, writer.value(surface)));
    // Without scripts the root finds the framed page itself, as the light rules do.
    const framed = `:root:has([data-ir-canvas]:is([data-brand="${id}"],[data-brand="${id}"] *))`;
    still.reader.push(canvas(`${framed}:where(:not(${LIGHT}))`, writer.value(surface)));
    still.held.push(canvas(`${framed}:where(${DARK})`, writer.value(surface)));
  }
  return [
    '/* Brands\' dark sides (0130): only what differs. data-color-scheme on the root or a part\'s host wins over the reader. */',
    // A section in another brand says its own scheme, rather than taking the dark one round it.
    ':where([data-brand]),\n:host(:not([data-brand])),\n:host([data-brand]) {\n  color-scheme: var(--color-scheme);\n}\n',
    `@media screen and (prefers-color-scheme: dark) {\n${reader.join('')}}\n`,
    `@media screen {\n${held.join('')}}\n`,
    ...(still.reader.length === 0 ? [] : [`@media screen and (scripting: none) and (prefers-color-scheme: dark) {\n${still.reader.join('')}}\n`, `@media screen and (scripting: none) {\n${still.held.join('')}}\n`]),
    '/* The end of the dark sides. */\n',
  ].join('\n');
}
