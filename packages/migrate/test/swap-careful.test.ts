/** Uses that only look safe. Each one would lose or add behaviour if it were swapped, so it stays unless the file shows otherwise. */
import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { writeFixes } from '../src/fix.ts';
import { planSwaps } from '../src/swap.ts';
import { matches } from './drawn.ts';

const REACT = (version: string) => JSON.stringify({ dependencies: { react: version } });
const CARD = (title: string) => `const CardTitle = React.forwardRef((props, ref) => (\n  <${title} ref={ref} {...props} />\n));\n`;

function swap(source: string, files: Record<string, string> = {}): { after: string; reasons: string[] } {
  const project = mkdtempSync(join(tmpdir(), 'migrate-careful-'));
  try {
    for (const [path, text] of Object.entries({ 'package.json': REACT('^19.0.0'), 'src/A.tsx': source, ...files })) {
      mkdirSync(dirname(join(project, path)), { recursive: true });
      writeFileSync(join(project, path), text);
    }
    const plan = planSwaps(project, matches);
    writeFixes(project, plan);
    return { after: readFileSync(join(project, 'src/A.tsx'), 'utf8'), reasons: plan.leftUses.map(l => l.reason) };
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
}

const shadcn = (name: string, jsx: string) => `import { ${name} } from '@/components/ui/${name.toLowerCase()}';\nexport const A = () => ${jsx};\n`;
const mui = (name: string, jsx: string) => `import { ${name} } from '@mui/material';\nexport const A = () => ${jsx};\n`;

const stays = (source: string, why: string, files: Record<string, string> = {}): void => {
  const { after, reasons } = swap(source, files);
  expect(after).toBe(source);
  expect(reasons.join(' ')).toContain(why);
};
const moves = (source: string, to: string, files: Record<string, string> = {}): void => {
  const { after, reasons } = swap(source, files);
  expect(reasons).toEqual([]);
  expect(after).toContain(to);
};

describe('a shadcn/ui Separator is decoration unless it says it is not', () => {
  test.each(['<Separator />', '<Separator decorative />', '<Separator decorative={true} />', '<Separator decorative={flat} />'])('%s stays', jsx => {
    stays(shadcn('Separator', jsx), 'decorat');
  });
  test('one that says decorative={false} moves', () => {
    moves(shadcn('Separator', '<Separator decorative={false} />'), '<ir-divider />');
  });
});

describe('a MUI Divider is a list item inside a list, and nothing says where an unwrapped one stands', () => {
  test.each([
    '<List><Divider /></List>',
    '<Menu open={o}><Divider /></Menu>',
    '<ul><Divider /></ul>',
    '<Box component="ul"><Divider /></Box>',
    '<StyledMenu><Divider /></StyledMenu>',
    '[<Divider key="a" />]',
    '<Divider />',
  ])('%s stays', jsx => {
    stays(`import { Box, Divider, List, Menu, Stack } from '@mui/material';\nexport const A = () => ${jsx};\n`, 'list');
  });
  test('one between blocks of a page moves', () => {
    moves(mui('Divider', '<div>\n  <p>a</p>\n  <Divider />\n</div>'), '<ir-divider />');
  });
});

describe('MUI Typography takes the colour around it, and the atom does not', () => {
  const IMPORT = "import { Alert, Box, Button, Tooltip, Typography } from '@mui/material';\n";
  const page = (jsx: string) => `${IMPORT}export const A = () => ${jsx};\n`;
  test.each([
    '<Typography>Hi</Typography>',
    '<Button><Typography>Hi</Typography></Button>',
    '<div className="hero"><Typography>Hi</Typography></div>',
    '<div style={{ color: "white" }}><Typography variant="h2">Hi</Typography></div>',
    '<Box sx={{ bgcolor: "primary.main" }}><Typography>Hi</Typography></Box>',
    '<Box sx={styles.hero}><Typography>Hi</Typography></Box>',
    '<Header><div><Typography>Hi</Typography></div></Header>',
    '<a href="/x"><Typography>Hi</Typography></a>',
    "<div title={'it' + x}><Card {...rest}><Typography>Hi</Typography></Card></div>",
  ])('%s stays', jsx => {
    stays(page(jsx), 'colour');
  });
  test.each(['<div><Typography>Hi</Typography></div>', '<Box sx={{ p: 2 }}><div><Typography>Hi</Typography></div></Box>'])('%s moves', jsx => {
    expect(swap(page(jsx)).after).toContain('<ir-text text={"Hi"} />');
  });
  test('a colour the atom has is said, wherever it stands', () => {
    expect(swap(page('<Button><Typography color="error">Hi</Typography></Button>')).after).toContain('<ir-text tone="danger"');
  });
});

describe('the parent passes its own props to the element', () => {
  test.each([
    '<PopoverTrigger asChild className="x"><Button type="button">Go</Button></PopoverTrigger>',
    '<FormControl><Button type="button">Go</Button></FormControl>',
    '<Slot onClick={go}><Button type="button">Go</Button></Slot>',
  ])('%s stays', jsx => {
    stays(shadcn('Button', jsx), 'parent passes');
  });
  test.each(['<Stack divider={<Divider />}>x</Stack>', '<Tooltip title={<Typography>Hi</Typography>}>x</Tooltip>'])('%s, handed over as a prop, stays', jsx => {
    stays(`import { Divider, Stack, Tooltip, Typography } from '@mui/material';\nexport const A = () => ${jsx};\n`, 'parent passes');
  });
  test.each(['<Confirm trigger={<Button type="button">Go</Button>} />', '<MenuTrigger><Button type="button">Go</Button></MenuTrigger>', '<SheetClose><Button type="button">Go</Button></SheetClose>'])('%s stays', jsx => {
    stays(shadcn('Button', jsx), 'parent passes');
  });
  test('a MUI tooltip names the element it wraps', () => {
    stays("import { Button, Tooltip } from '@mui/material';\nexport const A = () => <Tooltip title=\"Save it\"><Button>Save</Button></Tooltip>;\n", 'parent passes');
  });
});

describe('a shadcn/ui Button with no type sends the form it is in, so the atom says so', () => {
  test.each(['<form><Button>Save</Button></form>', '<Button>Save</Button>', '<Button type="submit">Save</Button>'])('%s', jsx => {
    moves(shadcn('Button', jsx), 'submits="true"');
  });
  test('type="button" says nothing', () => {
    const { after } = swap(shadcn('Button', '<Button type="button">Go</Button>'));
    expect(after).toContain('<ir-button');
    expect(after).not.toContain('submits');
  });
  test('a MUI Button sends a form only when it says so', () => {
    expect(swap(mui('Button', '<Button>Go</Button>')).after).not.toContain('submits');
    moves(mui('Button', '<Button type="submit">Go</Button>'), 'submits="true"');
  });
});

describe('a site whose own Button is type="button" unless told', () => {
  test.each(['type = "button"', 'type={props.type ?? "button"}', "type={type || 'button'}"])('%s: one with no type stays', own => {
    stays(shadcn('Button', '<Button>Go</Button>'), 'type', { 'components/ui/button.tsx': `export const Button = ({ ...props }) => <button ${own} />;\n` });
  });
  test('one that says submit still moves', () => {
    moves(shadcn('Button', '<Button type="submit">Go</Button>'), 'submits="true"', { 'components/ui/button.tsx': 'export const Button = ({ type = "button" }) => null;\n' });
  });
});

describe('a click handler that does not read the event moves to the press', () => {
  test.each(['() => close()', 'async () => { await save(); }', '() => setOpen(true)'])('onClick={%s}', handler => {
    moves(shadcn('Button', `<Button type="button" onClick={${handler}}>Go</Button>`), `onpress={${handler}}`);
  });
  test.each(['save', '(e) => e.preventDefault()', 'e => go(e)', '(...all) => go(all)', 'open ? () => close() : undefined'])('onClick={%s} stays', handler => {
    stays(shadcn('Button', `<Button type="button" onClick={${handler}}>Go</Button>`), 'onClick');
  });
  test.each([['^18.2.0'], ['18.2.0']])('React %s does not hear the press, so it stays', version => {
    stays(shadcn('Button', '<Button type="button" onClick={() => go()}>Go</Button>'), 'React 19', { 'package.json': REACT(version) });
  });
  test('with no React version to read it stays', () => {
    stays(shadcn('Button', '<Button type="button" onClick={() => go()}>Go</Button>'), 'React 19', { 'package.json': '{}' });
  });
});

describe('a CardTitle that the site draws as a heading stays one', () => {
  const source = "import { Card, CardTitle } from '@/components/ui/card';\nexport const A = () => (\n  <Card>\n    <CardTitle>Plan</CardTitle>\n  </Card>\n);\n";
  test.each(['h1', 'h3'])('%s stays', tag => {
    stays(source, 'heading', { 'components/ui/card.tsx': CARD(tag) });
  });
  test('with no file to read it stays', () => {
    stays(source, 'heading');
  });
  test('one drawn as a div moves', () => {
    moves(source, '<ir-text weight="semibold" text={"Plan"} />', { 'components/ui/card.tsx': CARD('div') });
  });
});
