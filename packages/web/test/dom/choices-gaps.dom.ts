/**
 * The gaps in choices, sliders and colours (0195), drawn in a real DOM (happy-dom). Run in its own process by
 * `choices-gaps.test.ts`. It prints one JSON line with what it saw.
 */
import { join } from 'node:path';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
const names = ['document', 'HTMLElement', 'Element', 'Node', 'Comment', 'CustomEvent', 'Event', 'customElements', 'getComputedStyle', 'matchMedia', 'navigator', 'requestAnimationFrame', 'ResizeObserver', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLFormElement', 'FormData'] as const;
for (const name of names) Reflect.set(globalThis, name, Reflect.get(window, name));

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
((await import(join(ROOT, 'generated', 'web', 'registered.ts'))) as { registerOwnBlocks: () => void }).registerOwnBlocks();
const { defineRegistered } = await import('../../src/blocks/register.ts');
defineRegistered();

function block(tag: string, attributes: Readonly<Record<string, string>>, parent: Element = document.body): HTMLElement {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

const wait = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 100));
const input = (host: Element): HTMLInputElement => host.querySelector('input') as HTMLInputElement;

// A chosen radio and a ticked box that are off are left out of the form's data.
const form = document.createElement('form');
document.body.append(form);
block('radio', { label: 'Basic', name: 'plan', value: 'b', checked: 'true', disabled: 'true', reason: 'Not yet' }, form);
block('checkbox', { label: 'News', name: 'news', checked: 'true', disabled: 'true', reason: 'Not yet' }, form);
block('checkbox', { label: 'Terms', name: 'terms', checked: 'true' }, form);
// This DOM gathers a form's data and raises no `formdata`, so it is raised here as a browser does.
const gathered = new FormData(form);
form.dispatchEvent(Object.assign(new Event('formdata', { bubbles: true }), { formData: gathered }));
const sent = [...gathered.keys()];

const chip = block('radio', { label: 'Small', name: 'size', look: 'chip' });
const card = block('radio', { label: 'Pro', name: 'tier', look: 'card', controlplace: 'end' });
const star = block('radio', { label: '1 star', name: 'stars', markicon: 'star', labelunseen: 'true', upto: 'true' });
const toggled = block('switch', { label: 'Sound', name: 'sound', checkedwords: 'On', uncheckedwords: 'Off', knob: 'ring' });

const slider = block('slider', { field: 'level', name: 'level', min: '0', max: '100', value: '20', nofill: 'true', bigstep: '10' });
input(slider).dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true, cancelable: true }) as unknown as Event);

const panel = block('colour-area', { value: '#336699', shape: 'strip', label: 'Hue', format: 'rgb' });
const chip2 = block('colour-area', { value: 'javascript:1', shape: 'chip', label: '', badwords: 'Not a colour' });
const system = block('colour-field', { name: 'system', field: 'system', value: 'rgb(51, 102, 153)' });

await wait();

console.log(
  JSON.stringify({
    sent,
    chip: { hidden: input(chip).className.includes('sr-only'), tick: chip.querySelector('[data-ir-picktick]') !== null },
    card: { drawn: !input(card).className.includes('sr-only') },
    star: { marks: star.querySelectorAll('[data-ir-boxicon] [data-ir-when-mark]').length },
    toggled: { words: [...toggled.querySelectorAll('[data-ir-trackwords]')].map(one => one.textContent), ring: input(toggled).className.includes('ir-switch-ring') },
    slider: { value: input(slider).value, paint: input(slider).style.getPropertyValue('--ir-paint') },
    panel: {
      now: panel.querySelector('[role="slider"]')?.getAttribute('aria-valuetext'),
      controls: panel.querySelectorAll('input, button, select').length,
      bad: chip2.querySelector('[role="alert"]')?.textContent,
      system: system.querySelector('input')?.value,
    },
  }),
);
