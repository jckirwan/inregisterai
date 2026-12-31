/**
 * What a WordPress site needs from the definition (0149): a block type for each composition an editor can use by itself, a form for its
 * settings and words, and each brand's settings as `theme.json` data. It writes files only. A plugin registers the blocks, draws the
 * forms and asks for the HTML.
 *
 *   wordpress/blocks.json               which compositions are offered, which are left out and why, and the names a form picks from
 *   wordpress/blocks/<name>/block.json  the block type
 *   wordpress/blocks/<name>/form.json   its fields and its slots
 *   wordpress/blocks/slot/block.json    one slot of a block that has several
 *   wordpress/saved-html.json          what a block's saved HTML may have in it (0170)
 *   wordpress/words/<language>.json    the words such HTML may have that are the definition's own
 *   wordpress/*.tests.json              cases a plugin tries its own check of saved HTML its own hash and its own signature with
 *   wordpress/themes/<brand>.json       the brand's settings, for WordPress's own blocks
 */
import { childLists, isPage, ownValue } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition, Schema } from '@inregister/definition';
import { GENERATED_NOTE, type OutputFile } from './index.ts';
import savedHtmlCases from './saved-html-cases.json';
import { savedHtmlRules, savedHtmlWords } from './saved-html.ts';
import signatureCases from './signature-cases.json';
import hashCases from './values-hash-cases.json';
import { resolvedTokens, webBundle, webSettingName, webSettingValue } from './web.ts';

/** What every block's name starts with in WordPress. */
const NAMESPACE = 'inregister';
/** The block type that is one slot of another. No composition is offered under this name. */
const SLOT = 'slot';
/** The first WordPress that reads both files as they are written: `theme.json` version 3. Block API version 3 is older. */
const LEAST_WORDPRESS = '6.6';

/** One field of a form. `control` says what edits it. The value it makes is the one the composition's card takes. */
type Field = {
  readonly name: string;
  readonly label: string;
  readonly help?: string;
  readonly required: boolean;
} & Control;
/**
 * - `text`, `number`, `switch`: one value.
 * - `choice`: one of `options`. `from` names a list in `blocks.json` instead.
 * - `link`: an address, picked or typed.
 * - `picture`: an object with `src` and `alt`, and `width` and `height` where it has them, filled from the media library.
 * - `made`: a key that tells one row from another. The editor makes it once, unique in its list, and never shows or changes it.
 * - `group`: an object with `fields`. `list`: a list of one `item`. `rows`: a list of objects, each with `fields`.
 */
type Control =
  | { readonly control: 'text' | 'number' | 'switch' | 'link' | 'made' }
  | { readonly control: 'choice'; readonly options: readonly (string | number | boolean)[] }
  | { readonly control: 'choice'; readonly from: 'images' | 'icons' | 'routes' | 'brands' }
  | { readonly control: 'picture'; readonly size: boolean }
  | { readonly control: 'group' | 'rows'; readonly fields: readonly Field[] }
  | { readonly control: 'list'; readonly item: Control };

interface LeftOut {
  readonly name: string;
  readonly why: string;
}

/** How a slot is filled. `words` says whether the site's own content may go in it, as a place (0106). `each` names the list and field its items are keyed by (0057). */
interface FormSlot {
  readonly name: string;
  readonly words: boolean;
  readonly each?: { readonly list: string; readonly key: string };
}

/** Text that only means something to whoever writes a page: it names another part of the page, or is written in a form of its own. */
const FOR_PAGES: ReadonlySet<string> = new Set(['field', 'field-of-value', 'changing', 'path', 'columns', 'column-steps']);
const LISTS: Readonly<Record<string, 'images' | 'icons' | 'routes' | 'brands'>> = { image: 'images', icon: 'icons', route: 'routes', brand: 'brands' };

/** `plan-card` is "Plan card", and `chooseLabel` is "Choose label". */
function title(name: string): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What edits a value of this shape, or why nothing can. `row` is true for a field of an item of a list. */
function controlFor(name: string, shape: Schema, row = false): Control | string {
  if (shape.format !== undefined && FOR_PAGES.has(shape.format)) return 'names something only a page has';
  const from = shape.format === undefined ? undefined : LISTS[shape.format];
  if (from !== undefined) return { control: 'choice', from };
  if (shape.format === 'address') return { control: 'link' };
  if (shape.enum !== undefined) return { control: 'choice', options: shape.enum };
  if (shape.type === 'string') return { control: row && name === 'key' ? 'made' : 'text' };
  if (shape.type === 'number' || shape.type === 'integer') return { control: 'number' };
  if (shape.type === 'boolean') return { control: 'switch' };
  if (shape.type === 'object' && shape.properties !== undefined && shape.values === undefined) {
    const { src, alt, width, height } = shape.properties;
    if (src?.type === 'string' && alt?.type === 'string') return { control: 'picture', size: width !== undefined && height !== undefined };
    const inner = fieldsOf(shape, row);
    return typeof inner === 'string' ? inner : { control: 'group', fields: inner.fields };
  }
  if (shape.type === 'array' && shape.items !== undefined) {
    const item = controlFor(name, shape.items, true);
    if (typeof item === 'string') return item;
    return item.control === 'group' ? { control: 'rows', fields: item.fields } : { control: 'list', item };
  }
  return 'takes a value no form can say';
}

