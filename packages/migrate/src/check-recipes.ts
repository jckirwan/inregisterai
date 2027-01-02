/**
 * Holds a recipes folder to what the swap and the to-do list read, so a match that would be ignored in silence says why.
 * With the cards of a release or a definition, each rule is also held to what its blocks take.
 */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { loadDefinition, parseScreenSteps } from '../../definition/src/index.ts';
import type { Definition, Schema } from '../../definition/src/index.ts';
import { libraryFolder, ProjectError } from './project.ts';
import { isCode, readMatch, readRecipeFolders } from './recipe-matches.ts';
import type { RecipeMatch } from './recipe-matches.ts';
import { isRecord } from './swap-rule.ts';
import type { SwapRule } from './swap-rule.ts';

/** What one atom takes: its settings, its words and its events, by the lower-case name of each. */
export interface BlockTakes {
  readonly settings: ReadonlyMap<string, Schema>;
  readonly words: ReadonlySet<string>;
  readonly events: ReadonlySet<string>;
}
export type Blocks = ReadonlyMap<string, BlockTakes>;

export interface RecipeProblem {
  /** The recipe's folder, from the recipes folder. */
  readonly recipe: string;
  /** The match, by its place and what it names. Left out when the whole recipe is at fault. */
  readonly match?: string;
  readonly why: string;
}

export interface RecipesChecked {
  readonly recipes: number;
  readonly matches: number;
  /** The matches with a rule that `migrate swap` reads. */
  readonly rules: number;
  readonly problems: readonly RecipeProblem[];
}

/** Attributes every block takes. */
const EVERYWHERE = /^(?:id|slot|key|lang|dir|print|(?:aria|data)-[a-z-]+)$/;
/** One prop, or one prop of a part, such as `size`, `size=small`, `DialogContent.size` or `Tabs.List.variant=plain`. */
const ONE_PROP = /^(?:[A-Z][A-Za-z0-9_]*\.)*[A-Za-z][\w-]*(?:=[\w.-]+)?$/;

