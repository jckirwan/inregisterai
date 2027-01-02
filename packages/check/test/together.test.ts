import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addPage, checkPage, checkWith, codes, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const DIV: CompositionNode = { use: 'divider' };
const on = (nodes: readonly CompositionNode[]): string[] => codes(checkWith(d => addPage(d, nodes)));
const outside = (props: Record<string, unknown>): CompositionNode => ({ use: 'outside-link', props: { href: 'https://example.com', ...props }, text: { label: { $word: 'nav.pricing' } } }) as CompositionNode;
const button = (props: Record<string, unknown>): CompositionNode => ({ use: 'button', props, text: { label: { $word: 'plans.choose' } } }) as CompositionNode;

describe('IR136: settings that go together on one use', () => {
  test('a region of kind "section" needs a label, since a section with no name is no landmark (issue 361)', () => {
    const region = (props: Record<string, unknown>, label?: boolean): CompositionNode => ({ use: 'region', props, ...(label === true ? { text: { label: { $word: 'nav.pricing' } } } : {}) }) as CompositionNode;
    expect(codes(checkPage([region({ kind: 'section' }, true)]))).toEqual([]);
    expect(codes(checkPage([region({ kind: 'section' })]))).toEqual(['IR136']);
    expect(codes(checkPage([region({ kind: 'side' })]))).toEqual([]);
  });

  test('a use that keeps every rule passes', () => {
    expect(codes(checkPage([outside({ look: 'button', emphasis: 'secondary', icon: 'next', iconplace: 'end' })]))).toEqual([]);
    expect(codes(checkPage([outside({ icon: 'next', show: 'icon-only', cover: true, cardhover: 'nudge' })]))).toEqual([]);
    expect(codes(checkPage([button({ emphasis: 'text', size: 'small', face: 'code', density: 'compact', icon: 'next', cardhover: 'nudge' })]))).toEqual([]);
  });

  test('a setting without the one it needs is refused, saying why and what to add', () => {
    const problems = checkPage([outside({ emphasis: 'primary' })]);
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.message).toBe('"test-page" gives "outside-link" "emphasis" without "look: button". Emphasis is how loud a button is, so it is drawn only on the button look.');
    expect(problems[0]?.fix).toBe('Give "outside-link" "look: button" as well, or take "emphasis" off.');
    expect(problems[0]?.where).toContain('.props.emphasis');
  });

  test('a value the rule names is not met by another value, or by leaving the setting out', () => {
    expect(codes(checkPage([outside({ look: 'link', emphasis: 'primary' })]))).toEqual(['IR136']);
    expect(codes(checkPage([outside({ show: 'icon-only' })]))).toEqual(['IR136']);
    expect(codes(checkPage([outside({ show: 'words' })]))).toEqual([]);
    expect(codes(checkPage([button({ cardhover: 'nudge' })]))).toEqual(['IR136']);
    expect(codes(checkPage([button({ cardhover: 'none' })]))).toEqual([]);
    expect(codes(checkPage([button({ iconplace: 'end' })]))).toEqual(['IR136']);
  });

  test('a button that opens a box draws its own arrow, so an icon at its end would draw a second', () => {
    const problems = checkPage([button({ expands: true, icon: 'next', iconplace: 'end' })]);
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.message).toContain('which fight.');
    expect(codes(checkPage([button({ expands: true, arrowicon: 'next' })]))).toEqual([]);
    expect(codes(checkPage([button({ expands: true, icon: 'next' })]))).toEqual([]);
    expect(codes(checkPage([button({ icon: 'next', iconplace: 'end' })]))).toEqual([]);
  });

  test('a rule with "unless" says nothing where that is met, or cannot be told yet', () => {
    const schedule = (props: Record<string, unknown>): CompositionNode => ({ use: 'schedule', props: { events: [], resources: [], days: 3, ...props }, text: { label: { $word: 'nav.pricing' } } }) as CompositionNode;
    const raised = (props: Record<string, unknown>): string[] => codes(checkPage([schedule(props)])).filter(code => code === 'IR136');
    expect(raised({})).toEqual(['IR136']);
    expect(raised({ view: 'days' })).toEqual(['IR136']);
    expect(raised({ view: 'timeline' })).toEqual([]);
  });

  test('a wash for a count needs a count (issue 375)', () => {
    expect(codes(checkPage([button({ badgetone: 'danger' })]))).toEqual(['IR136']);
  });

  test('a frame round an icon alone needs the icon and the button look, and round needs the button look (issue 375, 0196)', () => {
    expect(codes(checkPage([outside({ look: 'button', icon: 'next', iconframe: 'square', round: 'round' })]))).toEqual([]);
    expect(codes(checkPage([outside({ icon: 'next', iconframe: 'square' })]))).toEqual(['IR136']);
    expect(codes(checkPage([outside({ look: 'button', round: 'round' })]))).toEqual([]);
    expect(codes(checkPage([outside({ round: 'round' })]))).toEqual(['IR136']);
    // A button with words takes a corner of its own too (0196).
    expect(codes(checkPage([button({ round: 'round' })]))).toEqual([]);
  });

  test('two settings that fight are refused', () => {
    const problems = checkPage([outside({ look: 'button', cardhover: 'action' })]);
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.message).toContain('both "cardhover: action" and "look: button", which fight.');
  });

  test('a bound value the rule must know is passed over; a bound setting is still given', () => {
    const only136 = (nodes: CompositionNode[]): string[] => codes(checkPage(nodes)).filter(code => code === 'IR136');
    expect(only136([outside({ look: { $bind: 'content.look' }, emphasis: 'primary' })])).toEqual([]);
    expect(only136([button({ iconplace: { $bind: 'content.place' } })])).toEqual(['IR136']);
  });

  test('two bound settings that fight are refused, unless they can never both hold a value (0212)', () => {
    const tag = (tone: unknown, wash: unknown): CompositionNode => ({ use: 'tag', props: { tone, wash }, text: { label: { $word: 'nav.pricing' } } }) as CompositionNode;
    const match = (then: string, other: string, to = 'skill'): unknown => ({ $bind: 'content.kind', via: 'match', args: { to, then, else: other } });
    const only136 = (node: CompositionNode): string[] => codes(checkPage([node])).filter(code => code === 'IR136');
    expect(only136(tag({ $bind: 'content.tone' }, { $bind: 'content.wash' }))).toEqual(['IR136']);
    expect(only136(tag(match('accent', ''), match('', 'action')))).toEqual([]);
    expect(only136(tag(match('accent', ''), match('action', '', 'place')))).toEqual([]);
    expect(only136(tag(match('accent', ''), match('action', '')))).toEqual(['IR136']);
  });

  test('a variant\'s setting fights with a written one, and a variant with itself (0212)', () => {
    const problems = checkWith(d => {
      (d as { variants?: unknown }).variants = { looks: { name: 'looks', kind: 'variants', block: 'tag', file: 'variants/looks.json', variants: { soft: { settings: { wash: 'action' } }, both: { settings: { wash: 'action', tone: 'accent' } } } } };
      entry(d, 'tag').props!.properties!['variant'] = { type: 'string', enum: ['soft', 'both'] } as never;
      addPage(d, [{ use: 'tag', props: { variant: 'soft', tone: 'accent' }, text: { label: { $word: 'nav.pricing' } } } as CompositionNode]);
    }).filter(problem => problem.code === 'IR136');
    expect(problems.map(problem => problem.message).join(' ')).toContain('(from the variant "soft")');
    expect(problems.map(problem => problem.where)).toContain('variants/looks.json#variants.both.settings');
    expect(problems.length).toBe(2);
  });

  test('a setting handed to a part fights with what the composition wrote there (0212)', () => {
    const problems = checkWith(d => {
      d.entries['tinted'] = { name: 'tinted', level: 'block', kind: 'composition', purpose: 'Test block.', file: 'blocks/tinted.json', props: { type: 'object', properties: { wash: { type: 'string' } } }, composition: [{ use: 'tag', props: { tone: 'accent', wash: { $bind: 'props.wash' } }, text: { label: { $word: 'nav.pricing' } } }] } as never;
      addPage(d, [{ use: 'tinted', props: { wash: 'action' } } as CompositionNode]);
    }).filter(problem => problem.code === 'IR136');
    expect(problems.length).toBe(1);
    expect(problems[0]?.message).toContain('hands "tinted" "wash"');
  });

  test('two settings a use hands on from one value of its own never hold together (0222)', () => {
    const on = (to: string, then: unknown, other: unknown) => ({ $bind: 'props.variant', via: 'match', args: { to, then, else: other } });
    const found = (look: unknown, tone: unknown, guarded = true) =>
      checkWith(d => {
        const composition = [{ use: 'tag', props: { wash: { $bind: 'props.look' }, tone: guarded ? { $bind: 'props.look', via: 'match', args: { to: ['muted', 'pale'], then: null, else: { $bind: 'props.tone' } } } : { $bind: 'props.tone' } }, text: { label: { $word: 'nav.pricing' } } }];
        d.entries['picker'] = { name: 'picker', level: 'block', kind: 'composition', purpose: 'Test block.', file: 'blocks/picker.json', props: { type: 'object', properties: { look: { enum: ['muted', 'pale'] }, tone: { type: 'string', scale: 'tone' } } }, composition } as never;
        d.entries['outer'] = { name: 'outer', level: 'block', kind: 'composition', purpose: 'Test block.', file: 'blocks/outer.json', props: { type: 'object', properties: { variant: { type: 'string' } } }, composition: [{ use: 'picker', props: { look, tone } }] } as never;
      }).filter(problem => problem.code === 'IR136').length;
    expect(found(on('filled', 'muted', null), on('filled', null, 'text'))).toBe(0);
    expect(found(on('filled', 'muted', null), on('filled', null, 'text'), false)).toBe(0);
    // The card's own guard reads the value the use handed it.
    expect(found(on('filled', 'muted', null), 'text')).toBe(0);
    expect(found(on('filled', 'muted', null), 'text', false)).toBe(1);
    expect(found(on('filled', 'muted', null), on('other', null, 'text'), false)).toBe(1);
  });

  test('a select and a link size and tone their arrow or icon, and a button its arrow with no icon (0212)', () => {
    const select = { use: 'select', props: { field: 'x', name: 'x', iconsize: 'small', icontone: 'muted' }, text: { label: { $word: 'nav.pricing' } } } as CompositionNode;
    const link = (props: Record<string, unknown>): CompositionNode => ({ use: 'link', props: { to: '/', ...props }, text: { label: { $word: 'nav.pricing' } } }) as CompositionNode;
    const only136 = (node: CompositionNode): string[] => codes(checkPage([node])).filter(code => code === 'IR136' || code === 'IR105');
    expect(only136(select)).toEqual([]);
    expect(only136(link({ icon: 'next', iconsize: 'small', icontone: 'muted' }))).toEqual([]);
    expect(only136(link({ icontone: 'muted' }))).toEqual(['IR136']);
    expect(only136(button({ expands: true, emphasis: 'secondary', icontone: 'muted' }))).toEqual([]);
    expect(only136(button({ emphasis: 'secondary', icontone: 'muted' }))).toEqual(['IR136']);
  });

  test('a yes or no setting given false is the same as leaving it out', () => {
    const page = (download: boolean) =>
      checkWith(d => {
        entry(d, 'outside-link').together = [{ if: 'download', needs: 'icon', why: 'A test rule.' }];
        addPage(d, [outside({ download })]);
      });
    expect(codes(page(false))).toEqual([]);
    expect(codes(page(true))).toEqual(['IR136']);
  });

  test('a card whose rule names a setting it does not have, or a value it does not take, is refused', () => {
    const problems = checkWith(d => {
      entry(d, 'outside-link').together = [
        { if: 'colour', needs: 'icon', why: 'A test rule.' },
        { if: { look: 'pill' }, needs: 'icon', why: 'A test rule.' },
        { if: 'icon', why: 'Holds nothing.' },
        { if: 'icon', needs: 'href', why: '' },
      ];
    });
    expect(codes(problems)).toEqual(['IR136', 'IR136', 'IR136', 'IR136']);
    expect(problems.map(problem => problem.where)).toEqual(['atoms/outside-link.json: together[0]', 'atoms/outside-link.json: together[1]', 'atoms/outside-link.json: together[2]', 'atoms/outside-link.json: together[3]']);
  });
});

