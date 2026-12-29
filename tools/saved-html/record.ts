/**
 * What the drawer writes, read off what it wrote (0170). Every atom of the product is drawn on the server document with each value of each
 * setting on its card, alone and many together, and so is every composition and every page of the sample. What comes out is noted: the
 * elements each atom makes, and what each attribute held. Nobody types the list.
 *
 *   bun run saved-html           writes packages/generate/src/written.json, and the cases a site's own check is tried with
 *   bun run saved-html --check   says whether it is up to date
 */
import '../../packages/web/src/server/dom.ts';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRINT_USES, SCREENS_USES, loadDefinition } from '../../packages/definition/src/index.ts';
import type { BlockCard, Schema } from '../../packages/definition/src/index.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';
import { placementOf } from '../../packages/web/src/saved-html.ts';
import { registerOwnBlocks } from '../../generated/web/registered.ts';

const ROOT = join(import.meta.dir, '..', '..');
registerOwnBlocks();
const { renderBlockToHtml, renderPageToHtml } = await import('../../packages/web/src/server/render-html.ts');
const { definition } = await import('../../packages/web/src/definition.ts');

/** Values no code holds, so where one comes out says what an attribute holds. */
const WORDS = 'Zqwords';
const ADDRESS = 'https://pictures.example.com/zq-address.png';
const ID = 'zq';
/** How many mixes of settings each atom is drawn with, beside one at a time and all at once. */
const MIXES = 150;

/** The same mixes every time. */
let seed = 1;
const any = (below: number): number => {
  seed = (seed * 48271) % 2147483647;
  return seed % below;
};

const listOf: Readonly<Record<string, readonly string[]>> = {
  image: Object.keys(definition.images?.items ?? {}).slice(0, 2),
  icon: ['check', 'close'],
  route: ['/demo/pricing', ADDRESS],
  brand: definition.manifest.brands,
  address: [ADDRESS, '/zq-path', 'mailto:zq@site.example', '#zq_part'],
};

/** Values that fit a shape: every step of a list, both sides of a switch, a few of what is free. */
function valuesOf(name: string, shape: Schema): unknown[] {
  if (shape.format !== undefined && listOf[shape.format] !== undefined) return [...(listOf[shape.format] ?? [])];
  if (shape.enum !== undefined) return [...shape.enum];
  if (shape.type === 'boolean') return [true, false];
  if (shape.type === 'number' || shape.type === 'integer') return [2, 0, 40];
  if (shape.type === 'array') return [[], ...(shape.items === undefined ? [] : [valuesOf(name, shape.items).slice(0, 3)])];
  if (shape.type === 'object') {
    const whole = Object.entries(shape.properties ?? {}).map(([key, inner]) => [key, valuesOf(key, inner)[0]] as const);
    return [Object.fromEntries(whole), Object.fromEntries(whole.filter(([key]) => shape.required?.includes(key) === true))];
  }
  if (/^(src|href|poster|to|download)$/.test(name)) return [ADDRESS, '/zq-path'];
  return [WORDS, `${WORDS} two`, '2026-02-03', '12:30', '1 md:2 xl:3', '1 @md:2'];
}

/** What an attribute holds: an address, words a person meets, the id of an element, classes, a style, one of a few values, or anything plain. */
type Holds = 'address' | 'words' | 'id' | 'classes' | 'style' | 'plain' | readonly string[];

