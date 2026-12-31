/**
 * Constraints (record 0125): a state owner names rules from a closed list, and an action says what its inputs must be.
 * The words for them are content, so the word rules are here too, beside the constraints they are for.
 *
 * IR677 `must` names a constraint that does not exist
 * IR678 `must` is on an input the action does not take or send, or a field the slice does not have, or is not a map to lists of names
 * IR679 a constraint names no listed rule, or does not give exactly that rule's arguments
 * IR680 a constraint's rule does not fit the type of the value it is on
 * IR681 `matches` does not name another input of the same action, or is on a slice
 * IR682 a slice starts with a value, not an empty one, that does not fit its rules
 * IR683 a field's own rule disagrees with the action's (a warning)
 * IR684 the call an `open-day` names for its days is not a reading call that lists days
 * IR226 a constraint in use has no word, its own or its rule's
 * IR227 a constraint's word has a blank that is not one of the rule's arguments
 */
import { CONSTRAINT_RULES, isActionRef, isDay, isFileShape, ownValue, ruleHolds } from '@inregister/definition';
import type { Action, CompositionNode, Constraint, Definition, RuleArg, RuleCard, RuleFit, Schema } from '@inregister/definition';
import { error, quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { closestIn, ownerOf } from './lookup.ts';
import { allCards, walkCard } from './walk.ts';
import type { Card } from './walk.ts';

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Nothing entered yet: what `required` asks for is not there. */
const nothing = (value: unknown): boolean => !ruleHolds('required', value, {}, {});

const ruleOf = (constraint: unknown): RuleCard | undefined => (isRecord(constraint) && typeof constraint['rule'] === 'string' ? ownValue(CONSTRAINT_RULES, constraint['rule']) : undefined);

/** One constraint an action or a slice asks for, and where it says so. */
interface Use {
  readonly name: string;
  readonly constraint: Constraint;
}

/** Every constraint some `must` names, that exists and names a listed rule. */
function inUse(definition: Definition): Use[] {
  const names = new Set<string>();
  for (const item of [...Object.values(definition.contract.actions), ...Object.values(definition.contract.state)]) {
    if (!isRecord(item.must)) continue;
    for (const list of Object.values(item.must)) if (Array.isArray(list)) for (const name of list) if (typeof name === 'string') names.add(name);
  }
  // A page that shows a constraint's closed days says each with the constraint's words.
  for (const name of boundDays(definition)) names.add(name);
  return [...names].flatMap(name => {
    const constraint = ownValue(definition.contract.constraints, name);
    return constraint === undefined || ruleOf(constraint) === undefined ? [] : [{ name, constraint }];
  });
}

/** The constraints whose days a page binds, as `constraint.<name>.days`. */
function boundDays(definition: Definition): string[] {
  const found: string[] = [];
  const visit = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    const bind = (value as { $bind?: unknown }).$bind;
    if (typeof bind === 'string' && bind.startsWith('constraint.') && bind.endsWith('.days')) found.push(bind.slice('constraint.'.length, -'.days'.length));
    Object.values(value).forEach(visit);
  };
  visit(Object.values(definition.entries).map(card => (card.kind === 'coded' ? undefined : card.composition)));
  return found;
}

/** The keys a constraint's words may be under: its own name first, then its rule's. */
export const constraintWordKeys = (name: string, rule: string): readonly string[] => [`constraint.${name}`, `constraint.${rule}`];

/** The rules' words the site's constraints are met with: of each use that has no words under its own name. */
export function ruleWordsInUse(definition: Definition): string[] {
  const words = ownValue(definition.words, definition.manifest.defaultLanguage) ?? {};
  return inUse(definition).flatMap(use => {
    const [own, shared] = constraintWordKeys(use.name, use.constraint.rule) as [string, string];
    return ownValue(words, own) === undefined ? [shared] : [];
  });
}

/** The word keys the constraints in use ask for, so none of them is called unused (IR214). */
export function constraintWords(definition: Definition): string[] {
  return inUse(definition).flatMap(use => [...constraintWordKeys(use.name, use.constraint.rule)]);
}

export function checkConstraints(definition: Definition): Problem[] {
  const out = problemList();
  checkDeclared(definition, out);
  checkMusts(definition, out);
  checkWords(definition, out);
  checkFields(definition, out);
  return out;
}

const ARG_SAYS: Readonly<Record<RuleArg, string>> = { length: 'a whole number, 1 or more', bound: 'a number, or a day written as "2026-03-09"', input: 'the name of another input', days: 'a list of { "date", "to" } days, or { "call": "<a reading call>" }', types: 'a list of media types, such as "application/pdf" or "image/*"', bytes: 'a whole number of bytes, 1 or more' };