describe('a button\'s size is the size of its words (#126)', () => {
  test('size small is a step of the size scale', () => {
    expect(codes(checkPage([button({ size: 'small' })]))).toEqual([]);
  });

  test('the old size regular, which is no size step, still warns that it is now the density', () => {
    const problems = checkPage([button({ size: 'regular' })]);
    expect(codes(problems)).toEqual(['IR131']);
    expect(problems[0]?.fix).toContain('Write density: regular instead.');
  });
});


describe('settings that need another (IR136)', () => {
  test('columns refuses split and stick without proportions, and takes them with it', () => {
    expect(on([{ use: 'columns', props: { split: 'lg' }, slots: { items: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'columns', props: { stick: 'first' }, slots: { items: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'columns', props: { proportions: '1:2', split: 'lg', stick: 'first' }, slots: { items: [DIV, DIV] } }])).toEqual([]);
  });

  test('a list refuses a separator unless it is inline, and a bound kind is not held against it', () => {
    const separator = { separator: { $word: 'nav.pricing' } };
    expect(on([{ use: 'list', props: { kind: 'bare' }, text: separator, slots: { items: [DIV] } }])).toEqual(['IR136']);
    // With no kind and no look the list is bullets, so the separator is drawn nowhere.
    expect(on([{ use: 'list', text: separator, slots: { items: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'list', props: { kind: 'inline' }, text: separator, slots: { items: [DIV] } }])).toEqual([]);
    // The trail look runs the items on in one line too, and draws the words between them.
    expect(on([{ use: 'list', props: { look: 'trail' }, text: separator, slots: { items: [DIV] } }])).toEqual([]);
    expect(on([{ use: 'list', props: { look: 'none' }, text: separator, slots: { items: [DIV] } }])).toEqual(['IR136']);
  });
});

describe('settings that fight (IR136)', () => {
  test('a row refuses spread with a growing item, but not with grow none', () => {
    const problems = checkWith(d => addPage(d, [{ use: 'row', props: { spread: 'center', grow: 'first' }, slots: { items: [DIV, DIV] } }]));
    expect(codes(problems)).toEqual(['IR136']);
    expect(problems[0]?.message).toContain('both "spread" and "grow: first", which fight.');
    expect(on([{ use: 'row', props: { spread: 'center', grow: 'none', align: 'baseline' }, slots: { items: [DIV, DIV] } }])).toEqual([]);
  });

  test('a container refuses a frame step with max or with widen set to step, and takes it with widen fill', () => {
    expect(on([{ use: 'container', props: { frame: 'wide', max: 'lg' }, slots: { body: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'container', props: { frame: 'wide', widen: 'step' }, slots: { body: [DIV] } }])).toEqual(['IR136']);
    expect(on([{ use: 'container', props: { frame: 'wide', widen: 'fill' }, slots: { body: [DIV] } }])).toEqual([]);
  });

  test('columns refuses proportions with min or a count of columns', () => {
    expect(on([{ use: 'columns', props: { proportions: '1:1', columns: '2' }, slots: { items: [DIV] } }])).toEqual(['IR136']);
  });
});

describe('a node’s own settings (IR136)', () => {
  test('otherwise needs when, enterOn needs enter, and stagger needs each and enter', () => {
    expect(on([{ ...DIV, otherwise: [DIV] }])).toEqual(['IR136']);
    expect(on([{ ...DIV, enterOn: 'view' }])).toEqual(['IR136']);
    expect(on([{ ...DIV, enter: 'none', enterOn: 'view' }])).toEqual(['IR136']);
    expect(on([{ ...DIV, enter: 'rise', stagger: 'regular' }])).toEqual(['IR136']);
    expect(on([{ use: 'divider', each: { $bind: 'content.features' }, as: 'one', stagger: 'regular' }])).toContain('IR136');
  });

  test('a stagger step the scale does not have is refused (IR105)', () => {
    expect(on([{ use: 'divider', each: { $bind: 'content.items' }, as: 'one', enter: 'rise', stagger: 'slow' }])).toContain('IR105');
  });

  test('what is drawn otherwise is checked like any other node', () => {
    // A typed-in word inside otherwise is found.
    expect(on([{ ...DIV, when: { $bind: 'state.atoms.sent' }, otherwise: [{ use: 'text', text: { text: 'Nothing yet' as never } }] }])).toContain('IR201');
  });
});

describe('the card’s own rules, with words and lists of values', () => {
  test('a rule that names a setting or word the card does not have is refused', () => {
    const problems = checkWith(d => {
      entry(d, 'row').together = [
        { if: 'spread', needs: 'nothing', why: 'A test rule.' },
        { if: 'lean', refuses: 'grow', why: 'A test rule.' },
      ];
    });
    const onCard = problems.filter(problem => problem.where.startsWith('atoms/row.json'));
    expect(codes(onCard)).toEqual(['IR136', 'IR136']);
    expect(onCard.map(problem => problem.message).join(' ')).toContain('"nothing"');
  });

  test('a list of values is held value by value, and a word is named alone', () => {
    const problems = checkWith(d => {
      entry(d, 'row').together = [{ if: 'spread', refuses: { grow: ['first', 'top'] }, why: 'A test rule.' }];
      entry(d, 'list').together = [{ if: { separator: 'x' }, needs: 'kind', why: 'A test rule.' }];
    });
    expect(codes(problems)).toEqual(['IR136', 'IR136']);
    expect(problems.map(problem => problem.message).join(' ')).toContain('"top"');
    expect(problems.map(problem => problem.message).join(' ')).toContain('A word is only given or left out');
  });

  test('together written in the wrong shape is refused', () => {
    const problems = checkWith(d => {
      (entry(d, 'row') as { together?: unknown }).together = { spread: 'grow' };
    });
    expect(codes(problems)).toEqual(['IR136']);
  });
});

describe('a step per screen (0040)', () => {
  test('steps per screen are taken, smallest screen first', () => {
    expect(on([{ use: 'container', props: { paddinginline: '2 md:4 xl:6', paddingblock: 3 }, slots: { body: [DIV] } }])).toEqual([]);
    expect(on([{ use: 'columns', props: { gap: '2 lg:4' }, slots: { items: [DIV] } }])).toEqual([]);
  });

  test('a step the scale does not have, a size out of order or an unknown size is refused (IR105)', () => {
    expect(on([{ use: 'container', props: { paddinginline: '2 md:12' }, slots: { body: [DIV] } }])).toEqual(['IR105']);
    expect(on([{ use: 'container', props: { paddinginline: '2 xl:4 md:6' }, slots: { body: [DIV] } }])).toEqual(['IR105']);
    expect(on([{ use: 'container', props: { paddinginline: '2 tablet:4' }, slots: { body: [DIV] } }])).toEqual(['IR105']);
  });

  test('a typed-in length per screen is refused as a typed-in look (IR125)', () => {
    const problems = checkWith(d => addPage(d, [{ use: 'container', props: { paddinginline: '32px lg:48px' }, slots: { body: [DIV] } }]));
    expect(codes(problems)).toEqual(['IR125']);
    expect(problems[0]?.fix).toContain('"5 lg:6"');
  });

  test('a setting a card does not take per screen still takes one step only', () => {
    expect(on([{ use: 'card', props: { gap: '2 lg:4' }, slots: { body: [DIV] } }])).toEqual(['IR125']);
  });

  test('the gap of a stack, a row and columns takes a step per screen', () => {
    for (const use of ['stack', 'row', 'columns']) expect(on([{ use, props: { gap: '2 lg:4' }, slots: { items: [DIV] } }])).toEqual([]);
  });
});
