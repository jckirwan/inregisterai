import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { writeFixes } from '../src/fix.ts';
import { libraryUsesIn, matchUses, readMatches, readSwapRule, swapTodo } from '../src/libraries.ts';
import { planSwaps } from '../src/swap.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});
const matches = readMatches(join(ROOT, 'recipes'));
function run(...lines: string[]) {
  const source = [...lines, ''].join('\n');
  const project = mkdtempSync(join(tmpdir(), 'migrate-parts-'));
  made.push(project);
  mkdirSync(join(project, 'src'));
  // The site's own React and card, which say what may move.
  writeFileSync(join(project, 'package.json'), '{"dependencies":{"react":"^19.0.0"}}');
  mkdirSync(join(project, 'components/ui'), { recursive: true });
  writeFileSync(join(project, 'components/ui/card.tsx'), 'const CardTitle = props => <div {...props} />;\n');
  writeFileSync(join(project, 'src/App.tsx'), source);
  const plan = planSwaps(project, matches);
  writeFixes(project, plan);
  const after = readFileSync(join(project, 'src/App.tsx'), 'utf8');
  return { source, after, plan, reasons: plan.leftUses.map(l => `${l.name}: ${l.reason}`), kept: () => after === source };
}
const flat = (text: string): string => text.split('\n').map(l => l.trim()).filter(l => l !== '').join('\n');

const CARD = "import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';";

describe('shadcn Card and its parts', () => {
  test('every part maps: the card, its header, words, body and footer, and the import goes', () => {
    const { after, plan } = run(
      'import {',
      '  Card,',
      '  CardContent,',
      '  CardDescription,',
      '  CardFooter,',
      '  CardHeader,',
      '  CardTitle,',
      "} from '@/components/ui/card';",
      'export const A = ({ id, save }) => (',
      '  <Card key={id}>',
      '    <CardHeader>',
      '      <CardTitle>Plan</CardTitle>',
      "      <CardDescription>{word('plan.about')}</CardDescription>",
      '    </CardHeader>',
      '    <CardContent>',
      '      <input onChange={save} />',
      '    </CardContent>',
      '    <CardFooter>',
      '      <button onClick={save}>Save</button>',
      '    </CardFooter>',
      '  </Card>',
      ');',
    );
    expect(plan.leftUses).toEqual([]);
    expect(flat(after)).toBe(
      flat(`export const A = ({ id, save }) => (
  <ir-card key={id}>
    <div>
      <ir-text weight="semibold" text={"Plan"} />
      <ir-text tone="muted" size="small" text={word('plan.about')} />
    </div>
    <div>
      <input onChange={save} />
    </div>
    <ir-row align="center" gap="0">
      <button onClick={save}>Save</button>
    </ir-row>
  </ir-card>
);`),
    );
  });

  test('a card inside a card is read by itself', () => {
    const { after } = run("import { Card, CardContent } from '@/components/ui/card';", 'export const A = () => <Card><CardContent><Card><CardContent>a</CardContent></Card></CardContent></Card>;');
    expect(after).toContain('<ir-card><div><ir-card><div>a</div></ir-card></div></ir-card>');
    expect(after).not.toContain('components/ui/card');
  });

  test('a card inside that cannot move keeps the outer one too, whose reset would reach it', () => {
    const { after, reasons } = run("import { Card, CardContent } from '@/components/ui/card';", 'export const A = () => <Card><CardContent><Card className="p-0"><CardContent>a</CardContent></Card></CardContent></Card>;');
    expect(after).toContain('<Card><CardContent><Card className="p-0"><CardContent>a</CardContent></Card></CardContent></Card>');
    expect(after).toContain("import { Card, CardContent } from '@/components/ui/card';");
    expect(reasons).toEqual([expect.stringContaining('className'), expect.stringContaining("atom's reset")]);
  });

  test.each([
    ['classes on the card', '<Card className="w-96"><CardContent>a</CardContent></Card>', 'className'],
    ['classes on one part', '<Card><CardContent className="space-y-4">a</CardContent></Card>', 'className'],
    ['a handler on the card', '<Card onClick={go}><CardContent>a</CardContent></Card>', 'onClick'],
    ['a ref', '<Card ref={r}><CardContent>a</CardContent></Card>', 'ref'],
    ['a spread on a part', '<Card><CardContent {...rest}>a</CardContent></Card>', 'could not be read'],
    ['asChild on a part', '<Card><CardTitle asChild><h2>a</h2></CardTitle></Card>', 'asChild'],
    ['a title holding an element', '<Card><CardHeader><CardTitle><Icon /> Plan</CardTitle></CardHeader></Card>', 'more than words'],
    ['a title that is the children', '<Card><CardTitle>{children}</CardTitle></Card>', 'certainly a string'],
    ['a title with a condition', '<Card><CardTitle>{on && name}</CardTitle></Card>', 'certainly a string'],
    ['an entity in the words', '<Card><CardTitle>Terms &amp; more</CardTitle></Card>', 'entity'],
    ['asChild around the card', '<Slot asChild><Card><CardContent>a</CardContent></Card></Slot>', 'asChild'],
  ])('%s leaves the whole card', (_what, jsx, why) => {
    const { kept, reasons } = run(CARD, `export const A = () => ${jsx};`);
    expect(kept()).toBe(true);
    expect(reasons[0]).toContain(why);
  });

  test('a part the recipe does not cover leaves the whole card', () => {
    const { kept, reasons } = run("import { Card, CardAction, CardContent } from '@/components/ui/card';", 'export const A = () => <Card><CardAction>x</CardAction><CardContent>a</CardContent></Card>;');
    expect(kept()).toBe(true);
    expect(reasons).toEqual([expect.stringContaining('CardAction stands where')]);
  });

  test('a part used with no card around it in the file stays, and says so', () => {
    const { kept, reasons } = run("import { CardContent } from '@/components/ui/card';", 'export const Body = () => <CardContent>a</CardContent>;');
    expect(kept()).toBe(true);
    expect(reasons).toEqual(['CardContent: It is used outside a Card in this file, so it is left alone.']);
  });

  test('a part under another name is found by that name, and a local component with the plain name is not touched', () => {
    const { after } = run(
      "import { Card as Panel, CardContent as Body } from '@/components/ui/card';",
      "import { CardContent } from './mine';",
      'export const A = () => <Panel><Body>a</Body></Panel>;',
      'export const B = () => <CardContent>b</CardContent>;',
    );
    expect(after).toContain('<ir-card><div>a</div></ir-card>');
    expect(after).toContain('<CardContent>b</CardContent>');
    expect(after).toContain("import { CardContent } from './mine';");
    expect(after).not.toContain('components/ui/card');
  });
});

