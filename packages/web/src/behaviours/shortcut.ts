import { setAttr, text, type Behaviour } from './behaviour.ts';

/** The keys a shortcut may hold down. `Mod` is Control on most keyboards and Command on a Mac. */
const HELD = ['Mod', 'Control', 'Alt', 'Meta', 'Shift'];

interface Keys {
  readonly held: ReadonlySet<string>;
  readonly key: string;
}

/**
 * The keys written as `Mod+K`, or nothing when they are not a shortcut. One of Mod, Control, Alt or Meta is always held, so
 * a key typed on its own, or with Shift, never does anything (WCAG 2.1.4).
 */
function parse(written: string): Keys | undefined {
  const parts = written.split('+');
  const key = parts.pop() ?? '';
  if (key === '' || HELD.includes(key) || !parts.every(part => HELD.includes(part)) || !parts.some(part => part !== 'Shift')) return undefined;
  return { held: new Set(parts), key };
}

/** How assistive tools are told (`aria-keyshortcuts`): Mod is said both ways, one for each kind of keyboard. */
function spoken({ held, key }: Keys): string {
  const rest = [...(held.has('Alt') ? ['Alt'] : []), ...(held.has('Shift') ? ['Shift'] : []), key].join('+');
  const firsts = held.has('Mod') ? ['Control+', 'Meta+'] : [`${held.has('Control') ? 'Control+' : ''}${held.has('Meta') ? 'Meta+' : ''}`];
  return firsts.map(first => `${first}${rest}`).join(' ');
}

function matches({ held, key }: Keys, event: KeyboardEvent): boolean {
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

/** Whether the control is behind a modal window, or in a window that is closed, where a press could not reach it. */
function outOfReach(control: HTMLElement): boolean {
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
 * `aria-keyshortcuts`. It does nothing while a person types in a field, while the button is behind a modal window, or for a
 * key already taken. It draws nothing: show the keys to people who can see with the `key` atom or in the button's words.
 */
export const behaviour: Behaviour = {
  name: 'shortcut',
  attach(context) {
    let keys: Keys | undefined;
    let written = '';
    const doc = context.element.ownerDocument;
    const onKey = (event: KeyboardEvent): void => {
      if (keys === undefined || event.defaultPrevented || event.repeat || event.isComposing || !context.element.isConnected) return;
      if (!matches(keys, event) || typing(event.composedPath()[0])) return;
      const control = context.control();
      if (outOfReach(control)) return;
      event.preventDefault();
      control.click();
    };
    doc.addEventListener('keydown', onKey);
    return {
      update(reads) {
        const now = text(reads['keys']);
        keys = parse(now);
        if (keys === undefined && now !== written && now !== '') console.warn(`InRegisterAi: "${now}" is not a shortcut, so it does nothing. Write one of Mod, Control, Alt or Meta, then "+" and a key, such as "Mod+K".`);
        written = now;
        setAttr(context.control(), 'aria-keyshortcuts', keys === undefined ? undefined : spoken(keys));
      },
      detach() {
        doc.removeEventListener('keydown', onKey);
        setAttr(context.control(), 'aria-keyshortcuts', undefined);
      },
    };
  },
};
