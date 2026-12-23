/**
 * What `migrate swap` writes for components made of parts, run as a React app in a real DOM (happy-dom): state, events and
 * children that come and go still work. Run in its own process by `swapped-jsx.test.ts`. It prints one JSON line with what it saw.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Window } from 'happy-dom';
import { writeFixes } from '../../../migrate/src/fix.ts';
import { readMatches } from '../../../migrate/src/libraries.ts';
import { planSwaps } from '../../../migrate/src/swap.ts';

const window = new Window({ url: 'http://localhost/' });
const names = ['window', 'document', 'HTMLElement', 'HTMLIFrameElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'MouseEvent', 'MutationObserver', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement'] as const;
for (const name of names) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
(await import('../../src/blocks/register.ts')).defineRegistered();
const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { flushSync } = await import('react-dom');

const SOURCE = `import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Accordion as Panel, AccordionDetails, AccordionSummary, Card as Box, CardHeader as BoxHeader } from '@mui/material';
const App = () => {
  const [count, setCount] = useState(1);
  const [items, setItems] = useState(['one']);
  return (
    <main>
      <Card>
        <CardHeader><CardTitle>{'Clicked ' + count}</CardTitle></CardHeader>
        <CardContent>
          <button id="more" onClick={() => { setCount(count + 1); setItems([...items, 'item ' + count]); }}>More</button>
        </CardContent>
        {count > 1 && <CardFooter><b id="late">late</b></CardFooter>}
      </Card>
      <Accordion type="multiple">
        {items.map(item => (
          <AccordionItem key={item} value={item}>
            <AccordionTrigger>{String(item)}</AccordionTrigger>
            <AccordionContent><span>{'body ' + count}</span></AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <Box><BoxHeader title={'Total ' + count} /></Box>
      <Panel defaultExpanded><AccordionSummary>Fixed</AccordionSummary><AccordionDetails><i>{count}</i></AccordionDetails></Panel>
    </main>
  );
};
`;

// The swap, as the command runs it, on a project of one file.
const project = mkdtempSync(join(tmpdir(), 'swapped-jsx-'));
mkdirSync(join(project, 'src/components/ui'), { recursive: true });
writeFileSync(join(project, 'src/App.tsx'), SOURCE);
// The site's own card file: its title is plain words and not a heading, which the swap reads before it moves one.
writeFileSync(join(project, 'src/components/ui/card.tsx'), "const CardTitle = (props: React.ComponentProps<'div'>) => <div data-slot=\"card-title\" {...props} />;\nexport { CardTitle };\n");
const plan = planSwaps(project, readMatches(join(ROOT, 'recipes')), { react: 19 });
writeFixes(project, plan);
const swapped = readFileSync(join(project, 'src/App.tsx'), 'utf8');
rmSync(project, { recursive: true, force: true });

const js = new Bun.Transpiler({ loader: 'tsx', tsconfig: { compilerOptions: { jsx: 'react' } } }).transformSync(swapped.replace(/^import .*$/gm, ''));
const App = new Function('React', 'useState', `${js}; return App;`)(React, React.useState) as () => null;

const errors: string[] = [];
const said = console.error;
console.error = (...args: unknown[]) => void errors.push(args.map(String).join(' '));
const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 60));
const host = document.createElement('div');
document.body.append(host);
const root = createRoot(host, { onUncaughtError: (e: unknown) => errors.push(String(e)) });
flushSync(() => root.render(React.createElement(App)));
await wait();

const all = (selector: string): string[] => [...host.querySelectorAll(selector)].map(e => e.textContent ?? '');
const details = (): HTMLDetailsElement[] => [...host.querySelectorAll('details')] as HTMLDetailsElement[];
const snapshot = () => ({
  titles: all('ir-card ir-text p'),
  summaries: all('summary'),
  bodies: all('details > div'),
  open: details().map(d => d.open),
  late: all('ir-card ir-row #late'),
  cards: host.querySelectorAll('ir-card').length,
});
const before = snapshot();

// A person opens the first item, then changes the state, which adds an item and a footer.
details()[0]?.querySelector('summary')?.click();
await wait();
(host.querySelector('#more') as HTMLElement).click();
await wait();
const after = snapshot();

console.error = said;
console.log(JSON.stringify({ left: plan.leftUses, swapped, before, after, errors }));
process.exit(0);
