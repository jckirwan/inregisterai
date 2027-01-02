import { FONT_SYNTHESIS, MOST_BRAND_VALUE, MOST_DEEP, MOST_SETTING_NAME, PAPER, followsTooFar, composite, contrastOfColours, gradientStops, heldKinds, isExtent, isPlace, kindFault, kindWords, offStep, settingTakes, stepReads, measureContrast, parseColour, referencesIn, resolveToken, ownValue, writtenSettings } from '@inregister/definition';
import { printTokens } from '@inregister/definition';
import type { Colour } from '@inregister/definition';
import type { Definition, Floor, KindRule, SettingKind, Tokens } from '@inregister/definition';
import { checkFocusRing } from './focus-ring.ts';
import { error, quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { dayFloors } from './day-floors.ts';
import { lineFloors } from './line-floors.ts';
import { menuFloors } from './menu-floors.ts';
import { navFloors } from './nav-floors.ts';
import { tickFloors, tickUses } from './tick-floors.ts';
import { fieldLookFloors, fieldZoom } from './field-look-floors.ts';
import { floorNotAsked, looksNotAsked } from './asked-floors.ts';
import { faintAsked, fillFloors } from './fill-floors.ts';
import { chosenRowFloors, rowFloors, toggleHoverFloors } from './row-floors.ts';
import { checkButtonFills } from './button-floors.ts';
import { clearEdgeFill, clearEdgeFloors, edgesOverFill } from './clear-edge-floors.ts';
import { pressFloors } from './press-floors.ts';
import { worstOverAnything } from './behind.ts';
import { raisedFloor } from './contrast.ts';
import { WASH_DIRECTIONS, washPoints } from './wash-gradient.ts';

/**
 * Brands.
 *
 * IR501 a brand does not set something the other brands set
 * IR502 a brand sets something the other brands do not
 * IR503 a setting points at another setting that is not in the same brand or the shared file
 * IR504 a setting's value cannot be worked out (the settings point at each other in a circle)
 * IR505 a brand breaks a floor: text is not readable enough on its background
 * IR506 (warning) a floor cannot be measured, because a value is not a colour the check can read
 * IR507 a floor names a setting a brand does not have
 * IR508 a brand does not set something the blocks of the released library read
 * IR509 (warning) a floor cannot be measured, because a see-through colour has no solid colour behind it
 * IR514 a setting's name or value holds CSS punctuation or a function that would change the stylesheet around it
 * IR515 a step of a scale has a name that is not plain (letters, digits and hyphens); it is raised in scales.ts
 * IR517 `--font-synthesis` is not auto, none, or a list of weight, style, small-caps and position
 * IR518 a page backdrop layer is not what the page frame can draw: its colour is not one colour the check can read, or its place or size is not a position or a size;
 *       or the grain's strength is not a number from 0 to 1, its colour not one colour, or its tile not one length
 * IR505 (here too) a floor that sits on the page fails where the page backdrop's glows, or its grain, are strongest
 * IR522 a floor fails on paper: with the brand's print inks on white, words or an edge are not readable enough (0032)
 * IR523 a print size or margin is under the product's least, or cannot be read: body text under 10.5pt (14px), a margin
 *       under 5mm, or a margin that is not one to four lengths (0032)
 * IR524 a toast time (`--notice-time`) is under 5s, or is not one plain time (#226)
 * IR525 a setting that holds the page (`--menu-hold-page`, `--select-hold-page`) is not hold or free (#280)
 * IR529 `--reason-place` is not below, beside or request
 * IR532 `--required-mark` is not none, asterisk or asterisk-danger
 * IR534 the action wash's gradient cannot be drawn or measured: its direction is not listed, or a colour is not solid (0111)
 * IR531 a `--site-*-hsl` setting is not three HSL numbers, which the site wraps in `hsl()` (0099)
 * IR536 a brand writes a value that is not of the setting's kind (0129)
 * IR537 an optional setting says no kind, or not all of it (0129)
 * IR548 (warning) a length typed between two of its setting's steps (0138)
 * IR535 (warning) a field's own size is under 16px on a phone, where an iPhone zooms in (0117); it is raised in field-look-floors.ts
 * IR528 a button that keeps its own fill has words that cannot be read on it (#350); it is raised in button-floors.ts
 * IR533 (warning) a tone in a filled stack, which is not drawn there (0090); it is raised in button-floors.ts
 * IR560 a tree's chosen row would differ by its fill alone: a weight under 600 with no mark (0313)
 */
export function checkBrands(definition: Definition): Problem[] {
  const out = problemList();
  checkSameList(definition, out);
  // A shared optional setting is read in each brand that takes it, so what it points at is checked there.
  checkPointers('shared', Object.fromEntries(Object.entries(definition.sharedTokens).filter(([name]) => !Object.hasOwn(definition.optionalSettings, name))), definition.sharedTokens, out);
  checkKinds(definition, out);
  const held = heldKinds(definition);
  checkText('shared', definition.sharedTokens, out, definition);
  checkSynthesis('shared', definition.sharedTokens, out);
  checkHolds('shared', definition.sharedTokens, out);
  checkReasonPlace('shared', definition.sharedTokens, out);
  checkRequiredMark('shared', definition.sharedTokens, out);
  checkSmallLeading('shared', definition.sharedTokens, definition.sharedTokens, out);
  checkParts('shared', definition.sharedTokens, {}, out);
  checkWashParts('shared', definition.sharedTokens, definition.sharedTokens, new Set(), out);
  const read = floorsRead(definition);
  for (const [id, tokens] of Object.entries(definition.brands)) {
    // A value filled in from the shared file is said once, at the shared file, so these read only the rest.
    const taken = new Set((ownValue(definition.filled, id) ?? []).filter(name => Object.hasOwn(definition.sharedTokens, name)));
    const own = writtenSettings(tokens, [...taken]);
    checkText(id, own, out, definition);
    checkValues(id, own, definition, held, out);
    checkTitleFill(id, tokens, definition, out);
    checkSynthesis(id, own, out);
    checkHolds(id, own, out);
    checkReasonPlace(id, own, out);
    checkRequiredMark(id, own, out);
    checkSmallLeading(id, own, definition.sharedTokens, out);
    checkParts(id, tokens, definition.sharedTokens, out);
    checkWashParts(id, tokens, definition.sharedTokens, taken, out);
    checkRequired(id, tokens, definition, out);
    checkPointers(id, tokens, definition.sharedTokens, out, taken);
    // A tint is made of colours the floors above already read, so only a failed floor is news here: a colour that cannot be
    // measured has been said once, not once more for every tint.
    const tinted: Problem[] = [];
    const { floors, hover } = brandFloors(definition, tokens, read);
    for (const one of floors) checkFloor(id, one.tokens, definition.sharedTokens, one.floor, one.tinted ? tinted : out);
    out.push(...tinted.filter(problem => problem.code === 'IR505'));
    checkWashGradient(id, tokens, definition, hover, out);
    const drawn = definition.floors.filter(floor => !floorNotAsked(definition, tokens, read.unasked, floor));
    checkBackdrop(id, tokens, definition, drawn, out);
    checkPaper(id, tokens, definition, drawn, out);
    checkTimes(id, tokens, out);
    checkFocusRing(id, tokens, definition.sharedTokens, out);
    checkTreeMark(id, tokens, definition.sharedTokens, out);
  }
  out.push(...checkButtonFills(definition), ...fieldZoom(definition));
  return out;
}

/** What the floors of every brand are read from, worked out once for a definition. */
function floorsRead(definition: Definition) {
  const rows = rowFloors(definition);
  return { faint: faintAsked(definition), unasked: looksNotAsked(definition), rows, menus: menuFloors(definition), fields: fieldLookFloors(definition), ticks: tickUses(definition), rowLooks: [...new Set(rows.floors.map(floor => floor.on))] };
}

/** A tint of a tone or a data colour (0184). */
const TINT = /^--wash-(?:info|pale|data-\d+)$/;

/**
 * The floor of each edge a brand gives a wash of its own (0184). Left to the product an edge is a colour the floors above already
 * hold against the page, so only the brand's own is measured.
 */
function washEdgeFloors(definition: Definition, tokens: Tokens): Floor[] {
  return Object.entries(definition.optionalSettings)
    .filter(([name, setting]) => /^--wash-[a-z0-9-]+-edge$/.test(name) && tokens[name] !== undefined && tokens[name] !== setting.default)
    .map(([name]) => ({ text: name, on: '--color-surface', min: 3, kind: 'non-text', why: 'The edge that matches a wash must be seen on the page.' }));
}

/** Whether a floor is on such a tint as the product mixes it: the brand wrote none of it. */
function mixedTint(definition: Definition, tokens: Tokens, floor: Floor): boolean {
  return TINT.test(floor.on) && tokens[floor.on] === definition.optionalSettings[floor.on]?.default;
}

interface BrandFloor {
  readonly tokens: Tokens;
  readonly floor: Floor;
  /** A floor on a tint, of which only a failure is said. */
  readonly tinted: boolean;
}

/** Every floor one brand is held to, each with the settings it is read in. */
function brandFloors(definition: Definition, tokens: Tokens, read: ReturnType<typeof floorsRead>): { readonly floors: readonly BrandFloor[]; readonly hover: ReturnType<typeof toggleHoverFloors> } {
  const { faint, unasked, rows, menus, fields, ticks, rowLooks } = read;
  const asked = definition.floors.filter(floor => !floorNotAsked(definition, tokens, unasked, floor));
  const shared = definition.sharedTokens;
  const hover = toggleHoverFloors(definition, tokens);
  const onRows = { ...tokens, ...rows.tints };
  const onHover = { ...tokens, ...hover.tints };
  const press = pressFloors(definition, tokens);
  const clear = clearEdgeFloors(definition, tokens);
  const at = (on: Tokens, floors: readonly Floor[], tinted = false): BrandFloor[] => floors.map(floor => ({ tokens: on, floor: raisedFloor(definition, floor), tinted }));
  // An edge over its fill is measured in the colour it is seen in.
  const edges = edgesOverFill(definition, tokens);
  const overFill = (floor: Floor): boolean => ownValue(edges, floor.text) !== undefined;
  const floors = [
    ...at({ ...tokens, ...edges }, asked.filter(overFill)),
    ...at(tokens, [...asked.filter(floor => !overFill(floor) && !mixedTint(definition, tokens, floor)), ...washEdgeFloors(definition, tokens), ...fillFloors(definition, tokens, faint), ...chosenRowFloors(tokens), ...fields, ...menus]),
    ...at(tokens, asked.filter(floor => mixedTint(definition, tokens, floor)), true),
    // A surface the brand does not have is already told by its own floor, so only what the line adds is read here.
    ...at(tokens, lineFloors(definition, tokens).filter(floor => resolveToken(floor.on, tokens, shared) !== undefined)),
    ...at(tokens, navFloors(definition, tokens)),
    ...at(tokens, dayFloors(tokens, shared)),
    ...at(tokens, treeFloors(tokens, shared)),
    ...at(tokens, todayFloors(tokens, shared)),
    ...at(tokens, dialFloors(tokens, shared)),
    ...at(onRows, rows.floors, true),
    ...at(onHover, hover.floors, true),
    ...at({ ...tokens, ...press.tints }, press.floors, true),
    ...at({ ...tokens, ...clear.tints }, clear.floors, true),
    ...at(onRows, tickFloors(ticks, tokens, shared, rowLooks), true),
  ];
  return { floors, hover };
}

export interface PairContrast {
  readonly ratio: number;
  /** The settings read as the pair is drawn: another stands in for one the brand leaves unset. */
  readonly drawn: readonly [string, string];
}

/**
 * The contrast of each pair of settings a floor reads in one brand, by the pair as the floor asks for it, and the least where
 * it is read more than once. A pair that cannot be measured is left out, and so is a floor on a tint the product mixes: the
 * tint moves with the colour it is mixed from, and is held to its floor.
 */
export function floorContrasts(definition: Definition, id: string): ReadonlyMap<string, PairContrast> {
  const out = new Map<string, PairContrast>();
  const tokens = definition.brands[id] ?? {};
  const shared = definition.sharedTokens;
  const { floors } = brandFloors(definition, tokens, floorsRead(definition));
  for (const { tokens: on, floor: asked } of [...floors.filter(one => !one.tinted), ...titleFloors(definition, tokens), ...wordsFloors(definition, tokens)]) {
    const floor = drawnFloor(asked, on, shared);
    if (floor === undefined) continue;
    const [text, surface] = [resolveToken(floor.text, on, shared), resolveToken(floor.on, on, shared)];
    if (text === undefined || surface === undefined) continue;
    let ratio: number | undefined;
    if (floor.behind === 'anything') {
      const [words, layer] = [parseColour(text), parseColour(surface)];
      if (words !== undefined && layer !== undefined && words.alpha === 1) ratio = worstOverAnything(words, [layer]).ratio;
    } else {
      const measured = measureContrast(text, surface, floor.on === '--color-surface' ? undefined : resolveToken('--color-surface', on, shared));
      if (measured.kind === 'ratio') ratio = measured.ratio;
    }
    const pair = `${asked.text} on ${asked.on}`;
    if (ratio !== undefined && ratio < (out.get(pair)?.ratio ?? Infinity)) out.set(pair, { ratio, drawn: [floor.text, floor.on] });
  }
  return out;
}

/** The settings of the wash's gradient, and what each must be on its own. */
const WASH_PARTS: readonly { readonly name: string; readonly bad: (value: string) => boolean; readonly said: (value: string) => string; readonly fix: string }[] = [
  {
    name: '--wash-action-direction',
    bad: value => !WASH_DIRECTIONS.includes(value.trim()),
    said: value => `"--wash-action-direction" is "${value}", which is not a direction the wash is drawn in.`,
    fix: `Write one of ${quoteList(WASH_DIRECTIONS)}, or leave it out.`,
  },
  {
    name: '--wash-action-end',
    bad: value => value !== 'initial' && (parseColour(value)?.alpha ?? 0) < 1,
    said: value => `the wash to "--wash-action-end" (${value}) cannot be measured, since it must be a solid colour the check can read.`,
    fix: 'Write a solid colour, such as #123a63, or leave "--wash-action-end" out for a wash of one colour.',
  },
];

/**
 * IR534: the direction is one the product draws and the second colour is solid (0111). A fault written in the shared file is
 * said once, at that file. One that only shows in the brand that reads it, as a `var(...)` does, names that file too.
 */
function checkWashParts(id: string, tokens: Tokens, shared: Tokens, taken: ReadonlySet<string>, out: Problem[]): void {
  for (const { name, bad, said, fix } of WASH_PARTS) {
    const written = ownValue(tokens, name);
    const value = written === undefined ? undefined : resolveToken(name, tokens, shared);
    if (written === undefined || value === undefined || !bad(value)) continue;
    const fromShared = id === 'shared' || taken.has(name);
    // A literal in the shared file is said by the shared file's own pass.
    if (id !== 'shared' && fromShared && referencesIn(written).length === 0) continue;
    const where = `brands/${fromShared ? 'shared' : id}.css: ${name}`;
    if (out.some(one => one.code === 'IR534' && one.where === where)) continue;
    out.push(error('IR534', `In ${fromShared ? 'the shared settings' : `brand "${id}"`}, ${said(value)}`, where, fix));
  }
}

/**
 * IR505: the action wash drawn from one colour to another (0111). Every floor on the wash holds at both ends and between
 * them. A floor its first colour already fails is said by the floor itself.
 */
function checkWashGradient(id: string, tokens: Tokens, definition: Definition, hover: { readonly tints: Tokens; readonly floors: readonly Floor[] }, out: Problem[]): void {
  const file = `brands/${id}.css`;
  const shared = definition.sharedTokens;
  const end = resolveToken('--wash-action-end', tokens, shared);
  if (end === undefined || end === 'initial') return;
  const points = washPoints(tokens, shared);
  if (points === undefined) {
    // A second colour that is at fault is told above. What is left is the first colour, which is the brand's.
    if ((parseColour(end)?.alpha ?? 0) === 1) out.push(error('IR534', `In brand "${id}", the wash from "--wash-action" (${resolveToken('--wash-action', tokens, shared)}) to "--wash-action-end" (${end}) cannot be measured, since both must be solid colours the check can read.`, `${file}: --wash-action`, 'Write "--wash-action" as a solid colour, such as #123a63, or leave "--wash-action-end" out for a wash of one colour.'));
    return;
  }
  const tinted = hover.floors.filter(floor => hover.tints[floor.on]?.includes('var(--wash-action))') === true);
  for (const asked of [...definition.floors.filter(floor => floor.on === '--wash-action'), ...tinted]) {
    const floor = drawnFloor(raisedFloor(definition, asked), tokens, shared);
    if (floor === undefined) continue;
    const text = resolveToken(floor.text, tokens, shared);
    if (text === undefined) continue;
    const measured = points.flatMap(point => {
      const under = floor.on === '--wash-action' ? point.colour : resolveToken(floor.on, { ...tokens, ...hover.tints, '--wash-action': point.colour }, shared);
      const got = under === undefined ? undefined : measureContrast(text, under);
      return got?.kind === 'ratio' ? [{ point, ratio: got.ratio }] : [];
    });
    const worst = measured.reduce<(typeof measured)[number] | undefined>((least, one) => (least === undefined || one.ratio < least.ratio ? one : least), undefined);
    if (worst === undefined || worst.ratio >= floor.min || (measured[0]?.ratio ?? 0) < floor.min) continue;
    out.push(error('IR505', `In brand "${id}", "${floor.text}" (${text}) on "${floor.on}" has a contrast of ${worst.ratio.toFixed(2)} at ${worst.point.at}% of the way to "--wash-action-end", where the wash is ${worst.point.colour}. The least allowed is ${floor.min}. ${floor.why}`, `${file}: ${floor.text} on ${floor.on}`, `Move "--wash-action-end" nearer "--wash-action", or both further from "${floor.text}", until the contrast is at least ${floor.min} all the way.`));
  }
}

/** The layers of the page backdrop: soft glows the page frame draws behind everything, each from a brand colour (#132). */
export const BACKDROP_LAYERS = [1, 2, 3] as const;

const LENGTH = /^(0|-?\d*\.?\d+(px|rem|em|vw|vh|vmin|vmax|dvh|svh|lvh))$/;

/**
 * IR518 and IR505: the page backdrop. Each layer's colour must be one colour (a see-through brand colour such as
 * `color-mix(in srgb, var(--palette-cyan) 14%, transparent)`), its place a position and its size a size, so the frame's
 * gradient is always one the product writes. Then every floor that sits on the page must hold where all the glows meet at
 * their strongest, laid over the page colour, since words and edges on the page may sit over any of them.
 */
function checkBackdrop(id: string, tokens: Tokens, definition: Definition, floors: readonly Floor[], out: Problem[]): void {
  const file = `brands/${id}.css`;
  const shared = definition.sharedTokens;
  const glows: { setting: string; colour: Colour }[] = [];
  for (const layer of BACKDROP_LAYERS) {
    const setting = `--page-backdrop-${layer}`;
    const value = resolveToken(setting, tokens, shared);
    if (value === undefined) continue;
    const colour = parseColour(value);
    if (colour === undefined) {
      out.push(error('IR518', `In brand "${id}", "${setting}" (${value}) is not one colour the check can read, so the page backdrop would not be built from a brand colour.`, `${file}: ${setting}`, `Write "${setting}" as one colour, usually a see-through brand colour such as color-mix(in srgb, var(--palette-name) 14%, transparent), or transparent to turn the layer off.`));
    } else if (colour.alpha > 0) glows.push({ setting, colour });
    const place = resolveToken(`${setting}-at`, tokens, shared);
    if (place !== undefined && !isPlace(place)) {
      out.push(error('IR518', `In brand "${id}", "${setting}-at" (${place}) is not a place on the page.`, `${file}: ${setting}-at`, `Write "${setting}-at" as one or two of a percentage, a length, left, center, right, top or bottom, such as "20% 0%".`));
    }
    const size = resolveToken(`${setting}-size`, tokens, shared);
    if (size !== undefined && !isExtent(size)) {
      out.push(error('IR518', `In brand "${id}", "${setting}-size" (${size}) is not the size of a glow.`, `${file}: ${setting}-size`, `Write "${setting}-size" as one length for a circle, such as "40rem", or two lengths or percentages for an ellipse, across then down, such as "60% 50%".`));
    }
  }
  const grain = checkGrain(id, tokens, shared, file, out);
  if (glows.length === 0 && grain === undefined) return;
  const pageValue = resolveToken('--color-surface', tokens, shared);
  const page = pageValue === undefined ? undefined : parseColour(pageValue);
  // A see-through page colour is warned about by the page's own floors (IR509), so there is nothing solid to lay the glows on.
  if (page === undefined || page.alpha < 1) return;
  const glowing = glows.reduce((below, glow) => composite(glow.colour, below), page);
  // The worst places on the page: where the glows are strongest, and where a grain at its strongest lies on the bare page or
  // on the glows. The grain may make a place lighter or darker, so each is measured, and the first that fails is said.
  const places: { under: Colour; layers: string[] }[] = [];
  if (glows.length > 0) places.push({ under: glowing, layers: glows.map(glow => glow.setting) });
  if (grain !== undefined) {
    places.push({ under: composite(grain, page), layers: ['--page-grain'] });
    if (glows.length > 0) places.push({ under: composite(grain, glowing), layers: [...glows.map(glow => glow.setting), '--page-grain'] });
  }
  for (const asked of floors) {
    const floor = drawnFloor(raisedFloor(definition, asked), tokens, shared);
    if (floor?.on !== '--color-surface') continue;
    const textValue = resolveToken(floor.text, tokens, shared);
    const text = textValue === undefined ? undefined : parseColour(textValue);
    if (text === undefined) continue;
    for (const { under, layers } of places) {
      const ratio = contrastOfColours(text.alpha < 1 ? composite(text, under) : text, under);
      if (ratio >= floor.min) continue;
      const grained = layers.includes('--page-grain');
      out.push(
        error(
          'IR505',
          `In brand "${id}", "${floor.text}" (${textValue}) on the page where its backdrop ${grained ? (layers.length > 1 ? 'glows and grain are' : 'grain is') : 'glows are'} strongest (rgb(${under.rgb.join(' ')}), ${quoteList(layers)} over "--color-surface") has a contrast of ${ratio.toFixed(2)}. The least allowed is ${floor.min}. ${floor.why}`,
          `${file}: ${floor.text} on ${layers.join(' + ')}`,
          grained
            ? `Make the grain fainter (a smaller --page-grain) or its colour nearer the page colour, or the glows fainter, until the contrast is at least ${floor.min}.`
            : `Make the backdrop glows fainter (a smaller share in color-mix) or pick colours nearer the page colour, until the contrast is at least ${floor.min}.`,
        ),
      );
      break;
    }
  }
}

const STRENGTH = /^(0|1|0?\.\d+|1\.0+)$/;

/**
 * IR518: the grain over the page backdrop (issue 146). Its strength is a number from 0 to 1, its colour one colour the check can
 * read, and its tile one length, so the grain the frame draws is always the product's. Gives the grain's colour at its
 * strongest, for the floors, or nothing when the grain is off or cannot be read.
 */
function checkGrain(id: string, tokens: Tokens, shared: Tokens, file: string, out: Problem[]): Colour | undefined {
  const strength = resolveToken('--page-grain', tokens, shared);
  const colourValue = resolveToken('--page-grain-color', tokens, shared);
  const size = resolveToken('--page-grain-size', tokens, shared);
  if (strength !== undefined && !STRENGTH.test(strength.trim())) {
    out.push(error('IR518', `In brand "${id}", "--page-grain" (${strength}) is not a number from 0 to 1, so the grain over the page backdrop cannot be drawn or measured.`, `${file}: --page-grain`, 'Write "--page-grain" as a number from 0 to 1, such as 0.05. 0 turns the grain off.'));
    return undefined;
  }
  if (size !== undefined && !(LENGTH.test(size.trim()) && !size.trim().startsWith('-') && size.trim() !== '0')) {
    out.push(error('IR518', `In brand "${id}", "--page-grain-size" (${size}) is not the size of one tile of grain.`, `${file}: --page-grain-size`, 'Write "--page-grain-size" as one length greater than 0, such as 180px.'));
  }
  const colour = colourValue === undefined ? undefined : parseColour(colourValue);
  if (colourValue !== undefined && colour === undefined) {
    out.push(error('IR518', `In brand "${id}", "--page-grain-color" (${colourValue}) is not one colour the check can read, so the grain could not be measured against the floors.`, `${file}: --page-grain-color`, 'Write "--page-grain-color" as one colour, such as var(--color-text) or #ffffff.'));
    return undefined;
  }
  const amount = Number(strength ?? '0');
  if (colour === undefined || amount === 0 || colour.alpha === 0) return undefined;
  return { rgb: colour.rgb, alpha: colour.alpha * amount };
}

/** A brand value may not hold what would end its declaration, open a rule, a comment or a fetch, or carry a hidden character. */
const UNSAFE_VALUE = /[;{}<\\\u0000-\u001f\u007f]|\/\*|\*\/|@import|url\(|expression\(/i;
const SETTING_NAME = /^--[A-Za-z0-9_-]+$/;

/** The only functions a brand value may call. Anything else could fetch a file or draw from one. */
export const ALLOWED_FUNCTIONS: readonly string[] = ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix', 'calc', 'var', 'clamp', 'min', 'max', 'cubic-bezier', 'steps'];

/** Do the quotes in a value close? A string may not run past the end of its declaration. */
function quotesBalance(value: string): boolean {
  let open: string | undefined;
  for (const char of value) {
    if (open === undefined && (char === '"' || char === "'")) open = char;
    else if (char === open) open = undefined;
  }
  return open === undefined;
}

/** Says whether every ( and [ outside a quoted string is closed, in order, so a value cannot open a block that runs past its own declaration. */
function bracketsBalance(value: string): boolean {
  const stack: string[] = [];
  let quote: string | undefined;
  for (const char of value) {
    if (quote !== undefined) {
      if (char === quote) quote = undefined;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(' || char === '[') stack.push(char === '(' ? ')' : ']');
    else if (char === ')' || char === ']') {
      if (stack.pop() !== char) return false;
    }
  }
  return stack.length === 0;
}

/** Says why a setting's name or value cannot be written into a stylesheet, or undefined when it is fine. */
export function unsafeBrandText(name: string, value: string, kind?: SettingKind): string | undefined {
  // The length is held first, so what follows never reads a long text.
  if (name.length > MOST_SETTING_NAME) return `the name "${name.slice(0, 40)}..." is longer than ${MOST_SETTING_NAME} characters`;
  if (value.length > MOST_BRAND_VALUE) return `the value of "${name}" is longer than ${MOST_BRAND_VALUE} characters`;
  if (!SETTING_NAME.test(name)) return `the name "${name}" is not a setting name`;
  // The gradient of a setting of that kind is read whole by its grammar, which takes only colours, places and a direction.
  if (kind === 'gradient' && gradientStops(value) !== undefined) return undefined;
  const found = UNSAFE_VALUE.exec(value);
  if (found !== null) {
    const bad = found[0];
    return `the value of "${name}" holds ${/[\u0000-\u001f\u007f]/.test(bad) ? 'a control character or a new line' : `"${bad}"`}`;
  }
  // A function call is named, and only the plain colour, length and timing functions are allowed.
  // A name starts where its run of letters starts, so a long run is read once. Digits before it are not part of it.
  for (const call of value.matchAll(/(?<![\w-])([\w-]+)\s*\(/g)) {
    const written = (call[1] ?? '').replace(/^\d+/, '');
    if (written === '') continue;
    const fn = written.toLowerCase();
    if (!ALLOWED_FUNCTIONS.includes(fn)) return `the value of "${name}" calls "${written}(", which a brand value may not (it may use ${ALLOWED_FUNCTIONS.join(', ')})`;
  }
  if (!quotesBalance(value)) return `the value of "${name}" has a quote that is never closed`;
  if (!bracketsBalance(value)) return `the value of "${name}" has a bracket that is never closed, or closed before it opens`;
  return undefined;
}

/** IR537: every scale, and every optional setting, says what it takes. A released library is locked, so what it does not say is left alone. */
function checkKinds(definition: Definition, out: Problem[]): void {
  const libraryScales = new Set(definition.libraryScales ?? []);
  const said = new Map<string, string>();
  for (const [name, scale] of Object.entries(definition.scales)) {
    if (scale.kind === undefined && libraryScales.has(name)) continue;
    const fault = kindFault(scale, definition, true);
    if (fault === undefined) for (const setting of scale.steps.flatMap(step => stepReads(scale, step))) said.set(setting, name);
    else out.push(error('IR537', `The scale "${name}" ${fault}, so any value could be written for its steps.`, `brands/scales.json: ${name}`, `Give the scale "${name}" a "kind". A measured kind also takes a "least" and a "most".`));
  }
  const fromLibrary = new Set(definition.libraryOptional ?? []);
  for (const [name, setting] of Object.entries(definition.optionalSettings)) {
    const scale = said.get(name);
    if (scale !== undefined) {
      if (setting.kind !== undefined && !fromLibrary.has(name)) out.push(error('IR537', `The optional setting "${name}" says a kind, and the scale "${scale}" says it for the step that reads it, so the two could disagree.`, `brands/optional.json: ${name}`, `Take "kind", "least", "most" and "values" off "${name}". The scale "${scale}" holds it.`));
      continue;
    }
    // A setting that kinds.json gives a kind, and optional.json a default, has one kind said once.
    if (setting.kind === undefined && (fromLibrary.has(name) || Object.hasOwn(definition.settingKinds ?? {}, name) || readByLibraryScale(definition, name))) continue;
    const fault = kindFault(setting, definition);
    if (fault !== undefined) {
      out.push(error('IR537', `The optional setting "${name}" ${fault}, so any value could be written for it.`, `brands/optional.json: ${name}`, `Give "${name}" a "kind". A measured kind also takes a "least" and a "most", or a "scale" whose steps it names.`));
    }
  }
  for (const [name, rule] of Object.entries(definition.settingKinds ?? {})) {
    const at = `brands/kinds.json: ${name}`;
    const scale = said.get(name);
    const optional = ownValue(definition.optionalSettings, name);
    const where = scale !== undefined ? `the scale "${scale}"` : optional?.kind !== undefined ? 'brands/optional.json' : undefined;
    const fault = kindFault(rule, definition, true);
    if (where !== undefined) out.push(error('IR537', `"${name}" has a kind in brands/kinds.json, and ${where} already says it, so the two could disagree.`, at, `Take "${name}" out of brands/kinds.json.`));
    else if (fault !== undefined) out.push(error('IR537', `The setting "${name}" ${fault}, so any value could be written for it.`, at, `Give "${name}" a "kind". A measured kind also takes a "least" and a "most", or a "scale" whose steps it names.`));
  }
}

/** A step setting of a locked scale with no kind, which a site cannot give one. */
function readByLibraryScale(definition: Definition, name: string): boolean {
  return (definition.libraryScales ?? []).some(scaleName => {
    const scale = ownValue(definition.scales, scaleName);
    return scale !== undefined && scale.kind === undefined && scale.steps.some(step => stepReads(scale, step).includes(name));
  });
}

/** IR548: a length typed for a setting lands on one of its steps. A warning, so a brand written before steps still passes. */
function checkStep(name: string, written: string, rules: readonly KindRule[], fallback: string | undefined, from: string, out: Problem[]): void {
  const where = `brands/${from}.css: ${name}`;
  if (out.some(one => one.code === 'IR548' && one.where === where)) return;
  for (const rule of rules) {
    const off = offStep(rule, written, fallback);
    if (off === undefined) continue;
    const place = from === 'shared' ? 'the shared settings' : `brand "${from}"`;
    out.push(warning('IR548', `In ${place}, "${name}" has the length ${off.typed}, which is between two steps. It goes in steps of ${rule.step}.`, where, `Write ${off.near[0]} or ${off.near[1]}, or point it at a setting, such as var(--space-2).`));
    return;
  }
}

/** IR536: a value a brand writes for a held setting, its own or the shared file's, is of the setting's kind. */
function checkValues(id: string, own: Tokens, definition: Definition, held: ReadonlyMap<string, readonly KindRule[]>, out: Problem[]): void {
  for (const [name, rules] of held) {
    const written = ownValue(own, name) ?? ownValue(definition.sharedTokens, name);
    const tokens = ownValue(definition.brands, id) ?? {};
    const fallback = ownValue(definition.optionalSettings, name)?.default;
    const setting = written === undefined ? undefined : rules.find(rule => !settingTakes(rule, written, definition, tokens, fallback));
    if (written === undefined) continue;
    if (setting === undefined) {
      checkStep(name, written, rules, fallback, ownValue(own, name) === undefined ? 'shared' : id, out);
      continue;
    }
    // A value that only points at one already refused as unsafe is told there.
    const whole = referencesIn(written).length === 0 ? undefined : resolveToken('--', { ...tokens, '--': written }, definition.sharedTokens);
    if (whole !== undefined && unsafeBrandText(name, whole, setting.kind) !== undefined) continue;
    const from = ownValue(own, name) === undefined ? 'shared' : id;
    const where = `brands/${from}.css: ${name}`;
    if (out.some(one => one.code === 'IR536' && one.where === where)) continue;
    const place = from === 'shared' ? 'the shared settings' : `brand "${id}"`;
    out.push(error('IR536', `In ${place}, "${name}" is "${written}", which is not ${kindWords(setting, definition)}.`, where, `Write "${name}" as ${kindWords(setting, definition)}${fallback === undefined ? '' : `, or leave it out to keep "${fallback}"`}.`));
  }
}

/** A setting with a rule of its own is told by that rule, not once more as the wrong kind. */
export function ownRuleFirst(problems: readonly Problem[]): Problem[] {
  const told = new Set(problems.filter(problem => problem.code !== 'IR536' && problem.severity === 'error').map(problem => problem.where));
  return problems.filter(problem => problem.code !== 'IR536' || !told.has(problem.where));
}

/** The least contrast of the title's own letters, which are large words (WCAG 1.4.3). */
const TITLE_FILL_MIN = 3;

/** The floors of a gradient that shows through the title's letters: one for each of its colours. */
function titleFloors(definition: Definition, tokens: Tokens): BrandFloor[] {
  const shared = definition.sharedTokens;
  const fill = resolveToken('--title-fill', tokens, shared);
  const stops = fill === undefined ? undefined : gradientStops(fill);
  const ink = resolveToken('--title-fill-ink', tokens, shared);
  // Letters drawn in a solid colour cover the gradient, and are read by the floors on the text colour.
  if (stops === undefined || ink === undefined || parseColour(ink)?.alpha !== 0) return [];
  const floor = raisedFloor(definition, { text: '--title-fill', on: '--color-surface', min: TITLE_FILL_MIN, kind: 'text', why: "The page's title is drawn in these colours, so each must be readable on the page." });
  return stops.map(stop => ({ tokens: { ...tokens, '--title-fill': stop }, floor, tinted: false }));
}

/** The floors of the gradient a text or heading with `gradient` is drawn in: small words, so the text floor. */
function wordsFloors(definition: Definition, tokens: Tokens): BrandFloor[] {
  const shared = definition.sharedTokens;
  const fill = resolveToken('--words-fill', tokens, shared);
  const stops = fill === undefined ? undefined : gradientStops(fill);
  const ink = resolveToken('--words-fill-ink', tokens, shared);
  if (stops === undefined || ink === undefined || parseColour(ink)?.alpha !== 0) return [];
  const floor = raisedFloor(definition, { text: '--words-fill', on: '--color-surface', min: 4.5, kind: 'text', why: 'Words filled with a gradient must be readable on the page at every one of its colours.' });
  return stops.map(stop => ({ tokens: { ...tokens, '--words-fill': stop }, floor, tinted: false }));
}

/** IR505: a gradient that shows through the title's letters is readable on the page at every one of its colours. */
function checkTitleFill(id: string, tokens: Tokens, definition: Definition, out: Problem[]): void {
  for (const one of [...titleFloors(definition, tokens), ...wordsFloors(definition, tokens)]) checkFloor(id, one.tokens, definition.sharedTokens, one.floor, out);
}

function checkText(id: string, tokens: Tokens, out: Problem[], definition: Definition): void {
  for (const [name, value] of Object.entries(tokens)) {
    const problem = unsafeValueProblem(id, `brands/${id}.css`, name, value, tokens, definition);
    if (problem !== undefined) out.push(problem);
  }
}

/** IR514 for one setting of a brand, said of `file`, or undefined. A side asks it of each value it sets (0130). */
export function unsafeValueProblem(id: string, file: string, name: string, value: string, tokens: Tokens, definition: Definition): Problem | undefined {
  const why = unsafeBrandText(name, value, ownValue(definition.optionalSettings, name)?.kind) ?? (followsTooFar(name, tokens, definition.sharedTokens) ? `the value of "${name}", with every var() followed, is longer than ${MOST_BRAND_VALUE} characters or goes through more than ${MOST_DEEP} settings` : undefined);
  if (why === undefined) return undefined;
  return error('IR514', `In brand "${id}", ${why}. A value may not hold ; { } < /* */ a backslash, a new line or @import, may call only the plain colour, length and timing functions, and must close its quotes.`, `${file}: ${name}`, `Write "${name}" as a plain value such as a colour, a length or a font stack, with none of those in it.`);
}

/** IR517: `--font-synthesis` takes only what the stylesheet can write as `font-synthesis`. */
function checkSynthesis(id: string, tokens: Tokens, out: Problem[]): void {
  const value = Object.hasOwn(tokens, '--font-synthesis') ? tokens['--font-synthesis'] : undefined;
  if (value === undefined || FONT_SYNTHESIS.test(value.trim())) return;
  out.push(error('IR517', `In brand "${id}", "--font-synthesis" is "${value}", which is not a font-synthesis value.`, `brands/${id}.css: --font-synthesis`, 'Write auto to leave it to the site, none to stop the browser inventing a bold or an italic, or a list of weight, style, small-caps and position.'));
}

/** The settings that say whether an open box holds the page: one for each kind of box that holds it (#280). */
const HOLD_SETTING = /^--[a-z]+-hold-page$/;

/** The marks a brand may put on a required field's label. */
const REQUIRED_MARKS: readonly string[] = ['none', 'asterisk', 'asterisk-danger'];

const HSL_PARTS = /^\d*\.?\d+(deg)?\s+\d*\.?\d+%\s+\d*\.?\d+%$/;

/** IR531: a site wraps these in `hsl()` where it reads them, so a whole colour there draws nothing on every screen at once. */
function checkParts(id: string, tokens: Tokens, shared: Tokens, out: Problem[]): void {
  const file = `brands/${id}.css`;
  for (const name of Object.keys(tokens)) {
    if (!/^--site-.*-hsl$/.test(name)) continue;
    const value = resolveToken(name, tokens, shared);
    // A value that cannot be worked out is told by its pointers.
    if (value === undefined || HSL_PARTS.test(value.trim())) continue;
    const place = id === 'shared' ? 'the shared file' : `brand "${id}"`;
    out.push(error('IR531', `In ${place}, "${name}" is "${value}", which is not three HSL numbers. The site reads it as hsl(var(...)), so this would draw nothing.`, `${file}: ${name}`, `Write "${name}" as a hue and two percentages, such as 221 83% 53%, with no hsl() and no commas.`));
  }
}

/** IR529: where a reason sits takes only below, beside or request, so a typo is not drawn as below without anyone choosing it. */
function checkReasonPlace(id: string, tokens: Tokens, out: Problem[]): void {
  const value = Object.hasOwn(tokens, '--reason-place') ? tokens['--reason-place'] : undefined;
  if (value === undefined || value.trim() === 'below' || value.trim() === 'beside' || value.trim() === 'request') return;
  const file = id === 'shared' ? 'brands/shared.css' : `brands/${id}.css`;
  const place = id === 'shared' ? 'the shared settings' : `brand "${id}"`;
  out.push(error('IR529', `In ${place}, "--reason-place" is "${value}", which is not below, beside or request.`, `${file}: --reason-place`, 'Write beside to set the reason of a disabled control beside it where there is room, request to show it in a box on focus, hover or a touch press, or below (or leave "--reason-place" out).'));
}

/** IR532: the mark on a required field takes only its three words. A brand names the mark, it never types one. */
/** The bar down a tree's chosen row, held where a brand sets it (0313). */
function treeFloors(tokens: Tokens, shared: Tokens): readonly Floor[] {
  if ((resolveToken('--tree-selected-mark', tokens, shared) ?? 'initial') === 'initial') return [];
  return [{ text: '--tree-selected-mark', on: '--color-surface', min: 3, kind: 'non-text', why: 'The bar down a chosen row of a tree must be visible on the page.' }];
}

/** What stands on a clock face, held where a brand fills it. */
function dialFloors(tokens: Tokens, shared: Tokens): readonly Floor[] {
  if ((resolveToken('--dial-surface', tokens, shared) ?? 'initial') === 'initial') return [];
  return [
    { text: '--color-text', on: '--dial-surface', min: 4.5, kind: 'text', why: 'The numbers of a clock face must be readable on its fill.' },
    { text: '--color-action', on: '--dial-surface', min: 3, kind: 'non-text', why: 'The hand of a clock face must be seen on its fill.' },
  ];
}

/** Today's circle in a schedule, held where a brand colours it. */
function todayFloors(tokens: Tokens, shared: Tokens): readonly Floor[] {
  const set = (name: string): boolean => (resolveToken(name, tokens, shared) ?? 'initial') !== 'initial';
  if (!set('--schedule-today-surface') && !set('--schedule-today-text')) return [];
  const surface = set('--schedule-today-surface') ? '--schedule-today-surface' : '--color-text';
  return [
    { text: set('--schedule-today-text') ? '--schedule-today-text' : '--color-surface', on: surface, min: 4.5, kind: 'text', why: "Today's number must be readable in its circle." },
    { text: surface, on: '--color-surface', min: 3, kind: 'non-text', why: "The circle round today's number must be seen on the page." },
  ];
}

/** A chosen row that is not heavier needs a mark, or only its fill, which may be very pale, would say it is chosen. */
function checkTreeMark(id: string, tokens: Tokens, shared: Tokens, out: Problem[]): void {
  const set = (name: string): string | undefined => {
    const found = resolveToken(name, tokens, shared);
    return found === 'initial' ? undefined : found;
  };
  const weight = set('--tree-selected-weight');
  if (weight === undefined || !(Number.parseFloat(weight) < 600) || set('--tree-selected-mark') !== undefined) return;
  out.push(error('IR560', `In brand "${id}", "--tree-selected-weight" is ${weight}, under 600, so a chosen row of a tree would differ by its fill alone.`, `brands/${id}.css: --tree-selected-weight`, 'Set "--tree-selected-mark" to a colour, such as var(--color-action), or use a weight of 600 or more.'));
}

function checkRequiredMark(id: string, tokens: Tokens, out: Problem[]): void {
  const value = Object.hasOwn(tokens, '--required-mark') ? tokens['--required-mark'] : undefined;
  if (value === undefined || REQUIRED_MARKS.includes(value.trim())) return;
  const file = id === 'shared' ? 'brands/shared.css' : `brands/${id}.css`;
  const place = id === 'shared' ? 'the shared settings' : `brand "${id}"`;
  out.push(error('IR532', `In ${place}, "--required-mark" is "${value}", which is not none, asterisk or asterisk-danger.`, `${file}: --required-mark`, 'Write asterisk or asterisk-danger to mark the label of a required field, or none (or leave "--required-mark" out).'));
}

/** IR516 for the line height of small words: a plain number, so it follows their size, and never so small that lines meet. */
function checkSmallLeading(id: string, tokens: Tokens, shared: Tokens, out: Problem[]): void {
  const value = Object.hasOwn(tokens, '--small-leading') ? resolveToken('--small-leading', tokens, shared)?.trim() : undefined;
  if (value === undefined || value === 'initial' || (/^\d*\.?\d+$/.test(value) && Number(value) >= 1)) return;
  const place = id === 'shared' ? 'the shared settings' : `brand "${id}"`;
  out.push(error('IR516', `In ${place}, "--small-leading" is "${value}", which is not a plain number of 1 or more, so it would not follow the size of the words.`, `brands/${id}.css: --small-leading`, 'Write the line height divided by the size of the words, such as 1.43 for 20px lines of 14px words.'));
}

/** IR525: a setting that holds the page takes only hold or free, so a typo never holds the page without anyone choosing it. */
function checkHolds(id: string, tokens: Tokens, out: Problem[]): void {
  const file = id === 'shared' ? 'brands/shared.css' : `brands/${id}.css`;
  const place = id === 'shared' ? 'the shared settings' : `brand "${id}"`;
  for (const [name, value] of Object.entries(tokens)) {
    if (!HOLD_SETTING.test(name) || value.trim() === 'hold' || value.trim() === 'free') continue;
    out.push(error('IR525', `In ${place}, "${name}" is "${value}", which is not hold or free, so the page would be held without anyone choosing it.`, `${file}: ${name}`, `Write free to leave the page scrollable while it is open, or hold (or leave "${name}" out) to hold the page still.`));
  }
}

function ownSettings(tokens: Tokens): string[] {
  return Object.keys(tokens).filter(name => !name.startsWith('--palette-'));
}

/** A setting most brands have is "missing" from the rest. A setting only a few have is "extra" in those. */
function checkSameList(definition: Definition, out: Problem[]): void {
  const brands = Object.entries(definition.brands);
  const setBy = new Map<string, string[]>();
  for (const [id, tokens] of brands) {
    for (const name of ownSettings(tokens)) setBy.set(name, [...(setBy.get(name) ?? []), id]);
  }
  for (const [id, tokens] of brands) {
    const missing = [...setBy].filter(([name, ids]) => !Object.hasOwn(tokens, name) && ids.length * 2 >= brands.length).map(([name]) => name);
    const extra = ownSettings(tokens).filter(name => (setBy.get(name)?.length ?? 0) * 2 < brands.length);
    const file = `brands/${id}.css`;
    if (missing.length > 0) {
      out.push(error('IR501', `Brand "${id}" does not set ${quoteList(missing)}, which other brands set.`, file, `Add ${quoteList(missing)} to ${file}. Every brand must set the same list.`));
    }
    if (extra.length > 0) {
      out.push(error('IR502', `Brand "${id}" sets ${quoteList(extra)}, which other brands do not.`, file, `Remove it from ${file}, or add it to every brand. A brand's own raw values must start with "--palette-".`));
    }
  }
}

/** With a released library, the list every brand must set comes from the library: it is what the locked blocks read. */
function checkRequired(id: string, tokens: Tokens, definition: Definition, out: Problem[]): void {
  const missing = definition.requiredSettings.filter(name => !Object.hasOwn(tokens, name) && !Object.hasOwn(definition.sharedTokens, name));
  if (missing.length === 0) return;
  const file = `brands/${id}.css`;
  const from = definition.library === undefined ? 'the library' : `${definition.library.name} ${definition.library.version}`;
  out.push(error('IR508', `Brand "${id}" does not set ${quoteList(missing)}. The blocks of ${from} read ${missing.length === 1 ? 'it' : 'them'}.`, file, `Add ${quoteList(missing)} to ${file}.`));
}

function checkPointers(id: string, tokens: Tokens, shared: Tokens, out: Problem[], taken: ReadonlySet<string> = new Set()): void {
  for (const [name, value] of Object.entries(tokens)) {
    const file = taken.has(name) ? 'brands/shared.css' : `brands/${id}.css`;
    const unknown = referencesIn(value).filter(target => !Object.hasOwn(tokens, target) && !Object.hasOwn(shared, target));
    if (unknown.length > 0) {
      const place = id === 'shared' ? 'the shared file' : `brand "${id}" or the shared file`;
      out.push(error('IR503', `"${name}" points at ${quoteList(unknown)}, which is not set in ${place}.`, `${file}: ${name}`, `Point at a setting in ${place}, or add the missing one.`));
      continue;
    }
    if (followsTooFar(name, tokens, shared)) {
      out.push(error('IR504', `The value of "${name}" cannot be worked out. It goes through more than ${MOST_DEEP} settings, or comes to more than ${MOST_BRAND_VALUE} characters.`, `${file}: ${name}`, 'Point it at a setting nearer the plain value.'));
    } else if (resolveToken(name, tokens, shared) === undefined) {
      out.push(error('IR504', `The value of "${name}" cannot be worked out. Its settings point at each other in a circle, or at something missing.`, `${file}: ${name}`, 'Give one of the settings in the chain a plain value.'));
    }
  }
}

/** A colour of the data palette, without its words colour. */
const DATA_COLOUR = /^--data-\d+$/;

/** The floor as this brand draws it: a setting left unset gives way to the one it follows, which may be unset too, or the floor does not apply. */
function drawnFloor(floor: Floor, tokens: Tokens, shared: Tokens): Floor | undefined {
  const name = (setting: string | undefined, steps = 0): string | undefined =>
    setting !== undefined && steps < 4 && resolveToken(setting, tokens, shared) === 'initial' ? name(ownValue(floor.unset, setting), steps + 1) : setting;
  const text = name(floor.text);
  const on = name(floor.on);
  return text === undefined || on === undefined ? undefined : { ...floor, text: clearEdgeFill({ ...floor, text }, tokens, shared) ?? text, on };
}

function checkFloor(id: string, tokens: Tokens, shared: Tokens, asked: Floor, out: Problem[]): void {
  const floor = drawnFloor(asked, tokens, shared);
  if (floor === undefined) return;
  const where = `brands/${id}.css: ${floor.text} on ${floor.on}`;
  const text = resolveToken(floor.text, tokens, shared);
  const surface = resolveToken(floor.on, tokens, shared);
  if (text === undefined || surface === undefined) {
    const missing = [floor.text, floor.on].filter((_name, index) => [text, surface][index] === undefined);
    out.push(error('IR507', `Brand "${id}" has no usable value for ${quoteList(missing)}, so a readability limit cannot be checked. ${floor.why}`, where, `Set ${quoteList(missing)} in brands/${id}.css.`));
    return;
  }
  if (floor.behind === 'anything') {
    checkOverAnything(id, floor, text, surface, out);
    return;
  }
  const page = floor.on === '--color-surface' ? undefined : resolveToken('--color-surface', tokens, shared);
  // Words drawn in the page's own colour, when that colour is see-through: what they look like depends on what is behind the
  // page, so they can be measured no better than the page itself (#340).
  if (page !== undefined && text === page && (parseColour(page)?.alpha ?? 1) < 1) {
    out.push(warning('IR509', `In brand "${id}", "${floor.text}" is the see-through page colour (${text}), so there is no solid colour to measure it as against "${floor.on}".`, where, `Give "--color-surface" a solid colour in brands/${id}.css, or give "${floor.text}" a colour of its own.`));
    return;
  }
  const result = measureContrast(text, surface, page);
  if (result.kind === 'not-a-colour') {
    out.push(warning('IR506', `In brand "${id}", the readability of "${floor.text}" on "${floor.on}" cannot be measured, because ${quoteList(result.values)} ${result.values.length === 1 ? 'is' : 'are'} not ${result.values.length === 1 ? 'a colour' : 'colours'} the check can read.`, where, 'Write these as hex, rgb(), hsl(), oklch(), oklab() or a colour name, with no var() left in them, or check the pair by eye.'));
    return;
  }
  if (result.kind === 'see-through') {
    const why = floor.on === '--color-surface' ? 'it is the page colour itself' : '"--color-surface" is not a solid colour either';
    out.push(warning('IR509', `In brand "${id}", "${floor.on}" (${result.values.join(', ')}) is see-through, and ${why}, so there is no solid colour behind it to measure against.`, where, `Make "${floor.on}" a solid colour with no alpha, or give "--color-surface" a solid colour in brands/${id}.css.`));
    return;
  }
  const measured = result.ratio;
  if (measured >= floor.min) return;
  const failed = error(
    'IR505',
    `In brand "${id}", "${floor.text}" (${text}) on "${floor.on}" (${surface}) has a contrast of ${measured.toFixed(2)}. The least allowed is ${floor.min}. ${floor.why}`,
    where,
    DATA_COLOUR.test(floor.text) && floor.on === '--color-surface'
      ? `Make "${floor.text}" a darker step of the same colour (a lighter one on a dark page), until the contrast is at least ${floor.min}. An outline does not stand in: a chart may draw no other mark. Keep a pale colour for a label whose words carry it, as a "wash" (held only to its words) with "outline": "strong".`
      : `Pick a darker or lighter colour for one of the two, until the contrast is at least ${floor.min}.`,
  );
  // Two floors may come to the same pair once a brand gives a part its own fill, and one pair is said once.
  if (!out.some(one => one.where === failed.where && one.message === failed.message)) out.push(failed);
}

/**
 * IR505 for a layer over a picture (0107). Nothing is measured over the page: any colour may be behind. What cannot be
 * proven readable is refused, not only warned about, since no other floor stands in for it.
 */
function checkOverAnything(id: string, floor: Floor, text: string, surface: string, out: Problem[]): void {
  const where = `brands/${id}.css: ${floor.text} on ${floor.on}`;
  const fix = `Make the layer more solid (a larger "--wash-scrim-strength"), or move "--wash-scrim-color" and "${floor.text}" further apart, until the words reach ${floor.min} over white and over black. Both colours are solid, such as #000000 and #ffffff.`;
  const refuse = (what: string): void => {
    out.push(error('IR505', `In brand "${id}", ${what} ${floor.why}`, where, fix));
  };
  const [words, layer] = [parseColour(text), parseColour(surface)];
  if (words === undefined || layer === undefined) return refuse(`"${floor.text}" (${text}) on "${floor.on}" (${surface}) cannot be measured, so nothing shows it reads over a picture.`);
  if (words.alpha < 1) return refuse(`"${floor.text}" (${text}) is see-through, so a picture shows through the words themselves.`);
  const worst = worstOverAnything(words, [layer]);
  if (worst.ratio < floor.min) refuse(`"${floor.text}" (${text}) on "${floor.on}" (${surface}) has a contrast of ${worst.ratio.toFixed(2)} over ${worst.behind}. The least allowed is ${floor.min}.`);
}

/** The least time a toast may stay, in ms, so a slow reader has time to read it before it goes (WCAG 2.2.1, #226). */
export const LEAST_NOTICE_TIME = 5000;

/** IR524: the time a toast stays, when a brand sets it, is one plain time and not under the product's least. */
function checkTimes(id: string, tokens: Tokens, out: Problem[]): void {
  const value = tokens['--notice-time'];
  if (value === undefined) return;
  const where = `brands/${id}.css: --notice-time`;
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(value.trim());
  const ms = match === null ? undefined : Number(match[1]) * (match[2] === 's' ? 1000 : 1);
  if (ms === undefined) out.push(error('IR524', `In brand "${id}", --notice-time (${value}) is not one plain time, so the check cannot prove a toast stays long enough to read.`, where, 'Write --notice-time as one time in s or ms, of at least 5s, such as 6s.'));
  else if (ms < LEAST_NOTICE_TIME) out.push(error('IR524', `In brand "${id}", --notice-time (${value}) is under 5s, the least a toast may stay, so a slow reader may not finish it before it goes.`, where, 'Make --notice-time at least 5s, such as 6s.'));
}

/** The least body text may be on paper, in px: the same 14px (10.5pt) floor as on screen (record 0030). */
export const LEAST_PRINT_TEXT = 14;
/** The least a page margin may be, in mm: nearer the edge, most printers cannot reach. */
export const LEAST_PRINT_MARGIN = 5;

const PRINT_LENGTH = /^(\d*\.?\d+)(px|pt|rem|em|mm|cm|in)$/;
const PER_UNIT_PX: Readonly<Record<string, number>> = { px: 1, pt: 96 / 72, rem: 16, em: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };

/** A length in px, or undefined when it is not one plain length (0 counts). */
function printPixels(value: string): number | undefined {
  const text = value.trim();
  if (text === '0') return 0;
  const match = PRINT_LENGTH.exec(text);
  return match === null ? undefined : Number(match[1]) * (ownValue(PER_UNIT_PX, match[2] ?? '') ?? Number.NaN);
}

/**
 * IR522 and IR523: paper (0032). Every floor is measured again with the brand's settings as they stand on paper, on white,
 * so a dark brand's print inks must read on white. The body text size on paper and the page margins have floors of their own.
 */
function checkPaper(id: string, tokens: Tokens, definition: Definition, floors: readonly Floor[], out: Problem[]): void {
  const file = `brands/${id}.css`;
  const shared = definition.sharedTokens;
  const paper = printTokens(definition, tokens);
  // One print ink lands on many floors, so the failures are told once for each pair of colours and least contrast.
  const failed = new Map<string, { text: string; surface: string; ratio: number; min: number; floors: Floor[]; printed: boolean }>();
  for (const asked of floors) {
    const floor = drawnFloor(asked, paper, shared);
    if (floor === undefined) continue;
    const textValue = resolveToken(floor.text, paper, shared);
    const surfaceValue = resolveToken(floor.on, paper, shared);
    if (textValue === undefined || surfaceValue === undefined) continue;
    const result = measureContrast(textValue, surfaceValue, PAPER);
    // A value the check cannot read is already warned about on screen (IR506, IR509).
    if (result.kind !== 'ratio' || result.ratio >= floor.min) continue;
    const key = `${textValue} on ${surfaceValue} at ${floor.min}`;
    const printed = [floor.text, floor.on].some(name => ownValue(tokens, name) !== ownValue(paper, name));
    const seen = failed.get(key);
    if (seen === undefined) failed.set(key, { text: textValue, surface: surfaceValue, ratio: result.ratio, min: floor.min, floors: [floor], printed });
    else seen.floors.push(floor);
  }
  for (const one of failed.values()) {
    const first = one.floors[0];
    if (first === undefined) continue;
    const pairs = one.floors.map(floor => `"${floor.text}" on "${floor.on}"`);
    const named = pairs.length <= 3 ? pairs.join(', ') : `${pairs.slice(0, 3).join(', ')} and ${pairs.length - 3} more`;
    out.push(
      error(
        'IR522',
        `In brand "${id}", on paper ${one.text} on ${one.surface} has a contrast of ${one.ratio.toFixed(2)}, for ${named}. The least allowed is ${one.min}. ${first.why}`,
        `${file}: ${first.text} on ${first.on}, in print`,
        one.printed ? `Pick a darker --print-ink, --print-muted, --print-action, --print-line or --print-data value in ${file}, until the contrast on white is at least ${one.min}.` : `Pick colours for "${first.text}" and "${first.on}" that read on white paper, at least ${one.min}.`,
      ),
    );
  }
  const size = resolveToken('--print-text-size', tokens, shared);
  if (size !== undefined) {
    const px = printPixels(size);
    if (px === undefined) out.push(error('IR523', `In brand "${id}", --print-text-size (${size}) is not one plain length, so the check cannot prove it is at least 10.5pt.`, `${file}: --print-text-size`, 'Write --print-text-size as one length in pt, px or rem, such as 11pt.'));
    else if (px < LEAST_PRINT_TEXT) out.push(error('IR523', `In brand "${id}", --print-text-size (${size}) is under 10.5pt (14px), the smallest body text may be (record 0030).`, `${file}: --print-text-size`, 'Make --print-text-size at least 10.5pt, such as 11pt.'));
  }
  const margin = resolveToken('--print-margin', tokens, shared);
  if (margin !== undefined) {
    const parts = margin.trim().split(/\s+/);
    const sizes = parts.map(printPixels);
    const least = (LEAST_PRINT_MARGIN * 96) / 25.4;
    if (parts.length > 4 || sizes.some(one => one === undefined)) out.push(error('IR523', `In brand "${id}", --print-margin (${margin}) is not one to four lengths, so it cannot be the margins of a page.`, `${file}: --print-margin`, 'Write --print-margin as one to four lengths in mm, cm, in, pt or px, such as 18mm or 20mm 15mm.'));
    else if (sizes.some(one => (one ?? 0) < least - 0.01)) out.push(error('IR523', `In brand "${id}", --print-margin (${margin}) has a margin under 5mm, where most printers cannot reach.`, `${file}: --print-margin`, 'Make every margin at least 5mm, such as 18mm.'));
  }
}
