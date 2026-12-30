/** The mixes of settings each atom is drawn with, to read off what it writes (`record.ts`) and to see what stays when it wakes (0170). */
import type { BlockCard, Schema } from '../../packages/definition/src/index.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';

export interface Mix { props: Record<string, unknown>; text: Record<string, string> }

/** Values no code holds, so where one comes out says what an attribute holds. */
export const WORDS = 'Zqwords';
const ADDRESS = 'https://pictures.example.com/zq-address.png';
export const ID = 'zq';
/** How many mixes of settings each atom is drawn with, beside one at a time and all at once. */
const MIXES = 150;

/** The same mixes every time. */
let seed = 1;
const any = (below: number): number => {
  seed = (seed * 48271) % 2147483647;
  return seed % below;
};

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
export const mixesOf = (definition: WebDefinition) => function* (card: Pick<BlockCard, 'props' | 'text'>): Generator<Mix> {
  const lists = listOf(definition);
  const shapes = Object.entries(card.props?.properties ?? {}).map(([name, shape]) => [name, valuesOf(lists, name, shape)] as const).filter(([, values]) => values.length > 0);
  const text = Object.fromEntries(Object.keys(card.text ?? {}).map(name => [name, `${WORDS} ${name}`]));
  const least = Object.fromEntries(shapes.filter(([name]) => card.props?.required?.includes(name) === true).map(([name, values]) => [name, values[0]]));
  yield { props: least, text };
  yield { props: least, text: {} };
  yield { props: Object.fromEntries(shapes.map(([name, values]) => [name, values[0]])), text };
  for (const [name, values] of shapes) for (const value of values) yield { props: { ...least, [name]: value }, text };
  for (let mix = 0; mix < MIXES; mix += 1) yield { props: { ...least, ...Object.fromEntries(shapes.filter(() => any(3) === 0).map(([name, values]) => [name, values[any(values.length)]])) }, text };
};

/** The definition with a composition of one atom, `zq-probe`, whose settings and words are the atom's own. */
export function probeOf(definition: WebDefinition, card: BlockCard, more: object = {}): WebDefinition {
  const bound = (from: string, names: readonly string[]): object => Object.fromEntries(names.map(name => [name, { $bind: `${from}.${name}` }]));
  const inside = [{ use: 'text', text: { value: { $bind: 'text.inside' } } }];
  const node = { use: card.name, props: bound('props', Object.keys(card.props?.properties ?? {})), text: bound('text', Object.keys(card.text ?? {})), slots: Object.fromEntries((card.slots ?? []).map(slot => [slot, inside])) };
  const probe = { name: 'zq-probe', level: 'block', kind: 'composition', purpose: 'Draws one atom.', props: card.props, text: { ...card.text, inside: {} }, composition: [{ ...node, ...more }] };
  return { ...definition, entries: { ...definition.entries, 'zq-probe': probe } } as unknown as WebDefinition;
}
