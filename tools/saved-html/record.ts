/**
 * What the drawer writes, read off what it wrote (0170). Every atom of the product is drawn on the server document with each value of each
 * setting on its card, alone and many together, and so is every composition and every page of the sample. What comes out is noted: the
 * elements each atom makes, and what each attribute held. Nobody types the list.
 *
 *   bun run saved-html           writes packages/generate/src/written.json, and the cases a site's own check is tried with
 *   bun run saved-html --check   says whether it is up to date
 */
import '../../packages/web/src/server/dom.ts';
import { setSystemTime } from 'bun:test';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BREAKPOINT_NAMES, PRINT_USES, SCREENS_USES, loadDefinition } from '../../packages/definition/src/index.ts';
import type { BlockCard } from '../../packages/definition/src/index.ts';
import type { WebDefinition } from '../../packages/web/src/definition.ts';
import { placementOf } from '../../packages/web/src/saved-html.ts';
import { ID, WORDS, mixesOf, probeOf, screenMixesOf, withShapes } from './mixes.ts';
import { atomShapes } from './shapes.ts';
import { registerOwnBlocks } from '../../generated/web/registered.ts';

// A schedule's line for now is drawn where the clock stands, so the recording is made at one moment in one time zone.
process.env['TZ'] = 'UTC';
setSystemTime(new Date('2026-05-04T10:00:00Z'));

const ROOT = join(import.meta.dir, '..', '..');
registerOwnBlocks();
const { renderBlockToHtml, renderPageToHtml } = await import('../../packages/web/src/server/render-html.ts');
/** Which settings each class needs, drawn in a process of its own, so that what the drawings hold on to is let go. */
const classNeeds = (): string => {
  const ran = Bun.spawnSync([process.execPath, join(import.meta.dir, 'needs.ts')], { stdout: 'pipe', stderr: 'inherit' });
  if (!ran.success) throw new Error('The list of which settings each class needs could not be drawn.');
  return ran.stdout.toString();
};
// First, while this process is still small.
const needsList = classNeeds();
const definition = withShapes((await import('../../packages/web/src/definition.ts')).definition, atomShapes());
const mixes = mixesOf(definition);

/** What an attribute holds: an address, words a person meets, the id of an element, classes, a style, one of a few values, or anything plain. */
type Holds = 'address' | 'words' | 'id' | 'classes' | 'style' | 'plain' | readonly string[];

