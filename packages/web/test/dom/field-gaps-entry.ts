/** The page `field-gaps.test.ts` loads in Chromium: fields with things at their ends, shaped fields and a set with one error. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { probeOf } from '../../../../tools/saved-html/mixes.ts';
import { definition } from '../../src/definition.ts';
import { defineBlocks } from '../../src/index.ts';
import { drawBlock } from '../../src/render/draw-block.ts';
import { renderBlockToHtml } from '../../src/server/render-html.ts';
import { arrange } from '../../src/render/arrange.ts';

registerOwnBlocks();
defineBlocks();

/** Draws an atom as a server would, then takes it over as a browser does. */
const takeOver = async (name: string, props: Readonly<Record<string, unknown>>, text: Readonly<Record<string, string>>): Promise<void> => {
  const card = (definition.entries as unknown as Record<string, Parameters<typeof probeOf>[1]>)[name] as Parameters<typeof probeOf>[1];
  const given = { definition: probeOf(definition, card), id: 'zq', block: 'zq-probe', props, text: { ...text, inside: 'kg' }, language: 'en' };
  const main = document.createElement('main');
  document.body.replaceChildren(main);
  main.innerHTML = renderBlockToHtml(given);
  drawBlock(main.firstElementChild as HTMLElement, given);
  await new Promise(resolve => setTimeout(resolve, 0));
};

const block = (tag: string, attributes: Readonly<Record<string, string>> = {}, children: readonly Element[] = [], slot?: string): HTMLElement => {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  element.append(...children);
  return element;
};

/** Takes every part off the page and puts these in one `main`, so a test starts clean. Gives the `main`. */
const show = (...parts: HTMLElement[]): HTMLElement => {
  const main = document.createElement('main');
  main.append(...parts);
  document.body.replaceChildren(main);
  return main;
};

Object.assign(window, { block, show, arrange, takeOver });
document.body.setAttribute('data-ready', '');
