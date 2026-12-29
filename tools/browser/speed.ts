/**
 * How fast this machine is, so that a budget in milliseconds means the same on each.
 *
 * A budget is set from figures seen on one machine. The machine that runs the checks is about half as fast, and slowing its
 * processor four times as well put every figure at twice its budget. So a tool that holds a page to a budget in milliseconds
 * asks here first. The browser does a fixed piece of work, of script and of style, and `slowedLike` gives how many times to slow
 * this machine so that it stands where the machine the budgets were set on stood.
 */
import { launchBare } from './bare.ts';

/** What the fixed work took, in milliseconds, on the machine the budgets were set on, with nothing slowed. */
export const SET_ON = 29.7;

/** The work: objects made and counted, then a page of elements styled again and again from its root. The least of some turns. */
const WORK = `(() => {
  const turn = () => {
    const from = performance.now();
    const made = [];
    for (let at = 0; at < 200000; at += 1) made.push({ at, name: 'n' + (at % 97) });
    const counted = new Map();
    for (const one of made) counted.set(one.name, (counted.get(one.name) ?? 0) + one.at);
    const host = document.createElement('div');
    for (let at = 0; at < 2500; at += 1) {
      const item = document.createElement('span');
      item.className = 'c' + (at % 20);
      item.textContent = 'x';
      host.append(item);
    }
    document.body.append(host);
    let tall = 0;
    for (let at = 0; at < 12; at += 1) {
      host.style.setProperty('--room', at + 'px');
      tall += host.offsetHeight;
    }
    host.remove();
    return tall < 0 ? 0 : performance.now() - from;
  };
  const turns = [];
  for (let at = 0; at < 9; at += 1) turns.push(turn());
  return Math.min(...turns);
})()`;

/** What the fixed work takes here, in milliseconds. */
export async function workTakes(): Promise<number> {
  const browser = await launchBare();
  try {
    return await browser.visit<number>({ address: 'about:blank', before: '', read: WORK, settle: 500, slower: 1 });
  } finally {
    await browser.close();
  }
}

/**
 * How many times to slow this machine, for `times` on the machine the budgets were set on. Never under 1: a browser cannot be
 * made quicker, so a machine slower than that is left as it is, and its figures say so.
 */
export function slowedLike(times: number, took: number): number {
  return Math.max(1, Math.round(((times * SET_ON) / took) * 100) / 100);
}
