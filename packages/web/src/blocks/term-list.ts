import { IrBlock, reflect } from './base.ts';

/**
 * `ir-term-list`: pairs of a name and its value. Slots: `names` and `values`.
 *
 * The first block in `names` goes with the first block in `values`, and so on. It draws a real
 * `<dl>` with a `<dt>` and a `<dd>` for each pair, so a screen reader reads them as pairs.
 */
export class IrTermList extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = [] as const;

  protected override update(): void {
    this.paint('block min-w-0');
    const list = this.wrap('dl');
    list.className = '@container flex flex-col font-ir-body text-ir-size-body';
    const given = (slot: string): HTMLElement[] => [...list.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.irSlot === slot);
    const names = given('names');
    const values = given('values');
    names.forEach((name, index) => {
      const pair = document.createElement('div');
      // One row: stacked on a narrow screen, a term column and a value column on a wide one. A rule separates the rows.
      pair.className = 'ir-rule grid grid-cols-1 gap-x-ir-4 gap-y-ir-1 py-ir-3 first:border-t-0 first:pt-0 last:pb-0 @md:grid-cols-[12rem_minmax(0,1fr)]';
      const term = document.createElement('dt');
      term.className = 'font-semibold text-ir-ink [&_p]:font-semibold [&_p]:text-ir-ink';
      term.append(name);
      const detail = document.createElement('dd');
      detail.className = 'text-ir-muted [&_p]:text-ir-muted';
      const value = values[index];
      if (value !== undefined) detail.append(value);
      pair.append(term, detail);
      list.append(pair);
    });
  }
}

reflect(IrTermList);