/** These name an element by its id, whatever the id is made of. */
const NAMES_AN_ID = ['id', 'for', 'list', 'headers', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-details', 'aria-activedescendant', 'aria-errormessage'];
/** What a browser does something with. Each is held to the few values the drawer was seen to write. */
const ACTS = ['type', 'target', 'rel', 'role', 'popover', 'kind', 'preload', 'data-ir-part', 'tabindex'];
/** What a person sees or hears of an attribute. It is words wherever it is, whatever wrote it. */
const SAID = ['aria-label', 'aria-valuetext', 'aria-roledescription', 'alt', 'title', 'placeholder', 'abbr', 'label', 'summary'];
/** Where a browser reads an address. The recording must have seen one in each it finds, or it does not know what may be there. */
const READS_ADDRESS = ['href', 'src', 'srcset', 'poster', 'action', 'formaction', 'cite', 'data', 'background', 'ping', 'xlink:href', 'data-ir-src'];
/** What no drawing may write. Seen once, nothing is recorded. */
const NEVER = /^on|^srcdoc$|^formaction$|^action$|^is$|^contenteditable$/;

interface Seen { address: boolean; words: boolean; own: boolean; classes: boolean; readonly values: Set<string> }
interface Part { readonly attributes: Record<string, Seen>; readonly classes: Set<string>; readonly placements: Set<string>; readonly styles: Record<string, Set<string>> }
type Atom = Record<string, Part>;
const atoms: Record<string, Atom> = {};
const sheets = new Set<string>();
/** The product's own atoms. One of the sample company's is not every site's, so what it writes is no part of the list. */
const product = new Set(readdirSync(join(ROOT, 'definition', 'atoms')).map(file => file.replace(/\.json$/, '')));

/** What puts an element somewhere else on the page. Its value is kept as it was, so no other place can be said. */
const MOVES = /^(?:inset|margin|transform|translate|scale|z-index)/;
/** What the anchor-position behaviour writes on a panel that is open: a place on the screen. Nothing is measured where HTML is drawn to be saved, so it is no part of the list. */
const ON_SCREEN = ['position', 'top', 'left', 'right', 'bottom', 'margin'];

/** A style's value with each number as `#`, the step at the end of a setting's name as `@`, the name of a container as `~`, and the words it carries as `"*"`. */
const shapeOf = (property: string, value: string): string =>
  property === 'container-name' || property === 'container'
    ? value.replace(/^[a-z][a-z0-9-]*/, '~')
    : MOVES.test(property)
    ? value
    : value
        .replace(/"(?:[^"\\]|\\.)*"/g, text => (text === '""' ? text : '"*"'))
        .replace(/(--[a-z]+(?:-[a-z]+)*)-\d+(?:-\d+)?/g, '$1-@')
        .replace(/-?\d+(?:\.\d+)?/g, '#');

