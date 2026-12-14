import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { ownerOfName, planOf, sliceOfPath } from '@inregister/definition';
import { SAMPLE, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import { codePathProblem, relativeImports, unservedImports } from '../src/owners.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

describe('the sample is moved to owners', () => {
  test('five owners, each name starting with its owner, and no old central files', () => {
    expect(Object.keys(SAMPLE.owners).sort()).toEqual(['atoms', 'session', 'signup', 'team', 'trial']);
    expect(Object.values(SAMPLE.owners).some(owner => owner.legacy === true)).toBe(false);
    expect(Object.keys(SAMPLE.contract.actions).sort()).toContain('session.choosePlan');
    expect(Object.keys(SAMPLE.contract.actions).sort()).toContain('trial.tryBrand');
  });

  test('the plan says who provides each name, and what is always active', () => {
    const plan = planOf(SAMPLE);
    expect(plan.names['session.choosePlan']).toBe('session');
    expect(plan.names['atoms']).toBe('atoms');
    expect(plan.always).toEqual(['session']);
    expect(plan.owners['atoms']?.wait).toBe(5000);
    expect(ownerOfName(plan.names, 'session.chosenPlan')).toBe('session');
    expect(ownerOfName(plan.names, 'basket.items')).toBeUndefined();
  });

  test('a state path starts in the longest slice that matches', () => {
    const slices = { cart: 1, 'cart.draft': 2 };
    expect(sliceOfPath(slices, 'cart.draft.title')).toEqual({ slice: 'cart.draft', rest: ['title'] });
    expect(sliceOfPath(slices, 'cart.count')).toEqual({ slice: 'cart', rest: ['count'] });
    expect(sliceOfPath(slices, 'basket.count')).toBeUndefined();
  });
});

describe('owners and the check', () => {
  test('a slice named the owner and a slice named owner.name are both fine', () => {
    const found = checkWith(d => {
      const owner = d.owners['atoms'];
      if (owner === undefined) throw new Error('no atoms owner');
      (owner.slices as Record<string, unknown>)['atoms.draft'] = { purpose: 'A draft.', shape: { type: 'object', properties: { text: { type: 'string' } } }, initial: { text: '' } };
    });
    expect(codes(found)).toEqual([]);
  });

  test('IR626 a slice that is also another slice\'s field is refused', () => {
    const found = checkWith(d => {
      const owner = d.owners['atoms'];
      if (owner === undefined) throw new Error('no atoms owner');
      (owner.slices as Record<string, unknown>)['atoms.sent'] = { purpose: 'Clashes.', shape: { type: 'object', properties: {} }, initial: {} };
    });
    expect(codes(found)).toEqual(['IR626']);
  });

  test('IR615 a page that warms a name nobody declares is refused, and the fix lists the closest', () => {
    const found = checkWith(d => {
      const page = d.entries['pricing-page'];
      if (page === undefined) throw new Error('no pricing page');
      (page as { warms?: string[] }).warms = ['signup.strat'];
    });
    expect(codes(found)).toEqual(['IR615']);
    expect(found[0]?.fix).toContain('signup.start');
  });

  test('a page may activate by the name of a slice, a field of one, or an action', () => {
    const found = checkWith(d => {
      const page = d.entries['pricing-page'];
      if (page === undefined) throw new Error('no pricing page');
      (page as { activates?: string[] }).activates = ['session', 'atoms.sent'];
    });
    expect(codes(found)).toEqual([]);
  });

  test('IR617 the tiers file names a tier that is not always', () => {
    const found = checkWith(d => {
      (d as { tiers: unknown }).tiers = { present: true, raw: { always: ['session'], eager: ['atoms'] }, always: ['session'] };
    });
    expect(codes(found)).toEqual(['IR617']);
  });

  test('IR627 a run action may not itself run another', () => {
    const found = checkWith(d => {
      (d.owners['team']?.actions as Record<string, unknown>)['team.second'] = { purpose: 'Second.', runs: [{ action: 'signup.start' }] };
      (d.owners['signup']?.actions as Record<string, unknown>)['signup.start'] = { purpose: 'Starts.', call: 'signup.start', runs: [{ action: 'atoms.send' }] };
    });
    expect(codes(found)).toEqual(['IR627']);
  });

  test('an action may run another owner\'s action that runs nothing', () => {
    const found = checkWith(d => {
      (d.owners['team']?.actions as Record<string, unknown>)['team.second'] = { purpose: 'Second.', runs: [{ action: 'signup.start' }] };
    });
    expect(codes(found)).toEqual([]);
  });
});

describe('IR630: an owner code path stays inside', () => {
  test.each([
    ['/etc/hosts', 'absolute'],
    ['../outside.ts', 'climbs'],
    ['a/../../b.ts', 'climbs'],
    ['C:\\x.ts', 'absolute'],
    ['signup.json', 'not a .js'],
  ])('%s is refused', path => {
    expect(codePathProblem(path)).toBeDefined();
  });
  test('a script beside or below the owner file is fine', () => {
    for (const path of ['signup.ts', 'code/signup.tsx', 'a.mjs']) expect(codePathProblem(path)).toBeUndefined();
  });
});

describe('IR631: an owner code file imports nothing relative', () => {
  test.each([
    ["import { a } from './a.ts';", ['./a.ts']],
    ["import './side.js';", ['./side.js']],
    ["export * from '../up';", ['../up']],
    ["const m = await import('./lazy.js');", ['./lazy.js']],
    ['import {\n  a,\n  b,\n} from "./multi";', ['./multi']],
  ])('%s is found', (text, found) => {
    expect(relativeImports(text)).toEqual(found);
  });

  test.each([
    ["import { a } from '/srv/app/a.js';", ['/srv/app/a.js']],
    ["import 'C:/app/side.js';", ['C:/app/side.js']],
    ["export * from 'file:///app/up.js';", ['file:///app/up.js']],
    ["const m = await import('/abs/lazy.js');", ['/abs/lazy.js']],
    ['const m = await import(`./tpl.js`);', ['./tpl.js']],
    ["const m = require('../up.cjs');", ['../up.cjs']],
  ])('%s is found as a file (#94)', (text, found) => {
    expect(unservedImports(text)).toEqual({ files: found, unread: [] });
  });

  test.each([
    ['const m = await import(name);', ['import(name)']],
    ['const m = await import(`./parts/${name}.js`);', ['import(`./parts/${name}.js`)']],
    ["const m = await import('./a' + suffix);", ["import('./a' + suffix)"]],
    ['const m = require(where);', ['require(where)']],
  ])('%s cannot be read, and is refused (#94)', (text, unread) => {
    expect(unservedImports(text).unread).toEqual(unread);
  });

  test('import.meta, a method called require, and a package by name are fine', () => {
    expect(unservedImports("const u = import.meta.url;\nconst r = loader.require(x);\nconst z = await import('zod');\nimport w from 'https://cdn.example/w.js';")).toEqual({ files: [], unread: [] });
  });

  test('an owner that imports by a name worked out when it runs is refused with IR631', () => {
    const found = checkWith(d => {
      (d as { ownerSources: Record<string, Record<string, string>> }).ownerSources = { signup: { web: 'export const load = (name) => import(name);' } };
    });
    expect(codes(found)).toEqual(['IR631']);
    expect(found[0]?.message).toContain('import(name)');
  });

  test('packages, type imports and comments are fine', () => {
    expect(relativeImports("import { x } from 'zod';\nimport type { T } from './types.ts';\n// import a from './a';\n/* import('./b') */\nconst s = 'from ./c';")).toEqual([]);
  });

  test('the sample passes, and an owner that imports a file is refused with the file named', () => {
    expect(codes(checkWith(() => {}))).toEqual([]);
    const found = checkWith(d => {
      (d as { ownerSources: Record<string, Record<string, string>> }).ownerSources = { signup: { web: "import { h } from './helper.ts';" } };
    });
    expect(codes(found)).toEqual(['IR631']);
    expect(found[0]?.message).toContain('./helper.ts');
  });
});
