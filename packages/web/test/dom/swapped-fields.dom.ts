/**
 * The fields `migrate swap` writes, run as a React app: what a person types, ticks and presses reaches the site's state through
 * each atom, and state set by the site reaches the field. Run in its own process by `swapped-jsx.test.ts`.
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

const SOURCE = `import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Toggle } from '@/components/ui/toggle';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
const App = () => {
  const [name, setName] = useState('Ada');
  const [notes, setNotes] = useState('first');
  const [terms, setTerms] = useState(false);
  const [alerts, setAlerts] = useState(true);
  const [bold, setBold] = useState(false);
  const [done, setDone] = useState(10);
  const [typed, setTyped] = useState('');
  return (
    <main>
      <div>
        <Label htmlFor="name">Your name</Label>
        <Input id="name" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <Input aria-label="Search" onChange={(e) => setTyped(e.target.value)} />
      <Label htmlFor="notes">Notes</Label>
      <Textarea id="notes" value={notes} onChange={e => setNotes(e.target.value)} />
      <div>
        <Checkbox id="terms" checked={terms} onCheckedChange={setTerms} />
        <Label htmlFor="terms">I agree</Label>
      </div>
      <Switch aria-labelledby="x" />
      <div><Switch id="alerts" checked={alerts} onCheckedChange={setAlerts} /><Label htmlFor="alerts">Alerts</Label></div>
      <Toggle pressed={bold} onPressedChange={setBold}>Bold</Toggle>
      <Progress value={done} aria-label="Upload" />
      <Avatar>
        <AvatarImage src="/s.png" alt="Sam" />
        <AvatarFallback>SM</AvatarFallback>
      </Avatar>
      <output>{[name, notes, terms, alerts, bold, typed].join('|')}</output>
      <button id="reset" onClick={() => { setName(''); setNotes('again'); setTerms(false); setDone(60); }}>Reset</button>
    </main>
  );
};
`;

const project = mkdtempSync(join(tmpdir(), 'swapped-fields-'));
mkdirSync(join(project, 'src'));
writeFileSync(join(project, 'src/App.tsx'), SOURCE);
const plan = planSwaps(project, readMatches(join(ROOT, 'recipes')), { react: 19 });
writeFixes(project, plan);
const swapped = readFileSync(join(project, 'src/App.tsx'), 'utf8');
rmSync(project, { recursive: true, force: true });
const js = new Bun.Transpiler({ loader: 'tsx', tsconfig: { compilerOptions: { jsx: 'react' } } }).transformSync(swapped.replace(/^import .*$/gm, ''));
// The one component left is the switch named from elsewhere; it stands in as nothing.
const App = new Function('React', 'useState', 'Switch', `${js}; return App;`)(React, React.useState, () => null) as () => null;

const errors: string[] = [];
const said = console.error;
console.error = (...args: unknown[]) => void errors.push(args.map(String).join(' '));
const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 60));
const host = document.createElement('div');
document.body.append(host);
const root = createRoot(host, { onUncaughtError: (e: unknown) => errors.push(String(e)) });
flushSync(() => root.render(React.createElement(App)));
await wait();

const $ = <T extends Element>(selector: string): T => host.querySelector(selector) as unknown as T;
const inputs = () => [...host.querySelectorAll('ir-text-field input')] as HTMLInputElement[];
const area = () => $<HTMLTextAreaElement>('textarea');
const boxes = () => [...host.querySelectorAll('input[type=checkbox]')] as HTMLInputElement[];
const snapshot = () => ({
  values: [inputs()[0]?.value, area().value],
  ticks: boxes().map(b => b.checked),
  pressed: $('button[aria-pressed]').getAttribute('aria-pressed'),
  progress: [$('progress').getAttribute('value'), $('progress').getAttribute('max'), $('progress').getAttribute('aria-label')],
  state: $('output').textContent,
});
const before = snapshot();
const names_ = {
  fields: inputs().map(i => [i.closest('ir-text-field')?.querySelector('label')?.textContent, i.id]),
  area: [$('ir-field-label label').textContent, $('ir-field-label label').getAttribute('for'), area().id],
  ticks: boxes().map(b => b.closest('label')?.textContent),
  avatar: [$('ir-avatar [role=img]').getAttribute('aria-label'), $('ir-avatar img').getAttribute('src')],
};

// Each key, as a browser sends it: the value, then `input`, with `change` only on leaving.
const type = (field: HTMLInputElement | HTMLTextAreaElement, text: string): void => {
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
};
type(inputs()[0] as HTMLInputElement, 'Grace');
type(inputs()[1] as HTMLInputElement, 'q');
type(area(), 'second');
boxes()[0]?.click();
boxes()[1]?.click();
($('button[aria-pressed]') as HTMLElement).click();
await wait();
const typedState = snapshot();
($('#reset') as HTMLElement).click();
await wait();
const reset = snapshot();

console.error = said;
console.log(JSON.stringify({ left: plan.leftUses, swapped, names: names_, before, typed: typedState, reset, errors }));
process.exit(0);
