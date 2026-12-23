/** The shadcn/ui swap rules for one-part components: real uses, what each becomes and draws, and the uses that must be left alone. */
import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { SwapRule } from '../src/libraries.ts';
import { type Drawn, draw, file, matches, swapped } from './drawn.ts';

const ui = (name: string, jsx: string) => file(`@/components/ui/${name.toLowerCase()}`, name, jsx);

/** Each use that moves: what it is written as, and what a person meets once it is drawn. */
const MOVES = {
  badge: ui('Badge', '<Badge>New</Badge>'),
  badgeDestructive: ui('Badge', '<Badge variant="destructive">{word("late")}</Badge>'),
  badgeOutline: ui('Badge', '<Badge variant="outline">Draft</Badge>'),
  toggle: ui('Toggle', '<Toggle>Bold</Toggle>'),
  toggleOn: ui('Toggle', '<Toggle variant="default" size="sm" defaultPressed disabled>Bold</Toggle>'),
  textarea: ui('Textarea', '<label>Notes<Textarea required /></label>'),
  textareaOff: ui('Textarea', '<label>Notes<Textarea disabled /></label>'),
  separator: ui('Separator', '<Separator />'),
  separatorFlat: ui('Separator', '<Separator orientation="horizontal" />'),
};

/** Each use that must stay as it is, with a word of the reason given. */
const STAYS: readonly (readonly [string, string, string])[] = [
  ['Badge', '<Badge className="ml-2">New</Badge>', 'className'],
  ['Badge', '<Badge variant="ghost">New</Badge>', 'variant'],
  ['Badge', '<Badge asChild><a href="/x">New</a></Badge>', 'asChild'],
  ['Badge', '<Badge><CheckIcon /> Done</Badge>', 'more than words'],
  ['Toggle', '<Toggle variant="outline">Bold</Toggle>', 'variant'],
  ['Toggle', '<Toggle pressed={on} onPressedChange={setOn}>Bold</Toggle>', 'pressed'],
  ['Toggle', '<Toggle aria-label="Bold"><BoldIcon /></Toggle>', 'aria-label'],
  ['Textarea', '<Textarea value={text} onChange={e => setText(e.target.value)} />', 'value'],
  ['Textarea', '<Textarea id="bio" />', 'id'],
  ['Textarea', '<Textarea placeholder="About you" />', 'placeholder'],
  ['Textarea', '<Textarea {...field} />', 'spread'],
  ['Separator', '<Separator orientation="vertical" />', 'orientation'],
  ['Separator', '<Separator className="my-4" />', 'className'],
  ['Input', '<Input type="email" />', 'label'],
  ['Checkbox', '<Checkbox checked={on} onCheckedChange={setOn} />', 'label'],
  ['Switch', '<Switch defaultChecked />', 'label'],
  ['Label', '<Label htmlFor="name">Name</Label>', 'htmlFor'],
  ['Skeleton', '<Skeleton className="h-4 w-48" />', 'classes'],
  ['Avatar', '<Avatar><AvatarImage src="/s.png" alt="Sam" /></Avatar>', 'child elements'],
  ['Progress', '<Progress value={40} />', 'label'],
  ['Alert', '<Alert><AlertTitle>Saved</AlertTitle></Alert>', 'headline'],
];

let drawn: Record<keyof typeof MOVES, Drawn>;
beforeAll(() => {
  const keys = Object.keys(MOVES) as (keyof typeof MOVES)[];
  const all = draw(keys.map(key => swapped(MOVES[key]).after));
  drawn = Object.fromEntries(keys.map((key, i) => [key, all[i]])) as typeof drawn;
}, 60_000);

describe('shadcn/ui one-part components that move', () => {
  test('every one is rewritten whole, with its import gone', () => {
    for (const source of Object.values(MOVES)) {
      const { after, reasons } = swapped(source);
      expect(reasons).toEqual([]);
      expect(after).toContain('<ir-');
      expect(after).not.toContain('@/components/ui');
    }
  });
  test('a badge keeps its words and takes its variant', () => {
    expect(drawn.badge).toEqual([{ tag: 'span', text: 'New' }]);
    expect(drawn.badgeDestructive[0]).toMatchObject({ text: 'word:late', looks: ['ir-wash-danger'] });
    expect(drawn.badgeOutline[0]?.['looks']).toContain('ir-wash-clear');
  });
  test('a toggle is a button named by its words, with its pressed and disabled states', () => {
    expect(drawn.toggle[0]).toMatchObject({ tag: 'button', text: 'Bold', 'aria-pressed': 'false' });
    expect(drawn.toggle[0]?.['aria-disabled']).toBeUndefined();
    expect(drawn.toggleOn[0]).toMatchObject({ tag: 'button', text: 'Bold', 'aria-pressed': 'true', 'aria-disabled': 'true' });
    expect(swapped(MOVES.toggle).after).toContain('wash="clear" outline="none"');
    expect(swapped(MOVES.toggleOn).after).toContain('wash="clear" outline="none" density="compact"');
  });
  test('a textarea inside its label keeps the name, and required and disabled', () => {
    expect(drawn.textarea).toEqual([expect.objectContaining({ tag: 'textarea', label: 'Notes', required: true })]);
    expect(drawn.textareaOff[0]).toMatchObject({ label: 'Notes', 'aria-disabled': 'true' });
  });
  test('a separator is a rule', () => {
    expect(drawn.separator.map(e => e['tag'])).toEqual(['hr']);
    expect(drawn.separatorFlat.map(e => e['tag'])).toEqual(['hr']);
  });
});

describe('shadcn/ui uses that stay', () => {
  test.each(STAYS)('%s: %s', (name, jsx, reason) => {
    const source = ui(name, jsx);
    const { after, reasons } = swapped(source);
    expect(after).toBe(source);
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toContain(reason);
  });
});

describe('every swap rule of every recipe is true to its atom', () => {
  const ATOMS = resolve(import.meta.dir, '..', '..', '..', 'definition', 'atoms');
  const rules = (rule: SwapRule): SwapRule[] => (rule.leave !== undefined ? [] : rule.choose === undefined ? [rule] : Object.values(rule.choose.values));
  test('each attribute written, and each step named, is one the atom has', () => {
    for (const match of matches) {
      for (const rule of match.swap === undefined ? [] : rules(match.swap)) {
        const atom = JSON.parse(readFileSync(join(ATOMS, `${rule.tag.slice(3)}.json`), 'utf8')) as { props?: Record<string, unknown>; text?: Record<string, unknown> };
        const has = [...Object.keys(atom.props ?? {}), ...Object.keys(atom.text ?? {})].map(name => name.replace('?', ''));
        const written = Object.values(rule.attributes).flatMap(a => (a.looks === undefined ? [a.to] : Object.values(a.looks).flatMap(look => Object.keys(look))));
        for (const name of [...written, ...(rule.text === undefined ? [] : [rule.text])]) expect({ tag: rule.tag, name, has: has.includes(name) }).toEqual({ tag: rule.tag, name, has: true });
      }
    }
  });
});
