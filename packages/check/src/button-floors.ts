import { childLists, handledParts, isBind, letsAreaThrough, measureContrast, ownValue, parseColour, resolveToken, stepSetting } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { error, warning, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';
import type { Card } from './walk.ts';
import { worstOverAnything } from './behind.ts';
import { TICKS } from './tick-floors.ts';
import { washPoints } from './wash-gradient.ts';
import { leastFor } from './contrast.ts';
import { pressShare, pressedFill } from './press-floors.ts';
import { variantSettings } from './variants.ts';

/**
 * IR528: a button that keeps its own fill has words that cannot be read on it (issue 350).
 *
 * The floors hold each tone against the page, a field, a raised surface and an overlay, and each button's own words against
 * its fill. Two pairs are left, and they are read here from how the definition uses `button`:
 *
 * - a tone a button names, on that button's own fill, which a brand may set to any colour;
 * - a see-through fill under a button inside a dark area (an inverse panel, or a stack filled with the action wash or the
 *   scrim), where the area shows through, so the words are read on it.
 *
 * Each is read where the button was pressed too, with the brand's `--press-wash` over the fill.
 *
 * IR533 (warning): a tone on something in a stack with the action, solid or scrim wash, which takes the fill's words colour instead
 * (0090, 0107). It is told rather than left to be ignored.
 *
 * A link drawn as a button is a button here (0270): it draws the same colours, so the same words can be lost on the same ground.
 * A use with `ownlook` keeps the brand's own button colours on any ground, so those are what is read there, and nothing else.
 *
 * Only what a page or composition asks for is held, so a brand is not held to a look no page draws: a see-through fill is
 * measured only in an area that a button of its emphasis can be inside.
 */

/** The emphasis steps a tone is allowed on. Their fill is their own, in a dark area too. */
const TONED = ['secondary', 'quiet', 'text'];
/** The emphasis steps whose fill no dark area swaps. A primary button's pair is swapped with the area. */
const UNSWAPPED = [...TONED, 'danger', 'success', 'warning'];

type Use = { readonly emphasis: string; readonly tone: string; readonly min: number; readonly where: string };

/** The full fills of a status or a tone colour. */
const SOLIDS = ['success-solid', 'warning-solid', 'danger-solid', 'info-solid', 'secondary-solid'];

/** The areas that are filled with a colour of their own, and what shows through a see-through fill inside each. */
const AREAS = [
  { key: 'inverse', under: '--inverse-panel', where: 'inside an inverse panel' },
  { key: 'filled', under: '--wash-action', where: 'inside a stack with "wash": "action"' },
  { key: 'solid', under: '--wash-solid', where: 'inside a stack with "wash": "solid"' },
  // The scrim lets its picture through too, so a fill on it is measured with anything behind (0107).
  { key: 'scrim', under: '--wash-scrim', where: 'inside a stack with "wash": "scrim"', behind: true },
  ...SOLIDS.map(step => ({ key: step, under: `--wash-${step}`, where: `inside a stack with "wash": "${step}"` })),
  // A box filled with a data colour in full is as dark an area as any.
  ...[1, 2, 3, 4, 5, 6, 7, 8].map(step => ({ key: `fill-data-${step}`, under: `--data-${step}`, where: `inside a box with "fill": "data-${step}"` })),
  // These two draw a button that fills nothing in the scrim's words (0270, 0275), so its brand's words are not read there.
  { key: 'bare', under: '--wash-scrim', where: 'on a bare overlay', behind: true, words: true },
  { key: 'corner', under: '--wash-scrim', where: 'in the corner of an overlay', behind: true, words: true },
];
type Area = string;

/** The tones an inverse panel or a filled stack points at other colours, and the words' own colour. */
const POINTED = ['--color-text', '--color-muted', '--color-secondary', '--color-action', '--color-accent', '--color-danger', '--color-success', '--color-warning'];

/** The setting a tone is drawn in on a button that lets the area through: an inverse panel's own, or the fill's words. */
function areaTone(area: (typeof AREAS)[number], setting: string, read: (name: string) => string | undefined): string {
  if (!POINTED.includes(setting)) return setting;
  if (area.key !== 'inverse') return `${area.under}-text`;
  if (setting === '--color-accent') return '--inverse-accent';
  return setting === '--color-muted' && read('--inverse-muted') !== undefined ? '--inverse-muted' : '--inverse-text';
}

/** The steps a setting can give: itself, or what a `match` picks between. Undefined where a value from data could give any. */
function givenSteps(value: unknown): readonly string[] | undefined {
  if (typeof value === 'string') return [value];
  if (value === undefined || value === null) return [];
  if (!isBind(value) || value.via !== 'match') return undefined;
  const picked = [value.args?.['then'], value.args?.['else']].map(givenSteps);
  return picked.some(one => one === undefined) ? undefined : picked.flatMap(one => one ?? []);
}

/** Whether a setting is always given: a `match` with one answer, or an empty one, may leave it out. */
const always = (value: unknown): boolean => value !== undefined && value !== null && (!isBind(value) || value.via !== 'match' || [value.args?.['then'], value.args?.['else']].every(always));

type Props = Readonly<Record<string, unknown>>;

/** A button, or a link drawn as one: both keep the fill and the words of their emphasis, in an area as anywhere. */
const drawnAsButton = (block: string, props: Props): boolean => block === 'button' || (block === 'outside-link' && props['look'] === 'button');
type Drawn = { readonly block: string; readonly props: Props; readonly at: string };
type Place = { readonly node: CompositionNode; readonly card: Card };

/** The tones a filled stack points at its words' colour. `text` is that colour already, and data colours are kept. */
export const AREA_TONES: readonly string[] = ['muted', 'secondary', 'action', 'accent', 'danger', 'success', 'warning'];

/** A tone written on something that stands in a filled stack, where it is not drawn. */
type Unseen = { readonly card: string; readonly file: string; readonly block: string; readonly setting: string; readonly tone: string; readonly wash: string };

/** The most parts read to learn what stands in the dark areas, all areas together. Past it, any button counts as inside. */
const MOST_WORK = 400_000;

/** The buttons an area may hold: each emphasis, and each emphasis with a tone it may take there. */
type Held = Set<string>;

/** Whether a use draws a button: a `button`, or an `outside-link` whose look is, or may be, the button one. */
const drawsButton = (block: string, props: Props): boolean => block === 'button' || (block === 'outside-link' && (props['look'] === 'button' || isBind(props['look'])));

/** Whether a use keeps its own look: always, never, or, from a value, either. */
const keeps = (props: Props): 'always' | 'never' | 'either' => (props['ownlook'] === true ? 'always' : isBind(props['ownlook']) ? 'either' : 'never');

/**
 * Whether a node draws a fill of its own over the area it stands in, so that fill is the ground of what is in it: a stack, a
 * card or a bar with a wash or a data colour, or an inverse one. A dark one is an area itself and is read as one. `solid` says
 * whether a setting is a solid colour in every brand, since a see-through fill still shows the area.
 */
function drawsGround(definition: Definition, block: string, own: Props, solid: (setting: string) => boolean): boolean {
  if (block !== 'stack' && block !== 'card' && block !== 'bar') return false;
  const props = { ...variantSettings(definition, block, own['variant']), ...own };
  // A bar with a wash draws the wash, and a stack with a surface draws the surface.
  if (block === 'bar' && props['bare'] !== undefined && props['bare'] !== false) return false;
  if (props['surface'] === 'inverse' && (block === 'stack' || props['wash'] === undefined)) return true;
  if (block === 'stack' && props['surface'] !== undefined) return false;
  // A scrim is see-through, and is read as an area of its own with anything behind it.
  const drawn = (scale: string, value: unknown): boolean => {
    const [steps, reads] = [givenSteps(value), ownValue(definition.scales, scale)];
    return reads !== undefined && steps !== undefined && steps.length > 0 && steps.every(step => step === 'scrim' || (step !== 'clear' && solid(stepSetting(reads, step))));
  };
  if (block !== 'bar' && always(props['fill']) && drawn('fill', props['fill'])) return true;
  if (props['hoverwash'] !== undefined && !drawn('wash', props['hoverwash'])) return false;
  return always(props['wash']) && drawn('wash', props['wash']);
}

/**
 * Every button a page or composition draws, with the emphasis and tone it may take, and which of them can be inside each
 * dark area. What a slot or a composition can put in an area counts, by every use there is now; a use added later is read
 * when it comes in.
 */
function asked(definition: Definition): { readonly tones: readonly Use[]; readonly emphases: ReadonlySet<string>; readonly inside: ReadonlyMap<Area, Held>; readonly unseen: readonly Unseen[] } {
  const steps = (definition.scales['tone']?.steps ?? []).map(String);
  /** A tone chosen by a value may be any step it can give. A disabled control's colour is exempt (WCAG 1.4.3). */
  const toneSteps = (value: unknown): readonly string[] => {
    const given = givenSteps(value);
    if (given !== undefined) return given.filter(step => step !== 'disabled');
    if (!isBind(value)) return [];
    return steps.filter(step => (value.via === 'tone-for' ? /^data-\d+$/.test(step) : step !== 'disabled' && !/^data-\d+$/.test(step)));
  };
  /** A composition's part that a use reaches into, with the settings it then has. A setting reached into a part joins the part's own, as it is drawn. */
  const reached = (node: CompositionNode): { readonly handle: string; readonly block: string; readonly props: Props }[] => {
    const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
    if (used === undefined || used.kind === 'coded' || typeof node.reach !== 'object' || node.reach === null) return [];
    const parts = handledParts(used.composition);
    return Object.entries(node.reach).flatMap(([handle, settings]) => {
      const part = parts.get(handle);
      return part?.use === undefined || typeof settings !== 'object' || settings === null ? [] : [{ handle, block: part.use, props: { ...part.props, ...(settings as Props) } }];
    });
  };
  const emphasesOf = (props: Props): readonly string[] => givenSteps(props['emphasis']) ?? UNSWAPPED;
  const tonesOf = (props: Props): { readonly emphasis: string; readonly tone: string; readonly min: number; readonly setting: string }[] =>
    emphasesOf(props)
      .filter(step => TONED.includes(step))
      .flatMap(emphasis => ([['tone', 4.5], ['icontone', 3]] as const).flatMap(([setting, min]) => toneSteps(props[setting]).map(tone => ({ emphasis, tone, min, setting }))));
  const hold = (held: Held, block: string, props: Props): void => {
    // A clear wash takes the area's words and draws no fill, so its emphasis is not drawn there. A fill of its own is read by IR108.
    // One that takes the colour of the words round it draws no fill and no colour of its own either (0258).
    if (!drawsButton(block, props) || props['wash'] === 'clear') return;
    const own = keeps(props);
    if (own !== 'never') {
      // With no emphasis it is the primary button, which only a button keeping its own look has to be read for.
      for (const emphasis of always(props['emphasis']) ? emphasesOf(props) : ['primary', ...emphasesOf(props)]) held.add(`own ${emphasis}`);
      for (const one of tonesOf(props)) held.add(`own ${one.emphasis} ${one.tone}`);
    }
    if (own === 'always' || props['inheritink'] === true) return;
    for (const emphasis of emphasesOf(props)) held.add(emphasis);
    for (const one of tonesOf(props)) held.add(`${one.emphasis} ${one.tone}`);
  };

  const known = new Map<string, boolean>();
  const solid = (setting: string): boolean => {
    const before = known.get(setting);
    if (before !== undefined) return before;
    const is = Object.values(definition.brands).every(tokens => {
      const value = resolveToken(setting, tokens, definition.sharedTokens);
      return value !== undefined && measureContrast(value, value).kind === 'ratio';
    });
    known.set(setting, is);
    return is;
  };

  const tones: Use[] = [];
  const all: Held = new Set();
  const emphases = new Set<string>();
  /** Every place each composition is used, for what fills its slots and what reaches into it. */
  const uses = new Map<string, Place[]>();
  const areas: (Place & { readonly keys: readonly Area[]; readonly washes: readonly string[] })[] = [];
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      const { node } = visit;
      const own = node.props ?? {};
      if (node.use !== undefined) {
        const known = uses.get(node.use);
        if (known === undefined) uses.set(node.use, [{ node, card }]);
        else known.push({ node, card });
      }
      const sets: Drawn[] = [{ block: node.use ?? '', props: own, at: `${visit.where}.props` }, ...reached(node).map(one => ({ block: one.block, props: one.props, at: `${visit.where}.reach.${one.handle}` }))];
      const keys = new Set<Area>();
      // Only a wash written in: one from a value may draw no fill at all.
      const washes = sets.flatMap(({ block, props }) => [
        ...(block === 'stack' && (['action', 'solid', 'scrim', ...SOLIDS].includes(String(props['wash'])) || (props['washwords'] === true && typeof props['wash'] === 'string')) ? [`stack with "wash": "${String(props['wash'])}"`] : []),
        ...((block === 'stack' || block === 'card') && typeof props['fill'] === 'string' ? [`${block} with "fill": "${props['fill']}"`] : []),
      ]);
      for (const one of sets) {
        const { block, at } = one;
        // A variant may be what asks a button to keep its own look, so that setting is read from it too.
        const asks = one.props['ownlook'] === undefined && drawsButton(block, one.props) ? variantSettings(definition, block, one.props['variant'])?.['ownlook'] : undefined;
        const props = asks === undefined ? one.props : { ...one.props, ownlook: asks };
        if (block === 'overlay' && props['bare'] !== undefined && props['bare'] !== false) keys.add('bare');
        if (Object.values(props).includes('inverse')) keys.add('inverse');
        if (block === 'stack' || block === 'card' || (block === 'bar' && !(props['hug'] === true && props['bare'] === true))) {
          // A wash taken from a value may be the action one, or the scrim, unless a match says which it can be.
          // The wash under a hover (0215) is an area too while it shows.
          const resting = givenSteps(props['wash']);
          const hovered = givenSteps(props['hoverwash']);
          const given = resting === undefined || hovered === undefined ? undefined : [...resting, ...hovered];
          if (given === undefined || given.includes('action')) keys.add('filled');
          if (given === undefined || given.includes('solid')) keys.add('solid');
          if (given === undefined || given.includes('scrim')) keys.add('scrim');
          for (const step of SOLIDS) if (given === undefined || given.includes(step)) keys.add(step);
          const fill = props['fill'];
          if (typeof fill === 'string') keys.add(`fill-${fill}`);
          else if (isBind(fill)) for (const area of AREAS) if (area.key.startsWith('fill-')) keys.add(area.key);
        }
        if (!drawsButton(block, props)) continue;
        for (const one of emphasesOf(props)) emphases.add(one);
        hold(all, block, props);
        for (const { emphasis, tone, min, setting } of tonesOf(props)) tones.push({ emphasis, tone, min, where: `${at}.${setting}` });
      }
      if (keys.size > 0) areas.push({ node, card, keys: [...keys], washes });
      // The corner of an overlay lies on the scrim, and the rest of the window does not.
      const corner = node.use === 'overlay' ? node.slots?.['corner'] : undefined;
      if (corner !== undefined) areas.push({ node: { slots: { corner } } as CompositionNode, card, keys: ['corner'], washes: [] });
    });
  }

  const grounded = (node: CompositionNode, card: Card): boolean =>
    drawsGround(definition, node.use ?? '', node.props ?? {}, solid) &&
    (node.handle === undefined || (reachedInto.get(`${card.name} ${node.handle}`) ?? []).every(one => drawsGround(definition, one.block, one.props, solid)));

  /**
   * Adds what can be drawn at a node and under it. `written` says the node stands in its card's own composition, where an
   * outlet is filled by the card's uses; inside a composition read for one use, that use's slots are read already.
   *
   * `seen` is one set for the whole area: a composition, and a slot, gives an area the same buttons every time, so each is read
   * once. Cards that use each other twice over would otherwise double the work at every step.
   */
  const gather = (held: Held, { node, card }: Place, written: boolean, seen: Set<string>, note: (block: string, props: Props, card: Card) => void): void => {
    if ((work += 1) > MOST_WORK) return;
    const take = (block: string, props: Props): void => {
      hold(held, block, props);
      note(block, props, card);
    };
    take(node.use ?? '', node.props ?? {});
    for (const one of reached(node)) take(one.block, one.props);
    if (written && node.handle !== undefined) {
      for (const one of reachedInto.get(`${card.name} ${node.handle}`) ?? []) {
        work += 1;
        take(one.block, one.props);
      }
    }
    const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
    if (used !== undefined && used.kind !== 'coded' && !seen.has(used.name)) {
      seen.add(used.name);
      for (const child of used.composition ?? []) gather(held, { node: child, card: used }, false, seen, note);
    }
    // A box with a fill of its own is the ground of what is in it, unless a use that reaches it may take that fill away.
    if (node !== root && grounded(node, card)) return;
    for (const [, children] of childLists(node)) for (const child of children) gather(held, { node: child, card }, written, seen, note);
    if (!written || node.outlet === undefined) return;
    // A page's own outlet is the site's to fill (0106), with anything.
    if (card.level === 'page') {
      for (const one of all) held.add(one);
      return;
    }
    const slot = `${card.name} ${node.outlet}`;
    if (seen.has(slot)) return;
    seen.add(slot);
    for (const use of uses.get(card.name) ?? []) {
      for (const child of ownValue(use.node.slots, node.outlet) ?? []) gather(held, { node: child, card: use.card }, true, seen, note);
    }
  };
  /** What every use sets on each handled part of each composition, read once. */
  const reachedInto = new Map<string, { readonly block: string; readonly props: Props }[]>();
  for (const [name, places] of uses) {
    for (const { node } of places) {
      for (const one of reached(node)) {
        const key = `${name} ${one.handle}`;
        const known = reachedInto.get(key);
        if (known === undefined) reachedInto.set(key, [one]);
        else known.push(one);
      }
    }
  }
  let work = 0;
  let root: CompositionNode | undefined;
  const inside = new Map<Area, Held>();
  const unseen = new Map<string, Unseen>();
  for (const area of areas) {
    const held: Held = new Set();
    root = area.node;
    gather(held, area, true, new Set([area.card.name]), (block, props, card) => {
      // A button that keeps its own fill keeps its tone (issue 350).
      if (area.washes[0] === undefined || (drawsButton(block, props) && (keeps(props) === 'always' || emphasesOf(props).some(step => TONED.includes(step))))) return;
      const takes = ownValue(definition.entries, block)?.props?.properties ?? {};
      for (const [setting, tone] of Object.entries(props)) {
        // A tick in a data colour takes the fill's words too (#375).
        if (typeof tone !== 'string' || !(AREA_TONES.includes(tone) || (TICKS.includes(block) && /^data-\d+$/.test(tone))) || (ownValue(takes, setting) as { scale?: string } | undefined)?.scale !== 'tone') continue;
        unseen.set(`${card.name} ${block} ${setting} ${tone}`, { card: card.name, file: card.file, block, setting, tone, wash: area.washes[0] });
      }
    });
    // Too much to follow: the area may hold any button drawn, which is the stricter reading.
    if (work > MOST_WORK) for (const one of all) held.add(one);
    for (const key of area.keys) inside.set(key, new Set([...(inside.get(key) ?? []), ...held]));
  }
  return { tones, emphases, inside, unseen: [...unseen.values()] };
}

