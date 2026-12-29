import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { generate } from '../src/index.ts';
import { wordpressFiles } from '../src/wordpress.ts';
import { webBundle } from '../src/web.ts';
import { blockProblems } from '../../web/src/render/block-page.ts';
import type { WebDefinition } from '../../web/src/definition.ts';

/** What a WordPress site gets from the definition: block types, their forms, and each brand as `theme.json` data (0149). */
const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

interface Field { name: string; label: string; required: boolean; control: string; options?: unknown[]; from?: string; fields?: Field[]; item?: Field; size?: boolean }
interface Form { block: string; props: Field[]; text: Field[]; slots: { name: string; words: boolean; each?: { list: string; key: string } }[]; skipped: { name: string; why: string }[] }
interface Index { blocks: string[]; leftOut: { name: string; why: string }[]; images: string[]; icons: string[]; routes: string[]; brands: string[]; requires: object }

const read = (definition: Definition): (<T>(path: string) => T) => {
  const files = new Map(wordpressFiles(definition).map(file => [file.path, String(file.content)]));
  return <T>(path: string) => JSON.parse(files.get(`wordpress/${path}`) ?? 'null') as T;
};
const sample = read(SAMPLE);
const index = sample<Index>('blocks.json');

/** The sample with one more composition, `probe`, and whatever is said of it. */
const withProbe = (card: object): (<T>(path: string) => T) =>
  read({ ...SAMPLE, entries: { ...SAMPLE.entries, probe: { name: 'probe', level: 'block', kind: 'composition', purpose: 'Test block.', file: 'probe.json', composition: [], ...card } } } as unknown as Definition);
const why = (card: object): string | undefined => withProbe(card)<Index>('blocks.json').leftOut.find(one => one.name === 'probe')?.why;
const object = (properties: object, required: string[] = []): object => ({ type: 'object', properties, required });
const TEXT = { type: 'string' };

describe('the target', () => {
  const paths = (targets: string[] | undefined): string[] => {
    const { targets: _left, ...manifest } = SAMPLE.manifest;
    return generate({ ...SAMPLE, manifest: { ...manifest, ...(targets === undefined ? {} : { targets }) } }).map(file => file.path);
  };
  test('is written only for a manifest that names it, and never by default', () => {
    expect(paths(['wordpress']).filter(path => path.startsWith('wordpress/')).length).toBeGreaterThan(20);
    expect(paths(['wordpress']).some(path => path.startsWith('web/'))).toBe(false);
    for (const targets of [undefined, ['web'], ['swift']]) expect(paths(targets).filter(path => path.startsWith('wordpress/'))).toEqual([]);
  });
});

describe('which compositions an editor is offered', () => {
  test('each composition is offered or left out with a reason, and no atom or page is there', () => {
    const compositions = Object.values(SAMPLE.entries).filter(card => card.level === 'block' && card.kind === 'composition').map(card => card.name).sort();
    expect([...index.blocks, ...index.leftOut.map(one => one.name)].sort()).toEqual(compositions);
    for (const name of ['plan-card', 'tab-set', 'accordion', 'lightbox', 'signup-form']) expect(index.blocks).toContain(name);
    for (const name of ['dialog', 'page-shell', 'removable-tag', 'data-grid']) expect(index.blocks).not.toContain(name);
    for (const { why: reason } of index.leftOut) expect(reason.length).toBeGreaterThan(10);
  });

  test('one a page opens, a page frame, one only a page can answer, and one that needs a value no form can say are left out', () => {
    expect(why({})).toBeUndefined();
    expect(why({ composition: [{ use: 'overlay' }] })).toContain('a page opens it');
    expect(why({ composition: [{ use: 'image' }, { use: 'overlay' }] })).toBeUndefined();
    expect(why({ composition: [{ use: 'stack', slots: { items: [{ use: 'region', props: { kind: 'main' } }] } }] })).toContain('whole page');
    expect(why({ events: { change: object({}) } })).toContain('change');
    expect(why({ events: { change: object({}) }, local: { chosen: { shape: 'string', start: '' } } })).toBeUndefined();
    expect(why({ props: object({ cells: { type: 'array', items: {} } }, ['cells']) })).toContain('"cells"');
    expect(why({ props: object({ for: { type: 'string', format: 'field' } }, ['for']) })).toContain('"for"');
  });

  test('an optional setting no form can edit is left out of the form, and said', () => {
    const form = withProbe({ props: object({ cells: { type: 'array', items: {} }, name: TEXT }) })<Form>('blocks/probe/form.json');
    expect(form.props.map(field => field.name)).toEqual(['name']);
    expect(form.skipped).toEqual([{ name: 'cells', why: 'takes a value no form can say' }]);
  });

  test('a composition named as the slot block is, takes no name from it', () => {
    const files = read({ ...SAMPLE, entries: { ...SAMPLE.entries, slot: { ...SAMPLE.entries['plan-card'], name: 'slot' } } } as Definition);
    expect(files<Index>('blocks.json').blocks).not.toContain('slot');
    expect(files<{ title: string }>('blocks/slot/block.json').title).toBe('Slot');
  });
});

