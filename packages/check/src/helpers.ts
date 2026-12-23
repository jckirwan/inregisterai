import { expandItems, HELPER_LIMITS, isStepBind, ownValue, runSteps, sameData, SHIPPED_HELPERS, stepsProblem, validate } from '@inregister/definition';
import type { BlockCard, Definition, Helper, Schema } from '@inregister/definition';
import { operate } from '../../web/src/helpers.ts';
import { spend, TooMuchWork, withWork } from '../../web/src/work.ts';
import productFile from '../../../definition/helpers.json';
import { error, plainIssues, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { isOpen, quietShape, writtenIssues } from './walk.ts';
import type { Scope } from './walk.ts';

/**
 * Named helpers. A structure never holds a formula. It names a helper, and the helper's card says what it does.
 *
 * IR310 a bind's `via` names a helper that does not exist (raised in walk.ts)
 * IR311 what a bind hands a helper does not fit what the helper takes (raised in walk.ts)
 * IR312 a helper has no worked cases, so no platform can prove its version is right
 * IR313 a worked case does not fit the helper's own shapes. A case's value of null stands for a value left out, which every
 *       helper must take, so it is not held to `value` (0069)
 * IR317 a bind passes a helper a value that does not fit the helper's `value` (raised in walk.ts)
 * IR318 a helper the product does not ship that has no steps, or that brings code: nothing would run it (0069, 0084)
 * IR319 a card that reuses a shipped helper's name and differs from the product's own. The product's code runs whatever
 *       the card says, so a different card would have the check trust shapes that are not so (0069)
 * IR320 a helper is asked for a field the items of its list do not have (0074, raised in walk.ts)
 *
 * A site's own helper (0084) is steps, each one of the product's operations:
 *
 * IR322 a step, or what the helper gives, is not written as one, reads something a helper cannot, or gives another shape
 * IR323 a helper reaches itself, straight or through another
 * IR324 a helper, or a bind with helpers inside each other (walk.ts), is over a limit, so it could cost a visitor, or the
 *       registry, too much
 * IR325 a worked case gives another answer than its card says
 * IR326 a site's helper has no dot in its name, so a later release could take it
 * IR327 two of a site's helpers do the same thing under two names
 */
/** A card as the plain data `sameData` compares. */
type Card = Parameters<typeof sameData>[0];

/** The product's own cards, in the long form. They are bundled with the check, so a release holds them to the same cards. */
const PRODUCT = expandItems(productFile as unknown as Readonly<Record<string, Helper>>, 'helpers.json');

/** A group handed to a helper whose value is a list and that takes a group as well (0074). */
const isGroupFor = (helper: Helper, value: unknown): boolean => helper.orGroup === true && typeof value === 'object' && !Array.isArray(value);

export function checkHelpers(definition: Definition): Problem[] {
  const out = problemList();
  // Too many is said on its own: working out each of them is what the limit is there to stop.
  const many = checkOwnSet(definition, out);
  for (const [name, helper] of Object.entries(definition.helpers)) {
    const where = `helpers.json: ${name}`;
    if (!SHIPPED_HELPERS.includes(name)) {
      if (!many) checkOwnHelper(definition, name, helper, where, out);
      continue;
    }
    if (!sameData(helper as unknown as Card, ownValue(PRODUCT, name) as unknown as Card)) {
      out.push(
        error(
          'IR319',
          `The helper "${name}" is one the product ships, but this card differs from the product's own. The product's code runs, not this card, so what the card says would not be so.`,
          where,
          definition.library === undefined
            ? `Put back the product's own card for "${name}", word for word, as the product's definition/helpers.json has it.`
            : `Take "${name}" out of helpers.json, so the card in the release's library is used.`,
        ),
      );
    }
    const cases = Array.isArray(helper.cases) ? helper.cases : [];
    checkCases(name, helper, cases, where, out);
  }
  return out;
}

/** IR312 and IR313: a helper has worked cases, and each fits its shapes. */
function checkCases(name: string, helper: Helper, cases: Helper['cases'], where: string, out: Problem[]): void {
  if (cases.length === 0) {
    out.push(
      error(
        'IR312',
        `The helper "${name}" has no worked cases. Without them no platform can prove its version gives the right answers.`,
        where,
        'Add "cases": a list of { "value", "args", "gives" } examples. Cover each kind of answer at least once.',
      ),
    );
    return;
  }
  cases.forEach((example, index) => {
    const at = `${where}.cases[${index}]`;
    const args = helper.takes === undefined ? [] : validate(example.args ?? {}, helper.takes, 'args');
    const gives = validate(example.gives, helper.returns, 'gives');
    const value = helper.value === undefined || example.value === null || isGroupFor(helper, example.value) ? [] : validate(example.value, helper.value, 'value');
    const issues = [...value, ...args, ...gives];
    if (issues.length === 0) return;
    out.push(error('IR313', `A worked case of the helper "${name}" does not fit the helper's own shapes: ${issues.join('; ')}.`, at, 'Make the case match "value", "takes" and "returns", or correct those shapes.'));
  });
}

const OWN_NAME = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/;
const STEP_NAME = /^[a-z][a-z0-9-]*$/;
const OWN_FIELDS = ['purpose', 'value', 'takes', 'returns', 'steps', 'gives', 'cases'];
const HOW = 'Write "steps", such as { "low": { "@value": "compare", "is": "below", "than": "@args.few" } }, and "gives": "@steps.low". Each step passes a value through one of the product\'s helpers.';
const TOO_MUCH = 'A helper is for small work on what a page already has. Ask a backend for anything larger, with a call.';

const isGroup = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isOwn = (name: string): boolean => !SHIPPED_HELPERS.includes(name);

/** What holds for a site's helpers together: how many there are, and that no two are the same (IR324, IR327). */
function checkOwnSet(definition: Definition, out: Problem[]): boolean {
  const own = Object.entries(definition.helpers).filter(([name, helper]) => isOwn(name));
  if (own.length > HELPER_LIMITS.helpers) {
    out.push(error('IR324', `This definition has ${own.length} helpers of its own. The most is ${HELPER_LIMITS.helpers}.`, 'helpers.json', 'Take out the ones no page uses.'));
    return true;
  }
  const first = new Map<string, string>();
  for (const [name, helper] of own) {
    if (!isGroup(helper) || !isGroup(helper.steps)) continue;
    const does = JSON.stringify([helper.steps, helper.gives]);
    const twin = first.get(does);
    if (twin === undefined) first.set(does, name);
    else out.push(error('IR327', `The helper "${name}" has the same steps as "${twin}", so one thing would have two names.`, `helpers.json: ${name}`, `Use "${twin}", and take "${name}" out.`));
  }
  return false;
}

/** One of a site's own helpers (0084). Each rule is reached only by a card the ones before it can read. */
function checkOwnHelper(definition: Definition, name: string, helper: Helper, where: string, out: Problem[]): void {
  const before = out.length;
  if (!isGroup(helper) || !isGroup(helper.steps) || Object.keys(helper.steps).length === 0) {
    out.push(error('IR318', `The helper "${name}" is not one the product ships and has no steps, so nothing would run it.`, where, `Use find to look for one that does this. If there is none, make "${name.includes('.') ? name : `<your name>.${name}`}" of steps. ${HOW}`));
    return;
  }
  const extra = Object.keys(helper).filter(field => !OWN_FIELDS.includes(field));
  if (extra.length > 0) out.push(error('IR318', `The helper "${name}" has ${quoteList(extra)}, which a helper of your own does not take. It is made of steps, and never of code.`, where, `Take ${quoteList(extra)} out. A helper has ${quoteList(OWN_FIELDS)}.`));
  if (!OWN_NAME.test(name)) out.push(error('IR326', `The helper "${name}" is your own, but its name has no dot, so a later release could ship a helper of that name.`, where, `Name it for what it is about and what it does, in lower case with a dot between, such as "stock.${/^[a-z][a-z0-9-]*$/.test(name) ? name : 'tone'}".`));
  const characters = JSON.stringify(helper).length;
  if (characters > HELPER_LIMITS.characters) out.push(error('IR324', `The card of the helper "${name}" is ${characters} characters. The most is ${HELPER_LIMITS.characters}.`, where, 'Give fewer or smaller worked cases.'));
  const cases = Array.isArray(helper.cases) ? helper.cases : [];
  if (cases.length > HELPER_LIMITS.cases) out.push(error('IR324', `The helper "${name}" has ${cases.length} worked cases. The most is ${HELPER_LIMITS.cases}.`, where, 'Keep one for each kind of answer.'));
  const languages = definition.manifest.languages;
  const strange = cases.find(example => example.language !== undefined && !languages.includes(example.language))?.language;
  if (strange !== undefined) out.push(error('IR313', `A worked case of the helper "${name}" is in ${JSON.stringify(strange)}, which is not one of this definition's languages.`, `${where}.cases`, `Use one of ${quoteList(languages)}, or leave "language" out.`));
  if (out.length > before) return;

  const problem = stepsProblem(name, definition.helpers);
  if (problem?.kind === 'circle') {
    out.push(error('IR323', `The helper "${name}" ${problem.through.includes(name) ? 'reaches itself' : 'uses helpers that reach themselves'}: ${problem.through.map(one => `"${one}"`).join(' uses ')}. It would never end.`, where, 'Make each helper of the product\'s helpers, or of ones that do not use it.'));
    return;
  }
  if (problem !== undefined) {
    const said =
      problem.kind === 'steps'
        ? `has ${problem.is} steps, and the most is ${problem.most}`
        : problem.kind === 'inside'
          ? 'uses one of your own helpers that uses another. One may use another, and that one only the product\'s'
        : problem.kind === 'written'
          ? `comes to more than ${problem.most} operations with the helpers inside it written out`
          : `could give an answer holding ${problem.what === 'typed' || problem.what === 'words' ? 'what its card says' : `"@${problem.what}"`} ${problem.is} times over, and the most is ${problem.most}. Nested, such an answer grows until the page stops`;
    out.push(error('IR324', `The helper "${name}" ${said}.`, where, problem.kind === 'holds' ? 'Read each step once, and put values together once. ' + TOO_MUCH : TOO_MUCH));
    return;
  }

  checkSteps(definition, name, helper, where, out);
  checkCases(name, helper, cases, where, out);
  if (out.length === before) proveCases(definition, name, helper, where, out);
}

/** IR322, and the rules a page's bind is held to (IR302, IR310, IR311, IR317, IR320): each step, and what the helper gives. */
function checkSteps(definition: Definition, name: string, helper: Helper, where: string, out: Problem[]): void {
  if (!isGroup(helper.returns) || (isOpen(helper.returns) && helper.returns.enum === undefined)) {
    out.push(error('IR322', `The helper "${name}" does not say what it gives, so nothing that uses it could be held to a shape.`, `${where}.returns`, 'Give "returns" a shape, such as "number" or "low | enough".'));
    return;
  }
  const takes: Schema = helper.takes ?? { type: 'object', properties: {} };
  const above: Record<string, Schema> = {};
  // Only these three can be read: no page, state, call or local value is in reach, and the message says so.
  const card = { name, level: 'block', kind: 'composition', purpose: '', file: where } as unknown as BlockCard;
  const open: Schema = {};
  const scopeNow = (): Scope => ({ definition, card, loops: { value: helper.value ?? open, args: takes, steps: { type: 'object', properties: { ...above } } } }) as Scope;
  const sound = (value: unknown, at: string): boolean => {
    if (Array.isArray(value)) return value.every((one, index) => sound(one, `${at}[${index}]`));
    if (!isGroup(value)) return true;
    if (Object.hasOwn(value, '$word')) {
      out.push(error('IR322', `The helper "${name}" asks for a shared word, which a helper cannot read.`, at, 'Give a short name here, and pick the word on the page with { "$word": "stock", "select": ... }.'));
      return false;
    }
    if (!isStepBind(value)) return Object.entries(value).every(([key, one]) => sound(one, `${at}.${key}`));
    const head = value.$bind.split('.')[0] ?? '';
    if (!['value', 'args', 'steps'].includes(head)) {
      out.push(error('IR322', `The helper "${name}" reads "@${value.$bind}", but a helper reads only what it is handed.`, at, 'Read "@value", "@args.<name>" or "@steps.<a step above>". Hand anything else over as an arg, where the page uses the helper.'));
      return false;
    }
    if (value.as !== undefined || value.via === 'picture-file') {
      out.push(error('IR322', `The helper "${name}" uses ${value.as === undefined ? '"picture-file", which reads the images registered and not only what it is handed' : 'a formatter, which writes words'}.`, at, 'Do that on the page, with what the helper gives.'));
      return false;
    }
    return Object.entries(value.args ?? {}).every(([arg, one]) => sound(one, `${at}.args.${arg}`));
  };
  for (const [step, bind] of Object.entries(helper.steps ?? {})) {
    const at = `${where}.steps.${step}`;
    if (!STEP_NAME.test(step) || !isStepBind(bind) || typeof bind.via !== 'string') {
      out.push(error('IR322', `"${step}" in the helper "${name}" is not a step: a plain name, and one value passed through one helper.`, at, HOW));
      return;
    }
    if (!sound(bind, at)) return;
    // What a step gives is worked out as a page works it out. One nothing is known of is let by, and its cases still prove it.
    const scope = scopeNow();
    writtenIssues(scope, bind, open, step, at, out);
    above[step] = quietShape(scope, bind) ?? open;
  }
  if (helper.gives === undefined) {
    out.push(error('IR322', `The helper "${name}" has steps but does not say which one it gives.`, `${where}.gives`, `Add "gives": "@steps.${Object.keys(helper.steps ?? {}).at(-1) ?? ''}".`));
    return;
  }
  if (!sound(helper.gives, `${where}.gives`)) return;
  const issues = writtenIssues(scopeNow(), helper.gives, helper.returns, 'gives', `${where}.gives`, out);
  if (issues.length > 0) out.push(error('IR322', `What the helper "${name}" gives does not fit its "returns": ${plainIssues(issues)}.`, `${where}.gives`, 'Correct "returns", or give a step that has that shape.'));
}

/** Proofs already made, by everything that decides them, so a change to one page does not work every helper out again. */
const proved = new Map<string, readonly (readonly [number, unknown])[] | 'too much'>();
const MOST_PROVED = 500;

/**
 * IR325: every case is run, by the runner a page uses, and all of one helper's cases share one limit of work (IR324). With the
 * most helpers a definition may have, that is the most a whole registration can ask of the door.
 */
function proveCases(definition: Definition, name: string, helper: Helper, where: string, out: Problem[]): void {
  const inside = Object.entries(definition.helpers).filter(([, one]) => one.steps !== undefined);
  const key = JSON.stringify([name, helper, usesOf(name, Object.fromEntries(inside))]);
  let wrong = proved.get(key);
  if (wrong === undefined) {
    try {
      wrong = withWork(HELPER_LIMITS.work, () => helper.cases.flatMap((example, index) => wrongCase(definition, name, example, index)));
    } catch (problem) {
      if (!(problem instanceof TooMuchWork)) throw problem;
      wrong = 'too much';
    }
    if (proved.size >= MOST_PROVED) proved.clear();
    proved.set(key, wrong);
  }
  if (wrong === 'too much') {
    out.push(error('IR324', `The worked cases of the helper "${name}" are more work than a registration may ask for, so they were stopped.`, `${where}.cases`, 'Give a few small cases, with short lists: one for each kind of answer.'));
    return;
  }
  for (const [index, gave] of wrong) {
    const example = helper.cases[index];
    const short = (value: unknown): string => {
      const text = JSON.stringify(value) ?? 'nothing';
      return text.length > 120 ? `${text.slice(0, 120)}...` : text;
    };
    out.push(error('IR325', `A worked case of the helper "${name}" gives ${short(gave)}, but its card says ${short(example?.gives)}.`, `${where}.cases[${index}]`, 'Correct the steps if the card is right, or the case if the steps are.'));
  }
}

function wrongCase(definition: Definition, name: string, example: Helper['cases'][number], index: number): (readonly [number, unknown])[] {
  let gave: unknown;
  try {
    // `null` stands for a value left out, as it does for the product's own cases.
    gave = runSteps(name, example.value, example.args ?? {}, example.language ?? 'en', definition.helpers, operate, spend);
  } catch (problem) {
    if (problem instanceof TooMuchWork) throw problem;
    gave = null;
  }
  return sameData(gave as Card, example.gives as Card) ? [] : [[index, gave]];
}

/** The cards of the site's helpers this one uses, at any depth. A circle was refused before this runs. */
function usesOf(name: string, own: Readonly<Record<string, Helper>>): Record<string, Helper> {
  const used: Record<string, Helper> = {};
  const look = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    const via = isStepBind(value) ? value.via : undefined;
    const card = via === undefined || Object.hasOwn(used, via) ? undefined : ownValue(own, via);
    if (via !== undefined && card !== undefined) {
      used[via] = card;
      look([card.steps, card.gives]);
    }
    for (const one of Object.values(value)) look(one);
  };
  look([own[name]?.steps, own[name]?.gives]);
  return used;
}
