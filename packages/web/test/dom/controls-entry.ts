/** Controls drawn by the built blocks, for `controls-browser.test.ts`. */
import { defineBlocks } from '../../src/index.ts';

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
document.body.setAttribute('data-ready', '');
