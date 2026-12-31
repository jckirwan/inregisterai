import { inline, sizeBox } from './inline.ts';
import { IrBlock, reflect } from './base.ts';

const SHAPES = ['line', 'block', 'circle', 'row', 'cover'] as const;

/** The size of each shape, and the corners it has unless a `round` step says others. */
const SHAPE_CLASSES: Readonly<Record<(typeof SHAPES)[number], readonly [string, string]>> = {
  line: ['ir:h-ir-3 ir:w-full', 'ir:rounded-ir-control'],
  block: ['ir:h-ir-area ir:w-full', 'ir:rounded-ir-card'],
  circle: ['ir:size-ir-avatar', 'ir:rounded-full'],
  // As tall as a row that is to come, so the page does not move when it does (issue 355).
  row: ['ir:h-(--placeholder-height) ir:w-full', 'ir:rounded-ir-control'],
  // As large as what it lies over, in a layer.
  cover: ['ir:h-full ir:w-full', 'ir:rounded-ir-card'],
};

/** How a placeholder shows that something is coming: it breathes, a shine sweeps over it, or it stands still. */
const MOTIONS = { pulse: 'ir:motion-safe:ir-breathing', sweep: 'ir:ir-sweeping', still: '' } as const;

/**
 * `ir-placeholder`: a grey shape that stands in for content still loading. Props: `shape`, `boxwidth`, `boxheight`, `round`,
 * `wash`, `motion`.
 *
 * It says nothing, so it is hidden from screen readers. Put a `busy` beside it to tell them something is loading.
 */
export class IrPlaceholder extends IrBlock {
  static readonly observedAttributes = ['shape', 'boxwidth', 'boxheight', 'round', 'wash', 'motion'] as const;

  declare shape: string;
  declare round: string;
  declare wash: string;
  declare motion: string;

  protected override update(): void {
    const kind = this.choice('shape', SHAPES, 'line');
    const width = this.space(['boxwidth']);
    const height = this.space(['boxheight']);
    // The width is the block's own, so that in a row it has one: a share of a box as wide as its contents is nothing.
    this.paint(`${kind === 'cover' ? 'ir:grid ir:self-stretch ir:h-full' : 'ir:block'} ir:min-w-0 ${width}`);
    sizeBox(this, width !== '', false);
    const shape = this.inner('div');
    shape.setAttribute('aria-hidden', 'true');
    // A circle keeps its shape, so its width is its height too.
    const round = kind === 'circle' && width !== '';
    sizeBox(shape, false, height !== '' && !round);
    inline(shape, { 'inline-size': width === '' ? '' : '100%', 'block-size': round ? 'auto' : height === '' ? '' : 'var(--ir-box-height)', 'aspect-ratio': round ? '1 / 1' : '' });
    const [size, corners] = SHAPE_CLASSES[kind];
    const corner = this.space(['round']);
    const wash = this.space(['wash']);
    const motion = MOTIONS[this.choice('motion', ['pulse', 'sweep', 'still'] as const, 'pulse')];
    shape.className = [wash === '' ? 'ir:bg-ir-line' : wash, motion, size, corner === '' ? corners : corner, height].filter(one => one !== '').join(' ');
  }
}

reflect(IrPlaceholder);
