import { handledParts, isBind, measureContrast, ownValue, parseColour, resolveToken, stepSetting } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';
import { worstOverAnything } from './behind.ts';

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
 * Only what a page or composition asks for is held, so a brand is not held to a look no page draws.
 */

/** The emphasis steps a tone is allowed on. Their fill is their own, in a dark area too. */
const TONED = ['secondary', 'quiet', 'text'];
/** The emphasis steps whose fill no dark area swaps. A primary button's pair is swapped with the area. */
const UNSWAPPED = [...TONED, 'danger', 'success', 'warning'];

type Use = { readonly emphasis: string; readonly tone: string; readonly min: number; readonly where: string };

/** The areas that are filled with a colour of their own, and what shows through a see-through fill inside each. */
const AREAS = [
  { key: 'inverse', under: '--inverse-panel', where: 'inside an inverse panel' },
  { key: 'filled', under: '--wash-action', where: 'inside a stack with "wash": "action"' },
  // The scrim lets its picture through too, so a fill on it is measured with anything behind (0107).
  { key: 'scrim', under: '--wash-scrim', where: 'inside a stack with "wash": "scrim"', behind: true },
] as const;
type Area = (typeof AREAS)[number]['key'];

/** Every button a page or composition draws, with the emphasis and tone it may take, and which dark areas anything draws. */
function asked(definition: Definition): { readonly tones: readonly Use[]; readonly emphases: ReadonlySet<string>; readonly areas: ReadonlySet<Area> } {
  const steps = (definition.scales['tone']?.steps ?? []).map(String);
  /** A tone chosen by a value may be any step it can give. A disabled control's colour is exempt (WCAG 1.4.3). */
  const toneSteps = (value: unknown): readonly string[] => {
    if (typeof value === 'string') return value === 'disabled' ? [] : [value];
    if (!isBind(value)) return [];
    return steps.filter(step => (value.via === 'tone-for' ? /^data-\d+$/.test(step) : step !== 'disabled' && !/^data-\d+$/.test(step)));
  };
  const tones: Use[] = [];
  const emphases = new Set<string>();
  const areas = new Set<Area>();
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => {
      const own = visit.node.props ?? {};
      if (Object.values(own).includes('inverse')) areas.add('inverse');
      const sets: { block: string; props: Readonly<Record<string, unknown>>; at: string }[] = [{ block: visit.node.use ?? '', props: own, at: `${visit.where}.props` }];
      const used = visit.node.use === undefined ? undefined : ownValue(definition.entries, visit.node.use);
      if (used !== undefined && used.kind !== 'coded' && typeof visit.node.reach === 'object' && visit.node.reach !== null) {
        const parts = handledParts(used.composition);
        for (const [handle, settings] of Object.entries(visit.node.reach)) {
          const part = parts.get(handle);
          // A setting reached into a part joins the part's own, as it is drawn.
          if (part?.use !== undefined && typeof settings === 'object' && settings !== null) sets.push({ block: part.use, props: { ...part.props, ...(settings as Record<string, unknown>) }, at: `${visit.where}.reach.${handle}` });
        }
      }
      for (const { block, props, at } of sets) {
        // A wash taken from a value may be the action one, or the scrim.
        if (block === 'stack' && (props['wash'] === 'action' || isBind(props['wash']))) areas.add('filled');
        if (block === 'stack' && (props['wash'] === 'scrim' || isBind(props['wash']))) areas.add('scrim');
        if (block !== 'button') continue;
        const given = props['emphasis'];
        const emphasis = typeof given === 'string' ? [given] : isBind(given) ? UNSWAPPED : [];
        for (const one of emphasis) emphases.add(one);
        for (const one of emphasis.filter(step => TONED.includes(step))) {
          for (const [name, min] of [['tone', 4.5], ['icontone', 3]] as const) {
            for (const tone of toneSteps(props[name])) tones.push({ emphasis: one, tone, min, where: `${at}.${name}` });
          }
        }
      }
    });
  }
  return { tones, emphases, areas };
}