describe('MUI Card', () => {
  const IMPORT = "import { Card, CardActions, CardContent, CardHeader, CardMedia } from '@mui/material';";

  test('a header given as props becomes words inside, and the body and actions move', () => {
    const { after, plan } = run(IMPORT, 'export const A = ({ n, go }) => (', '  <Card variant="outlined">', '    <CardHeader subheader={String(n)} title="Plan" />', '    <CardContent>a</CardContent>', '    <CardActions><span onClick={go}>Go</span></CardActions>', '  </Card>', ');');
    expect(plan.leftUses).toEqual([]);
    expect(flat(after)).toContain('<div><ir-text weight="semibold" text={"Plan"} /><ir-text tone="muted" size="small" text={String(n)} /></div>\n<div>a</div>\n<ir-row align="center" gap="2"><span onClick={go}>Go</span></ir-row>');
    expect(after).toContain("import { CardMedia } from '@mui/material';");
  });

  test.each([
    ['<Card sx={{ m: 1 }}><CardContent>a</CardContent></Card>', 'sx'],
    ['<Card><CardMedia image="a.png" /></Card>', 'CardMedia stands where'],
    ['<Card><CardHeader title="a" action={<button />} /></Card>', 'action'],
    ['<Card component="form"><CardContent>a</CardContent></Card>', 'component'],
  ])('%s is left alone', (jsx, why) => {
    const { kept, reasons } = run(IMPORT, `export const A = () => ${jsx};`);
    expect(kept()).toBe(true);
    expect(reasons[0]).toContain(why);
  });
});

const ACCORDION = "import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';";