/** The reading call an `open-day` names for its days, when it names one. */
const callOfDays = (days: unknown): string | undefined => (isRecord(days) && typeof days['call'] === 'string' && days['call'] !== '' && Object.keys(days).length === 1 ? days['call'] : undefined);

/** A closed day typed in state: days and nothing else, since a reason is words and words are content. */
const closedDay = (one: unknown): boolean =>
  isRecord(one) && Object.keys(one).every(key => key === 'date' || key === 'to') && isDay(one['date']) && (one['to'] === undefined || (isDay(one['to']) && one['to'] >= one['date']));

const ARG_FITS: Readonly<Record<RuleArg, (value: unknown) => boolean>> = {
  length: value => Number.isInteger(value) && (value as number) >= 1,
  bound: value => (typeof value === 'number' && Number.isFinite(value)) || isDay(value),
  input: value => typeof value === 'string' && value !== '',
  types: value => Array.isArray(value) && value.length > 0 && value.every(one => typeof one === 'string' && /^[a-z0-9.+-]+\/(\*|[a-z0-9.+-]+)$/i.test(one)),
  bytes: value => Number.isInteger(value) && (value as number) >= 1,
  days: value => (Array.isArray(value) ? value.length > 0 && value.every(closedDay) : callOfDays(value) !== undefined),
};

const listed = (card: RuleCard): string => (Object.keys(card.takes).length === 0 ? 'takes no arguments' : `takes ${Object.entries(card.takes).map(([arg, kind]) => `"${arg}" (${ARG_SAYS[kind]})`).join(' and ')}`);

/** IR684: the days of an `open-day` may come from a call, which must read, be askable with nothing given, and list days. */
function checkDaysCall(definition: Definition, name: string, constraint: Constraint, where: string, out: Problem[]): void {
  const wanted = callOfDays(constraint['days']);
  if (wanted === undefined) return;
  const call = ownValue(definition.contract.calls, wanted);
  const fault =
    call === undefined
      ? 'the contract does not have it'
      : call.backend.reads !== true && call.backend.method !== 'GET'
        ? 'it does not only read'
        : (call.takes?.required ?? []).length > 0
          ? 'it needs inputs, and there are none to give it'
          : call.returns?.type !== 'array' || call.returns.items?.properties?.['date'] === undefined
            ? 'it does not return a list of days'
            : undefined;
  if (fault !== undefined) out.push(error('IR684', `The constraint "${name}" takes its days from the call "${wanted}", but ${fault}.`, `${where}.days`, 'Name a reading call with no required input that returns a list of { "date", "to", "reason" }, or list the days in "days".'));
}

function checkDeclared(definition: Definition, out: Problem[]): void {
  for (const owner of Object.values(definition.owners)) {
    for (const [name, constraint] of Object.entries(owner.constraints ?? {})) {
      const where = `${owner.file}: constraints.${name}`;
      const card = ruleOf(constraint);
      if (card === undefined) {
        const rule = isRecord(constraint) ? constraint['rule'] : undefined;
        const close = typeof rule === 'string' ? closestIn(definition, rule, CONSTRAINT_RULES, 1) : [];
        out.push(error('IR679', `The constraint "${name}" names ${rule === undefined ? 'no rule' : `the rule ${JSON.stringify(rule)}`}, which is not on the list.`, `${where}.rule`, `${close.length > 0 ? `Use "${close[0]}", or one` : 'Use one'} of ${quoteList(Object.keys(CONSTRAINT_RULES))}. A site adds no rule code of its own.`));
        continue;
      }
      const given = Object.keys(constraint).filter(key => key !== 'rule');
      const optional = Object.entries(card.optional ?? {}).filter(([arg]) => Object.hasOwn(constraint, arg));
      const wrong = [...given.filter(key => !Object.hasOwn(card.takes, key) && !Object.hasOwn(card.optional ?? {}, key)), ...[...Object.entries(card.takes), ...optional].flatMap(([arg, kind]) => (ARG_FITS[kind](ownValue(constraint, arg)) ? [] : [arg]))];
      if (wrong.length > 0) out.push(error('IR679', `The constraint "${name}" does not give the rule "${constraint.rule}" what it takes: ${quoteList(wrong)}.`, where, `"${constraint.rule}" ${listed(card)}. Give ${card.optional === undefined ? 'exactly that' : `that, and if wanted ${quoteList(Object.keys(card.optional))},`} beside "rule".`));
      else checkDaysCall(definition, name, constraint, where, out);
    }
  }
}

