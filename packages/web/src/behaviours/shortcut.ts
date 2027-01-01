import { overlayStack } from '../contract/overlays.ts';
import { partAt, setAttr, text, type Behaviour } from './behaviour.ts';

/** The keys a shortcut may hold down. `Mod` is Control on most keyboards and Command on a Mac. */
const HELD = ['Mod', 'Control', 'Alt', 'Meta', 'Shift'];

const FUNCTION_KEY = /^F(?:[1-9]|1[0-2])$/;

/** Keys that type no character and move, which a part may answer on their own, as a tour's steps do with Left and Right. */
const MOVES = /^(?:Arrow(?:Left|Right|Up|Down)|Home|End|Page(?:Up|Down))$/;

interface Keys {
  readonly held: ReadonlySet<string>;
  readonly key: string;
}

/**
 * The keys written as `Mod+K`, or nothing when they are not a shortcut. One of Mod, Control, Alt or Meta is always held, so
 * a key typed on its own, or with Shift, never does anything (WCAG 2.1.4).
 */
export function parse(written: string, alone: boolean): Keys | undefined {
  const parts = written.split('+');
  const key = parts.pop() ?? '';
  // A key on its own works only inside a part that has focus, so it is never heard from the rest of the page (WCAG 2.1.4).
  const single = alone && parts.length === 0 && ((key.length === 1 && key !== ' ') || MOVES.test(key));
  if (key === '' || HELD.includes(key) || !parts.every(part => HELD.includes(part))) return undefined;
  // A function key types nothing, so it may stand on its own.
  if (!FUNCTION_KEY.test(key) && (!single && !parts.some(part => part !== 'Shift'))) return undefined;
  return { held: new Set(parts), key };
}

/** How assistive tools are told (`aria-keyshortcuts`): Mod is said both ways, one for each kind of keyboard. */
export function spoken({ held, key }: Keys): string {
  const rest = [...(held.has('Alt') ? ['Alt'] : []), ...(held.has('Shift') ? ['Shift'] : []), key].join('+');
  const firsts = held.has('Mod') ? ['Control+', 'Meta+'] : [`${held.has('Control') ? 'Control+' : ''}${held.has('Meta') ? 'Meta+' : ''}`];
  return firsts.map(first => `${first}${rest}`).join(' ');
}

/** Keys a field uses itself with Mod: to select, copy, undo, style, move and delete. */
const FIELD_KEYS = new Set(['a', 'c', 'v', 'x', 'y', 'z', 'b', 'i', 'u', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'backspace', 'delete', 'enter']);

/** Whether the keys leave a field alone: with Mod, Control or Meta nothing is typed, unless the field uses them itself. */
const worksInFields = ({ held, key }: Keys): boolean => FUNCTION_KEY.test(key) || ((held.has('Mod') || held.has('Control') || held.has('Meta')) && !FIELD_KEYS.has(key.toLowerCase()));

export function matches({ held, key }: Keys, event: KeyboardEvent): boolean {
  // AltGr types a character, and some keyboards report it as Control with Alt.
  if (event.ctrlKey && event.getModifierState?.('AltGraph') === true) return false;
  const mod = held.has('Mod');
  if (mod ? event.ctrlKey === event.metaKey : event.ctrlKey !== held.has('Control') || event.metaKey !== held.has('Meta')) return false;
  if (event.altKey !== held.has('Alt') || event.shiftKey !== held.has('Shift')) return false;
  if (event.key.toLowerCase() === key.toLowerCase()) return true;
  // With Alt a Mac types another character, so the key is then told by its place.
  return event.altKey && /^[a-z0-9]$/i.test(key) && (event.code === `Key${key.toUpperCase()}` || event.code === `Digit${key}`);
}

/** Whether a key pressed here is being typed into a field. */
const typing = (target: EventTarget | undefined): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches('textarea, select, input:not([type=button], [type=submit], [type=reset], [type=checkbox], [type=radio], [type=range])'));

