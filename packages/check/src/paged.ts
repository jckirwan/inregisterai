/**
 * A page's call that follows shared state (record 0088): a list its API searches, sorts and pages. Each rule refuses a
 * definition that leaves a piece of it out, and says which.
 */
import { isBind, isPage, ownValue, provides, schemaAt, sliceOfPath } from '@inregister/definition';
import type { Definition, PageCard } from '@inregister/definition';
import { addressFields } from '@inregister/definition/address';
import { namesOnPage } from './owners.ts';
import { error, plainIssues, quoteList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';

/** One field of a call's input that is filled from shared state. */
interface Bound {
  readonly data: string;
  readonly field: string;
  readonly path: string;
  readonly slice: string;
  /** The field of the slice it is read from. */
  readonly key: string;
}

/** Every string a placed block gives its setting `to`, at any depth: where its links go. */
function linkTargets(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) for (const item of value) linkTargets(item, found);
  else if (typeof value === 'object' && value !== null)
    for (const [key, item] of Object.entries(value)) {
      if (key === 'to' && typeof item === 'string') found.push(item);
      else linkTargets(item, found);
    }
  return found;
}

/** The inputs of a page bound to shared state, refusing each bind that cannot be read or does not fit what the call takes. */
function boundInputs(definition: Definition, page: PageCard, out: Problem[]): Bound[] {
  const slices = definition.contract.state;
  const bound: Bound[] = [];
  for (const [data, item] of Object.entries(page.data ?? {})) {
    const call = ownValue(definition.contract.calls, item.call);
    const input = item.input ?? {};
    if (call === undefined || !Object.values(input).some(value => isBind(value))) continue;
    for (const [field, value] of Object.entries(input)) {
      if (!isBind(value)) continue;
      const where = `${page.file}: data.${data}.input.${field}`;
      const refuse = (message: string, fix: string): void => void out.push(error('IR664', message, where, fix));
      const [head, ...rest] = value.$bind.split('.');
      const found = head === 'state' ? sliceOfPath(slices, rest.join('.')) : undefined;
      const shape = found === undefined ? undefined : schemaAt(slices[found.slice]?.shape, found.rest);
      const wanted = call.takes?.properties?.[field];
      if (head !== 'state') refuse(`"${page.name}" asks "${item.call}" with "${value.$bind}", but what a call is asked with may follow only shared state.`, 'Keep the value in a slice of state/<owner>.json, set it with an action, and bind it as "@state.<slice>.<field>".');
      else if (found === undefined || shape === undefined) refuse(`"${page.name}" asks "${item.call}" with "${value.$bind}", which is not in shared state.`, 'Add the field to a slice in state/<owner>.json, or bind one that is there.');
      else if (wanted === undefined) refuse(`"${page.name}" asks "${item.call}" with "${field}", which the call does not take.`, `Take "${field}" out of the input, or add it to what "${item.call}" takes.`);
      else {
        const issues = provides(shape, wanted);
        if (issues.length > 0) refuse(`"${value.$bind}" does not fit the "${field}" that "${item.call}" takes: ${plainIssues(issues)}.`, `Give the state field and "${field}" of the call the same shape.`);
        else bound.push({ data, field, path: value.$bind.slice('state.'.length), slice: found.slice, key: found.rest[0] ?? '' });
      }
    }
    for (const field of call.takes?.required ?? []) {
      if (!Object.hasOwn(input, field)) out.push(error('IR664', `"${page.name}" asks "${item.call}" without "${field}", which the call takes.`, `${page.file}: data.${data}.input`, `Add "${field}" to the input, as a value or as "@state.<slice>.<field>".`));
    }
  }
  return bound;
}

export function checkPaged(definition: Definition, out: Problem[]): void {
  for (const page of allCards(definition)) {
    if (!isPage(page)) continue;
    const bound = boundInputs(definition, page, out);
    if (bound.length === 0) continue;
    const written = JSON.stringify(page.composition ?? []);
    const inAddress = (one: Bound): string | undefined =>
      (page.address ?? []).includes(one.slice) ? addressFields(ownValue(definition.contract.state, one.slice)?.address).find(field => field.field === one.key)?.name : undefined;

    for (const data of new Set(bound.map(one => one.data))) {
      const mine = bound.filter(one => one.data === data);
      // The field named "page" is what makes it a list shown a page at a time.
      const paged = mine.find(one => one.field === 'page');
      if (!written.includes(`"$bind":"status.${data}"`)) {
        out.push(error('IR665', `"${page.name}" asks "${page.data?.[data]?.call ?? ''}" again as state changes, but never reads "status.${data}", so nothing says it is loading or that it failed.`, `${page.file}: data.${data}`, `Read "@status.${data}" on the page: draw a busy part when it is "pending" and a message with a way to try again when it is "error". The paged-list recipe does both.`));
      }
      for (const one of mine) {
        if (inAddress(one) !== undefined) continue;
        const message = `"${page.name}" asks its call with "${one.path}", which is not kept in the page's address, so a reload or a shared link loses it.`;
        const fix = `Add "address": { "${one.key}": "<name>" } to the slice "${one.slice}", and "address": ["${one.slice}"] to "${page.name}".`;
        out.push((paged === undefined ? warning : error)('IR666', message, `${page.file}: data.${data}.input.${one.field}`, fix));
      }
      if (paged === undefined) continue;

      for (const [name, action] of Object.entries(definition.contract.actions)) {
        const sets = Object.keys(action.sets ?? {});
        const narrows = mine.find(one => one !== paged && sets.includes(one.path));
        if (narrows === undefined || sets.includes(paged.path)) continue;
        out.push(error('IR667', `The action "${name}" changes "${narrows.path}", which "${page.name}" searches or sorts by, but does not go back to the first page.`, `actions.${name}.sets`, `Add "${paged.path}": 1 to what "${name}" sets.`));
      }

      const run = new Set(namesOnPage(definition, page).filter(name => Object.hasOwn(definition.contract.actions, name)));
      const changed = new Set([...run].flatMap(name => Object.keys(ownValue(definition.contract.actions, name)?.sets ?? {})));
      for (const one of mine) {
        const name = inAddress(one);
        if (changed.has(one.path) || (name !== undefined && written.includes(`"$bind":"address.${name}"`))) continue;
        out.push(error('IR669', `Nothing on "${page.name}" changes "${one.path}", which its call is asked with.`, `${page.file}: data.${data}.input.${one.field}`, `Run an action that sets "${one.path}" from a control's event${one === paged ? `, or give the page links "to": "@address.${name ?? '<name>'}"` : ''}. A value nobody changes is written in the input as it is.`));
      }
    }

    // A page link typed as a path drops everything else the view is narrowed by.
    const names = (page.address ?? []).flatMap(slice => addressFields(ownValue(definition.contract.state, slice)?.address).map(field => field.name));
    if (names.length < 2 || page.route === undefined) continue;
    for (const to of linkTargets(page.composition)) {
      const name = names.find(one => to.startsWith(`${page.route}?`) && to.endsWith(`${one}=`));
      if (name !== undefined) out.push(error('IR668', `"${page.name}" links to "${to}", which drops ${quoteList(names.filter(one => one !== name))} from the address.`, `${page.file}: composition`, `Write "to": "@address.${name}", which keeps them.`));
    }
  }
}
