/** The page `behind.test.ts` loads in Chromium: a framed page in a section, drawn and taken away by the test. */
import { defineBlocks } from '../../src/index.ts';
import { drawPage, forgetPage } from '../../src/render/render-page.ts';

defineBlocks();

const definition = await (await fetch('/definition.json')).json();
const section = document.createElement('div');
const host = document.createElement('div');
section.append(host);
document.body.append(section);
Object.assign(window, { section, host, draw: (page: string) => void drawPage(host, { page, definition }), forget: () => forgetPage(host) });
document.body.dataset.ready = 'true';
