import { reflect } from './base.ts';
import { layJson } from './json-layout.ts';
import { FIELD_BASE, IrField, fieldLook, inBox, reaches, typedFace } from './field.ts';
import { Marks } from './marks.ts';

/**
 * `ir-text-area`: several lines of typed input. Props: `field`, `name`, `value`, `required`, `rows`, `maxrows`, `resize`, `paddingblock`, `readonly`, `minlength`, `maxlength`, `format`. Text slots: `placeholder`, `invalid`. Event: `change` with `{ value }`.
 *
 * It grows with what is typed where the browser can do that itself. Elsewhere it can be dragged taller.
 */
export class IrTextArea extends IrField<HTMLTextAreaElement> {
  static readonly observedAttributes = ['fieldpadding', 'field', 'name', 'value', 'required', 'disabled', 'reason', 'tap', 'maxwidth', 'placeholder', 'look', 'fullwidth', 'size', 'label', 'labelplace', 'rows', 'maxrows', 'resize', 'paddingblock', 'readonly', 'minlength', 'maxlength', 'format', 'invalid', 'face', 'signs', 'description', 'slotplace', 'labeltone', 'signlook'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare required: string;

  /** The browser's message on the field is this block's own, so it is this block's to take off again. */
  #refused = false;

  #marks: Marks | undefined;

  protected override make(): HTMLTextAreaElement {
    const area = document.createElement('textarea');
    // Before the base's own listener, so the page is told the words as they are set out.
    area.addEventListener('change', () => this.#layOut(area));
    area.addEventListener('input', () => this.#judge(area));
    return area;
  }

  /** Sets JSON out on lines as the field is left. Only the space between its parts changes. */
  #layOut(area: HTMLTextAreaElement): void {
    if (this.getAttribute('format') !== 'json' || area.readOnly) return;
    const laid = layJson(area.value);
    if (laid !== undefined && laid !== area.value) area.value = laid;
    this.#judge(area);
  }

  /** Puts the page's words on a field that does not fit its rules. The browser checks the length; JSON is read here. */
  #judge(area: HTMLTextAreaElement): void {
    if (this.#refused) {
      area.setCustomValidity('');
      this.#refused = false;
    }
    const words = this.getAttribute('invalid');
    const unread = this.getAttribute('format') === 'json' && area.value.trim() !== '' && layJson(area.value) === undefined;
    if (words === null || words === '' || !(unread || area.validity?.tooShort === true)) return;
    area.setCustomValidity(words);
    this.#refused = true;
  }

  protected override update(): void {
    this.paint(`${this.shape()} ir:min-w-0 ${fieldLook(this)} ${this.space(['fieldpadding'])} ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))}`);
    const area = this.control();
    // Its least height is the brand's for a text area, not a one-line field's.
    const size = this.looks(['size']);
    const base = size === '' ? FIELD_BASE : FIELD_BASE.replace('ir:text-ir-size-body', size);
    const rows = this.count('rows');
    const most = this.count('maxrows');
    const room = this.scaleStep('paddingblock', '');
    const resize = this.choice('resize', ['', 'none', 'vertical'] as const, '');
    // With rows it is as tall as its lines; without, at least the brand's height.
    const least = rows === undefined && most === undefined ? 'ir:min-h-ir-area' : '';
    const handle = resize === 'none' ? 'ir:resize-none' : resize === 'vertical' ? 'ir:resize-y' : 'ir:resize-y ir:supports-[field-sizing:content]:resize-none';
    area.className = `${base.replace(' ir:min-h-ir-field', '')} ir:block ${least} ${handle} ${room === '' ? 'ir:py-ir-3' : `ir-paddingblock-${room}`} ir:[field-sizing:content]`.replace(/\s+/g, ' ');
    // The lines are counted by the stylesheet (`data-ir-rows`, `data-ir-maxrows`); `rows` is for a browser that does not grow it.
    this.pass(area, 'rows', rows);
    // Not `pass`, which takes an empty attribute off.
    area.toggleAttribute('data-ir-rows', rows !== undefined);
    area.toggleAttribute('data-ir-maxrows', most !== undefined);
    for (const [name, count] of [['--ir-rows', rows], ['--ir-maxrows', most]] as const) {
      if (count === undefined) area.style.removeProperty(name);
      else area.style.setProperty(name, String(count));
    }
    if ((rows !== undefined || most !== undefined) && room !== '') area.style.setProperty('--ir-pad', `var(--space-${room})`);
    else area.style.removeProperty('--ir-pad');
    typedFace(area, this.scaleStep('face', ''));
    this.pass(area, 'placeholder', this.getAttribute('placeholder'));
    this.pass(area, 'minlength', this.count('minlength'));
    this.pass(area, 'maxlength', this.count('maxlength'));
    this.pass(area, 'readonly', this.flag('readonly') ? 'readonly' : null);
    this.applyValue(area);
    this.#judge(area);
    if (this.furnish(area)) {
      area.className = inBox(area.className);
      // What stands at the ends lines up with the first line of words.
      area.parentElement?.classList.add('ir:items-start');
    }
    const signs = this.getAttribute('signs') ?? '';
    if (signs !== '') {
      // The copy is placed by the box's own place, so what holds the box is what it is placed in.
      area.parentElement?.classList.add('ir:relative');
      (this.#marks ??= new Marks(area)).draw(signs, this.getAttribute('signlook') === 'tokens');
    } else {
      this.#marks?.remove();
      this.#marks = undefined;
    }
  }
}

reflect(IrTextArea);