/** These name an element by its id, whatever the id is made of. */
const NAMES_AN_ID = ['id', 'for', 'list', 'headers', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-details', 'aria-activedescendant', 'aria-errormessage'];
/** What a browser does something with. Each is held to the few values the drawer was seen to write. */
const ACTS = ['type', 'target', 'rel', 'role', 'popover', 'kind', 'preload', 'data-ir-part', 'tabindex'];
/** What a person sees or hears of an attribute. It is words wherever it is, whatever wrote it. */
const SAID = ['aria-label', 'aria-valuetext', 'aria-roledescription', 'aria-description', 'aria-placeholder', 'aria-braillelabel', 'aria-brailleroledescription', 'alt', 'title', 'placeholder', 'abbr', 'label', 'summary'];
/** Where a browser reads an address. The recording must have seen one in each it finds, or it does not know what may be there. */
const READS_ADDRESS = ['href', 'src', 'srcset', 'poster', 'action', 'formaction', 'cite', 'data', 'background', 'ping', 'xlink:href', 'data-ir-src'];
/** What no drawing may write. Seen once, nothing is recorded. */
const NEVER = /^on|^srcdoc$|^formaction$|^action$|^is$|^contenteditable$/;

interface Seen { address: boolean; words: boolean; own: boolean; classes: boolean; readonly values: Set<string> }
interface Part { readonly attributes: Record<string, Seen>; readonly classes: Set<string>; readonly screens: Record<string, string>; readonly placements: Set<string>; readonly styles: Record<string, Set<string>> }
type Atom = Record<string, Part>;

/** What says to a screen reader or the keyboard what an element is. On what an atom holds, each is written for a reason: a setting of the atom's, or a behaviour. */
const TELLS = /^(?:aria-.+|role|tabindex)$/;
/** For one of those, or for words said, on one element of an atom: the settings the atom had each time with no behaviour near, one such drawing, and the settings whose value it said each time. */
/** The two settings a control may be named by: its words, and a fuller name that holds them (0174). */
const NAMES: readonly string[] = ['label', 'spokenlabel'];
interface Reason { with?: readonly string[]; from?: readonly string[]; named?: boolean; mix?: { readonly card: BlockCard; readonly props: object; readonly text: object } }
const reasons = new Map<string, Reason>();
/** The behaviours that may write in the drawing being noted, or nothing when it is of a page, which has many. */
let near: ReadonlySet<string> | undefined;
let mix: Reason['mix'];
/** What was seen near a behaviour, and must be one of its own: each checked at the end. */
const behaved = new Map<string, ReadonlySet<string>>();
const atoms: Record<string, Atom> = {};
const sheets = new Set<string>();
/** Atoms no saved HTML may hold: an editor draws a box that can be typed in, so a saved block with one is refused. */
const NEVER_SAVED = new Set(['rich-text-editor']);
/**
 * Uses no saved HTML may hold, since each is put over the page: a bar held to the screen, a window that leaves the page
 * usable, and the corner part of a window, which stands in the corner of the screen. What they write is not noted, so neither their setting nor their place is in the list and a saved block with one is refused.
 */
const PUT_OVER_PAGE = 'ir-bar[fixed], ir-overlay[modal], ir-overlay > dialog > [data-ir-part="corner"]';
/** The product's own atoms. One of the sample company's is not every site's, so what it writes is no part of the list. */
const product = new Set(readdirSync(join(ROOT, 'definition', 'atoms')).sort().map(file => file.replace(/\.json$/, '')).filter(name => !NEVER_SAVED.has(name)));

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

const kept = (before: readonly string[] | undefined, now: readonly string[]): readonly string[] => (before === undefined ? now : before.filter(name => now.includes(name)));
/** The settings on an atom's own tag. One set to `false` is as one left out. */
const settingsOf = (atom: Element): [string, string][] => [...atom.attributes].flatMap(({ name, value }): [string, string][] => (/^(?:class|style|id|data-ir-.*)$/.test(name) || value === 'false' ? [] : [[name, value]]));

function noteReasons(atom: Element, element: Element): void {
  const settings = settingsOf(atom);
  for (const { name, value } of element.attributes) {
    if (!TELLS.test(name) && !SAID.includes(name)) continue;
    const key = `${atom.localName} ${element.localName} ${name}`;
    const reason = reasons.get(key) ?? {};
    reasons.set(key, reason);
    const says = settings.flatMap(([setting, said]) => (said !== '' && (value === said || value.startsWith(`${said}, `)) ? [setting] : []));
    if (value !== '') {
      reason.from = kept(reason.from, says);
      reason.named = (reason.named ?? true) && says.some(setting => NAMES.includes(setting));
    }
    if (near === undefined) continue;
    if (near.size === 0) {
      reason.with = kept(reason.with, settings.map(([setting]) => setting));
      if (mix !== undefined) reason.mix ??= mix;
    } else behaved.set(`${key} ${settings.map(([setting]) => setting).join(' ')}|${[...near].sort().join(' ')}`, near);
  }
}

const SIZED = new RegExp(`^ir:(${BREAKPOINT_NAMES.join('|')}):(ir-[a-z]+)-([a-z0-9-]+)$`);
/** The settings of an atom that may have another step from a screen size up, such as `gap` of `ir-stack`. */
const perScreen = (atom: string): string[] => Object.entries((definition.entries as unknown as Record<string, BlockCard>)[atom.replace(/^ir-/, '')]?.props?.properties ?? {}).flatMap(([name, shape]) => (shape.responsive === true && shape.scale !== undefined ? [name] : []));

/** Notes the classes of an element. A step at a screen size that its atom's setting says is noted by its first word and that setting, since the steps are the definition's (#540). */
function noteClasses(value: string, owner: Element | null, part: Part): void {
  for (const one of value.split(/\s+/)) {
    if (one === '') continue;
    const [, size, word = '', step] = SIZED.exec(one) ?? [];
    const may = size === undefined || owner === null ? [] : perScreen(owner.localName);
    // The class has the setting's own name, but where an atom's one setting of the kind has another word, as a spacer's size has `box`.
    const setting = may.find(name => word === `ir-${name}`) ?? (may.length === 1 ? may[0] : undefined);
    if (setting !== undefined && owner?.getAttribute(setting)?.trim().split(/\s+/).slice(1).includes(`${size}:${step}`) === true) part.screens[word] = setting;
    else part.classes.add(one);
  }
}

function noteElement(element: Element, id: string): void {
  let owner: Element | null = element;
  while (owner !== null && !owner.localName.startsWith('ir-')) owner = owner.parentElement;
  // A place is the site's own, and may stand in any atom. A part (0051) is the runtime's, round what a node draws. What no atom is round is the block's own element.
  const name = element.hasAttribute('data-ir-place') ? 'place' : element.getAttribute('data-ir-part') === '' ? 'part' : (owner?.localName ?? '');
  if (name.startsWith('ir-') && !product.has(name.slice(3))) return;
  if (owner !== null && owner !== element && name === owner.localName) noteReasons(owner, element);
  const part = ((atoms[name] ??= {})[element.localName] ??= { attributes: {}, classes: new Set(), screens: {}, placements: new Set(), styles: {} });
  part.placements.add(placementOf(element.getAttribute('class') ?? ''));
  for (const { name: attribute, value } of element.attributes) {
    if (NEVER.test(attribute)) throw new Error(`<${element.localName}> was drawn with "${attribute}", which no saved HTML may have.`);
    const seen = (part.attributes[attribute] ??= { address: false, words: false, own: false, classes: false, values: new Set() });
    if (attribute === 'class') noteClasses(value, owner, part);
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
      noteClasses(value, owner, part);
    } else if (value.startsWith(`${id}_`)) seen.own = true;
    else if (value.includes(WORDS)) seen.words = true;
    else if (seen.values.size < 40) seen.values.add(value);
  }
}