/** Whether what has focus moves by these keys itself, as a radio, a slider or a field does. */
const movesItself = (target: EventTarget | undefined): boolean =>
  target instanceof HTMLElement && (typing(target) || target.matches('input[type=radio], input[type=range], [role=slider], [role=spinbutton], [role=separator]'));

/** Whether the control is behind a modal window, or in a window that is closed, where a press could not reach it. */
export function outOfReach(control: HTMLElement): boolean {
  if (control.closest('[inert], dialog:not([open])') !== null) return true;
  let modals: readonly Element[] = [];
  try {
    modals = [...control.ownerDocument.querySelectorAll('dialog:modal')];
  } catch {
    // A document that cannot say which dialogs are modal, such as a server's, has none open.
  }
  return modals.length > 0 && !modals.some(one => one.contains(control));
}

/**
 * `shortcut`: keys that press the atom's button from anywhere on the page, such as `Mod+K`. The button's control says so in
 * `aria-keyshortcuts`. With `within`, one key alone, such as `a`, works while focus is inside that part and nowhere else, so
 * a choice can be picked by its letter, and so do the arrows, Home, End, Page Up and Page Down, unless what has focus uses them. With Mod, Control or Meta it works while a person types in a field too, since such keys type nothing,
 * but for the keys a field uses itself; with Alt alone it leaves a field be. It does nothing for a key already taken, or while
 * the button is behind a modal window, unless that window is the one the button opened: then the same keys close it. It draws nothing: show the keys to people who can see with the `key` atom or in the button's words.
 */
export const behaviour: Behaviour = {
  name: 'shortcut',
  attach(context) {
    let keys: Keys | undefined;
    let written = '';
    let within: unknown;
    const doc = context.element.ownerDocument;
    /** The overlay the button's last press opened. */
    let opened: string | undefined;
    const onPress = (): void => {
      const before = overlayStack().opened();
      // Once the press has been answered.
      setTimeout(() => {
        const top = overlayStack().top();
        if (top !== undefined && !before.includes(top)) opened = top;
      });
    };
    context.element.addEventListener('click', onPress, true);
    const onKey = (event: KeyboardEvent): void => {
      if (keys === undefined || event.defaultPrevented || event.repeat || event.isComposing || !context.element.isConnected) return;
      const [target] = event.composedPath();
      // Left and Right alone turn round where the page reads right to left, as the things they move between do.
      const turned = keys.held.size === 0 && (keys.key === 'ArrowLeft' || keys.key === 'ArrowRight') && context.rightToLeft();
      const heard = turned ? { held: keys.held, key: keys.key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft' } : keys;
      if (!matches(heard, event) || (keys.held.size === 0 ? MOVES.test(keys.key) && movesItself(target) : false)) return;
      if (!worksInFields(keys) && typing(target)) return;
      // A key with nothing held is heard only while focus is inside the part it belongs to.
      if (keys.held.size === 0) {
        const part = partAt(context.element, within);
        if (part === null || !event.composedPath().includes(part)) return;
      }
      const control = context.control();
      if (outOfReach(control)) {
        if (opened !== undefined && overlayStack().top() === opened && overlayStack().close(opened)) event.preventDefault();
        return;
      }
      event.preventDefault();
      control.click();
    };
    doc.addEventListener('keydown', onKey);
    return {
      update(reads) {
        const now = text(reads['keys']);
        within = reads['within'];
        keys = parse(now, typeof within === 'string' && within !== '');
        if (keys === undefined && now !== written && now !== '') console.warn(`InRegisterAi: "${now}" is not a shortcut, so it does nothing. Write a function key such as "F8", or one of Mod, Control, Alt or Meta, then "+" and a key, such as "Mod+K".`);
        written = now;
        setAttr(context.control(), 'aria-keyshortcuts', keys === undefined ? undefined : spoken(keys));
      },
      detach() {
        doc.removeEventListener('keydown', onKey);
        context.element.removeEventListener('click', onPress, true);
        setAttr(context.control(), 'aria-keyshortcuts', undefined);
      },
    };
  },
};
