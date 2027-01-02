import { describe, expect, test } from 'bun:test';
import { layoutHarness } from './layout-harness.ts';

/** Looks a brand gives: each one drawn in Chromium, with what the check says about it. */
const h = layoutHarness();

const table = (more: object): object => ({ table: { caption: 'Orders', ...more, headers: [{ text: { text: 'Name' } }, { text: { text: 'Note', tone: 'muted' } }], cells: ['One', 'Two', 'Three'].flatMap(name => [{ text: { text: name } }, { text: { text: 'Ready', tone: 'muted' } }]) } });

describe('a chosen row in the brand’s own fill (0325)', () => {
  const fill = { '--row-chosen-surface': '#1f4fa8', '--row-chosen-text': '#ffffff' };
  const rows = (page: Awaited<ReturnType<typeof h.open>>['page']) =>
    page.evaluate(() => [...document.querySelectorAll('tbody tr')].map(row => ({ fill: getComputedStyle(row).backgroundColor, words: [...row.querySelectorAll('ir-text > *')].map(one => getComputedStyle(one).color), bar: getComputedStyle(row.firstElementChild as Element).boxShadow })));

  test('a solid fill takes its words and a bar, and the striped rows keep their tint', async () => {
    const { page, problems } = await h.open([table({ rowtones: ['muted', 'chosen', 'none'] })], { brand: fill });
    expect(problems.filter(one => !one.startsWith('IR201'))).toEqual([]);
    const [striped, chosen, plain] = await rows(page);
    expect(chosen?.fill).toBe('rgb(31, 79, 168)');
    expect(chosen?.words).toEqual(['color(srgb 1 1 1)', 'color(srgb 1 1 1)']);
    expect(chosen?.bar).toContain('color(srgb 1 1 1)');
    expect(striped?.fill).not.toBe(chosen?.fill);
    expect(striped?.bar).toBe('none');
    expect(plain?.bar).toBe('none');
    expect(plain?.words[0]).not.toBe('color(srgb 1 1 1)');
  });

  test('a ticked row takes it, and left unset a chosen row is as before', async () => {
    const { page } = await h.open([table({ tintticked: true, rowtones: ['none', 'chosen', 'none'] })]);
    const [, chosen] = await rows(page);
    expect(chosen?.bar).toBe('none');
    expect(chosen?.fill).not.toBe('rgb(31, 79, 168)');
    expect(chosen?.words[0]).not.toBe('color(srgb 1 1 1)');
  });

  test('a row whose box is ticked takes it too', async () => {
    const pick = (name: string, checked: boolean): object[] => [{ checkbox: { label: name, checked } }, { text: { text: 'Ready' } }];
    const { page } = await h.open([{ table: { caption: 'Orders', tintticked: true, headers: [{ text: { text: 'Name' } }, { text: { text: 'Note' } }], cells: [...pick('One', true), ...pick('Two', false)] } }], { brand: fill });
    const [ticked, other] = await page.evaluate(() => [...document.querySelectorAll('tbody tr')].map(row => [getComputedStyle(row).backgroundColor, getComputedStyle(row.firstElementChild as Element).boxShadow]));
    expect(ticked?.[0]).toBe('rgb(31, 79, 168)');
    expect(ticked?.[1]).toContain('inset');
    expect(other?.[1]).toBe('none');
  });

  test('words that cannot be read on the fill are refused', async () => {
    const { problems } = await h.open([table({ rowtones: ['chosen'] })], { brand: { '--row-chosen-surface': '#1f4fa8' } });
    expect(problems.join('\n')).toContain('IR505');
  });
});

describe('the corners of a dialog, a drawer and a sheet (0326)', () => {
  const overlay = (more: object): object => ({ overlay: { open: true, label: { text: 'Filters' }, ...more, children: [{ text: { text: 'Words' } }] } });
  const corners = async (more: object, brand?: Record<string, string>): Promise<string[]> => {
    const { page } = await h.open([overlay(more)], brand === undefined ? {} : { brand });
    return page.locator('ir-overlay dialog').evaluate(one => {
      const style = getComputedStyle(one);
      return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius];
    });
  };

  test('only the corners away from the screen’s edge are rounded', async () => {
    const round = { '--overlay-radius': '2rem' };
    expect(await corners({}, round)).toEqual(['32px', '32px', '32px', '32px']);
    expect(await corners({ side: 'end' }, round)).toEqual(['32px', '0px', '0px', '32px']);
    expect(await corners({ side: 'bottom' }, round)).toEqual(['32px', '32px', '0px', '0px']);
  });

  test('left unset, a drawer is square', async () => {
    expect(await corners({ side: 'end' })).toEqual(['0px', '0px', '0px', '0px']);
  });
});