function note(html: string, id: string, whole: boolean): void {
  const host = document.createElement('div');
  host.innerHTML = html;
  for (const element of host.querySelectorAll(PUT_OVER_PAGE)) element.remove();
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
  near = behavioursOf(source, name);
  try {
    note(renderBlockToHtml({ definition: source, id: ID, block: name, props, text, slots, language: 'en', ...(drawn % 2 === 0 ? {} : { region: 'NZ' }) } as never), ID, true);
    drawn += 1;
  } catch (problem) {
    // The server document cannot look a list of suggestions up by a name that is no selector, such as `1 @md:2`. No such field is drawn.
    if (!String(problem).includes('is not a valid selector')) throw problem;
  }
};

/** What a composition may say of any use of an atom, beside its settings. */
const SAYS: readonly object[] = [
  { container: true }, { container: 'zq-container' }, { enter: 'fade' }, { enter: 'rise' }, { enter: 'slide', enterOn: 'view' }, { handle: 'zq-handle' }, { part: true },
  ...PRINT_USES.map(print => ({ print })), ...SCREENS_USES.map(screens => ({ screens })),
];
/** The behaviours in a composition, and in each it is made of. */
function behavioursOf(source: WebDefinition, name: string, found = new Set<string>(), been = new Set<string>()): Set<string> {
  const walk = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    const { use, behaviours: attached } = value as { use?: unknown; behaviours?: readonly { use: string }[] };
    if (Array.isArray(attached)) for (const one of attached as readonly { use: string }[]) found.add(one.use);
    if (typeof use === 'string' && !been.has(use)) {
      been.add(use);
      behavioursOf(source, use, found, been);
    }
    for (const inner of Object.values(value)) walk(inner);
  };
  walk((source.entries as unknown as Record<string, BlockCard>)[name]?.composition);
  return found;
}
const behaviours = readdirSync(join(ROOT, 'definition', 'behaviours')).sort().map(file => file.replace(/\.json$/, ''));

