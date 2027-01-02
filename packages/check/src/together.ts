import { childLists, isBind, ownValue } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition, Schema, SettingGiven, SettingValue, Together } from '@inregister/definition';
import { canAllHold } from './holds.ts';
import type { Domain, Given, When } from './holds.ts';
import { error } from './problem.ts';
import type { Problem } from './problem.ts';

/**
 * IR136: settings that only make sense together, or that fight, on one use of a block (0039). This is the one place the
 * check knows such rules, and IR136 is the one code they raise.
 *
 * A card lists them in `together`. Each rule says: when `if` is given, `needs` must be given too, and `refuses` must not be.
 * `needs` may be a list, and then any one of them is enough. A rule with `unless` says nothing where that is met, or may be;
 * a list there is met when every one of it is.
 * A setting is named alone (`"icon"`, given any value), with one value (`{ "look": "button" }`), or with a list of values,
 * any one of which meets it (`{ "grow": ["first", "last"] }`). A word of the card counts as a setting here. A setting left out
 * has no value, so `{ "look": "button" }` is not met by a use that leaves `look` to its default.
 *
 * A bound value cannot be judged before the page runs, so a rule that needs to know it is passed over. A rule that only
 * needs to know a setting is given still holds, unless the value is bound to a setting of the composition the page may leave
 * out: then whether it is given is the page's, and the composition's own card holds the rule for that use.
 *
 * Two settings that fight are looked for wherever they come from (0212): written on the use, set by the variant it asks for,
 * handed to a part through a setting of its composition, or bound. A bind through `match`, `equals` or `not` says when it
 * holds a value, so two that can never both hold one pass, however deep the matches are nested, as does a part no `when`
 * ever draws (holds.ts). A rule marked `idle` is one where a setting only does nothing, and is held only where one use
 * writes both (0222).
 *
 * The same code is raised for a card whose rule names a setting the card does not have, or a value the setting does not take,
 * so a rule can never quietly hold nothing.
 *
 * A node's own fields (`otherwise`, `enterOn`, `stagger`) are not on any card, so their rules are written once here, in the
 * same shape, and held the same way (0040).
 */

/** Reads what one use gives for a name: a setting or a word of the block, or a field of the node. */
type Read = (name: string) => unknown;

/** The one name and, when it has some, the values a rule names. */
function parts(given: SettingGiven): { name: string; values?: readonly SettingValue[] } {
  if (typeof given === 'string') return { name: given };
  const [entry] = Object.entries(given);
  if (entry === undefined) return { name: '' };
  const [name, value] = entry;
  return { name, values: Array.isArray(value) ? value : [value as SettingValue] };
}

/** How a rule's setting is written in a message: `"icon"`, `"look: button"`, or `"grow: first or last"`. */
function said(given: SettingGiven): string {
  const { name, values } = parts(given);
  if (values === undefined) return `"${name}"`;
  // A run of whole numbers is said by its ends, such as 1 to 12.
  const run = values.length > 2 && values.every((value, index) => typeof value === 'number' && value === Number(values[0]) + index);
  return run ? `"${name}: ${String(values[0])} to ${String(values.at(-1))}"` : `"${name}: ${values.map(String).join(' or ')}"`;
}

/** How a setting a use gives is written in a message: with the value it was given, when the rule names values. */
function saidAsGiven(given: SettingGiven, read: Read): string {
  const { name, values } = parts(given);
  const value = read(name);
  if (values === undefined || values.length < 2 || (typeof value === 'object' && value !== null)) return said(given);
  return `"${name}: ${String(value)}"`;
}

/**
 * Whether a use meets the setting: yes, no, or unknown when the value is bound and the rule needs to know it, or bound to a
 * setting of the composition that the page may leave out, so it is not known to be given at all.
 */