function noteElement(element: Element, id: string): void {
  let owner: Element | null = element;
  while (owner !== null && !owner.localName.startsWith('ir-')) owner = owner.parentElement;
  // A place is the site's own, and may stand in any atom. A part (0051) is the runtime's, round what a node draws. What no atom is round is the block's own element.
  const name = element.hasAttribute('data-ir-place') ? 'place' : element.getAttribute('data-ir-part') === '' ? 'part' : (owner?.localName ?? '');
  if (name.startsWith('ir-') && !product.has(name.slice(3))) return;
  const part = ((atoms[name] ??= {})[element.localName] ??= { attributes: {}, classes: new Set(), placements: new Set(), styles: {} });
  part.placements.add(placementOf(element.getAttribute('class') ?? ''));
  for (const { name: attribute, value } of element.attributes) {
    if (NEVER.test(attribute)) throw new Error(`<${element.localName}> was drawn with "${attribute}", which no saved HTML may have.`);
    const seen = (part.attributes[attribute] ??= { address: false, words: false, own: false, classes: false, values: new Set() });
    if (attribute === 'class') for (const one of value.split(/\s+/)) one !== '' && part.classes.add(one);
    else if (attribute === 'style') {
      for (const rule of value.split(';')) {
        const at = rule.indexOf(':');
        const property = rule.slice(0, at).trim();
        if (at > 0 && !ON_SCREEN.includes(property)) (part.styles[property] ??= new Set()).add(shapeOf(property, rule.slice(at + 1).trim()));
      }
    } else if (READS_ADDRESS.includes(attribute) ? /^(?:[a-z]+:|\/|#)/.test(value) : /zq-address|zq-path|zq@site|#zq_part/.test(value)) seen.address = true;
    // Classes an atom keeps to put back later.
    else if (/^\s*ir:\S/.test(value)) {
      seen.classes = true;
      for (const one of value.split(/\s+/)) one !== '' && part.classes.add(one);
    } else if (value.startsWith(`${id}_`)) seen.own = true;
    else if (value.includes(WORDS)) seen.words = true;
    else if (seen.values.size < 40) seen.values.add(value);
  }
}

function note(html: string, id: string, whole: boolean): void {
  const host = document.createElement('div');
  host.innerHTML = html;
  for (const element of host.querySelectorAll('*')) {
    if (element.localName === 'style') sheets.add(element.textContent ?? '');
    else if (whole || element !== host.firstElementChild) noteElement(element, id);
  }
}

function holds(tag: string, attribute: string, { address, words, own, classes, values }: Seen): Holds {
  if (classes || attribute === 'class') return 'classes';
  if (attribute === 'style') return 'style';
  if (own || NAMES_AN_ID.includes(attribute)) return 'id';
  if (READS_ADDRESS.includes(attribute)) {
    if (!address) throw new Error(`No address was seen in "${attribute}" of <${tag}>, so nothing says what may be in it.`);
    return 'address';
  }
  if (ACTS.includes(attribute) && !tag.startsWith('ir-')) return [...values].sort();
  return words || SAID.includes(attribute) ? 'words' : address ? 'address' : 'plain';
}

const quiet = console.error;
console.error = () => undefined;
console.warn = () => undefined;
let drawn = 0;
const draw = (source: WebDefinition, name: string, props: object, text: object, slots: object): void => {
  try {
    note(renderBlockToHtml({ definition: source, id: ID, block: name, props, text, slots, language: 'en', ...(drawn % 2 === 0 ? {} : { region: 'NZ' }) } as never), ID, true);
    drawn += 1;
  } catch (problem) {
    // The server document cannot look a list of suggestions up by a name that is no selector, such as `1 @md:2`. No such field is drawn.
    if (!String(problem).includes('is not a valid selector')) throw problem;
  }
};

/** The settings a card's block is drawn with, one mix after another. */
function* mixes(card: Pick<BlockCard, 'props' | 'text'>): Generator<{ props: Record<string, unknown>; text: Record<string, string> }> {
  const shapes = Object.entries(card.props?.properties ?? {}).map(([name, shape]) => [name, valuesOf(name, shape)] as const).filter(([, values]) => values.length > 0);
  const text = Object.fromEntries(Object.keys(card.text ?? {}).map(name => [name, `${WORDS} ${name}`]));
  const least = Object.fromEntries(shapes.filter(([name]) => card.props?.required?.includes(name) === true).map(([name, values]) => [name, values[0]]));
  yield { props: least, text };
  yield { props: least, text: {} };
  yield { props: Object.fromEntries(shapes.map(([name, values]) => [name, values[0]])), text };
  for (const [name, values] of shapes) for (const value of values) yield { props: { ...least, [name]: value }, text };
  for (let mix = 0; mix < MIXES; mix += 1) yield { props: { ...least, ...Object.fromEntries(shapes.filter(() => any(3) === 0).map(([name, values]) => [name, values[any(values.length)]])) }, text };
}

/** What a composition may say of any use of an atom, beside its settings. */
const SAYS: readonly object[] = [
  { container: true }, { container: 'zq-container' }, { enter: 'fade' }, { enter: 'rise' }, { enter: 'slide', enterOn: 'view' }, { handle: 'zq-handle' }, { part: true },
  ...PRINT_USES.map(print => ({ print })), ...SCREENS_USES.map(screens => ({ screens })),
];
const behaviours = readdirSync(join(ROOT, 'definition', 'behaviours')).map(file => file.replace(/\.json$/, ''));

const cards = Object.values(definition.entries) as unknown as (BlockCard & { route?: string })[];
for (const card of cards.filter(one => one.kind === 'coded')) {
  const names = { props: Object.keys(card.props?.properties ?? {}), text: Object.keys(card.text ?? {}) };
  const inside = [{ use: 'text', text: { value: { $bind: 'text.inside' } } }];
  const node = { use: card.name, props: Object.fromEntries(names.props.map(name => [name, { $bind: `props.${name}` }])), text: Object.fromEntries(names.text.map(name => [name, { $bind: `text.${name}` }])), slots: Object.fromEntries((card.slots ?? []).map(slot => [slot, inside])) };
  const holding = (more: object): WebDefinition => {
    const probe = { name: 'zq-probe', level: 'block', kind: 'composition', purpose: 'Draws one atom.', props: card.props, text: { ...card.text, inside: {} }, composition: [{ ...node, ...more }] };
    return { ...definition, entries: { ...definition.entries, 'zq-probe': probe } } as unknown as WebDefinition;
  };
  const source = holding({});
  for (const { props, text } of mixes(card)) draw(source, 'zq-probe', props, { ...text, inside: WORDS }, {});
  // What a composition may say of any atom it uses, and each behaviour it may attach.
  const [first] = mixes(card);
  for (const more of [...SAYS, ...behaviours.map(name => ({ behaviours: [name] }))]) draw(holding(more), 'zq-probe', first?.props ?? {}, { ...first?.text, inside: WORDS }, {});
}
for (const card of cards.filter(one => one.level === 'block' && one.kind === 'composition')) for (const { props, text } of mixes(card)) draw(definition, card.name, props, text, Object.fromEntries((card.slots ?? []).map(slot => [slot, [{ place: `zq-${slot.toLowerCase()}` }]])));
for (const card of cards.filter(one => one.level === 'page')) for (const language of definition.manifest.languages) {
  note(renderPageToHtml({ definition, page: card.name, language }), ID, false);
  drawn += 1;
}

/** The first part of each address a link was drawn with, of these. The atoms leave the others out. */
const tried = ['https:', 'http:', 'mailto:', 'tel:', 'sms:', 'ftp:', 'file:', 'blob:', 'data:', 'javascript:', 'vbscript:', 'about:', 'ws:'];
const schemes = tried.filter(scheme => {
  const probe = { name: 'zq-probe', level: 'block', kind: 'composition', composition: ['link', 'outside-link'].map(use => ({ use, props: { to: { $bind: 'props.to' }, href: { $bind: 'props.to' } }, text: { label: { $bind: 'props.to' } } })), props: { type: 'object', properties: { to: { type: 'string' } } } };
  const html = renderBlockToHtml({ definition: { ...definition, entries: { ...definition.entries, 'zq-probe': probe } } as unknown as WebDefinition, id: ID, block: 'zq-probe', props: { to: `${scheme}${/^(https?|ftp|ws|file):$/.test(scheme) ? '//site.example/' : 'a'}` } });
  return new RegExp(`<a [^>]*href="${scheme}`).test(html);
});
console.error = quiet;

const sorted = <T>(record: Record<string, T>): [string, T][] => Object.entries(record).sort(([one], [two]) => (one < two ? -1 : 1));
const partOf = (tag: string, { attributes, classes, placements, styles }: Part): object => {
  const placed = [...placements].filter(one => one !== '').sort();
  // A step's own name is the definition's, such as `ir-gap-4`, so its first word stands for it.
  const steps = [...new Set([...classes].flatMap(one => /^ir-[a-z]+(?=-|$)/.exec(one) ?? []))].sort();
  return {
    attributes: Object.fromEntries(sorted(attributes).map(([attribute, seen]) => [attribute, holds(tag, attribute, seen)])),
    classes: [...classes].filter(one => one.startsWith('ir:')).sort(),
    ...(steps.length === 0 ? {} : { steps }),
    ...(placed.length === 0 ? {} : { placements: placed }),
    ...(Object.keys(styles).length === 0 ? {} : { styles: Object.fromEntries(sorted(styles).map(([property, values]) => [property, [...values].sort()])) }),
  };
};
/** The code of a file, without what is said about it. */
const codeOf = (path: string): string => readFileSync(path, 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const PUTS_AWAY = /\.(?:hidden|inert) = |'(?:hidden|inert)'/;
const written = {
  note: 'Written by `bun run saved-html` from what the drawer wrote (0170). Do not edit.',
  // What may put a whole part away: read off the code, since a drawing shows it only in some states.
  hiding: {
    behaviours: behaviours.filter(name => PUTS_AWAY.test(codeOf(join(ROOT, 'packages', 'web', 'src', 'behaviours', `${name}.ts`)))),
    atoms: [...product].filter(name => /this\.(?:hidden|inert) = /.test(codeOf(join(ROOT, 'packages', 'web', 'src', 'blocks', `${name}.ts`)))).map(name => `ir-${name}`).sort(),
  },
  schemes: schemes.map(scheme => scheme.slice(0, -1)),
  atoms: Object.fromEntries(sorted(atoms).map(([name, parts]) => [name, Object.fromEntries(sorted(parts).map(([tag, part]) => [tag, partOf(tag, part)]))])),
};
/** The files this writes. The cases need the first one to be there. */
const files = async (): Promise<[string, string][]> => {
  const { savedHtmlCases, signatureCases, valuesHashCases, withCases } = await import('./cases.ts');
  const source = withCases(definition as { entries: object }) as WebDefinition;
  return [
    ['saved-html-cases.json', `${JSON.stringify(savedHtmlCases(loadDefinition(join(ROOT, 'definition')), (block, language) => renderBlockToHtml({ definition: source, ...block, language })), null, 1)}\n`],
    ['signature-cases.json', `${JSON.stringify(signatureCases(), null, 1)}\n`],
    ['values-hash-cases.json', `${JSON.stringify(valuesHashCases(), null, 1)}\n`],
  ];
};
const FOLDER = join(ROOT, 'packages', 'generate', 'src');
const text = `${JSON.stringify(written, null, 1)}\n`;
if (process.argv.includes('--check')) {
  const stale = [['written.json', text] as const, ...(await files())].filter(([file, wanted]) => !existsSync(join(FOLDER, file)) || readFileSync(join(FOLDER, file), 'utf8') !== wanted);
  if (stale.length > 0) {
    console.error(`${stale.map(([file]) => `packages/generate/src/${file}`).join(' and ')} is not what the drawer writes now. Run: bun run saved-html`);
    process.exit(1);
  }
  console.log(`The list of what the drawer writes is up to date (${drawn} drawings).`);
} else {
  writeFileSync(join(FOLDER, 'written.json'), text);
  for (const [file, content] of await files()) writeFileSync(join(FOLDER, file), content);
  console.log(`Wrote what ${product.size} atoms write, from ${drawn} drawings.`);
}
