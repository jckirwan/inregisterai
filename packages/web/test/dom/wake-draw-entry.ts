/** What `wake-draw.test.ts` loads in Chromium over the wake tool's served page: the drawer, with every atom registered and none defined. */
import { checkStylesheets, createContractLayer, drawPage, moveDrawnPage, useDefinition } from '../../src/public.ts';
import { forgetPage } from '../../src/render/render-page.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { answers, PAGE } from '../../../../tools/wake-cost/page.ts';

registerOwnBlocks();
const definition = (await (await fetch('/definition.json')).json()) as never;
useDefinition(definition);
const names = Object.keys(answers()).map(call => call.split('.')[0] as string);
/** The page's data, with `word` before the title of each item when one is given. */
const data = (word = ''): Record<string, unknown> =>
  Object.fromEntries(names.map(name => [name, (answers()[`${name}.list`] as { title: string }[]).map(item => ({ ...item, title: `${word}${item.title}` }))]));
const status = Object.fromEntries(names.map(name => [name, 'ready']));
Object.assign(window, { checkStylesheets, createContractLayer, definition, drawPage, forgetPage, moveDrawnPage, data, status, PAGE, target: document.querySelector('[data-ir-page]'), ready: true });
