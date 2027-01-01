/** A column whose width the table sets is still sized by key (0205). */
import { expect, test } from 'bun:test';
import { behaviour } from '../src/behaviours/resize-parts.ts';

test('sizing a column also sizes its col', () => {
  const col = { style: { width: '', setProperty(name: string, value: string) { Object.assign(this, { [name]: value }); } } };
  const head: Record<string, unknown> = { style: { ...col.style }, offsetWidth: 100 };
  const table = { clientWidth: 400, style: { tableLayout: '' }, querySelector: () => col };
  head['closest'] = (selector: string) => (selector === 'table' ? table : head);
  head['parentElement'] = { children: [head] };
  const listeners: Record<string, (event: unknown) => void> = {};
  const element = { closest: () => head, addEventListener: (name: string, on: (event: unknown) => void) => (listeners[name] = on), removeEventListener() {}, style: {}, ownerDocument: {} };
  let asked = 0;
  const control = { setAttribute() {}, getAttribute: () => null, hasAttribute: () => false, removeAttribute() {} };
  const made = behaviour.attach({
    element,
    control: () => control,
    rightToLeft: () => false,
    raise: (_: string, detail: { size: number }) => void (asked = detail.size),
  } as never);
  made.update({});
  listeners['keydown']!({ key: 'ArrowRight', preventDefault() {} });
  made.update({ size: asked });
  expect(col.style.width).toBe(`${asked}%`);
});
