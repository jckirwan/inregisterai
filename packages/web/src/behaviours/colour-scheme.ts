import { text, type Behaviour } from './behaviour.ts';

/** Where the last choice is left for the script in the page's head, which reads it before anything is drawn. */
export const SCHEME_KEY = 'ir-color-scheme';

/**
 * A script for the page's head, run before first paint: it holds the page to the side last chosen on this device, so a page
 * a server drew does not show the other one first. It reads only the two words, and does nothing where storage is shut.
 */
export const COLOR_SCHEME_SCRIPT = `try{var s=localStorage.getItem('${SCHEME_KEY}');if(s==='light'||s==='dark')document.documentElement.setAttribute('data-color-scheme',s)}catch(e){}`;

/**
 * `colour-scheme`: holds the whole page to light or dark as `choice` says (`data-color-scheme` on the root, 0130), or with
 * `auto` leaves it to the reader's own setting. With no choice it changes nothing. It is a setting of this device and not a
 * visitor's value, and it stays after the atom has gone.
 */
export const behaviour: Behaviour = {
  name: 'colour-scheme',
  attach(context) {
    return {
      update(reads) {
        const choice = text(reads['choice']);
        if (choice !== 'light' && choice !== 'dark' && choice !== 'auto') return;
        const doc = context.element.ownerDocument;
        const root = doc.documentElement;
        if (choice === 'auto') root.removeAttribute('data-color-scheme');
        else if (root.getAttribute('data-color-scheme') !== choice) root.setAttribute('data-color-scheme', choice);
        try {
          if (choice === 'auto') doc.defaultView?.localStorage.removeItem(SCHEME_KEY);
          else doc.defaultView?.localStorage.setItem(SCHEME_KEY, choice);
        } catch {
          // Storage that is full or shut keeps nothing. The page still shows the choice.
        }
      },
      detach() {},
    };
  },
};
