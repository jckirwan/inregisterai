import { PRINT_USES, SCREENS_USES, STEP_TIMING, STEP_WAIT, STEP_WAITS, handledParts, tiedToAnId, mainSlot } from '@inregister/definition';
import type { BlockCard, Definition, PageCard, Schema } from '@inregister/definition';
import type { OutputFile } from './index.ts';

type JsonSchema = Readonly<Record<string, unknown>>;

const BIND: JsonSchema = { type: 'string', pattern: '^@' };
const WORD: JsonSchema = { type: 'string', pattern: '^#' };
const WAIT: JsonSchema = { type: 'integer', minimum: STEP_WAIT.least, maximum: STEP_WAIT.most };
/** One step of an event: an action by name, or one object (an action with its args, set, raise, open or close), with when it acts (0134). */
const ON_STEP: JsonSchema[] = [
  { type: 'string' },
  { type: 'object', minProperties: 1, maxProperties: 1 },
  { type: 'object', minProperties: 2, maxProperties: 4, properties: { ...Object.fromEntries(STEP_WAITS.map(key => [key, WAIT])), once: { const: true } }, anyOf: STEP_TIMING.map(key => ({ required: [key] })) },
];
/** A bind through a helper, a word with blanks, or either in the long form. */
const WRITTEN_OUT: JsonSchema = { type: 'object' };
const CHILDREN: JsonSchema = { type: 'array', items: { $ref: '#/$defs/placed' } };

/** A step per screen, such as "5 lg:6": steps and screen sizes only. The check says whether each step is one of the scale's. */
const PER_SCREEN: JsonSchema = { type: 'string', pattern: '^\\S+( (sm|md|lg|xl|2xl):\\S+)+$' };

/** A setting takes a plain value of its own shape, or a bind. A setting a card takes per screen also takes a step per screen. */
function setting(shape: Schema): JsonSchema {
  return { anyOf: [shape, ...(shape.responsive === true ? [PER_SCREEN] : []), BIND, WRITTEN_OUT] };
}

/**
 * The settings a use may set on the handled parts of a composition (0053), as `<handle>.<setting>`, each with the shape of that
 * part's setting. A setting the composition ties to a part's id is left out: the check refuses it (IR305).
 */
function reachable(card: BlockCard | PageCard, definition: Definition): Record<string, JsonSchema> {
  if (card.kind === 'coded') return {};
  const found: Record<string, JsonSchema> = {};
  for (const [handle, part] of handledParts(card.composition)) {
    const block = part.use === undefined ? undefined : definition.entries[part.use];
    for (const [name, shape] of Object.entries(block?.props?.properties ?? {})) {
      if (tiedToAnId(part, name) === undefined) found[`${handle}.${name}`] = setting(shape);
    }
  }
  return found;
}

/** A `behaviours` list (0053): each a behaviour's name, or one name with what it reads. Only an atom takes one. */
function behavioursList(names: readonly string[]): JsonSchema {
  const name = { enum: [...names] };
  return {
    type: 'array',
    items: {
      anyOf: [name, { type: 'object', minProperties: 1, maxProperties: 1, propertyNames: name, additionalProperties: { type: 'object' } }, { type: 'object', required: ['use'], properties: { use: name, with: { type: 'object' } } }],
    },
  };
}

