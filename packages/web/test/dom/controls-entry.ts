/** Controls drawn by the built blocks, for `controls-browser.test.ts`. */
import { defineBlocks } from '../../src/index.ts';
import { definition as bundle } from '../../src/definition.ts';
import { drawPage } from '../../src/render/render-page.ts';
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';

registerOwnBlocks();
defineBlocks();

document.body.innerHTML = `
  <ir-checkbox id="box" name="a" label="Box" drawn="true" checked="true" disabled="true" reason="Locked"></ir-checkbox>
  <ir-radio id="dot" name="b" value="1" label="Dot" drawn="true" checked="true" disabled="true" reason="Locked"></ir-radio>
  <ir-checkbox id="mixed" name="c" label="Mixed" drawn="true" mixed="true" disabled="true" reason="Locked"></ir-checkbox>
  <ir-checkbox id="on" name="d" label="On" drawn="true" checked="true"></ir-checkbox>
  <form id="set">
    <ir-radio id="one" name="pick" value="one" label="One" checked="true"></ir-radio>
    <ir-radio id="two" name="pick" value="two" label="Two" disabled="true" reason="Sold out"></ir-radio>
    <ir-radio id="three" name="pick" value="three" label="Three"></ir-radio>
  </form>
  ${['small', 'regular', 'large'].map(size => {
    const step = size === 'regular' ? '' : `controlsize="${size}"`;
    return `<div id="${size}"><ir-button label="Save" ${step}></ir-button><ir-toggle-button label="Bold" ${step}></ir-toggle-button><ir-checkbox label="Box" name="${size}" drawn="true" ${step}></ir-checkbox><ir-radio label="Dot" name="${size}r" value="1" ${step}></ir-radio><ir-switch label="On" name="${size}s" ${step}></ir-switch></div>`;
  }).join('')}
  <div id="words">
    <ir-link to="/pricing" label="Read more" spokenlabel="Read more about pricing"></ir-link>
    <ir-link to="/inbox" label="Inbox" spokenlabel="Inbox, work" badgecount="3" badgelabel="unread"></ir-link>
    <ir-button label="30" spokenlabel="30 of 50 bites"></ir-button>
    <ir-button label="Pro" description="Ten seats" icon="check" iconplace="top"></ir-button>
    <ir-link to="/home" label="Home" icon="check" iconplace="top" description="Your work"></ir-link>
    <ir-toggle-button label="Bold" description="Heavier words"></ir-toggle-button>
    <ir-checkbox label="News" name="news" description="Once a week"></ir-checkbox>
    <ir-radio label="Team" name="plan" value="team" description="Shared work"></ir-radio>
    <ir-switch label="Wifi" name="wifi" spokenlabel="Wifi at home" description="Home network"></ir-switch>
  </div>
`;
// A page with a form, and controls elsewhere that belong to it. What each send gathered is kept in `sent`.
const word = (label: string): object => ({ label });
const page = {
  name: 'controls-test', level: 'page', kind: 'composition', route: '/controls-test', purpose: 'Test page.', frame: 'plain',
  composition: [
    { use: 'form', props: { name: 'order' }, on: { submit: { action: 'order.send' } }, slots: { body: [{ use: 'stack', slots: { items: [
      { use: 'switch', props: { name: 'gift', value: 'yes', checked: true }, text: word('Gift') },
      { use: 'checkbox', props: { name: 'terms', readonly: true, checked: true }, text: word('Terms') },
      { use: 'slider', props: { field: 'size', name: 'size', value: 30, min: 0, max: 100, readonly: true } },
      { use: 'switch', props: { name: 'news', waiting: true }, text: word('News') },
    ] } }] } },
    { use: 'stack', behaviours: [{ use: 'join-form', with: { form: 'order' } }], slots: { items: [
      { use: 'checkbox', props: { name: 'extra', checked: true }, text: word('Extra') },
      { use: 'button', props: { name: 'fruit', value: 'apple' }, text: word('Fruit') },
      { use: 'button', props: { submits: true, name: 'how', value: 'fast' }, text: word('Send') },
      { use: 'button', props: { resets: true }, text: word('Start again') },
    ] } },
    { use: 'form', on: { submit: { action: 'code.send' } }, behaviours: [{ use: 'send-when-full', with: { field: { $bind: 'handle.code' }, notice: { $bind: 'handle.note' } } }], slots: { body: [{ use: 'stack', slots: { items: [
      { use: 'field-label', props: { for: 'code' }, text: { text: 'Code' } },
      { use: 'text-field', handle: 'code', props: { field: 'code', name: 'code', digits: true, maxlength: 4 }, text: { label: 'Code', invalid: 'Digits only' } },
      { use: 'text', handle: 'note', text: { text: 'Sends by itself at four digits' } },
    ] } }] } },
    { use: 'button', props: { waiting: true }, text: word('Export') },
    { use: 'field-label', props: { for: 'volume' }, text: { text: 'Volume' } },
    { use: 'slider', props: { field: 'volume', name: 'volume', value: 40, bigstep: 25, showvalue: true, marks: [{ value: 0 }, { value: 25, label: 'Quiet' }, { value: 100, label: 'Loud' }] } },
    { use: 'field-label', props: { for: 'height' }, text: { text: 'Height' } },
    { use: 'slider', props: { field: 'height', name: 'height', value: 75, upright: true, marks: [{ value: 0 }, { value: 100 }], showvalue: true } },
    ...['low', 'mid', 'high'].map(id => ({ use: 'field-label', props: { for: id }, text: { text: id } })),
    { use: 'stack', behaviours: [{ use: 'one-track', with: { gap: 5 } }], slots: { items: ['low', 'mid', 'high'].map((id, at) => ({ use: 'slider', props: { field: id, name: id, value: [20, 50, 80][at], min: 0, max: 100 } })) } },
    { use: 'busy', props: { tone: 'danger' }, text: word('Loading') },
  ],
};
const sent: [string, Record<string, string>][] = [];
Reflect.set(window, 'sent', sent);
const target = document.createElement('div');
target.id = 'page';
document.body.append(target);
drawPage(target, {
  definition: { ...bundle, entries: { ...bundle.entries, 'controls-test': page } } as never,
  page: 'controls-test',
  onAction: request => {
    const form = document.querySelectorAll('#page form')[request.action === 'code.send' ? 1 : 0] as HTMLFormElement;
    sent.push([request.action, Object.fromEntries([...new FormData(form)] as [string, string][])]);
    return Promise.resolve(true) as never;
  },
});
document.body.setAttribute('data-ready', '');
