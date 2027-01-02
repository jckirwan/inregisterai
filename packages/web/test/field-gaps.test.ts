import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { chromium } from '../../../tools/browser/playwright.ts';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SOURCE = join(import.meta.dir, '..', 'src');

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;
let out: string;
let page: Page;

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'fields-'));
  const built = Bun.spawnSync(['bun', 'build', join(import.meta.dir, 'dom', 'field-gaps-entry.ts'), '--target=browser', `--outfile=${join(out, 'app.js')}`, '--define', 'process.env.NODE_ENV="development"'], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
  const definition = loadDefinition(join(ROOT, 'definition'));
  const sheets: Record<string, string> = { '/brand.css': brandStylesheet(definition), '/atoms.css': await blocksStylesheet(SOURCE, blockElementNames(definition), []) };
  server = Bun.serve({
    port: 0,
    fetch: request => {
      const { pathname } = new URL(request.url);
      if (pathname === '/app.js') return new Response(Bun.file(join(out, 'app.js')), { headers: { 'content-type': 'text/javascript' } });
      const sheet = sheets[pathname];
      if (sheet !== undefined) return new Response(sheet, { headers: { 'content-type': 'text/css' } });
      return new Response(`<!doctype html><html lang="en" data-brand="a"><head><meta charset="utf-8"><title>Fields</title><link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/atoms.css"><style>*{transition:none!important}main{display:flex;flex-direction:column;gap:2rem;padding:2rem;width:30rem}</style></head><body><script type="module" src="/app.js"></script></body></html>`, { headers: { 'content-type': 'text/html' } });
    },
  });
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  rmSync(out, { recursive: true, force: true });
});

/** Opens the page and runs `script` on it, which has `block`, `show` and `arrange`. */
async function open(script: string): Promise<Page> {
  page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  await page.evaluate(script);
  return page;
}

const read = <T>(script: string): Promise<T> => page.evaluate(script) as Promise<T>;

