import { ownValue } from '../own.ts';
import { IrBlock } from './base.ts';
import { nextId } from './ids.ts';
import { focusedIn, rootOf } from './root.ts';

/** The look every typed field shares. Each value is a brand setting. */
export const FIELD_BASE =
  'ir:ir-focus ir:ir-frame-field ir:min-h-ir-field ir:w-full ir:min-w-0 ir:rounded-ir-control ir:bg-ir-field-surface ir:px-ir-field-x ir:font-ir-body ir:text-ir-size-body ir:text-[color:var(--field-text,var(--color-text))]';

/** A one-line field: the shared look with room above and below the words. */
export const FIELD_CLASSES = `${FIELD_BASE} ir:py-ir-2`;

/** A field's own look, as the class that points the field's settings at it. Unset, the brand's field settings draw it. */
const FIELD_LOOKS: Readonly<Record<string, string>> = { outlined: 'ir:ir-look-outlined', filled: 'ir:ir-look-filled', underlined: 'ir:ir-look-underlined', bare: 'ir:ir-look-bare' };

export const fieldLook = (holder: HTMLElement): string => ownValue(FIELD_LOOKS, holder.getAttribute('look') ?? '') ?? '';

/**
 * The width of a field: at most a step of the brand's maxwidth scale (issue 228). In a row a field is only as wide as what it
 * holds, so with `fullwidth` it asks for all the room and stops at its step. It still gives way where the row is narrower.
 */
export const reaches = (step: string, full: boolean): string => (full ? `${step} ir:w-full` : step);

/** The id a `field-label` takes, so a button it names can point at it. */
export function labelId(field: string): string {
  return `${field}-label`;
}

/**
 * The middle of a field, where a label rests in it: of the brand's field height, or of the density step the use has in its place. A
 * step is the least a field may be, so a field whose line and the room round it are taller is measured by those.
 */
const MIDDLE: Readonly<Record<string, string>> = {
  '': 'ir:top-[calc(var(--field-height)/2)]',
  compact: 'ir:top-[calc(max(var(--control-height-compact),1lh+2*(var(--space-2)+var(--field-border-width)))/2)]',
  regular: 'ir:top-[calc(max(var(--control-height),1lh+2*(var(--space-2)+var(--field-border-width)))/2)]',
  roomy: 'ir:top-[calc(max(var(--control-height-roomy),1lh+2*(var(--space-2)+var(--field-border-width)))/2)]',
};

/**
 * A label inside its field's own box (0063): it rests in the field, and lifts onto the border once the field has words.
 * The same look for a typed field and a select, so the two stand beside each other.
 */
export function floatingLabel(lifted: boolean, within = false, density = ''): string {
  // `within`: lifted, the label stays inside the box, over the typed words, as a filled or underlined field wants it.
  if (within && lifted) return 'ir:font-ir-body ir:pointer-events-none ir:absolute ir:z-10 ir:origin-left ir:start-(--field-padding-inline) ir:ms-(--field-border-width) ir:top-0 ir:scale-75 ir:text-ir-size-body ir:text-ir-ink';
  return `ir:font-ir-body ir:pointer-events-none ir:absolute ir:z-10 ir:origin-left ir:start-(--field-padding-inline) ir:ms-(--field-border-width) ir:-translate-y-1/2 ir:text-ir-size-body ${lifted ? 'ir:top-0 ir:scale-75 ir-label-on-edge ir:px-ir-1 ir:text-ir-ink' : `${MIDDLE[density] ?? MIDDLE['']} ir:text-ir-muted`}`;
}

/** A second press of a double press on a field's own label would take the focus off the field the first gave it, and pick the words. */
export function holdLabel(label: HTMLLabelElement): void {
  label.addEventListener('mousedown', event => {
    if (event.detail > 1) event.preventDefault();
  });
}

/** A field's own label in the tone `labeltone` asks for, in place of the colour it has. */
export function tonedLabel(classes: string, tone: string): string {
  return tone === '' ? classes : `${classes.replace(/ir:text-ir-(ink|muted)(?= |$)/g, '')} ir-tone-${tone}`.replace(/\s+/g, ' ').trim();
}

