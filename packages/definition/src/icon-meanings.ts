/**
 * Icons by what they are for. A person or a tool asks for "trash", "edit" or "more", and a set may call them something else.
 * Each row is the words asked for, then names sets use. Spelling alone does not get from "edit" to "pencil" (#375).
 */
const MEANINGS: readonly (readonly [words: string, names: string])[] = [
  ['trash delete remove bin garbage discard', 'trash trash-2 delete'],
  ['edit pencil rename write compose modify', 'pencil square-pen pen edit'],
  ['more overflow dots kebab meatballs ellipsis options actions', 'ellipsis ellipsis-vertical more-horizontal more-vertical'],
  ['settings preferences gear cog configure', 'settings cog sliders-horizontal'],
  ['home dashboard', 'house home layout-dashboard'],
  ['search find magnify', 'search'],
  ['close dismiss cancel cross times', 'x close circle-x'],
  ['add new create plus', 'plus add circle-plus'],
  ['done success tick confirm check', 'check circle-check'],
  ['warning alert danger error caution', 'triangle-alert warning octagon-alert circle-alert'],
  ['help question', 'circle-question-mark circle-help help info'],
  ['signout logout sign-out log-out exit', 'log-out logout'],
  ['signin login sign-in log-in', 'log-in login'],
  ['filter funnel narrow', 'funnel filter list-filter'],
  ['sort order', 'arrow-up-down chevrons-up-down'],
  ['notification notifications reminder', 'bell'],
  ['email envelope inbox', 'mail inbox'],
  ['user account profile person avatar', 'user circle-user person'],
  ['team people group members', 'users'],
  ['chat message comment conversation', 'message-square message-circle'],
  ['save disk floppy', 'save'],
  ['refresh reload retry sync', 'refresh-cw rotate-cw'],
  ['loading spinner busy', 'loader-circle loader'],
  ['view show preview eye visible', 'eye'],
  ['hide hidden invisible', 'eye-off'],
  ['favourite favorite like', 'heart star'],
  ['drag handle reorder grip', 'grip-vertical grip'],
  ['external open-in-new', 'external-link'],
  ['app apps grid', 'layout-grid grid-3x3 package'],
  ['task tasks todo checklist', 'list-todo list-checks'],
];

/** The words of an icon name or a search, without the numbers a set puts on a second drawing of one thing. */
const wordsIn = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9]+/).filter(word => word !== '' && !/^\d+$/.test(word));

/** A name longer than this is not read: no real one is, and the work grows with its length. */
const LONGEST_NAME = 200;
const MOST_WORDS = 8;

/** The words of each name of a list, split once for each list given. */
const splitLists = new WeakMap<readonly string[], readonly (readonly [string, ReadonlySet<string>])[]>();
function split(names: readonly string[]): readonly (readonly [string, ReadonlySet<string>])[] {
  let held = splitLists.get(names);
  if (held === undefined) {
    held = names.filter(name => name.length <= LONGEST_NAME).map(name => [name, new Set(wordsIn(name))] as const);
    splitLists.set(names, held);
  }
  return held;
}

/**
 * The names in `names` that fit what was asked for by its meaning or by a word of it, best first: the name itself, then
 * the names that mean the same, then the names that hold the word.
 */
export function iconsMeant(asked: string, names: readonly string[], most = 8): string[] {
  if (asked.length > LONGEST_NAME) return [];
  const wanted = [...new Set(wordsIn(asked).filter(word => word !== 'icon' && word !== 'icons'))].slice(0, MOST_WORDS);
  if (wanted.length === 0) return [];
  const whole = wanted.join('-');
  const has = new Set(names);
  const found = new Set<string>();
  const take = (name: string): void => void (has.has(name) && found.add(name));
  take(asked);
  take(whole);
  for (const [words, meant] of MEANINGS) {
    const asks = words.split(' ');
    const same = meant.split(' ');
    if (asks.includes(whole) || same.includes(whole) || wanted.some(word => asks.includes(word))) same.forEach(take);
  }
  const holding = split(names).flatMap(([name, words]) => (wanted.every(word => words.has(word)) ? [name] : []));
  holding.sort((a, b) => a.length - b.length || a.localeCompare(b, 'en')).forEach(take);
  return [...found].slice(0, most);
}
