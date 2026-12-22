/** The page `dark-area.test.ts` loads in Chromium: every button on the page, in an inverse panel, in a band and in a filled section. */
import { defineBlocks } from '../../src/index.ts';
import { paintSurface } from '../../src/blocks/panel.ts';
import '../../../../registered/band/web.ts';

defineBlocks();

export const TONES = ['', 'text', 'muted', 'secondary', 'action', 'accent', 'danger', 'success', 'warning'];
/** Every emphasis, and the tones the check lets it take: a filled button keeps its own words. */
const BUTTONS: readonly [string, readonly string[]][] = [
  ['', ['']],
  ['primary', ['']],
  ['secondary', TONES],
  ['quiet', TONES],
  ['text', TONES],
  ['danger', ['']],
  ['success', ['']],
  ['warning', ['']],
];

function buttons(area: string): HTMLElement[] {
  return BUTTONS.flatMap(([emphasis, tones]) =>
    tones.map(tone => {
      const button = document.createElement('ir-button');
      button.setAttribute('label', 'Go');
      if (emphasis !== '') button.setAttribute('emphasis', emphasis);
      if (tone !== '') button.setAttribute('tone', tone);
      button.id = `${area}-${emphasis === '' ? 'unset' : emphasis}-${tone === '' ? 'none' : tone}`;
      return button;
    }),
  );
}

const holder = document.createElement('div');
const panel = document.createElement('div');
paintSurface(holder, panel, 'inverse', '');
// What the class a panel is painted with draws. The class itself is only styled inside a block.
panel.style.backgroundColor = 'var(--color-surface)';
panel.style.color = 'var(--color-text)';
holder.append(panel);
panel.append(...buttons('panel'));

const band = (tone: string): HTMLElement => {
  const element = document.createElement('ir-band');
  element.setAttribute('tone', tone);
  element.append(...buttons(`band${tone}`));
  return element;
};

const filled = document.createElement('ir-stack');
filled.setAttribute('wash', 'action');
filled.append(...buttons('filled'));

const page = document.createElement('div');
page.append(...buttons('page'));
document.body.append(page, holder, band('inverse'), band('strong'), filled);
document.body.dataset.ready = 'true';