function body(card: BlockCard | PageCard, definition: Definition, behaviours: readonly string[] = []): JsonSchema {
  const slots = card.slots ?? [];
  const words = Object.entries(card.text ?? {});
  const events = Object.keys(card.events ?? {});
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      ...Object.fromEntries(Object.entries(card.props?.properties ?? {}).map(([name, shape]) => [name, setting(shape)])),
      ...reachable(card, definition),
      ...Object.fromEntries(words.map(([name]) => [name, { anyOf: [BIND, WORD, WRITTEN_OUT] }])),
      ...(mainSlot(slots) !== undefined ? { children: CHILDREN } : {}),
      ...Object.fromEntries(slots.map(slot => [slot, CHILDREN])),
      ...Object.fromEntries(events.map(event => [`on ${event}`, { anyOf: [...ON_STEP, { type: 'array', minItems: 1, items: { anyOf: ON_STEP } }] }])),
      each: { anyOf: [{ type: 'string', pattern: '^@\\S+( as \\S+)?$' }, WRITTEN_OUT] },
      as: { type: 'string' },
      // A bind with each; plain words for a block keyed to an item of the composition it sits in (0057).
      key: { anyOf: [BIND, WRITTEN_OUT, { type: 'string', pattern: '^[^@#\\\\]' }] },
      when: { anyOf: [BIND, WRITTEN_OUT] },
      otherwise: CHILDREN,
      container: { anyOf: [{ type: 'string' }, { const: true }] },
      enter: { enum: ['none', 'fade', 'rise', 'slide', 'slide-end', 'drop', 'scale', 'pop', 'unfold', 'widen', 'turn', 'skew'] },
      enterOn: { enum: ['draw', 'view'] },
      stagger: { type: 'string' },
      // Only the rows near what is seen are on the page (0213).
      window: { anyOf: [{ type: 'boolean' }, { type: 'object', additionalProperties: false, properties: { current: { anyOf: [BIND, WRITTEN_OUT] }, words: { anyOf: [BIND, WRITTEN_OUT] } } }] },
      pace: { enum: ['quick', 'steady', 'slow'] },
      ease: { enum: ['brand', 'linear', 'in', 'out', 'spring'] },
      delay: { enum: ['short', 'regular', 'long'] },
      keepmounted: { type: 'boolean' },
      focusfirst: { type: 'boolean' },
      reveal: { enum: ['hover'] },
      leave: { enum: ['none', 'fade', 'rise', 'slide', 'slide-end', 'drop', 'scale', 'pop', 'unfold', 'widen', 'turn', 'skew'] },
      print: { enum: [...PRINT_USES] },
      screens: { enum: [...SCREENS_USES] },
      part: { const: true },
      handle: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
      ...(card.kind === 'coded' && behaviours.length > 0 ? { behaviours: behavioursList(behaviours) } : {}),
    },
    // An atom that takes behaviours also hears the events they raise (0053), which its own card does not list.
    ...(card.kind === 'coded' && behaviours.length > 0 ? { patternProperties: { '^on [a-z][a-z0-9-]*$': { anyOf: [...ON_STEP, { type: 'array', minItems: 1, items: { anyOf: ON_STEP } }] } } } : {}),
    required: [...(card.props?.required ?? []), ...words.filter(([, slot]) => slot.required).map(([name]) => name)],
  };
}

/**
 * A JSON Schema for a card file written in the shorthand, worked out from the cards in the shared list.
 * An editor or an AI tool can use it to see a wrong block name, a setting a block does not have, or a missing word
 * before the check is run. It is a first look only: the check is still what decides.
 */
export function cardSchema(definition: Definition): JsonSchema {
  const cards = Object.values(definition.entries).filter(card => card.level !== 'page').sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const behaviours = Object.keys(definition.behaviours ?? {}).sort();
  const placed = cards.map(card => {
    const written = body(card, definition, behaviours);
    const one = (card.slots ?? []).length === 1;
    return {
      type: 'object',
      description: card.purpose,
      additionalProperties: false,
      required: [card.name],
      properties: { [card.name]: one ? { anyOf: [written, CHILDREN] } : written },
    };
  });
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: `A card of ${definition.manifest.name}, in the shorthand`,
    type: 'object',
    required: ['name', 'level', 'kind', 'purpose'],
    properties: { composition: CHILDREN },
    $defs: {
      placed: {
        anyOf: [
          ...placed,
          { type: 'object', additionalProperties: false, required: ['outlet'], properties: { outlet: { type: 'string' }, pick: { anyOf: [BIND, WRITTEN_OUT] } } },
          // The long form is still allowed.
          { type: 'object', required: ['use'], properties: { use: { type: 'string' } } },
        ],
      },
    },
  };
}

export function schemaFiles(definition: Definition): OutputFile[] {
  return [{ path: 'registry/card.schema.json', content: `${JSON.stringify(cardSchema(definition), null, 2)}\n` }];
}