/** IR528, for every brand. A colour that cannot be measured is already warned about by the floors. */
export function checkButtonFills(definition: Definition): Problem[] {
  const toneScale = definition.scales['tone'];
  const emphasisScale = definition.scales['emphasis'];
  if (toneScale === undefined || emphasisScale === undefined) return [];
  const { tones, emphases, inside: held, unseen } = asked(definition);
  const wordsAtLeast = leastFor(definition, 4.5);
  const out = problemList();
  for (const one of unseen) {
    out.push(warning('IR533', `"${one.card}" gives "${one.block}" the tone "${one.tone}" (${one.setting}) inside a ${one.wash}, where it is not drawn: what stands on the fill takes the fill's words colour.`, one.file, `Take "${one.setting}" off, or move the "${one.block}" out of the filled stack.`));
  }
  for (const [id, tokens] of Object.entries(definition.brands)) {
    const read = (name: string): string | undefined => resolveToken(name, tokens, definition.sharedTokens);
    // Where it was pressed, a share of the words lies over the fill, and that is where they are hardest to read.
    const share = pressShare(tokens, definition.sharedTokens);
    const washed = share === 0 ? '' : ` where it was pressed, with "--press-wash" (${share}%) over it`;
    /** The contrast of `words` on `fill` laid over `under`, when both can be measured. */
    const ratio = (words: string, fill: string, under: string): number | undefined => {
      const [text, surface] = [read(words), read(fill)];
      if (text === undefined || surface === undefined) return undefined;
      const measured = measureContrast(text, pressedFill(text, surface, share), read(under));
      return measured.kind === 'ratio' ? measured.ratio : undefined;
    };
    /** The same, for words on a see-through fill on the scrim, with anything behind it. */
    const overAnything = (words: string, fill: string, scrim: string): number | undefined => {
      const [text, surface, layer] = [read(words) ?? '', pressedFill(read(words) ?? '', read(fill) ?? '', share), read(scrim) ?? ''].map(parseColour);
      return text === undefined || surface === undefined || layer === undefined || text.alpha < 1 ? undefined : worstOverAnything(text, [layer, surface]).ratio;
    };
    // A wash from one colour to another is read through at every point of it (0111).
    const along = washPoints(tokens, definition.sharedTokens) ?? [];
    const onWash = (words: string, fill: string, under: string): number | undefined => {
      const [text, surface] = [read(words), read(fill)];
      const got = [read(under), ...along.map(point => point.colour)].flatMap(page => {
        const measured = text === undefined || surface === undefined ? undefined : measureContrast(text, pressedFill(text, surface, share), page);
        return measured?.kind === 'ratio' ? [measured.ratio] : [];
      });
      return got.length === 0 ? undefined : Math.min(...got);
    };
    // One problem for each setting of each button: a tone chosen by a value can fail as several steps at once.
    const failed = new Map<string, { use: Use; fill: string; steps: string[]; worst: number }>();
    for (const use of tones) {
      const fill = `${stepSetting(emphasisScale, use.emphasis)}-surface`;
      const got = ratio(stepSetting(toneScale, use.tone), fill, '--color-surface');
      const min = leastFor(definition, use.min);
      if (got === undefined || got >= min) continue;
      const key = `${use.emphasis} ${use.where}`;
      const one = failed.get(key) ?? { use: { ...use, min }, fill, steps: [], worst: got };
      if (!one.steps.includes(use.tone)) one.steps.push(use.tone);
      one.worst = Math.min(one.worst, got);
      failed.set(key, one);
    }
    for (const { use, fill, steps, worst } of failed.values()) {
      const named = steps.length === 1 ? `the tone "${steps[0]}"` : `the tones ${quoteList(steps)}`;
      out.push(error('IR528', `In brand "${id}", ${named} on a ${use.emphasis} button cannot be read on the button's own fill "${fill}"${washed}: the contrast is ${worst.toFixed(2)}${steps.length === 1 ? '' : ' at the worst'}. The least allowed is ${use.min}.`, use.where, `Take the tone off this button or use one that can be read on its fill, or change "${fill}" or the tone's colour in brand "${id}" until they reach ${use.min}.`));
    }
    // A see-through page colour cannot be measured against at all, which the floors already say (IR509).
    const page = read('--color-surface');
    if (page === undefined || measureContrast(page, page).kind === 'see-through') continue;
    // A button keeping its own look is drawn in its brand colours wherever it stands, so those are read on each ground it is on.
    for (const emphasis of ['primary', ...UNSWAPPED]) {
      const base = stepSetting(emphasisScale, emphasis);
      for (const state of ['', '-hover', '-press']) {
        const [fill, words] = [`${base}${state}-surface`, `${base}${state}-text`];
        const failing = AREAS.filter(area => held.get(area.key)?.has(`own ${emphasis}`) === true).flatMap(area => {
          const toned = state === '' ? tones.filter(use => use.emphasis === emphasis && held.get(area.key)?.has(`own ${emphasis} ${use.tone}`) === true).map(use => stepSetting(toneScale, use.tone)) : [];
          const measure = 'behind' in area ? overAnything : area.key === 'filled' ? onWash : ratio;
          // With no fill set, its words lie on the ground itself.
          const one = [words, ...toned].map(name => ({ name, got: read(fill) === undefined ? ratio(name, area.under, area.under) : measure(name, fill, area.under) })).find(word => word.got !== undefined && word.got < wordsAtLeast);
          return one?.got === undefined ? [] : [`${area.where}, "${one.name}" has a contrast of ${one.got.toFixed(2)}${washed}`];
        });
        if (failing.length === 0) continue;
        out.push(error('IR528', `In brand "${id}", a ${emphasis} button that keeps its own look ("ownlook") cannot be read there: ${failing.join(', and ')}. The least allowed is ${wordsAtLeast}.`, `brands/${id}.css: ${fill}`, `Take "ownlook" off, so the button takes the ground's colours, or give it an emphasis whose fill its words read on, such as "primary".`));
      }
    }
    for (const emphasis of UNSWAPPED.filter(step => emphases.has(step))) {
      const base = stepSetting(emphasisScale, emphasis);
      for (const state of ['', '-hover', '-press']) {
        const fill = `${base}${state}-surface`;
        // A quiet button on an inverse panel reads settings of its own (0110), which follow its own unless the brand sets them.
        const inside = (area: Area, name: string): string => (area === 'inverse' && emphasis === 'quiet' ? name.replace('--button-quiet-press', '--inverse-quiet-hover').replace('--button-quiet', '--inverse-quiet') : name);
        // A button that fills nothing of its own is drawn on the area, and its tone is the area's colour for that tone.
        const through = TONED.includes(emphasis) && letsAreaThrough(base, read);
        const failing = AREAS.filter(area => held.get(area.key)?.has(emphasis) === true).flatMap(area => {
          const toned = state === '' ? tones.filter(use => use.emphasis === emphasis && held.get(area.key)?.has(`${emphasis} ${use.tone}`) === true).map(use => stepSetting(toneScale, use.tone)) : [];
          const drawn = through ? toned.map(name => areaTone(area, name, read)) : toned;
          const under = inside(area.key, fill);
          const value = read(under);
          if (value === undefined) {
            // A fill no brand set draws nothing, so the words lie on the area itself. Only the tones are held here.
            const bare = !through || 'behind' in area ? undefined : drawn.map(name => ({ name, got: ratio(name, area.under, area.under) })).find(word => word.got !== undefined && word.got < wordsAtLeast);
            return bare?.got === undefined ? [] : [{ fill: under, said: `${area.where}, "${bare.name}" has a contrast of ${bare.got.toFixed(2)}${washed}` }];
          }
          const shown = ['words' in area && letsAreaThrough(`${base}${state}`, read) ? `${area.under}-text` : `${base}${state}-text`, ...drawn];
          // Only a see-through fill lets the area through: one that cannot be laid over nothing. A solid one is the floors' to hold,
          // but for a pair the brand sets for the inverse panel alone.
          const solid = measureContrast(value, value).kind !== 'see-through';
          if (solid && shown.every(name => read(inside(area.key, name)) === read(name) && value === read(fill))) return [];
          const measure = 'behind' in area ? overAnything : area.key === 'filled' ? onWash : ratio;
          const one = shown.map(name => ({ name: inside(area.key, name), got: measure(inside(area.key, name), under, area.under) })).find(word => word.got !== undefined && word.got < wordsAtLeast);
          return one?.got === undefined ? [] : [{ fill: under, said: `${area.where}, "${one.name}" has a contrast of ${one.got.toFixed(2)}${washed}` }];
        });
        if (failing.length === 0) continue;
        const where = failing.some(one => one.fill === fill) ? fill : (failing[0]?.fill ?? fill);
        out.push(error('IR528', `In brand "${id}", "${where}" leaves a ${emphasis} button unreadable in a filled area: ${failing.map(one => one.said).join(', and ')}. The least allowed is ${wordsAtLeast}.`, `brands/${id}.css: ${where}`, `Make "${where}" a solid colour, such as var(--color-surface), or give it words that read on it.`));
      }
    }
  }
  return out;
}
