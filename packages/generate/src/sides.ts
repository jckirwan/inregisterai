/**
 * A brand's sides in the brand stylesheet (0130): only what differs from the brand, under selectors that give it to the
 * reader it is for, on a screen. The dark side is for a reader who prefers dark, and whatever a site holds to dark; a more
 * contrast side for a reader who asks for more contrast. Paper is never dark, and takes no side.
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

type Scheme = 'light' | 'dark';

interface Gates {
  /** While the reader prefers the scheme, unless something holds the other. */
  readonly reader: readonly string[];
  /** Held to the other inside a part: its own shadow root cannot see the host by the first list. */
  readonly heldOther: readonly string[];
  /** Held to the scheme, whatever the reader prefers. */
  readonly held: readonly string[];
}

/** Where a brand applies to a reader of one scheme. */
function gates(id: string, isDefault: boolean, scheme: Scheme): Gates {
  const [own, other] = scheme === 'dark' ? [DARK, LIGHT] : [LIGHT, DARK];
  const brand = `[data-brand="${id}"]`;
  const otherUp = `${other}, ${other} *`;
  return {
    reader: [...(isDefault ? [`:root:not([data-brand]):where(:not(${other}))`, `:host(:not([data-brand]):not(${other}))`] : []), `${brand}:where(:not(${otherUp}))`, `:host(${brand}:not(${other}))`],
    heldOther: [`:host(${other}) ${brand}:where(:not(${own}, ${own} *))`],
    held: [
      ...(isDefault ? [`:root:not([data-brand]):where(${own})`, `:host(:not([data-brand])${own})`] : []),
      // A part held to the other inside a page held to the scheme stays as it is held.
      `${brand}:where(${own}, ${own} *):where(:not(${own} ${other}, ${own} ${other} *))`,
      `:host(${brand}${own})`,
      `:host(${own}) ${brand}:where(:not(${otherUp}))`,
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
    const at = gates(id, id === manifest.defaultBrand, 'dark');
    reader.push(rule(at.reader, dark, writer.name), rule(at.heldOther, light, writer.name));
    held.push(rule(at.held, dark, writer.name));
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

/** The settings `laid` writes differently from `base` in one brand, as each writes them. */
function differing(writer: BlockWriter, base: Definition, laid: Definition, other: Definition, id: string, picture: 'dark' | undefined, otherPicture: 'dark' | undefined): { readonly laid: Tokens; readonly other: Tokens } {
  const before = writer.block(base, id, picture);
  const after = writer.block(laid, id, picture);
  const restored = writer.block(other, id, otherPicture);
  const changed = Object.keys({ ...before, ...after }).filter(setting => before[setting] !== after[setting]);
  const of = (tokens: Tokens): Tokens => Object.fromEntries(changed.map(setting => [setting, tokens[setting] ?? 'initial']));
  return { laid: of(after), other: of(restored) };
}

/**
 * The more contrast sides of every brand that has one, or nothing where none has.
 *
 * A brand with no dark side looks the same for everyone, so its side is for every reader who asks for more contrast. Where
 * a brand has a dark side, its light more contrast side is for a reader of the light, and never lies over the dark one.
 */
export function contrastStylesheet(definition: Definition, writer: BlockWriter): string {
  const { manifest, sharedTokens } = definition;
  const more = '(prefers-contrast: more)';
  const always: string[] = [];
  const reader: Record<Scheme, string[]> = { light: [], dark: [] };
  const held: string[] = [];
  const still = { always: [] as string[], light: [] as string[], dark: [] as string[], held: [] as string[] };
  for (const id of manifest.brands) {
    const isDefault = id === manifest.defaultBrand;
    const hasDark = sideOf(definition, id, 'dark') !== undefined;
    const dark = withSide(definition, id, 'dark');
    for (const side of ['more-contrast', 'dark.more-contrast'] as const) {
      if (sideOf(definition, id, side) === undefined || (side === 'dark.more-contrast' && !hasDark)) continue;
      const scheme: Scheme | undefined = side === 'dark.more-contrast' ? 'dark' : hasDark ? 'light' : undefined;
      const base = scheme === 'dark' ? dark : definition;
      const laid = withSide(definition, id, side);
      // What a part held to the other scheme shows: the dark side's values inside the light, the brand's inside the dark.
      const other = scheme === 'dark' ? definition : dark;
      const values = differing(writer, base, laid, other, id, scheme === 'dark' ? 'dark' : undefined, scheme === 'light' ? 'dark' : undefined);
      if (Object.keys(values.laid).length === 0) continue;
      const surfaceOf = (one: Definition): string | undefined => resolveToken('--color-surface', one.brands[id] ?? {}, sharedTokens);
      const surface = surfaceOf(laid) === surfaceOf(base) ? undefined : surfaceOf(laid);
      const behind = `:root[data-ir-behind="${id}"]`;
      const framed = `:root:has([data-ir-canvas]:is([data-brand="${id}"],[data-brand="${id}"] *))`;
      if (scheme === undefined) {
        const brand = `[data-brand="${id}"]`;
        always.push(rule([...(isDefault ? [':root:not([data-brand])', ':host(:not([data-brand]))'] : []), brand, `:host(${brand})`], values.laid, writer.name));
        if (surface === undefined) continue;
        always.push(canvas(behind, writer.value(surface)));
        still.always.push(canvas(framed, writer.value(surface)));
        continue;
      }
      const at = gates(id, isDefault, scheme);
      reader[scheme].push(rule(at.reader, values.laid, writer.name), rule(at.heldOther, values.other, writer.name));
      held.push(rule(at.held, values.laid, writer.name));
      if (surface === undefined) continue;
      const [own, opposite] = scheme === 'dark' ? [DARK, LIGHT] : [LIGHT, DARK];
      reader[scheme].push(canvas(`${behind}:where(:not(${opposite}))`, writer.value(surface)));
      held.push(canvas(`${behind}:where(${own})`, writer.value(surface)));
      still[scheme].push(canvas(`${framed}:where(:not(${opposite}))`, writer.value(surface)));
      still.held.push(canvas(`${framed}:where(${own})`, writer.value(surface)));
    }
  }
  const under = (query: string, rules: readonly string[]): string[] => (rules.length === 0 ? [] : [`@media ${query} {
${rules.join('')}}
`]);
  const sections = [
    ...under(`screen and ${more}`, always),
    ...under(`screen and ${more} and (prefers-color-scheme: light)`, reader.light),
    ...under(`screen and ${more} and (prefers-color-scheme: dark)`, reader.dark),
    // After the readers', so what a site holds wins over what the reader prefers.
    ...under(`screen and ${more}`, held),
    ...under(`screen and (scripting: none) and ${more}`, still.always),
    ...under(`screen and (scripting: none) and ${more} and (prefers-color-scheme: light)`, still.light),
    ...under(`screen and (scripting: none) and ${more} and (prefers-color-scheme: dark)`, still.dark),
    ...under(`screen and (scripting: none) and ${more}`, still.held),
  ];
  if (sections.length === 0) return '';
  return ['/* Brands\' more contrast sides (0130): only what differs, for a reader who asks for more contrast. */', ...sections, '/* The end of the more contrast sides. */\n'].join('\n');
}
