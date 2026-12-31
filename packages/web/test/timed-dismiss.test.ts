import { describe, expect, test } from 'bun:test';
import { behaviour } from '../src/behaviours/timed-dismiss.ts';

/** How long a note stays, by a named step, and that a changed note can be read again (0187). The brand's time here is 40ms. */
function note() {
  const said: string[] = [];
  const element = Object.assign(new EventTarget(), { ownerDocument: { activeElement: null }, getRootNode: () => ({ activeElement: null }), contains: () => false, matches: () => false, querySelector: () => null });
  const instance = behaviour.attach({ element, time: () => 40, raise: (event: string) => said.push(event) } as never);
  return { said, update: (reads: Record<string, unknown>) => instance.update({ active: true, ...reads }), end: () => instance.detach() };
}
const wait = (ms: number) => Bun.sleep(ms);

describe('timed-dismiss', () => {
  test('left out, it goes after the brand time', async () => {
    const one = note();
    one.update({});
    await wait(70);
    expect(one.said).toEqual(['dismiss']);
  });
  test('long is twice the brand time', async () => {
    const one = note();
    one.update({ stay: 'long' });
    await wait(50);
    expect(one.said).toEqual([]);
    await wait(60);
    expect(one.said).toEqual(['dismiss']);
  });
  test('until-closed never goes by itself', async () => {
    const one = note();
    one.update({ stay: 'until-closed' });
    await wait(70);
    expect(one.said).toEqual([]);
    one.end();
  });
  test('when what is read changes, the time begins again, and the same words do not restart it', async () => {
    const one = note();
    one.update({ of: 'Saving' });
    await wait(25);
    one.update({ of: 'Saved' });
    await wait(25);
    expect(one.said).toEqual([]);
    one.update({ of: 'Saved' });
    await wait(35);
    expect(one.said).toEqual(['dismiss']);
  });
  test('a note that has gone comes back to its time when it changes', async () => {
    const one = note();
    one.update({ of: 'Saving' });
    await wait(70);
    one.update({ of: 'Saved' });
    await wait(70);
    expect(one.said).toEqual(['dismiss', 'dismiss']);
  });
  test('paused holds the time, and it goes on from there', async () => {
    const one = note();
    one.update({ paused: true });
    await wait(70);
    expect(one.said).toEqual([]);
    one.update({ paused: false });
    await wait(70);
    expect(one.said).toEqual(['dismiss']);
    one.update({ paused: false });
    await wait(20);
    expect(one.said).toEqual(['dismiss']);
  });
  test('counted, it says the time left as it begins and at the end', async () => {
    const one = note();
    one.update({ counted: true });
    expect(one.said).toEqual(['tick']);
    await wait(70);
    expect(one.said).toEqual(['tick', 'tick', 'dismiss']);
  });
});
