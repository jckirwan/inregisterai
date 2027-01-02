import { ownValue } from '../own.ts';
import { IrBlock, reflect } from './base.ts';

// What the text is drawn in when a page names no step. A step of the size, weight, face or tone scale takes the place of each.
const DEFAULTS = { size: 'ir:text-ir-size-body', tone: 'ir:text-ir-ink' } as const;
/** `body` was the old name of the text tone, until the check refuses it (0024). */
const OLD_TONES: Readonly<Record<string, string>> = { body: 'text' };

/** How many letters stay at the end of a line cut in the middle: enough for the end of a file's name. */
const TAIL = 8;

/**
 * A line cut at its start or in its middle, drawn with CSS alone, so nothing is measured. Cut in the middle it is two parts, of
 * which the first gives way; a screen reader hears the words whole, once.
 */
function cutAt(cut: 'start' | 'middle', words: string): Node[] {
  if (cut === 'start') {
    const line = document.createElement('span');
    line.className = 'ir:ir-cut-start';
    const own = document.createElement('bdi');
    own.textContent = words;
    line.append(own);
    return [line];
  }
  const said = document.createElement('span');
  said.className = 'ir:sr-only ir:select-none';
  said.textContent = words;
  const letters = Array.from(words);
  const tail = Math.min(TAIL, Math.floor(letters.length / 2));
  const shown = document.createElement('span');
  shown.className = 'ir:ir-cut-middle';
  shown.setAttribute('aria-hidden', 'true');
  const head = document.createElement('span');
  head.textContent = letters.slice(0, letters.length - tail).join('');
  const end = document.createElement('span');
  end.textContent = letters.slice(letters.length - tail).join('');
  shown.append(head, end);
  return [said, shown];
}

/**
 * `ir-text`: a line or paragraph of text. Props: `size`, `weight`, `face`, `tone`, `leading`, `tracking` and `measure` (steps of
 * brand scales; `size` and `leading` may also take a step per screen, such as `"small lg:body"`), `case`, `align`, `clamp`, `truncate`, `numbers`, `reserve`, `keeplines`, `struck`, `wrap`, `cut` (where a truncated line loses its words) and `gradient`. Text slots: `text` and `strucklabel`, what a screen reader hears before struck words.
 *
 * `measure` is how long a line may run before it wraps. Left out it is the regular step, 70 characters in every sample brand.
 *
 * With `unseen` the words are read aloud and not drawn, and are not a paragraph, so hidden words may stand beside others.
 *
 * `reserve` keeps one line of the text's own line height when it has no words, so a row of cards stays even when one has
 * nothing to say (issue 294). While it is empty it is hidden from a screen reader. Never give a word of only spaces instead (IR218).
 */
export class IrText extends IrBlock {
  static readonly observedAttributes = ['text', 'size', 'weight', 'face', 'tone', 'leading', 'tracking', 'measure', 'case', 'align', 'clamp', 'truncate', 'numbers', 'unseen', 'reserve', 'keeplines', 'struck', 'strucklabel', 'motion', 'wrap', 'cut', 'gradient'] as const;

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
    // Words that are only heard are no paragraph of the page (0321). A role put on them, such as by a behaviour, stands.
    const unseen = this.flag('unseen');
    if (unseen && !paragraph.hasAttribute('role')) paragraph.setAttribute('role', 'none');
    else if (!unseen && paragraph.getAttribute('role') === 'none') paragraph.removeAttribute('role');
    const size = this.scaleStep('size', '');
    // A step, or a step per screen such as "small lg:body" (0040, issue 145): each part reads the same brand setting at every screen.
    const sized = this.space(['size']);
    const tone = this.scaleStep('tone', '');
    const named = ownValue(OLD_TONES, tone) ?? tone;
    // A leading step takes the place of the lede's own line height, so the two never meet on one paragraph.
    // With no leading or tracking step, the lines stand the brand's body leading apart and the letters the brand's body tracking.
    const wrap = this.choice('wrap', ['wrap', 'balance', 'pretty', ''] as const, '');
    const own = `${sized === '' ? DEFAULTS.size : ''} ${named === '' ? DEFAULTS.tone : ''} ${size === 'lede' ? `${this.space(['leading']) === '' ? 'ir:leading-snug' : ''} ${wrap === '' ? 'ir:text-pretty' : ''}` : this.hasAttribute('leading') ? '' : 'ir:leading-(--body-leading,inherit)'} ${this.hasAttribute('tracking') ? '' : 'ir:tracking-(--body-tracking,inherit)'}`;
    const looks = [sized, this.looks(['weight', 'face', 'leading', 'tracking']), this.letterCase(), named === '' ? '' : `ir-tone-${named}`].join(' ');
    // With `keeplines` it keeps room for every line of its clamp, so cards in a row line up when the words fill fewer.
    const lines = this.flag('keeplines') ? (this.getAttribute('clamp') ?? '') : '';
    const reserve = this.flag('reserve') || lines !== '';
    const words = this.getAttribute('text') ?? '';
    const cut = this.flag('truncate') ? this.choice('cut', ['end', 'start', 'middle'] as const, 'end') : 'end';
    // A line cut at its start or middle is cut by the parts inside it, so the paragraph is not clamped itself.
    const behaves = cut === 'end' ? this.behave() : this.behave().replace('ir:ir-clamp-1', '');
    const wrapped = wrap === '' ? '' : wrap === 'wrap' ? ' ir:text-wrap' : wrap === 'balance' ? ' ir:text-balance' : ' ir:text-pretty';
    paragraph.className = `ir:font-ir-body ir-measure-${this.scaleStep('measure', 'regular')} ${own} ${looks}${lines !== '' ? ' ir:ir-keep-lines' : reserve ? ' ir:min-h-lh' : ''}${wrapped}${this.flag('gradient') ? ' ir:ir-words-fill' : ''} ${behaves}`;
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
    } else if (cut !== 'end' && words !== '') this.fillWith(paragraph, cutAt(cut, words));
    else this.setText(paragraph, words);
    // Kept room with nothing in it says nothing: a screen reader passes over it until words arrive.
    if (reserve && words.trim() === '') paragraph.setAttribute('aria-hidden', 'true');
    else paragraph.removeAttribute('aria-hidden');
  }
}

reflect(IrText);
