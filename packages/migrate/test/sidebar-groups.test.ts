import { describe, expect, test } from 'bun:test';
import { groupSidebars } from '../src/sidebar-groups.ts';

const link = (to: string): unknown => ({ link: { to, label: `@content.${to}` } });

describe('the sidebar codemod (0057)', () => {
  test('turns flat headings and links into one sidebar-group per heading, keeping words and rank', () => {
    const card = { composition: [{ sidebar: { label: '@content.label', togglelabel: '@content.toggle', children: [link('a'), { heading: { rank: 3, text: '@content.one' } }, link('b'), link('c'), { heading: { text: '@content.two' } }, link('d')] } }] };
    const result = groupSidebars(card);
    expect(result.changed).toBe(1);
    expect(result.skipped).toEqual([]);
    expect(result.card).toEqual({
      composition: [
        {
          sidebar: {
            label: '@content.label',
            togglelabel: '@content.toggle',
            children: [
              { 'sidebar-group': { children: [link('a')] } },
              { 'sidebar-group': { rank: 3, heading: '@content.one', children: [link('b'), link('c')] } },
              { 'sidebar-group': { heading: '@content.two', children: [link('d')] } },
            ],
          },
        },
      ],
    });
  });

  test('leaves a grouped sidebar as it is, and one it cannot read with certainty alone', () => {
    const grouped = { composition: [{ sidebar: { children: [{ 'sidebar-group': { children: [link('a')] } }] } }] };
    expect(groupSidebars(grouped)).toEqual({ card: grouped, changed: 0, skipped: [] });
    const other = { composition: [{ sidebar: { children: [{ text: { text: '@content.x' } }, link('a')] } }] };
    const result = groupSidebars(other, 'pages/x.json');
    expect(result.changed).toBe(0);
    expect(result.skipped).toEqual(['pages/x.json.composition[0].sidebar']);
  });
});
