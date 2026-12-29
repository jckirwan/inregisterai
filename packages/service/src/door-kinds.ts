/**
 * Scale steps, APIs and maps as parts of a change, and how `find` and `get` show them and the brands (#383, record 0127).
 * The door's own rules are here: what a part may hold, so nothing is dropped or walked blind. Everything else is the check's.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONSTRAINT_RULES, SIDE_NAMES, SIDE_WORDS, ownValue, print, sideFile, sideOf, stepSetting, writtenSettings } from '@inregister/definition';
import type { Definition, Floor, Scale, ScaleFile } from '@inregister/definition';
import type { Problem } from '../../check/src/index.ts';
import type { Got } from './registry.ts';

const SIDE_READERS = { dark: 'wants dark', 'more-contrast': 'asks for more contrast', 'dark.more-contrast': 'wants dark and asks for more contrast' } as const;

/** New steps for one scale the definition has, and where they go, as `brands/scales.json` writes it. */
export interface ScaleSteps {
  readonly steps: readonly (string | number)[];
  readonly after?: Readonly<Record<string, string | number>>;
  readonly before?: Readonly<Record<string, string | number>>;
}

/** The most steps the door grows a scale to. Only the maintainer may take one out (0135), so a writer must not add without end. */
export const MAX_SCALE_STEPS = 64;
const STEP_NAME = /^[a-z0-9][a-z0-9-]{0,31}$/;
const CARD_NAME = /^[A-Za-z][A-Za-z0-9._-]{0,63}$/;
const API_FIELDS = ['purpose', 'base', 'headers', 'session'];
const MAP_FIELDS = ['purpose', 'from', 'shape'];

const refusal = (message: string, where: string, fix?: string): Problem => ({ code: 'IR900', severity: 'error', message, where, ...(fix === undefined ? {} : { fix }) });
const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isStep = (value: unknown): boolean => (typeof value === 'string' || typeof value === 'number') && STEP_NAME.test(String(value));

/** What stops the new scale steps of a change from being laid over the definition. */
export function scaleStepProblems(given: unknown, before: Definition): Problem[] {
  if (given === undefined) return [];
  if (!isObject(given)) return [refusal('"scales" must be a map of scales.', '(the change): scales', 'Send { "space": { "steps": [9] } }.')];
  const names = Object.keys(before.scales);
  // The counts are held before anything is walked or searched.
  if (Object.keys(given).length > names.length) return [refusal(`This change names more scales than there are, and the door adds no new scales.`, '(the change): scales', `The scales are ${names.join(', ')}.`)];
  const tooMany = (name: string, count: number): Problem => refusal(`This would give "${name}" ${count} steps or places. The most the door grows a scale to is ${MAX_SCALE_STEPS}.`, `brands/scales.json: ${name}`, 'Send fewer, and use a step that is there.');
  return Object.entries(given).flatMap(([name, sent]): Problem[] => {
    const where = `brands/scales.json: ${name}`;
    const scale = ownValue(before.scales, name);
    if (scale === undefined) return [refusal(`There is no scale called "${name}". The door adds steps to a scale that is there, not new scales.`, where, `The scales are ${names.join(', ')}.`)];
    if (!isObject(sent)) return [refusal(`Give the new steps of "${name}". "scales" only adds steps.`, where, `Send { "steps": ["<step>"] }, with the steps to add. The maintainer takes one out with "remove": { "steps": { "${name}": ["<step>"] } }.`)];
    const extra = Object.keys(sent).filter(key => !['steps', 'after', 'before'].includes(key));
    if (extra.length > 0) return [refusal(`The scale "${name}" was sent with ${extra.map(key => `"${key}"`).join(', ')}, which the door does not take. What a scale reads and draws does not change here.`, where, 'Send "steps", and "after" or "before" to say where they go.')];
    const steps = sent['steps'];
    const count = Math.max(Array.isArray(steps) ? scale.steps.length + steps.length : 0, ...[sent['after'], sent['before']].map(one => (isObject(one) ? Object.keys(one).length : 0)));
    if (count > MAX_SCALE_STEPS) return [tooMany(name, count)];
    if (!Array.isArray(steps) || steps.length === 0 || !steps.every(isStep)) return [refusal(`The new steps of "${name}" must be a list of names: lowercase letters, digits and hyphens, at most 32.`, where, 'Send { "steps": ["9"] }.')];
    const places = [sent['after'], sent['before']].filter(one => one !== undefined);
    if (!places.every(one => isObject(one) && Object.entries(one).every(([step, anchor]) => isStep(step) && isStep(anchor)))) return [refusal(`"after" and "before" of "${name}" must say a new step and the step it goes beside.`, where, 'Such as "after": { "9": 8 }.')];
    const have = scale.steps.map(String);
    const taken = steps.map(String).filter((step, index, all) => have.includes(step) || all.indexOf(step) !== index);
    if (taken.length > 0) return [refusal(`The scale "${name}" already has the step ${taken.map(step => `"${step}"`).join(', ')}, or it is sent twice.`, where, `Its steps are ${have.join(', ')}. To change what a step looks like, set its brand setting.`)];
    return [];
  });
}

