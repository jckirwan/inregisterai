/**
 * How fast this machine is, so that a budget in milliseconds means the same on each.
 *
 * A budget is set from figures seen on one machine. The machine that runs the checks is about half as fast, and slowing its
 * processor four times as well put every figure at twice its budget. So a tool that holds a page to a budget in milliseconds
 * asks here first. A fresh page does a fixed piece of work, of script and of style, and `slowedLike` gives how many times to slow
 * this machine so that it stands where the machine the budgets were set on stood.
 */
import { launchBare } from './bare.ts';

/** What the fixed work took, in milliseconds, on the machine the budgets were set on, with nothing slowed. */
export const SET_ON = 106;

/**
 * The work, done once in a page that has done nothing yet: script the browser has not read before, then a page of elements
 * styled from a long stylesheet and styled again from its root. Work done over and over in one page runs warm, and a warm turn
 * said the checks' machine was a third slower when a page's own work was twice as slow there.
 */
const WORK = `(() => {
  const from = performance.now();
  let source = '';
  for (let at = 0; at < 4000; at += 1) source += 'function f' + at + '(a) { const list = [a, ' + at + ', "n' + at + '"]; return { at: list.length + a, name: list.join("-") }; }\\n';
  source += 'let sum = 0; for (let at = 0; at < 4000; at += 1) sum += globalThis["f" + at](at).at; sum';
  const sum = (0, eval)(source);
  let rules = '';
  for (let at = 0; at < 1500; at += 1) rules += '.c' + (at % 60) + ' .d' + (at % 37) + ':not(.e' + at + ') { padding: calc(var(--room, 0px) + ' + (at % 5) + 'px); color: rgb(' + (at % 255) + ' 0 0) }\\n';
  const sheet = document.createElement('style');
  sheet.textContent = rules;
  document.head.append(sheet);
  const host = document.createElement('div');
  for (let at = 0; at < 500; at += 1) {
    let inner = host.appendChild(document.createElement('div'));
    inner.className = 'c' + (at % 60);
    for (let deep = 0; deep < 5; deep += 1) {
      inner = inner.appendChild(document.createElement('span'));
      inner.className = 'd' + ((at + deep) % 37);
      inner.textContent = 'x';
    }
  }
  document.body.append(host);
  let tall = host.offsetHeight;
  for (let at = 1; at < 4; at += 1) {
    document.documentElement.style.setProperty('--room', at + 'px');
    tall += host.offsetHeight;
  }
  return tall + sum < 0 ? 0 : performance.now() - from;
})()`;

/** What the work takes here, in milliseconds: the middle of five pages. */
export async function workTakes(): Promise<number> {
  const browser = await launchBare();
  try {
    const took: number[] = [];
    for (let at = 0; at < 5; at += 1) took.push(await browser.visit<number>({ address: 'about:blank', before: '', read: WORK, settle: 300, slower: 1 }));
    return took.sort((a, b) => a - b)[2] as number;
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