/**
 * Puts the brand's required mark at the end of a label's words, or takes it away. The span holds no text and is hidden from a
 * screen reader, so the label's name stays its words; the control itself says it is required. The stylesheet draws the mark.
 */
export function markRequired(label: HTMLElement, required: boolean, first = false): void {
  const there = label.querySelector(':scope > [data-ir-required]');
  if (!required) {
    there?.remove();
    return;
  }
  // Made anew, and the one there is kept only when it is the same: a server may have drawn it, and said more on it (0170).
  const made = document.createElement('span');
  made.setAttribute('data-ir-required', first ? 'start' : '');
  made.setAttribute('aria-hidden', 'true');
  const mark = there?.isEqualNode(made) === true ? there : made;
  if (mark !== there) there?.remove();
  if (first) {
    if (label.firstChild !== mark) label.prepend(mark);
  } else if (label.lastChild !== mark) label.append(mark);
}

/** An id of a field's second line, with whatever a drawing of its own starts its ids with. */
const LINE_ID = /ir-desc-\d+$/;
/** The second line each field has made or taken over. */
const fieldLines = new WeakMap<HTMLElement, HTMLSpanElement>();

/**
 * The line of words between a field's own label and its box: its `description`. It is read with the field, and it stands
 * before `before`, or last. With no words there is none. Call it before `wireControl`, which keeps what it ties.
 */
export function describeField(host: HTMLElement, control: HTMLElement, before: Node | null): void {
  const words = host.getAttribute('description') ?? '';
  const drawn = [...host.querySelectorAll<HTMLElement>(':scope > [data-ir-description]')];
  if (words === '' && drawn.length === 0) return;
  const others = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '' && !LINE_ID.test(id) && !drawn.some(one => one.id === id));
  let line = fieldLines.get(host);
  if (words !== '') {
    if (line === undefined) {
      line = document.createElement('span');
      line.setAttribute('data-ir-description', '');
      line.className = 'ir:block ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
      line.textContent = words;
      // One a server drew is taken over only when it is just the one made here, its id aside (0170).
      const server = drawn.find(one => LINE_ID.test(one.id));
      line.id = server?.id ?? nextId('ir-desc');
      if (server?.isEqualNode(line) === true) line = server as HTMLSpanElement;
      fieldLines.set(host, line);
    }
    if (line.textContent !== words) line.textContent = words;
  }
  for (const one of drawn) if (words === '' || one !== line) one.remove();
  if (words !== '' && line !== undefined) {
    if (line.parentElement !== host || (before !== null && line.nextSibling !== before)) host.insertBefore(line, before);
    others.unshift(line.id);
  }
  if (others.length > 0) control.setAttribute('aria-describedby', others.join(' '));
  else control.removeAttribute('aria-describedby');
}

/** The two ends of a field's box. */
export const ENDS = ['start', 'end'] as const;
type End = (typeof ENDS)[number];

/**
 * A field drawn as a box round its control and what stands at its ends: the box takes the field's edge, surface and ring, and
 * the control inside has none of its own. The `data-ir-field-box` rules in the stylesheet follow the control's own state.
 */
export const BOX = 'ir:ir-frame-field ir:flex ir:w-full ir:min-w-0 ir:min-h-ir-field ir:items-center ir:gap-ir-2 ir:rounded-ir-control ir:bg-ir-field-surface ir:px-ir-field-x ir:has-[[data-ir-affix=end]_button]:pe-ir-1';

/** A control's classes once it is in the box: the box draws the edge, so the control takes none of its own. */
export const inBox = (classes: string): string => `${classes.replace(/ir:(ir-focus|ir-frame-field|rounded-ir-control|bg-ir-field-surface|px-ir-field-x|min-h-ir-field|w-full)(?= |$)/g, '')} ir:flex-1 ir:self-stretch ir:border-0 ir:bg-transparent ir:px-0 ir:outline-none`;

