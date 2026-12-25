/** The page of card-looks.test.ts: a dashed card, and fields whose labels rest on their edges, on a card. */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const field = '<ir-text-field id="field" label="Name" name="name" value="Rowan" labelplace="inside"></ir-text-field>';
const chooser = '<ir-select id="chooser" name="plan" label="Plan" labelplace="inside" field="plan"><ir-option value="a" label="One"></ir-option></ir-select>';
document.body.innerHTML = `<ir-card id="dashed" emphasis="dashed"><ir-text text="Words"></ir-text></ir-card><ir-card id="card">${field}${chooser}</ir-card>`;
document.body.dataset['ready'] = '';