describe('shadcn Accordion', () => {
  test('many open at once becomes one disclosure for each item, mapped items and all', () => {
    const { after, plan } = run(
      ACCORDION,
      'export const A = ({ faqs }) => (',
      '  <Accordion type="multiple">',
      '    {faqs.map(f => (',
      '      <AccordionItem key={f.id} value={f.id}>',
      '        <AccordionTrigger>{String(f.question)}</AccordionTrigger>',
      '        <AccordionContent>{f.answer}</AccordionContent>',
      '      </AccordionItem>',
      '    ))}',
      '  </Accordion>',
      ');',
    );
    expect(plan.leftUses).toEqual([]);
    expect(flat(after)).toBe(flat(`export const A = ({ faqs }) => (
  <div>
    {faqs.map(f => (
      <ir-disclosure key={f.id} summary={String(f.question)}>
        <div>{f.answer}</div>
      </ir-disclosure>
    ))}
  </div>
);`));
  });

  test.each([
    ['<Accordion type="single" collapsible><AccordionItem value="a"><AccordionTrigger>Q</AccordionTrigger><AccordionContent>A</AccordionContent></AccordionItem></Accordion>', 'group name'],
    ['<Accordion type="multiple" value={open} onValueChange={setOpen}></Accordion>', 'value'],
    ['<Accordion type="multiple" defaultValue={["a"]}></Accordion>', 'defaultValue'],
    ['<Accordion></Accordion>', 'type'],
    ['<Accordion type="multiple"><AccordionItem value="a" disabled><AccordionTrigger>Q</AccordionTrigger><AccordionContent>A</AccordionContent></AccordionItem></Accordion>', 'disabled'],
    ['<Accordion type="multiple"><AccordionItem value="a"><AccordionTrigger><b>Q</b></AccordionTrigger><AccordionContent>A</AccordionContent></AccordionItem></Accordion>', 'more than words'],
    ['<Accordion type="multiple"><AccordionItem value="a"><AccordionTrigger>Q</AccordionTrigger>{on && <AccordionContent>A</AccordionContent>}</AccordionItem></Accordion>', 'exactly'],
    ['<Accordion type="multiple"><AccordionItem value="a"><AccordionTrigger></AccordionTrigger><AccordionContent>A</AccordionContent></AccordionItem></Accordion>', 'no words'],
    ['<Accordion type="multiple"><AccordionContent>A</AccordionContent></Accordion>', 'AccordionContent'],
  ])('%s is left alone', (jsx, why) => {
    const { kept, reasons } = run(ACCORDION, `export const A = () => ${jsx};`);
    expect(kept()).toBe(true);
    expect(reasons[0]).toContain(why);
  });
});

describe('MUI Accordion', () => {
  const IMPORTS = [
    "import Accordion from '@mui/material/Accordion';",
    "import AccordionSummary from '@mui/material/AccordionSummary';",
    "import AccordionDetails from '@mui/material/AccordionDetails';",
    "import Typography from '@mui/material/Typography';",
    "import ExpandMoreIcon from '@mui/icons-material/ExpandMore';",
  ];

  test('each becomes a disclosure: the words are the summary, and the wrapper and arrow go with their imports', () => {
    const { after, plan } = run(...IMPORTS, 'export const A = () => (', '  <Accordion defaultExpanded>', '    <AccordionSummary expandIcon={<ExpandMoreIcon />}>', '      <Typography>Delivery</Typography>', '    </AccordionSummary>', '    <AccordionDetails><div>Two days.</div></AccordionDetails>', '  </Accordion>', ');');
    expect(plan.leftUses).toEqual([]);
    expect(flat(after)).toBe(flat(`export const A = () => (
  <ir-disclosure open="true" summary={"Delivery"}>
    <div><div>Two days.</div></div>
  </ir-disclosure>
);`));
  });

  test('words lifted out of an element leave the rest of its line whole', () => {
    const { after } = run(...IMPORTS, 'export const A = () => (', '  <Accordion><AccordionSummary><Typography>Q</Typography></AccordionSummary><AccordionDetails>A</AccordionDetails></Accordion>', ');');
    expect(flat(after)).toContain(flat('<ir-disclosure summary={"Q"}><div>A</div></ir-disclosure>\n);'));
    expect(after).toContain('import ExpandMoreIcon');
  });

  test.each([
    ['<Accordion expanded={open} onChange={flip}><AccordionSummary>Q</AccordionSummary><AccordionDetails>A</AccordionDetails></Accordion>', 'expanded'],
    ['<Accordion><AccordionSummary expandIcon={<Star />}>Q</AccordionSummary><AccordionDetails>A</AccordionDetails></Accordion>', 'expandIcon'],
    ['<Accordion><AccordionSummary><Typography variant="h6">Q</Typography></AccordionSummary><AccordionDetails>A</AccordionDetails></Accordion>', 'more than words'],
    ['<Accordion><AccordionSummary>Q</AccordionSummary><AccordionDetails>A</AccordionDetails><AccordionActions /></Accordion>', 'exactly'],
    ['<Accordion />', 'It has no'],
  ])('%s is left alone', (jsx, why) => {
    const { kept, reasons } = run(...IMPORTS, `export const A = () => ${jsx};`);
    expect(kept()).toBe(true);
    expect(reasons[0]).toContain(why);
  });
});

