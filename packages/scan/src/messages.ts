/**
 * Every piece of advice the scanner gives, in two sets of words.
 * `inregister` speaks of blocks, the definition, brand files, words files and the contract layer.
 * `generic` speaks of the codebase's own component library, token files, translation files and API layer.
 * Each sentence says what to do in plain words. Keep them whole: an agent acts on them.
 */
import type { Messages } from './config.ts';
import type { KnownCall, SharedEntry } from './types.ts';

export interface Advice {
  /** Use this shared entry. */
  readonly use: (entry: SharedEntry) => string;
  /** Nothing shared does this. */
  readonly noMatch: string;
  /** One of these composites, for a form or a table. */
  readonly useComposite: (entry: SharedEntry) => string;
  readonly nearestColour: (setting: string) => string;
  readonly anyColour: string;
  readonly knownCall: (call: KnownCall) => string;
  readonly unknownCall: string;
  readonly words: string;
  /** For an input with no label, when a text field is shared. */
  readonly labelledField: (entry: SharedEntry) => string;
  readonly tieLabel: string;
  /** For a click a keyboard cannot reach, when a button is shared. */
  readonly keyboardButton: (entry: SharedEntry) => string;
  readonly realButton: string;
  readonly copyComposite: (entry: SharedEntry) => string;
  readonly copyKeepOne: string;
}

function blockOrComposite(entry: SharedEntry): string {
  return `the ${entry.name} ${entry.level === 'atom' ? 'block' : 'composite'}`;
}

const INREGISTER: Advice = {
  use: entry => `Use ${blockOrComposite(entry)}.`,
  noMatch: 'No block in the shared list does this yet. Add one to the definition, then use it here.',
  useComposite: entry => `Use a composite from the shared list, such as ${entry.name}.`,
  nearestColour: setting => `Use the setting ${setting}. It is the closest one in the brand files.`,
  anyColour: 'Use a colour setting from the brand files. Do not type colours in.',
  knownCall: call => `Use the call ${call.name} from the contract layer.`,
  unknownCall: 'Go through the contract layer. If the call is not there yet, add it to the contract first.',
  words: 'Put the words in the words files and use them by key.',
  labelledField: entry => `Use ${blockOrComposite(entry)}. Its label is read aloud.`,
  tieLabel: 'Give it a label that is tied to it.',
  keyboardButton: entry => `Use ${blockOrComposite(entry)}. It works with a keyboard.`,
  realButton: 'Use a real button.',
  copyComposite: entry => `Use the ${entry.name} composite from the shared list in both places.`,
  copyKeepOne: 'Keep one, add it to the shared list, and use it in both places.',
};

/** `Button from @acme/ui`, or `Button from your component library` when the import path is not known. */
function named(entry: SharedEntry): string {
  return `${entry.name} from ${entry.importPath ?? 'your component library'}`;
}

const GENERIC: Advice = {
  use: entry => `Use ${named(entry)}.`,
  noMatch: 'Nothing in your component library does this yet. Add one there, then use it here.',
  useComposite: entry => `Use a composite from your component library, such as ${named(entry)}.`,
  nearestColour: setting => `Use the token ${setting}. It is the closest one in your token files.`,
  anyColour: 'Use a colour token from your token files. Do not type colours in.',
  knownCall: call => (call.hook !== undefined ? `Use ${call.hook} from your API layer.` : `Use the call ${call.name} from your API layer.`),
  unknownCall: 'Go through your API layer. If the call is not there yet, add it there first.',
  words: 'Put the words in your translation files and use them by key.',
  labelledField: () => 'Give it a label that is tied to it.',
  tieLabel: 'Give it a label that is tied to it.',
  keyboardButton: entry => `Use ${named(entry)}. It works with a keyboard.`,
  realButton: 'Use a real button.',
  copyComposite: entry => `Use ${named(entry)} in both places.`,
  copyKeepOne: 'Keep one, add it to your component library, and use it in both places.',
};

export function adviceFor(messages: Messages): Advice {
  return messages === 'inregister' ? INREGISTER : GENERIC;
}
