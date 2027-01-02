/**
 * The generated half of the documentation: the reference pages in `docs/reference/`.
 *
 * They are worked out from the definition, so they can never drift from it. `bun run docs` writes them, and a test
 * fails when the files on disk differ from what this would write now.
 *
 *   blocks.md          every coded block: level, purpose, settings, words, slots, events, other names, who can draw it
 *   compositions.md    every composition and page: what it uses, its settings, its words
 *   brand-settings.md  every brand setting with each brand's value, and the readability floors
 *   left-out.md        what is left out on purpose, and what to use instead
 *   helpers.md         every named helper: what it is passed, what it takes, what it gives, and its worked cases
 */
import { dirname, relative, resolve } from 'node:path';
import { contrast, drawableTargets, elementExport, FORMATTER_ARGS, handledParts, MISSING_WORD, printDefault, tiedToAnId, usedNames, heldKinds, stepReads, SIDE_NAMES, SIDE_WORDS, sideFile, sideOf, withSide } from '@inregister/definition';
import type { BlockCard, Definition, Level, PageCard, Schema, SettingGiven, Together, KindRule } from '@inregister/definition';
import type { OutputFile } from './index.ts';
import { BUILT_SETTINGS, resolvedTokens, webSettingName } from './web.ts';

const NOTE = 'This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.';

const LEVEL_ORDER: readonly Level[] = ['atom', 'block', 'page'];
const LEVEL_TITLES: Readonly<Record<Level, string>> = { atom: 'Atoms', block: 'Blocks', page: 'Pages' };

/** For each side's table: what its two value columns are called, who reads it, and where the guide tells of it. */
const SIDE_DOCS = {
  dark: ['Light', 'Dark', 'wants dark', 'a-dark-side'],
  'more-contrast': ['Without', 'More contrast', 'asks for more contrast', 'a-more-contrast-side'],
  'dark.more-contrast': ['Dark', 'Dark, more contrast', 'wants dark and asks for more contrast', 'a-more-contrast-side'],
} as const;

/** A table cell: a pipe or a line break would break the table. */
const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const code = (text: string): string => `\`${text.replace(/`/g, '')}\``;

const CHILDREN_MEANING = {
  stable: 'the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)',
  keyed: 'the page may add, remove and reorder children, each with a stable key',
  free: 'the page may do anything to the children',
} as const;