describe('a block type', () => {
  test('holds the values as the drawing service takes them, and offers no look of its own', () => {
    expect(sample<object>('blocks/plan-card/block.json')).toMatchObject({
      apiVersion: 3,
      name: 'inregister/plan-card',
      title: 'Plan card',
      description: SAMPLE.entries['plan-card']?.purpose,
      attributes: { props: { type: 'object', default: {} }, text: { type: 'object', default: {} } },
      supports: { html: false, className: false, customClassName: false, align: false },
    });
  });

  test('every name is one WordPress takes', () => {
    for (const name of [...index.blocks, 'slot']) expect(sample<{ name: string }>(`blocks/${name}/block.json`).name).toMatch(/^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/);
  });
});

describe('the form of a block', () => {
  test('is worked out from the card: a group, a list, a switch and the words', () => {
    const form = sample<Form>('blocks/plan-card/form.json');
    expect(form.props.map(({ name, control, required }) => [name, control, required])).toEqual([['plan', 'group', true], ['picked', 'switch', false]]);
    expect(form.props[0]?.fields?.map(({ name, control }) => [name, control])).toEqual([['id', 'text'], ['name', 'text'], ['features', 'list']]);
    expect(form.text).toMatchObject([{ name: 'chooseLabel', label: 'Choose label', control: 'text', required: true }]);
  });

  test('each kind of value has its control', () => {
    const controls = {
      words: [TEXT, { control: 'text' }],
      count: [{ type: 'integer' }, { control: 'number' }],
      on: [{ type: 'boolean' }, { control: 'switch' }],
      look: [{ type: 'string', enum: ['a', 'b'] }, { control: 'choice', options: ['a', 'b'] }],
      image: [{ type: 'string', format: 'image' }, { control: 'choice', from: 'images' }],
      icon: [{ type: 'string', format: 'icon' }, { control: 'choice', from: 'icons' }],
      to: [{ type: 'string', format: 'route' }, { control: 'choice', from: 'routes' }],
      address: [{ type: 'string', format: 'address' }, { control: 'link' }],
      picture: [object({ src: TEXT, alt: TEXT, width: { type: 'number' }, height: { type: 'number' } }), { control: 'picture', size: true }],
      plain: [object({ src: TEXT, alt: TEXT }), { control: 'picture', size: false }],
      names: [{ type: 'array', items: TEXT }, { control: 'list', item: { control: 'text' } }],
      pictures: [{ type: 'array', items: object({ src: TEXT, alt: TEXT }) }, { control: 'list', item: { control: 'picture' } }],
      // A key tells one row from another, so it is made and not typed. An id may be one a backend knows, so it is typed.
      rows: [{ type: 'array', items: object({ key: TEXT, id: TEXT }, ['key']) }, { control: 'rows', fields: [{ name: 'key', control: 'made' }, { name: 'id', control: 'text' }] }],
      key: [TEXT, { control: 'text' }],
    } as const;
    const form = withProbe({ props: object(Object.fromEntries(Object.entries(controls).map(([name, [shape]]) => [name, shape]))) })<Form>('blocks/probe/form.json');
    expect(form.skipped).toEqual([]);
    for (const [name, [, wanted]] of Object.entries(controls)) expect(form.props.find(field => field.name === name)).toMatchObject(wanted as object);
  });

  test('the names a form picks from are the ones that can be drawn', () => {
    const web = webBundle(SAMPLE);
    expect(index.images).toEqual(Object.keys(web.images.items).sort());
    expect(index.icons.length).toBeGreaterThan(5);
    expect(index.brands).toEqual([...SAMPLE.manifest.brands]);
    expect(index.routes).toContain('/demo/pricing');
  });

  /** A value a form could make: every required field filled in, and the optional ones too when `all`. */
  const filled = (fields: readonly Field[], all: boolean): Record<string, unknown> => Object.fromEntries(fields.filter(field => all || field.required).map(field => [field.name, valueOf(field, all)]));
  const valueOf = (field: Field, all: boolean): unknown => {
    switch (field.control) {
      case 'number': return 1;
      case 'switch': return true;
      case 'choice': return field.options?.[0] ?? (index as unknown as Record<string, string[]>)[field.from ?? '']?.[0] ?? '';
      case 'picture': return { src: 'https://pictures.example.com/a.png', alt: 'A', ...(field.size === true ? { width: 1, height: 1 } : {}) };
      case 'group': return filled(field.fields ?? [], all);
      case 'rows': return [filled(field.fields ?? [], all)];
      case 'list': return [valueOf(field.item as Field, all)];
      default: return 'a';
    }
  };
  test('what a form makes fits the card, for each block offered, filled in full or as little as may be', () => {
    const web = webBundle(SAMPLE) as unknown as WebDefinition;
    for (const name of index.blocks) {
      const form = sample<Form>(`blocks/${name}/form.json`);
      for (const all of [false, true]) expect([name, all, blockProblems(web, { block: name, props: filled(form.props, all), text: filled(form.text, all) })]).toEqual([name, all, []]);
    }
  });
});

