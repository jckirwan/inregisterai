import { IrBlock, reflect } from './base.ts';
import { dressBar, drawBar, dropBar, FINISHES, toneColour } from './bar-look.ts';
import { drawRing, dropRing, ringBlock, sectionsOf, sectionWords, SWEEPS } from './ring.ts';

/**
 * `ir-meter`: a reading within a known range, such as storage used. Props: `value`, `min`, `max`, `low`, `high`, `optimum`, `fill`,
 * `tone`, `thickness`, `round`, `track`; on a bar `finish`, `upright`, `boxheight`; on a ring or an arc `width`, `sections`, `sweep`,
 * `size`, `weight`, `numbertone`, `wordsplace`.
 * Text slot: `label` (required).
 *
 * It draws the browser's own `<meter>`, or with `look` a ring or an arc beside it, with `words` in the middle (0181). The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrMeter extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'min', 'max', 'low', 'high', 'optimum', 'fill', 'tone', 'thickness', 'round', 'track', 'finish', 'upright', 'boxheight', 'look', 'width', 'sections', 'sweep', 'size', 'weight', 'numbertone', 'wordsplace', 'words'] as const;

  declare label: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare low: string;
  declare high: string;
  declare optimum: string;
  declare fill: string;
  declare look: string;
  declare width: string;
  declare words: string;
  declare tone: string;
  declare thickness: string;
  declare round: string;
  declare track: string;
  declare finish: string;
  declare upright: string;
  declare boxheight: string;
  declare sections: unknown;
  declare sweep: string;
  declare size: string;
  declare weight: string;
  declare numbertone: string;
  declare wordsplace: string;

  /** The one `<meter>`, kept whichever look the block takes. */
  #control: HTMLMeterElement | undefined;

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
    const words = this.getAttribute('words') ?? '';
    const tone = this.scaleStep('tone', '');
    const round = this.scaleStep('round', '');
    const track = this.choice('track', ['line', 'pale', 'none'] as const, 'line');
    const thickness = this.space(['thickness']);
    const finish = this.choice('finish', FINISHES, 'flat');
    const upright = this.flag('upright');
    const sections = look === 'bar' ? [] : sectionsOf(this.sections);
    const drawn = look === 'bar' && (finish !== 'flat' || upright);
    let meter: HTMLMeterElement;
    if (look === 'bar' && !drawn) {
      dropRing(this);
      dropBar(this);
      this.style.removeProperty('inline-size');
      this.paint('ir:block ir:min-w-0');
      if (this.#control !== undefined && this.firstElementChild === null) this.append(this.#control);
      meter = this.inner('meter');
      meter.className = `ir:ir-bar ir:block ir:w-full ${fill} ${thickness}`.trim();
      dressBar(meter, { tone, round, pale: track === 'pale' });
    } else {
      meter = this.#control ?? this.querySelector(':scope > meter') ?? document.createElement('meter');
      meter.className = 'ir:sr-only';
      // Read and not seen, so it has no look of its own.
      meter.removeAttribute('style');
    }
    // The control draws itself. Words written inside it would be a second reading of the value.
    if (meter.firstChild !== null) meter.replaceChildren();
    this.#control = meter;
    meter.setAttribute('aria-label', label);
    this.pass(meter, 'aria-valuetext', words || sectionWords(sections));
    // The range goes on before the reading, so the browser does not clip the reading to the old range.
    const min = this.count('min') ?? 0;
    const max = Math.max(this.count('max') ?? 1, min);
    const value = Math.min(Math.max(this.count('value') ?? 0, min), max);
    const share = max > min ? (value - min) / (max - min) : 0;
    const set = (): void => {
      for (const name of ['min', 'max', 'low', 'high', 'optimum', 'value']) this.pass(meter, name, this.count(name));
    };
    if (look === 'bar' && !drawn) return set();
    if (drawn) {
      dropRing(this);
      this.style.removeProperty('inline-size');
      this.paint(upright ? 'ir:inline-block ir:relative' : 'ir:block ir:relative ir:min-w-0');
      drawBar(this, meter, { share, finish, upright, tone, round, pale: track === 'pale', danger: this.#worst(value, min, max), classes: `${fill} ${thickness} ${this.space(['boxheight'])}` });
      return set();
    }
    dropBar(this);
    this.paint(ringBlock(this, this.scaleStep('width', '')));
    const numbertone = this.scaleStep('numbertone', '');
    drawRing(this, meter, look as 'ring' | 'arc', fill, {
      // A ring of parts with no reading of its own has no mark across it.
      share: sections.length > 0 && this.count('value') === undefined ? undefined : share,
      colour: this.#worst(value, min, max) ? 'var(--color-danger)' : tone === '' ? 'var(--ir-bar, var(--color-action))' : toneColour(tone),
      words,
      sections,
      whole: max > min ? max - min : 1,
      sweep: this.choice('sweep', Object.keys(SWEEPS) as (keyof typeof SWEEPS)[], 'half'),
      thickness,
      square: round === 'none',
      track,
      turning: false,
      size: this.space(['size']),
      weight: this.space(['weight']),
      wordColour: numbertone === '' ? '' : toneColour(numbertone),
      place: this.choice('wordsplace', ['foot', 'middle'] as const, 'foot'),
    });
    set();
  }

  /** Whether the reading is in the worst of the three parts of the range, as a `<meter>` itself judges it, so a ring warns as a bar does. */
  #worst(value: number, min: number, max: number): boolean {
    const low = this.count('low') ?? min;
    const high = this.count('high') ?? max;
    const best = this.count('optimum') ?? (min + max) / 2;
    if (best < low) return value > high;
    if (best > high) return value < low;
    return false;
  }
}

reflect(IrMeter);
