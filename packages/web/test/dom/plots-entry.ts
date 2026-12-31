/** The page `plots-browser.test.ts` loads in Chromium: the atoms, and one call that puts an element on it. */
import '../../src/blocks/plot-looks-now.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/blocks/define.ts';

registerOwnBlocks();
defineBlocks();

const heard: unknown[] = [];
Reflect.set(window, 'put', (tag: string, settings: Record<string, unknown>, events: readonly string[] = []) => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) element.setAttribute(name, typeof value === 'string' ? value : JSON.stringify(value));
  for (const name of events) element.addEventListener(name, event => heard.push({ [name]: (event as CustomEvent<unknown>).detail }));
  document.querySelector('main')?.replaceChildren(element);
});
Reflect.set(window, 'heard', heard);