/**
 * The floors the scales themselves ask of the new steps (IR511) and the definition does not hold yet. The door adds them
 * with the step, so the step is held to the same contrast as the others, and a writer cannot choose a weaker one.
 */
export function newStepFloors(before: Definition, sent: Readonly<Record<string, ScaleSteps>>): Floor[] {
  const out: Floor[] = [];
  for (const [name, { steps }] of Object.entries(sent)) {
    const scale = ownValue(before.scales, name) as Scale;
    for (const step of steps.map(String)) {
      const setting = stepSetting(scale, step);
      for (const need of scale.floors ?? []) {
        if (need.steps !== undefined && !need.steps.includes(step)) continue;
        const text = (need.text ?? '{setting}').replaceAll('{setting}', () => setting);
        const on = need.on.replaceAll('{setting}', () => setting);
        if ([...before.floors, ...out].some(floor => floor.text === text && floor.on === on && floor.min >= need.min)) continue;
        out.push({ text, on, min: need.min, kind: need.min >= 4.5 ? 'text' : 'non-text', why: `The step "${step}" of the scale "${name}" must be seen on what it sits on.` } as Floor);
      }
    }
  }
  return out;
}

/**
 * The definition's own `brands/scales.json` with the new steps in it. A file that holds a whole scale gets its new list of
 * steps. Over a library, it holds only the steps the site adds, and where they go.
 */
export function scalesFile(root: string, before: Definition, candidate: Definition, sent: Readonly<Record<string, ScaleSteps>>): string {
  const path = join(root, 'brands', 'scales.json');
  const file = (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}) as Partial<ScaleFile>;
  const scales: Record<string, unknown> = { ...file.scales };
  for (const [name, { steps, after, before: ahead }] of Object.entries(sent)) {
    const held = ownValue(file.scales, name);
    const whole = held?.reads !== undefined;
    // The product's own definition keeps the order in the list itself.
    const listed = whole && before.manifest.library === undefined;
    scales[name] = {
      ...held,
      steps: whole ? (ownValue(candidate.scales, name) as Scale).steps : [...(held?.steps ?? []), ...steps],
      ...(listed || (after === undefined && held?.after === undefined) ? {} : { after: { ...held?.after, ...after } }),
      ...(listed || (ahead === undefined && held?.before === undefined) ? {} : { before: { ...held?.before, ...ahead } }),
    };
  }
  return print({ ...file, scales });
}

/** What stops the APIs and maps of a change from being read: the check holds the rest (IR633 to IR657). */
export function apiMapProblems(apis: unknown, maps: unknown): Problem[] {
  const out: Problem[] = [];
  for (const [part, given, fields, needed, example] of [
    ['apis', apis, API_FIELDS, ['purpose'], '{ "cms": { "purpose": "The content service.", "base": { "$setting": "cms.url" } } }'],
    ['maps', maps, MAP_FIELDS, ['purpose', 'from'], '{ "post-cards": { "purpose": "Posts as cards.", "from": "cms.posts", "shape": [{ "title": "string" }] } }'],
  ] as const) {
    if (given === undefined) continue;
    const fix = `Send "${part}" as ${example}, or null to take one out.`;
    if (!isObject(given)) {
      out.push(refusal(`"${part}" must be a map by name.`, `(the change): ${part}`, fix));
      continue;
    }
    for (const [name, card] of Object.entries(given)) {
      const where = `contract/${part}.json: ${name}`;
      if (card === null) continue;
      if (!CARD_NAME.test(name) || name in {}) out.push(refusal(`"${name}" cannot be a name in ${part}.`, where, 'Use letters, digits, dots and hyphens, starting with a letter.'));
      else if (!isObject(card)) out.push(refusal(`"${name}" is not a card.`, where, fix));
      else {
        const extra = Object.keys(card).filter(key => !(fields as readonly string[]).includes(key));
        const missing = [...needed.filter(key => typeof card[key] !== 'string' || card[key] === ''), ...(part === 'maps' && card['shape'] === undefined ? ['shape'] : [])];
        if (extra.length > 0) out.push(refusal(`"${name}" has ${extra.map(key => `"${key}"`).join(', ')}, which ${part} do not take.`, where, `It takes ${fields.join(', ')}.`));
        if (missing.length > 0) out.push(refusal(`"${name}" needs ${missing.map(key => `"${key}"`).join(', ')}.`, where, fix));
      }
    }
  }
  return out;
}

