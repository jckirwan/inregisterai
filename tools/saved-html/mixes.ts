/** The mixes of settings each atom is drawn with, to read off what it writes (`record.ts`) and to see what stays when it wakes (0170). */
// From the file itself: this one is also built for a browser (`stays.test.ts`), and the index reads files.
import { BREAKPOINT_NAMES } from '../../packages/definition/src/responsive.ts';
import { ownValue } from '../../packages/web/src/own.ts';
import type { BlockCard, Schema } from '../../packages/definition/src/index.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';

export interface Mix { props: Record<string, unknown>; text: Record<string, string> }

/** Values no code holds, so where one comes out says what an attribute holds. */
export const WORDS = 'Zqwords';

/** Words for each text an atom takes. A spoken name holds the words shown, as it must (WCAG 2.5.3), or the atom leaves it out. */
export const sampleWords = (card: Pick<BlockCard, 'text'>): Record<string, string> =>
  Object.fromEntries(Object.keys(card.text ?? {}).map(name => [name, name === 'spokenlabel' ? `${WORDS} label ${name}` : `${WORDS} ${name}`]));
const ADDRESS = 'https://pictures.example.com/zq-address.png';
export const ID = 'zq';
/** How many mixes of settings each atom is drawn with, beside one at a time and all at once. */
const MIXES = 150;

/**
 * What an atom writes only where two or three settings meet, drawn every time, since the mixes by chance may miss it. A list is the
 * values a setting takes in turn, with each value of the others, and `every` is every value it has.
 */
const TOGETHER: Readonly<Record<string, readonly Readonly<Record<string, 'every' | readonly unknown[]>>[]>> = {
  bar: [{ hug: [true], stick: ['top', 'bottom'], offset: ['2'] }],
  card: [{ wash: 'every', washedge: [true], emphasis: ['bare', 'plain'] }],
  columns: [{ split: 'every', stick: 'every', proportions: ['1:2'] }],
  container: [{ max: 'every', widen: 'every' }],
  divider: [{ line: 'every', tone: ['muted'] }],
  'file-field': [{ drawn: ['button'], emphasis: 'every' }],
  heading: [{ rank: 'every', wrap: 'every' }, { rank: 'every', align: 'every' }, { rank: 'every', size: 'every' }],
  list: [{ kind: ['bare'], columns: 'every' }],
  overlay: [{ side: 'every', giveway: [true] }],
  plot: [{ rows: 'every', series: 'every', keyalign: 'every', keyplace: 'every' }],
  progress: [{ shownames: [true], sections: [[{ name: WORDS, value: 40, fill: 'data-1' }]] }],
  slider: [{ value: [40], tone: 'every' }],
};

/**
 * The same mixes every time. What a setting holds in a mix comes from the names of the atom and the setting alone, so a new setting
 * on one card changes no mix of another card, and nothing else in its own.
 */
function drawn(below: number, ...from: readonly (string | number)[]): number {
  let hash = 2166136261;
  for (const sign of from.join(' ')) hash = Math.imul(hash ^ sign.charCodeAt(0), 16777619);
  // The last signs reach the low bits only, so the high ones are mixed in before the rest is taken.
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) % below;
}

const listOf = (definition: WebDefinition): Readonly<Record<string, readonly string[]>> => ({
  image: Object.keys(definition.images?.items ?? {}).slice(0, 2),
  icon: ['check', 'close'],
  route: ['/demo/pricing', ADDRESS],
  brand: definition.manifest.brands,
  address: [ADDRESS, '/zq-path', 'mailto:zq@site.example', '#zq_part'],
});

/** Values that fit a shape: every step of a list, both sides of a switch, a few of what is free. */
function valuesOf(lists: Readonly<Record<string, readonly string[]>>, name: string, shape: Schema): unknown[] {
  if (shape.format !== undefined && lists[shape.format] !== undefined) return [...(lists[shape.format] ?? [])];
  if (shape.enum !== undefined) return [...shape.enum];
  if (shape.type === 'boolean') return [true, false];
  if (shape.type === 'number' || shape.type === 'integer') return [2, 0, 40];
  if (shape.type === 'array') return [[], ...(shape.items === undefined ? [] : [valuesOf(lists, name, shape.items).slice(0, 3)])];
  if (shape.type === 'object') {
    const whole = Object.entries(shape.properties ?? {}).map(([key, inner]) => [key, valuesOf(lists, key, inner)[0]] as const);
    return [Object.fromEntries(whole), Object.fromEntries(whole.filter(([key]) => shape.required?.includes(key) === true))];
  }
  if (/^(src|href|poster|to|download)$/.test(name)) return [ADDRESS, '/zq-path'];
  return [WORDS, `${WORDS} two`, '2026-02-03', '12:30', '1 md:2 xl:3', '1 @md:2'];
}

