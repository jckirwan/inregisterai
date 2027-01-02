import { childLists, FORMATS, isBind, isPage, ownValue, parseResponsive } from '@inregister/definition';
import type { CompositionNode, Definition, Schema } from '@inregister/definition';
import { isSitePath } from '@inregister/definition/address';
import { error, problemList, quoteList } from './problem.ts';
import type { Problem } from './problem.ts';
import { feedsFor } from './feeds.ts';
import { valuesAt } from './pictures.ts';
import { changedBy, changingSettings } from './setters.ts';
import { walkCard } from './walk.ts';
import type { Card, Visit } from './walk.ts';
import { closestIn } from './lookup.ts';

/**
 * Formats: a string setting that must name something real.
 *
 * IR114 a setting with the format "route" is given a route no page has
 * IR115 a setting with the format "brand" is given a brand that does not exist
 * IR116 a card gives a setting a format the check does not know, or puts a format on a setting that is not a string
 * IR122 a setting with the format "columns" is given a count of columns that cannot be read
 * IR137 a setting with the format "path" is given something that is not a path on this site
 * IR176 a setting with the format "column-steps" has a word that is not a step of the column scale, such as a bare number
 * IR236 a mark of a slider stands off its line: under `min` or over `max`
 * IR181 a setting with the format "changing" is typed in, or bound to a value nothing on its card or page sets
 * IR124 a count of columns follows a named container that no page or composite names
 *
 * The format "field" (IR117) is checked in fields.ts, because it looks at a whole card at once.
 *
 * Only a value typed straight into a node is looked at. A bound value is not known until the page is drawn.
 */

const routesIn = new WeakMap<Definition, { readonly list: readonly string[]; readonly set: ReadonlySet<string> }>();

function routesOf(definition: Definition): { readonly list: readonly string[]; readonly set: ReadonlySet<string> } {
  const known = routesIn.get(definition);
  if (known !== undefined) return known;
  const list = Object.values(definition.entries)
    .filter(isPage)
    .map(page => page.route);
  const found = { list, set: new Set(list) };
  routesIn.set(definition, found);
  return found;
}

function routeProblem(visit: Visit, used: Card, name: string, value: string, at: string): Problem | undefined {
  const { list: routes, set } = routesOf(visit.definition);
  if (set.has(value)) return undefined;
  const close = closestIn(visit.definition, value, routes);
  // An address the site answers itself has no page to name, and a link to another page would take a person to the wrong place.
  const served = isSitePath(value) && Object.hasOwn(visit.definition.entries, 'outside-link') ? ` If the site serves "${value}" itself, use "outside-link" with "href": "${value}": it takes any address on this site, and the check does not look for a page.` : '';
  const page =
    close.length > 0
      ? `Use the route of a page that exists. The closest ${close.length === 1 ? 'is' : 'are'} ${quoteList(close)}.`
      : routes.length > 0
        ? `Use the route of a page that exists. The routes are ${quoteList(routes)}.`
        : 'Add the page first, then link to its route.';
  return error('IR114', `"${visit.card.name}" gives "${used.name}" the route "${value}" as "${name}", but no page has that route.`, at, `${page}${served}`);
}

function pathProblem(visit: Visit, used: Card, name: string, value: string, at: string): Problem | undefined {
  if (isSitePath(value)) return undefined;
  return error(
    'IR137',
    `"${visit.card.name}" gives "${used.name}" the address "${value}" as "${name}", but it is not a path on this site. An address such as "javascript:", "data:" or "//other.example" would send a person, or run a script, somewhere this site does not own.`,
    at,
    'Use a path that starts with one "/", such as "/results?page=". Words that make an address on another site belong in an outside-link.',
  );
}

function columnStepsProblem(visit: Visit, used: Card, name: string, value: string, at: string): Problem | undefined {
  const steps = visit.definition.scales['column']?.steps ?? [];
  // A grid's columns are fixed, so none of them can be as narrow as what is in it.
  const words = [...(visit.node.props?.['look'] === 'grid' ? ['rest'] : ['fit', 'rest']), 'share', 'share-2', 'share-3', 'share-4', 'share-5', 'share-6'];
  const wrong = value.split(/\s+/).filter(word => word !== '' && !words.includes(word) && !steps.map(String).includes(word));
  if (wrong.length === 0) return undefined;
  return error(
    'IR176',
    `"${visit.card.name}" gives "${used.name}" ${quoteList(wrong)} as "${name}", which ${wrong.length === 1 ? 'is' : 'are'} not ${wrong.length === 1 ? 'a step' : 'steps'} of the column scale.`,
    at,
    `Write each column as one of the steps of the column scale: ${quoteList(steps.map(String))}, separated by spaces. ${words.includes('fit') ? 'A column no wider than what is in it is "fit"' : 'A column of a grid cannot be "fit"'}, one with no width of its own is "rest", and columns that divide the width are "share" to "share-6". A width is a step, never a number.`,
  );
}