/** The atoms of a release's library folder, or of a definition such as this repository's `definition/`. */
export function readBlocks(path: string): Blocks {
  const given = resolve(path);
  let definition: Definition;
  if (existsSync(join(given, 'inregister.json'))) definition = loadDefinition(given);
  else {
    const library = libraryFolder(given);
    // A released library is read as a definition built on it is, so its cards are read in one way.
    const scratch = mkdtempSync(join(tmpdir(), 'inregister-recipes-'));
    try {
      writeFileSync(join(scratch, 'inregister.json'), JSON.stringify({ name: 'Recipes', brands: [], defaultBrand: '', languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library }));
      definition = loadDefinition(scratch);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
  const lower = (names: readonly string[]): Set<string> => new Set(names.map(name => name.toLowerCase()));
  const blocks = new Map(
    Object.values(definition.entries)
      .filter(card => card.kind === 'coded')
      .map(card => [`ir-${card.name}`, { settings: new Map(Object.entries(card.props?.properties ?? {}).map(([name, schema]) => [name.toLowerCase(), schema])), words: lower(Object.keys(card.text ?? {})), events: lower(Object.keys(card.events ?? {})) }] as const),
  );
  if (blocks.size === 0) throw new ProjectError(`There are no atoms at ${given}.`);
  return blocks;
}

/** Whether a setting can be given this text as an attribute. */
function takes(schema: Schema, value: string): boolean {
  const named = [...(schema.enum ?? []), ...(schema.extra ?? [])].map(String);
  if (named.length > 0) return named.includes(value) || (schema.responsive === true && 'value' in parseScreenSteps(value, named));
  if (schema.type === 'boolean') return value === 'true' || value === 'false';
  if (schema.type === 'number' || schema.type === 'integer') return value.trim() !== '' && Number.isFinite(Number(value));
  return true;
}

/** What a rule writes that its block does not take. */
function ruleProblems(rule: SwapRule, blocks: Blocks, at: string, out: string[] = []): string[] {
  if (rule.leave !== undefined) return out;
  const block = (tag: string, where: string): BlockTakes | undefined => {
    const found = blocks.get(tag);
    if (found === undefined && tag !== 'div') out.push(`${where} is "${tag}", which is no block`);
    return found;
  };
  const attribute = (on: BlockTakes | undefined, tag: string, name: string, values: readonly string[], where: string): void => {
    if (on === undefined || EVERYWHERE.test(name)) return;
    const own = name.toLowerCase();
    const schema = on.settings.get(own);
    if (schema === undefined) {
      if (!on.words.has(own)) out.push(`${where} writes "${name}", which ${tag} does not have`);
      return;
    }
    for (const value of new Set(values)) if (!takes(schema, value)) out.push(`${where} writes ${name}="${value}", a value ${tag} does not have`);
  };
  const fixed = (on: BlockTakes | undefined, tag: string, set: Readonly<Record<string, string>> | undefined, where: string): void => {
    for (const [name, value] of Object.entries(set ?? {})) attribute(on, tag, name, [value], where);
  };
  const own = block(rule.tag, `${at}.tag`);
  if (rule.text !== undefined) attribute(own, rule.tag, rule.text, [], `${at}.text`);
  if (rule.labelledBy !== undefined) attribute(own, rule.tag, rule.labelledBy.to, [], `${at}.labelledBy`);
  for (const name of [...(rule.requires ?? []), ...(rule.fill ?? [])]) attribute(own, rule.tag, name, [], `${at}.${rule.requires?.includes(name) === true ? 'requires' : 'fill'}`);
  fixed(own, rule.tag, rule.set, `${at}.set`);
  for (const [prop, map] of Object.entries(rule.attributes)) {
    const where = `${at}.attributes.${prop}`;
    fixed(own, rule.tag, map.also, `${where}.also`);
    if (map.drop !== undefined) continue;
    if (map.child !== undefined) {
      const child = block(map.child.tag, `${where}.child.tag`);
      fixed(child, map.child.tag, map.child.set, `${where}.child.set`);
      attribute(child, map.child.tag, map.to, [], where);
    } else if (map.handler !== undefined) {
      const event = map.to.slice(2).toLowerCase();
      // The browser's own input event comes from the field inside, and no card names it.
      if (own !== undefined && !(/^on/i.test(map.to) && (own.events.has(event) || (map.handler === 'input' && event === 'input')))) out.push(`${where} writes "${map.to}", and ${rule.tag} has no such event`);
    } else if (map.looks !== undefined) for (const look of Object.values(map.looks)) fixed(own, rule.tag, look, where);
    else attribute(own, rule.tag, map.to, [...Object.values(map.values ?? {}), ...(map.whenAbsent === undefined ? [] : [map.whenAbsent]), ...(map.flag === true ? ['true', 'false'] : [])], where);
  }
  for (const [value, body] of Object.entries(rule.choose?.values ?? {})) ruleProblems(body, blocks, `${at}.choose.values.${value}`, out);
  for (const [name, part] of Object.entries(rule.parts ?? {})) ruleProblems(part, blocks, `${at}.parts.${name}`, out);
  return out;
}

const usesScale = (rule: SwapRule): boolean => [rule, ...Object.values(rule.parts ?? {}), ...Object.values(rule.choose?.values ?? {})].some(one => Object.values(one.attributes).some(map => map.scale !== undefined) || (one !== rule && usesScale(one)));

/** A few words that say which match it is. */
function called(raw: unknown, at: number): string {
  const text = (value: unknown): string[] => (typeof value === 'string' ? [value.length > 60 ? `${value.slice(0, 60)}...` : value] : []);
  const names = isRecord(raw) ? [...text(raw['library']), ...text(raw['component'])].join(' ') : '';
  return `match ${at + 1}${names === '' ? '' : ` (${names})`}`;
}

/** Every recipe of a folder that the tool would ignore, whole or in part, and why. Without `blocks`, what a rule writes is not held to the cards. */
export function checkRecipes(folder: string, blocks?: Blocks): RecipesChecked {
  const recipes = readRecipeFolders(folder);
  const problems: RecipeProblem[] = [];
  const read: RecipeMatch[] = [];
  for (const recipe of recipes) {
    const say = (why: string, match?: string): void => void problems.push({ recipe: recipe.folder, ...(match === undefined ? {} : { match }), why });
    if (recipe.data === undefined) {
      say(`The recipe is ignored: ${recipe.why}.`);
      continue;
    }
    if (recipe.note !== undefined) say(recipe.note);
    if (isCode(recipe)) continue;
    const named = recipe.data['name'];
    if (named !== undefined && named !== recipe.name) say('Its "name" is not plain, so its folder\'s name is used.');
    const matches = recipe.data['matches'];
    if (matches === undefined) continue;
    if (!Array.isArray(matches)) {
      say('Its "matches" is not a list, so it matches nothing.');
      continue;
    }
    matches.forEach((raw: unknown, at) => {
      const name = called(raw, at);
      const one = readMatch(recipe, raw);
      if ('why' in one) say(`The match is ignored: ${one.why}.`, name);
      else {
        read.push(one.match);
        if (one.refused !== undefined) say(`The swap rule is ignored: ${one.refused}.`, name);
        const rule = one.match.swap;
        if (rule !== undefined && one.match.library !== 'mui' && usesScale(rule)) say('The swap rule has a "scale", which reads the site\'s MUI theme, so a use with that prop always stays.', name);
        if (rule !== undefined && blocks !== undefined) for (const why of ruleProblems(rule, blocks, 'swap')) say(`${why}.`, name);
      }
      if (!isRecord(raw)) return;
      for (const field of ['props', 'events'] as const) {
        if (raw[field] === undefined) continue;
        if (!isRecord(raw[field])) say(`"${field}" is not an object.`, name);
        else for (const key of Object.keys(raw[field])) if (!ONE_PROP.test(key)) say(`"${field}" has the key ${JSON.stringify(key.slice(0, 120))}, which is not one prop, as prop, prop=value or Part.prop. Put what is not one prop under "other".`, name);
      }
    });
  }
  return { recipes: recipes.length, matches: read.length, rules: read.filter(match => match.swap !== undefined).length, problems };
}