function meets(read: Read, given: SettingGiven, maybe: (value: unknown) => boolean = () => false): boolean | undefined {
  const { name, values } = parts(given);
  const set = read(name);
  if (maybe(set)) return undefined;
  // A setting given false is a yes or no setting switched off, the same as leaving it out.
  if (set === undefined || set === false) return false;
  if (values === undefined) return true;
  if (typeof set === 'object' && set !== null) return undefined;
  return values.map(String).includes(String(set));
}

/** A rule's `needs` as a list: one setting, or several of which any one is enough. */
function alternatives(needs: SettingGiven | readonly SettingGiven[]): readonly SettingGiven[] {
  return Array.isArray(needs) ? (needs as readonly SettingGiven[]) : [needs as SettingGiven];
}

/** How a need is written in a message: one setting, or "a or b" for a list of them. */
function saidNeed(needs: SettingGiven | readonly SettingGiven[]): string {
  return alternatives(needs).map(said).join(' or ');
}

/** Whether a use meets a need: yes when any one setting is met, no when none is, unknown when one is unknown and none is met. */
function needMet(read: Read, needs: SettingGiven | readonly SettingGiven[], maybe?: (value: unknown) => boolean): boolean | undefined {
  const all = alternatives(needs).map(one => meets(read, one, maybe));
  if (all.includes(true)) return true;
  return all.includes(undefined) ? undefined : false;
}

/** When a bound value holds: the path is truthy, or the same as one of `to`, or, with `not`, the other way round. */
interface Condition {
  readonly kind: 'truthy' | 'same';
  readonly path: string;
  readonly to?: unknown;
  readonly not: boolean;
}

/** Whether a setting can meet one side of a fight: always, never, when a condition holds, or not known (`undefined`). */
type Holds = boolean | Condition | undefined;

/** No value at all, as an answer of a match: nothing is drawn from it. */
const isNothing = (value: unknown): boolean => value === undefined || value === null || value === false || value === '';

function holdsValue(set: unknown, values: readonly SettingValue[] | undefined): Holds {
  // A setting given false is a yes or no setting switched off, the same as leaving it out.
  if (set === undefined || set === false) return false;
  if (!isBind(set)) {
    if (values === undefined) return true;
    return typeof set === 'object' ? undefined : values.map(String).includes(String(set));
  }
  const path = set.$bind;
  const to = set.args?.['to'];
  const yes = values === undefined || (values.map(String).includes('true') && !values.map(String).includes('false'));
  if (set.via === 'match') {
    // An empty answer is how a match gives nothing on one of its sides.
    const answer = (value: unknown): Holds => (isNothing(value) ? false : holdsValue(value, values));
    const then = answer(set.args?.['then']);
    const other = answer(set.args?.['else']);
    if (then === true && other === true) return true;
    if (then === false && other === false) return false;
    if (then === true && other === false) return { kind: 'same', path, to, not: false };
    if (then === false && other === true) return { kind: 'same', path, to, not: true };
    return values === undefined ? true : undefined;
  }
  if (set.via === 'equals' && yes) return { kind: 'same', path, to, not: false };
  if (set.via === 'not' && yes) return { kind: 'truthy', path, not: true };
  if (values !== undefined) return undefined;
  return set.via === undefined && set.as === undefined ? { kind: 'truthy', path, not: false } : true;
}

/** Whether two conditions can never both hold. */
function neverBoth(one: Holds, two: Holds): boolean {
  if (typeof one !== 'object' || typeof two !== 'object' || one.path !== two.path || one.kind !== two.kind) return false;
  if (one.kind === 'truthy') return one.not !== two.not;
  if (one.not && two.not) return false;
  const list = (to: unknown): readonly unknown[] => (Array.isArray(to) ? to : [to]);
  const typed = (to: unknown): boolean => list(to).every(value => typeof value !== 'object' || value === null);
  if (!one.not && !two.not) return typed(one.to) && typed(two.to) && !list(one.to).some(value => list(two.to).includes(value));
  const [is, isNot] = one.not ? [two, one] : [one, two];
  if (JSON.stringify(is.to) === JSON.stringify(isNot.to)) return true;
  return typed(is.to) && typed(isNot.to) && list(is.to).every(value => list(isNot.to).includes(value));
}

