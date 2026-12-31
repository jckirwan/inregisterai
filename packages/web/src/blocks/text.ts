import { ownValue } from '../own.ts';
import { IrBlock, reflect } from './base.ts';

// What the text is drawn in when a page names no step. A step of the size, weight, face or tone scale takes the place of each.
const DEFAULTS = { size: 'ir:text-ir-size-body', tone: 'ir:text-ir-ink' } as const;
/** `body` was the old name of the text tone, until the check refuses it (0024). */
const OLD_TONES: Readonly<Record<string, string>> = { body: 'text' };

/**
 * `ir-text`: a line or paragraph of text. Props: `size`, `weight`, `face`, `tone`, `leading`, `tracking` and `measure` (steps of
 * brand scales; `size` and `leading` may also take a step per screen, such as `"small lg:body"`), `case`, `align`, `clamp`, `truncate`, `numbers`, `reserve`, `keeplines` and `struck`. Text slots: `text` and `strucklabel`, what a screen reader hears before struck words.
 *
 * `measure` is how long a line may run before it wraps. Left out it is the regular step, 70 characters in every sample brand.
 *
 * `reserve` keeps one line of the text's own line height when it has no words, so a row of cards stays even when one has
 * nothing to say (issue 294). While it is empty it is hidden from a screen reader. Never give a word of only spaces instead (IR218).
 */
export class IrText extends IrBlock {
  static readonly observedAttributes = ['text', 'size', 'weight', 'face', 'tone', 'leading', 'tracking', 'measure', 'case', 'align', 'clamp', 'truncate', 'numbers', 'unseen', 'reserve', 'keeplines', 'struck', 'strucklabel', 'motion'] as const;

  declare text: string;
  declare tone: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare leading: string;
  declare tracking: string;
  declare case: string;
  declare align: string;
  declare clamp: string;
  declare truncate: string;
  declare numbers: string;
  declare measure: string;
  declare unseen: string;
  declare reserve: string;
  declare keeplines: string;
  declare struck: string;
  declare strucklabel: string;
  declare motion: string;

  protected override update(): void {
    this.paint(this.flag('unseen') ? 'ir:sr-only' : 'ir:block');
    const paragraph = this.inner('p');
    const size = this.scaleStep('size', '');
    // A step, or a step per screen such as "small lg:body" (0040, issue 145): each part reads the same brand setting at every screen.
    const sized = this.space(['size']);
    const tone = this.scaleStep('tone', '');
    const named = ownValue(OLD_TONES, tone) ?? tone;
    // A leading step takes the place of the lede's own line height, so the two never meet on one paragraph.
    // With no leading or tracking step, the lines stand the brand's body leading apart and the letters the brand's body tracking.
    const own = `${sized === '' ? DEFAULTS.size : ''} ${named === '' ? DEFAULTS.tone : ''} ${size === 'lede' ? `${this.space(['leading']) === '' ? 'ir:leading-snug' : ''} ir:text-pretty` : this.hasAttribute('leading') ? '' : 'ir:leading-(--body-leading,inherit)'} ${this.hasAttribute('tracking') ? '' : 'ir:tracking-(--body-tracking,inherit)'}`;
    const looks = [sized, this.looks(['weight', 'face', 'leading', 'tracking']), this.letterCase(), named === '' ? '' : `ir-tone-${named}`].join(' ');
    // With `keeplines` it keeps room for every line of its clamp, so cards in a row line up when the words fill fewer.
    const lines = this.flag('keeplines') ? (this.getAttribute('clamp') ?? '') : '';
    const reserve = this.flag('reserve') || lines !== '';
    const words = this.getAttribute('text') ?? '';
    paragraph.className = `ir:font-ir-body ir-measure-${this.scaleStep('measure', 'regular')} ${own} ${looks}${lines !== '' ? ' ir:ir-keep-lines' : reserve ? ' ir:min-h-lh' : ''} ${this.behave()}`;
    const said = this.getAttribute('strucklabel') ?? '';
    // A line through words is not read out, so without words to say what it means nothing is struck (issue 355).
    if (this.flag('struck') && said !== '' && words !== '') {
      const label = document.createElement('span');
      label.dataset['irStruck'] = '';
      label.className = 'ir:sr-only';
      label.textContent = `${said}: `;
      const struck = document.createElement('s');
      struck.textContent = words;
      this.fillWith(paragraph, [label, struck]);
    } else if (this.getAttribute('motion') === 'shimmer' && words !== '') {
      // The words stay in the muted shade and a band of the ink shade crosses them, both readable (0201).
      paragraph.classList.add('ir-shimmer');
      const light = document.createElement('span');
      light.className = 'ir-shimmer-light';
      light.setAttribute('aria-hidden', 'true');
      const lit = document.createElement('span');
      lit.textContent = words;
      light.append(lit);
      this.fillWith(paragraph, [document.createTextNode(words), light]);
    } else this.setText(paragraph, words);
    // Kept room with nothing in it says nothing: a screen reader passes over it until words arrive.
    if (reserve && words.trim() === '') paragraph.setAttribute('aria-hidden', 'true');
    else paragraph.removeAttribute('aria-hidden');
  }
}

reflect(IrText);