/** IR528, for every brand. A colour that cannot be measured is already warned about by the floors. */
export function checkButtonFills(definition: Definition): Problem[] {
  const toneScale = definition.scales['tone'];
  const emphasisScale = definition.scales['emphasis'];
  if (toneScale === undefined || emphasisScale === undefined) return [];
  const { tones, emphases, areas } = asked(definition);
  const out = problemList();
  for (const [id, tokens] of Object.entries(definition.brands)) {
    const read = (name: string): string | undefined => resolveToken(name, tokens, definition.sharedTokens);
    /** The contrast of `words` on `fill` laid over `under`, when both can be measured. */
    const ratio = (words: string, fill: string, under: string): number | undefined => {
      const [text, surface] = [read(words), read(fill)];
      if (text === undefined || surface === undefined) return undefined;
      const measured = measureContrast(text, surface, read(under));
      return measured.kind === 'ratio' ? measured.ratio : undefined;
    };
    /** The same, for words on a see-through fill on the scrim, with anything behind it. */
    const overAnything = (words: string, fill: string, scrim: string): number | undefined => {
      const [text, surface, layer] = [words, fill, scrim].map(name => parseColour(read(name) ?? ''));
      return text === undefined || surface === undefined || layer === undefined || text.alpha < 1 ? undefined : worstOverAnything(text, [layer, surface]).ratio;
    };
    // One problem for each setting of each button: a tone chosen by a value can fail as several steps at once.
    const failed = new Map<string, { use: Use; fill: string; steps: string[]; worst: number }>();
    for (const use of tones) {
      const fill = `${stepSetting(emphasisScale, use.emphasis)}-surface`;
      const got = ratio(stepSetting(toneScale, use.tone), fill, '--color-surface');
      if (got === undefined || got >= use.min) continue;
      const key = `${use.emphasis} ${use.where}`;
      const one = failed.get(key) ?? { use, fill, steps: [], worst: got };
      if (!one.steps.includes(use.tone)) one.steps.push(use.tone);
      one.worst = Math.min(one.worst, got);
      failed.set(key, one);
    }
    for (const { use, fill, steps, worst } of failed.values()) {
      const named = steps.length === 1 ? `the tone "${steps[0]}"` : `the tones ${quoteList(steps)}`;
      out.push(error('IR528', `In brand "${id}", ${named} on a ${use.emphasis} button cannot be read on the button's own fill "${fill}": the contrast is ${worst.toFixed(2)}${steps.length === 1 ? '' : ' at the worst'}. The least allowed is ${use.min}.`, use.where, `Take the tone off this button or use one that can be read on its fill, or change "${fill}" or the tone's colour in brand "${id}" until they reach ${use.min}.`));
    }
    // A see-through page colour cannot be measured against at all, which the floors already say (IR509).
    const page = read('--color-surface');
    if (page === undefined || measureContrast(page, page).kind === 'see-through') continue;
    for (const emphasis of UNSWAPPED.filter(step => emphases.has(step))) {
      const base = stepSetting(emphasisScale, emphasis);
      for (const state of ['', '-hover', '-press']) {
        const fill = `${base}${state}-surface`;
        // A quiet button on an inverse panel reads settings of its own (0110), which follow its own unless the brand sets them.
        const inside = (area: Area, name: string): string => (area === 'inverse' && emphasis === 'quiet' ? name.replace('--button-quiet-press', '--inverse-quiet-hover').replace('--button-quiet', '--inverse-quiet') : name);
        const words = [`${base}${state}-text`, ...(state === '' ? tones.filter(use => use.emphasis === emphasis).map(use => stepSetting(toneScale, use.tone)) : [])];
        const failing = AREAS.filter(area => areas.has(area.key)).flatMap(area => {
          const under = inside(area.key, fill);
          const value = read(under);
          if (value === undefined) return [];
          // Only a see-through fill lets the area through: one that cannot be laid over nothing. A solid one is the floors' to hold,
          // but for a pair the brand sets for the inverse panel alone.
          const solid = measureContrast(value, value).kind !== 'see-through';
          if (solid && words.every(name => read(inside(area.key, name)) === read(name) && value === read(fill))) return [];
          const measure = 'behind' in area ? overAnything : ratio;
          const one = words.map(name => ({ name: inside(area.key, name), got: measure(inside(area.key, name), under, area.under) })).find(word => word.got !== undefined && word.got < 4.5);
          return one?.got === undefined ? [] : [{ fill: under, said: `${area.where}, "${one.name}" has a contrast of ${one.got.toFixed(2)}` }];
        });
        if (failing.length === 0) continue;
        const where = failing.some(one => one.fill === fill) ? fill : (failing[0]?.fill ?? fill);
        out.push(error('IR528', `In brand "${id}", "${where}" leaves a ${emphasis} button unreadable in a filled area: ${failing.map(one => one.said).join(', and ')}. The least allowed is 4.5.`, `brands/${id}.css: ${where}`, `Make "${where}" a solid colour, such as var(--color-surface), or give it words that read on it.`));
      }
    }
  }
  return out;
}
