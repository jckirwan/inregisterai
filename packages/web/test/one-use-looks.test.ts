import { describe, expect, test } from 'bun:test';
import type { Page } from 'playwright';
import { layoutHarness } from './layout-harness.ts';

/** One use takes a look of its own by a named step (0275), in Chromium, drawn as a site draws it. */
const drawn = layoutHarness();
const words = (key: string) => ({ text: { text: `@text.${key}` } });
const say = words('title');
const css = (page: Page, selector: string, property: string, pseudo?: string) =>
  page.$$eval(selector, (all, [name, part]) => all.map(one => getComputedStyle(one, part || undefined).getPropertyValue(name!)), [property, pseudo ?? ''] as const);

async function open(composition: readonly object[], brand?: Readonly<Record<string, string>>): Promise<Page> {
  const { page, problems } = await drawn.open(composition, brand === undefined ? {} : { brand });
  expect(problems.filter(one => !one.startsWith('IR201') && !one.startsWith('IR30'))).toEqual([]);
  return page;
}

describe('a look for one use', () => {
  test('a gap on an inline list is the room between its items, 0 too', async () => {
    const page = await open([{ list: { kind: 'inline', gap: 0, children: [say, say] } }, { list: { kind: 'inline', children: [say, say] } }]);
    expect(await css(page, 'ir-list', 'column-gap')).toEqual(['0px', '8px']);
    await page.context().close();
  });

  test('a tag and a card take the small and medium corners', async () => {
    const page = await open([{ tag: { label: 'SKU', round: 'small' } }, { card: { round: 'medium', padding: 2, children: [say] } }]);
    expect([...(await css(page, 'ir-tag > span', 'border-top-left-radius')), ...(await css(page, 'ir-card', 'border-top-left-radius'))]).toEqual(['4px', '6px']);
    await page.context().close();
  });

  test('a scrim takes a soft and a strong strength', async () => {
    const page = await open([
      { stack: { wash: 'scrim', scrimstrength: 'soft', children: [say] } },
      { stack: { wash: 'scrim', scrimstrength: 'strong', children: [say] } },
    ]);
    expect(await css(page, 'ir-stack[wash=scrim]', 'background-color')).toEqual(['color(srgb 0 0 0 / 0.55)', 'color(srgb 0 0 0 / 0.8)']);
    await page.context().close();
  });

  test('a disclosure turns its arrow its own way, or shows two icons, and may fill its summary alone', async () => {
    const page = await open([
      { disclosure: { summary: 'SKU', arrowturn: 'side', children: [say] } },
      { disclosure: { summary: 'SKU', expandicon: 'plus', collapseicon: 'minus', look: 'filled-summary', children: [say] } },
    ]);
    const first = page.locator('summary').nth(0);
    const second = page.locator('summary').nth(1);
    const turn = () => first.evaluate(one => getComputedStyle(one.lastElementChild!).rotate);
    const shown = () => second.evaluate(one => [...one.querySelectorAll('[data-ir-icons] > *')].map(icon => icon.getBoundingClientRect().width > 0));
    expect(await turn()).toBe('-90deg');
    expect(await shown()).toEqual([true, false]);
    await first.press('Enter');
    await second.press('Enter');
    expect(await turn()).toBe('0deg');
    expect(await shown()).toEqual([false, true]);
    expect(await second.evaluate(one => getComputedStyle(one).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    await page.context().close();
  });

  test('a row of tabs takes its own weights and bar, and may have no rail', async () => {
    const tab = { button: { label: 'SKU', emphasis: 'text' } };
    const page = await open([{ row: { look: 'tabs', tabweight: 'regular', chosenweight: 'bold', barthickness: 'thin', railthickness: 'none', children: [tab, tab] } }]);
    await page.$eval('button', one => one.setAttribute('aria-selected', 'true'));
    expect(await css(page, 'ir-row button', 'font-weight')).toEqual(['700', '400']);
    expect(await css(page, 'button[aria-selected=true]', 'height', '::after')).toEqual(['4px']);
    expect(await css(page, 'ir-row', 'border-bottom-width')).toEqual(['0px']);
    await page.context().close();
  });

  test('a window has a deeper backdrop and a close button in the corner of the screen', async () => {
    const page = await open([
      { overlay: { handle: 'win', label: 'SKU', backdrop: 'deep', corner: [{ button: { label: 'SKU', emphasis: 'quiet', 'on press': { close: 'win' } } }], body: [say] } },
      { button: { label: 'SKU', handle: 'opener', 'on press': { open: 'win' } } },
    ]);
    await page.locator('ir-button button').last().click();
    const box = await page.locator('[data-ir-part=corner]').boundingBox();
    expect(box!.y).toBeLessThan(30);
    expect(box!.x + box!.width).toBeGreaterThan(1150);
    await page.keyboard.press('Tab');
    await page.locator('[data-ir-part=corner] button').click();
    expect(await page.$eval('dialog', one => (one as HTMLDialogElement).open)).toBe(false);
    await page.context().close();
  });

  test('what stands in the corner is drawn in words that read on the scrim', async () => {
    const press = { close: 'win' };
    const kinds = ['quiet', 'secondary', 'text'];
    // A brand whose see-through buttons have black words.
    const brand = Object.fromEntries(['quiet', 'secondary', 'bare'].flatMap(kind => ['', '-hover', '-press'].flatMap(state => [[`--button-${kind}${state}-surface`, 'transparent'], [`--button-${kind}${state}-text`, '#000000']])));
    const page = await open([
      {
        overlay: {
          handle: 'win',
          label: 'SKU',
          backdrop: 'scrim',
          corner: [
            ...kinds.map(emphasis => ({ button: { label: 'SKU', emphasis, icon: 'close', 'on press': press } })),
            ...kinds.map(emphasis => ({ 'outside-link': { label: 'SKU', href: '/x', look: 'button', emphasis } })),
            { 'outside-link': { label: 'SKU', href: '/x' } },
          ],
          body: [say],
        },
      },
      { button: { label: 'SKU', handle: 'opener', 'on press': { open: 'win' } } },
    ], brand);
    await page.locator('ir-button button').last().click();
    const words = await page.$eval('[data-ir-part=corner]', one => getComputedStyle(one).color);
    const held = page.locator('[data-ir-part=corner] :is(button, a)');
    expect(await held.count()).toBe(7);
    for (let at = 0; at < 7; at += 1) {
      await page.mouse.move(600, 700);
      const colour = () => held.nth(at).evaluate(one => getComputedStyle(one).color);
      expect([at, 'rest', await colour()]).toEqual([at, 'rest', words]);
      await held.nth(at).hover();
      await page.waitForTimeout(300);
      expect([at, 'hover', await colour()]).toEqual([at, 'hover', words]);
      await page.mouse.down();
      expect([at, 'press', await colour()]).toEqual([at, 'press', words]);
      await page.mouse.move(600, 700);
      await page.mouse.up();
    }
    await page.context().close();
  });

  test('a fill stops inside the edge, or runs under it where the brand says so, on every kind of button (0297)', async () => {
    const kinds = ['primary', 'secondary', 'quiet', 'danger', 'success', 'warning', 'text'];
    const button = (emphasis: string, more: object = {}) => ({ button: { label: 'SKU', emphasis, 'on press': { close: 'win' }, ...more } });
    const drawnWith = async (brand?: Readonly<Record<string, string>>) => {
      const page = await open([{ overlay: { handle: 'win', label: 'SKU', body: [say] } }, ...kinds.map(kind => button(kind)), { 'outside-link': { label: 'SKU', href: '/x', look: 'button' } }, { row: { look: 'joined', children: [button('secondary'), button('secondary')] } }], brand);
      const all = page.locator(':is(ir-button button, ir-outside-link a)');
      const seen = async (at: number) => all.nth(at).evaluate(one => [getComputedStyle(one).backgroundClip, one.getBoundingClientRect().width, one.getBoundingClientRect().height]);
      const out: (string | number)[][] = [];
      for (let at = 0; at < (await all.count()); at += 1) {
        out.push(await seen(at));
        await all.nth(at).hover();
        expect((await seen(at))[0]).toBe(out[at]![0]!);
      }
      await page.context().close();
      return out;
    };
    const [inside, under] = [await drawnWith(), await drawnWith({ '--button-fill-box': 'border-box' })];
    expect(inside.length).toBe(kinds.length + 3);
    expect(new Set(inside.map(one => one[0]))).toEqual(new Set(['padding-box']));
    expect(new Set(under.map(one => one[0]))).toEqual(new Set(['border-box']));
    expect(under.map(one => one.slice(1))).toEqual(inside.map(one => one.slice(1)));
  });

  test('an open button holds the look it has under a pointer, or pressed, where the brand says so (0298)', async () => {
    const looks = { primary: {}, secondary: {}, quiet: {}, danger: {}, text: {}, toned: { emphasis: 'quiet', tone: 'muted' }, washed: { wash: 'info' }, inheriting: { emphasis: 'text', inheritink: true }, field: { emphasis: 'secondary', fieldheight: true, look: 'filled' } };
    const all = Object.entries(looks).map(([name, more]) => ({ button: { label: 'SKU', emphasis: name, 'on press': { close: 'win' }, ...more } })).map(({ button }) => ({ button: ['washed'].includes(button.emphasis) ? { ...button, emphasis: 'primary' } : button }));
    const uses = [{ overlay: { handle: 'win', label: 'SKU', bare: true, backdrop: 'scrim', body: all.slice(0, 5) } }, { button: { label: 'SKU', handle: 'opener', 'on press': { open: 'win' } } }, ...all, { stack: { surface: 'inverse', children: all.slice(0, 5) } }];
    // A quiet button with no fill at rest and one under a pointer, as a menu's button often is.
    const own = { '--button-quiet-surface': 'transparent', '--button-quiet-hover-surface': '#e5e5e5', '--button-quiet-hover-text': '#171717', '--button-quiet-press-surface': '#d4d4d4', '--button-quiet-press-text': '#171717', '--inverse-quiet-text': '#ffffff' };
    for (const look of ['none', 'hover', 'press'] as const) {
      const page = await open(uses, { ...own, '--button-open-look': look, '--button-danger-open-look': 'none' });
      await page.addStyleTag({ content: '*{transition:none!important}' });
      const check = async (selector: string, kinds: readonly string[]) => {
        const held = page.locator(selector);
        expect(await held.count()).toBe(kinds.length);
        for (let at = 0; at < kinds.length; at += 1) {
          const one = held.nth(at);
          const seen = () => one.evaluate(box => ['background-color', 'color', 'border-top-color'].map(name => getComputedStyle(box).getPropertyValue(name)));
          const as = async (state: 'none' | 'hover' | 'press') => {
            await page.mouse.move(1190, 790);
            if (state !== 'none') await one.hover();
            if (state === 'press') await page.mouse.down();
            const got = await seen();
            await page.mouse.move(1190, 790);
            if (state === 'press') await page.mouse.up();
            return got;
          };
          const want = await as(kinds[at] === 'danger' ? 'none' : look);
          const pressed = await as('press');
          await one.evaluate(box => box.setAttribute('aria-expanded', 'true'));
          expect([look, selector, kinds[at], ...(await as('none'))]).toEqual([look, selector, kinds[at]!, ...want]);
          expect([look, selector, kinds[at], 'press', ...(await as('press'))]).toEqual([look, selector, kinds[at]!, 'press', ...pressed]);
          await one.evaluate(box => box.removeAttribute('aria-expanded'));
        }
      };
      const names = Object.keys(looks);
      await check('ir-button:not(dialog *, ir-stack *) button:not([id*=opener])', ['opener', ...names]);
      await check('ir-stack ir-button button', names.slice(0, 5));
      await page.locator('ir-button:not(dialog *, ir-stack *) button').first().click();
      await check('dialog ir-button button', names.slice(0, 5));
      await page.context().close();
    }
  }, 120_000);

  test('the words of a button take the line height the brand gives them, or the typeface its own', async () => {
    const uses = [{ button: { label: 'SKU', emphasis: 'quiet', density: 'compact', 'on press': { close: 'win' } } }, { button: { label: 'SKU', size: 'small', 'on press': { close: 'win' } } }, { 'outside-link': { label: 'SKU', href: '/x', look: 'button' } }, { button: { label: 'SKU', leading: 'loose', 'on press': { close: 'win' } } }, { overlay: { handle: 'win', label: 'SKU', body: [say] } }];
    const read = async (brand: Readonly<Record<string, string>>) => {
      const page = await open(uses, brand);
      const out = await page.$$eval(':is(ir-button button, ir-outside-link a)', all => all.map(one => [getComputedStyle(one).lineHeight, parseFloat(getComputedStyle(one).lineHeight) / parseFloat(getComputedStyle(one).fontSize), one.getBoundingClientRect().height] as const));
      await page.context().close();
      return out;
    };
    const plain = await read({});
    expect((await read({ '--small-leading': '1.3', '--button-leading': 'initial' })).slice(0, 1).map(one => one[1])).toEqual([1.3]);
    const normal = await read({ '--button-leading': 'normal', '--small-leading': '1.3' });
    expect(normal.slice(0, 3).map(one => one[0])).toEqual(['normal', 'normal', 'normal']);
    const set = await read({ '--button-leading': '1.25' });
    for (const one of set.slice(0, 3)) expect(one[1]).toBeCloseTo(1.25, 2);
    // Its own step wins, and no button gets lower than its height setting holds it.
    expect([normal[3], set[3]]).toEqual([plain[3], plain[3]]);
    for (const all of [normal, set]) for (const [at, one] of all.entries()) expect(one[2]).toBeGreaterThanOrEqual(Math.min(plain[at]![2], at === 0 ? 24 : 44));
  });

  test('a row of a side navigation takes the room above and below the brand gives it, and never goes under 24px', async () => {
    const press = { close: 'win' };
    const uses = [
      { region: { kind: 'navigation', look: 'side', label: 'SKU', children: [{ 'outside-link': { label: 'SKU', href: '/x' } }, { button: { label: 'SKU', emphasis: 'text', 'on press': press } }, { heading: { text: 'SKU' } }, { 'outside-link': { label: 'SKU', href: '/x', tap: 'roomy' } }, { button: { label: 'SKU', emphasis: 'secondary', 'on press': press } }] } },
      { 'outside-link': { label: 'SKU', href: '/x' } },
      { overlay: { handle: 'win', label: 'SKU', body: [say] } },
    ];
    const read = async (brand: Readonly<Record<string, string>>, unset = false) => {
      const page = await open(uses, brand);
      if (unset) await page.addStyleTag({ content: '[data-brand][data-brand]{--side-item-room-block:initial}' });
      const out = await page.$$eval(':is(ir-region a, ir-region button, ir-region h2, ir-outside-link a)', all => all.map(one => [one.getBoundingClientRect().height, parseFloat(getComputedStyle(one).lineHeight)] as const));
      await page.context().close();
      return out;
    };
    const plain = await read({});
    const roomy = await read({ '--side-item-room-block': '10px' });
    for (const [tall, line] of roomy.slice(0, 3)) expect(tall).toBeCloseTo(line + 20, 1);
    const none = await read({ '--side-item-room-block': '0px' });
    for (const [tall, line] of none.slice(0, 3)) expect(tall).toBeCloseTo(Math.max(24, line), 1);
    // A tap step of its own, a button with a fill or an edge, and a link outside the navigation stay as they were.
    for (const all of [roomy, none]) expect(all.slice(3)).toEqual(plain.slice(3));
    expect(plain[0]![0]).toBe(36);
    // A brand that leaves it unset, beside one that sets it.
    expect(await read({ '--side-item-room-block': '10px' }, true)).toEqual(plain);
  });

  test('a link takes a letter spacing, in a navigation and as a button too', async () => {
    const link = (more: object = {}) => ({ 'outside-link': { label: 'SKU', href: '/x', ...more } });
    const nav = (look: string, more: object) => ({ region: { kind: 'navigation', look, label: 'SKU', children: [link(more)] } });
    const uses = (more: object) => [link(more), link({ look: 'button', ...more }), nav('side', more), nav('bar', more)];
    const page = await open([...uses({ tracking: 'wider' }), ...uses({})]);
    const seen = (await css(page, 'ir-outside-link a', 'letter-spacing')).map(one => parseFloat(one) || 0);
    expect(seen.length).toBe(8);
    for (let at = 0; at < 4; at += 1) expect([at, seen[at]! > seen[at + 4]!]).toEqual([at, true]);
    await page.context().close();
  });

  test('a leading step on a tiny text wins over the line height of tiny words', async () => {
    const tiny = (more: object = {}) => ({ text: { text: '@text.title', size: 'tiny', ...more } });
    const page = await open([tiny(), tiny({ leading: 'tight' }), tiny({ leading: 'tight md:loose' }), { stack: { children: [tiny({ leading: 'tight' })] } }], { '--tiny-leading': '1.66', '--leading-tight': '1.2', '--leading-loose': '1.9' });
    const seen = await page.$$eval('ir-text > *', all => all.map(one => parseFloat(getComputedStyle(one).lineHeight) / parseFloat(getComputedStyle(one).fontSize)));
    [1.66, 1.2, 1.9, 1.2].forEach((want, at) => expect(seen[at]!).toBeCloseTo(want, 2));
    await page.context().close();
  });

  test('the focus ring stands as far off as the brand says, and is never cut short or thinner', async () => {
    const uses = [{ button: { label: 'SKU', 'on press': { close: 'win' } } }, { 'outside-link': { label: 'SKU', href: '/x' } }, { 'text-field': { name: 'a', label: 'SKU' } }, { checkbox: { name: 'b', label: 'SKU' } }, { radio: { name: 'c', value: 'x', label: 'SKU', look: 'card' } }, { overlay: { handle: 'win', label: 'SKU', body: [say] } }];
    const read = async (brand: Readonly<Record<string, string>>) => {
      const page = await open(uses, brand);
      const out: string[][] = [];
      for (let at = 0; at < 5; at += 1) {
        await page.keyboard.press('Tab');
        out.push(await page.evaluate(() => {
          let one: Element | null = document.activeElement;
          while (one !== null && getComputedStyle(one).outlineStyle !== 'solid') one = one.parentElement;
          const style = one === null ? undefined : getComputedStyle(one);
          return style === undefined ? [] : [style.outlineOffset, style.outlineWidth, style.outlineColor];
        }));
      }
      await page.context().close();
      return out;
    };
    const plain = await read({});
    expect(plain.map(one => one[0])).toEqual(['4px', '4px', '4px', '4px', '2px']);
    const close = await read({ '--focus-ring-offset': '0px' });
    expect(close.map(one => one[0])).toEqual(['0px', '0px', '0px', '0px', '0px']);
    expect(close.map(one => one.slice(1))).toEqual(plain.map(one => one.slice(1)));
  });

  test('a code in boxes that is off tints each box, and not the room between them', async () => {
    const page = await open([{ 'text-field': { name: 'a', label: 'SKU', boxes: true, digits: true, invalid: 'SKU', maxlength: 4, disabled: true, reason: 'SKU', boxgap: 3 } }, { 'text-field': { name: 'b', label: 'SKU', disabled: true, reason: 'SKU' } }], { '--field-disabled-tint': '6%' });
    const [plain] = await css(page, 'ir-text-field:last-of-type input', 'background-color');
    expect(await css(page, 'ir-text-field:first-of-type :is([data-ir-code], [data-ir-code] > input, :has(> [data-ir-code]))', 'background-color')).toEqual(Array(await page.locator('ir-text-field:first-of-type :is([data-ir-code], [data-ir-code] > input, :has(> [data-ir-code]))').count()).fill('rgba(0, 0, 0, 0)'));
    expect(await css(page, '[data-ir-code] > span', 'background-color')).toEqual([plain!, plain!, plain!, plain!]);
    await page.context().close();
  });

  test('a file field that is off has the tint every field that is off has', async () => {
    const off = { name: 'a', disabled: true, reason: 'SKU' };
    const page = await open([{ 'text-field': { ...off, label: 'SKU' } }, { 'field-label': { for: 'b', text: 'SKU' } }, { 'file-field': { ...off, field: 'b', name: 'b', drawn: 'box', placeholder: 'SKU' } }, { 'field-label': { for: 'c', text: 'SKU' } }, { 'file-field': { ...off, field: 'c', name: 'c', drawn: 'area', button: 'SKU' } }], { '--field-disabled-tint': '6%' });
    const [plain] = await css(page, 'ir-text-field input', 'background-color');
    expect(await css(page, '[data-ir-file-face]', 'background-color')).toEqual([plain!, plain!]);
    await page.context().close();
  });

  test('a label resting in a field stands on its middle at each density', async () => {
    const fields = [undefined, 'compact', 'regular', 'roomy'].flatMap(density => ['inside', 'within'].map(labelplace => ({ 'text-field': { name: `${density}${labelplace}`, label: 'SKU', labelplace, ...(density === undefined ? {} : { density }) } })));
    const page = await open(fields, { '--control-height-compact': '32px', '--control-height-roomy': '56px' });
    const off = await page.$$eval('ir-text-field', all => all.map(one => { const mid = (part: Element) => { const { top, height } = part.getBoundingClientRect(); return top + height / 2; }; return Math.abs(mid(one.querySelector('label')!) - mid(one.querySelector('input')!)); }));
    // Every second field holds its label within it, and a low one grows by a pixel or two to do so, which the resting label does not follow.
    expect(off.filter((_, at) => at % 2 === 0).map(one => Math.round(one))).toEqual([0, 0, 0, 0]);
    for (const one of off) expect(one).toBeLessThan(1.5);
    await page.context().close();
  });

  test('a window may open with the words of its first field picked out', async () => {
    const field = (name: string) => ({ 'text-field': { name, label: 'SKU', value: 'SKU-1' } });
    const page = await open([{ overlay: { handle: 'rename', label: 'SKU', selectfirst: true, body: [field('a')] } }, { overlay: { handle: 'plain', label: 'SKU', body: [field('b')] } }, { overlay: { handle: 'none', label: 'SKU', selectfirst: true, body: [say], footer: [{ button: { label: 'SKU', 'on press': { close: 'none' } } }] } }, ...['rename', 'plain', 'none'].map(one => ({ button: { label: 'SKU', 'on press': { open: one } } }))]);
    const picked = async (at: number) => {
      await page.locator('main > ir-button button, ir-button:not(dialog *) button').nth(at).click();
      await page.waitForSelector('dialog[open]');
      const said = await page.evaluate(() => { const one = document.activeElement; return one instanceof HTMLInputElement ? one.value.slice(one.selectionStart ?? 0, one.selectionEnd ?? 0) : one?.localName; });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.querySelector('dialog[open]') === null);
      return said;
    };
    expect([await picked(0), await picked(1), await picked(2)]).toEqual(['SKU-1', '', 'button']);
    await page.context().close();
  });

  test('a part that opens under a resting mouse has waits of its own', async () => {
    const card = { name: 'waiting', level: 'block', kind: 'composition', purpose: 'A part that opens under a mouse.', props: { wait: 'string', linger: 'string' }, local: { open: { shape: 'boolean', start: false, purpose: 'Whether it shows.' } }, composition: [{ button: { expands: true, label: '#nav.pricing', behaviours: [{ disclose: { open: '@local.open', panel: '@handle.part', hover: true, wait: '@props.wait', linger: '@props.linger' } }], 'on expand': { set: { 'local.open': '@event.open' } } } }, { stack: { handle: 'part', children: [{ text: { text: '#nav.pricing' } }] } }] };
    const { page, problems } = await drawn.open([{ waiting: { wait: 'none', linger: 'short' } }, { waiting: { wait: 'long', linger: 'long' } }], { cards: [card], motion: true });
    expect(problems).toEqual([]);
    /** How long, in the page's own time, from the mouse coming or going until the part is as it should be. */
    const took = async (at: number, shown: boolean): Promise<number> => {
      const wait = page.evaluate(([index, open]) => new Promise<number>(done => {
        const button = document.querySelectorAll('ir-button')[index]!;
        const part = document.querySelectorAll<HTMLElement>('ir-stack')[index]!;
        button.addEventListener(open === 1 ? 'pointerenter' : 'pointerleave', () => { const from = performance.now(); const look = () => { if (part.hidden === (open === 0)) done(performance.now() - from); else requestAnimationFrame(look); }; look(); }, { once: true });
      }), [at, shown ? 1 : 0] as const);
      if (shown) await page.locator('ir-button button').nth(at).hover();
      else await page.mouse.move(600, 500);
      return wait;
    };
    const times = [await took(0, true), await took(0, false), await took(1, true), await took(1, false)];
    expect(times[0]).toBeLessThan(290);
    expect(times[1]).toBeGreaterThan(140);
    expect(times[2]).toBeGreaterThan(780);
    expect(times[3]).toBeGreaterThan(780);
    await page.context().close();
  });

  test('a side that shows nothing takes no room, and the button outside it brings it back', async () => {
    const link = { link: { to: '/', label: '#nav.pricing' } };
    const side = (look: string, more: object, held: object) => ({ stack: { look, ...more, children: [held] } });
    const folding = { name: 'folding', level: 'block', kind: 'composition', purpose: 'Two sides and the button that folds them.', local: { open: { shape: 'boolean', start: true, purpose: 'Whether they show.' } }, composition: [{ row: { narrow: 'keep', gap: 0, children: [side('side', {}, { stack: { when: '@local.open', children: [link] } }), side('rail', { edge: 'start' }, { link: { ...link.link, when: '@local.open' } }), { button: { label: '#nav.pricing', 'on press': { set: { 'local.open': { '@local.open': 'not' } } } } }] } }] };
    const { page, problems } = await drawn.open([{ folding: {} }], { cards: [folding], width: 900, brand: { '--sidebar-folded-width': '80px' } });
    expect(problems).toEqual([]);
    const wide = () => page.$$eval("[look='side'], [look='rail'], ir-button", all => all.map(one => Math.round(one.getBoundingClientRect().width)));
    const at = () => page.$eval('ir-button', one => one.getBoundingClientRect().x);
    const [first, start] = [await wide(), await at()];
    expect(first.every(one => one > 0)).toBe(true);
    await page.locator('ir-button button').click();
    await page.waitForFunction(() => document.querySelectorAll("[look='side'] a").length === 0);
    expect((await wide()).slice(0, 2)).toEqual([0, 0]);
    expect(await at()).toBe(start - first[0]! - first[1]!);
    await page.keyboard.press('Enter');
    await page.waitForSelector("[look='side'] a");
    expect(await wide()).toEqual(first);
    await page.context().close();
  });

  describe('links only as tall as their words keep what comes next out of reach of their middles', () => {
    const LINE = { '--leading-tight': '1.1', '--trail-gap': '0px', '--table-cell-padding-block': '0px' };
    const link = (more: object = {}) => ({ 'outside-link': { label: 'I', href: '/x', underline: 'none', reach: 'words', size: 'tiny', leading: 'tight', ...more } });
    const many = (count: number) => Array.from({ length: count }, () => link());
    /** The least room from the middle of a short link to another middle, and to the edge of any other control; the lines they stand on; and how tall the links are over their line. */
    const measured = async (composition: readonly object[], width = 420) => {
      const page = await open(composition, LINE);
      await page.setViewportSize({ width, height: 800 });
      const found = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('a, button')].map(one => ({ box: one.getBoundingClientRect(), line: parseFloat(getComputedStyle(one).lineHeight), short: one.closest("[reach='words']") !== null }));
        const short = boxes.filter(one => one.short).map(({ box, line }) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2, over: Math.abs(box.height - line) }));
        const others = boxes.filter(one => !one.short).map(one => one.box);
        const between = short.flatMap((one, at) => short.slice(at + 1).map(two => Math.hypot(one.x - two.x, one.y - two.y)));
        const edges = short.flatMap(one => others.map(box => Math.hypot(Math.max(box.left - one.x, 0, one.x - box.right), Math.max(box.top - one.y, 0, one.y - box.bottom))));
        return { between: Math.min(...between), edge: Math.min(...edges), lines: new Set(short.map(one => Math.round(one.y))).size, over: Math.max(...short.map(one => one.over)) };
      });
      await page.context().close();
      expect(found.over).toBeLessThan(1);
      expect(found.lines).toBeGreaterThan(1);
      expect(found.between).toBeGreaterThanOrEqual(23.95);
      return found;
    };
    test('in a trail that wraps', async () => {
      await measured([{ list: { look: 'trail', children: many(24) } }]);
    });
    test('in a stack, which adds only the room that is missing', async () => {
      const close = await measured([{ stack: { gap: 0, children: many(4) } }]);
      expect(close.between).toBeLessThan(24.5);
      const part = await measured([{ stack: { gap: 1, children: many(4) } }]);
      expect(part.between).toBeLessThan(24.5);
      const far = await measured([{ stack: { gap: 4, children: many(4) } }]);
      // The step and the line, and nothing more.
      expect(far.between).toBeCloseTo(20 + 13 * 1.1, 0);
    });
    test('in a plain list', async () => {
      await measured([{ list: { kind: 'bare', gap: 0, children: many(4) } }]);
    });
    test('in the rows of a table, with the brand\'s room in a cell and with its own', async () => {
      for (const padding of [{}, { padding: 0 }, { paddingblock: 1 }]) await measured([{ table: { caption: 'SKU', ...padding, headers: [{ text: { text: 'SKU' } }], cells: many(3) } }]);
    });
    test('in a row that wraps', async () => {
      await measured([{ row: { narrow: 'wrap', gap: 0, children: many(40) } }]);
    });
    test('with a control close above and close below', async () => {
      const button = { button: { label: 'SKU' } };
      const close = (...children: readonly object[]) => ({ stack: { gap: 0, children: [button, ...children, button] } });
      for (const held of [[link()], [{ row: { gap: 0, children: [link()] } }], [{ stack: { gap: 4, children: [link(), link()] } }], [{ list: { look: 'trail', children: [link(), link()] } }]]) {
        const found = await measured([close(...held), close(...held)]);
        expect(found.edge).toBeGreaterThanOrEqual(11.95);
      }
    });
  });

  test('a window on a side may have its edge only where it faces the page', async () => {
    const sides = ['end', 'start', 'bottom', 'top'];
    const page = await open([...sides.map(side => ({ overlay: { handle: side, label: 'SKU', side, edge: 'strong', edgeside: 'page', body: [say] } })), { overlay: { handle: 'whole', label: 'SKU', side: 'end', edge: 'strong', body: [say] } }, { button: { label: 'SKU', 'on press': { open: 'end' } } }]);
    const widths = (property: string) => css(page, 'dialog', property);
    const [top, right, bottom, left] = [await widths('border-top-width'), await widths('border-right-width'), await widths('border-bottom-width'), await widths('border-left-width')];
    const drawn = sides.map((_, at) => [top[at], right[at], bottom[at], left[at]].map(one => one !== '0px'));
    expect(drawn).toEqual([[false, false, false, true], [false, true, false, false], [true, false, false, false], [false, false, true, false]]);
    expect([top[4], right[4], bottom[4], left[4]].includes('0px')).toBe(false);
    await page.context().close();
  });

  test('a panel leaves its top line to what is above it', async () => {
    const page = await open([{ stack: { wash: 'muted', washedge: true, joinedabove: true, children: [say] } }]);
    expect([...(await css(page, 'ir-stack', 'border-top-width')), ...(await css(page, 'ir-stack', 'border-bottom-width'))]).toEqual(['0px', '1px']);
    await page.context().close();
  });

  test('the current page keeps its fill under a pointer, as a button too', async () => {
    const page = await open([{ list: { look: 'pages', children: [{ button: { label: 'SKU', emphasis: 'text' } }] } }]);
    await page.addStyleTag({ content: '[data-brand]{--pages-current-surface:#171717}' });
    await page.$eval('button', one => one.setAttribute('aria-current', 'page'));
    await page.locator('button').hover();
    await page.waitForTimeout(300);
    expect(await css(page, 'button', 'background-color')).toEqual(['rgb(23, 23, 23)']);
    await page.context().close();
  });
});