function brandProblem(visit: Visit, used: Card, name: string, value: string, at: string): Problem | undefined {
  const brands = visit.definition.manifest.brands;
  if (brands.includes(value)) return undefined;
  return error(
    'IR115',
    `"${visit.card.name}" gives "${used.name}" the brand "${value}" as "${name}", but there is no brand with that name.`,
    at,
    `Use one of ${quoteList(brands)}, or add the brand to inregister.json first.`,
  );
}

/** The most columns a responsive column count may ask for. */
export const MAX_COLUMNS = 6;

const NAMED = new WeakMap<Definition, ReadonlySet<string>>();

/** Every container name a node declares, in any page or composite. */
function containerNames(definition: Definition): ReadonlySet<string> {
  const known = NAMED.get(definition);
  if (known !== undefined) return known;
  const names = new Set<string>();
  const visit = (nodes: readonly CompositionNode[]): void => {
    for (const node of nodes) {
      if (typeof node.container === 'string') names.add(node.container);
      for (const [, children] of childLists(node)) visit(children);
    }
  };
  for (const card of Object.values(definition.entries)) visit(card.composition ?? []);
  NAMED.set(definition, names);
  return names;
}

function columnsProblem(visit: Visit, used: Card, name: string, value: string, at: string): Problem | undefined {
  const read = parseResponsive(value, 1, MAX_COLUMNS);
  if (!('value' in read)) {
    return error(
      'IR122',
      `"${visit.card.name}" gives "${used.name}" the columns "${value}" as "${name}", but ${read.problem}.`,
      at,
      `Write it the way Tailwind does: a number for the smallest width, then a number at each size where it changes, smallest first. Follow the screen with "1 md:2 xl:3", the nearest container with "1 @md:2", or a named container with "1 @3xl/page:2". Each number is from 1 to ${MAX_COLUMNS}.`,
    );
  }
  const { on } = read.value;
  if (on.kind !== 'container' || on.name === undefined || containerNames(visit.definition).has(on.name)) return undefined;
  const names = [...containerNames(visit.definition)];
  return error(
    'IR124',
    `"${visit.card.name}" gives "${used.name}" columns that follow the container "${on.name}", but no page or composite names a container "${on.name}".`,
    at,
    names.length > 0
      ? `Use one of the containers that exist: ${quoteList(names)}. Or mark the node around it with "container": "${on.name}".`
      : `Mark a node around it with "container": "${on.name}", in the page or composite that holds it.`,
  );
}

/** Checks a value typed into a node against the format of the setting it fills. The value already fits the setting's type. */
export function checkLiteralFormat(visit: Visit, used: Card, name: string, value: unknown, wanted: Schema, out: Problem[]): void {
  if (typeof value !== 'string' || wanted.format === undefined) return;
  const at = `${visit.where}.props.${name}`;
  const problem =
    wanted.format === 'route'
      ? routeProblem(visit, used, name, value, at)
      : wanted.format === 'brand'
        ? brandProblem(visit, used, name, value, at)
        : wanted.format === 'path'
          ? pathProblem(visit, used, name, value, at)
          : wanted.format === 'columns'
            ? columnsProblem(visit, used, name, value, at)
            : wanted.format === 'column-steps'
              ? columnStepsProblem(visit, used, name, value, at)
              : undefined;
  if (problem !== undefined) out.push(problem);
}

/** IR236: every mark of a slider is a place on its line. Only numbers typed into the node are known before the page is drawn. */
export function checkMarks(visit: Visit, used: Card, out: Problem[]): void {
  const marks = used.name === 'slider' ? visit.node.props?.['marks'] : undefined;
  if (!Array.isArray(marks)) return;
  const [min, max] = [visit.node.props?.['min'] ?? 0, visit.node.props?.['max'] ?? 100];
  marks.forEach((mark, index) => {
    const value = (mark as { value?: unknown } | null)?.value;
    if (typeof value !== 'number' || ((typeof min !== 'number' || value >= min) && (typeof max !== 'number' || value <= max))) return;
    out.push(error('IR236', `"${visit.card.name}" puts a mark at ${value} on a slider from ${String(min)} to ${String(max)}.`, `${visit.where}.props.marks[${index}]`, 'Put each mark between min and max, or widen them.'));
  });
}

