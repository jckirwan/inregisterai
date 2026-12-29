/** The blocks of a made-up post, for `draw-block.test.ts`: the server and the browser are given the same ones (0149). */
import type { WebDefinition } from '../../src/definition.ts';
import type { BlockOnPage } from '../../src/render/draw-block.ts';

/** A composition that shows a layout only CSS can say on a server, and a slot. */
const wall = {
  name: 'post-wall',
  level: 'block',
  kind: 'composition',
  purpose: 'Test block.',
  slots: ['items'],
  composition: [{ use: 'container', container: 'wall', props: { max: 'full' }, slots: { body: [{ use: 'columns', props: { columns: '1 @md/wall:2' }, slots: { items: [{ outlet: 'items' }] } }] } }],
};
/** One that draws its slot once for each item, so one element cannot be in it. */
const copies = { ...wall, name: 'post-copies', props: { type: 'object', properties: { times: { type: 'array', items: { type: 'string' } } }, required: ['times'] }, composition: [{ use: 'stack', slots: { items: [{ use: 'card', each: { $bind: 'props.times' }, as: 'one', key: { $bind: 'one' }, slots: { body: [{ outlet: 'items' }] } }] } }] };

export const withPostBlocks = (definition: WebDefinition): WebDefinition => ({ ...definition, entries: { ...definition.entries, [wall.name]: wall, [copies.name]: copies } }) as unknown as WebDefinition;

const plan = { id: 'solo', name: 'Solo', features: ['One seat', 'One page'] };
const card = { block: 'plan-card', props: { plan }, text: { chooseLabel: 'Choose Solo' } } as const;
const form = { block: 'signup-form', text: { nameLabel: 'Name', companyLabel: 'Company', emailLabel: 'Email', submitLabel: 'Start' } } as const;
const tabs = { block: 'tab-set', props: { tabs: [{ key: 'a', label: 'First' }, { key: 'b', label: 'Second' }] }, text: { title: 'Choices' }, slots: { panels: [{ ...card, key: 'a' }, { ...form, key: 'b' }] } } as const;

/** The same composition more than once, each with its own id. */
export const POST: readonly BlockOnPage[] = [
  { id: 'post-1', ...card },
  { id: 'post-2', ...form },
  { id: 'post-3', ...form },
  { id: 'post-4', block: 'post-wall', slots: { items: [{ place: 'words' }, card] } },
  { id: 'post-5', block: 'post-wall', slots: { items: [{ place: 'words' }] } },
  { id: 'post-6', ...tabs },
  { id: 'post-7', ...tabs },
];