describe('components that need behaviours stay, and say which recipe to use', () => {
  test.each([
    ["import { Dialog } from '@/components/ui/dialog';", 'Dialog', 'recipe dialog'],
    ["import { AlertDialog } from '@/components/ui/alert-dialog';", 'AlertDialog', 'recipe dialog'],
    ["import { Dialog } from '@mui/material';", 'Dialog', 'recipe dialog'],
    ["import { Tabs } from '@/components/ui/tabs';", 'Tabs', 'recipe tabs'],
    ["import { Tabs } from '@mui/material';", 'Tabs', 'recipe tabs'],
    ["import { DropdownMenu } from '@/components/ui/dropdown-menu';", 'DropdownMenu', 'recipe menu'],
    ["import { Menu } from '@mui/material';", 'Menu', 'recipe menu'],
  ])('%s', (line, name, why) => {
    const { kept, reasons } = run(line, `export const A = () => <${name} open={open}>x</${name}>;`);
    expect(kept()).toBe(true);
    expect(reasons[0]).toContain(why);
    const item = swapTodo(matchUses(libraryUsesIn('a.tsx', line), matches))[0];
    expect(item?.fix).toContain(why);
  });
});

describe('a rule with parts is read only when every name in it is plain', () => {
  const part = { tag: 'div', keep: true, attributes: {} };
  const good = { tag: 'ir-card', keep: true, attributes: {}, parts: { CardContent: part } };
  test('plain names pass', () => expect(readSwapRule(good)?.parts?.['CardContent']?.tag).toBe('div'));
  test.each([
    { ...good, tag: 'script' },
    { ...good, parts: { 'Card Content': part } },
    { ...good, parts: { CardContent: { ...part, tag: 'div><x' } } },
    { ...good, set: { gap: '0" onload="x' } },
    { ...good, only: ['Missing'] },
    { ...good, lift: 'a b' },
    { ...good, attributes: { title: { to: 'text', child: { tag: 'ir-text"', set: {} } } } },
  ])('a rule with %j is dropped', rule => expect(readSwapRule(rule)).toBeUndefined());
});

describe('a flag is written as a word', () => {
  const IMPORT = "import { Button } from '@/components/ui/button';";
  test.each([
    ['disabled', 'disabled="true"'],
    ['disabled={true}', 'disabled="true"'],
    ['disabled={false}', 'disabled="false"'],
    ['disabled={busy}', "disabled={busy ? 'true' : 'false'}"],
    ['disabled={a && b}', "disabled={(a && b) ? 'true' : 'false'}"],
    ['disabled={!form.ready}', "disabled={!form.ready ? 'true' : 'false'}"],
    ['disabled={count > 3}', "disabled={(count > 3) ? 'true' : 'false'}"],
    ["disabled={state === 'busy'}", "disabled={(state === 'busy') ? 'true' : 'false'}"],
  ])('%s', (from, to) => {
    expect(run(IMPORT, `export const A = () => <Button ${from}>Go</Button>;`).after).toContain(to);
  });
  test.each(['disabled="false"', 'disabled={<b />}'])('%s is left alone', from => {
    const { kept, reasons } = run(IMPORT, `export const A = () => <Button ${from}>Go</Button>;`);
    expect(kept()).toBe(true);
    expect(reasons[0]).toContain('disabled');
  });
});

