/**
 * The names a change gives. Many become the name of a file, so every new one is held to the one rule in `isFileName` (IR913).
 * A name the definition already has is let through: what is there may be changed, and `placeIn` holds where it is written.
 */
import { FILE_NAME_WORDS, isFileName, wordArea } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import type { Problem } from '../../check/src/index.ts';
import type { Change } from './registry.ts';

const own = (record: object | undefined, name: string): boolean => record !== undefined && Object.hasOwn(record, name);

/** Icon sets, fonts, images, brands, APIs, maps, languages and variant sets have a stricter rule at the door, which says its own. */
export function nameProblems(change: Change, before: Definition): Problem[] {
  const out: Problem[] = [];
  const hold = (what: string, name: string, where: string, held: boolean): void => {
    if (held || isFileName(name)) return;
    out.push({ code: 'IR913', severity: 'error', message: `"${name.slice(0, 80)}" cannot be the name of ${what} here.`, where, fix: FILE_NAME_WORDS });
  };
  for (const card of change.cards ?? []) {
    const name = card['name'];
    if (typeof name !== 'string' || name === '' || card['kind'] === 'variants') continue;
    const same = card['kind'] === 'behaviour' ? before.behaviours : card['kind'] === 'provider' ? before.providers : before.entries;
    hold(card['kind'] === 'behaviour' ? 'a behaviour' : card['kind'] === 'provider' ? 'a provider' : 'a card', name, '(the change): cards', own(same, name));
  }
  for (const key of Object.keys(change.content ?? {})) hold('content', key, '(the change): content', own(before.content, key));
  for (const [part, what, held] of [
    ['calls', 'a call', before.contract.calls],
    ['state', 'a slice', before.contract.state],
    ['actions', 'an action', before.contract.actions],
    ['formatters', 'a formatter', before.formatters],
    ['helpers', 'a helper', before.helpers],
  ] as const) {
    for (const [name, value] of Object.entries(change[part] ?? {})) if (value !== null) hold(what, name, `(the change): ${part}`, own(held, name));
  }
  // A word's file is named after its area, in which any other mark is already a hyphen. Only its length is left to hold.
  const areas = new Set<string>();
  for (const [language, words] of Object.entries(change.words ?? {})) {
    for (const [key, value] of Object.entries(words ?? {})) if (value !== null && !own(before.words[language], key)) areas.add(wordArea(key));
  }
  for (const area of areas) if (!isFileName(`_${area}`)) hold('an area of words', area, '(the change): words', false);
  return out;
}
