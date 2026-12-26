import { IrBlock } from './base.ts';
import { rootOf } from './root.ts';

/** The look every typed field shares. Each value is a brand setting. */
export const FIELD_BASE =
  'ir:ir-focus ir:ir-frame-field ir:min-h-ir-field ir:w-full ir:min-w-0 ir:rounded-ir-control ir:bg-ir-field-surface ir:px-ir-field-x ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';

/** A one-line field: the shared look with room above and below the words. */
export const FIELD_CLASSES = `${FIELD_BASE} ir:py-ir-2`;

/**
 * A field's own look, as the settings it points at for itself, so it takes no rules of its own. Unset, the brand's field
 * settings draw it. The check holds a field's floors on each fill a page asks for.
 */
const LINE_UNDER = '0 0 var(--rule-width) 0';
const FIELD_LOOKS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  outlined: { '--field-surface': 'var(--color-surface)', '--field-border-width': 'var(--rule-width)' },
  filled: { '--field-surface': 'var(--ir-chosen-fill, var(--field-filled-surface))', '--field-border-width': LINE_UNDER },
  underlined: { '--field-surface': 'transparent', '--field-border-width': LINE_UNDER, '--radius-control': '0px' },
  // No edge at rest (0117). The edge keeps its width, so the field is as tall as the rest, and comes back under a pointer, in use and for an error.
  bare: { '--field-surface': 'transparent', '--field-line': 'transparent' },
};

export function fieldLook(holder: HTMLElement): void {
  const settings = FIELD_LOOKS[holder.getAttribute('look') ?? ''] ?? {};
  for (const name of ['--field-surface', '--field-border-width', '--radius-control', '--field-line']) {
    const value = Object.hasOwn(settings, name) ? settings[name] : undefined;
    if (value !== undefined) holder.style.setProperty(name, value);
    else if (holder.style.getPropertyValue(name) !== '') holder.style.removeProperty(name);
  }
}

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
 * A label inside its field's own box (0063): it rests in the field, and lifts onto the border once the field has words.
 * The same look for a typed field and a select, so the two stand beside each other.
 */
export function floatingLabel(lifted: boolean): string {
  return `ir:font-ir-body ir:pointer-events-none ir:absolute ir:z-10 ir:origin-left ir:start-(--field-padding-inline) ir:ms-(--field-border-width) ir:-translate-y-1/2 ir:text-ir-size-body ${lifted ? 'ir:top-0 ir:scale-75 ir-label-on-edge ir:px-ir-1 ir:text-ir-ink' : 'ir:top-[calc(var(--field-height)/2)] ir:text-ir-muted'}`;
}

/**
 * Puts the brand's required mark at the end of a label's words, or takes it away. The span holds no text and is hidden from a
 * screen reader, so the label's name stays its words; the control itself says it is required. The stylesheet draws the mark.
 */
export function markRequired(label: HTMLElement, required: boolean): void {
  let mark = label.querySelector(':scope > [data-ir-required]');
  if (!required) {
    mark?.remove();
    return;
  }
  if (mark === null) {
    mark = document.createElement('span');
    mark.setAttribute('data-ir-required', '');
    mark.setAttribute('aria-hidden', 'true');
  }
  if (label.lastChild !== mark) label.append(mark);
}

/** Draws what is typed in a step of the brand's face scale (issue 355), in place of the body face. */
export function typedFace(control: HTMLElement, face: string): void {
  for (const name of [...control.classList]) if (name.startsWith('ir-face-')) control.classList.remove(name);
  control.classList.toggle('ir:font-ir-body', face === '');
  if (face !== '') control.classList.add(`ir-face-${face}`);
}

/** The two kinds of note that can be tied to a field. */
export type NoteKind = 'hint' | 'error';

/** The id a hint or an error takes, so its field can point at it. */
export function noteId(field: string, kind: NoteKind): string {
  return `${field}-${kind}`;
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
    control.removeAttribute('aria-invalid');
    return;
  }
  control.id = field;
  // The tree the field is drawn in: a part in a shadow root keeps its notes there (0051).
  const page = rootOf(control);
  const notes: string[] = (['hint', 'error'] as const).map(kind => noteId(field, kind)).filter(id => page.getElementById(id) !== null);
  // What stands in the field's box with it, such as a unit, is read with it.
  for (const held of control.parentElement?.querySelectorAll(':scope > [data-ir-affix] > [data-ir-said]') ?? []) notes.push(held.id);
  // Why it is off is tied by its block, which does not draw again when a hint or an error arrives, so it is kept.
  for (const id of (control.getAttribute('aria-describedby') ?? '').split(' ')) if (page.getElementById(id)?.dataset['irReason'] !== undefined) notes.push(id);
  if (notes.length > 0) control.setAttribute('aria-describedby', notes.join(' '));
  else control.removeAttribute('aria-describedby');
  if ((page.getElementById(noteId(field, 'error'))?.textContent ?? '') !== '') control.setAttribute('aria-invalid', 'true');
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

  /** Makes the real control. Called once. */
  protected abstract make(): C;

  /** What the `change` event carries as `value`. */
  protected read(control: C): unknown {
    return control.value;
  }

  /** Puts a new control into the block. */
  protected place(control: C): void {
    this.replaceChildren(control);
  }

  /** The real control, made once and kept in step with the shared settings. */
  protected control(): C {
    let control = this.#control;
    // Made once and kept: if something took it out, the same one goes back (0053).
    if (control !== undefined && !this.contains(control)) this.place(control);
    if (control === undefined) {
      const made = this.make();
      made.addEventListener('change', event => {
        // The browser's own change event carries no value. Stop it here and raise the declared one.
        event.stopPropagation();
        const value = this.read(made);
        // An emptied number field has no number to give.
        if (typeof value === 'number' && Number.isNaN(value)) return;
        this.earlier = this.#shown;
        this.#shown = made.value;
        this.raise('change', { value });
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
  }

  /** Hands the `value` setting to the control, but only when the setting itself has changed. What a person typed is kept. */
  protected applyValue(control: C): void {
    const value = this.getAttribute('value');
    if (value !== this.#applied) {
      this.#applied = value;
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
    this.paint(`ir:block ir:min-w-0 ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))}`);
    fieldLook(this);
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
  }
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
    else note.id = noteId(field, this.noteKind);
    note.className = this.drawnAs;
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