/** The fields of an object, with the optional ones no form can edit left out. Why, when a required one cannot be edited. */
function fieldsOf(shape: Schema, row = false): { readonly fields: Field[]; readonly skipped: LeftOut[] } | string {
  const fields: Field[] = [];
  const skipped: LeftOut[] = [];
  for (const [name, inner] of Object.entries(shape.properties ?? {})) {
    const required = shape.required?.includes(name) === true;
    const control = controlFor(name, inner, row);
    if (typeof control !== 'string') fields.push({ name, label: title(name), ...(inner.description === undefined ? {} : { help: inner.description }), required, ...control });
    // Said of the innermost setting that cannot be edited.
    else if (required) return control.startsWith('its ') ? control : `its "${name}" ${control}`;
    else skipped.push({ name, why: control });
  }
  return { fields, skipped };
}

/** Every node of a composition, with the nodes round it that repeat, outermost first. */
function* nodesOf(nodes: readonly CompositionNode[] | undefined, round: readonly CompositionNode[] = []): Generator<{ node: CompositionNode; round: readonly CompositionNode[] }> {
  for (const node of nodes ?? []) {
    const inside = node.each === undefined ? round : [...round, node];
    yield { node, round: inside };
    for (const [, list] of childLists(node)) yield* nodesOf(list, inside);
  }
}

/** The path of a bind written alone, such as `props.tabs`. */
function pathOf(value: unknown): string | undefined {
  const bind = value as { $bind?: unknown; via?: unknown } | undefined;
  return typeof bind?.$bind === 'string' && bind.via === undefined ? bind.$bind : undefined;
}

/** How each slot of a composition is filled, and the ones an editor cannot fill. */
function slotsOf(card: BlockCard): { readonly slots: FormSlot[]; readonly skipped: LeftOut[] } {
  const slots: FormSlot[] = [];
  const skipped: LeftOut[] = [];
  for (const name of card.slots ?? []) {
    const outlets = [...nodesOf(card.composition)].filter(({ node }) => node.outlet === name);
    if (outlets.every(({ node }) => node.pick === undefined)) {
      // One element cannot be in every copy of a repeated part, so only blocks go in such a slot. The drawing service holds the same line.
      slots.push({ name, words: outlets.every(({ round }) => round.length === 0) });
      continue;
    }
    // A slot may be written twice, once for each side of a `when`. Every one must go with the items of the same list.
    const [first, ...others] = outlets.map(({ node, round }) => {
      const [item, ...rest] = pathOf(node.pick)?.split('.') ?? [];
      const list = pathOf(round.find(one => one.as === item)?.each)?.split('.');
      return rest.length === 1 && list?.length === 2 && list[0] === 'props' ? { list: list[1] as string, key: rest[0] as string } : undefined;
    });
    if (first !== undefined && others.every(one => one?.list === first.list && one.key === first.key)) slots.push({ name, words: true, each: first });
    else skipped.push({ name, why: 'goes with items that are not a setting of the block' });
  }
  return { slots, skipped };
}

/** Why an editor is not offered a composition, or nothing. It is worked out from the card, so nobody keeps a list. */
function notByItself(card: BlockCard): string | undefined {
  if (!/^[a-z][a-z0-9-]*$/.test(card.name) || card.name === SLOT) return 'its name is not one a WordPress block can have';
  // One with something beside its overlay, such as a picture that opens it, works alone.
  const nodes = card.composition ?? [];
  if (nodes.length > 0 && nodes.every(node => node.use === 'overlay')) return 'a page opens it, and nothing in a post does';
  if ([...nodesOf(card.composition)].some(({ node }) => node.use === 'skip-link' || (node.use === 'region' && node.props?.['kind'] === 'main'))) return 'it is the frame of a whole page';
  const events = Object.keys(card.events ?? {});
  // A block that holds a value of its own works alone, and says what happened to a page that listens.
  if (events.length > 0 && Object.keys(card.local ?? {}).length === 0) return `only a page can answer what it raises: ${events.join(', ')}`;
  return undefined;
}