const cards = Object.values(definition.entries) as unknown as (BlockCard & { route?: string })[];
for (const card of cards.filter(one => one.kind === 'coded')) {
  const holding = (more: object): WebDefinition => probeOf(definition, card, more);
  const source = holding({});
  for (const { props, text } of [...mixes(card), ...screenMixesOf(definition)(card)]) {
    mix = { card, props, text };
    draw(source, 'zq-probe', props, { ...text, inside: WORDS }, {});
  }
  mix = undefined;
  // What a composition may say of any atom it uses, and each behaviour it may attach.
  const [first] = mixes(card);
  for (const more of [...SAYS, ...behaviours.map(name => ({ behaviours: [name] }))]) draw(holding(more), 'zq-probe', first?.props ?? {}, { ...first?.text, inside: WORDS }, {});
}
for (const card of cards.filter(one => one.level === 'block' && one.kind === 'composition')) for (const { props, text } of mixes(card)) draw(definition, card.name, props, text, Object.fromEntries((card.slots ?? []).map(slot => [slot, [{ place: `zq-${slot.toLowerCase()}` }]])));
near = undefined;
for (const card of cards.filter(one => one.level === 'page')) for (const language of definition.manifest.languages) {
  note(renderPageToHtml({ definition, page: card.name, language }), ID, false);
  drawn += 1;
}

// A setting that was there each time may have been there by chance. So each is left out once, and is a reason only when the attribute goes with it.
const cannotLack = (atom: string, tag: string, attribute: string, { mix: drawnWith, with: settings = [] }: Reason): string[] => {
  if (drawnWith === undefined) return [];
  const { card, props, text } = drawnWith;
  const seen = (without?: string): boolean => {
    const left = (values: object): object => Object.fromEntries(Object.entries(values).filter(([name]) => name.toLowerCase() !== without));
    const host = document.createElement('div');
    try {
      host.innerHTML = renderBlockToHtml({ definition: probeOf(definition, card), id: ID, block: 'zq-probe', props: left(props), text: { ...left(text), inside: WORDS }, language: 'en' } as never);
    } catch {
      // Some settings cannot go without another, and nothing is drawn. So this one cannot be left out.
      return false;
    }
    return [...host.querySelectorAll(`${atom} ${tag}[${attribute}]`)].some(one => one.closest(atom) !== null);
  };
  return seen() ? settings.filter(name => !seen(name)).sort() : [];
};
/** For each, the sets of settings any one of which is a reason. */
const needs = new Map([...reasons].flatMap(([key, reason]): [string, string[][]][] => {
  const [atom = '', tag = '', attribute = ''] = key.split(' ');
  return reason.with === undefined ? [] : [[key, [cannotLack(atom, tag, attribute, reason)]]];
}));

/** The first part of each address a link was drawn with, of these. The atoms leave the others out. */
const tried = ['https:', 'http:', 'mailto:', 'tel:', 'sms:', 'ftp:', 'file:', 'blob:', 'data:', 'javascript:', 'vbscript:', 'about:', 'ws:'];
const schemes = tried.filter(scheme => {
  const probe = { name: 'zq-probe', level: 'block', kind: 'composition', composition: ['link', 'outside-link'].map(use => ({ use, props: { to: { $bind: 'props.to' }, href: { $bind: 'props.to' } }, text: { label: { $bind: 'props.to' } } })), props: { type: 'object', properties: { to: { type: 'string' } } } };
  const html = renderBlockToHtml({ definition: { ...definition, entries: { ...definition.entries, 'zq-probe': probe } } as unknown as WebDefinition, id: ID, block: 'zq-probe', props: { to: `${scheme}${/^(https?|ftp|ws|file):$/.test(scheme) ? '//site.example/' : 'a'}` } });
  return new RegExp(`<a [^>]*href="${scheme}`).test(html);
});
console.error = quiet;