describe('a field and what stands at its ends', () => {
  test('keeps the focus and the caret when its empty end gets its first part', async () => {
    for (const moving of ['', 'delete Element.prototype.moveBefore;']) {
      await open(`${moving} const field = block('text-field', { label: 'Name', field: 'name' }); show(field);
        field.addEventListener('input', () => { if (!field.querySelector('ir-button')) field.append(block('button', { label: 'Clear' }, [], 'end')); });`);
      await page.locator('input').pressSequentially('hello');
      expect(await read<unknown>(`[document.activeElement.id, document.querySelector('input').value, document.querySelector('input').selectionStart, !!document.querySelector('[data-ir-affix=end] ir-button')]`)).toEqual(['name', 'hello', 5, true]);
    }
  });

  test('comes back whole, with the same input and its end, when its label goes and returns', async () => {
    await open(`const field = block('text-field', { label: 'Weight', field: 'weight' }, [block('text', { text: 'kg' }, [], 'end')]); show(field); window.first = document.querySelector('input');`);
    await page.locator('input').fill('12');
    const seen = (): Promise<unknown> => read<unknown>(`[document.querySelector('input') === window.first, document.querySelector('label')?.textContent, document.querySelector('[data-ir-affix=end]')?.textContent, document.querySelector('input')?.value]`);
    for (const label of ['Weight', 'Mass']) {
      await read<void>(`(async () => { const field = document.querySelector('ir-text-field'); field.setAttribute('label', ''); await new Promise(done => setTimeout(done, 20)); window.bare = field.childElementCount; field.setAttribute('label', '${label}'); await new Promise(done => setTimeout(done, 20)); })()`);
      expect(await read<number>('window.bare')).toBe(0);
      expect(await seen()).toEqual([true, label, 'kg', '12']);
    }
  });

  test('keeps both ends when one comes while the label is away', async () => {
    await open(`const field = block('text-field', { label: 'Price', field: 'price' }, [block('text', { text: 'EUR' }, [], 'start')]); show(field);
      field.setAttribute('label', ''); field.append(block('text', { text: 'each' }, [], 'end')); field.setAttribute('placeholder', 'Any'); field.setAttribute('label', 'Price');`);
    expect(await read<string[]>(`[...document.querySelectorAll('[data-ir-affix]')].map(one => one.textContent)`)).toEqual(['EUR', 'each']);
  });

  test('draws its ends when it had no label at first', async () => {
    await open(`const field = block('text-field', { label: '', field: 'price' }, [block('text', { text: 'EUR' }, [], 'start')]); show(field); field.setAttribute('label', 'Price');`);
    expect(await read<unknown>(`[document.querySelector('label')?.textContent, ...[...document.querySelectorAll('[data-ir-affix]')].map(one => one.textContent)]`)).toEqual(['Price', 'EUR', '']);
  });

  test('leaves a press on a row in an end to the row, and takes a press on an icon', async () => {
    await open(`const row = document.createElement('div'); row.setAttribute('role', 'option'); row.textContent = 'Ex'; row.id = 'row';
      row.dataset.irSlot = 'start';
      const icon = block('text', { text: 'kg' }, [], 'end');
      show(block('text-field', { label: 'Weight', field: 'weight' }, [row, icon]));
      document.addEventListener('click', event => { window.picked = event.target.id; });`);
    await page.locator('#row').click();
    expect(await read<unknown>(`[window.picked, document.activeElement.id]`)).toEqual(['row', '']);
    await page.getByText('kg').click();
    expect(await read<string>(`document.activeElement.id`)).toBe('weight');
  });

  test('draws a part that appears later at its own end', async () => {
    await open(`const start = block('text', { text: 'A' }, [], 'start'); const field = block('text-field', { label: 'N', field: 'n' }, [start]); show(field);
      const late = block('text', { text: 'B' }, [], 'end'); arrange(field, [start, late]);`);
    expect(await read<string[]>(`[...document.querySelectorAll('[data-ir-affix]')].map(one => one.textContent)`)).toEqual(['A', 'B']);
  });

  test('is drawn for a number, a date, a time, a text area and a select, with a label of their own', async () => {
    await open(`show(...['number-field', 'date-field', 'time-field', 'text-area', 'select'].map(tag =>
      block(tag, { label: tag, field: tag, name: tag, labelplace: 'inside' }, [block('text', { text: 'kg' }, [], 'end'), ...(tag === 'select' ? [block('option', { value: 'a', label: 'A' })] : [])])));`);
    const seen = await read<string[][]>(`[...document.querySelectorAll('main > *')].map(one => { const control = one.querySelector('input, textarea, select'); const box = one.querySelector('[data-ir-field-box]');
      return [control.labels[0]?.textContent ?? '', String(box.contains(control)), box.textContent.includes('kg') ? 'kg' : '', getComputedStyle(control).borderTopWidth, getComputedStyle(box).borderTopStyle, control.getAttribute('aria-describedby') ? 'said' : ''].join(' '); })`);
    expect(seen).toEqual(['number-field', 'date-field', 'time-field', 'text-area', 'select'].map(tag => `${tag} true kg 0px solid said`) as unknown as string[][]);
    await page.locator('input[type=number]').pressSequentially('12');
    expect(await read<string>(`document.querySelector('input[type=number]').value`)).toBe('12');
  });

  test('is still whole when a browser takes over what a server drew', async () => {
    for (const name of ['select', 'text-field', 'number-field', 'text-area']) {
      await open(`window.takeOver('${name}', { field: 'f', name: 'f', labelplace: 'above' }, { label: 'Size' })`);
      expect(await read<unknown>(`(() => { const control = document.querySelector('input, select, textarea'); const box = control.closest('[data-ir-field-box]');
        return [control.labels[0]?.textContent, box.querySelector('[data-ir-affix=end] > ir-text')?.getAttribute('value'), document.querySelectorAll('input, select, textarea').length, document.querySelectorAll('[data-ir-field-box]').length, document.querySelectorAll('[data-ir-affix] > *').length]; })()`)).toEqual(['Size', 'kg', 1, 1, 2]);
    }
  });

  test('a select with less room above and below its words is as tall as the brand says a field is', async () => {
    await open(`document.documentElement.style.cssText = '--field-height:32px;--control-height:32px;--text-body:0.875rem;--leading-normal:1.43';
      show(...['select', 'text-field'].flatMap(tag => [{}, { paddingblock: '0' }].map(room => block(tag, { label: 'A', field: tag + room.paddingblock, name: tag, ...room }, tag === 'select' ? [block('option', { value: 'a', label: 'A' })] : []))));`);
    const [plain, less, ...typed] = await read<number[]>(`[...document.querySelectorAll('select, input')].map(one => one.getBoundingClientRect().height)`);
    expect(plain).toBeGreaterThan(32);
    expect([less, typed[1]]).toEqual([32, 32]);
  });

  test('a select shows a choice added or taken away after it was drawn', async () => {
    await open(`const a = block('option', { value: 'a', label: 'A' }); const select = block('select', { field: 's', name: 's' }, [a]); show(select); window.select = select;`);
    const choices = `[...document.querySelectorAll('select option')].map(one => one.value)`;
    await read(`window.select.append(block('option', { value: 'b', label: 'B' }))`);
    expect(await read<string[]>(choices)).toEqual(['a', 'b']);
    await read(`window.select.querySelector('ir-option[value=a]').remove()`);
    expect(await read<string[]>(choices)).toEqual(['b']);
  });

  test('suggestions named as the field still reach it', async () => {
    await open(`show(block('text-field', { label: 'Fruit', field: 'fruit', suggestions: 'fruit' }), block('suggestions', { name: 'fruit' }, [block('option', { value: 'Fig', label: 'Fig' })]));`);
    expect(await read<unknown>(`[document.querySelector('input').list?.options.length, document.querySelectorAll('#fruit').length]`)).toEqual([1, 1]);
  });
});