const firstSentence = (text: unknown): string => (typeof text === 'string' ? (text.split(/(?<=\.)\s/)[0] ?? '') : '');

/** What a region is called in English, for the reader of an answer. */
const regionName = (id: string): string => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(id) ?? id;
  } catch {
    // A file changed by hand may hold a code the platform cannot read. The check says so (IR228).
    return id;
  }
};

/** The brands, regions, scales, APIs and maps with exactly this name, as `get` gives them. */
export function kindsNamed(definition: Definition, name: string): Got[] {
  const out: Got[] = [];
  const locked = false;
  if (definition.manifest.brands.includes(name)) {
    const main = definition.manifest.defaultBrand;
    const note = `A brand${name === main ? ', the default one' : ''}: "${definition.manifest.brandNames[name] ?? name}". These are the settings its file writes. Change one with register { "brands": { "${name}": { "--setting": "value" } } }. A new brand is sent with every setting the default brand "${main}" sets.`;
    out.push({ name, file: `brands/${name}.css`, locked, note, card: writtenSettings(ownValue(definition.brands, name) ?? {}, ownValue(definition.filled, name)) });
    for (const side of SIDE_NAMES) {
      const differs = sideOf(definition, name, side);
      if (differs !== undefined) out.push({ name, file: sideFile(name, side), locked, note: `The ${SIDE_WORDS[side]} of brand "${name}": only what differs when the reader ${SIDE_READERS[side]}. Change it with register { "${side}": { "${name}": { "--setting": "value" } } }, and null takes a setting out.`, card: differs });
    }
  }
  if (definition.manifest.regions?.includes(name) === true) {
    const standard = name === definition.manifest.defaultRegion;
    out.push({ name, file: 'inregister.json: regions', locked, note: `A region${standard ? ', the default one: a page given no region is written for it' : ''}. Dates, money and numbers are written for the region a page is given. Give it to a page with <ir-page region="${name}">. It is the reader's or the page's, never a brand's.${standard ? '' : ` Make it the default with register { "defaultRegion": "${name}" }.`}`, card: { region: name, name: regionName(name) } });
  }
  const scale = ownValue(definition.scales, name);
  if (scale !== undefined) {
    const { css: _css, ...card } = scale;
    const note = `A scale: a block setting written "scale:${name}" takes one of its steps. Add a step with register { "scales": { "${name}": { "steps": ["<step>"] } } } and, in the same change, the brand setting it reads in every brand (or in "shared").`;
    out.push({ name, file: `brands/scales.json: ${name}`, locked, note, card });
  }
  const api = ownValue(definition.contract.apis, name);
  if (api !== undefined) out.push({ name, file: `contract/apis.json: ${name}`, locked, note: `An API besides the app's own backend. A call goes to it with "backend": { "method": "GET", "path": "/...", "api": "${name}" }.`, card: api });
  const map = ownValue(definition.contract.maps, name);
  const rule = ownValue(CONSTRAINT_RULES, name);
  if (rule !== undefined) out.push({ name, file: `constraint rule: ${name}`, locked: true, note: `A rule a constraint can name (0125). A state owner writes "constraints": { "<owner>.<name>": { "rule": "${name}" } } with the arguments in "takes", and any in "optional" it wants, and an action says "must": { "<input>": ["<owner>.<name>"] }. Its words are "constraint.<owner>.<name>", or "constraint.${name}" for every use.`, card: rule });
  const constraint = ownValue(definition.contract.constraints, name);
  if (constraint !== undefined) {
    const owner = Object.values(definition.owners).find(one => Object.hasOwn(one.constraints ?? {}, name));
    out.push({ name, file: `${owner?.file ?? 'state'}: constraints.${name}`, locked, note: `A constraint of the owner "${owner?.name ?? ''}". Its words are "constraint.${name}", or else "constraint.${constraint.rule}". Change it by registering the owner in "owners".`, card: constraint });
  }
  if (map !== undefined) out.push({ name, file: `contract/maps.json: ${name}`, locked, note: `A map: it turns the answer of "${map.from}" into "shape". A page names it in its "data"; its code is the site's own, registered by this name.`, card: map });
  return out;
}