/** What the page put in each end, where it is now: beside the control's parts, or already in the box. */
export function held(host: HTMLElement, end: End): HTMLElement[] {
  return [...host.querySelectorAll<HTMLElement>(`:scope > [data-ir-slot="${end}"], :scope > [data-ir-field-box] > [data-ir-affix] > [data-ir-slot="${end}"]`)];
}

/**
 * Moves a node without losing the focus and the caret inside it. Where the browser can move a node without taking it off the
 * page it does. Elsewhere the focus and the selection are put back after.
 */
export function moveKept(parent: Element, node: Element, before: Node | null = null): void {
  const active = focusedIn(node);
  const kept = active !== null && node.contains(active) ? (active as HTMLInputElement) : undefined;
  const move = (parent as { moveBefore?: (node: Node, before: Node | null) => void }).moveBefore;
  if (kept !== undefined && move !== undefined && node.isConnected && parent.isConnected) {
    move.call(parent, node, before);
    return;
  }
  const [from, to] = [kept?.selectionStart, kept?.selectionEnd];
  parent.insertBefore(node, before);
  if (kept === undefined) return;
  kept.focus({ preventScroll: true });
  if (typeof from === 'number' && typeof to === 'number') kept.setSelectionRange(from, to);
}

/** What a press is for itself, in a field's box. Anywhere else in the box, a press is a press on the field. */
const PRESSED = 'a, button, input, select, textarea, label, summary, [tabindex], [popover], [role]:not([role="img"], [role="presentation"])';

/** Marks the control a box is drawn round, or what wraps it, for the stylesheet: `data-ir-framed`. */
function framed(middle: HTMLElement | undefined, on: boolean): void {
  (middle?.firstElementChild?.localName === 'select' ? middle.firstElementChild : middle)?.toggleAttribute('data-ir-framed', on);
}

/** The box of one field, made when something first stands at an end and kept. */
export class FieldBox {
  readonly box = document.createElement('div');
  readonly #ends: Record<End, HTMLSpanElement>;

  constructor(control: () => HTMLElement | undefined) {
    this.box.setAttribute('data-ir-field-box', '');
    this.box.addEventListener('pointerdown', event => {
      const pressed = (event.target as Element).closest(PRESSED);
      if (pressed !== null && this.box.contains(pressed)) return;
      event.preventDefault();
      control()?.focus();
    });
    const made = (name: End): HTMLSpanElement => {
      const span = document.createElement('span');
      span.setAttribute('data-ir-affix', name);
      span.className = 'ir:flex ir:shrink-0 ir:items-center ir:gap-ir-1 ir:text-ir-muted ir:empty:hidden';
      return span;
    };
    this.#ends = { start: made('start'), end: made('end') };
  }