interface Offered {
  readonly card: BlockCard;
  readonly form: { readonly block: string; readonly props: readonly Field[]; readonly text: readonly Field[]; readonly slots: readonly FormSlot[]; readonly skipped: readonly LeftOut[] };
}

/** A composition as an editor uses it, or why it is left out. */
function offer(card: BlockCard, variants: readonly string[]): Offered | string {
  const why = notByItself(card);
  if (why !== undefined) return why;
  const props = fieldsOf(card.props ?? {});
  if (typeof props === 'string') return props;
  const { slots, skipped } = slotsOf(card);
  const text = Object.entries(card.text ?? {}).map(([name, slot]): Field => ({ name, label: title(name), ...(slot.purpose === undefined ? {} : { help: slot.purpose }), required: slot.required, control: 'text' }));
  return {
    card,
    form: {
      block: card.name,
      props: [...(variants.length === 0 ? [] : [{ name: 'variant', label: 'Variant', required: false, control: 'choice' as const, options: variants }]), ...props.fields],
      text,
      slots,
      skipped: [...props.skipped, ...skipped],
    },
  };
}

/** A block with more than one slot, or one that goes with the items of a list, has a block inside it for each. */
const hasSlotBlocks = ({ form }: Offered): boolean => form.slots.length > 1 || form.slots.some(slot => slot.each !== undefined);

function blockType({ card, form }: Offered, offered: readonly string[]): object {
  const only = hasSlotBlocks({ card, form }) ? [`${NAMESPACE}/${SLOT}`] : form.slots[0]?.words === false ? offered : undefined;
  return {
    $schema: 'https://schemas.wp.org/trunk/block.json',
    apiVersion: 3,
    name: `${NAMESPACE}/${card.name}`,
    title: title(card.name),
    category: 'design',
    description: card.purpose,
    ...((card.aliases ?? []).length === 0 ? {} : { keywords: card.aliases }),
    ...(only === undefined ? {} : { allowedBlocks: only }),
    textdomain: NAMESPACE,
    // Held as the drawing service takes them. One attribute for each setting would run into WordPress's own, such as `align` and `style`.
    attributes: { props: { type: 'object', default: {} }, text: { type: 'object', default: {} } },
    // Its look comes from the brand, so WordPress offers none of its own on it.
    supports: { html: false, className: false, customClassName: false, align: false },
  };
}

function slotType(parents: readonly string[]): object {
  return {
    $schema: 'https://schemas.wp.org/trunk/block.json',
    apiVersion: 3,
    name: `${NAMESPACE}/${SLOT}`,
    title: 'Slot',
    category: 'design',
    description: 'One slot of the block round it. The block puts it there, and it is not added by hand.',
    parent: parents,
    textdomain: NAMESPACE,
    attributes: { name: { type: 'string', default: '' }, key: { type: 'string', default: '' } },
    supports: { html: false, className: false, customClassName: false, align: false, inserter: false, reusable: false },
  };
}

/** The settings of a brand whose names start with `start`, as presets. Each is the live setting, with the value of this build behind it. */
function presets(brand: Readonly<Record<string, string>>, start: string, leave: readonly string[] = []): { slug: string; name: string; value: string }[] {
  return Object.keys(brand)
    .filter(name => name.startsWith(start) && !leave.includes(name) && brand[name] !== 'initial')
    .sort((one, two) => one.localeCompare(two, 'en', { numeric: true }))
    .map(name => ({ slug: name.slice(start.length), name: /^--space-/.test(name) ? name.slice(start.length).replace('-', '.') : title(name.slice(start.length)), value: live(brand, name) }));
}
/**
 * A setting as CSS that follows the brand's stylesheet, so a change, a dark side and a brand section reach WordPress's own
 * blocks too. It is read under the name the stylesheet writes, `--ir-font-*` for a font setting.
 */
const live = (brand: Readonly<Record<string, string>>, name: string): string => `var(${webSettingName(name)}, ${webSettingValue(brand[name] ?? 'inherit')})`;

/** The step names of the text scale: `--text-<step>` holds other settings too, such as `--text-area-min`. */
const TEXT_STEPS = ['small', 'body', 'lede', 'title', 'figure'];

