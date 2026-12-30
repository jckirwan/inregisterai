import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { judge, LIMITS } from './report.ts';
import type { Budget, Seen } from './report.ts';

const clean: Seen = { records: 5, added: 1, removed: 1, written: 4, touched: ['ui'], outside: [], putBack: [], lostOutside: [], layoutShift: 0, longTasks: 0, longTaskMs: 0, unreported: [], moved: [], drawnTwice: [] };
const budget: Budget = { maxRecords: [8, 'x'], maxAdded: [2, 'x'], layoutShift: [0, 'x'], longTasks: [0, 'x'] };

describe('judging the cost of one change', () => {
  test('a change inside the reader, within budget, holds', () => {
    expect(judge(clean, budget, ['ui'])).toEqual([]);
  });

  test('a record outside the readers fails, and names it', () => {
    const broken = judge({ ...clean, outside: ['attributes class on ir-text'] }, budget, ['ui']);
    expect(broken[0]).toContain('touched outside ui: attributes class on ir-text');
  });

  test('a part that does not read the key fails even when its records were allowed', () => {
    expect(judge({ ...clean, touched: ['ui', 'tabs'] }, budget, ['ui']).join()).toContain('do not read the key: tabs');
  });

  test('a node taken out and put back fails: that is a redraw, not an update', () => {
    expect(judge({ ...clean, putBack: ['ir-stack'] }, budget, ['ui']).join()).toContain('taken out and put back');
  });

  test('an element outside the readers that was replaced fails', () => {
    expect(judge({ ...clean, lostOutside: ['ir-heading'] }, budget, ['ui']).join()).toContain('outside the readers were replaced');
  });

  test('over budget fails with the limit and its reason', () => {
    const broken = judge({ ...clean, layoutShift: 0.01, longTasks: 1 }, { layoutShift: [0, 'nothing may move'], longTasks: [0, 'no stall'] }, ['ui']);
    expect(broken).toHaveLength(2);
    expect(broken[0]).toContain('layoutShift 0.01 is over its budget of 0 (nothing may move)');
  });

  test('what was not seen fails, and is not taken for a 0', () => {
    expect(judge({ ...clean, unreported: ['longtask', 'layout-shift'] }, budget, ['ui'])).toEqual(['layoutShift was not measured, so its budget of 0 is not held', 'longTasks was not measured, so its budget of 0 is not held']);
    expect(judge(clean, { changeMs: [4, 'x'] }, ['ui'])).toEqual(['changeMs was not measured, so its budget of 4 is not held']);
    expect(judge({ ...clean, changeMs: 0 }, { changeMs: [4, 'x'] }, ['ui'])).toEqual([]);
    expect(judge({ ...clean, records: 0, touched: [] }, budget, ['ui'])).toEqual(['nothing changed in ui, so the change was not seen']);
    expect(judge({ ...clean, records: 0, touched: [] }, budget, [])).toEqual([]);
  });

  test('first paint: a node drawn twice and a part that moved fail', () => {
    const broken = judge({ ...clean, drawnTwice: ['ir-text'], moved: ['word'] }, budget, ['ui']);
    expect(broken.join()).toContain('drawn twice: ir-text');
    expect(broken.join()).toContain('moved after first shown: word');
  });
});

describe('the budgets file', () => {
  const file = JSON.parse(readFileSync(join(import.meta.dir, 'budgets.json'), 'utf8')) as { steps: Record<string, Record<string, unknown>>; firstPaint: Record<string, unknown> };

  test('every limit is a number and a one-line reason', () => {
    for (const [where, budget] of [...Object.entries(file.steps), ['firstPaint', file.firstPaint] as const]) {
      for (const [name, limit] of Object.entries(budget)) {
        expect(LIMITS as readonly string[], `${where} ${name}`).toContain(name);
        const [value, reason] = limit as [unknown, unknown];
        expect(typeof value, `${where} ${name}`).toBe('number');
        expect(typeof reason === 'string' && reason.length > 0 && !reason.includes('\n'), `${where} ${name} needs a reason`).toBe(true);
      }
    }
  });

  test('every change the gate makes has a budget with a long-task limit', () => {
    for (const [name, budget] of Object.entries(file.steps)) expect(budget['longTasks'], name).toBeDefined();
  });
});