function table(head: readonly string[], rows: readonly (readonly string[])[]): string[] {
  return [`| ${head.map(cell).join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(row => `| ${row.map(cell).join(' | ')} |`)];
}

/** Which kind of thing is this card? */
type Card = BlockCard | PageCard;

/** How a setting's shape reads in a table. */
export function typeText(schema: Schema | undefined, depth = 0): string {
  if (schema === undefined) return 'any';
  if (schema.type === 'array') return `list of ${typeText(schema.items, depth + 1)}`;
  if (schema.type === 'object' || schema.properties !== undefined) {
    const properties = Object.entries(schema.properties ?? {});
    if (properties.length === 0) return schema.values === undefined ? 'object' : `map of ${typeText(schema.values, depth + 1)}`;
    if (depth >= 2) return 'object';
    const required = new Set(schema.required ?? []);
    return `{ ${properties.map(([name, inner]) => `${name}${required.has(name) ? '' : '?'}: ${typeText(inner, depth + 1)}`).join(', ')} }`;
  }
  const base = schema.type ?? 'any';
  return schema.format === undefined ? base : `${base} (${schema.format})`;
}

const choicesText = (schema: Schema | undefined): string =>
  schema?.enum === undefined ? '' : `${schema.enum.map(value => code(String(value))).join(', ')}${schema.responsive === true ? `, or one per screen such as ${code(schema.scale === undefined ? `"${String(schema.enum[1])} lg:${String(schema.enum[0])}"` : '"5 lg:6"')}` : ''}`;

/** What an event carries, in a few words. */
function carries(schema: Schema | undefined): string {
  const properties = Object.entries(schema?.properties ?? {});
  if (properties.length === 0) return 'nothing';
  const required = new Set(schema?.required ?? []);
  return properties.map(([name, inner]) => `${code(name)}${required.has(name) ? '' : ' (optional)'}: ${typeText(inner)}`).join(', ');
}

/** Where a card's file sits, from the top of the repository. */
function fileOf(definition: Definition, card: Card, base: string): string {
  return relative(base, resolve(definition.root, card.file)).split('\\').join('/');
}

/** A link to a card's section: blocks live in blocks.md, compositions and pages in compositions.md. */
function linkTo(definition: Definition, name: string, from: 'blocks' | 'compositions' | 'other'): string {
  const card = definition.entries[name];
  if (card === undefined) return code(name);
  const home = card.kind === 'coded' ? 'blocks' : 'compositions';
  return `[${name}](${home === from ? '' : `${home}.md`}#${name})`;
}

function nameList(definition: Definition, names: readonly string[], from: 'blocks' | 'compositions'): string {
  return names.length === 0 ? 'nothing' : names.map(name => linkTo(definition, name, from)).join(', ');
}

/** The part of a card's section that every block, composition and page shares. */
function cardSection(definition: Definition, card: Card, base: string, from: 'blocks' | 'compositions', able: Readonly<Record<string, string[]>>): string[] {
  const lines: string[] = [`### ${card.name}`, '', card.purpose, ''];
  const facts: string[] = [`- **Level:** ${card.level}`];
  if (card.kind === 'coded' && (card.targets?.['web'] !== undefined || definition.sources[card.name]?.['web'] !== undefined)) facts.push(`- **Web element:** ${code(`<ir-${card.name}>`)}, exported as ${code(elementExport(card.name))}`);
  if (card.level === 'page') facts.push(`- **Route:** ${code((card as PageCard).route)}`);
  facts.push(`- **Other names:** ${(card.aliases ?? []).length === 0 ? 'none' : (card.aliases ?? []).map(code).join(', ')}`);
  facts.push(`- **Drawn by:** ${(able[card.name] ?? []).length === 0 ? 'no target yet' : (able[card.name] ?? []).join(', ')}`);
  if (card.kind === 'coded') {
    if (card.level !== 'atom') facts.push(`- **Made from:** ${nameList(definition, card.madeFrom ?? [], from)}`);
    if (card.drag !== undefined) facts.push(`- **Can be dragged to:** ${card.drag.does}. Without dragging: ${code(card.drag.instead)}`);
    if (card.builtOn !== undefined) facts.push(`- **Built on the browser's:** ${code(`<${card.builtOn}>`)}`);
    if (card.control !== undefined) facts.push(`- **Control:** ${card.control === 'self' ? 'the block itself' : code(`<${card.control}>`)}, made once and kept${(card.remakes ?? []).length === 0 ? '' : `; made again when ${card.remakes?.map(code).join(' or ')} changes`}`);
    if (printDefault(definition, card.name) === 'hidden') facts.push(`- **On paper:** hidden in print, unless a use says ${code('print: show')} or ${code('only')}`);
  } else {
    facts.push(`- **Made from:** ${nameList(definition, usedNames(card.composition), from)}`);
    if (card.level !== 'page') {
      const handled = [...handledParts(card.composition)];
      const parts = handled.map(([handle, part]) => `${code(handle)} (${part.use === undefined ? '' : linkTo(definition, part.use, from)})`);
      const [first] = handled;
      const example = first === undefined ? undefined : Object.keys(definition.entries[first[1].use ?? '']?.props?.properties ?? {}).find(name => tiedToAnId(first[1], name) === undefined);
      if (parts.length > 0) facts.push(`- **Parts a use can set:** ${parts.join(', ')}. Write ${code('<handle>.<setting>')} on the use${first === undefined || example === undefined ? '' : `, such as ${code(`${first[0]}.${example}`)}`}`);
      const locks = Object.entries(definition.locks?.[card.name] ?? {});
      if (locks.length > 0) facts.push(`- **Locked by the owner:** ${locks.map(([key, reason]) => `${code(key)}: ${reason}`).join('; ')}`);
    }
  }
  facts.push(`- **Defined in:** ${code(fileOf(definition, card, base))}`);
  lines.push(...facts, '');

  const props = Object.entries(card.props?.properties ?? {});
  if (props.length > 0) {
    const required = new Set(card.props?.required ?? []);
    lines.push('**Settings**', '', ...table(['Name', 'Type', 'Choices', 'Needed', 'What it does'], props.map(([name, schema]) => [code(name), typeText(schema), choicesText(schema), required.has(name) ? 'yes' : 'no', schema.description ?? ''])), '');
  }
  const together = card.together ?? [];
  if (together.length > 0) {
    const said = (given: SettingGiven): string =>
      typeof given === 'string' ? code(given) : Object.entries(given).map(([name, value]) => (Array.isArray(value) ? value : [value]).map(one => code(`${name}: ${String(one)}`)).join(' or ')).join(', ');
    const rule = (one: Together): string => [one.needs === undefined ? '' : `needs ${(Array.isArray(one.needs) ? (one.needs as readonly SettingGiven[]) : [one.needs as SettingGiven]).map(said).join(' or ')}`, one.refuses === undefined ? '' : `cannot go with ${said(one.refuses)}`].filter(part => part !== '').join(', and ') + (one.unless === undefined ? '' : `, unless ${(Array.isArray(one.unless) ? (one.unless as readonly SettingGiven[]) : [one.unless as SettingGiven]).map(said).join(' with ')}`);
    lines.push('**Settings that go together** (the check refuses a use that breaks one, IR136)', '', ...together.map(one => `- ${said(one.if)} ${rule(one)}. ${one.why}`), '');
  }
  const words = Object.entries(card.text ?? {});
  if (words.length > 0) {
    lines.push('**Words**', '', ...table(['Name', 'Shape', 'Needed', 'What it is for'], words.map(([name, slot]) => [code(name), slot.shape === 'with-blanks' ? 'with blanks' : 'plain', slot.required ? 'yes' : slot.requiredFor === undefined ? 'no' : `when ${code(slot.requiredFor)} is tied to an action`, slot.purpose ?? ''])), '');
  }
  if ((card.slots ?? []).length > 0) {
    lines.push(`**Slots:** ${(card.slots ?? []).map(code).join(', ')}`, '');
    if (card.children !== undefined) lines.push(`**Children:** ${code(card.children)}: ${CHILDREN_MEANING[card.children]}`, '');
  }
  const events = Object.entries(card.events ?? {});
  if (events.length > 0) lines.push('**Events**', '', ...table(['Name', 'Carries'], events.map(([name, schema]) => [code(name), carries(schema)])), '');
  // A composition's own values (0053): read as `@local.<name>`, set with `{ "set": { "local.<name>": ... } }`.
  const local = 'local' in card ? Object.entries(card.local ?? {}) : [];
  if (local.length > 0) lines.push('**Local values** (its own, one per drawn copy, not in the state registry)', '', ...table(['Name', 'Type', 'Starts at', 'What it is for'], local.map(([name, value]) => [code(name), typeText(value.shape), code(JSON.stringify(value.start)), value.purpose ?? ''])), '');
  if ((card.distinctFrom ?? []).length > 0) {
    lines.push('**Not a copy of**', '', ...(card.distinctFrom ?? []).map(item => `- ${linkTo(definition, item.name, from)}: ${item.reason}`), '');
  }
  return lines;
}

function indexTable(definition: Definition, cards: readonly Card[], from: 'blocks' | 'compositions'): string[] {
  return table(['Name', 'Level', 'Purpose'], cards.map(card => [linkTo(definition, card.name, from), card.level, card.purpose]));
}

const byName = (a: Card, b: Card): number => a.name.localeCompare(b.name, 'en');

function blocksPage(definition: Definition, base: string): OutputFile {
  const able = drawableTargets(definition);
  const coded = Object.values(definition.entries).filter(card => card.kind === 'coded').sort(byName);
  const lines: string[] = ['# Blocks', '', NOTE, '', `A block is coded for a target: it is a small piece of code that draws one thing. This page lists all ${coded.length} of them in this definition, by level. Pieces described as data are in [compositions](compositions.md).`, '', 'Read [concepts](../concepts.md) for what the levels mean, and [the blocks guide](../blocks-guide.md) to add one.', ''];
  for (const level of LEVEL_ORDER) {
    const inLevel = coded.filter(card => card.level === level);
    if (inLevel.length === 0) continue;
    lines.push(`## ${LEVEL_TITLES[level]}`, '', ...indexTable(definition, inLevel, 'blocks'), '');
  }
  for (const level of LEVEL_ORDER) {
    const inLevel = coded.filter(card => card.level === level);
    if (inLevel.length === 0) continue;
    lines.push(`## ${LEVEL_TITLES[level]} in detail`, '');
    for (const card of inLevel) lines.push(...cardSection(definition, card, base, 'blocks', able));
  }
  return { path: 'blocks.md', content: `${lines.join('\n').replace(/\n+$/, '')}\n` };
}

function compositionsPage(definition: Definition, base: string): OutputFile {
  const able = drawableTargets(definition);
  const all = Object.values(definition.entries).filter(card => card.kind === 'composition').sort(byName);
  const pages = all.filter((card): card is PageCard => card.level === 'page');
  const parts = all.filter(card => card.level !== 'page');
  const lines: string[] = [
    '# Compositions and pages',
    '',
    NOTE,
    '',
    `A composition is described as data: a list of placed blocks, with no code of its own. A page is a composition with a route. This definition has ${parts.length} compositions and ${pages.length} pages. The coded blocks they use are in [blocks](blocks.md).`,
    '',
    '## Compositions',
    '',
    ...indexTable(definition, parts, 'compositions'),
    '',
    '## Pages',
    '',
    ...table(['Name', 'Route', 'Purpose'], pages.map(card => [linkTo(definition, card.name, 'compositions'), code(card.route), card.purpose])),
    '',
    '## Compositions in detail',
    '',
  ];
  for (const card of parts) lines.push(...cardSection(definition, card, base, 'compositions', able));
  lines.push('## Pages in detail', '');
  for (const card of pages) {
    lines.push(...cardSection(definition, card, base, 'compositions', able));
    const extra: string[] = [];
    if (card.content !== undefined) extra.push(`- **Content key:** ${code(card.content.key)}${card.content.handedIn === true ? ' (handed in by the app while it runs)' : ''}`);
    const data = Object.entries(card.data ?? {});
    if (data.length > 0) extra.push(`- **Data:** ${data.map(([name, item]) => `${code(name)} from the call ${code(item.call)}`).join(', ')}`);
    if (extra.length > 0) lines.push(...extra, '');
  }
  return { path: 'compositions.md', content: `${lines.join('\n').replace(/\n+$/, '')}\n` };
}

/**
 * The behaviours (0053): the base and a company's own, each card in full, so a person or an AI tool sees what one reads, what
 * it raises, the ARIA it keeps true and where, its keys and gestures, the WCAG criteria it meets, and what it needs beside it.
 */
function behavioursPage(definition: Definition, base: string): OutputFile {
  const all = Object.values(definition.behaviours ?? {}).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const lines: string[] = [
    '# Behaviours',
    '',
    NOTE,
    '',
    `A behaviour draws nothing and does one thing (record 0053). A composition attaches it to an atom with a \`behaviours\` list on the node, and two on one atom run in the order written. It writes only the ARIA its card names, onto the atom's control, its items, or a part a read points at. One key and one ARIA attribute have one owner on an atom (IR152). This definition has ${all.length} behaviours.`,
    '',
    '```json',
    '{ "overlay": { "open": "@props.open", "behaviours": [{ "dismiss": { "active": "@props.open" } }, { "trap-focus": { "active": "@props.open" } }], "on dismiss": "dialog.close" } }',
    '```',
    '',
    ...table(['Name', 'Purpose'], all.map(card => [`[${card.name}](#${card.name})`, cell(card.purpose)])),
    '',
  ];
  for (const card of all) {
    lines.push(`## ${card.name}`, '', card.purpose, '');
    if ((card.aliases ?? []).length > 0) lines.push(`- **Other names:** ${(card.aliases ?? []).map(code).join(', ')}`);
    lines.push(`- **Defined in:** ${code(relative(base, resolve(definition.root, card.file)).split('\\').join('/'))}`);
    if (card.attachesTo !== undefined) lines.push(`- **Sits on:** an atom whose control is ${card.attachesTo.map(code).join(' or ')}`);
    if (card.items === true) lines.push('- **Works over:** the blocks in its atom\'s slots, each known by its key');
    if ((card.keys ?? []).length > 0) lines.push(`- **Keys:** ${(card.keys ?? []).map(code).join(', ')}`);
    if ((card.gestures ?? []).length > 0) lines.push(`- **Gestures:** ${(card.gestures ?? []).join(', ')}`);
    if (card.focus !== undefined) lines.push(`- **Focus:** ${card.focus}`);
    if ((card.motion ?? []).length > 0) lines.push(`- **Motion:** ${(card.motion ?? []).map(code).join(', ')}, none for a person who asked for less`);
    lines.push('');
    const reads = Object.entries(card.reads ?? {});
    if (reads.length > 0) lines.push('**Reads**', '', ...table(['Name', 'Kind', 'Needed', 'What it is'], reads.map(([name, read]) => [code(name), read.enum === undefined ? read.type : read.enum.map(code).join(', '), read.required === true ? 'yes' : 'no', cell(read.description)])), '');
    const raises = Object.entries(card.raises ?? {});
    if (raises.length > 0) lines.push('**Raises**', '', ...table(['Event', 'Carries'], raises.map(([name, shape]) => [code(name), cell(typeText(shape))])), '');
    const aria = Object.entries(card.aria ?? {});
    if (aria.length > 0) lines.push('**ARIA it keeps true**', '', ...table(['Where', 'Attributes'], aria.map(([place, attributes]) => [place, attributes.map(code).join(', ')])), '');
    lines.push('**WCAG 2.2**', '', ...table(['Criterion', 'How', 'Needs beside it'], (card.wcag ?? []).map(met => [`${met.criterion} ${met.name}`, cell(met.how), cell(met.alternative ?? '')])), '');
    const needs = card.needs ?? [];
    if (needs.length > 0) {
      lines.push('**Needs beside it**', '');
      for (const need of needs) lines.push(`- ${'behaviour' in need ? `the behaviour ${code(need.behaviour)} on the same atom` : 'onePerItem' in need ? `one ${code(need.onePerItem)} part per item (IR156)` : `a way to set ${code(need.wayOut)} back to false (IR153)`}: ${need.why}`);
      lines.push('');
    }
  }
  return { path: 'behaviours.md', content: `${lines.join('\n').replace(/\n+$/, '')}\n` };
}

/** What a setting takes, short: its kind, then its scale, its least and most, or its words (0129). */
function takes(setting: KindRule | undefined): string {
  if (setting?.kind === undefined) return '';
  const { kind, scale, least, most, step, values } = setting;
  const held = scale !== undefined ? `a step of ${scale}` : least !== undefined ? `${least} to ${most}${step === undefined ? '' : ` in steps of ${step}`}` : '';
  return [kind, held, (values ?? []).map(value => code(value)).join(' ')].filter(part => part !== '').join(', ');
}

/** Which group a setting belongs to, by the start of its name. The first match wins. */
const GROUPS: readonly (readonly [string, RegExp])[] = [
  ['Palette: each brand\'s own raw values', /^--palette-/],
  ['Colour', /^--color-(?!scheme)/],
  ['Colour scheme', /^--color-scheme$/],
  ['Type', /^--(font-|text-|heading-|display-)/],
  ['Shape and spacing', /^--(radius-|space-|tap-|rule-|icon-|avatar-size|dot-size|tick-size|text-area-min|scroll-max)/],
  ['Cards', /^--card-/],
  ['Buttons', /^--button-/],
  ['Fields and ticks', /^--(field-|pick-|tier-)/],
  ['Badges, marks, avatars and quotes', /^--(badge-|mark-|avatar-|quote-|title-)/],
  ['Overlays: dialog, tooltip, panels', /^--(dialog-|tip-|overlay-|highlight-)/],
  ['Motion', /^--motion-/],
];
const groupOf = (name: string): string => GROUPS.find(([, pattern]) => pattern.test(name))?.[0] ?? 'Other';

function brandSettingsPage(definition: Definition): OutputFile {
  const { manifest, optionalSettings, floors } = definition;
  const held = heldKinds(definition);
  const resolved = resolvedTokens(definition);
  const ids = manifest.brands;
  const heads = ids.map(id => `${id}: ${manifest.brandNames[id] ?? id}`);
  const valueIn = (id: string, name: string): string => {
    const value = resolved[id]?.[name];
    return value === undefined ? 'not set' : code(value);
  };

  const sharedNames = Object.keys(definition.sharedTokens);
  const brandNames = new Set<string>();
  for (const id of ids) for (const name of Object.keys(definition.brands[id] ?? {})) brandNames.add(name);
  const palette = [...brandNames].filter(name => name.startsWith('--palette-')).sort();
  const optional = Object.keys(optionalSettings);
  const required = [...brandNames].filter(name => !name.startsWith('--palette-') && !(name in optionalSettings));

  const lines: string[] = [
    '# Brand settings',
    '',
    NOTE,
    '',
    `A brand is one file of settings. Every block draws itself from them and holds no colour, size or timing of its own. This definition has ${ids.length} brands: ${ids.map(id => `${code(id)} (${manifest.brandNames[id] ?? id})`).join(', ')}. Values below are the final values, with every ${code('var(--name)')} followed through.`,
    '',
    'Read [brands](../brands.md) for how to add or change a brand, and what each group is for.',
    '',
    '## Settings every brand must set',
    '',
    `There are ${required.length}. A brand that leaves one out, or sets one the others do not, is refused (IR501, IR502).`,
    '',
  ];
  for (const [title] of GROUPS) {
    const inGroup = required.filter(name => groupOf(name) === title);
    if (inGroup.length === 0) continue;
    lines.push(`### ${title}`, '', ...table(['Setting', 'Takes', ...heads], inGroup.map(name => [code(name), takes(held.get(name)?.[0]), ...ids.map(id => valueIn(id, name))])), '');
  }
  const other = required.filter(name => groupOf(name) === 'Other');
  if (other.length > 0) lines.push('### Other', '', ...table(['Setting', 'Takes', ...heads], other.map(name => [code(name), takes(held.get(name)?.[0]), ...ids.map(id => valueIn(id, name))])), '');

  lines.push(
    '## Scales',
    '',
    'What every setting a step reads takes, whether the brand must set it or not (0129). `brands/scales.json` says it.',
    '',
    ...table(['Scale', 'Its steps take', 'Settings'], Object.entries(definition.scales).map(([name, scale]) => [code(name), takes(scale), scale.steps.flatMap(step => stepReads(scale, step)).map(code).join(' ')])),
    '',
    '## Optional settings',
    '',
    'A brand may leave these out. It is then given the default, so every brand still ends up with the same list.',
    '',
    ...table(['Setting', 'Takes', 'Default', 'What it does', ...heads], optional.map(name => [code(name), takes(held.get(name)?.[0]), code(optionalSettings[name]?.default ?? ''), optionalSettings[name]?.purpose ?? '', ...ids.map(id => valueIn(id, name))])),
    '',
    '## Palette',
    '',
    'Raw values. Each brand has its own, and only that brand uses them. Everything else points at them.',
    '',
    ...table(['Setting', ...heads], palette.map(name => [code(name), ...ids.map(id => (name in (definition.brands[id] ?? {}) ? valueIn(id, name) : '-'))])),
    '',
    '## Shared settings',
    '',
    'The same in every brand. They live in the base, `packages/definition/base/brands/shared.css`.',
    '',
    ...table(['Setting', 'Value'], sharedNames.map(name => [code(name), code(definition.sharedTokens[name] ?? '')])),
    '',
    '## Changing a setting on a page',
    '',
    `A page may change a setting while it runs, on the element that carries ${code('data-brand')} (see [brands](../brands.md#change-a-setting-live-on-a-page)). Every setting keeps the brand file's name there, except these:`,
    '',
    ...table(
      ['In the brand file', 'On a page'],
      [...new Set([...required, ...optional, ...sharedNames])]
        .filter(name => webSettingName(name) !== name || BUILT_SETTINGS.includes(name))
        .sort()
        .map(name => [code(name), BUILT_SETTINGS.includes(name) ? 'Read when the stylesheet is written, so a page cannot change it' : code(webSettingName(name))]),
    ),
    '',
    '## Readability floors',
    '',
    `A floor is a pair that must stay readable. The check refuses a brand that goes under one (IR505). Text pairs need 4.5 (WCAG 1.4.3). Pairs marked non-text, such as an edge, a ring or a fill, need 3 (WCAG 1.4.11). The last columns are each brand's measured contrast for the pair.`,
    '',
    ...table(
      ['Text', 'On', 'Least', 'Kind', 'Why', ...ids.map(id => `Brand ${id}`)],
      floors.map(floor => [
        code(floor.text),
        code(floor.on),
        String(floor.min),
        floor.kind ?? 'text',
        floor.why,
        ...ids.map(id => {
          const text = resolved[id]?.[floor.text];
          const surface = resolved[id]?.[floor.on];
          const measured = text === undefined || surface === undefined ? undefined : contrast(text, surface);
          return measured === undefined ? 'not measurable' : measured.toFixed(2);
        }),
      ]),
    ),
    '',
  );
  for (const id of ids) {
    for (const side of SIDE_NAMES) {
      const differs = sideOf(definition, id, side);
      if (differs === undefined) continue;
      const laid = resolvedTokens(withSide(definition, id, side))[id] ?? {};
      const [heading, column, reader, anchor] = SIDE_DOCS[side];
      lines.push(
        `## Brand ${id}, its ${SIDE_WORDS[side]}`,
        '',
        `What ${code(sideFile(id, side))} writes: only what differs when the reader ${reader} ([brands](../brands.md#${anchor})). Everything else is as brand ${code(id)} sets it${side === 'dark.more-contrast' ? ' on its dark side' : ''}.`,
        '',
        ...table(['Setting', heading, column], Object.keys(differs).map(name => [code(name), name in (definition.brands[id] ?? {}) ? (side === 'dark.more-contrast' ? code(resolvedTokens(withSide(definition, id, 'dark'))[id]?.[name] ?? '') : valueIn(id, name)) : '-', code(laid[name] ?? '')])),
        '',
      );
    }
  }
  return { path: 'brand-settings.md', content: `${lines.join('\n').replace(/\n+$/, '')}\n` };
}

function leftOutPage(definition: Definition): OutputFile {
  const lines: string[] = [
    '# Left out on purpose',
    '',
    NOTE,
    '',
    `Some things are kept off the shared list on purpose, each with a written reason. A page that asks for one is refused (IR120) and told what to use instead. A company may still register its own block under one of these names. This definition leaves out ${definition.leftOut.length}.`,
    '',
    'The list is `left-out.json`. See [concepts](../concepts.md#things-left-out-on-purpose).',
    '',
  ];
  for (const item of definition.leftOut) {
    lines.push(`## ${item.name}`, '');
    lines.push(`- **Other names:** ${(item.aliases ?? []).length === 0 ? 'none' : (item.aliases ?? []).map(code).join(', ')}`);
    lines.push(`- **Why it is left out:** ${item.reason}`);
    lines.push(`- **What to do instead:** ${item.instead}`);
    lines.push(`- **Use:** ${(item.use ?? []).length === 0 ? 'nothing on the list yet' : (item.use ?? []).map(name => linkTo(definition, name, 'other')).join(', ')}`);
    lines.push('');
  }
  return { path: 'left-out.md', content: `${lines.join('\n').replace(/\n+$/, '')}\n` };
}

/** The formatters (0067): each one's kind, its settings, and its worked cases, which every platform's code must give. */
function formattersPage(definition: Definition): OutputFile {
  const all = Object.entries(definition.formatters ?? {}).sort(([a], [b]) => a.localeCompare(b, 'en'));
  const lines: string[] = [
    '# Formatters',
    '',
    NOTE,
    '',
    `A formatter writes a value as words for the page's language and region (record 0067). A bind names one with \`as\`, and the content layer writes the value with the platform's own \`Intl\`. A value that is missing, or not a value the formatter shows, gives the language's word \`${MISSING_WORD}\`, never a symbol typed into a block. A company adds its own in its \`formatters.json\`, as one of the coded kinds with its settings. This definition has ${all.length} formatters.`,
    '',
    '```json',
    '{ "text": { "text": { "@order.total as money": { "currency": "@order.currency" } } } }',
    '{ "link": { "label": "@page.label as number" } }',
    '```',
    '',
    ...table(['Name', 'Kind', 'Purpose'], all.map(([name, formatter]) => [`[${name}](#${name})`, code(formatter.kind), cell(formatter.purpose)])),
    '',
  ];
  for (const [name, formatter] of all) {
    lines.push(`## ${name}`, '', formatter.purpose, '', `- **Kind:** ${code(formatter.kind)}`);
    const settings = Object.entries(formatter).filter(([key]) => !['purpose', 'kind', 'cases'].includes(key));
    for (const [key, value] of settings) lines.push(`- **${key}:** ${code(JSON.stringify(value))}`);
    const args = FORMATTER_ARGS[formatter.kind] ?? [];
    if (args.length > 0) lines.push(`- **A bind may hand it:** ${args.map(code).join(', ')}`);
    lines.push('', ...table(['Value', 'Language', 'Handed', 'Gives'], formatter.cases.map(example => [code(JSON.stringify(example.value)), code(example.language), example.args === undefined ? '' : code(JSON.stringify(example.args)), cell(example.gives)])), '');
  }
  return { path: 'formatters.md', content: `${lines.join('\n').replace(/\n+$/, '')}\n` };
}

/** The named helpers (0008, 0069): each one's value, args and answer, and the worked cases every platform's code must give. */
function helpersPage(definition: Definition): OutputFile {
  const all = Object.entries(definition.helpers).sort(([a], [b]) => a.localeCompare(b, 'en'));
  const gives = (helper: (typeof all)[number][1]): string => (helper.keepsShape === true ? 'the shape of its value' : typeText(helper.returns));
  const lines: string[] = [
    '# Helpers',
    '',
    NOTE,
    '',
    `A helper is a small pure function with a name, shapes and worked cases. A bind passes its value through one with \`via\`, and hands it the rest in args, each a value or another bind, so helpers compose by nesting (record 0069). A structure never holds a formula. A site adds its own as steps, each one of these (record 0084). In the list helpers an item is known by its \`key\` field, as words, or by itself when it has none. This definition has ${all.length} helpers.`,
    '',
    '```json',
    '{ "set": { "local.right": { "@local.right": "added", "with": { "@local.left": "kept", "keys": "@local.ticked" } } } }',
    '{ "when": { "@props.active": "compare", "is": "above", "than": { "@step.key": "place-of", "in": "@props.steps" } } }',
    '```',
    '',
    ...table(['Name', 'Passed', 'Gives', 'Purpose'], all.map(([name, helper]) => [`[${name}](#${name})`, helper.value === undefined ? 'any' : cell(typeText(helper.value)), cell(gives(helper)), cell(helper.purpose)])),
    '',
  ];
  for (const [name, helper] of all) {
    lines.push(`## ${name}`, '', helper.purpose, '', `- **Passed:** ${helper.value === undefined ? 'any value' : cell(typeText(helper.value))}`, `- **Gives:** ${cell(gives(helper))}`);
    const required = new Set(helper.takes?.required ?? []);
    for (const [arg, shape] of Object.entries(helper.takes?.properties ?? {})) {
      const kind = shape.enum !== undefined ? shape.enum.map(one => code(JSON.stringify(one))).join(', ') : cell(typeText(shape));
      lines.push(`- **${code(arg)}**${required.has(arg) ? '' : ' (may be left out)'}: ${kind}. ${cell(shape.description ?? '')}`.trimEnd());
    }
    lines.push('', ...table(['Value', 'Handed', 'Gives'], helper.cases.map(example => [code(JSON.stringify(example.value)), example.args === undefined ? '' : code(JSON.stringify(example.args)), code(JSON.stringify(example.gives))])), '');
  }
  return { path: 'helpers.md', content: `${lines.join('\n').replace(/\n+$/, '')}\n` };
}

/**
 * The reference pages, worked out from a definition. Paths are relative to the reference folder.
 * `base` is the top of the repository, so a card's file is written the way a reader finds it.
 */
export function referenceFiles(definition: Definition, base: string = dirname(definition.root)): OutputFile[] {
  return [blocksPage(definition, base), behavioursPage(definition, base), compositionsPage(definition, base), formattersPage(definition), helpersPage(definition), brandSettingsPage(definition), leftOutPage(definition)];
}
