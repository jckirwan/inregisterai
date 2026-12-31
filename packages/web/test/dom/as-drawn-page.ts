/** What `as-drawn.test.ts` draws on the server and in Chromium: the post of `block-post.ts`, two compositions more, and the sample's page of every atom. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { register } from '../../src/blocks/register.ts';
import { definition as sample } from '../../src/definition.ts';
import type { WebDefinition } from '../../src/definition.ts';
import { drawBlock } from '../../src/render/draw-block.ts';
import type { BlockOnPage } from '../../src/render/draw-block.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { renderBlockToHtml, renderPageToHtml } from '../../src/server/render-html.ts';
import { POST, withPostBlocks } from './block-post.ts';

registerOwnBlocks();

/** An atom of a company's own that keeps what stands in it. It gives its settings as a `Set`, which a browser takes as well as a list. */
class Lamp extends (globalThis.HTMLElement ?? class {}) {
  /** Set by a test: from then on the atom's own code fails when it is asked. */
  static fails = false;
  static get observedAttributes(): Iterable<string> {
    if (Lamp.fails) throw new Error('The lamp is broken.');
    return new Set(['mood', 'onclick']);
  }
}
register({ name: 'test-lamp', element: Lamp as unknown as CustomElementConstructor });
export const breakLamp = (fails = true): void => void (Lamp.fails = fails);
/** The presses the block with the lamp heard. */
export const presses: string[] = [];

const block = (name: string, props: object, composition: readonly object[]): object => ({ name, level: 'block', kind: 'composition', purpose: 'Test block.', props: { type: 'object', properties: props }, composition });
const text = (words: unknown): object => ({ use: 'text', text: { text: words } });

/** Styles that a script sets, and marks the drawer writes from outside an atom. */
const styled = block('test-styled', { said: { type: 'string' }, steps: { type: 'array', items: { type: 'string' } } }, [
  {
    use: 'stack',
    props: { wash: 'solid', align: 'start md:center' },
    container: true,
    screens: 'md',
    print: 'hide',
    enter: 'fade',
    slots: {
      items: [
        { use: 'list', props: { kind: 'inline' }, text: { separator: '"<b>"' }, slots: { items: [{ ...text({ $bind: 'one' }), each: { $bind: 'props.steps' }, as: 'one', key: { $bind: 'one' }, stagger: 'quick' }] } },
        { ...(text({ $bind: 'props.said' }) as object), handle: 'said' },
        { use: 'columns', container: 'inner', props: { columns: '1 @md/inner:2' }, slots: { items: [text({ $bind: 'props.said' })] } },
      ],
    },
  },
]);
/** A part (0051), and media whose attributes a script sets as properties. */
const parted = block('test-parted', { said: { type: 'string' } }, [
  { use: 'stack', part: true, slots: { items: [text({ $bind: 'props.said' }), { use: 'columns', container: 'aside', props: { columns: '1 @md/aside:2' }, slots: { items: [text({ $bind: 'props.said' })] } }, { use: 'video', props: { src: '/a.mp4' }, text: { label: { $bind: 'props.said' } } }] } },
]);

/** What an atom sizes or places from its own style attribute, which a server's document must write as a browser does. */
const placed = block('test-placed', {}, [
  { use: 'container', props: { max: 'md' }, slots: { body: [
    { use: 'card', props: { boxwidth: 'xl', boxheight: 'lg' }, slots: { body: [text('a')] } },
    { use: 'card', props: { emphasis: 'overlay', boxwidth: 'xl' }, slots: { body: [text('a')] } },
    { use: 'scroll-box', props: { boxwidth: 'xl', boxheight: 'sm' }, text: { label: 'log' }, slots: { body: [text('a')] } },
    { use: 'placeholder', props: { shape: 'circle', boxwidth: 'sm' } },
    { use: 'placeholder', props: { shape: 'block', boxwidth: 'md', boxheight: 'sm' } },
    { use: 'avatar', props: { boxwidth: 'sm' }, text: { name: 'Ann Lee' } },
  ] } },
  { use: 'stack', props: { look: 'notices', pin: 'start', offset: 5 }, slots: { items: [text('a')] } },
  { use: 'stack', props: { look: 'notices', pin: 'top', offset: 5 }, slots: { items: [text('a')] } },
  { use: 'bar', props: { stick: 'bottom', hug: true, at: 'start', offset: 5 }, slots: { body: [text('a')] } },
  { use: 'overlay', props: { side: 'end', float: true, height: 'fit', label: 'w' }, slots: { body: [text('a')] } },
  { use: 'overlay', props: { place: 'top', label: 'w' }, slots: { body: [text('a')] } },
]);

const lamp = { name: 'test-lamp', level: 'atom', kind: 'coded', purpose: 'Test atom.', props: { type: 'object', properties: { mood: { type: 'string' } } } };
const lit = block('test-lit', { said: { type: 'string' } }, [{ use: 'stack', slots: { items: [{ use: 'test-lamp' }, { use: 'button', text: { label: { $bind: 'props.said' } }, on: { press: { action: 'test.press' } } }, text({ $bind: 'props.said' }), { use: 'stack', part: true, slots: { items: [text({ $bind: 'props.said' })] } }] } }]);

const base = withPostBlocks(sample);
export const definition = { ...base, entries: { ...base.entries, 'test-styled': styled, 'test-parted': parted, 'test-lamp': lamp, 'test-lit': lit, 'test-placed': placed } } as unknown as WebDefinition;

/** The part written as a shadow root, which nothing outside looks into. */
export const SHADOWED = 'shadowed';
/** A company's own atom, and a part written as a shadow root. */
export const LIT = 'lit';

/** Words with everything an attribute's value has to escape. */
export const SAID = 'a <b class="c"> & \'d\' > e\u00a0f &gt; "g"';
export const BLOCKS: readonly BlockOnPage[] = [...POST, { id: 'styled', block: 'test-styled', props: { said: SAID, steps: ['One', 'Two', 'Three'] } }, { id: 'parted', block: 'test-parted', props: { said: SAID } }, { id: SHADOWED, block: 'test-parted', props: { said: SAID } }, { id: LIT, block: 'test-lit', props: { said: SAID } }, { id: 'placed', block: 'test-placed', props: {} }];
/** The sample's page of every atom, by itself. */
export const ATOMS = 'atoms-page';

/** Each as the server's drawer gives it, in whatever document this runs in. */
export const drawAll = (): Record<string, string> => ({ ...Object.fromEntries(BLOCKS.map(one => [one.id, renderBlockToHtml({ definition, ...one, ...(one.id === SHADOWED || one.id === LIT ? { partStylesheets: ['/atoms.css'] } : {}) })])), [ATOMS]: renderPageToHtml({ definition, page: ATOMS }) });

/** Takes one of them over in the browser. */
export function take(target: HTMLElement, id: string, inSteps: boolean): void {
  const one = BLOCKS.find(each => each.id === id);
  if (one === undefined) drawPage(target, { definition, page: id, inSteps });
  else drawBlock(target, { definition, ...one, inSteps, onAction: ({ action }) => void presses.push(action) });
}
