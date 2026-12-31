import { listedIn, type Behaviour } from './behaviour.ts';
import { skipWhenDrawn } from './skip-offscreen.ts';

/**
 * `skip-rows`: the atom's items are not drawn while they are off screen, so a long list of rows lays out and paints only what
 * is near the screen. Every row stays in the page, so find in page, the Tab and arrow keys and a screen reader still reach all
 * of it. A row's focus ring is drawn inside its box, where skipping cannot cut it.
 */
export const behaviour: Behaviour = {
  name: 'skip-rows',
  attach(context) {
    const stops = new Map<HTMLElement, () => void>();
    const keep = (): void => {
      const rows = new Set(listedIn(context).map(item => item.element));
      for (const [row, stop] of stops) {
        if (rows.has(row)) continue;
        stop();
        row.removeAttribute('data-ir-skip-row');
        stops.delete(row);
      }
      for (const row of rows) {
        if (stops.has(row)) continue;
        row.setAttribute('data-ir-skip-row', '');
        stops.set(row, skipWhenDrawn(row));
      }
    };
    return {
      itemsChanged: keep,
      update: keep,
      detach() {
        for (const [row, stop] of stops) {
          stop();
          row.removeAttribute('data-ir-skip-row');
        }
        stops.clear();
      },
    };
  },
};
