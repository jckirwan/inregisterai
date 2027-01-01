import { IrBlock, reflect } from './base.ts';
import { dressBar, drawBar, dropBar, FINISHES, toneColour } from './bar-look.ts';
import { drawRing, dropRing, ringBlock, sectionsOf, sectionWords, SWEEPS } from './ring.ts';

/**
 * `ir-progress`: how far along a task is. Props: `value`, `max`, `fill`, `tone`, `thickness`, `round`, `track`; on a bar `finish`,
 * `upright`, `boxheight`; `width`; on a ring or an arc `sections`, `sweep`, `turning`, `size`, `weight`, `numbertone`, `wordsplace`.
 * Text slots: `label` (required), `valuewords` (what a screen reader says for the value, with `{value}` and `{max}`).
 *
 * It draws the browser's own `<progress>`, or with `look` a ring or an arc beside it, with `words` in the middle (0181). With no `value` it shows that work is going on without saying how far.
 * The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrProgress extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'max', 'fill', 'tone', 'thickness', 'round', 'track', 'finish', 'upright', 'boxheight', 'look', 'width', 'sections', 'sweep', 'turning', 'size', 'weight', 'numbertone', 'wordsplace', 'words', 'valuewords'] as const;

  declare label: string;
  declare value: string;
  declare max: string;
  declare fill: string;
  declare look: string;
  declare width: string;
  declare words: string;
  declare valuewords: string;
  declare tone: string;
  declare thickness: string;
  declare round: string;
  declare track: string;
  declare finish: string;
  declare upright: string;
  declare boxheight: string;
  declare sections: unknown;
  declare sweep: string;
  declare turning: string;
  declare size: string;
  declare weight: string;
  declare numbertone: string;
  declare wordsplace: string;

  /** The one `<progress>`, kept whichever look the block takes. */
  #control: HTMLProgressElement | undefined;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    // A ring's sections are a list, so what a server drew of them is left until they are handed over here.
    if (this.sections === '' && this.querySelector(':scope svg') !== null && this.leftToDrawer()) return;
    const fill = this.scaleStep('fill', '') === '' ? '' : `ir-bar-${this.scaleStep('fill', '')}`;
    const look = this.choice('look', ['bar', 'ring', 'arc'] as const, 'bar');
    const value = this.count('value');
    const max = this.count('max');
    const words = this.getAttribute('words') ?? '';
    const tone = this.scaleStep('tone', '');
    const round = this.scaleStep('round', '');
    const track = this.choice('track', ['line', 'pale', 'none'] as const, 'line');
    const thickness = this.space(['thickness']);
    const finish = this.choice('finish', FINISHES, 'flat');
    const upright = this.flag('upright');
    const share = value === undefined ? undefined : Math.min(Math.max(value / (max !== undefined && max > 0 ? max : 1), 0), 1);
    const sections = look === 'bar' ? [] : sectionsOf(this.sections);
    const drawn = look === 'bar' && (finish !== 'flat' || upright);
    // A straight bar takes the room it is given, or a width step's where one is named (0216).
    const width = this.scaleStep('width', '');
    const wide = width === '' ? '' : `ir:max-w-full ir-width-${width}`;
    let bar: HTMLProgressElement;
    if (look === 'bar' && !drawn) {
      dropRing(this);
      dropBar(this);
      this.style.removeProperty('inline-size');
      this.paint(`ir:block ir:min-w-0 ${wide}`.trim());
      if (this.#control !== undefined && this.firstElementChild === null) this.append(this.#control);
      bar = this.inner('progress');
      bar.className = `ir:ir-bar ir:block ir:w-full ${fill} ${thickness}`.trim();
      dressBar(bar, { tone, round, pale: track === 'pale', bare: track === 'none' });
    } else {
      bar = this.#control ?? this.querySelector(':scope > progress') ?? document.createElement('progress');
      bar.className = 'ir:sr-only';
      // Read and not seen, so it has no look of its own.
      bar.removeAttribute('style');
      if (drawn) {
        dropRing(this);
        this.style.removeProperty('inline-size');
        this.paint(upright ? 'ir:inline-block ir:relative' : `ir:block ir:relative ir:min-w-0 ${wide}`.trim());
        drawBar(this, bar, { share, finish, upright, tone, round, pale: track === 'pale', bare: track === 'none', danger: false, classes: `${fill} ${thickness} ${this.space(['boxheight'])}` });
      } else {
        dropBar(this);
        this.paint(ringBlock(this, width));
        const numbertone = this.scaleStep('numbertone', '');
        drawRing(this, bar, look as 'ring' | 'arc', fill, {
          share: sections.length > 0 && value === undefined ? undefined : share,
          colour: tone === '' ? 'var(--ir-bar, var(--color-action))' : toneColour(tone),
          words,
          sections,
          whole: max !== undefined && max > 0 ? max : 1,
          sweep: this.choice('sweep', Object.keys(SWEEPS) as (keyof typeof SWEEPS)[], 'half'),
          thickness,
          square: round === 'none',
          track,
          turning: this.flag('turning'),
          size: this.space(['size']),
          weight: this.space(['weight']),
          wordColour: numbertone === '' ? '' : toneColour(numbertone),
          place: this.choice('wordsplace', ['foot', 'middle'] as const, 'foot'),
        });
      }
    }
    // The control draws itself. Words written inside it would be a second reading of the value.
    if (bar.firstChild !== null) bar.replaceChildren();
    this.#control = bar;
    bar.setAttribute('aria-label', label);
    // The page's words for a value, with the figures written into them: "{value} of {max} files".
    const phrase = this.getAttribute('valuewords') ?? '';
    const written = (figure: number): string => new Intl.NumberFormat(this.locale()).format(figure);
    const spoken = phrase === '' || value === undefined ? '' : phrase.replaceAll('{value}', written(value)).replaceAll('{max}', written(max ?? 1));
    this.pass(bar, 'aria-valuetext', words || spoken || sectionWords(sections));
    this.pass(bar, 'max', max);
    this.pass(bar, 'value', value);
  }
}

reflect(IrProgress);
