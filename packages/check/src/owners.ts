import { BUDGET_RANGE, DEFAULT_BUDGET, OWNER_FIELDS, WAIT_RANGE, isPage, ownerOfName, planOf, sliceOfPath, usedNames, ownValue } from '@inregister/definition';
import type { Definition, Owner, PageCard } from '@inregister/definition';
import { error, quoteList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { withoutComments } from './registry.ts';
import { allCards } from './walk.ts';
import { closestIn, ownerOf } from './lookup.ts';
import { writtenPaths } from '../../web/src/contract/store.ts';

/**
 * Owners of state (area 6, Contract).
 *
 * IR612 a name in shared state is not plain (see contract.ts; owner names and slice names are held to it here)
 * IR614 one name is provided by two owners
 * IR615 a page activates or warms a name no owner declares
 * IR616 an owner's file names something only the registry may set, such as a tier
 * IR617 `state/tiers.json` names a tier that is not `always`, or an owner that does not exist
 * IR618 a page warms a name it also activates, one whose owner is always active, or one whose owner has no code
 * IR619 a page shows or runs a name whose owner is not always active and is not in its `activates`
 * IR620 an action sets state that belongs to another owner
 * IR623 an owner's `wait`, or a `budget.activates`, is outside its range
 * IR624 a page activates more owners than its budget
 * IR625 the definition still uses `contract/state.json` or `contract/actions.json`
 * IR626 a name an owner publishes does not start with the owner's name
 * IR630 an owner's `code` path is absolute, climbs out of its folder, or is not a script file
 * IR631 an owner's code imports a relative or absolute file, though it stands alone at its own address, or imports what the check cannot read (`import(name)`)
 * IR612, IR614 and IR626 hold a constraint's name as they hold a slice's or an action's (0125)
 * IR627 `runs` names an action that does not exist, one of the same owner, or one that itself has `runs`
 */

const PLAIN_NAME = /^[A-Za-z][A-Za-z0-9]*$/;
const CONSTRAINT_NAME = /^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9-]*)+$/;
const REGISTRY_ONLY = ['tier', 'tiers', 'always', 'eager', 'activate', 'activates', 'warms', 'budget'];

export function checkOwners(definition: Definition, out: Problem[]): void {
  const owners = Object.values(definition.owners);
  checkLegacy(owners, out);
  for (const owner of owners) {
    checkOwnerFile(definition, owner, out);
    checkOwnerNames(owner, out);
  }
  checkOneOwner(owners, out);
  checkTiers(definition, out);
  checkPageNames(definition, out);
  checkPageActivation(definition, out);
  checkOtherState(definition, out);
  checkRuns(definition, out);
}

function checkLegacy(owners: readonly Owner[], out: Problem[]): void {
  for (const owner of owners) {
    if (owner.legacy !== true) continue;
    out.push(
      warning(
        'IR625',
        'The definition still keeps its shared state and actions in contract/state.json and contract/actions.json.',
        owner.file,
        'Move each slice and action into state/<owner>.json, one file for each piece of the app, with every name starting with the owner\'s name.',
      ),
    );
  }
}

/** A code path must stay beside the owner's file, below it, and name a script. */
export function codePathProblem(path: unknown): string | undefined {
  if (typeof path !== 'string' || path === '') return 'is not a file name';
  if (path.startsWith('/') || path.startsWith('\\') || /^[A-Za-z]:/.test(path)) return 'is an absolute path';
  if (path.split(/[\\/]/).includes('..')) return 'climbs out of its folder';
  if (!/\.(?:js|ts|tsx|mjs)$/.test(path)) return 'is not a .js, .ts, .tsx or .mjs file';
  return undefined;
}

/** A file on a path: relative (`./a`, `../a`) or absolute (`/a`, `\\a`, `C:/a`, `file:///a`). A package name or a web address is not. */
function isFilePath(specifier: string): boolean {
  return /^\.{1,2}(?:[\\/]|$)/.test(specifier) || /^[\\/]/.test(specifier) || /^[A-Za-z]:[\\/]/.test(specifier) || /^file:/i.test(specifier);
}

/**
 * What a script imports that is not served beside it: files on a relative or absolute path, from `import x from '...'`,
 * `import '...'`, `export * from '...'`, `import('...')` and `require('...')`; and every `import(...)` or `require(...)`
 * whose name is worked out when it runs, which the check cannot read. Type-only imports leave no trace in the code that
 * is served, so they are not counted.
 */
