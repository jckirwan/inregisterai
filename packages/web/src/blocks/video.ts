import { IrBlock, reflect } from './base.ts';
import { fileAddress } from './pictures.ts';

/**
 * `ir-video`: a video, with captions. Props: `src`, `poster`, `captions`, `cap`, `fit`, `ratio`, `round`. Text slots: `label` (required), `captionslabel`.
 *
 * It draws the browser's own `<video>` with its own controls. It never plays by itself.
 * `captions` is the address of a captions file. They are switched on to start with, in the language of the page.
 * Each address is a path on this site or `https:` on a listed host, as a picture's is (0031). Any other is left out.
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
    this.paint('ir:block ir:min-w-0');
    const video = this.inner('video');
    video.controls = true;
    video.preload = 'metadata';
    // Written as the attribute, which a server's HTML carries and a property there does not.
    video.toggleAttribute('playsinline', true);
    const fit = this.choice('fit', ['cover', 'contain'] as const, 'contain') === 'cover' ? 'ir:object-cover' : 'ir:object-contain';
    const shape = this.hasAttribute('ratio') ? this.looks(['ratio']) : 'ir:aspect-video';
    video.className = `ir:ir-frame-screen ir:block ir:h-auto ir:w-full ${fit} ${shape} ${this.looks(['round'])} ` + (capped ? 'ir:mx-auto ir:max-w-[calc(var(--ratio-cap)*var(--ir-ratio,1.7778))]' : 'ir:max-w-full');
    video.setAttribute('aria-label', label);
    this.pass(video, 'poster', fileAddress('video', 'poster', this.getAttribute('poster'), 'picture'));
    this.pass(video, 'src', fileAddress('video', 'src', this.getAttribute('src'), 'media'));
    const captions = fileAddress('video', 'captions', this.getAttribute('captions'), 'captions');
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