/**
 * A setting a person changes by using the block, such as the month a grid of days shows, must be bound to a value something
 * on the card sets. Typed in, read from content, or kept in a value nothing sets, the block looks whole and its way to change
 * is missing (0086). A composition that takes the value as a setting hands the rule on to whoever gives it.
 */
export function checkChanging(visit: Visit, used: Card, out: Problem[]): void {
  for (const name of changingSettings(visit.definition, used)) {
    const value = visit.node.props?.[name];
    if (value === undefined) continue;
    const path = isBind(value) ? value.$bind : '';
    // A loop's name is read first, so `props`, `local` or `state` under one is the list's item.
    const looped = Object.hasOwn(visit.scope.loops, path.split('.')[0] ?? '');
    if (!looped && path.startsWith('props.')) continue;
    const kept = !looped && /^(?:local|state)\./.test(path);
    if (kept && changes(changedBy(visit.definition, visit.card), path)) continue;
    const set = path.startsWith('state.') ? `Run an action that sets "${path.slice('state.'.length)}"` : `Set "${path}"`;
    out.push(
      error(
        'IR181',
        `"${visit.card.name}" gives "${used.name}" a "${name}" that nothing on ${isPage(visit.card) ? 'the page' : 'the card'} can change, so a person with a pointer or a finger is stuck on it.`,
        `${visit.where}.props.${name}`,
        kept
          ? `${set} from the "on" of buttons beside "${used.name}", or use a block that already joins it to its buttons (search for it with find).`
          : `Use a block that already joins "${used.name}" to its buttons (search for it with find), or bind "${name}" to a local or state value that buttons beside it set.`,
      ),
    );
  }
}

/** Whether one of the changed paths is this one, or holds it. */
function changes(changed: ReadonlySet<string>, path: string): boolean {
  const parts = path.split('.');
  return parts.some((_, index) => index > 0 && changed.has(parts.slice(0, index + 1).join('.')));
}

/**
 * IR122 and IR124 where a card takes a count of columns as plain words and hands them to a setting that reads columns: the
 * words are written at the use of the card, so they are read there.
 */
export function checkHandedColumns(definition: Definition): Problem[] {
  const out = problemList();
  const feedsOf = feedsFor(definition, (block, name) => ownValue(block.props?.properties, name)?.format === 'columns', out);
  for (const card of Object.values(definition.entries)) {
    walkCard(definition, card, visit => {
      const used = visit.node.use === undefined ? undefined : ownValue(definition.entries, visit.node.use);
      if (used === undefined || isPage(used)) return;
      for (const feed of feedsOf(used)) {
        const [name = '', ...rest] = feed.path;
        const wanted = ownValue(used.props?.properties, name);
        // A card setting with the format of its own is read with the card's own settings.
        if (wanted === undefined || (rest.length === 0 && wanted.format === 'columns')) continue;
        for (const found of valuesAt(ownValue(visit.node.props, name), rest)) {
          checkLiteralFormat(visit, used, name, found.value, { type: 'string', format: 'columns' }, out);
        }
      }
    });
  }
  return out;
}

/** Checks that every format on a card's own settings is one the check knows, and sits on a string. */
export function checkCardFormats(card: Card, out: Problem[]): void {
  for (const [name, setting] of Object.entries(card.props?.properties ?? {})) {
    // The file is plain JSON, so the format can be any text, whatever the type says.
    const format: string | undefined = setting.format;
    if (format === undefined) continue;
    const at = `${card.file}: props.${name}`;
    if (!FORMATS.some(known => known === format)) {
      out.push(error('IR116', `The setting "${name}" of "${card.name}" has the format "${format}", which is not a format the check knows.`, at, `Use one of ${quoteList(FORMATS)}, or remove "format".`));
    } else if (format === 'json') {
      // An object that may also be bound to its JSON text, such as an answer that hands over words.
      if (setting.type !== 'object') out.push(error('IR116', `The setting "${name}" of "${card.name}" has the format "json", but it is not an object.`, at, `Give "${name}" the type "object", or remove "format".`));
    } else if (setting.type !== 'string') {
      out.push(error('IR116', `The setting "${name}" of "${card.name}" has the format "${format}", but it is not a string.`, at, `Give "${name}" the type "string", or remove "format".`));
    }
  }
}