/** Where a use stands: what its values can hold, and what has to be truthy or not for it to be drawn. */
interface Standing {
  readonly domain?: Domain;
  readonly whens?: readonly When[];
  readonly given?: Given;
}

/** Whether a use gives both sides of a fight at once. */
function fight(read: Read, rule: Together, maybe: (value: unknown) => boolean = () => false, standing: Standing = {}): boolean {
  const side = (given: SettingGiven): Holds => {
    const { name, values } = parts(given);
    const set = read(name);
    return maybe(set) ? undefined : holdsValue(set, values);
  };
  const one = side(rule.if);
  if (one === false || one === undefined) return false;
  const two = side(rule.refuses as SettingGiven);
  if (two === false || two === undefined || neverBoth(one, two)) return false;
  const sides = [rule.if, rule.refuses as SettingGiven].map(given => {
    const { name, values } = parts(given);
    return { set: read(name), values };
  });
  return canAllHold(sides, standing.whens ?? [], standing.domain, standing.given);
}

/** Whether the rule's `unless` is met, or cannot be told before the page runs. */
const excused = (read: Read, rule: Together, maybe?: (value: unknown) => boolean): boolean => rule.unless !== undefined && alternatives(rule.unless).every(one => meets(read, one, maybe) !== false);

/** One rule broken by one use. */
interface Broken {
  readonly rule: Together;
  readonly kind: 'needs' | 'refuses';
}

function broken(rules: readonly Together[], read: Read, maybe?: (value: unknown) => boolean, standing?: Standing): Broken[] {
  const out: Broken[] = [];
  for (const rule of rules) {
    if (excused(read, rule, maybe)) continue;
    if (rule.needs !== undefined && meets(read, rule.if, maybe) === true && needMet(read, rule.needs, maybe) === false) out.push({ rule, kind: 'needs' });
    if (rule.refuses !== undefined && fight(read, rule, maybe, standing)) out.push({ rule, kind: 'refuses' });
  }
  return out;
}

/** The file is plain JSON, so a card may hold something other than a list. checkTogetherRules says so. */
function rulesOf(card: BlockCard): Together[] {
  const rules: unknown = card.together;
  return Array.isArray(rules) ? (rules as Together[]) : [];
}

/** The pairs of a variant's own settings that fight, whatever use asks for it (0212). */
export function fightsWithin(card: BlockCard, settings: Readonly<Record<string, unknown>>): { readonly first: string; readonly other: string; readonly why: string }[] {
  const read: Read = name => ownValue(settings, name);
  return rulesOf(card)
    .filter(rule => rule.refuses !== undefined && !excused(read, rule) && fight(read, rule))
    .map(rule => ({ first: saidAsGiven(rule.if, read), other: saidAsGiven(rule.refuses as SettingGiven, read), why: rule.why }));
}

/**
 * IR136 where a page or a composition uses a block. `looks` are the settings of the variant the use asks for: what the use
 * writes itself wins over them. A variant's setting meets a need and can fight with a written one; a need of its own, and a
 * fight inside it, are not this use's.
 */