const sorted = <T>(record: Record<string, T>): [string, T][] => Object.entries(record).sort(([one], [two]) => (one < two ? -1 : 1));
const partOf = (atom: string, tag: string, { attributes, classes, screens, placements, styles }: Part): object => {
  const placed = [...placements].filter(one => one !== '').sort();
  // A step's own name is the definition's, such as `ir-gap-4`, so its first word stands for it.
  const steps = [...new Set([...classes].flatMap(one => /^ir-[a-z]+(?=-|$)/.exec(one) ?? []))].sort();
  const told = <T>(from: (key: string) => T | undefined): Record<string, T> => Object.fromEntries(sorted(attributes).flatMap(([attribute]): [string, T][] => {
    const one = from(`${atom} ${tag} ${attribute}`);
    return one === undefined ? [] : [[attribute, one]];
  }));
  const reached = told(key => (TELLS.test(key.split(' ')[2] ?? '') ? needs.get(key) : undefined));
  const from = told(key => {
    const reason = reasons.get(key);
    if (!SAID.includes(key.split(' ')[2] ?? '') || reason === undefined) return undefined;
    // Named by one of the two each time: by either, where the atom takes both.
    if (reason.named === true && Object.hasOwn((definition.entries as unknown as Record<string, BlockCard>)[key.split(' ')[0]?.replace(/^ir-/, '') ?? '']?.text ?? {}, 'spokenlabel')) return NAMES;
    return reason.from?.length ? reason.from : undefined;
  });
  return {
    attributes: Object.fromEntries(sorted(attributes).map(([attribute, seen]) => [attribute, holds(tag, attribute, seen)])),
    classes: [...classes].filter(one => one.startsWith('ir:')).sort(),
    ...(steps.length === 0 ? {} : { steps }),
    ...(Object.keys(screens).length === 0 ? {} : { screens: Object.fromEntries(sorted(screens)) }),
    ...(placed.length === 0 ? {} : { placements: placed }),
    ...(Object.keys(reached).length === 0 ? {} : { needs: reached }),
    ...(Object.keys(from).length === 0 ? {} : { from }),
    ...(Object.keys(styles).length === 0 ? {} : { styles: Object.fromEntries(sorted(styles).map(([property, values]) => [property, [...values].sort()])) }),
  };
};
/** The code of a file, without what is said about it. */
const codeOf = (path: string): string => readFileSync(path, 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
/** A behaviour's code with the helpers beside it that it takes in, since what they write is written for it. */
const behaviourCode = (name: string): string => {
  const folder = join(ROOT, 'packages', 'web', 'src', 'behaviours');
  const own = codeOf(join(folder, `${name}.ts`));
  const helpers = [...own.matchAll(/from '\.\/([a-z-]+)\.ts'/g)].map(match => match[1] as string).filter(one => !behaviours.includes(one));
  return [own, ...helpers.map(one => codeOf(join(folder, `${one}.ts`)))].join('\n');
};
const PUTS_AWAY = /\.(?:hidden|inert) = |'(?:hidden|inert)'/;
/** Which behaviours write each of the names that tell what an element is, read off their code. */
const tellers = Object.fromEntries([...new Set([...reasons.keys()].map(key => key.split(' ')[2] as string))].filter(name => TELLS.test(name)).sort().map(name => {
  const writes = new RegExp(`'${name}'${name === 'tabindex' ? '|\\.tabIndex = ' : name === 'role' ? '|\\.role = ' : ''}`);
  return [name, behaviours.filter(one => writes.test(behaviourCode(one)))] as const;
}));
/** What a field's words, hint and error beside it have written on its control: it has them by its `field` (`wireControl`). */
const WIRED = ['aria-describedby', 'aria-invalid', 'aria-labelledby'];
/**
 * What an atom writes for more than one reason, where any one is enough: a control is described by the hint and error of its
 * `field`, by its second line (`description`, 0174) or by why it is off (`reason`), and is off when it is `disabled` or
 * `waiting` (0173). What every drawing had in common says none of them, so each is said here, for an atom that takes it.
 */
const ANY_OF: Readonly<Record<string, readonly (readonly string[])[]>> = { 'aria-describedby': [['field'], ['description'], ['disabled', 'reason']], 'aria-disabled': [['disabled'], ['waiting']] };
for (const key of reasons.keys()) {
  const [atom = '', , attribute = ''] = key.split(' ');
  const card = (definition.entries as unknown as Record<string, BlockCard>)[atom.replace(/^ir-/, '')];
  if (ANY_OF[attribute] === undefined || card === undefined) continue;
  const takes = (name: string): boolean => Object.hasOwn(card.props?.properties ?? {}, name) || Object.hasOwn(card.text ?? {}, name);
  // A text field with no field round it is also described by what stands before and after its box, and has a label of its own.
  const sets = [...ANY_OF[attribute].filter(set => set.every(takes)), ...(key === 'ir-text-field input aria-describedby' ? [['label']] : [])];
  if (sets.length < 2) continue;
  needs.set(key, sets.map(set => [...set]));
}
// A slider says its number and the words of the mark it stands on. The marks are a list, which is not on its tag, so no setting there is the reason.
needs.set('ir-slider input aria-valuetext', [[]]);
reasons.set('ir-slider input aria-valuetext', {});
for (const [seen, by] of behaved) {
  const [atom = '', tag = '', attribute = '', ...settings] = (seen.split('|')[0] as string).split(' ');
  const key = `${atom} ${tag} ${attribute}`;
  if (!TELLS.test(attribute) || needs.get(key)?.some(set => set.every(name => settings.includes(name))) === true || [...by].some(name => tellers[attribute]?.includes(name))) continue;
  // Seen only near a behaviour, and none of theirs. What it says is a setting's, so it is that setting's.
  const from = WIRED.includes(attribute) && settings.includes('field') ? ['field'] : (reasons.get(key)?.from ?? []);
  if (from.length > 0) needs.set(key, [...(needs.get(key) ?? []), [...from]]);
  else throw new Error(`"${attribute}" was written on <${tag}> in ${atom}, and nothing says why. Near it were: ${[...by].join(', ')}.`);
}
// Seen on a page alone, and no behaviour writes it: the atom does, for a reason that is not known here.
for (const key of reasons.keys()) if (TELLS.test(key.split(' ')[2] as string) && !needs.has(key) && tellers[key.split(' ')[2] as string]?.length === 0) needs.set(key, [[]]);
const written = {
  note: 'Written by `bun run saved-html` from what the drawer wrote (0170). Do not edit.',
  // What may put a whole part away: read off the code, since a drawing shows it only in some states.
  hiding: {
    behaviours: behaviours.filter(name => PUTS_AWAY.test(codeOf(join(ROOT, 'packages', 'web', 'src', 'behaviours', `${name}.ts`)))),
    atoms: [...product].filter(name => /this\.(?:hidden|inert) = /.test(codeOf(join(ROOT, 'packages', 'web', 'src', 'blocks', `${name}.ts`)))).map(name => `ir-${name}`).sort(),
  },
  // Which behaviours write a name that tells what an element is, or a place in the Tab order.
  behaved: tellers,
  schemes: schemes.map(scheme => scheme.slice(0, -1)),
  atoms: Object.fromEntries(sorted(atoms).map(([name, parts]) => [name, Object.fromEntries(sorted(parts).map(([tag, part]) => [tag, partOf(name, tag, part)]))])),
};
/** The files this writes. The cases need the first one to be there. */
const files = async (): Promise<[string, string][]> => {
  const { savedHtmlCases, signatureCases, valuesHashCases, withCases } = await import('./cases.ts');
  const source = withCases(definition as { entries: object }) as WebDefinition;
  return [
    ['saved-html-cases.json', `${JSON.stringify(savedHtmlCases(loadDefinition(join(ROOT, 'definition')), (block, language) => renderBlockToHtml({ definition: source, ...block, language })), null, 1)}\n`],
    ['signature-cases.json', `${JSON.stringify(signatureCases(), null, 1)}\n`],
    ['values-hash-cases.json', `${JSON.stringify(valuesHashCases(), null, 1)}\n`],
    // For a site fixed at build time (0089, 0221).
    ['needs.json', needsList],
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
// The drawn atoms leave timers behind, which a clock that stands still never runs out.
process.exit(0);
