import { childLists, isBind, ownValue, settingsWith } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';
import type { Card } from './walk.ts';

/** The block that names a field. */
const LABEL = 'field-label';

interface Placed {
  /** The field's name on the page, or the path it is bound to. */
  readonly key: string;
  readonly shown: string;
  readonly block: string;
  readonly where: string;
  /** True when the block carries its own required label, as a checkbox does. */
  readonly labelled: boolean;
}

function keyOf(value: unknown): { key: string; shown: string } {
  if (isBind(value)) return { key: `bind:${value.$bind}`, shown: value.$bind };
  return { key: `value:${String(value)}`, shown: String(value) };
}

/** Whether a card holds a label for its own `field` setting, so whoever uses it needs no other. */
function labelsItself(definition: Definition, card: Card): boolean {
  let found = false;
  walkCard(definition, card, ({ node }) => {
    const value: unknown = node.props?.['for'];
    if (node.use === LABEL && isBind(value) && value.$bind === 'props.field') found = true;
  });
  return found;
}

/**
 * The blocks whose `field` says a label names them: a button, and a block that passes its own `field` setting on to one,
 * such as a menu. The pass itself is not asked for a label: the card that uses the block is.
 */
function namedByLabel(definition: Definition): ReadonlySet<string> {
  const found = new Set(['button']);
  let size = 0;
  while (size !== found.size) {
    size = found.size;
    for (const card of allCards(definition)) {
      if (found.has(card.name) || labelsItself(definition, card)) continue;
      walkCard(definition, card, ({ node }) => {
        const value: unknown = node.props?.['field'];
        if (node.use !== undefined && found.has(node.use) && isBind(value) && value.$bind === 'props.field') found.add(card.name);
      });
    }
  }
  return found;
}

/**
 * Fields and what points at them. Both rules look inside one card at a time.
 *
 * IR117 a setting with the format "field" (the `for` of a label, hint or error) names no field in the same card
 * IR118 a field that has no label of its own has no `field-label` pointing at it in the same card, or a button given a
 *       `field`, which takes its name from a label, has none
 * IR186 two fields that are always drawn together have the same `field`. It is the id of the control on the page, so a
 *       label, or a press on words, reaches only the first one
 * IR328 a set of fields is required, and holds a checkbox or a switch and no radio. The set can require only one choice of
 *       its radios, so the mark on its title would hold nobody to anything
 *
 * A block is a field when its card has a setting called `field`. Two bound values match when they bind to the same path.
 */
/**
 * The second and later fields of a card that have a `field` another has, among those always drawn: a field with a `when` of its
 * own or around it, or drawn `otherwise`, may take the other's place, so it is left alone.
 */
function twice(definition: Definition, card: Card): { shown: string; block: string; where: string }[] {
  const seen = new Set<string>();
  const found: { shown: string; block: string; where: string }[] = [];
  const visit = (nodes: readonly CompositionNode[], where: string): void => {
    nodes.forEach((node, index) => {
      if (node.when !== undefined) return;
      const here = `${where}[${index}]`;
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      const given = node.props?.['field'];
      if (used !== undefined && given !== undefined && 'field' in (used.props?.properties ?? {})) {
        const { key, shown } = keyOf(given);
        if (seen.has(key)) found.push({ shown, block: used.name, where: `${here}.props.field` });
        seen.add(key);
      }
      for (const [slot, children] of childLists(node)) if (children !== node.otherwise) visit(children, `${here}.slots.${slot}`);
    });
  };
  visit(card.composition ?? [], `${card.file}: composition`);
  return found;
}

/** Every block placed inside a node, however deep. */
function usedIn(node: CompositionNode, found = new Set<string>()): ReadonlySet<string> {
  for (const [, children] of childLists(node)) {
    for (const child of children) {
      if (child.use !== undefined) found.add(child.use);
      usedIn(child, found);
    }
  }
  return found;
}

