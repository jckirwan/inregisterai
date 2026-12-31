import { handledParts, isBind, tiedToAnId, ownValue } from '@inregister/definition';
import type { BlockCard, CompositionNode, Definition } from '@inregister/definition';
import { error, quoteList, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { checkSettingValue } from './structure.ts';
import { togetherProblems } from './together.ts';
import { variantSettings } from './variants.ts';
import { allCards, walkCard } from './walk.ts';
import type { Card, Visit } from './walk.ts';

/**
 * A composition is an open arrangement (0053, answer 6). A use may set any setting on any part the composition names with a
 * `handle`, written `"close.tap": "roomy"` (long form `reach`), held to the same rules as a setting on a use of that part's
 * block. The application owner may lock a setting in their own registry, in `locks.json`, with a reason.
 *
 * IR305 a handle setting reaches nothing: the block has code and no handles, the composition has no part with that handle,
 *       the part's block has no such setting, the composition ties that setting to a part's id, or it is not written as a map
 * IR306 a use sets a handle setting and also a setting of the composition that reaches the same setting of the same part
 *       (a bind to `@props.<name>` on that part), so only one of the two would show
 * IR307 `locks.json` names nothing real: not a composition, no such handle or setting, not `<handle>.<setting>`, no reason
 * IR308 a use sets a setting the owner locked, through the handle or through a setting of the composition that reaches it
 *
 * The value of a handle setting is held by IR105, IR125, IR606 and IR136, as a setting on a use of the part's block is.
 */
export function checkReach(definition: Definition): Problem[] {
  const out = problemList();
  checkLocksFile(definition, out);
  for (const card of allCards(definition)) walkCard(definition, card, visit => checkUse(visit, out));
  return out;
}

const isMap = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The parts a composition names with `handle`, by handle, read once per card. */
const partCache = new WeakMap<Card, ReadonlyMap<string, CompositionNode>>();

export function partsOf(card: Card): ReadonlyMap<string, CompositionNode> {
  const known = partCache.get(card);
  if (known !== undefined) return known;
  const found = handledParts(card.composition);
  partCache.set(card, found);
  return found;
}

/**
 * The settings of a composition that reach one setting of one of its parts: one the part binds straight to (`"tap": "@props.size"`).
 * A use that sets one of them sets the part's setting too.
 */
export function settingsThatReach(part: CompositionNode, setting: string): string[] {
  const found = new Set<string>();
  const given = ownValue(part.props, setting);
  if (isBind(given) && given.$bind.startsWith('props.')) found.add(given.$bind.split('.')[1] ?? '');
  found.delete('');
  return [...found];
}

function checkUse(visit: Visit, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  if (node.use === undefined) return;
  const used = ownValue(definition.entries, node.use);
  const reach: unknown = node.reach;
  if (reach !== undefined) {
    if (!isMap(reach)) out.push(wrongShape(card.name, node.use, `${where}.reach`));
    else if (used !== undefined && used.kind === 'coded') {
      const first = Object.entries(reach).map(([handle, settings]) => `${handle}.${isMap(settings) ? (Object.keys(settings)[0] ?? '') : ''}`)[0] ?? '';
      out.push(error('IR305', `"${card.name}" sets "${first}" on "${used.name}", which is a block with code, not a composition, so it has no handles.`, `${where}.reach`, `Set a setting "${used.name}" takes on the use itself. Only a composition names its parts with handles.`));
    } else if (used !== undefined) {
      for (const [handle, settings] of Object.entries(reach)) checkHandle(visit, used, handle, settings, out);
    }
  }
  if (used !== undefined && used.kind !== 'coded') checkLockedUse(visit, used, out);
}

function wrongShape(card: string, use: string, at: string): Problem {
  return error('IR305', `"${card}" sets settings on the handles of "${use}" in a shape that is not handles and settings.`, at, 'Write each as "<handle>.<setting>": value on the use, such as "close.tap": "roomy".');
}

function checkHandle(visit: Visit, used: Card, handle: string, settings: unknown, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  const at = `${where}.reach.${handle}`;
  if (!isMap(settings)) {
    out.push(wrongShape(card.name, used.name, at));
    return;
  }
  const parts = partsOf(used);
  const part = parts.get(handle);
  if (part === undefined) {
    for (const setting of Object.keys(settings).slice(0, 1)) {
      const fix = parts.size > 0 ? `Use a handle "${used.name}" gives one of its parts: ${quoteList([...parts.keys()])}.` : `"${used.name}" names none of its parts, so none can be set from a use. Set a setting "${used.name}" takes on the use itself.`;
      out.push(error('IR305', `"${card.name}" sets "${handle}.${setting}" on "${used.name}", but "${used.name}" has no part with the handle "${handle}".`, at, fix));
    }
    return;
  }
  const block = part.use === undefined ? undefined : ownValue(definition.entries, part.use);
  if (block === undefined) return;
  const known = block.props?.properties ?? {};
  const valid: Record<string, unknown> = {};
  for (const [setting, value] of Object.entries(settings)) {
    const here = `${at}.${setting}`;
    const wanted = ownValue(known, setting);
    if (wanted === undefined) {
      const names = Object.keys(known).filter(name => tiedToAnId(part, name) === undefined);
      out.push(error('IR305', `"${card.name}" sets "${handle}.${setting}" on "${used.name}", but the part "${handle}" is a "${block.name}", which has no setting called "${setting}".`, here, names.length > 0 ? `"${block.name}" takes ${quoteList(names)}.` : `"${block.name}" takes no settings.`));
      continue;
    }
    const tied = tiedToAnId(part, setting);
    if (tied !== undefined) {
      out.push(error('IR305', `"${card.name}" sets "${handle}.${setting}" on "${used.name}", but "${used.name}" ties that setting to the id of a part ("@${tied}"), so the parts it links would lose each other.`, here, `Take "${handle}.${setting}" off. The id is made from the part's address, so it is already unique on the page.`));
      continue;
    }
    valid[setting] = value;
    // The same rules as a setting on a use of the block, said at the handle setting itself.
    const said: Problem[] = [];
    const inner = `${at}#`;
    checkSettingValue({ ...visit, where: inner }, block, setting, value, wanted, said);
    out.push(...said.map(problem => ({ ...problem, where: problem.where.replace(`${inner}.props.`, () => `${at}.`) })));
    for (const other of settingsThatReach(part, setting)) {
      if (ownValue(node.props, other) === undefined) continue;
      out.push(
        error(
          'IR306',
          `"${card.name}" sets "${handle}.${setting}" on "${used.name}", and also "${other}", which "${used.name}" hands to the same setting of the same part. Only one of them would show.`,
          here,
          `Keep one: "${handle}.${setting}" sets the part alone, "${other}" is the setting "${used.name}" offers for it.`,
        ),
      );
    }
  }
  // Settings that fight on the part (IR136): what the composition wrote, with what the use sets. Only new fights are said.
  // A setting the composition only hands on, such as `@props.badgecount`, is what this use gives for it.
  const literal = Object.fromEntries(
    Object.entries(part.props ?? {}).flatMap(([name, value]): [string, unknown][] => {
      if (!isBind(value)) return [[name, value]];
      const from = Object.keys(value).length === 1 ? /^props\.([^.]+)$/.exec(String(value.$bind))?.[1] : undefined;
      const given = from === undefined ? undefined : ownValue(node.props, from);
      return given === undefined ? [] : [[name, given]];
    }),
  );
  const problems = (props: Record<string, unknown>): Problem[] => togetherProblems(block as BlockCard, { ...part, props }, at, card.name, undefined, variantSettings(visit.definition, block.name, ownValue(props, 'variant')));
  const before = new Set(problems(literal).map(problem => problem.message));
  for (const problem of problems({ ...literal, ...valid })) {
    if (!before.has(problem.message)) out.push({ ...problem, where: problem.where.replace(`${at}.props.`, () => `${at}.`) });
  }
}

/** IR308: a use that sets a setting the owner locked, through its handle or through a setting of the composition that reaches it. */
function checkLockedUse(visit: Visit, used: Card, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  const locks: unknown = ownValue(definition.locks, used.name);
  if (!isMap(locks)) return;
  const reach: unknown = node.reach;
  for (const [key, reason] of Object.entries(locks)) {
    if (typeof reason !== 'string' || reason.trim() === '') continue;
    const [handle = '', setting = ''] = key.split('.');
    const set = isMap(reach) && isMap(ownValue(reach, handle)) ? ownValue(ownValue(reach, handle) as Record<string, unknown>, setting) : undefined;
    if (set !== undefined) {
      out.push(error('IR308', `"${card.name}" sets "${key}" on "${used.name}", which the owner of this registry locked: ${reason}`, `${where}.reach.${handle}.${setting}`, `Take "${key}" off this use, so the part keeps what "${used.name}" gives it. Only the owner can lift the lock, in locks.json.`));
    }
    const part = partsOf(used).get(handle);
    if (part === undefined) continue;
    for (const other of settingsThatReach(part, setting)) {
      if (ownValue(node.props, other) === undefined) continue;
      out.push(error('IR308', `"${card.name}" sets "${other}" on "${used.name}", which reaches "${key}", locked by the owner of this registry: ${reason}`, `${where}.props.${other}`, `Take "${other}" off this use, so the part keeps what "${used.name}" gives it. Only the owner can lift the lock, in locks.json.`));
    }
  }
}

/** IR307: every lock names a composition, a handle it has, a setting that part takes, and gives a reason. */
function checkLocksFile(definition: Definition, out: Problem[]): void {
  const locks: unknown = definition.locks;
  if (locks === undefined) return;
  const file = 'locks.json';
  const shape = 'Write locks.json as { "<composition>": { "<handle>.<setting>": "<why it is locked>" } }, such as { "signup-form": { "send.tap": "Our forms keep one button size." } }.';
  if (!isMap(locks)) {
    out.push(error('IR307', 'locks.json is not a map of compositions.', file, shape));
    return;
  }
  for (const [name, settings] of Object.entries(locks)) {
    const at = `${file}: ${name}`;
    const card = ownValue(definition.entries, name);
    if (card === undefined) {
      out.push(error('IR307', `locks.json locks a setting on "${name}", which is not in the shared list.`, at, 'Name a composition in the shared list. Run "bun run find" to look one up.'));
      continue;
    }
    if (card.kind === 'coded') {
      out.push(error('IR307', `locks.json locks a setting on "${name}", which is a block with code, not a composition.`, at, `Lock a setting on a composition that uses "${name}" with a handle. A setting on a block with code is chosen on each use.`));
      continue;
    }
    if (!isMap(settings)) {
      out.push(error('IR307', `locks.json locks "${name}" with something that is not a map of settings.`, at, shape));
      continue;
    }
    const parts = partsOf(card);
    for (const [key, reason] of Object.entries(settings)) {
      const here = `${at}.${key}`;
      const [handle = '', setting = '', ...more] = key.split('.');
      if (handle === '' || setting === '' || more.length > 0) {
        out.push(error('IR307', `locks.json locks "${key}" on "${name}", which does not name a handle and a setting.`, here, `Write it as "<handle>.<setting>"${parts.size > 0 ? `, with a handle of "${name}": ${quoteList([...parts.keys()])}` : ''}.`));
        continue;
      }
      const part = parts.get(handle);
      if (part === undefined) {
        out.push(error('IR307', `locks.json locks "${key}" on "${name}", which has no part with the handle "${handle}".`, here, parts.size > 0 ? `Use a handle of "${name}": ${quoteList([...parts.keys()])}.` : `"${name}" names none of its parts, so there is nothing a use could set. Take the lock out.`));
        continue;
      }
      const block = part.use === undefined ? undefined : ownValue(definition.entries, part.use);
      if (block !== undefined && ownValue(block.props?.properties, setting) === undefined) {
        out.push(error('IR307', `locks.json locks "${key}" on "${name}", but its part "${handle}" is a "${block.name}", which has no setting called "${setting}".`, here, `Lock a setting "${block.name}" takes: ${quoteList(Object.keys(block.props?.properties ?? {}))}.`));
        continue;
      }
      if (typeof reason !== 'string' || reason.trim() === '') {
        out.push(error('IR307', `locks.json locks "${key}" on "${name}" with no reason.`, here, 'Write why it is locked, in one plain sentence. The check shows it to whoever tries to set it.'));
      }
    }
  }
}