/** The kinds of value a shape may hold, as the rules name them. A shape that says nothing may hold any. */
function kindsOf(schema: Schema): readonly RuleFit[] {
  const type = schema.type ?? (schema.enum === undefined ? undefined : typeof schema.enum[0]);
  if (type === undefined) return ['text', 'number', 'yes or no', 'list', 'day'];
  if (type === 'string') return ['text', 'day'];
  if (type === 'number' || type === 'integer') return ['number'];
  if (type === 'boolean') return ['yes or no'];
  return type === 'array' ? ['list'] : [];
}

/** Whether a constraint can be on a value of this shape. A bound that is a number asks for a number, and one that is a day for a day. */
function fitsShape(constraint: Constraint, card: RuleCard, schema: Schema): boolean {
  const kinds = kindsOf(schema);
  const bound = Object.entries(card.takes).find(([, kind]) => kind === 'bound')?.[0];
  if (bound !== undefined) return kinds.includes(isDay(ownValue(constraint, bound)) ? 'day' : 'number');
  return card.fits.some(fit => kinds.includes(fit));
}

/** The inputs of an action: what it takes, and what its call takes. */
function inputsOf(definition: Definition, action: Action): Readonly<Record<string, Schema>> {
  const call = action.call === undefined ? undefined : ownValue(definition.contract.calls, action.call);
  return { ...call?.takes?.properties, ...action.takes?.properties };
}

const NAMES_FIX = 'Write "must" as { "<input>": ["<constraint>"] }, such as { "email": ["signup.need-email"] }.';

/** An action or a slice that says what its values must be, and the shapes of those values by name. */
interface Held {
  readonly kind: 'action' | 'slice';
  readonly name: string;
  readonly must: unknown;
  readonly where: string;
  readonly values: Readonly<Record<string, Schema>>;
}

function checkMusts(definition: Definition, out: Problem[]): void {
  for (const [name, action] of Object.entries(definition.contract.actions)) {
    if (action.must === undefined) continue;
    // With a call the contract lacks, its inputs are not known. IR605 says so, and one mistake gets one problem.
    if (action.call !== undefined && ownValue(definition.contract.calls, action.call) === undefined) continue;
    const where = `${ownerOf(definition, 'actions', name)?.file ?? 'contract/actions.json'}: actions.${name}.must`;
    checkMust(definition, { kind: 'action', name, must: action.must, where, values: inputsOf(definition, action) }, out);
  }
  for (const [name, slice] of Object.entries(definition.contract.state)) {
    if (slice.must === undefined) continue;
    const file = ownerOf(definition, 'slices', name)?.file ?? 'contract/state.json';
    const values = slice.shape.properties ?? {};
    const sound = checkMust(definition, { kind: 'slice', name, must: slice.must, where: `${file}: slices.${name}.must`, values }, out);
    for (const [field, constraint, wanted] of sound) {
      const initial = isRecord(slice.initial) ? ownValue(slice.initial, field) : undefined;
      // An empty start is how a form begins, so a rule it does not meet yet says nothing wrong. It is always taken at run time.
      // Whether a day has passed depends on when the check runs, so a start is not held to it.
      if (nothing(initial) || constraint.rule === 'not-past' || ruleHolds(constraint.rule, initial, constraint, {})) continue;
      out.push(error('IR682', `The shared state "${name}" starts with "${field}" as ${JSON.stringify(initial) ?? 'nothing'}, which does not meet "${wanted}".`, `${file}: slices.${name}.initial.${field}`, 'Start it with a value that meets the rule, or take the rule off the slice and put it on the action that writes it.'));
    }
  }
}

