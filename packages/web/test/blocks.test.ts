import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const BLOCK_DIR = join(ROOT, 'packages', 'web', 'src', 'blocks');

type Watched = { readonly observedAttributes?: readonly string[] };
let blocks: Readonly<Record<string, Watched>> = {};

beforeAll(async () => {
  // The tests run without a browser. The blocks only need a base class to extend in order to be loaded and looked at.
  const globals = globalThis as { HTMLElement?: unknown };
  globals.HTMLElement ??= class {};
  // The generated list of registrations is the only way a block gets in, so it is what the tests load.
  (await import('../../../generated/web/registered.ts')).registerOwnBlocks();
  const registered: ReadonlyMap<string, object> = (await import('../src/blocks/register.ts')).registeredBlocks();
  blocks = Object.fromEntries(registered) as Readonly<Record<string, Watched>>;
});

describe('coded blocks on the web', () => {
  const coded = Object.values(SAMPLE.entries).filter(card => card.kind === 'coded');

  test('the web has code for exactly the coded blocks the definition names', () => {
    expect(Object.keys(blocks).sort()).toEqual(coded.map(card => card.name).sort());
  });

  for (const card of coded) {
    test(`${card.name} watches every setting and text slot on its card, and nothing else`, () => {
      // `variant` is given to a block by the loader when a variant set names it (0063); the renderer resolves it, so the block does not watch it.
      const wanted = [...Object.keys(card.props?.properties ?? {}).filter(name => name !== 'variant'), ...Object.keys(card.text ?? {})];
      expect([...(blocks[card.name]?.observedAttributes ?? [])].sort()).toEqual(wanted.sort());
    });
  }

  test('every word a screen reader needs is a required text slot', () => {
    const spoken: Readonly<Record<string, readonly string[]>> = {
      button: ['label'],
      busy: ['label'],
      'status-dot': ['label'],
      avatar: ['name'],
      video: ['label'],
      audio: ['label'],
      progress: ['label'],
      meter: ['label'],
      'scroll-box': ['label'],
      checkbox: ['label'],
      radio: ['label'],
      switch: ['label'],
      'text-field': ['label'],
      dialog: ['title', 'closelabel'],
      tooltip: ['text'],
    };
    for (const [name, slots] of Object.entries(spoken)) {
      for (const slot of slots) expect({ name, slot, required: SAMPLE.entries[name]?.text?.[slot]?.required }).toEqual({ name, slot, required: true });
    }
    // A tag draws no control (0064, #268): a removable tag is a recipe whose remove words are required.
    expect(SAMPLE.entries['tag']?.text?.['removelabel']).toBeUndefined();
    expect(SAMPLE.entries['removable-tag']?.text?.['removelabel']).toMatchObject({ required: true });
  });

  test('an icon setting takes any icon a brand set has', () => {
    // Any icon in a brand's set may be asked for; the check holds the name to the sets, not a list in the card.
    expect(SAMPLE.entries['icon']?.props?.properties?.['name']?.format).toBe('icon');
    expect(SAMPLE.entries['button']?.props?.properties?.['icon']?.format).toBe('icon');
  });

  test('the image block takes a registered image by name, or a picture from content or an answer (0031, 0048), and steps for its shape; it draws no link and holds no words (#268)', () => {
    expect(SAMPLE.entries['image']?.props?.properties?.['name']?.format).toBe('image');
    expect(Object.keys(SAMPLE.entries['image']?.props?.properties ?? {})).toEqual(['boxwidth', 'boxheight', 'name', 'picture', 'fit', 'stretch', 'faded', 'turn', 'flip', 'ratio', 'round', 'width', 'iconsize', 'maxheight', 'place', 'ring', 'glow', 'backing', 'padding', 'presses', 'loads', 'fitscreen']);
    expect(SAMPLE.entries['image']?.alsoMakes).toBeUndefined();
    expect(SAMPLE.entries['image']?.props?.properties?.['picture']?.required).toEqual(['src', 'alt']);
    expect(SAMPLE.entries['image']?.props?.required ?? []).toEqual([]);
    expect(SAMPLE.entries['image']?.text).toBeUndefined();
  });

  test('a setting or text slot of a coded block is one lower-case word, so it can be an attribute', () => {
    for (const card of coded) {
      for (const name of [...Object.keys(card.props?.properties ?? {}), ...Object.keys(card.text ?? {})]) expect({ block: card.name, name, fits: /^[a-z]+$/.test(name) }).toEqual({ block: card.name, name, fits: true });
    }
  });

  test('the atoms page shows every atom of the product, and has words for each in every language', () => {
    // The site's own atoms in registered/ (the pictures on the landing page, the wordmark) are a company's, not the product's.
    const atoms = coded.filter(card => card.level === 'atom' && card.file?.startsWith('atoms/') === true).map(card => card.name).sort();
    const page = SAMPLE.entries['atoms-page'];
    const shown = new Set<string>();
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (typeof value === 'object' && value !== null) {
        const use = (value as { use?: unknown }).use;
        if (typeof use === 'string') shown.add(use);
        Object.values(value).forEach(visit);
      }
    };
    visit(page?.composition);
    expect(atoms.filter(name => !shown.has(name))).toEqual([]);
    for (const language of SAMPLE.manifest.languages) {
      const described = (SAMPLE.content['atoms']?.[language] as { atoms?: Readonly<Record<string, unknown>> } | undefined)?.atoms ?? {};
      expect(Object.keys(described).sort()).toEqual(atoms);
    }
  });

  test('every page has exactly one top-level heading', () => {
    type Node = NonNullable<(typeof SAMPLE.entries)[string]['composition']>[number];
    type Fill = () => number;
    const rankOf = (value: unknown, props: Readonly<Record<string, unknown>>): unknown => {
      const path = (value as { $bind?: unknown } | null)?.$bind;
      return typeof path === 'string' && path.startsWith('props.') ? props[path.slice('props.'.length)] : value;
    };
    // Counts rank 1 headings the way the page is drawn: composites are opened up, and slot content keeps the settings of where it was written.
    const count = (nodes: readonly Node[], props: Readonly<Record<string, unknown>>, slots: Readonly<Record<string, Fill>>): number =>
      nodes.reduce((total, node) => {
        if (node.outlet !== undefined) return total + (slots[node.outlet]?.() ?? 0);
        const card = node.use === undefined ? undefined : SAMPLE.entries[node.use];
        if (card === undefined) return total;
        const given = Object.fromEntries(Object.entries(node.props ?? {}).map(([name, value]) => [name, rankOf(value, props)]));
        const fills = Object.fromEntries(Object.entries(node.slots ?? {}).map(([name, children]) => [name, (): number => count(children, props, slots)]));
        if (card.kind === 'composition') return total + count(card.composition ?? [], given, fills);
        const own = card.name === 'heading' && given['rank'] === 1 ? 1 : 0;
        return total + own + Object.values(fills).reduce((sum, fill) => sum + fill(), 0);
      }, 0);
    const pages = Object.values(SAMPLE.entries).filter(card => card.level === 'page');
    expect(pages.length).toBe(9);
    for (const page of pages) expect({ page: page.name, topHeadings: count(page.composition ?? [], {}, {}) }).toEqual({ page: page.name, topHeadings: 1 });
  });

  test('no block has a colour typed in, or a left or right', () => {
    for (const file of readdirSync(BLOCK_DIR).filter(name => name.endsWith('.ts'))) {
      const source = readFileSync(join(BLOCK_DIR, file), 'utf8');
      expect({ file, found: source.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/g) }).toEqual({ file, found: null });
      expect({ file, found: source.match(/\b(?:[mp][lr]|left|right|text-left|text-right|border-[lr])-/g) }).toEqual({ file, found: null });
    }
  });
});
