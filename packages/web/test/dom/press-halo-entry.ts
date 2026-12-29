/** The page `press-halo.test.ts` loads in Chromium: buttons that show where they were pressed, and native boxes with a halo. */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineBlocks } from '../../src/index.ts';

registerOwnBlocks();
defineBlocks();

function add(tag: string, settings: Readonly<Record<string, string>>, parent: Element | ShadowRoot = document.body, inside: readonly Element[] = []): HTMLElement {
  const block = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(settings)) block.setAttribute(name, value);
  block.append(...inside);
  parent.append(block);
  return block;
}

/** A place 200px wide, so a point in a button is easy to name. */
function place(parent: Element | ShadowRoot = document.body): HTMLElement {
  const room = document.createElement('div');
  room.style.cssText = 'width:200px;margin:24px';
  parent.append(room);
  return room;
}

add('button', { id: 'filled', label: 'Save' }, place());
add('button', { id: 'quiet', label: 'Skip', emphasis: 'quiet' }, place());
add('button', { id: 'off', label: 'Send', disabled: 'true', reason: 'Nothing to send.' }, place());
const segments = add('row', { look: 'segments' }, place());
add('button', { id: 'segment', label: 'Day' }, segments);

// A part with a shadow root of its own (0051) takes the page's sheets.
const host = place();
const part = host.attachShadow({ mode: 'open' });
for (const sheet of document.querySelectorAll('link[rel=stylesheet]')) part.append(sheet.cloneNode());
const inner = add('button', { label: 'Inside' }, place(part));
inner.id = 'inside';
host.id = 'part';

const boxes = place();
add('checkbox', { id: 'box', label: 'Native' }, boxes);
add('radio', { id: 'radio', name: 'one', label: 'Native' }, boxes);
add('checkbox', { id: 'end', label: 'At the end', controlplace: 'end' }, boxes);
add('checkbox', { id: 'drawn', label: 'Drawn', drawn: 'true' }, boxes);
add('checkbox', { id: 'disabled', label: 'Off', disabled: 'true', reason: 'Not now.' }, boxes);
const days = add('row', { look: 'segments' }, place());
add('radio', { id: 'day', name: 'two', label: 'Day' }, days);

const link = (words: string): HTMLElement => {
  const block = document.createElement('ir-text');
  block.setAttribute('text', words);
  return block;
};
add('list', { id: 'words', look: 'trail', separator: '/', separatortone: 'danger' }, document.body, [link('Home'), link('Plans')]);
add('list', { id: 'plain', look: 'trail', separator: '/' }, document.body, [link('Home'), link('Plans')]);
document.body.dataset.ready = 'true';