/** Checks one `must`, and gives each constraint of it that is in order, with the value it is on. */
function checkMust(definition: Definition, held: Held, out: Problem[]): (readonly [string, Constraint, string])[] {
  const declared = definition.contract.constraints ?? {};
  const { kind, name, must, where, values } = held;
  const value = kind === 'action' ? 'input' : 'field';
  const whose = kind === 'action' ? `The action "${name}"` : `The shared state "${name}"`;
  const sound: (readonly [string, Constraint, string])[] = [];
  if (!isRecord(must)) {
    out.push(error('IR678', `${whose} has a "must" that is not a map of its ${value}s.`, where, NAMES_FIX));
    return sound;
  }
  for (const [input, names] of Object.entries(must)) {
    const at = `${where}.${input}`;
    if (!Array.isArray(names) || !names.every(item => typeof item === 'string')) {
      out.push(error('IR678', `${whose} says what "${input}" must be with something that is not a list of constraint names.`, at, NAMES_FIX));
      continue;
    }
    // What a rule reads of a file input is the list of the files chosen, also for a field no call takes.
    const files = kind === 'action' && (isFileShape(ownValue(values, input)) || (names as readonly string[]).some(wanted => ruleOf(ownValue(declared, wanted))?.fits.includes('file') === true));
    const schema: Schema | undefined = files ? { type: 'array' } : ownValue(values, input);
    if (schema === undefined) {
      const all = Object.keys(values);
      const fix = all.length > 0 ? `Use one of its ${value}s: ${quoteList(all)}.` : kind === 'action' ? 'Give the action a "takes" with its inputs, or a call that takes them.' : 'Give the slice a shape with named fields.';
      out.push(error('IR678', `${whose} says what "${input}" must be, but it ${kind === 'action' ? 'takes and sends no input' : 'has no field'} of that name.`, at, fix));
      continue;
    }
    for (const wanted of names as readonly string[]) {
      const constraint = ownValue(declared, wanted);
      if (constraint === undefined) {
        const close = closestIn(definition, wanted, declared, 3);
        out.push(error('IR677', `${whose} says "${input}" must be "${wanted}", but no constraint has that name.`, at, close.length > 0 ? `Use a constraint that exists. The closest are ${quoteList(close)}.` : `Name it in the owner's file, such as "constraints": { "${wanted}": { "rule": "required" } }.`));
        continue;
      }
      const card = ruleOf(constraint);
      if (card === undefined) continue;
      if ((constraint.rule === 'matches' || constraint['from'] !== undefined) && kind === 'slice') {
        out.push(error('IR681', `${whose} uses "${wanted}" (${constraint.rule}), which reads a second field, but two fields of a slice could never be changed one at a time.`, at, 'Put "matches" on the action that writes them, on one of its inputs.'));
        continue;
      }
      if (!(files && card.fits.includes('file')) && !fitsShape(constraint, card, schema)) {
        out.push(error('IR680', `The constraint "${wanted}" uses "${constraint.rule}", which does not fit the ${value} "${input}" of "${name}", ${schema.type === undefined ? 'a value' : `a value of type "${schema.type}"`}.`, at, `"${constraint.rule}" fits ${quoteList(card.fits)}. Use a rule that fits this ${value}, or take the constraint off it.`));
        continue;
      }
      const names = constraint.rule === 'matches' ? constraint['field'] : constraint.rule === 'open-day' ? constraint['from'] : undefined;
      if (names !== undefined) {
        const other = names;
        if (typeof other === 'string' && (other === input || ownValue(values, other) === undefined)) {
          const others = Object.keys(values).filter(one => one !== input);
          out.push(error('IR681', `The constraint "${wanted}" reads the input "${other}" beside "${input}", which is ${other === input ? 'the same input' : `not an input of "${name}"`}.`, at, others.length > 0 ? `Name another input of the same action: ${quoteList(others)}.` : 'Give the action a second input to read.'));
          continue;
        }
      }
      sound.push([input, constraint, wanted]);
    }
  }
  return sound;
}

function blanksIn(word: unknown): string[] {
  const texts = typeof word === 'string' ? [word] : isRecord(word) ? Object.values(word) : [];
  return [...new Set(texts.flatMap(text => (typeof text === 'string' ? [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1] ?? '') : [])))];
}

/** Each constraint in use has words, and they ask only for what the rule gives. Other languages follow by IR210 and IR213. */
function checkWords(definition: Definition, out: Problem[]): void {
  const language = definition.manifest.defaultLanguage;
  const words = ownValue(definition.words, language) ?? {};
  const file = `words/${language}.json`;
  const said = new Set<string>();
  for (const { name, constraint } of inUse(definition)) {
    const card = ruleOf(constraint) as RuleCard;
    const [own = '', shared = ''] = constraintWordKeys(name, constraint.rule);
    const has = [own, shared].filter(key => ownValue(words, key) !== undefined);
    if (has.length === 0) {
      out.push(error('IR226', `The constraint "${name}" has no words to say when it is not met: neither "${own}" nor "${shared}" is in "${language}".`, `${file}: ${shared}`, `Add "${shared}" for every use of the rule, or "${own}" for this one, to the words of every language.`));
      continue;
    }
    // The word a reader is told: its own, or the rule's. An input's name is not words, so it fills no blank.
    const key = has[0] as string;
    if (said.has(`${key} ${constraint.rule}`)) continue;
    said.add(`${key} ${constraint.rule}`);
    const fills = Object.entries(card.takes).filter(([, kind]) => kind === 'length' || kind === 'bound' || kind === 'bytes').map(([arg]) => arg);
    const unknown = blanksIn(ownValue(words, key)).filter(blank => !fills.includes(blank));
    if (unknown.length > 0) {
      out.push(error('IR227', `The word "${key}" has ${quoteList(unknown.map(blank => `{${blank}}`))}, which the rule "${constraint.rule}" does not fill.`, `${file}: ${key}`, fills.length > 0 ? `Use only ${quoteList(fills.map(arg => `{${arg}}`))}.` : 'Take the blank out: this rule has nothing to put in one.'));
    }
  }
}

