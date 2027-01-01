import { parseScreenSteps, validate, variantKey, variantKeys, ownValue } from '@inregister/definition';
import type { Definition, Schema } from '@inregister/definition';
import { fightsWithin } from './together.ts';
import { FIELDS } from './field-look-floors.ts';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { isTypedInLook } from './scales.ts';

/**
 * Variants (0063): named looks for one block, registered in a variant set and picked by a use with `"variant": "<name>"`.
 *
 * IR174 a variant set names a block that is not registered, a variant whose name is not a plain name, a setting the block does not
 *       take (or `variant` itself), an `as` that is not a plain name, or a variant that two sets both give by the same name (0070:
 *       `antd.default` and `default` are two names)
 * IR175 a variant holds a value that is not a step of the setting's scale: a typed-in colour, length, shadow or any CSS, or a name
 *       the scale does not have. A variant points only at brand settings and steps, so the brand still owns every value.
 *
 * IR136 two settings of one variant fight by the block's own rules (0212).
 *
 * A use that names a variant the block does not have is IR105, because the loader gives the block a `variant` setting whose steps are its variant names.
 */
/** A variant name, and the name a set's looks are asked for within: neither holds a dot, so `as.name` is never a bare name. */
const PLAIN_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** Boolean settings that change how a block is drawn and nothing else, so a variant may set them. */
const LOOK_FLAGS: ReadonlySet<string> = new Set(['drawn']);

/**
 * How a field is drawn is a fixed choice, not a step, and changes nothing a field does (0063 allows a fixed choice). `bare` is
 * left out: it needs a placeholder on the use, which a variant cannot hold.
 */
const FIELD_LOOKS: readonly string[] = ['outlined', 'filled', 'underlined'];

const isFieldLook = (block: string, name: string): boolean => name === 'look' && FIELDS.includes(block);

/**
 * Fixed choices that change how a block is drawn and nothing else (0212): a button as its symbol alone, whose words stay as
 * its name, and a toggle button without the tick, which the block's own rules still hold to more than colour.
 */
const LOOK_CHOICES: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  button: { iconframe: ['square', 'padded'] },
  'toggle-button': { mark: ['none'] },
  switch: { knob: ['plain', 'ring', 'tone'] },
};

const isLookChoice = (block: string, name: string, value: unknown): boolean => ownValue(ownValue(LOOK_CHOICES, block), name)?.includes(String(value)) === true;

/** The settings of the variant a use asks for, or nothing: a bound name is the page's to say. */
export function variantSettings(definition: Definition, block: string, asked: unknown): Readonly<Record<string, unknown>> | undefined {
  if (typeof asked !== 'string') return undefined;
  for (const set of Object.values(definition.variants ?? {})) {
    if (set.block !== block) continue;
    const at = variantKeys(set).indexOf(asked);
    if (at >= 0) return Object.values(set.variants)[at]?.settings;
  }
  return undefined;
}