export function togetherProblems(used: BlockCard, node: CompositionNode, where: string, card: string, maybe?: (value: unknown) => boolean, looks?: Readonly<Record<string, unknown>>, domain?: Domain): Problem[] {
  const props: Readonly<Record<string, unknown>> = node.props ?? {};
  const text: Readonly<Record<string, unknown>> = node.text ?? {};
  const written = (name: string): boolean => Object.hasOwn(props, name) || Object.hasOwn(text, name);
  const read: Read = name => (Object.hasOwn(props, name) ? ownValue(props, name) : Object.hasOwn(text, name) ? ownValue(text, name) : ownValue(looks, name));
  const variant = String(ownValue(props, 'variant'));
  const from = (name: string, said: string): string => (written(name) ? said : `${said} (from the variant "${variant}")`);
  return broken(rulesOf(used), read, maybe, { ...(domain === undefined ? {} : { domain }) }).flatMap(({ rule, kind }): Problem[] => {
    const name = parts(rule.if).name;
    const otherName = kind === 'refuses' ? parts(rule.refuses as SettingGiven).name : '';
    if (!written(name) && !written(otherName)) return [];
    if (rule.idle === true && !(written(name) && written(otherName))) return [];
    const shown = written(name) ? name : otherName;
    const at = `${where}.${Object.hasOwn(props, shown) || ownValue(used.text, shown) === undefined ? 'props' : 'text'}.${shown}`;
    const first = saidAsGiven(rule.if, read);
    if (kind === 'needs') {
      const other = saidNeed(rule.needs as SettingGiven | readonly SettingGiven[]);
      return [error('IR136', `"${card}" gives "${used.name}" ${first} without ${other}. ${rule.why}`, at, `Give "${used.name}" ${other} as well, or take ${first} off.`)];
    }
    const other = saidAsGiven(rule.refuses as SettingGiven, read);
    const fix = written(name) && written(otherName) ? `Keep one of ${first} and ${other} on this "${used.name}".` : `Take ${written(name) ? first : other} off this "${used.name}", or ask for a variant that does not set ${written(name) ? other : first}.`;
    return [error('IR136', `"${card}" gives "${used.name}" both ${from(name, first)} and ${from(otherName, other)}, which fight. ${rule.why}`, at, fix)];
  });
}

/**
 * IR136 on a part of a composition a use hands a setting to: what the composition wrote may fight with what arrives. Each
 * part is one level down; a fight the composition has by itself is said on its own card.
 */