describe('fields: names, state and handlers', () => {
  const INPUT = "import { Input } from '@/components/ui/input';\nimport { Label } from '@/components/ui/label';";
  const STATE = "const [v, setV] = useState('');";

  test.each([
    ['<Input />', 'label'],
    ['<Input aria-label="A" value={v} />', 'value is a value the site holds'],
    ['<Input aria-label="A" value={v} onChange={e => other(e.target.value)} />', 'value is a value the site holds'],
    ['<Input aria-label="A" value={form.v} onChange={e => setV(e.target.value)} />', 'value is a value the site holds'],
    ['<Input aria-label="A" onChange={e => { setV(e.target.value); }} />', 'onChange handler'],
    ['<Input aria-label="A" onChange={handle} />', 'onChange handler'],
    ['<Input aria-label="A" onBlur={save} />', 'onBlur'],
    ['<Input aria-label="A" defaultValue={start} />', 'defaultValue is not certainly a string'],
    ['<Input aria-label={label} />', 'aria-label is not certainly a string'],
    ['<Input aria-label="A" type="number" />', 'type'],
  ])('%s is left alone', (jsx, why) => {
    const { kept, reasons } = run(INPUT, STATE, `export const A = () => ${jsx};`);
    expect(kept()).toBe(true);
    expect(reasons[0]).toContain(why);
  });

  test('a Label elsewhere in the tree is not merged: it names the field with for, and the input stays', () => {
    const { after, reasons } = run(INPUT, 'export const A = () => <div><header><Label htmlFor="a">Name</Label></header><Input id="a" /></div>;');
    expect(after).toContain('<ir-field-label for="a" text={"Name"} /></header><Input id="a" />');
    expect(reasons).toEqual([expect.stringContaining('label')]);
  });

  test('a Label under a condition is not merged', () => {
    const { after } = run(INPUT, 'export const A = () => <div>{on && <Label htmlFor="a">Name</Label>}<Input id="a" /></div>;');
    expect(after).toContain('<Input id="a" />');
  });

  test('a file that is not TypeScript gets no cast', () => {
    const project = mkdtempSync(join(tmpdir(), 'migrate-jsx-'));
    made.push(project);
    mkdirSync(join(project, 'src'));
    writeFileSync(join(project, 'src/A.jsx'), "import { Input } from '@/components/ui/input';\nexport const A = () => <Input aria-label=\"A\" onChange={e => go(e.target.value)} />;\n");
    writeFixes(project, planSwaps(project, matches));
    expect(readFileSync(join(project, 'src/A.jsx'), 'utf8')).toContain('onInput={e => go(e.target.value)}');
  });

  test('MUI: a TextField, and a Checkbox with its (e, value) handler', () => {
    const { after, plan } = run(
      "import TextField from '@mui/material/TextField';",
      "import Checkbox from '@mui/material/Checkbox';",
      'export const A = () => {',
      "  const [on, setOn] = useState(false);",
      '  return <><TextField label="Name" name="n" variant="outlined" fullWidth /><Checkbox aria-label="Agree" checked={on} onChange={(e, v) => setOn(v)} /></>;',
      '};',
    );
    expect(plan.leftUses).toEqual([]);
    expect(after).toContain('<ir-text-field label="Name" name="n" />');
    expect(after).toContain("<ir-checkbox label=\"Agree\" labelunseen=\"true\" checked={on ? 'true' : 'false'} onchange={e => setOn(e.detail.value)} name=\"\" />");
    expect(after).not.toContain('@mui/material');
  });
});

describe('small things that were wrong', () => {
  test('a default import goes once every use has moved', () => {
    const { after } = run("import Typography from '@mui/material/Typography';", 'export const A = () => <Typography color="text.secondary">Hello</Typography>;');
    expect(after).toContain('<ir-text tone="muted" text={"Hello"} />');
    expect(after).not.toContain('@mui/material');
  });
  test('a badge of children stays, and variant="default" writes nothing', () => {
    const IMPORT = "import { Badge } from '@/components/ui/badge';";
    expect(run(IMPORT, 'export const A = ({ children }) => <Badge>{children}</Badge>;').reasons[0]).toContain('certainly a string');
    expect(run(IMPORT, 'export const A = () => <Badge variant="default">New</Badge>;').after).toContain('<ir-badge label={"New"} />');
  });
});
