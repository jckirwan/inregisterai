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
`;
document.body.setAttribute('data-ready', '');
