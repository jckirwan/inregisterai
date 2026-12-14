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
  /** A host rule, style or class restyles a shared piece. `via` says how, such as `Host CSS`; `block` is null when the piece is not known. */
  readonly overrideBlock: (via: string, selector: string, block: string | null, names: readonly string[]) => string;
  /** A host rule, style or class sets a brand setting from outside the brand files. */
  readonly overrideSetting: (via: string, name: string) => string;
  /** The setting of a use that does the job, with the steps it takes. */
  readonly overrideUse: (name: string, block: string, setting: string, steps: readonly string[]) => string;
  /** A piece drawn by the piece it sits in, which the page cannot reach: the holder's setting that does the job, with its steps. */
  readonly overridePart: (name: string, block: string, holder: string, setting: string, steps: readonly string[]) => string;
  /** A piece drawn by the piece it sits in, through a setting the holder's owner locked: why, and what to do instead. */
  readonly overrideLocked: (block: string, holder: string, setting: string, reason: string) => string;
  /** Setting it in the brand changes it for every block. */
  readonly overrideBrandToo: (name: string) => string;
  /** Setting it in the brand file, when nothing on the use does the job. */
  readonly overrideBrand: (name: string) => string;
  /** Names with no setting of a use and no brand setting of their own. */
  readonly overrideOther: (names: readonly string[]) => string;
}

/** `a`, `a and b`, `a, b and c`. */
export function sayList(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] ?? ''}`;
}

function viaSteps(steps: readonly string[]): string {
  if (steps.length === 0) return '';
  if (steps.length === 1) return `, to ${steps[0] ?? ''}`;
  return `, to ${steps.slice(0, -1).join(', ')} or ${steps[steps.length - 1] ?? ''}`;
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
  overrideBlock: (via, selector, block, names) => `${via} restyles ${block === null ? 'a block' : `the ${block} block`} from outside the definition: ${selector} sets ${sayList(names)}.`,
  overrideSetting: (via, name) => `${via} sets the brand setting ${name} from outside the brand files.`,
  overrideUse: (name, block, setting, steps) => `To change ${name} for ${block}, set ${setting} on its use${viaSteps(steps)}.`,
  overridePart: (name, block, holder, setting, steps) => `The ${block} here is drawn by the ${holder} block. To change ${name} for it alone, set ${setting} on the ${holder} use${viaSteps(steps)}.`,
  overrideLocked: (block, holder, setting, reason) => `The ${block} here is drawn by the ${holder} block, whose owner locked ${setting}: ${reason} Keep the look the ${holder} gives it, or ask the owner to lift the lock.`,
  overrideBrandToo: name => `Or set ${name} in the brand file, to change it for every block.`,
  overrideBrand: name => `Set ${name} in the brand file.`,
  overrideOther: names => `For ${sayList(names)}, set it in the one brand, or change the block's card in the definition.`,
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
  overrideBlock: (via, selector, block, names) => `${via} restyles ${block === null ? 'a shared component' : `the ${block} component`} from outside your component library: ${selector} sets ${sayList(names)}.`,
  overrideSetting: (via, name) => `${via} sets the token ${name} from outside your token files.`,
  overrideUse: (name, block, setting, steps) => `To change ${name} for ${block}, set ${setting} on its use${viaSteps(steps)}.`,
  overridePart: (name, block, holder, setting, steps) => `The ${block} here is drawn by the ${holder} component. To change ${name} for it alone, set ${setting} on the ${holder} use${viaSteps(steps)}.`,
  overrideLocked: (block, holder, setting, reason) => `The ${block} here is drawn by the ${holder} component, whose owner locked ${setting}: ${reason} Keep the look the ${holder} gives it, or ask the owner to lift the lock.`,
  overrideBrandToo: name => `Or set ${name} in your token files, to change it everywhere.`,
  overrideBrand: name => `Set ${name} in your token files.`,
  overrideOther: names => `For ${sayList(names)}, set it in your token files, or change the component in your component library.`,
};

export function adviceFor(messages: Messages): Advice {
  return messages === 'inregister' ? INREGISTER : GENERIC;
}
