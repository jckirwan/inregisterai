import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createContractLayer } from '../src/contract/layer.ts';
import { ownerHeadTags } from '../src/server/owner-links.ts';

const PLAN: Plan = {
  owners: {
    session: { provides: ['session'], slices: ['session'], hasCode: false, wait: 5000 },
    signup: { provides: ['signup', 'signup.start'], slices: [], hasCode: true, wait: 5000 },
    heavy: { provides: ['heavy'], slices: [], hasCode: true, wait: 5000 },
    plain: { provides: ['plain'], slices: [], hasCode: false, wait: 5000 },
  },
  names: { session: 'session', signup: 'signup', 'signup.start': 'signup', heavy: 'heavy', plain: 'plain' },
  always: ['session'],
  pages: { 'pricing-page': { activates: [], warms: ['signup', 'plain', 'session'] } },
};
const ADDRESSES = { signup: '/owners/signup.js', heavy: '/owners/heavy.js' };

describe('the server writes a modulepreload for each owner a page warms', () => {
  test('only for an owner with code and an address, and not for one that is always active', () => {
    expect(ownerHeadTags(PLAN, ADDRESSES, 'pricing-page')).toBe('<link rel="modulepreload" href="/owners/signup.js">');
    expect(ownerHeadTags(PLAN, ADDRESSES, 'other-page')).toBe('');
    expect(ownerHeadTags(undefined, ADDRESSES, 'pricing-page')).toBe('');
  });
});

/** The smallest page a warm needs: a head to put links in, and the links already there. */
function fakeDocument() {
  const links: { rel: string; href: string; getAttribute(name: string): string | null }[] = [];
  return {
    links,
    document: {
      head: { append: (link: (typeof links)[number]) => links.push(link) },
      createElement: () => {
        const link = { rel: '', href: '', getAttribute: (name: string) => (name === 'href' ? link.href : null) };
        return link;
      },
      querySelectorAll: () => links,
    },
  };
}

describe('warming downloads and never runs', () => {
  let saved: unknown;
  beforeEach(() => {
    saved = (globalThis as { document?: unknown }).document;
  });
  afterEach(() => {
    (globalThis as { document?: unknown }).document = saved;
  });

  function layerWith(ran: string[], idle: (() => void)[]) {
    return createContractLayer({
      state: { session: { purpose: 'x', shape: { type: 'object' }, initial: {} } as unknown as StateSlice },
      // The build holds what the plan names: an owner it does not hold would be absent (#381).
      actions: Object.fromEntries(['signup', 'signup.start', 'heavy', 'plain'].map(name => [name, { purpose: 'x' }])) as never,
      plan: PLAN,
      keepAs: 'warming',
      throwOnDrawing: true,
      modules: { signup: () => (ran.push('signup'), Promise.resolve({})) },
      chunks: ADDRESSES,
      idle: then => idle.push(then),
    });
  }

  test('a page warms its owner at idle with one modulepreload link, and the owner has not run', () => {
    const page = fakeDocument();
    (globalThis as { document?: unknown }).document = page.document;
    const ran: string[] = [];
    const idle: (() => void)[] = [];
    const layer = layerWith(ran, idle);
    layer.enter('pricing-page');
    expect(page.links.length).toBe(0);
    for (const then of idle) then();
    expect(page.links.map(link => [link.rel, link.href])).toEqual([['modulepreload', '/owners/signup.js']]);
    expect(ran).toEqual([]);
    expect(layer.active()).not.toContain('signup');
    layer.close();
  });

  test('a link the server already wrote is not added again', () => {
    const page = fakeDocument();
    page.links.push({ rel: 'modulepreload', href: '/owners/signup.js', getAttribute: () => '/owners/signup.js' });
    (globalThis as { document?: unknown }).document = page.document;
    const idle: (() => void)[] = [];
    const layer = layerWith([], idle);
    layer.enter('pricing-page');
    for (const then of idle) then();
    expect(page.links.length).toBe(1);
    layer.close();
  });

  test('activating after warming loads the code once and adds no second download', async () => {
    const page = fakeDocument();
    (globalThis as { document?: unknown }).document = page.document;
    const ran: string[] = [];
    const idle: (() => void)[] = [];
    const layer = layerWith(ran, idle);
    layer.enter('pricing-page');
    for (const then of idle) then();
    expect(page.links.length).toBe(1);
    await layer.need('signup', 'event');
    expect(ran).toEqual(['signup']);
    expect(layer.active()).toContain('signup');
    // The owner loads from the address the warm already fetched, so the page asks for nothing more.
    expect(page.links.length).toBe(1);
    await layer.need('signup', 'event');
    expect(ran).toEqual(['signup']);
    layer.close();
  });
});
