/**
 * A fuller spoken name (`spokenlabel`) and a second line (`description`) for a control. Only the blocks that take them use this.
 */
import { nextId } from './ids.ts';

const plain = (words: string): string => words.toLocaleLowerCase().replace(/\s+/g, ' ').trim();

/**
 * The name a screen reader says for a control that shows `label`: `spokenlabel`, when it has the words shown in it, else the
 * label. A name without them would leave a person who speaks to their computer unable to say what they see (WCAG 2.5.3).
 */
export function spokenName(host: HTMLElement, label: string): string {
  const spoken = host.getAttribute('spokenlabel') ?? '';
  if (spoken === '') return label;
  if (plain(spoken).includes(plain(label))) return spoken;
  console.warn(`InRegisterAi: <${host.localName}> left out its spokenlabel ${JSON.stringify(spoken)}: it does not hold the words shown, ${JSON.stringify(label)}.`);
  return label;
}

/** An id of a second line, with whatever a drawing of its own starts its ids with. */
const MADE = /ir-desc-\d+$/;

const made = new WeakMap<HTMLElement, HTMLSpanElement>();

/** The second line, made once for its block and given the words it has now, or nothing when it has none. */
export function descriptionOf(host: HTMLElement): HTMLSpanElement | undefined {
  const words = host.getAttribute('description') ?? '';
  if (words === '') return undefined;
  let line = made.get(host);
  if (line === undefined) {
    line = document.createElement('span');
    line.setAttribute('data-ir-description', '');
    // The colour is the control's own, so it is as readable as the label on any fill.
    line.className = 'ir:block ir:font-ir-body ir:text-ir-size-small ir:font-normal ir:normal-case';
    // A server's line is not taken, as what was changed on it would come with it. Its id is, so a page nothing changed stays as it is.
    const drawn = host.querySelector('[data-ir-description]')?.id ?? '';
    if (MADE.test(drawn)) line.id = drawn;
  }
  made.set(host, line);
  if (line.id === '') line.id = nextId('ir-desc');
  if (line.textContent !== words) line.textContent = words;
  return line;
}

/** Ties the second line to its control, keeping what else describes it. With none, the line's tie goes. */
export function describeBy(control: Element, line: Element | undefined): void {
  const ids = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '' && !MADE.test(id));
  if (line !== undefined) ids.unshift(line.id);
  if (ids.length === 0) control.removeAttribute('aria-describedby');
  else control.setAttribute('aria-describedby', ids.join(' '));
}
