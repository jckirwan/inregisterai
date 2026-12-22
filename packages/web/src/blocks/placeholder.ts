import { IrBlock, reflect } from './base.ts';

const SHAPES = ['line', 'block', 'circle', 'row'] as const;

const SHAPE_CLASSES: Readonly<Record<(typeof SHAPES)[number], string>> = {
  line: 'ir:h-ir-3 ir:w-full ir:rounded-ir-control',
  block: 'ir:h-ir-area ir:w-full ir:rounded-ir-card',
  circle: 'ir:size-ir-avatar ir:rounded-full',
  // As tall as a row that is to come, so the page does not move when it does (issue 355).
  row: 'ir:h-(--placeholder-height) ir:w-full ir:rounded-ir-control',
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
    this.paint('ir:block ir:min-w-0');
    const shape = this.inner('div');
    shape.setAttribute('aria-hidden', 'true');
    shape.className = `ir:bg-ir-line ir:motion-safe:animate-pulse ${SHAPE_CLASSES[this.choice('shape', SHAPES, 'line')]}`;
  }
}

reflect(IrPlaceholder);
