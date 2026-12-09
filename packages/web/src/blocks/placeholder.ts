import { IrBlock, reflect } from './base.ts';

const SHAPES = ['line', 'block', 'circle'] as const;

const SHAPE_CLASSES: Readonly<Record<(typeof SHAPES)[number], string>> = {
  line: 'h-ir-3 w-full rounded-ir-control',
  block: 'h-ir-area w-full rounded-ir-card',
  circle: 'size-ir-avatar rounded-full',
};

/**
 * `ir-placeholder`: a grey shape that stands in for content still loading. Prop: `shape`.
 *
 * It says nothing, so it is hidden from screen readers. Put a `busy` beside it to tell them something is loading.
 */
export class IrPlaceholder extends IrBlock {
  static readonly observedAttributes = ['shape'] as const;

  declare shape: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const shape = this.inner('div');
    shape.setAttribute('aria-hidden', 'true');
    shape.className = `bg-ir-line motion-safe:animate-pulse ${SHAPE_CLASSES[this.choice('shape', SHAPES, 'line')]}`;
  }
}

reflect(IrPlaceholder);
