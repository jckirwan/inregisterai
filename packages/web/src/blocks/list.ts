import { IrBlock, reflect } from './base.ts';

const KINDS = ['plain', 'numbered'] as const;

/**
 * `ir-list`: a list of items, numbered or not. Prop: `kind`. Slot: `items` (its children).
 *
 * It draws a real `<ul>` or `<ol>` and puts each block it was given in its own `<li>`,
 * so a screen reader says how many items there are.
 */
export class IrList extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['kind'] as const;

  declare kind: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const numbered = this.choice('kind', KINDS, 'plain') === 'numbered';
    const list = this.wrap(numbered ? 'ol' : 'ul');
    list.className = `flex flex-col gap-ir-1 ps-ir-5 font-ir-body text-ir-size-body leading-[1.6] text-ir-ink marker:text-ir-muted ${numbered ? 'list-decimal' : 'list-disc'}`;
    for (const child of [...list.children]) {
      if (child.localName === 'li') continue;
      const item = document.createElement('li');
      child.replaceWith(item);
      item.append(child);
    }
  }
}

reflect(IrList);