export function handedOnProblems(
  definition: Definition,
  used: BlockCard,
  node: CompositionNode,
  where: string,
  card: string,
  mayBeLeftOut: (value: unknown) => boolean,
  looksOf: (block: string, variant: unknown) => Readonly<Record<string, unknown>> | undefined,
  outer?: Domain,
): Problem[] {
  const out: Problem[] = [];
  const optional = (value: unknown): boolean => isBind(value) && value.via === undefined && value.as === undefined && value.$bind.startsWith('props.') && !(used.props?.required ?? []).includes(value.$bind.slice('props.'.length));
  // Inside the composition, a setting the use wrote holds that value, and one it left out holds nothing.
  const own = propsDomain(used);
  const domain: Domain = path => {
    if (path.startsWith(OUTER)) return outer?.(path.slice(OUTER.length));
    const [head, setting, deeper] = path.split('.');
    if (head !== 'props' || setting === undefined || deeper !== undefined) return undefined;
    const given = ownValue(node.props, setting);
    if (given === undefined) return [ownValue(used.props?.properties, setting)?.['default' as keyof Schema]];
    return isBind(given) ? own(path) : [given];
  };
  // A setting the use bound is read as that bind, so two parts of one answer are seen to come from it.
  const given: Given = path => {
    const [head, setting, deeper] = path.split('.');
    if (head !== 'props' || setting === undefined || deeper !== undefined) return undefined;
    const value = ownValue(node.props, setting);
    return isBind(value) ? fromOuter(value) : undefined;
  };
  const visit = (nodes: readonly CompositionNode[], above: readonly When[]): void => {
    for (const part of nodes) {
      const whens = part.when === undefined ? above : [...above, { bind: part.when, truthy: true }];
      for (const [slot, children] of childLists(part)) visit(children, slot === 'otherwise' && part.when !== undefined ? [...above, { bind: part.when, truthy: false }] : whens);
      const block = part.use === undefined ? undefined : ownValue(definition.entries, part.use);
      if (block === undefined || rulesOf(block).length === 0) continue;
      const own: Readonly<Record<string, unknown>> = part.props ?? {};
      const handed = new Map<string, string>();
      // A match on a setting this use writes out, or leaves out, has one answer here, so only that answer is read.
      const answered = (value: unknown): unknown => {
        if (!isBind(value) || value.via !== 'match' || !value.$bind.startsWith('props.') || node.props?.['variant'] !== undefined) return value;
        const setting = value.$bind.slice('props.'.length);
        const given = ownValue(node.props, setting);
        const to = value.args?.['to'];
        if (isBind(given) || (typeof to === 'object' && !Array.isArray(to))) return value;
        const same = given !== undefined && (Array.isArray(to) ? to : [to]).map(String).includes(String(given));
        return answered(value.args?.[same ? 'then' : 'else']) ?? undefined;
      };
      const filled = Object.entries(own).map(([name, written]): [string, unknown] => {
        const value = answered(written);
        if (!isBind(value) || value.via !== undefined || value.as !== undefined || !value.$bind.startsWith('props.')) return [name, value];
        const setting = value.$bind.slice('props.'.length);
        const given = ownValue(node.props, setting);
        if (given === undefined || mayBeLeftOut(given)) return [name, undefined];
        handed.set(name, setting);
        // A bind of the use is read where the use is, so it is never taken for one of the composition's with the same path.
        return [name, fromOuter(given)];
      });
      if (handed.size === 0) continue;
      const after = Object.fromEntries(filled);
      const look = looksOf(block.name, own['variant']);
      const read: Read = name => (Object.hasOwn(after, name) ? ownValue(after, name) : ownValue(part.text, name) ?? ownValue(look, name));
      const alone: Read = name => (Object.hasOwn(own, name) ? ownValue(own, name) : ownValue(part.text, name) ?? ownValue(look, name));
      const before = new Set(broken(rulesOf(block), alone, optional).map(one => one.rule));
      for (const { rule, kind } of broken(rulesOf(block), read, undefined, { domain, whens, given })) {
        if (kind !== 'refuses' || before.has(rule) || rule.idle === true) continue;
        const setting = handed.get(parts(rule.if).name) ?? handed.get(parts(rule.refuses as SettingGiven).name);
        if (setting === undefined) continue;
        const first = saidAsGiven(rule.if, read);
        const other = saidAsGiven(rule.refuses as SettingGiven, read);
        out.push(error('IR136', `"${card}" hands "${used.name}" "${setting}", and a "${block.name}" inside it then has both ${first} and ${other}, which fight. ${rule.why}`, `${where}.props.${setting}`, `Take "${setting}" off this "${used.name}", or give it a value that leaves only one of ${first} and ${other}.`));
      }
    }
  };
  visit(used.composition ?? [], []);
  return out;
}

/** Marks a path of the use's own card, so it is never taken for one of the composition's with the same letters. */
const OUTER = 'outer:';

function fromOuter(value: unknown): unknown {
  if (!isBind(value)) return value;
  const args = value.args === undefined ? {} : { args: Object.fromEntries(Object.entries(value.args).map(([name, arg]) => [name, fromOuter(arg)])) };
  return { ...value, $bind: `${OUTER}${value.$bind}`, ...args };
}

/** What a card's own settings can hold, where their shape lists it: an `enum` or a yes or no, and nothing where optional. */
export function propsDomain(card: BlockCard): Domain {
  return path => {
    const [head, setting, deeper] = path.split('.');
    if (head !== 'props' || setting === undefined || deeper !== undefined) return undefined;
    const shape = ownValue(card.props?.properties, setting);
    const listed: readonly unknown[] | undefined = shape?.enum ?? (shape?.type === 'boolean' ? [true, false] : undefined);
    if (listed === undefined) return undefined;
    return (card.props?.required ?? []).includes(setting) ? listed : [...listed, undefined];
  };
}

