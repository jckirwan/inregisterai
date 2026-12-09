import { IrBlock, reflect } from './base.ts';

const TONES = ['body', 'muted'] as const;

const TONE_CLASSES: Readonly<Record<(typeof TONES)[number], string>> = {
  body: 'text-ir-ink',
  muted: 'text-ir-muted',
};

const SIZES = ['body', 'lede'] as const;

const SIZE_CLASSES: Readonly<Record<(typeof SIZES)[number], string>> = {
  body: 'text-ir-size-body',
  lede: 'text-[length:var(--text-lede)] leading-snug text-pretty',
};

/** `ir-text`: a line or paragraph of text. Props: `tone` and `size`. Text slot: `text`. */
export class IrText extends IrBlock {
  static readonly observedAttributes = ['text', 'tone', 'size'] as const;

  declare text: string;
  declare tone: string;
  declare size: string;

  protected override update(): void {
    this.paint('block');
    const paragraph = this.inner('p');
    paragraph.className = `font-ir-body max-w-[70ch] ${SIZE_CLASSES[this.choice('size', SIZES, 'body')]} ${TONE_CLASSES[this.choice('tone', TONES, 'body')]}`;
    paragraph.textContent = this.getAttribute('text') ?? '';
  }
}

reflect(IrText);
