import { isBind, ownValue, settingsWith } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, walkCard } from './walk.ts';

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

/**
 * Fields and what points at them. Both rules look inside one card at a time.
 *
 * IR117 a setting with the format "field" (the `for` of a label, hint or error) names no field in the same card
 * IR118 a field that has no label of its own has no `field-label` pointing at it in the same card
 *
 * A block is a field when its card has a setting called `field`. Two bound values match when they bind to the same path.
 */
export function checkFields(definition: Definition): Problem[] {
  const out = problemList();
  const fieldSettings = settingsWith(setting => setting.format === 'field');
  for (const card of allCards(definition)) {
    const fields: Placed[] = [];
    const pointers: Placed[] = [];
    walkCard(definition, card, ({ node, where }) => {
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (used === undefined) return;
      const settings = used.props?.properties ?? {};
      const given: Readonly<Record<string, unknown>> = node.props ?? {};
      const labelled = used.text?.['label'] !== undefined;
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
      if (field.labelled || labels.has(field.key)) continue;
      out.push(
        error(
          'IR118',
          `"${card.name}" uses "${field.block}" for the field "${field.shown}" with no label. A screen reader would not be able to name it.`,
          field.where,
          `Add a "${LABEL}" to "${card.name}" with "for" set to "${field.shown}".`,
        ),
      );
    }
  }
  return out;
}