describe('the slots of a block', () => {
  const outlet = (name: string, more: object = {}): object => ({ outlet: name, ...more });
  const type = (card: object): { slots: Form['slots']; allowed: string[] | undefined } => {
    const files = withProbe(card);
    return { slots: files<Form>('blocks/probe/form.json').slots, allowed: files<{ allowedBlocks?: string[] }>('blocks/probe/block.json').allowedBlocks };
  };

  test('one slot is the block\'s own inner blocks, and takes any', () => {
    expect(type({ slots: ['body'], composition: [{ use: 'card', slots: { body: [outlet('body')] } }] })).toEqual({ slots: [{ name: 'body', words: true }], allowed: undefined });
    expect(sample<Form>('blocks/empty-state/form.json').slots).toEqual([{ name: 'action', words: true }]);
  });

  test('several slots are a slot block each', () => {
    const { slots, allowed } = type({ slots: ['body', 'footer'], composition: [{ use: 'stack', slots: { items: [outlet('body'), outlet('footer')] } }] });
    expect(slots.map(slot => slot.name)).toEqual(['body', 'footer']);
    expect(allowed).toEqual(['inregister/slot']);
    expect(sample<{ parent: string[] }>('blocks/slot/block.json').parent).toContain('inregister/tab-set');
  });

  test('one that goes with the items of a list has a slot block for each item, and names the list and its key', () => {
    expect(sample<Form>('blocks/tab-set/form.json').slots).toEqual([{ name: 'panels', words: true, each: { list: 'tabs', key: 'key' } }]);
    // Written twice, once for each side of a `when`.
    expect(sample<Form>('blocks/accordion/form.json').slots).toEqual([{ name: 'panels', words: true, each: { list: 'sections', key: 'key' } }]);
    expect(sample<{ allowedBlocks: string[] }>('blocks/accordion/block.json').allowedBlocks).toEqual(['inregister/slot']);
  });

  test('one drawn again for each item takes blocks and no words of the site\'s own, as the drawing service has it', () => {
    const card = { props: object({ times: { type: 'array', items: TEXT } }), slots: ['body'], composition: [{ use: 'card', each: { $bind: 'props.times' }, as: 'one', key: { $bind: 'one' }, slots: { body: [outlet('body')] } }] };
    const { slots, allowed } = type(card);
    expect(slots).toEqual([{ name: 'body', words: false }]);
    expect(allowed).toContain('inregister/plan-card');
    const web = { entries: { ...(webBundle(SAMPLE) as unknown as WebDefinition).entries, probe: { name: 'probe', level: 'block', kind: 'composition', ...card } } } as unknown as WebDefinition;
    expect(blockProblems(web, { block: 'probe', props: { times: ['a'] }, slots: { body: [{ place: 'words' }] } })).toHaveLength(1);
  });

  test('one whose items are not a setting is left out, and said', () => {
    const form = withProbe({ local: { open: { shape: 'string', start: '' } }, slots: ['body'], composition: [{ use: 'stack', slots: { items: [outlet('body', { pick: { $bind: 'local.open' } })] } }] })<Form>('blocks/probe/form.json');
    expect([form.slots, form.skipped.map(one => one.name)]).toEqual([[], ['body']]);
  });
});

describe('a brand as theme.json data', () => {
  type Theme = { version: number; title: string; settings: { color: { palette: { slug: string; color: string }[] }; spacing: { spacingSizes: { slug: string; size: string }[] } }; styles: { color: Record<string, string> } };

  test('each value is the live setting with this build\'s value behind it, so a change and a dark side reach WordPress\'s own blocks', () => {
    for (const id of SAMPLE.manifest.brands) {
      const theme = sample<Theme>(`themes/${id}.json`);
      expect(theme.version).toBe(3);
      expect(theme.title).toBe(SAMPLE.manifest.brandNames[id] ?? '');
      const surface = theme.settings.color.palette.find(one => one.slug === 'surface')?.color;
      expect(surface).toMatch(/^var\(--color-surface, #[0-9A-Fa-f]{6}\)$/);
      expect(theme.styles.color['background']).toBe(surface as string);
    }
    expect(sample<Theme>('themes/a.json').settings.color.palette).not.toEqual(sample<Theme>('themes/b.json').settings.color.palette);
  });

  test('what is not a colour or a step is not offered as one, and nothing unset is written', () => {
    const text = JSON.stringify(SAMPLE.manifest.brands.map(id => sample<Theme>(`themes/${id}.json`)));
    for (const wrong of ['--color-scheme', '--font-synthesis', '--text-area-min', 'initial', 'undefined']) expect(text).not.toContain(wrong);
    expect(sample<Theme>('themes/a.json').settings.spacing.spacingSizes.map(one => one.slug).slice(0, 4)).toEqual(['0', '1', '1-5', '2']);
  });
});