describe('a shaped field', () => {
  const made = (attributes: string): string => `const field = block('text-field', ${attributes}); const form = document.createElement('form'); form.append(field); show(form); window.field = field; window.changes = [];
    field.addEventListener('change', event => window.changes.push(event.detail.value)); form.addEventListener('submit', event => event.preventDefault());`;
  const state = (): Promise<unknown> => read(`[document.querySelector('input').value, window.field.value, document.querySelector('input').selectionStart]`);

  test('a mask shapes typing, keeps the caret, takes a paste and gives the plain value', async () => {
    await open(made(`{ label: 'Phone', name: 'phone', field: 'phone', mask: '(###) ###-####', invalid: 'Ten digits' }`));
    const input = page.locator('input');
    await input.pressSequentially('555x1');
    expect(await state()).toEqual(['(555) 1', '5551', 7]);
    expect(await read<string>(`document.querySelector('input').validationMessage`)).toBe('Ten digits');
    // Backspace at a mark takes the digit before it.
    await input.evaluate(one => (one as HTMLInputElement).setSelectionRange(6, 6));
    await input.press('Backspace');
    expect(await state()).toEqual(['(551', '551', 3]);
    // Typed in the middle, the caret stays beside what was typed.
    await input.evaluate(one => (one as HTMLInputElement).setSelectionRange(2, 2));
    await input.press('9');
    expect(await state()).toEqual(['(595) 1', '5951', 3]);
    await input.fill('');
    await input.fill('555.123.4567');
    expect(await state()).toEqual(['(555) 123-4567', '5551234567', 14]);
    expect(await read<string>(`document.querySelector('input').validationMessage`)).toBe('');
    await input.press('Tab');
    expect(await read<unknown>(`window.changes`)).toEqual(['5551234567']);
    expect(await read<unknown>(`new FormData(document.querySelector('form')).get('phone')`)).toBe('5551234567');
    expect(await read<unknown>(`(window.field.value = '2125550100', [document.querySelector('input').value, window.field.value])`)).toEqual(['(212) 555-0100', '2125550100']);
  });

  test('two of one name each send their own value, and one the browser leaves out stays out', async () => {
    await open(`const form = document.createElement('form'); const off = document.createElement('fieldset'); const code = value => block('text-field', { label: 'Code', name: 'code', field: 'c' + value, mask: '#-#', invalid: 'Two digits', value }); off.append(code('33'), block('text-field', { label: 'Off', name: 'off', field: 'off', mask: '#-#', invalid: 'Two digits', value: '44' })); off.disabled = true; form.append(code('11'), code('22'), off); show(form);`);
    expect(await read<unknown>(`[...new FormData(document.querySelector('form'))]`)).toEqual([['code', '11'], ['code', '22']]);
  });

  test('thousands are grouped as the language writes them, and sent plain', async () => {
    await open(made(`{ label: 'Sum', name: 'sum', field: 'sum', format: 'thousands', value: '1000' }`));
    expect(await read<string>(`document.querySelector('input').value`)).toBe('1,000');
    const input = page.locator('input');
    await input.press('End');
    await input.pressSequentially('000.5');
    expect(await state()).toEqual(['1,000,000.5', '1000000.5', 11]);
    await input.press('Enter');
    expect(await read<unknown>(`window.changes`)).toEqual(['1000000.5']);
    await read(`document.documentElement.lang = 'de'; window.field.setAttribute('paddingblock', '2')`);
    expect(await read<string>(`document.querySelector('input').value`)).toBe('1.000.000,5');
  });
});