function themeData(brand: Readonly<Record<string, string>>, name: string): object {
  const has = (setting: string): boolean => brand[setting] !== undefined && brand[setting] !== 'initial';
  const said = (fields: Readonly<Record<string, string>>): Record<string, string> => Object.fromEntries(Object.entries(fields).filter(([, setting]) => has(setting)).map(([field, setting]) => [field, live(brand, setting)]));
  return {
    $schema: 'https://schemas.wp.org/trunk/theme.json',
    version: 3,
    title: name,
    settings: {
      color: { custom: false, customGradient: false, defaultPalette: false, defaultGradients: false, palette: presets(brand, '--color-', ['--color-scheme']).map(({ slug, name: label, value }) => ({ slug, name: label, color: value })) },
      typography: {
        customFontSize: false,
        defaultFontSizes: false,
        fluid: false,
        fontFamilies: presets(brand, '--font-', ['--font-synthesis']).map(({ slug, name: label, value }) => ({ slug, name: label, fontFamily: value })),
        fontSizes: TEXT_STEPS.filter(step => has(`--text-${step}`)).map(step => ({ slug: step, name: title(step), size: live(brand, `--text-${step}`) })),
      },
      spacing: { customSpacingSize: false, defaultSpacingSizes: false, spacingSizes: presets(brand, '--space-').map(({ slug, name: label, value }) => ({ slug, name: label, size: value })) },
    },
    styles: {
      color: said({ background: '--color-surface', text: '--color-text' }),
      typography: said({ fontFamily: '--font-body', fontSize: '--text-body' }),
      spacing: said({ blockGap: '--space-4' }),
      elements: {
        heading: { color: said({ text: '--color-text' }), typography: said({ fontFamily: '--font-heading', fontWeight: '--heading-weight', letterSpacing: '--heading-tracking' }) },
        link: { color: said({ text: '--color-action' }) },
        button: {
          color: said({ background: '--button-surface', text: '--button-text' }),
          border: said({ radius: has('--radius-button') ? '--radius-button' : '--radius-control' }),
          typography: said({ fontWeight: '--button-weight' }),
          ':hover': { color: said({ background: '--button-hover-surface', text: '--button-hover-text' }) },
        },
      },
    },
  };
}

const json = (path: string, value: object): OutputFile => ({ path: `wordpress/${path}`, content: `${JSON.stringify(value, null, 2)}\n` });

/** The files for a WordPress site. Written only for a manifest that names the `wordpress` target. */
export function wordpressFiles(definition: Definition): OutputFile[] {
  const cards = Object.values(definition.entries).filter((card): card is BlockCard => !isPage(card) && card.level === 'block' && card.kind === 'composition').sort((one, two) => (one.name < two.name ? -1 : 1));
  // What the web definition carries is what can be drawn: a picture or an icon that nothing uses is not in it.
  const bundle = webBundle(definition);
  const { icons, images } = bundle;
  const variants = (bundle['variants'] ?? {}) as Readonly<Record<string, object>>;
  const offered: Offered[] = [];
  const leftOut: LeftOut[] = [];
  for (const card of cards) {
    const made = offer(card, Object.keys(ownValue(variants, card.name) ?? {}));
    if (typeof made === 'string') leftOut.push({ name: card.name, why: made });
    else offered.push(made);
  }
  const names = offered.map(({ card }) => `${NAMESPACE}/${card.name}`);
  const parents = offered.filter(hasSlotBlocks).map(({ card }) => `${NAMESPACE}/${card.name}`);
  const { manifest } = definition;
  return [
    json('blocks.json', {
      note: GENERATED_NOTE,
      requires: { wordpress: LEAST_WORDPRESS },
      blocks: offered.map(({ card }) => card.name),
      leftOut,
      images: Object.keys(images.items).sort(),
      icons: Object.keys(icons.sets[icons.base]?.icons ?? {}).sort(),
      routes: Object.values(definition.entries).filter(isPage).map(page => page.route).sort(),
      brands: manifest.brands,
    }),
    ...offered.flatMap(one => [json(`blocks/${one.card.name}/block.json`, blockType(one, names)), json(`blocks/${one.card.name}/form.json`, one.form)]),
    ...(parents.length === 0 ? [] : [json(`blocks/${SLOT}/block.json`, slotType(parents))]),
    json('saved-html.json', { note: GENERATED_NOTE, ...savedHtmlRules(definition, offered.map(({ card }) => card)) }),
    ...manifest.languages.map(language => json(`words/${language}.json`, savedHtmlWords(definition, offered.map(({ card }) => card), language))),
    json('saved-html.tests.json', savedHtmlCases),
    json('values-hash.tests.json', hashCases),
    json('signature.tests.json', signatureCases),
    ...Object.entries(resolvedTokens(definition)).map(([id, brand]) => json(`themes/${id}.json`, themeData(brand, manifest.brandNames[id] ?? title(id)))),
  ];
}