describe('the required mark before the words (0327)', () => {
  const drawn = async (brand: Record<string, string>) => {
    const { page, problems } = await h.open([{ 'text-field': { name: 'n', label: 'Name', required: true } }], { brand });
    const marks = await page.locator('ir-text-field label').evaluate(label => [getComputedStyle(label, '::before').content, getComputedStyle(label.querySelector('[data-ir-required]') as Element, '::after').content]);
    return { marks, problems: problems.filter(one => !one.startsWith('IR201')) };
  };

  test('a brand stands it first, and left unset it ends the words', async () => {
    const first = await drawn({ '--required-mark': 'asterisk', '--required-mark-place': 'start' });
    expect(first).toEqual({ marks: ['"*"', 'none'], problems: [] });
    expect((await drawn({ '--required-mark': 'asterisk' })).marks).toEqual(['none', '"*"']);
  });

  test('a place that is neither is refused', async () => {
    expect((await drawn({ '--required-mark-place': 'middle' })).problems.join('\n')).toContain('--required-mark-place');
  });
});

describe('an avatar that follows its size step (0328)', () => {
  const widths = async (brand?: Record<string, string>): Promise<number[]> => {
    const one = (more: object): object => ({ avatar: { name: 'Ada Lovelace', fromname: true, ...more } });
    const { page } = await h.open([one({ size: 'small' }), one({ size: 'heading' }), one({}), one({ size: 'heading', boxwidth: 'xs' })], brand === undefined ? {} : { brand });
    return page.locator('ir-avatar > span').evaluateAll(all => all.map(each => Math.round(each.getBoundingClientRect().width)));
  };

  test('the circle follows the step, and left unset every circle is one width', async () => {
    const [small, heading, none, box] = await widths({ '--avatar-fit': '2.5' });
    expect(heading as number).toBeGreaterThan((small as number) + 8);
    const plain = await widths();
    expect(plain.slice(0, 3)).toEqual([none as number, none as number, none as number]);
    expect(box).toBe(32);
  });
});

describe('what cards, buttons and badges can hold (0331 to 0333)', () => {
  test('a card edges in the action colour, and a badge draws its symbol last', async () => {
    const { page, problems } = await h.open([
      { card: { tone: 'action', children: [{ text: { text: 'Quoted' } }] } },
      { badge: { label: 'Next', icon: 'info', iconplace: 'end' } },
    ]);
    expect(problems.filter(one => !one.startsWith('IR201'))).toEqual([]);
    const edge = await page.locator('ir-card').first().evaluate(one => {
      const style = getComputedStyle(one);
      return [style.borderLeftWidth, style.borderLeftColor === style.borderTopColor];
    });
    expect(edge).toEqual(['4px', false]);
    expect(await page.locator('ir-badge span').first().evaluate(one => (one.lastElementChild as HTMLElement | null)?.hasAttribute('data-ir-icon'))).toBe(true);
  });

  test('a swatch and its words are one button, named by the words', async () => {
    const { page, problems } = await h.open([{ button: { label: 'Blue', showlabel: true, emphasis: 'secondary', picture: [{ 'colour-area': { shape: 'chip', value: 'rgb(36, 71, 249)', label: 'Blue' } }] } }]);
    expect(problems.filter(one => !one.startsWith('IR201'))).toEqual([]);
    const button = page.getByRole('button', { name: 'Blue', exact: true });
    expect((await button.textContent())?.includes('Blue')).toBe(true);
    expect(await button.locator('ir-colour-area').count()).toBe(1);
  });

  test('a still arrow does not turn while the box is open', async () => {
    const turned = async (arrow: string): Promise<string> => {
      const { page } = await h.open([{ button: { label: 'View', expands: true, arrow } }]);
      return page.locator('ir-button button').evaluate(one => {
        one.setAttribute('aria-expanded', 'true');
        return getComputedStyle(one.querySelector(':scope > [data-ir-icon]') as Element).rotate;
      });
    };
    expect(await turned('show')).toBe('180deg');
    expect(await turned('still')).toBe('none');
  });
});

describe('a day grid’s blocks by their dates', () => {
  test('each block of content stands in the day contentdates names, a day holding each of its own', async () => {
    const words = (text: string): object => ({ text: { text } });
    const { page, problems } = await h.open([{ 'day-grid': { month: '2026-12', contentdates: ['2026-12-09', '2026-12-07', '2026-12-09'], content: [words('Dentist'), words('Rent'), words('Dinner')] } }]);
    // The words are typed here, and nothing on this page turns the month.
    expect(problems.filter(one => !/^IR(181|201)/.test(one))).toEqual([]);
    const held = await page.locator('ir-day-grid ir-text').evaluateAll(all => all.map(each => [each.textContent, each.closest('td')?.querySelector('button')?.getAttribute('data-day') ?? each.closest('td')?.textContent?.replace(/Dentist|Dinner|Rent/g, '').slice(0, 1)]));
    expect(held.sort()).toEqual([['Dentist', '9'], ['Dinner', '9'], ['Rent', '7']]);
  });
});
