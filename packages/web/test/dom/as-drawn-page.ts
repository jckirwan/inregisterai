/** What `as-drawn.test.ts` draws on the server and in Chromium: the post of `block-post.ts`, two compositions more, and the sample's page of every atom. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { definition as sample } from '../../src/definition.ts';
import type { WebDefinition } from '../../src/definition.ts';
import { drawBlock } from '../../src/render/draw-block.ts';
import type { BlockOnPage } from '../../src/render/draw-block.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { renderBlockToHtml, renderPageToHtml } from '../../src/server/render-html.ts';
import { POST, withPostBlocks } from './block-post.ts';

registerOwnBlocks();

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

const base = withPostBlocks(sample);
export const definition = { ...base, entries: { ...base.entries, 'test-styled': styled, 'test-parted': parted } } as unknown as WebDefinition;

/** The part written as a shadow root, which nothing outside looks into. */
export const SHADOWED = 'shadowed';

/** Words with everything an attribute's value has to escape. */
export const SAID = 'a <b class="c"> & \'d\' > e\u00a0f &gt; "g"';
export const BLOCKS: readonly BlockOnPage[] = [...POST, { id: 'styled', block: 'test-styled', props: { said: SAID, steps: ['One', 'Two', 'Three'] } }, { id: 'parted', block: 'test-parted', props: { said: SAID } }, { id: SHADOWED, block: 'test-parted', props: { said: SAID } }];
/** The sample's page of every atom, by itself. */
export const ATOMS = 'atoms-page';

/** Each as the server's drawer gives it, in whatever document this runs in. */
export const drawAll = (): Record<string, string> => ({ ...Object.fromEntries(BLOCKS.map(one => [one.id, renderBlockToHtml({ definition, ...one, ...(one.id === SHADOWED ? { partStylesheets: ['/atoms.css'] } : {}) })])), [ATOMS]: renderPageToHtml({ definition, page: ATOMS }) });

/** Takes one of them over in the browser. */
export function take(target: HTMLElement, id: string, inSteps: boolean): void {
  const one = BLOCKS.find(each => each.id === id);
  if (one === undefined) drawPage(target, { definition, page: id, inSteps });
  else drawBlock(target, { definition, ...one, inSteps });
}