export function checkVariants(definition: Definition): Problem[] {
  const out = problemList();
  const given = new Map<string, string>();
  for (const set of Object.values(definition.variants ?? {})) {
    const at = set.file;
    const block = ownValue(definition.entries, set.block);
    if (block === undefined || block.level === 'page') {
      out.push(error('IR174', `The variant set "${set.name}" is for "${String(set.block)}", which is not a block in this registry.`, at, `Name a registered block in "block", or register the block first.`));
      continue;
    }
    if (set.as !== undefined && (typeof set.as !== 'string' || !PLAIN_NAME.test(set.as))) out.push(error('IR174', `"${set.name}" asks for its looks within "${String(set.as)}". "as" is a plain lower-case name such as "antd".`, `${at}#as`, 'Give "as" a short plain name, or leave it out for bare names.'));
    const known = block.props?.properties ?? {};
    for (const [variant, body] of Object.entries(set.variants ?? {})) {
      if (typeof body !== 'object' || body === null) continue;
      const here = `${at}#variants.${variant}`;
      if (!PLAIN_NAME.test(variant)) out.push(error('IR174', `"${set.name}" has a variant called "${variant}". A variant name is a plain lower-case name such as "secondary" or "muted-track".`, here, `Rename it, for example "${variant.toLowerCase().replace(/[^a-z0-9]+/g, '-')}".`));
      const key = variantKey(set, variant);
      const twice = given.get(`${set.block}/${key}`);
      if (twice !== undefined) out.push(error('IR174', `"${set.block}" gets the variant "${key}" from two sets: "${twice}" and "${set.name}".`, here, 'Give one of the sets its own "as", so its looks are asked for as "<as>.<name>".'));
      else given.set(`${set.block}/${key}`, set.name);
      for (const [name, value] of Object.entries(body.settings ?? {})) {
        const place = `${here}.settings.${name}`;
        const wanted: Schema | undefined = name === 'variant' ? undefined : ownValue(known, name);
        const settings = Object.keys(known).filter(other => other !== 'variant');
        if (wanted === undefined) {
          out.push(error('IR174', `The variant "${variant}" of "${set.block}" sets "${name}", which "${set.block}" does not take${name === 'variant' ? ' (a variant cannot name another)' : ''}.`, place, `"${set.block}" accepts ${quoteList(settings)}.`));
          continue;
        }
        // A step per screen, such as "lede md:body", is steps and screen sizes, not a value (0040).
        const perScreen = wanted.scale !== undefined && wanted.responsive === true && typeof value === 'string' && 'value' in parseScreenSteps(value, wanted.enum ?? []);
        if (!perScreen && isTypedInLook(value)) {
          out.push(error('IR175', `The variant "${variant}" of "${set.block}" gives "${name}" the typed-in value "${String(value)}". A variant points at a brand setting or a step, never a value.`, place, wanted.scale === undefined ? `Use a setting of "${set.block}" that takes a step.` : `Use one of the steps of the scale "${wanted.scale}": ${(wanted.enum ?? []).map(String).join(', ')}.`));
          continue;
        }
        // Looks only: a setting that takes a brand scale, or one of the few flags that only change how a block is drawn. A flag that
        // changes what a block does (open, disabled, stacking) is never set by a variant, because a use cannot see it.
        if (isFieldLook(set.block, name) && !FIELD_LOOKS.includes(String(value))) {
          out.push(error('IR175', `The variant "${variant}" of "${set.block}" gives "look" the value "${String(value)}", which a variant may not give a field.`, place, `Use one of ${quoteList(FIELD_LOOKS)}. A bare field needs a placeholder, so say "look": "bare" on the use.`));
          continue;
        }
        if (wanted.scale === undefined && !(wanted.type === 'boolean' && LOOK_FLAGS.has(name)) && !isFieldLook(set.block, name) && !isLookChoice(set.block, name, value)) {
          out.push(error('IR175', `The variant "${variant}" of "${set.block}" sets "${name}", which does not take a step. A variant sets looks only: settings that take a scale step, the look of a field, and flags that change only how the block is drawn.`, place, `Leave "${name}" out of the variant.`));
          continue;
        }
        const issues = validate(value, wanted, name);
        if (issues.length > 0) out.push(error('IR175', `The variant "${variant}" of "${set.block}" gives "${name}" a value that does not fit: ${issues.join('; ')}.`, place, wanted.enum === undefined ? `Give "${name}" a value that "${set.block}" accepts.` : `Use one of ${quoteList(wanted.enum.map(String))}.`));
      }
      for (const fought of fightsWithin(block, body.settings ?? {})) {
        out.push(error('IR136', `The variant "${variant}" of "${set.block}" gives both ${fought.first} and ${fought.other}, which fight. ${fought.why}`, `${here}.settings`, `Keep one of ${fought.first} and ${fought.other} in the variant.`));
      }
    }
  }
  return out;
}
