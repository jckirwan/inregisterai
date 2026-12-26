import { layer } from './contract.ts';

/**
 * Puts a tried colour on this page only. The registry keeps nothing of a try: the answer to the call carries the CSS,
 * the action keeps it in `trial.css`, and this puts it in the document. An empty answer takes it out again.
 */
export const followTrial = (): void => {
  let drawn = '';
  layer.state.subscribe(state => {
    const css = (state['trial'] as { readonly css?: string } | undefined)?.css ?? '';
    if (css === drawn) return;
    drawn = css;
    let sheet = document.getElementById('ir-trial');
    if (sheet === null) {
      sheet = Object.assign(document.createElement('style'), { id: 'ir-trial' });
      document.head.append(sheet);
    }
    sheet.textContent = css;
  });
};
