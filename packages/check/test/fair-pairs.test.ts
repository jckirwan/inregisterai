import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode } from '@inregister/definition';
import { addComposite, addPage, checkWith, codes, dropContrastSides, entry, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';
import type { Definition } from '@inregister/definition';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const word = { $word: 'nav.pricing' };
const match = (path: string, to: unknown, then: unknown, other: unknown): unknown => ({ $bind: path, via: 'match', args: { to, then, else: other } });
const node = (use: string, props: Record<string, unknown>, extra: Record<string, unknown> = {}): CompositionNode => ({ use, props, ...extra }) as CompositionNode;
const button = (props: Record<string, unknown>, extra: Record<string, unknown> = {}): CompositionNode => node('button', props, { text: { label: word }, ...extra });
const page = (nodes: readonly CompositionNode[], change?: (d: Mutable<Definition>) => void) =>
  checkWith(d => {
    change?.(d);
    addPage(d, nodes);
  });
const only = (code: string, problems: ReturnType<typeof page>): string[] => codes(problems).filter(one => one === code);
const card = (d: Mutable<Definition>, name: string, properties: Record<string, unknown>, composition: readonly CompositionNode[], required: string[] = []): void =>
  addComposite(d, { name, level: 'block', props: { type: 'object', properties, required }, composition } as never);

describe('a button or a link whose "when" has an "otherwise" (IR219)', () => {
  const props = { more: { type: 'boolean' } };

  test('what is drawn in its place is not read as its picture', () => {
    const problems = checkWith(d => card(d, 'two-buttons', props, [button({}, { when: { $bind: 'props.more' }, otherwise: [button({})] })]));
    expect(only('IR219', problems)).toEqual([]);
  });

  test('a picture slot that holds something else is still refused', () => {
    const problems = checkWith(d => card(d, 'wrong-picture', props, [button({}, { slots: { picture: [node('divider', {})] } })]));
    expect(only('IR219', problems)).toEqual(['IR219']);
  });
});

describe('two settings that can never both hold pass (IR136)', () => {
  const sized = { size: { type: 'string', enum: ['small', 'large'] } };
  const tap = (first: unknown) => match('props.size', 'small', first, match('props.size', 'large', null, 'roomy'));
  const box = (value: unknown): CompositionNode => node('checkbox', { name: 'a', controlsize: { $bind: 'props.size' }, tap: value }, { text: { label: word } });

  test('nested matches on a setting with listed values', () => {
    expect(only('IR136', checkWith(d => card(d, 'sized-box', sized, [box(tap(null))], ['size'])))).toEqual([]);
  });

  test('and are refused where one value gives both', () => {
    expect(only('IR136', checkWith(d => card(d, 'sized-box', sized, [box(tap('roomy'))], ['size'])))).toEqual(['IR136']);
  });

  test('a tag bound to have either a tone or a wash', () => {
    const tag = (other: unknown): CompositionNode => node('tag', { tone: match('props.look', 'plain', 'accent', null), wash: other }, { text: { label: word } });
    const look = { look: { type: 'string' } };
    expect(only('IR136', checkWith(d => card(d, 'a-tag', look, [tag(match('props.look', 'plain', null, match('props.look', 'bold', 'solid', 'info')))])))).toEqual([]);
    expect(only('IR136', checkWith(d => card(d, 'a-tag', look, [tag(match('props.look', 'bold', null, match('props.look', 'plain', 'solid', 'info')))])))).toEqual(['IR136']);
  });

  test('a setting handed to a part whose other setting the use rules out', () => {
    const skeleton = (d: Mutable<Definition>) =>
      card(d, 'a-skeleton', { variant: { type: 'string', enum: ['circular', 'rectangular'] }, height: { type: 'string', enum: ['sm', 'lg'] } }, [
        node('placeholder', { shape: match('props.variant', 'circular', 'circle', 'row'), boxheight: { $bind: 'props.height' } }),
      ]);
    expect(only('IR136', page([node('a-skeleton', { variant: 'rectangular', height: 'sm' })], skeleton))).toEqual([]);
    expect(only('IR136', page([node('a-skeleton', { variant: 'circular', height: 'sm' })], skeleton))).toEqual(['IR136']);
  });

  test('a part no "when" draws is not held', () => {
    const badge = (d: Mutable<Definition>) =>
      card(d, 'a-badge', { wash: { type: 'string', enum: ['clear', 'solid'] }, icon: { type: 'boolean' } }, [
        node('row', {}, { when: { $bind: 'props.icon' }, slots: { items: [node('stack', { wash: { $bind: 'props.wash' }, washwords: true }, { slots: { items: [node('divider', {})] } })] } }),
      ]);
    expect(only('IR136', page([node('a-badge', { wash: 'clear' })], badge))).toEqual([]);
    expect(only('IR136', page([node('a-badge', { wash: 'clear', icon: true })], badge))).toEqual(['IR136']);
  });
});

describe('a setting that only does nothing is held only where one use writes both (0222)', () => {
  const field = (d: Mutable<Definition>) =>
    card(d, 'sized-field', { unseen: { type: 'boolean' } }, [node('text-field', { name: 'a', labelsize: 'large', labelunseen: { $bind: 'props.unseen' } }, { text: { label: word } })], ['unseen']);

  test('handed to a part, it passes', () => {
    const inner = (d: Mutable<Definition>) => card(d, 'named-field', { unseen: { type: 'boolean' } }, [node('text-field', { name: 'a', labelsize: 'large', labelunseen: { $bind: 'props.unseen' } }, { text: { label: word } })]);
    expect(only('IR136', page([node('named-field', { unseen: true })], inner))).toEqual([]);
    expect(only('IR136', checkWith(field))).toEqual(['IR136']);
  });

  test('written together on one use, it is refused as before', () => {
    expect(only('IR136', page([node('text-field', { name: 'a', labelsize: 'large', labelunseen: true }, { text: { label: word } })]))).toEqual(['IR136']);
  });
});

describe('a step written as the answer of a match is held like any step (IR105)', () => {
  const sized = { size: { type: 'string', enum: ['sm', 'lg'] } };
  const sizedButton = (then: unknown) => (d: Mutable<Definition>) => card(d, 'a-button', sized, [button({ controlsize: match('props.size', 'sm', then, match('props.size', 'lg', 'large', null)) })]);

  test('a step off its scale is refused', () => {
    expect(only('IR105', checkWith(sizedButton('bogusstep')))).toEqual(['IR105']);
  });

  test('steps and empty answers pass', () => {
    expect(only('IR105', checkWith(sizedButton('small')))).toEqual([]);
    expect(only('IR105', checkWith(sizedButton(null)))).toEqual([]);
  });
});

describe('another name that a block registered from a folder now has (IR133)', () => {
  const own = (d: Mutable<Definition>) => card(d, 'my-mentions', {}, [node('divider', {})]);

  test("warns, and the definition's card passes", () => {
    const problems = checkWith(d => {
      own(d);
      (entry(d, 'my-mentions') as Record<string, unknown>)['aliases'] = ['accordion'];
    });
    expect(problems.filter(one => one.code === 'IR133' || one.code === 'IR119').map(one => `${one.code} ${one.severity}`)).toEqual(['IR133 warning']);
  });

  test('two cards of the definition are still refused', () => {
    const problems = checkWith(d => {
      own(d);
      card(d, 'other-card', {}, [node('divider', {})]);
      (entry(d, 'my-mentions') as Record<string, unknown>)['aliases'] = ['other-card'];
    });
    expect(only('IR119', problems)).toEqual(['IR119']);
  });
});

describe('an embed that draws nothing is told (IR296)', () => {
  const embed = (src: unknown): CompositionNode => node('embed', { src }, { text: { label: word } });
  const noHosts = (d: Mutable<Definition>): void => {
    delete (d.manifest as Record<string, unknown>)['frameHosts'];
  };
  const told = (problems: ReturnType<typeof page>): string[] => problems.filter(one => one.code === 'IR296' && one.where.includes('test')).map(one => one.severity);

  test('with no frame hosts, or an address that is not listed', () => {
    expect(told(page([embed('https://example.com/map')], noHosts))).toEqual(['warning']);
    expect(told(page([embed('https://example.com/map')]))).toEqual(['warning']);
    expect(told(page([embed('http://example.org/map')]))).toEqual(['warning']);
  });

  test('and not where it is drawn', () => {
    expect(told(page([embed('https://example.org/map')]))).toEqual([]);
  });
});

describe('a tone on a button that fills nothing, in an inverse panel (IR528)', () => {
  const inverse = node('stack', { surface: 'inverse' }, { slots: { items: [button({ emphasis: 'text', tone: 'accent' })] } });
  const bare = (inverseAccent: string) => (d: Mutable<Definition>) => {
    dropContrastSides(d);
    d.sides = {} as never;
    for (const tokens of Object.values(d.brands)) Object.assign(tokens, { '--button-bare-surface': 'transparent', '--inverse-panel': '#303030', '--inverse-text': '#FFFFFF', '--inverse-accent': inverseAccent });
  };
  const about = (inverseAccent: string): string[] => page([inverse], bare(inverseAccent)).filter(one => one.code === 'IR528' && one.message.includes('--inverse-accent')).map(one => one.code);

  test("is held as the panel's accent, which is what is drawn", () => {
    expect(about('#404040').length).toBeGreaterThan(0);
    expect(about('#90CAF9')).toEqual([]);
  });
});

describe('the sample and its recipes', () => {
  test('give no name to two of them', () => {
    const problems = checkWith(() => undefined);
    expect(problems.filter(one => one.code === 'IR119' || one.code === 'IR133')).toEqual([]);
  });
});
