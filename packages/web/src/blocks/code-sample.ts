import { IrBlock, reflect } from './base.ts';

/**
 * `ir-code-sample`: shows a piece of code exactly as written. Text slot: `code`.
 *
 * It draws `<pre><code>` and sets the code with textContent, so it is never read as markup.
 * A line that is too wide scrolls inside the block and never widens the page.
 * Code reads left to right in every language, so the block says so itself.
 */
export class IrCodeSample extends IrBlock {
  static readonly observedAttributes = ['code'] as const;

  declare code: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0 ir:max-w-full');
    const frame = this.inner('pre');
    frame.dir = 'ltr';
    // A box that scrolls must be reachable from the keyboard.
    frame.tabIndex = 0;
    frame.className = 'ir:ir-focus ir:ir-frame-rule ir:max-w-full ir:overflow-x-auto ir:rounded-ir-card ir:bg-ir-highlight ir:p-ir-4 ir:text-start ir:font-ir-code ir:text-ir-size-small ir:leading-relaxed ir:text-ir-ink ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin]';
    let code = frame.firstElementChild;
    if (code === null || code.localName !== 'code' || frame.childElementCount !== 1) {
      code = document.createElement('code');
      frame.replaceChildren(code);
    }
    code.className = 'ir:font-ir-code';
    this.setText(code, this.getAttribute('code') ?? '');
  }
}

reflect(IrCodeSample);