describe('what an action is sent', () => {
  test('a shaped field gives its plain value, to the call and to its rules', async () => {
    await open(`const phone = block('text-field', { label: 'Phone', name: 'phone', field: 'phone', mask: '(###) ###-####', invalid: 'Ten digits' });
      const sum = block('text-field', { label: 'Sum', name: 'sum', field: 'sum', format: 'thousands' }); show(block('card', {}, [phone, sum])); window.phone = phone;
      window.counted = []; count(phone, 12, window.counted);`);
    await page.locator('#phone').pressSequentially('5551234567');
    await page.locator('#sum').pressSequentially('1234567');
    const plain = { phone: '5551234567', sum: '1234567' };
    expect(await read<unknown>(`collectFields(window.phone)`)).toEqual(plain);
    expect(await read<unknown>(`judgeInputs({ must: { phone: ['ten'] }, constraints: { ten: { rule: 'max-length', length: 10 } }, origin: window.phone, needed: [], args: {} })`)).toEqual({ fields: plain });
    // An arg that gives the field's own value is still the field's to answer for.
    await read(`document.activeElement.blur()`);
    expect(await read<unknown>(`(judgeInputs({ must: { phone: ['short'] }, constraints: { short: { rule: 'max-length', length: 5 } }, origin: window.phone, needed: [], args: { phone: '5551234567' }, messageFor: () => 'Too long' }), document.querySelector('#phone').validationMessage)`)).toBe('Too long');
    expect(await read<unknown>(`window.counted.at(-1).used`)).toBe(10);
  });

  /** A form with one field of its own, and controls elsewhere joined to it, as \`join-form\` does. */
  const joined = `const form = block('form', { name: 'order' }, [block('text-field', { label: 'Item', name: 'item', field: 'item', value: 'fig' })]);
    const side = document.createElement('aside');
    side.append(block('text-field', { label: 'Note', name: 'note', field: 'note' }), block('file-field', { label: 'Proof', name: 'proof', field: 'proof' }),
      block('button', { label: 'Save', name: 'intent', value: 'save', submits: 'true' }), block('button', { label: 'Drop', name: 'intent', value: 'drop', submits: 'true' }),
      block('button', { label: 'Ripe', name: 'ripe', value: 'yes' }), block('button', { label: 'Sour', name: 'sour', value: 'yes', disabled: 'true' }));
    show(form, side); window.form = form; join(side, 'order');
    window.sent = []; form.addEventListener('submit', event => { window.sent.push(collectFields(event.target)); });`;

  test('takes the fields and buttons joined to its form from elsewhere, and the button that sent it', async () => {
    await open(joined);
    await page.locator('#note').fill('soon');
    await page.getByRole('button', { name: 'Drop' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    const sent = { item: 'fig', note: 'soon', ripe: 'yes' };
    expect(await read<unknown>(`window.sent`)).toEqual([{ ...sent, intent: 'drop' }, { ...sent, intent: 'save' }]);
    // Enter in a field presses the form's first button, as the browser does.
    await page.locator('#note').press('Enter');
    expect(await read<unknown>(`window.sent.at(-1)`)).toEqual({ ...sent, intent: 'save' });
    // A send no button asked for carries no button's value.
    await read(`document.querySelector('form').requestSubmit()`);
    expect(await read<unknown>(`window.sent.at(-1)`)).toEqual(sent);
  });

  test('judges a joined field, shows its words there, and takes them off as it is typed in', async () => {
    await open(joined);
    const refused = `judgeInputs({ origin: window.form, needed: ['note'], args: {}, constraints: {} })`;
    expect(await read<string>(`${refused}.field`)).toBe('note');
    await page.locator('#note').fill('a long note');
    await read(`judgeInputs({ must: { note: ['short'] }, constraints: { short: { rule: 'max-length', length: 3 } }, origin: window.form, needed: [], args: {}, messageFor: () => 'Too long' })`);
    expect(await read<string>(`document.querySelector('#note').validationMessage`)).toBe('Too long');
    await page.locator('#note').press('a');
    expect(await read<string>(`document.querySelector('#note').validationMessage`)).toBe('');
    await read(`showRefusal(window.form, { field: 'note', name: 'taken' }, () => 'Taken')`);
    expect(await read<string>(`document.querySelector('#note').validationMessage`)).toBe('Taken');
  });

  test('takes a file chosen in a joined field', async () => {
    await open(joined);
    await page.locator('input[type=file]').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') });
    expect(await read<unknown>(`chosenFiles(window.form, { type: 'object', properties: { proof: { type: 'file' } } }).proof?.name`)).toBe('a.txt');
  });

  test('keeps a form inside a form, and leaves out a field joined to another', async () => {
    await open(`const input = (name, form) => { const one = document.createElement('input'); one.name = name; one.value = name; if (form) one.setAttribute('form', form); return one; };
      const outer = document.createElement('form'); const inner = document.createElement('form'); inner.append(input('inner')); const other = document.createElement('form'); other.id = 'other';
      outer.append(input('own'), inner, input('gone', 'other')); show(outer, other); window.outer = outer;`);
    expect(await read<unknown>(`collectFields(window.outer)`)).toEqual({ own: 'own', inner: 'inner' });
  });
});

describe('required and invalid', () => {
  test('one error marks every box of its set, and a required set holds its radios to it', async () => {
    await open(`const set = block('field-group', { legend: 'Ways', field: 'ways' }, [block('checkbox', { label: 'Post', field: 'post' }), block('checkbox', { label: 'Phone', drawn: 'true' })]);
      const radios = block('field-group', { legend: 'Size', required: 'true' }, [block('radio', { label: 'S', name: 'size', value: 's' })]);
      show(set, radios, block('switch', { label: 'Terms', required: 'true' })); window.set = set;`);
    const marks = `[...document.querySelectorAll('[legend=Ways] input, ir-field-group:first-child input')].map(one => one.getAttribute('aria-invalid'))`;
    await read(`window.set.after(block('field-error', { for: 'ways', text: 'Choose one' }))`);
    expect(await read<unknown>(marks)).toEqual(['true', 'true']);
    expect(await read<string>(`document.querySelector('fieldset').getAttribute('aria-describedby')`)).toBe('ways-error');
    expect(await read<boolean>(`getComputedStyle(document.querySelectorAll('input')[1]).outlineColor === getComputedStyle(document.querySelector('ir-field-error p')).color`)).toBe(true);
    await read(`document.querySelector('ir-field-error').setAttribute('text', '')`);
    expect(await read<unknown>(marks)).toEqual([null, null]);
    expect(await read<unknown>(`[...document.querySelectorAll('input[type=radio], input[role=switch]')].map(one => one.required)`)).toEqual([true, true]);
  });
});

describe('room and size by a named step', () => {
  const height = (of: string): string => `document.querySelector('${of}').getBoundingClientRect().height`;

  test('a field label takes a leading, and keeps its own without one', async () => {
    await open(`show(block('field-label', { id: 'own', for: 'a', text: 'Name' }), block('field-label', { id: 'tight', for: 'b', text: 'Name', leading: 'tight' }), block('field-label', { id: 'loose', for: 'c', text: 'Name', leading: 'loose' }));`);
    const [own, tight, loose] = await read<number[]>(`[${height('#own label')}, ${height('#tight label')}, ${height('#loose label')}]`) as [number, number, number];
    expect(tight).toBeLessThan(own);
    expect(loose).toBeGreaterThan(own);
  });

  test('a grid of days draws six weeks, or only the weeks of its month', async () => {
    await open(`show(...['six', 'month'].map(weekrows => block('day-grid', { id: weekrows, label: 'Days', month: '2026-02', firstday: 'sunday', outside: 'true', weekrows })));`);
    const weeks = (id: string): Promise<number> => read(`[...document.querySelectorAll('#${id} tbody tr')].filter(one => one.getBoundingClientRect().height > 0).length`);
    expect([await weeks('six'), await weeks('month')]).toEqual([6, 4]);
    // A week that is not drawn holds no day to move to, and comes back with a longer month.
    expect(await read<unknown>(`document.querySelectorAll('#month tr[hidden] [data-ir-day], #month tr[hidden] [tabindex]').length`)).toBe(0);
    for (const [month, many] of [['2026-08', 6], ['2026-04', 5]] as const) {
      await read(`document.querySelector('#month').setAttribute('month', '${month}')`);
      expect(await weeks('month')).toBe(many);
    }
  });

  test('the busy sign has sizes between small, regular and large, in order in every brand', async () => {
    await open(`show(...['tiny', 'small', 'small-5', 'small-75', 'regular', 'regular-5', 'large', 'huge'].map(size => block('busy', { label: 'Loading', size })));`);
    for (const brand of ['a', 'b', 'c']) {
      const sizes = await read<number[]>(`(document.documentElement.dataset.brand = '${brand}', [...document.querySelectorAll('ir-busy [aria-hidden]')].map(one => one.getBoundingClientRect().width))`);
      expect(new Set(sizes).size).toBe(8);
      expect([...sizes].sort((one, other) => one - other)).toEqual(sizes);
    }
    await read(`document.documentElement.style.cssText = '--icon-size-small:16px;--icon-size:24px;--icon-size-large:32px'`);
    expect(await read<number[]>(`[...document.querySelectorAll('ir-busy [aria-hidden]')].slice(1, 7).map(one => one.offsetWidth)`)).toEqual([16, 20, 22, 24, 28, 32]);
  });

  test('a group of options may have a rule above it, and a stack room at one side of its lines', async () => {
    await open(`const text = () => block('text', { value: 'A' });
      show(block('option-group', { id: 'plain', label: 'One' }, [text()]), block('option-group', { id: 'ruled', label: 'Two', ruleabove: 'true' }, [text()]), block('stack', { id: 'side', paddinginline: '1', paddinginlinestart: '4' }, [text()]));
      document.documentElement.style.cssText = '--rule-width:1px;--space-1:4px;--space-4:16px';`);
    expect(await read<number>(`${height('#ruled')} - ${height('#plain')}`)).toBe(5);
    expect(await read<unknown>(`(one => [one.borderTopWidth, one.borderBottomWidth, one.borderLeftWidth])(getComputedStyle(document.querySelector('#ruled')))`)).toEqual(['1px', '0px', '0px']);
    expect(await read<unknown>(`(one => [one.paddingLeft, one.paddingRight])(getComputedStyle(document.querySelector('#side')))`)).toEqual(['16px', '4px']);
    await read(`document.documentElement.dir = 'rtl'`);
    expect(await read<unknown>(`(one => [one.paddingLeft, one.paddingRight])(getComputedStyle(document.querySelector('#side')))`)).toEqual(['4px', '16px']);
  });

  test('a file field drawn plain is as tall as a field and has its words', async () => {
    await open(`show(block('text-field', { id: 'typed', label: 'A', field: 'a', name: 'a', paddingblock: '0' }), block('file-field', { id: 'file', field: 'b', name: 'b', drawn: 'plain' }));`);
    for (const tall of ['32px', '40px', '56px']) {
      await read(`document.documentElement.style.cssText = '--field-height:${tall};--control-height:${tall};--text-body:0.875rem'`);
      expect(await read<unknown>(`[${height('#file input')}, getComputedStyle(document.querySelector('#file input')).fontSize]`)).toEqual([Number.parseInt(tall, 10), '14px']);
    }
  });

  test('radios drawn as cards and joined stand in one frame', async () => {
    await open(`document.documentElement.style.setProperty('--radius-control', '8px'); document.documentElement.style.setProperty('--radius-card', '8px');
      show(block('row', { look: 'joined', fit: 'true' }, ['a', 'b', 'c'].map(value => block('radio', { name: 'r', value, label: value, look: 'card' }))));`);
    const corners = await read<string[]>(`[...document.querySelectorAll('ir-radio label')].map(one => { const { borderStartStartRadius: start, borderStartEndRadius: end } = getComputedStyle(one); return start + ' ' + end; })`);
    expect(corners).toEqual(['8px 0px', '0px 0px', '0px 8px']);
  });

  test('joined buttons with an edge of their own are as tall as one button', async () => {
    await open(`const button = () => block('button', { label: 'A', emphasis: 'secondary' });
      show(block('row', { fit: 'true' }, [button()]), block('row', { id: 'joined', look: 'joined', fit: 'true' }, [button(), button()]));`);
    expect(await read<number>(height('#joined'))).toBe(await read<number>(height('button')));
  });
});
