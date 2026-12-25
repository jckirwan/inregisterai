import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { CompositionNode, Definition } from '@inregister/definition';
import { addComposite, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (settings: Readonly<Record<string, string>>) =>
  checkWith(d => {
    Object.assign((d as Mutable<Definition>).brands['a'] ?? {}, settings);
  });

/** Puts nodes on a page of the sample. */
const onPage = (...nodes: readonly CompositionNode[]) =>
  checkWith(d => {
    const page = (d as Mutable<Definition>).entries['atoms-page'];
    (page?.composition as CompositionNode[]).push(...nodes);
  });

const label = (field: string): CompositionNode => ({ use: 'field-label', props: { for: field }, text: { text: { $word: 'plans.choose' } } });
const node = (use: string, props: Record<string, string>): CompositionNode => ({ use, props, text: { label: { $word: 'plans.choose' } } });

describe('a password a person can show (#375)', () => {
  test('a composition sets the kind with match and puts a button at the end of the field', () => {
    const found = checkWith(d => {
      const it = d as Mutable<Definition>;
      addComposite(it, {
        name: 'secret-field',
        local: { shown: { shape: { type: 'boolean' }, start: false, purpose: 'Whether the password is shown.' } },
        composition: [
          {
            use: 'text-field',
            props: { name: 'password', kind: { $bind: 'local.shown', via: 'match', args: { to: true, then: 'text', else: 'password' } } },
            text: { label: { $word: 'plans.choose' } },
            slots: { end: [{ use: 'toggle-button', props: { pressed: { $bind: 'local.shown' } }, text: { label: { $word: 'plans.choose' } }, on: { change: [{ set: { 'local.shown': { $bind: 'event.value' } } }] } }] },
          },
        ],
      } as never);
      (it.entries['atoms-page']?.composition as CompositionNode[]).push({ use: 'secret-field' });
    });
    expect(codes(found)).toEqual([]);
  });
});

describe('a button named by a label above it (#369)', () => {
  test('a button or a menu with a field and its label passes', () => {
    expect(codes(onPage(label('sort-a'), node('button', { field: 'sort-a' })))).toEqual([]);
    expect(codes(onPage(label('sort-b'), node('menu', { field: 'sort-b' })))).toEqual([]);
  });

  test('IR118 a field on a button or a menu with no label', () => {
    for (const use of ['button', 'menu']) {
      const found = onPage(node(use, { field: 'sort' }));
      expect(codes(found)).toEqual(['IR118']);
      expect(found[0]?.message).toContain('points at nothing');
    }
  });

  test('a composition that labels its own field needs no other label, and one that does not still does', () => {
    const own = { $bind: 'props.field' };
    const using = (parts: readonly CompositionNode[]) =>
      codes(checkWith(d => {
        const it = d as Mutable<Definition>;
        addComposite(it, { name: 'sort-menu', props: { type: 'object', properties: { field: { type: 'string', description: 'Its name on the page.' } }, required: ['field'] }, composition: parts } as never);
        (it.entries['atoms-page']?.composition as CompositionNode[]).push({ use: 'sort-menu', props: { field: 'sort' } });
      })).filter(code => code === 'IR118');
    const menu = { ...node('menu', {}), props: { field: own } } as CompositionNode;
    expect(using([{ ...label(''), props: { for: own } } as CompositionNode, menu])).toEqual([]);
    expect(using([menu])).toEqual(['IR118']);
  });

  test('IR117 a label that points at no field', () => {
    expect(codes(onPage(label('nothing'), node('button', {})))).toEqual(['IR117']);
  });
});

describe('the resting fill of a toggle button, the chosen weight and the reason place (#369)', () => {
  test('a readable fill passes, and each setting has its default in every sample brand', () => {
    expect(codes(set({ '--toggle-surface': '#fdfdfd', '--reason-place': 'beside', '--chosen-weight': '500' }))).toEqual([]);
    checkWith(d => {
      for (const brand of Object.values(d.brands)) expect([brand['--toggle-surface'], brand['--chosen-weight'], brand['--reason-place']]).toEqual(['initial', 'initial', 'below']);
    });
  });

  test('IR505 words lost on the resting fill, and under a pointer on it', () => {
    expect(set({ '--toggle-surface': '#101418' }).map(problem => problem.where)).toContain('brands/a.css: --color-text on --toggle-surface');
    const hover = set({ '--toggle-surface': '#767676', '--toggle-hover-tint': '8%' }).map(problem => problem.where);
    expect(hover).toContain('brands/a.css: --color-text on a toggle button under a pointer on --toggle-surface');
  });

  test('IR532 a required mark that is not one of the three', () => {
    expect(codes(set({ '--required-mark': '*' }))).toEqual(['IR532']);
    for (const value of ['none', 'asterisk', 'asterisk-danger']) expect(codes(set({ '--required-mark': value }))).toEqual([]);
  });

  test('IR529 a place that is not below or beside', () => {
    expect(codes(set({ '--reason-place': 'inline' }))).toEqual(['IR529']);
    expect(codes(set({ '--reason-place': 'request' }))).toEqual([]);
  });
});