/** The most lines of one kind a search gives, and the most further names it then lists. */
const MOST_LINES = 8;
const MOST_MORE = 40;

/** What a person types who wants a rule and does not know which: every rule answers it. */
const ANY_RULE = ['validate field', 'validate input', 'field validation', 'form validation'];

/**
 * The brands, regions, scales, APIs and maps a search asks for, as the lines `find` adds. Every word of the search must fit, and one
 * of them must be its name or its kind, so a search for a block is not filled with them.
 */
export function findKinds(definition: Definition, query: string): string {
  const split = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9]+/).filter(word => word !== '');
  const wanted = [...new Set(split(query))];
  if (wanted.length === 0) return '';
  // A question of two words or more may also be one of the things an item is asked for by, whole.
  const meant = wanted.filter(word => !['a', 'an', 'the'].includes(word));
  const askedFor = (asks: readonly string[]): boolean => meant.length > 1 && asks.some(ask => meant.every(word => split(ask).includes(word)));
  const lines = (title: string, kinds: readonly string[], all: readonly { name: string; words: string; line: string; asks?: readonly string[] }[]): string => {
    const found = all.filter(({ name, words, asks }) => {
      if (askedFor(asks ?? [])) return true;
      const own = [name.toLowerCase(), ...split(name), ...kinds];
      const about = new Set([...own, ...split(words)]);
      return wanted.some(word => own.includes(word)) && wanted.every(word => about.has(word));
    });
    if (found.length === 0) return '';
    const more = found.length > MOST_LINES ? `\n- and ${found.length - MOST_LINES} more: ${found.slice(MOST_LINES, MOST_LINES + MOST_MORE).map(one => one.name).join(', ')}${found.length > MOST_LINES + MOST_MORE ? ', and others. Search by name' : ''}` : '';
    return `\n\n${title} (read with get):\n${found.slice(0, MOST_LINES).map(one => `- ${one.line}`).join('\n')}${more}`;
  };
  const { manifest, scales, contract } = definition;
  return [
    lines('Rules a constraint can name', ['constraint', 'constraints', 'rule', 'rules', 'validation'], Object.entries(CONSTRAINT_RULES).map(([name, card]) => ({ name, words: card.purpose, asks: [...card.asks, ...ANY_RULE], line: `${name}: ${card.purpose}` }))),
    lines('Constraints this site named', ['constraint', 'constraints', 'validation'], Object.entries(contract.constraints ?? {}).map(([name, constraint]) => ({ name, words: constraint.rule, line: `${name}: ${constraint.rule}` }))),
    lines('Brands', ['brand', 'brands', 'theme'], manifest.brands.map(id => ({ name: id, words: manifest.brandNames[id] ?? '', line: `${id}: ${manifest.brandNames[id] ?? id}${id === manifest.defaultBrand ? ' (default)' : ''}${SIDE_NAMES.filter(side => sideOf(definition, id, side) !== undefined).map(side => `, has a ${SIDE_WORDS[side]}`).join('')}` }))),
    lines('Scales of named steps', ['scale', 'scales', 'step', 'steps'], Object.entries(scales).map(([name, scale]) => ({ name, words: (scale as { purpose?: string }).purpose ?? '', line: `${name}: ${scale.steps.join(', ')}. ${firstSentence((scale as { purpose?: string }).purpose)}` }))),
    lines('Regions', ['region', 'regions', 'locale', 'country'], (manifest.regions ?? []).map(id => ({ name: id, words: regionName(id), line: `${id}: ${regionName(id)}${id === manifest.defaultRegion ? ' (default)' : ''}` }))),
    lines('APIs', ['api', 'apis', 'backend'], Object.entries(contract.apis ?? {}).map(([name, api]) => ({ name, words: api.purpose ?? '', line: `${name}: ${firstSentence(api.purpose)}` }))),
    lines('Maps from an answer to a shape', ['map', 'maps'], Object.entries(contract.maps ?? {}).map(([name, map]) => ({ name, words: `${map.purpose ?? ''} ${map.from}`, line: `${name}: from ${map.from}. ${firstSentence(map.purpose)}` }))),
  ].join('');
}
