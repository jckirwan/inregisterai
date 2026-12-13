import type { BlockCard, CompositionNode, SettingGiven, Together } from '@inregister/definition';
import { error } from './problem.ts';
import type { Problem } from './problem.ts';

/**
 * IR136: settings that only make sense together, or that fight, on one use of a block.
 *
 * A card lists them in `together`. Each rule says: when `if` is given, `needs` must be given too, and `refuses` must not be.
 * A setting is named alone (`"icon"`, given any value) or with one value (`{ "look": "button" }`). A setting left out has no
 * value, so `{ "look": "button" }` is not met by a use that leaves `look` to its default.
 *
 * A bound value cannot be judged before the page runs, so a rule that needs to know it is passed over. A rule that only
 * needs to know a setting is given still holds.
 *
 * The same code is raised for a card whose rule names a setting the card does not have, or a value the setting does not take,
 * so a rule can never quietly hold nothing.
 */

type Props = Readonly<Record<string, unknown>>;

/** The one name and, when it has one, the value a rule names. */
function parts(given: SettingGiven): { name: string; value?: string | number | boolean } {
  if (typeof given === 'string') return { name: given };
  const [entry] = Object.entries(given);
  return entry === undefined ? { name: '' } : { name: entry[0], value: entry[1] };
}

/** How a rule's setting is written in a message: `icon`, or `look: button`. */
function said(given: SettingGiven): string {
  const { name, value } = parts(given);
  return value === undefined ? `"${name}"` : `"${name}: ${String(value)}"`;
}

/** Whether a use meets the setting: yes, no, or unknown when the value is bound and the rule needs to know it. */
function meets(props: Props, given: SettingGiven): boolean | undefined {
  const { name, value } = parts(given);
  if (!(name in props)) return false;
  const set = props[name];
  // A setting given false is a yes or no setting switched off, the same as leaving it out.
  if (value === undefined) return set !== false;
  if (typeof set === 'object' && set !== null) return undefined;
  return String(set) === String(value);
}

/** IR136 where a page or a composition uses a block. */
export function togetherProblems(used: BlockCard, node: CompositionNode, where: string, card: string): Problem[] {
  const props: Props = node.props ?? {};
  const out: Problem[] = [];
  for (const rule of used.together ?? []) {
    if (meets(props, rule.if) !== true) continue;
    const at = `${where}.props.${parts(rule.if).name}`;
    if (rule.needs !== undefined && meets(props, rule.needs) === false) {
      out.push(error('IR136', `"${card}" gives "${used.name}" ${said(rule.if)} without ${said(rule.needs)}. ${rule.why}`, at, `Give "${used.name}" ${said(rule.needs)} as well, or take ${said(rule.if)} off.`));
    }
    if (rule.refuses !== undefined && meets(props, rule.refuses) === true) {
      out.push(error('IR136', `"${card}" gives "${used.name}" both ${said(rule.if)} and ${said(rule.refuses)}, which fight. ${rule.why}`, at, `Keep one of ${said(rule.if)} and ${said(rule.refuses)} on this "${used.name}".`));
    }
  }
  return out;
}

/** IR136 on a card: every rule names settings the card has, and values they take. */
export function checkTogetherRules(card: BlockCard, out: Problem[]): void {
  const props = card.props?.properties ?? {};
  (card.together ?? []).forEach((rule: Together, index) => {
    const at = `${card.file}: together[${index}]`;
    if (typeof rule.why !== 'string' || rule.why.trim() === '') out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" does not say why.`, at, 'Give the rule a "why": one plain sentence a person reads when the check refuses a use.'));
    if (rule.needs === undefined && rule.refuses === undefined) out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" has no "needs" and no "refuses", so it holds nothing.`, at, 'Add "needs" or "refuses", or take the rule out.'));
    for (const given of [rule.if, rule.needs, rule.refuses]) {
      if (given === undefined) continue;
      const { name, value } = parts(given);
      const shape = props[name];
      if (shape === undefined || (typeof given === 'object' && Object.keys(given).length !== 1)) {
        out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" names ${name === '' ? 'no setting' : `"${name}"`}, which is not one setting of the card.`, at, `Name one of the card's settings: ${Object.keys(props).map(one => `"${one}"`).join(', ')}.`));
        continue;
      }
      const allowed = shape.enum ?? (shape.type === 'boolean' ? [true, false] : undefined);
      if (value !== undefined && allowed !== undefined && !allowed.map(String).includes(String(value))) {
        out.push(error('IR136', `Rule ${index + 1} of "together" on "${card.name}" gives "${name}" the value "${String(value)}", which it does not take.`, at, `Use one of ${allowed.map(one => `"${String(one)}"`).join(', ')}.`));
      }
    }
  });
}