/** Rules for a node's own fields, which no card declares. */
const NODE_RULES: readonly Together[] = [
  { if: 'otherwise', needs: 'when', why: 'What is drawn otherwise is drawn while "when" is not truthy, so with no "when" it is never drawn.' },
  { if: 'enterOn', needs: 'enter', why: 'It says when the "enter" step plays, so with no step there is nothing to play.' },
  { if: { enter: 'none' }, refuses: 'enterOn', why: 'It says when the "enter" step plays, and "none" plays nothing.' },
  { if: 'stagger', needs: 'each', why: 'Each item of the list starts a step after the one before, so with no list there is nothing to stagger.' },
  { if: 'stagger', needs: 'enter', why: 'It staggers the "enter" step, so with no step nothing arrives.' },
  { if: { enter: 'none' }, refuses: 'stagger', why: 'It staggers the "enter" step, and "none" plays nothing.' },
  { if: 'pace', needs: ['enter', 'leave'], why: 'It times the "enter" and "leave" steps, so with neither there is nothing to time.' },
  { if: 'ease', needs: ['enter', 'leave'], why: 'It paces the "enter" and "leave" steps, so with neither there is nothing to pace.' },
  { if: 'delay', needs: ['enter', 'leave'], why: 'It makes the "enter" and "leave" steps wait, so with neither there is nothing to wait for.' },
  { if: 'window', needs: 'each', why: 'It mounts only the rows of a list that are near what is seen, so with no list there are no rows.' },
  { if: 'window', needs: 'key', why: 'A row that leaves the page and comes back is known by its key, and a chosen row is found by it.' },
  { if: 'window', refuses: 'stagger', why: 'Rows are mounted as a person scrolls, so there is no first arrival to stagger.' },
  { if: 'window', refuses: 'leave', why: 'A row taken off because it is far from view has not gone, so it plays no way out.' },
  { if: 'keepmounted', needs: 'when', why: 'It keeps what "when" hides, so with no "when" nothing is ever hidden.' },
  { if: 'keepmounted', refuses: 'otherwise', why: 'What is kept and what is drawn in its place would both sit there, one of them unseen.' },
];

/** IR136 on a node's own fields: `otherwise` needs `when`, `enterOn` needs `enter`, and `stagger` needs `each` and `enter`. */
export function nodeTogetherProblems(node: CompositionNode, where: string, card: string): Problem[] {
  const fields = node as unknown as Readonly<Record<string, unknown>>;
  const read: Read = name => ownValue(fields, name);
  return broken(NODE_RULES, read).map(({ rule, kind }) => {
    const name = parts(rule.if).name;
    const first = saidAsGiven(rule.if, read);
    if (kind === 'needs') {
      const other = saidNeed(rule.needs as SettingGiven | readonly SettingGiven[]);
      return error('IR136', `A node in "${card}" has ${first} without ${other}. ${rule.why}`, `${where}.${name}`, `Add ${other} to the node, or take ${first} off.`);
    }
    const other = said(rule.refuses as SettingGiven);
    return error('IR136', `A node in "${card}" has both ${first} and ${other}, which fight. ${rule.why}`, `${where}.${parts(rule.refuses as SettingGiven).name}`, `Keep one of ${first} and ${other} on this node.`);
  });
}

/**
 * IR373: a windowed row of a table that also has spans, detail or levels. Those count and tie rows that may not be on the page, so
 * the table mounts them all and the window does nothing (record 0213).
 */
export function windowedTableProblems(node: CompositionNode, where: string, card: string): Problem[] {
  if (node.use !== 'table') return [];
  const setting = ['spans', 'detail', 'levels'].find(name => ownValue((node.props ?? {}) as Readonly<Record<string, unknown>>, name) !== undefined);
  if (setting === undefined) return [];
  return (node.slots?.['cells'] ?? []).flatMap((cell, index) =>
    cell.window === undefined
      ? []
      : [error('IR373', `A table in "${card}" has "window" on its rows and "${setting}" on the table. A table with "${setting}" is not windowed, so "window" does nothing.`, `${where}.slots.cells[${index}].window`, `Take "window" off the row, or take "${setting}" off the table.`)],
  );
}

/**
 * IR199: a chosen control is not a disabled one, and the grey of what is disabled is not held at 4.5 to 1 as the words of a
 * chosen one.
 */
