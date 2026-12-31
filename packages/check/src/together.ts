import { ownValue } from '@inregister/definition';
import type { BlockCard, CompositionNode, SettingGiven, SettingValue, Together } from '@inregister/definition';
import { error } from './problem.ts';
import type { Problem } from './problem.ts';

/**
 * IR136: settings that only make sense together, or that fight, on one use of a block (0039). This is the one place the
 * check knows such rules, and IR136 is the one code they raise.
 *
 * A card lists them in `together`. Each rule says: when `if` is given, `needs` must be given too, and `refuses` must not be.
 * `needs` may be a list, and then any one of them is enough.
 * A setting is named alone (`"icon"`, given any value), with one value (`{ "look": "button" }`), or with a list of values,
 * any one of which meets it (`{ "grow": ["first", "last"] }`). A word of the card counts as a setting here. A setting left out
 * has no value, so `{ "look": "button" }` is not met by a use that leaves `look` to its default.
 *
 * A bound value cannot be judged before the page runs, so a rule that needs to know it is passed over. A rule that only
 * needs to know a setting is given still holds, unless the value is bound to a setting of the composition the page may leave
 * out: then whether it is given is the page's, and the composition's own card holds the rule for that use.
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

/** One rule broken by one use. */
interface Broken {
  readonly rule: Together;
  readonly kind: 'needs' | 'refuses';
}

function broken(rules: readonly Together[], read: Read, maybe?: (value: unknown) => boolean): Broken[] {
  const out: Broken[] = [];
  for (const rule of rules) {
    if (meets(read, rule.if, maybe) !== true) continue;
    if (rule.needs !== undefined && needMet(read, rule.needs, maybe) === false) out.push({ rule, kind: 'needs' });
    if (rule.refuses !== undefined && meets(read, rule.refuses, maybe) === true) out.push({ rule, kind: 'refuses' });
  }
  return out;
}

/** IR136 where a page or a composition uses a block. */
export function togetherProblems(used: BlockCard, node: CompositionNode, where: string, card: string, maybe?: (value: unknown) => boolean): Problem[] {
  const props: Readonly<Record<string, unknown>> = node.props ?? {};
  const text: Readonly<Record<string, unknown>> = node.text ?? {};
  const read: Read = name => (Object.hasOwn(props, name) ? ownValue(props, name) : ownValue(text, name));
  // The file is plain JSON, so a card may hold something other than a list. checkTogetherRules says so.
  const rules: unknown = used.together;
  return broken(Array.isArray(rules) ? (rules as Together[]) : [], read, maybe).map(({ rule, kind }) => {
    const name = parts(rule.if).name;
    const at = `${where}.${Object.hasOwn(props, name) || ownValue(used.text, name) === undefined ? 'props' : 'text'}.${name}`;
    const first = saidAsGiven(rule.if, read);
    if (kind === 'needs') {
      const other = saidNeed(rule.needs as SettingGiven | readonly SettingGiven[]);
      return error('IR136', `"${card}" gives "${used.name}" ${first} without ${other}. ${rule.why}`, at, `Give "${used.name}" ${other} as well, or take ${first} off.`);
    }
    const other = saidAsGiven(rule.refuses as SettingGiven, read);
    return error('IR136', `"${card}" gives "${used.name}" both ${first} and ${other}, which fight. ${rule.why}`, at, `Keep one of ${first} and ${other} on this "${used.name}".`);
  });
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
    const named = [rule.if, ...(rule.needs === undefined ? [] : alternatives(rule.needs)), rule.refuses];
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