  /**
   * Puts the box on the page, the control and what goes with it in its middle, and what each end holds in its place. Nothing
   * that stays where it is is touched, and the control keeps the focus as it goes in.
   */
  frame(host: HTMLElement, middle: readonly HTMLElement[], step: string): void {
    const given = { start: held(host, 'start'), end: held(host, 'end') };
    const first = middle[0];
    framed(first, true);
    if (this.box.parentElement !== host) host.insertBefore(this.box, first?.parentElement === host ? first : null);
    const { start, end } = this.#ends;
    if (start.parentElement !== this.box) this.box.prepend(start);
    if (end.parentElement !== this.box) this.box.append(end);
    for (const node of middle) if (node.parentElement !== this.box) moveKept(this.box, node, end);
    for (const name of ENDS) {
      for (const one of given[name]) {
        if (one.parentElement !== this.#ends[name]) this.#ends[name].append(one);
        // Words and icons describe the field; a button says its own name.
        if (one.localName === 'ir-button' || one.localName === 'ir-toggle-button') continue;
        if (one.id === '') one.id = nextId('ir-affix');
        one.setAttribute('data-ir-said', '');
      }
    }
    // A box a server drew goes: what was in it is held again now.
    for (const old of host.querySelectorAll(':scope > [data-ir-field-box]')) if (old !== this.box) old.remove();
    // The box is the field a person sees, so a density step is its height. The base sets it on the control, which the box holds.
    this.box.className = step === '' ? BOX : `${BOX} ir-density-${step}`;
  }

  /** Takes the box away once nothing is left in either end, and puts the control back. */
  unframe(host: HTMLElement, middle: HTMLElement): void {
    if (this.box.parentElement !== host) return;
    framed(middle, false);
    moveKept(host, middle, this.box);
    this.box.remove();
  }
}

/** Where a field's own label sits. */
export const PLACES = ['above', 'inside', 'raised', 'within'] as const;
const ABOVE = 'ir:font-ir-body ir:text-ir-size-small ir:font-medium ir:text-ir-ink';

/** Where a field's own label sits, or nothing when it has none. */
export const labelPlaceOf = (field: HTMLElement): (typeof PLACES)[number] | undefined =>
  (field.getAttribute('label') ?? '') === '' ? undefined : (PLACES.find(place => place === field.getAttribute('labelplace')) ?? 'above');

/** Draws what is typed in a step of the brand's face scale (issue 355), in place of the body face. */
export function typedFace(control: HTMLElement, face: string): void {
  for (const name of [...control.classList]) if (name.startsWith('ir-face-')) control.classList.remove(name);
  control.classList.toggle('ir:font-ir-body', face === '');
  if (face !== '') control.classList.add(`ir-face-${face}`);
}

/** The two kinds of note that can be tied to a field. */
export type NoteKind = 'hint' | 'error';

/** The id a hint or an error takes, so its field can point at it. A second one of its kind for the field is numbered. */
export function noteId(field: string, kind: NoteKind, at = 1): string {
  return at === 1 ? `${field}-${kind}` : `${field}-${kind}-${at}`;
}

/** The most notes of one kind a field is tied to. Each is looked for by its id, so a field with one pays for no search. */
const MOST_NOTES = 4;

/** The notes of one kind written for a field, in the order they came. */
const notesOf = (page: Document | ShadowRoot, field: string, kind: NoteKind): HTMLElement[] =>
  Array.from({ length: MOST_NOTES }, (_, index) => page.getElementById(noteId(field, kind, index + 1))).filter(one => one !== null);

/** The id for this note: the one it has, or the first no other note of the field has taken. */
function freeNoteId(note: HTMLElement, field: string, kind: NoteKind): string {
  const page = rootOf(note);
  for (let at = 1; at <= MOST_NOTES; at += 1) {
    const there = page.getElementById(noteId(field, kind, at));
    if (there === null || there === note) return noteId(field, kind, at);
  }
  return noteId(field, kind);
}

/**
 * Ties a real control to the notes written for it.
 *
 * `field` is the name the page gave the field. The control takes it as its id, so a `field-label`
 * with the same `for` names it. A `field-hint` and a `field-error` with the same `for` are read out
 * with the field through `aria-describedby`. A field with an error is marked as not valid.
 */
export function wireControl(control: HTMLElement, field: string): void {
  if (field === '') {
    control.removeAttribute('id');
    control.removeAttribute('aria-describedby');
    mark(control, false);
    return;
  }
  control.id = field;
  // The tree the field is drawn in: a part in a shadow root keeps its notes there (0051).
  const page = rootOf(control);
  const notes: string[] = (['hint', 'error'] as const).flatMap(kind => notesOf(page, field, kind).map(note => note.id));
  // What stands in the field's box with it, such as a unit, is read with it.
  const around = control.parentElement;
  const box = around?.hasAttribute('data-ir-mid') === true ? around.parentElement : around;
  for (const said of box?.querySelectorAll(':scope > [data-ir-affix] > [data-ir-said]') ?? []) notes.push(said.id);
  // Why it is off is tied by its block, which does not draw again when a hint or an error arrives, so it is kept.
  for (const id of (control.getAttribute('aria-describedby') ?? '').split(' ')) if (LINE_ID.test(id) || page.getElementById(id)?.dataset['irReason'] !== undefined) notes.push(id);
  if (notes.length > 0) control.setAttribute('aria-describedby', notes.join(' '));
  else control.removeAttribute('aria-describedby');
  const wrong = erred(page, field);
  if (control.localName !== 'fieldset') {
    mark(control, wrong);
    // A field typed in parts says it on each part, since focus is never on the group (0202).
    for (const part of control.querySelectorAll<HTMLElement>('[data-ir-seg]')) mark(part, wrong);
    return;
  }
  // A group's one error is every field's in it (0172). The set itself takes no `aria-invalid`: its controls do.
  control.toggleAttribute('data-ir-wrong', wrong);
  for (const one of control.querySelectorAll<HTMLElement>('input, select, textarea')) mark(one, erred(page, one.id));
}

/** Whether an error with words is written for this field. */
const erred = (page: Document | ShadowRoot, field: string): boolean => field !== '' && notesOf(page, field, 'error').some(note => note.textContent !== '');

/** Marks a control as not valid, for an error of its own or of the group it stands in. */
function mark(control: HTMLElement, own: boolean): void {
  if (own || control.closest('fieldset[data-ir-wrong]') !== null) control.setAttribute('aria-invalid', 'true');
  else control.removeAttribute('aria-invalid');
}

/** Called by a hint or an error when it arrives, changes or leaves, so its field is tied again. */
export function rewire(note: HTMLElement, field: string): void {
  if (field === '') return;
  const control = rootOf(note).getElementById(field);
  if (control !== null) wireControl(control, field);
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * The shared base for a field built on one real control.
 *
 * Every such field has the settings `field` (its name on the page, for labels and notes to point at),
 * `name` (the name its value is sent under), `value` and `required`. It raises `change` with its value.
 * It holds no label of its own. A `field-label` names it, and the check refuses a field without one.
 */
export abstract class IrField<C extends Control> extends IrBlock {
  #control: C | undefined;
  #applied: string | null = null;
  /** What it shows, and what it showed before a person last changed it. A choice goes back to it after a save that did not work (0093). */
  #shown: string | undefined;
  earlier: string | undefined;
  /** The value the page gave before a person first typed, which a reset goes back to. */
  #started: string | undefined;
  #typed = false;

  /** Makes the real control. Called once. */
  protected abstract make(): C;

  /** What the `change` event carries as `value`. */
  protected read(control: C): unknown {
    return control.value;
  }

  /** What the `change` event carries. */
  protected said(control: C): Readonly<Record<string, unknown>> {
    return { value: this.read(control) };
  }

  /** Puts a new control into the block. What the page put at its ends stays; anything drawn before, such as a server's parts, goes. */
  protected place(control: C): void {
    for (const child of [...this.children]) if (!child.hasAttribute('data-ir-slot') && !child.hasAttribute('data-ir-field-box')) child.remove();
    this.prepend(control);
  }

  #box: FieldBox | undefined;
  #label: HTMLLabelElement | undefined;
  #watched: C | undefined;

  /** Where the block's own label sits, or nothing when it has none and a `field-label` names it. */
  protected labelPlace(): (typeof PLACES)[number] | undefined {
    return (this.getAttribute('label') ?? '') === '' ? undefined : this.choice('labelplace', PLACES, 'above');
  }

  /** The classes of the block itself, for where its label sits. */
  protected shape(): string {
    const place = this.labelPlace();
    return place === undefined ? 'ir:block' : place === 'above' ? 'ir:flex ir:flex-col ir:gap-ir-2' : 'ir:relative ir:block';
  }

  /**
   * Draws what a field may hold besides its control: its own label, and a box with what the page put at its start and end
   * (0172). A field with neither is left exactly as it is. `middle` is what stands in the box: the control, or what wraps it.
   * Says whether the control is in a box.
   */
  protected furnish(control: C, middle: HTMLElement = control): boolean {
    const boxed = held(this, 'start').length + held(this, 'end').length > 0;
    this.watchChildren(() => {
      if (this.querySelector(':scope > [data-ir-slot="start"], :scope > [data-ir-slot="end"]') !== null) this.redraw();
    });
    if (boxed) {
      this.#box ??= new FieldBox(() => this.#watched);
      this.#box.frame(this, [middle], this.scaleStep('density', ''));
    } else this.#box?.unframe(this, middle);
    const place = this.labelPlace();
    if (place === undefined) {
      this.#label?.remove();
      this.#label = undefined;
      for (const one of this.querySelectorAll(':scope > label')) one.remove();
    } else {
      // A field drawn on a server already holds its label. Only what is written here stays on it (0170).
      if (this.#label === undefined) {
        const server = this.querySelector<HTMLLabelElement>(':scope > label');
        for (const name of server?.getAttributeNames() ?? []) if (name !== 'class' && name !== 'for') server?.removeAttribute(name);
        this.#label = server ?? document.createElement('label');
        holdLabel(this.#label);
      }
      for (const one of this.querySelectorAll(':scope > label')) if (one !== this.#label) one.remove();
      if (this.firstChild !== this.#label) this.prepend(this.#label);
      this.#label.htmlFor = this.getAttribute('field') ?? '';
      // The words, and after them at most the mark of a required field.
      const text = this.getAttribute('label') ?? '';
      const [words, ...rest] = this.#label.childNodes;
      if (words?.nodeType !== 3 || words.textContent !== text || rest.length > 1 || rest.some(node => !(node instanceof Element && node.hasAttribute('data-ir-required')))) this.#label.textContent = text;
      markRequired(this.#label, this.flag('required'));
    }
    if (this.#watched !== control) {
      this.#watched = control;
      for (const name of ['focus', 'blur', 'input', 'change']) control.addEventListener(name, () => this.lift());
    }
    describeField(this, control, [...this.children].find(one => one === middle || one.hasAttribute('data-ir-field-box')) ?? null);
    // What stands in the box is read with the control, once it is there.
    wireControl(control, this.getAttribute('field') ?? '');
    this.lift();
    return boxed;
  }

  /** Whether the control shows something with nothing typed, so a label inside must not rest on it. */
  protected filled(control: C): boolean {
    // A date or a time field always shows its parts.
    return control.value !== '' || control.type === 'date' || control.type === 'time';
  }

  /** A label inside the field rests in it, and lifts onto its border while the field has focus or something in it. */
  protected lift(): void {
    const label = this.#label;
    const control = this.#watched;
    const place = this.labelPlace();
    if (label === undefined || control === undefined || place === undefined) return;
    const lifted = place === 'raised' || focusedIn(control) === control || this.filled(control) || held(this, 'start').length > 0;
    label.className = tonedLabel(place === 'above' ? ABOVE : floatingLabel(lifted, place === 'within', this.scaleStep('density', '')), this.scaleStep('labeltone', ''));
  }

  /** The real control, made once and kept in step with the shared settings. */
  protected control(): C {
    let control = this.#control;
    // Made once and kept: if something took it out, the same one goes back (0053).
    if (control !== undefined && !this.contains(control)) this.place(control);
    if (control === undefined) {
      const made = this.make();
      made.addEventListener('input', () => (this.#typed = true));
      made.addEventListener('change', event => {
        this.#typed = true;
        // The browser's own change event carries no value. Stop it here and raise the declared one.
        event.stopPropagation();
        const detail = this.said(made);
        const value = detail['value'];
        // An emptied number field has no number to give.
        if (typeof value === 'number' && Number.isNaN(value)) return;
        this.earlier = this.#shown;
        this.#shown = made.value;
        this.raise('change', detail);
      });
      this.place(made);
      this.#control = made;
      this.#applied = null;
      control = made;
    }
    control.name = this.getAttribute('name') ?? '';
    control.required = this.flag('required');
    wireControl(control, this.getAttribute('field') ?? '');
    return control;
  }

  /** Makes the next `applyValue` hand the setting over again. */
  protected forgetValue(): void {
    this.#applied = null;
    this.#shown = undefined;
  }

  /** Shows this value without telling the page, as when a save did not work (0093). No value is how the browser starts it. */
  protected show(value: unknown): void {
    const control = this.#control;
    if (control === undefined) return;
    control.value = value === undefined || value === null ? '' : String(value);
    this.#shown = control.value;
    this.lift();
  }

  /** Back to how it started, after its form was reset. */
  startAgain(): void {
    this.#typed = false;
    this.show(this.#started ?? this.getAttribute('value') ?? undefined);
  }

  /** Hands the `value` setting to the control, but only when the setting itself has changed. What a person typed is kept. */
  protected applyValue(control: C): void {
    const value = this.getAttribute('value');
    if (value !== this.#applied) {
      this.#applied = value;
      if (!this.#typed && value !== null) this.#started = value;
      // A date with one part cleared has no value. Writing that nothing back would clear the parts still typed (0086).
      if (value !== null && control.value !== value) control.value = value;
      this.#shown = undefined;
    }
    this.#shown ??= control.value;
  }
}

/**
 * The shared base for a field built on one real `<input>`. A field says which type of input it is,
 * how it looks, and which of its settings are handed straight to the input.
 */
export abstract class IrInputField extends IrField<HTMLInputElement> {
  protected abstract readonly type: string;
  protected readonly drawnAs: string = FIELD_CLASSES;
  protected readonly passed: readonly string[] = [];

  protected override make(): HTMLInputElement {
    const input = document.createElement('input');
    input.type = this.type;
    return input;
  }

  protected override update(): void {
    // A maxwidth step stops the field short of its row, at the brand's step (issue 228). With none it takes the whole width.
    this.paint(`${this.shape()} ir:min-w-0 ${fieldLook(this)} ${this.space(['fieldpadding'])} ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))}`);
    const input = this.control();
    input.className = this.drawnAs;
    // The room above and below and the size of the typed words are steps, as a text field's are. A field with no such setting keeps its look.
    const room = this.scaleStep('paddingblock', '');
    if (room !== '') {
      input.classList.remove('ir:py-ir-2');
      input.classList.add(`ir-paddingblock-${room}`);
    }
    const sized = this.looks(['size']).split(' ').filter(name => name !== '');
    if (sized.length > 0) {
      input.classList.remove('ir:text-ir-size-body');
      input.classList.add(...sized);
    }
    for (const name of this.passed) this.pass(input, name, this.getAttribute(name));
    this.applyValue(input);
    this.dress(input);
    // Last, so a label inside the field never sits on a value the page gave.
    if (this.furnish(input)) input.className = inBox(input.className);
  }

  /** Lets a field change how its input looks, before it goes into a box. */
  protected dress(_input: HTMLInputElement): void {}
}

/**
 * The shared base for a hint or an error under a field. Prop: `for`. Text slot: `text`.
 * It draws a real `<p>` and ties itself to the field, so a screen reader reads it out with the field.
 */
export abstract class IrNote extends IrBlock {
  // It ties itself to its field by the field's id, which it can find only on the page, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  protected abstract readonly noteKind: NoteKind;
  protected abstract readonly drawnAs: string;
  #field = '';

  /** The words to show: the `text` slot, unless the note has something else to say for now. */
  protected words(): string {
    return this.getAttribute('text') ?? '';
  }

  /** Lets a note add a symbol to its words. */
  protected decorate(_note: HTMLParagraphElement): void {}

  /** Whether the note already shows what `decorate` adds. */
  protected decorated(_note: HTMLParagraphElement): boolean {
    return true;
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const note = this.inner('p');
    const field = this.getAttribute('for') ?? '';
    if (field === '') note.removeAttribute('id');
    else note.id = freeNoteId(note, field, this.noteKind);
    note.className = this.scaleStep('size', '') === '' ? this.drawnAs : this.drawnAs.replace('ir:text-ir-size-small', this.looks(['size']));
    // The words are written again only when they changed, so drawing the note again on the page takes nothing out (issue 184).
    const text = this.words();
    if (note.textContent !== text || !this.decorated(note)) {
      note.textContent = text;
      this.decorate(note);
    }
    if (this.#field !== field) rewire(this, this.#field);
    this.#field = field;
    rewire(this, field);
  }

  disconnectedCallback(): void {
    rewire(this, this.#field);
  }
}