export function checkFields(definition: Definition): Problem[] {
  const out = problemList();
  const fieldSettings = settingsWith(setting => setting.format === 'field');
  const named = namedByLabel(definition);
  for (const card of allCards(definition)) {
    for (const { shown, block, where } of twice(definition, card)) {
      out.push(error('IR186', `"${card.name}" has two fields called "${shown}" in their "field" setting. It is the id on the page, so a label reaches only the first.`, where, `Give this "${block}" a "field" of its own, and point its label at that. Radios of one set share "name", not "field".`));
    }
    walkCard(definition, card, ({ node, where }) => {
      if (node.use !== 'field-group' || node.props?.['required'] !== true) return;
      const inside = usedIn(node);
      // With `invalid` words the set holds its first box to them, so the browser asks for one of the set.
      if (node.text?.['invalid'] !== undefined || inside.has('radio') || !(inside.has('checkbox') || inside.has('switch'))) return;
      out.push(error('IR328', `"${card.name}" marks a "field-group" as required, but it holds checkboxes or switches, which the set cannot require. Its title would promise what nothing holds anyone to.`, `${where}.props.required`, 'Take "required" off the set. Give each box that must be ticked its own "required", or give the set "invalid" words, such as "Tick at least one.", which asks for one of them.'));
    });
    const fields: Placed[] = [];
    const pointers: Placed[] = [];
    walkCard(definition, card, ({ node, where }) => {
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (used === undefined) return;
      const settings = used.props?.properties ?? {};
      const given: Readonly<Record<string, unknown>> = node.props ?? {};
      // A field whose own label is not required draws it, and is named by it, only where the use gives the words.
      const asked = used.text?.['label']?.required === true || node.text?.['label'] !== undefined;
      // A field drawn as a button is named by the words on it.
      const buttoned = used.text?.['button'] !== undefined && given['drawn'] === 'button';
      // A set of fields is named by its legend (0172).
      const labelled = buttoned || used.text?.['legend'] !== undefined || (used.text?.['label'] !== undefined && asked) || ('field' in settings && labelsItself(definition, used));
      if ('field' in settings && given['field'] !== undefined) fields.push({ ...keyOf(given['field']), block: used.name, where, labelled });
      for (const name of fieldSettings(used)) {
        if (ownValue(given, name) === undefined) continue;
        pointers.push({ ...keyOf(ownValue(given, name)), block: used.name, where: `${where}.props.${name}`, labelled });
      }
    });
    const fieldKeys = new Set(fields.map(field => field.key));
    const labels = new Set(pointers.filter(pointer => pointer.block === LABEL).map(pointer => pointer.key));
    const names = [...new Set(fields.map(field => field.shown))];
    for (const pointer of pointers) {
      if (fieldKeys.has(pointer.key)) continue;
      const fix = names.length > 0 ? `Use the "field" setting of a field in "${card.name}". It has ${quoteList(names)}.` : `Put the field in "${card.name}" too, and give it the same name in its "field" setting.`;
      out.push(error('IR117', `"${card.name}" points "${pointer.block}" at a field called "${pointer.shown}", but there is no field with that name in "${card.name}".`, pointer.where, fix));
    }
    for (const field of fields) {
      const byLabel = named.has(field.block);
      if (labels.has(field.key) || (byLabel ? field.key === 'bind:props.field' && named.has(card.name) : field.labelled)) continue;
      out.push(
        error(
          'IR118',
          byLabel
            ? `"${card.name}" gives "${field.block}" the field "${field.shown}", but no label points at it, so its name points at nothing.`
            : `"${card.name}" uses "${field.block}" for the field "${field.shown}" with no label. A screen reader would not be able to name it.`,
          field.where,
          byLabel ? `Add a "${LABEL}" to "${card.name}" with "for" set to "${field.shown}", or take "field" off.` : `Add a "${LABEL}" to "${card.name}" with "for" set to "${field.shown}".`,
        ),
      );
    }
  }
  return out;
}