/** A field's own rule setting, the rule it is the same thing as, and that rule's argument. */
const SAME = [
  ['minlength', 'min-length', 'length'],
  ['maxlength', 'max-length', 'length'],
  ['min', 'at-least', 'min'],
  ['max', 'at-most', 'max'],
] as const;

/** The boxes the layer reads a press's fields from. */
const SCOPES: readonly string[] = ['form', 'card'];

/** A field's own setting and the rule on the action it is sent with should say the same, since both are checked. */
function checkFields(definition: Definition, out: Problem[]): void {
  if (Object.keys(definition.contract.constraints ?? {}).length === 0) return;
  const said = new Set<string>();
  for (const card of allCards(definition)) checkCardFields(definition, card, said, out);
}

function checkCardFields(definition: Definition, card: Card, said: Set<string>, out: Problem[]): void {
  const parents = new Map<CompositionNode, CompositionNode | undefined>();
  const places = new Map<CompositionNode, string>();
  walkCard(definition, card, visit => {
    parents.set(visit.node, visit.parent?.node);
    places.set(visit.node, visit.where);
  });
  const within = (node: CompositionNode, box: CompositionNode | undefined): boolean => {
    for (let at: CompositionNode | undefined = node; ; at = parents.get(at)) {
      if (at === box) return true;
      if (at === undefined) return false;
    }
  };
  /** Whether a field is joined to this form from outside it (`join-form`), by itself or by a part round it. */
  const joins = (node: CompositionNode, box: CompositionNode | undefined): boolean => {
    if (box?.use !== 'form' || typeof box.props?.['name'] !== 'string') return false;
    for (let at: CompositionNode | undefined = node; at !== undefined; at = parents.get(at)) {
      if (at.behaviours?.some(one => one.use === 'join-form' && one.with?.['form'] === box.props?.['name']) === true) return true;
    }
    return false;
  };
  for (const node of parents.keys()) {
    const refs = Object.values(node.on ?? {}).flat().filter(isActionRef);
    if (refs.length === 0) continue;
    let box: CompositionNode | undefined = node;
    while (box !== undefined && !SCOPES.includes(box.use ?? '')) box = parents.get(box);
    for (const ref of refs) {
      const action = ownValue(definition.contract.actions, ref.action);
      if (!isRecord(action?.must)) continue;
      for (const [field, where] of places) {
        const name = field.props?.['name'];
        if (typeof name !== 'string' || !(within(field, box) || joins(field, box))) continue;
        const names = ownValue(action.must, name);
        for (const wanted of Array.isArray(names) ? names : []) {
          const constraint = ownValue(definition.contract.constraints, wanted);
          if (constraint === undefined) continue;
          for (const [setting, rule, arg] of SAME) {
            const own = field.props?.[setting];
            if (constraint.rule !== rule || (typeof own !== 'number' && typeof own !== 'string') || own === constraint[arg]) continue;
            warn(`"${setting}" set to ${JSON.stringify(own)}`, `${where}.props.${setting}`, wanted, rule, `Set "${setting}" to ${JSON.stringify(constraint[arg])}, or take it off the field.`);
          }
          if (field.props?.['digits'] === true && (constraint.rule === 'email' || constraint.rule === 'url')) warn('"digits"', `${where}.props.digits`, wanted, constraint.rule, 'Take "digits" off the field, or the constraint off the action.');
        }
      }
      function warn(has: string, at: string, wanted: string, rule: string, fix: string): void {
        const key = `${at} ${wanted}`;
        if (said.has(key)) return;
        said.add(key);
        out.push(warning('IR683', `A field on "${card.name}" has ${has}, and "${ref.action}" holds it to "${wanted}" (${rule}). Both are checked, so the stricter one wins.`, at, fix));
      }
    }
  }
}
