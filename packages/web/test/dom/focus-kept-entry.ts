/** The page `focus-kept.test.ts` loads in Chromium: parts that go while they hold focus. */
import { defineBlocks } from '../../src/index.ts';
import { drawPage } from '../../src/render/render-page.ts';

defineBlocks();

const definition = await (await fetch('/definition.json')).json();
const host = document.createElement('div');
document.body.append(host);
const draw = (): unknown => drawPage(host, { page: new URL(location.href).pathname.slice(1), definition });
draw();
// The page drawn again, as a change that arrives on its own does.
Object.assign(window, { again: draw });
document.body.dataset.ready = 'true';
