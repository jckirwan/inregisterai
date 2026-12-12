import { IrBlock, reflect } from './base.ts';

/**
 * `ir-video`: a video, with captions. Props: `src`, `poster`, `captions`, `cap`, `fit`, `ratio`, `round`. Text slots: `label` (required), `captionslabel`.
 *
 * It draws the browser's own `<video>` with its own controls. It never plays by itself.
 * `captions` is the address of a captions file. They are switched on to start with, in the language of the page.
 * The label is what a screen reader calls the player. With no label nothing is drawn.
 */
export class IrVideo extends IrBlock {
  static readonly observedAttributes = ['label', 'captionslabel', 'src', 'poster', 'captions', 'cap', 'fit', 'ratio', 'round'] as const;

  declare label: string;
  declare captionslabel: string;
  declare src: string;
  declare poster: string;
  declare captions: string;
  declare cap: string;
  declare fit: string;
  declare ratio: string;
  declare round: string;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    // `cap: screen` keeps the player's shape and stops it growing taller than `--ratio-cap`.
    const capped = this.choice('cap', ['none', 'screen'] as const, 'none') === 'screen';
    this.paint('block min-w-0');
    const video = this.inner('video');
    video.controls = true;
    video.preload = 'metadata';
    video.playsInline = true;
    const fit = this.choice('fit', ['cover', 'contain'] as const, 'contain') === 'cover' ? 'object-cover' : 'object-contain';
    const shape = this.hasAttribute('ratio') ? this.looks(['ratio']) : 'aspect-video';
    video.className = `ir-frame-screen block h-auto w-full ${fit} ${shape} ${this.looks(['round'])} ` + (capped ? 'mx-auto max-w-[calc(var(--ratio-cap)*var(--ir-ratio,1.7778))]' : 'max-w-full');
    video.setAttribute('aria-label', label);
    this.pass(video, 'poster', this.getAttribute('poster'));
    this.pass(video, 'src', this.getAttribute('src'));
    const captions = this.getAttribute('captions') ?? '';
    if (captions === '') {
      video.replaceChildren();
      return;
    }
    const track = document.createElement('track');
    track.kind = 'captions';
    track.src = captions;
    track.srclang = this.language();
    track.label = this.getAttribute('captionslabel') ?? '';
    track.default = true;
    video.replaceChildren(track);
  }
}

reflect(IrVideo);