/** The settings a card's block is drawn with, one mix after another. */
export const mixesOf = (definition: WebDefinition) => function* (card: Pick<BlockCard, 'name' | 'props' | 'text'>): Generator<Mix> {
  const lists = listOf(definition);
  const shapes = Object.entries(card.props?.properties ?? {}).map(([name, shape]) => [name, valuesOf(lists, name, shape)] as const).filter(([, values]) => values.length > 0);
  const text = sampleWords(card);
  const least = Object.fromEntries(shapes.filter(([name]) => card.props?.required?.includes(name) === true).map(([name, values]) => [name, values[0]]));
  yield { props: least, text };
  yield { props: least, text: {} };
  yield { props: Object.fromEntries(shapes.map(([name, values]) => [name, values[0]])), text };
  for (const [name, values] of shapes) for (const value of values) yield { props: { ...least, [name]: value }, text };
  for (const met of ownValue(TOGETHER, card.name) ?? []) {
    let turns: Record<string, unknown>[] = [least];
    for (const [name, given] of Object.entries(met)) {
      const values = given === 'every' ? (shapes.find(([one]) => one === name)?.[1] ?? []) : given;
      turns = turns.flatMap(one => values.map(value => ({ ...one, [name]: value })));
    }
    // With its words and without: a line with words is drawn in another way than a bare one.
    for (const props of turns) for (const words of [text, {}]) yield { props, text: words };
  }
  for (let mix = 0; mix < MIXES; mix += 1) yield { props: { ...least, ...Object.fromEntries(shapes.filter(([name]) => drawn(3, card.name, name, mix) === 0).map(([name, values]) => [name, values[drawn(values.length, card.name, name, mix, 'value')]])) }, text };
};

/**
 * The settings of a card that may change with the screen (0040, 0102), each with another value at every screen size: alone, with every
 * value at every size in its turn, and then all of them beside each value of each other setting, since an atom may write them on another element then.
 */
export const screenMixesOf = (definition: WebDefinition) => function* (card: Pick<BlockCard, 'props' | 'text'>): Generator<Mix> {
  const lists = listOf(definition);
  const all = Object.entries(card.props?.properties ?? {});
  const changing = all.filter(([, shape]) => shape.responsive === true);
  if (changing.length === 0) return;
  const text = sampleWords(card);
  const least = Object.fromEntries(all.filter(([name]) => card.props?.required?.includes(name) === true).map(([name, shape]) => [name, valuesOf(lists, name, shape)[0]]));
  const turned = (values: readonly unknown[], by: number): string => [values[by], ...BREAKPOINT_NAMES.map((size, at) => `${size}:${String(values[(by + at + 1) % values.length])}`)].join(' ');
  // A step of a scale is one word in the list, so one turn says it. A place is written out, so each has its turn.
  for (const [name, { enum: values = [], scale }] of changing) for (let by = 0; by < (scale === undefined ? values.length : 1); by += 1) yield { props: { ...least, [name]: turned(values, by) }, text };
  const together = { ...least, ...Object.fromEntries(changing.map(([name, { enum: values = [] }]) => [name, turned(values, 0)])) };
  for (const [name, shape] of all) if (shape.responsive !== true) for (const value of valuesOf(lists, name, shape)) yield { props: { ...together, [name]: value }, text };
};

/** The definition a page is given, with what each atom takes put back on its card (`shapes.ts`). */
export const withShapes = (definition: WebDefinition, shapes: Readonly<Record<string, object | undefined>>): WebDefinition =>
  ({ ...definition, entries: Object.fromEntries(Object.entries(definition.entries).map(([name, card]) => [name, shapes[name] === undefined ? card : { ...card, props: shapes[name] }])) }) as unknown as WebDefinition;

/** The definition with a composition of one atom, `zq-probe`, whose settings and words are the atom's own. */
export function probeOf(definition: WebDefinition, card: BlockCard, more: object = {}): WebDefinition {
  const bound = (from: string, names: readonly string[]): object => Object.fromEntries(names.map(name => [name, { $bind: `${from}.${name}` }]));
  const inside = [{ use: 'text', text: { value: { $bind: 'text.inside' } } }];
  const node = { use: card.name, props: bound('props', Object.keys(card.props?.properties ?? {})), text: bound('text', Object.keys(card.text ?? {})), slots: Object.fromEntries((card.slots ?? []).map(slot => [slot, inside])) };
  const probe = { name: 'zq-probe', level: 'block', kind: 'composition', purpose: 'Draws one atom.', props: card.props, text: { ...card.text, inside: {} }, composition: [{ ...node, ...more }] };
  return { ...definition, entries: { ...definition.entries, 'zq-probe': probe } } as unknown as WebDefinition;
}