export function unservedImports(source: string): { files: string[]; unread: string[] } {
  const code = withoutComments(source);
  const files = new Set<string>();
  const unread = new Set<string>();
  const statics = [/\b(?:import|export)\s+(?!type\b)[^;'"`]*?\bfrom\s*(['"])([^'"]*)\1/g, /\bimport\s*(['"])([^'"]*)\1/g];
  for (const pattern of statics) for (const match of code.matchAll(pattern)) if (isFilePath(match[2] ?? '')) files.add(match[2] ?? '');
  // A call: `import(` or `require(`, but not `import.meta` or a method such as `x.require(`.
  for (const match of code.matchAll(/(?<![.\w$])(import|require)\s*\(/g)) {
    const after = code.slice((match.index ?? 0) + match[0].length);
    const literal = /^\s*(?:(['"])([^'"\n]*)\1|`([^`$]*)`)\s*[,)]/.exec(after);
    if (literal !== null) {
      const specifier = literal[2] ?? literal[3] ?? '';
      if (isFilePath(specifier)) files.add(specifier);
      continue;
    }
    const end = after.indexOf(')');
    const inside = (end === -1 ? after : after.slice(0, end)).trim().replace(/\s+/g, ' ');
    unread.add(`${match[1] ?? 'import'}(${inside.length > 40 ? `${inside.slice(0, 40)}...` : inside})`);
  }
  return { files: [...files], unread: [...unread] };
}

/** The relative and absolute files a script imports. Kept for callers that only want the files; see `unservedImports`. */
export function relativeImports(source: string): string[] {
  return unservedImports(source).files;
}

function checkOwnerFile(definition: Definition, owner: Owner, out: Problem[]): void {
  for (const [target, path] of Object.entries(owner.code ?? {})) {
    const problem = codePathProblem(path);
    if (problem !== undefined) {
      out.push(error('IR630', `The owner "${owner.name}" names its ${target} code as ${JSON.stringify(path)}, which ${problem}.`, `${owner.file}: code.${target}`, "Name a script file beside the owner's file or below it, such as \"signup.ts\"."));
    }
  }
  for (const [target, text] of Object.entries(ownValue(definition.ownerSources, owner.name) ?? {})) {
    const { files, unread } = unservedImports(text);
    if (files.length > 0) {
      out.push(error('IR631', `The ${target} code of the owner "${owner.name}" imports ${quoteList(files)}, but it stands alone at its own address and nothing beside it is served.`, `${owner.file}: code.${target}`, 'Take the import out and put what it brings into this file, or import a package by its name.'));
    }
    if (unread.length > 0) {
      out.push(error('IR631', `The ${target} code of the owner "${owner.name}" imports with ${quoteList(unread)}, whose name is only known when it runs, so the check cannot tell what it loads.`, `${owner.file}: code.${target}`, "Import a package by its name, written out in quotes, such as import('zod'). An owner's code may not load files."));
    }
  }
  for (const field of owner.extra) {
    const registryOnly = REGISTRY_ONLY.includes(field);
    out.push(
      error(
        'IR616',
        registryOnly ? `The owner "${owner.name}" sets "${field}", which only the registry may set.` : `The owner "${owner.name}" has a field "${field}", which an owner's file does not have.`,
        `${owner.file}: ${field}`,
        registryOnly
          ? 'Take it out. Tiers are set in state/tiers.json, and a page lists what it activates and warms on its own card.'
          : `${closestIn(definition, field, OWNER_FIELDS, 1).map(near => `Use "${near}" in place of "${field}", or take it out.`)[0] ?? 'Take it out.'} An owner's file has ${quoteList(OWNER_FIELDS)}.`,
      ),
    );
  }
  if (owner.wait !== undefined && (typeof owner.wait !== 'number' || !Number.isFinite(owner.wait) || owner.wait < WAIT_RANGE.min || owner.wait > WAIT_RANGE.max)) {
    out.push(error('IR623', `The owner "${owner.name}" waits ${JSON.stringify(owner.wait)}, which is outside ${WAIT_RANGE.min} to ${WAIT_RANGE.max} milliseconds.`, `${owner.file}: wait`, `Use a number of milliseconds from ${WAIT_RANGE.min} to ${WAIT_RANGE.max}.`));
  }
}

function checkOwnerNames(owner: Owner, out: Problem[]): void {
  if (owner.legacy !== true && !PLAIN_NAME.test(owner.name)) {
    out.push(error('IR612', `The owner name ${JSON.stringify(owner.name)} is not a plain name.`, owner.file, 'Rename the file with letters and digits only, starting with a letter, such as "cart.json".'));
  }
  const slices = Object.keys(owner.slices);
  for (const name of slices) {
    const where = `${owner.file}: slices.${name}`;
    const parts = name.split('.');
    if (parts.length > 2 || !parts.every(part => PLAIN_NAME.test(part))) {
      out.push(error('IR612', `The shared state name ${JSON.stringify(name)} is not a plain name.`, where, 'Rename it with letters and digits only, starting with a letter, and at most one dot, such as "cart" or "cart.draft".'));
    }
    for (const field of Object.keys(ownValue(owner.slices, name)?.shape?.properties ?? {})) {
      if (!PLAIN_NAME.test(field)) out.push(error('IR612', `The field name ${JSON.stringify(field)} in the shared state "${name}" is not a plain name.`, `${where}.${field}`, 'Rename it with letters and digits only, starting with a letter, such as "stepTwo".'));
    }
    if (owner.legacy === true) continue;
    if (name !== owner.name && !name.startsWith(`${owner.name}.`)) {
      out.push(error('IR626', `The owner "${owner.name}" publishes the state "${name}", which does not start with its name.`, where, `Rename it "${owner.name}" or "${owner.name}.<name>".`));
    }
    const [first = '', second] = parts;
    if (second !== undefined && Object.hasOwn(owner.slices, first) && Object.hasOwn(ownValue(owner.slices, first)?.shape?.properties ?? {}, second)) {
      out.push(error('IR626', `The state "${name}" is also the field "${second}" of the state "${first}".`, where, `Rename one of them so a path such as "${name}" can only mean one thing.`));
    }
  }
  for (const name of Object.keys(owner.constraints ?? {})) {
    const where = `${owner.file}: constraints.${name}`;
    if (!CONSTRAINT_NAME.test(name)) out.push(error('IR612', `The constraint name ${JSON.stringify(name)} is not a plain name.`, where, `Rename it "${owner.name}.<name>", with letters, digits and hyphens, such as "${owner.name}.long-password".`));
    else if (owner.legacy !== true && !name.startsWith(`${owner.name}.`)) out.push(error('IR626', `The owner "${owner.name}" publishes the constraint "${name}", which does not start with its name.`, where, `Rename it "${owner.name}.<name>", such as "${owner.name}.long-password".`));
    const around = Object.keys(owner.constraints ?? {}).find(other => name.startsWith(`${other}.`));
    if (around !== undefined) out.push(error('IR626', `The constraint "${name}" is named inside the constraint "${around}".`, where, `Rename one of them, such as "${around}-${name.slice(around.length + 1).replaceAll('.', '-')}", so a path such as "constraint.${around}.min" can only mean one thing.`));
  }
  if (owner.legacy === true) return;
  for (const name of Object.keys(owner.actions)) {
    if (!name.startsWith(`${owner.name}.`)) {
      out.push(error('IR626', `The owner "${owner.name}" publishes the action "${name}", which does not start with its name.`, `${owner.file}: actions.${name}`, `Rename it "${owner.name}.<name>", such as "${owner.name}.add".`));
    }
  }
}

function checkOneOwner(owners: readonly Owner[], out: Problem[]): void {
  const seen = new Map<string, Owner>();
  for (const owner of owners) {
    for (const name of [...Object.keys(owner.slices), ...Object.keys(owner.actions)]) {
      const first = seen.get(name);
      if (first === undefined) {
        seen.set(name, owner);
        continue;
      }
      out.push(error('IR614', `The name "${name}" is provided by two owners: "${first.name}" and "${owner.name}".`, `${owner.file}: ${name}`, `Keep the name in one owner. Rename it in "${owner.name}", or ask for it by name from "${first.name}".`));
    }
  }
  // Constraints are named apart from slices and actions: a `must` asks for one by its own name.
  const constraints = new Map<string, Owner>();
  for (const owner of owners) {
    for (const name of Object.keys(owner.constraints ?? {})) {
      const first = constraints.get(name);
      if (first === undefined) constraints.set(name, owner);
      else out.push(error('IR614', `The constraint "${name}" is named by two owners: "${first.name}" and "${owner.name}".`, `${owner.file}: constraints.${name}`, `Keep it in one owner. A "must" anywhere can ask for it by name from "${first.name}".`));
    }
  }
}

function checkTiers(definition: Definition, out: Problem[]): void {
  const { raw, present } = definition.tiers;
  if (!present) return;
  const file = 'state/tiers.json';
  for (const key of Object.keys(raw)) {
    if (key === 'always') continue;
    out.push(error('IR617', `state/tiers.json names the tier "${key}", which is not a tier it lists.`, `${file}: ${key}`, 'Use only "always". A page adds the page tier on its own card, and everything else loads when asked for.'));
  }
  const listed = raw['always'];
  if (listed === undefined) return;
  if (!Array.isArray(listed) || listed.some(item => typeof item !== 'string')) {
    out.push(error('IR617', 'state/tiers.json lists "always" as something that is not a list of owner names.', `${file}: always`, 'Write "always" as a list of owner names, such as ["session"].'));
    return;
  }
  for (const name of listed as string[]) {
    if (Object.hasOwn(definition.owners, name) && ownValue(definition.owners, name)?.legacy !== true) continue;
    const close = closestIn(definition, name, definition.owners);
    out.push(error('IR617', `state/tiers.json lists "${name}" as always, but there is no owner called that.`, `${file}: always`, close.length > 0 ? `Use an owner that exists. The closest are ${quoteList(close)}.` : 'Add the owner as state/<owner>.json first.'));
  }
}

function checkPageNames(definition: Definition, out: Problem[]): void {
  const plan = planOf(definition);
  const known = Object.keys(plan.names);
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    for (const list of ['activates', 'warms'] as const) {
      for (const name of card[list] ?? []) {
        if (ownerOfName(plan.names, name) !== undefined) continue;
        const close = closestIn(definition, name, known);
        out.push(error('IR615', `"${card.name}" ${list === 'activates' ? 'activates' : 'warms'} "${name}", but no owner declares that name.`, `${card.file}: ${list}`, close.length > 0 ? `Declare it in an owner first, or use a name that exists. The closest are ${quoteList(close)}.` : 'Declare it in an owner first, in state/<owner>.json.'));
      }
    }
  }
}

/** An action changes only its own owner's state. */
function checkOtherState(definition: Definition, out: Problem[]): void {
  const slices: Record<string, Owner> = {};
  for (const owner of Object.values(definition.owners)) for (const name of Object.keys(owner.slices)) slices[name] ??= owner;
  for (const owner of Object.values(definition.owners)) {
    for (const [name, action] of Object.entries(owner.actions)) {
      for (const path of writtenPaths(action)) {
        const found = sliceOfPath(slices, path);
        const holder = found === undefined ? undefined : ownValue(slices, found.slice);
        if (holder === undefined || holder.name === owner.name) continue;
        out.push(error('IR620', `The action "${name}" of "${owner.name}" sets "${path}", which belongs to "${holder.name}".`, `${owner.file}: actions.${name}.sets.${path}`, `Run an action of "${holder.name}" by name with "runs", or move the action to "${holder.name}".`));
      }
    }
  }
}

function checkRuns(definition: Definition, out: Problem[]): void {
  for (const owner of Object.values(definition.owners)) {
    for (const [name, action] of Object.entries(owner.actions)) {
      for (const [index, run] of (action.runs ?? []).entries()) {
        const where = `${owner.file}: actions.${name}.runs.${index}`;
        const other = ownerOf(definition, 'actions', run.action);
        const target = ownValue(other?.actions, run.action);
        if (other === undefined || target === undefined) {
          const close = closestIn(definition, String(run.action), definition.contract.actions);
          out.push(error('IR627', `The action "${name}" runs "${String(run.action)}", which does not exist.`, where, close.length > 0 ? `Run an action that exists. The closest are ${quoteList(close)}.` : 'Declare the action in another owner first.'));
        } else if (other.name === owner.name) {
          out.push(error('IR627', `The action "${name}" runs "${run.action}", which belongs to the same owner.`, where, 'Set the state directly if it is your own, and run only actions of other owners.'));
        } else if ((target.runs ?? []).length > 0) {
          out.push(error('IR627', `The action "${name}" runs "${run.action}", which itself runs other actions.`, where, 'Run an action of another owner that runs nothing further, so actions never run in a circle.'));
        }
      }
    }
  }
}

/** The names a page shows or runs, at any depth, through the composites it uses. Found by reading what is written, not by drawing. */
export function namesOnPage(definition: Definition, page: PageCard): string[] {
  const names = new Set<string>();
  const seen = new Set<string>();
  const read = (card: { readonly composition?: unknown }): void => {
    const text = JSON.stringify(card.composition ?? []);
    for (const match of text.matchAll(/"\$bind":"state\.([^"]+)"/g)) names.add(match[1] ?? '');
    for (const match of text.matchAll(/"action":"([^"]+)"/g)) names.add(match[1] ?? '');
  };
  const visit = (card: PageCard | NonNullable<Definition['entries'][string]>): void => {
    if (seen.has(card.name)) return;
    seen.add(card.name);
    read(card);
    for (const used of usedNames(card.composition)) {
      const inner = ownValue(definition.entries, used);
      if (inner !== undefined) visit(inner);
    }
  };
  visit(page);
  // What a call is asked with is read by the page too (0088).
  for (const item of Object.values(page.data ?? {})) for (const match of JSON.stringify(item.input ?? {}).matchAll(/"\$bind":"state\.([^"]+)"/g)) names.add(match[1] ?? '');
  names.delete('');
  return [...names].sort();
}

function checkPageActivation(definition: Definition, out: Problem[]): void {
  const plan = planOf(definition);
  const defaultBudget = definition.manifest.state?.budget ?? DEFAULT_BUDGET;
  const inRange = (value: unknown): boolean => typeof value === 'number' && Number.isInteger(value) && value >= BUDGET_RANGE.min && value <= BUDGET_RANGE.max;
  if (definition.manifest.state?.budget !== undefined && !inRange(definition.manifest.state.budget)) {
    out.push(error('IR623', `The default budget ${JSON.stringify(definition.manifest.state.budget)} is outside ${BUDGET_RANGE.min} to ${BUDGET_RANGE.max}.`, 'inregister.json: state.budget', `Use a whole number from ${BUDGET_RANGE.min} to ${BUDGET_RANGE.max}.`));
  }
  for (const card of allCards(definition)) {
    if (!isPage(card)) continue;
    const where = `${card.file}`;
    if (card.budget !== undefined && !inRange(card.budget.activates)) {
      out.push(error('IR623', `"${card.name}" has a budget of ${JSON.stringify(card.budget.activates)}, which is outside ${BUDGET_RANGE.min} to ${BUDGET_RANGE.max}.`, `${where}: budget.activates`, `Use a whole number from ${BUDGET_RANGE.min} to ${BUDGET_RANGE.max}.`));
    }
    const entry = ownValue(plan.pages, card.name);
    const activates = new Set(entry?.activates ?? []);
    for (const name of card.warms ?? []) {
      const owner = ownerOfName(plan.names, name);
      if (owner === undefined) continue;
      const reason = activates.has(owner)
        ? `it also activates "${name}"`
        : plan.always.includes(owner)
          ? `the owner "${owner}" is always active`
          : ownValue(plan.owners, owner)?.hasCode === false
            ? `the owner "${owner}" has no code to download`
            : undefined;
      if (reason !== undefined) out.push(warning('IR618', `"${card.name}" warms "${name}", but ${reason}.`, `${where}: warms`, 'Take it out of "warms". There is nothing to download.'));
    }
    // One warning for each owner, naming the first name the page uses from it.
    const cold = new Map<string, string>();
    for (const name of namesOnPage(definition, card)) {
      const owner = ownerOfName(plan.names, name);
      if (owner === undefined || plan.always.includes(owner) || activates.has(owner) || cold.has(owner)) continue;
      cold.set(owner, name);
    }
    for (const [owner, name] of cold) {
      out.push(warning('IR619', `"${card.name}" shows or runs "${name}", whose owner "${owner}" is not in its "activates".`, `${where}: activates`, `Add "${name}" to "activates", or the page draws it as pending first.`));
    }
    const budget = card.budget?.activates ?? defaultBudget;
    const count = new Set([...plan.always, ...activates]).size;
    if (inRange(budget) && count > budget) {
      out.push(error('IR624', `"${card.name}" activates ${count} owners, which is over its budget of ${budget}.`, `${where}: activates`, 'Take a name out of "activates" so its owner activates when asked for, or raise the page\'s "budget.activates".'));
    }
  }
}
