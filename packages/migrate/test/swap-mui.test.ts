/** The MUI swap rules for one-part components: real uses, what each becomes and draws, and the uses that must be left alone. */
import { beforeAll, describe, expect, test } from 'bun:test';
import { type Drawn, draw, file, swapped } from './drawn.ts';

// Inside a plain element, so the file shows nothing colours it and no list holds it.
const mui = (name: string, jsx: string) => file('@mui/material', name, name === 'Typography' || name === 'Divider' ? `<div>${jsx}</div>` : jsx);

const MOVES = {
  body: mui('Typography', '<Typography>Hello there</Typography>'),
  small: mui('Typography', '<Typography variant="body2" color="textSecondary" align="center" noWrap>{word("hint")}</Typography>'),
  title: mui('Typography', '<Typography variant="h1">Your team</Typography>'),
  section: mui('Typography', '<Typography variant="h3" color="error">Danger zone</Typography>'),
  divider: mui('Divider', '<Divider />'),
  dividerNamed: mui('Divider', '<Divider variant="fullWidth" orientation="horizontal" />'),
};

const STAYS: readonly (readonly [string, string, string])[] = [
  ['Typography', '<Typography variant="h5">Small title</Typography>', 'variant'],
  ['Typography', '<Typography variant="subtitle1">Sub</Typography>', 'variant'],
  ['Typography', '<Typography variant="caption">Note</Typography>', 'variant'],
  ['Typography', '<Typography variant={size}>Hello</Typography>', 'variant'],
  ['Typography', '<Typography component="span">Hello</Typography>', 'component'],
  ['Typography', '<Typography gutterBottom>Hello</Typography>', 'gutterBottom'],
  ['Typography', '<Typography variant="h2" noWrap>Hello</Typography>', 'noWrap'],
  ['Typography', '<Typography sx={{ mt: 2 }}>Hello</Typography>', 'sx'],
  ['Typography', '<Typography onClick={go}>Hello</Typography>', 'onClick'],
  ['Typography', '<Typography>Hello <b>Sam</b></Typography>', 'more than words'],
  ['Divider', '<Divider orientation="vertical" flexItem />', 'orientation'],
  ['Divider', '<Divider variant="inset" />', 'variant'],
  ['Divider', '<Divider>or</Divider>', 'children'],
  ['TextField', '<TextField label="Name" value={name} onChange={e => setName(e.target.value)} />', 'useState'],
  ['Checkbox', '<Checkbox checked={on} onChange={(e, next) => setOn(next)} />', 'useState'],
  ['Switch', '<Switch defaultChecked />', 'label'],
  ['Radio', '<Radio value="a" />', 'label'],
  ['Alert', '<Alert severity="error">Not saved</Alert>', 'headline'],
  ['Avatar', '<Avatar src="/s.png" />', 'name'],
  ['LinearProgress', '<LinearProgress variant="determinate" value={40} />', 'label'],
  ['CircularProgress', '<CircularProgress />', 'label'],
  ['Link', '<Link href="/about">About</Link>', 'href'],
  ['Paper', '<Paper elevation={0}>x</Paper>', 'surface'],
  ['Box', '<Box>x</Box>', 'no atom'],
];

let drawn: Record<keyof typeof MOVES, Drawn>;
beforeAll(() => {
  const keys = Object.keys(MOVES) as (keyof typeof MOVES)[];
  const all = draw(keys.map(key => swapped(MOVES[key]).after));
  drawn = Object.fromEntries(keys.map((key, i) => [key, all[i]])) as typeof drawn;
}, 60_000);

describe('MUI one-part components that move', () => {
  test('every one is rewritten whole, with its import gone', () => {
    for (const source of Object.values(MOVES)) {
      const { after, reasons } = swapped(source);
      expect(reasons).toEqual([]);
      expect(after).toContain('<ir-');
      expect(after).not.toContain('@mui/material');
    }
  });
  test('body text is a paragraph, and body2 is the small size with its tone, alignment and one line', () => {
    expect(drawn.body).toEqual([expect.objectContaining({ tag: 'p', text: 'Hello there' })]);
    expect(drawn.small[0]).toMatchObject({ tag: 'p', text: 'word:hint' });
    expect(drawn.small[0]?.['looks']).toEqual(expect.arrayContaining(['ir-size-small', 'ir-tone-muted']));
    expect(swapped(MOVES.small).after).toContain('align="center" truncate');
  });
  test('a heading variant keeps its rank in the outline', () => {
    expect(drawn.title).toEqual([expect.objectContaining({ tag: 'h1', text: 'Your team' })]);
    expect(drawn.section[0]).toMatchObject({ tag: 'h3', text: 'Danger zone' });
  });
  test('a divider is a rule', () => {
    expect(drawn.divider.map(e => e['tag'])).toEqual(['hr']);
    expect(drawn.dividerNamed.map(e => e['tag'])).toEqual(['hr']);
  });
});

describe('MUI uses that stay', () => {
  test.each(STAYS)('%s: %s', (name, jsx, reason) => {
    const source = mui(name, jsx);
    const { after, reasons } = swapped(source);
    expect(after).toBe(source);
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toContain(reason);
  });
});
