// A company would import this from the product's package ("@inregister/web/block"). This folder sits beside the product in one repository, so it reaches the same file by path.
import { IrBlock, reflect } from '../../packages/web/src/blocks/base.ts';

/** How each tile is filled. Every one is a brand setting. */
const FILLS = {
  light: 'ir:bg-ir-ink',
  soft: 'ir:bg-ir-ink/20',
  dark: 'ir:bg-ir-mark-ink',
  accent: 'ir:bg-ir-mark-surface',
  outline: 'ir:border-[length:calc(var(--rule-width)*3)] ir:border-ir-ink/70',
} as const;

/**
 * The tiles: where each sits on a grid of ten columns and nine rows, how it is filled, and how far out of line it
 * starts. Column, row, columns wide, rows tall, fill, then the start: across and down in the tile's own spacing, and a turn.
 */
const TILES: readonly (readonly [number, number, number, number, keyof typeof FILLS, number, number, number])[] = [
  [1, 1, 2, 2, 'light', -1.6, -0.9, -7],
  [3, 1, 2, 2, 'soft', 0.8, -1.4, 5],
  [5, 1, 4, 2, 'accent', 1.9, -0.6, -4],
  [9, 1, 2, 2, 'soft', 1.2, 0.7, 8],
  [1, 3, 4, 4, 'dark', -1.1, 1.3, 4],
  [5, 3, 2, 2, 'light', 0.6, -1.2, -9],
  [7, 3, 2, 2, 'soft', -0.9, 0.8, 6],
  [9, 3, 2, 4, 'light', 1.7, -0.4, -5],
  [5, 5, 4, 2, 'soft', -1.3, 1.1, 3],
  [1, 7, 6, 3, 'outline', -0.7, -1.0, -3],
  [7, 7, 2, 2, 'accent', 1.4, 1.2, 9],
  [9, 7, 2, 2, 'soft', -1.8, 0.5, -6],
  [7, 9, 4, 1, 'light', 0.9, 1.6, 5],
];

/**
 * `ir-mosaic`: a mosaic of square tiles that start a little out of line and settle into exact alignment.
 * Text slot: `label` (what the picture shows, for a screen reader).
 *
 * This block is registered from outside the product, the way a company registers its own.
 *
 * It is a picture, not a control. The tiles are plain boxes filled with the brand's settings, so it takes any brand.
 * The settling happens once, when the block is first drawn, and not at all for a person who asked for less motion.
 */
export class IrMosaic extends IrBlock {
  static readonly observedAttributes = ['label'] as const;

  declare label: string;

  protected override update(): void {
    this.paint('ir:grid ir:aspect-[10/9] ir:w-full ir:grid-cols-[repeat(10,minmax(0,1fr))] ir:grid-rows-[repeat(9,minmax(0,1fr))] ir:gap-[2.2%]');
    this.setAttribute('role', 'img');
    this.pass(this, 'aria-label', this.getAttribute('label'));
    if (this.childElementCount === TILES.length) return;
    this.replaceChildren(
      ...TILES.map(([column, row, wide, tall, fill, across, down, turn], index) => {
        const tile = document.createElement('span');
        tile.className = `${FILLS[fill]} ir:motion-safe:[animation:ir-settle_.75s_var(--ir-spring)_both]`;
        tile.style.gridColumn = `${column} / span ${wide}`;
        tile.style.gridRow = `${row} / span ${tall}`;
        tile.style.setProperty('--ir-dx', `${across * 22}%`);
        tile.style.setProperty('--ir-dy', `${down * 22}%`);
        tile.style.setProperty('--ir-rot', `${turn}deg`);
        tile.style.animationDelay = `${180 + index * 55}ms`;
        return tile;
      }),
    );
  }
}

reflect(IrMosaic);
