import { IrBlock, reflect } from './base.ts';
import { fileAddress } from './pictures.ts';

/**
 * `ir-audio`: a sound recording. Prop: `src`. Text slot: `label` (required).
 *
 * It draws the browser's own `<audio>` with its own controls. It never plays by itself.
 * Its address is a path on this site or `https:` on a listed host, as a picture's is (0031). Any other is left out.
 * The label is what a screen reader calls the player. With no label nothing is drawn.
 */
export class IrAudio extends IrBlock {
  static readonly observedAttributes = ['label', 'src'] as const;

  declare label: string;
  declare src: string;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:block ir:min-w-0');
    const audio = this.inner('audio');
    audio.controls = true;
    audio.preload = 'metadata';
    audio.className = 'ir:ir-frame-media ir:block ir:w-full ir:max-w-full';
    audio.setAttribute('aria-label', label);
    this.pass(audio, 'src', fileAddress('audio', 'src', this.getAttribute('src'), 'media'));
  }
}

reflect(IrAudio);