export function chosenDisabledProblems(node: CompositionNode, where: string, card: string): Problem[] {
  if (ownValue(node.props, 'chosentone') !== 'disabled') return [];
  return [error('IR199', `A "${node.use}" in "${card}" has "chosentone" set to "disabled". A chosen control is not a disabled one, and the disabled grey is not held at 4.5 to 1 on it.`, `${where}.props.chosentone`, 'Give "chosentone" another tone, such as "action", or take it off. To stop the control being used, set "disabled" with a reason.')];
}

/**
 * IR374: a link or a button only as tall as its words in a row whose items overlap. Room round it keeps other targets out of its
 * reach (WCAG 2.2, 2.5.8), and the row draws the next item over that room.
 */
export function overlappedTargetProblems(node: CompositionNode, where: string, card: string): Problem[] {
  if (node.use !== 'row' || ownValue(node.props, 'overlap') === undefined) return [];
  return childLists(node).flatMap(([slot, children]) =>
    children.flatMap((child, index) =>
      ownValue(child.props, 'reach') !== 'words'
        ? []
        : [error('IR374', `A row in "${card}" has "overlap", and a "${child.use}" in it with "reach" set to "words". The next item is drawn over the room that makes it a target of its own (WCAG 2.2, 2.5.8).`, `${where}.slots.${slot}[${index}].props.reach`, `Take "reach" off the "${child.use}", or take "overlap" off the row.`)],
    ),
  );
}

/** IR136 on a card: every rule names settings or words the card has, and values they take. */
export function checkTogetherRules(card: BlockCard, out: Problem[]): void {
  const props = card.props?.properties ?? {};
  const words = card.text ?? {};
  const known = [...Object.keys(props), ...Object.keys(words)];
  // The file is plain JSON, so the value can be anything, whatever the type says.
  const together: unknown = card.together;
  if (together === undefined) return;
  if (!Array.isArray(together)) {
    out.push(error('IR136', `"together" on "${card.name}" is not a list of rules.`, `${card.file}: together`, 'Write "together" as a list: [{ "if": "icon", "needs": "label", "why": "..." }].'));
    return;
  }
  (together as Together[]).forEach((rule, index) => {
    const at = `${card.file}: together[${index}]`;
    if (typeof rule.why !== 'string' || rule.why.trim() === '') out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" does not say why.`, at, 'Give the rule a "why": one plain sentence a person reads when the check refuses a use.'));
    if (rule.needs === undefined && rule.refuses === undefined) out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" has no "needs" and no "refuses", so it holds nothing.`, at, 'Add "needs" or "refuses", or take the rule out.'));
    const named = [rule.if, ...(rule.needs === undefined ? [] : alternatives(rule.needs)), rule.refuses, ...(rule.unless === undefined ? [] : alternatives(rule.unless))];
    for (const given of named) {
      if (given === undefined) continue;
      const { name, values } = parts(given);
      const isWord = !Object.hasOwn(props, name) && Object.hasOwn(words, name);
      if (!known.includes(name) || (typeof given === 'object' && Object.keys(given).length !== 1)) {
        out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" names ${name === '' ? 'no setting' : `"${name}"`}, which is not one setting or word of the card.`, at, `Name one of the card's settings or words: ${known.map(one => `"${one}"`).join(', ')}.`));
        continue;
      }
      if (values === undefined) continue;
      if (isWord) {
        out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" gives the word "${name}" a value. A word is only given or left out.`, at, `Name the word alone: "${name}".`));
        continue;
      }
      const shape = ownValue(props, name);
      const allowed = shape?.enum ?? (shape?.type === 'boolean' ? [true, false] : undefined);
      for (const value of values) {
        if (allowed !== undefined && !allowed.map(String).includes(String(value))) {
          out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" gives "${name}" the value "${String(value)}", which it does not take.`, at, `Use one of ${allowed.map(one => `"${String(one)}"`).join(', ')}.`));
        }
      }
    }
  });
}
