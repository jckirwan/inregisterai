import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { NAMED_SHAPES } from '@inregister/definition';
import type { BlockCard, Call, Definition, Schema } from '@inregister/definition';
import { applyOverlay, check } from '../src/index.ts';
import type { Problem } from '../src/index.ts';
import { SAMPLE, checkPage, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

function call(d: Mutable<Definition>, name: string): Mutable<Call> {
  const found = d.contract.calls[name];
  if (found === undefined) throw new Error(`no call ${name}`);
  return found;
}

/** The shape of one item the backend returns for plans. */
function backendPlan(d: Mutable<Definition>): Mutable<Schema> {
  const item = d.contract.backend.paths['/v2/pricing/plans']?.['get']?.returns.properties?.['items']?.items;
  if (item === undefined) throw new Error('no backend plans');
  return item;
}

describe('contract', () => {
  test('IR674 a call that does not say what it returns, live or not', () => {
    const problems = checkWith(d => {
      delete (call(d, 'team.invite') as { returns?: Schema }).returns;
    });
    expect(codes(problems)).toContain('IR674');
  });

  test('IR675 warns once for an operation the backend says nothing about, and compares nothing with it', () => {
    const problems = checkWith(d => {
      (d.contract.backend.paths['/v2/pricing/plans'] as Record<string, { returns: Schema }>)['get'] = { returns: {} };
      d.contract.calls['plans.again'] = structuredClone(call(d, 'plans.list'));
    });
    expect(codes(problems)).toEqual(['IR675']);
  });

  test('IR601 a call goes to a path the backend does not have', () => {
    const problems = checkWith(d => {
      call(d, 'team.invite').backend.path = '/v2/team/invites';
    });
    expect(codes(problems)).toEqual(['IR601']);
  });

  test('IR613 a path blank that what the call takes does not name', () => {
    const problems = checkWith(d => {
      const invite = call(d, 'team.invite');
      invite.backend.path = '/v2/team/{team}/invitations';
    });
    expect(codes(problems)).toContain('IR613');
  });

  test('IR601 a call uses a method the backend does not have for that path', () => {
    const problems = checkWith(d => {
      call(d, 'team.invite').backend.method = 'PUT';
    });
    expect(codes(problems)).toEqual(['IR601']);
  });

  test('IR602 and IR607 the backend renames a field a screen uses, and the page is named', () => {
    const problems = checkWith(d => {
      const plan = backendPlan(d);
      const { features, ...rest } = plan.properties ?? {};
      plan.properties = features === undefined ? rest : { ...rest, perks: features };
      plan.required = (plan.required ?? []).map(name => (name === 'features' ? 'perks' : name));
    });
    // Three pages use the call: the how-it-works page, the landing page and the pricing page. Each one is named.
    // The landing page shows "pricing-table" three times, so it has three IR607, and the other two pages have one each.
    expect(codes(problems)).toEqual(['IR602', 'IR607', 'IR607', 'IR607', 'IR607', 'IR607']);
    expect(problems[0]?.message).toContain('"how-it-works-page"');
    expect(problems[0]?.message).toContain('"landing-page"');
    expect(problems[0]?.message).toContain('"pricing-page"');
    expect(problems.slice(1).map(problem => problem.where)).toContain('pages/pricing.json: composition[0].slots.main[0].props.plans');
  });

  test('a call that says nothing about what it returns, as a migration drafts it, does not stop the check', () => {
    expect(() =>
      checkWith(d => {
        delete (call(d, 'team.invite') as { returns?: unknown }).returns;
      }),
    ).not.toThrow();
  });

  test('IR602 the backend returns a different type than the call promises', () => {
    const problems = checkWith(d => {
      const ok = d.contract.backend.paths['/v2/signups']?.['post']?.returns.properties?.['ok'];
      if (ok !== undefined) ok.type = 'string';
    });
    expect(codes(problems)).toEqual(['IR602']);
  });

  test('IR603 the call does not send what the backend takes', () => {
    const problems = checkWith(d => {
      const takes = call(d, 'signup.start').takes;
      if (takes !== undefined) takes.required = ['name', 'company'];
    });
    expect(codes(problems)).toEqual(['IR603']);
  });

  test('IR604 a page names a call that does not exist', () => {
    const problems = checkPage([{ use: 'heading', text: { text: { $word: 'plans.choose' } } }], { data: { plans: { call: 'plans.all' } } });
    expect(codes(problems)).toEqual(['IR604']);
    expect(problems[0]?.fix).toContain('"plans.list"');
  });

  test('IR605 an action names a call that does not exist', () => {
    const problems = checkWith(d => {
      const action = d.contract.actions['team.invite'];
      if (action !== undefined) action.call = 'team.add';
    });
    expect(codes(problems)).toEqual(['IR605']);
  });

  test('IR606 a call does not give what the block bound to it expects', () => {
    const problems = checkWith(d => {
      const item = call(d, 'plans.list').returns.properties?.['items']?.items;
      if (item !== undefined) item.required = ['id', 'name'];
    });
    // The pricing page and the how-it-works page both hand the call's result to "pricing-table", and the landing page does it three times.
    // The how-it-works page also hands one plan at a time to "plan-card", which is IR105.
    expect(codes(problems)).toEqual(['IR105', 'IR606', 'IR606', 'IR606', 'IR606', 'IR606']);
    const pricing = problems.find(problem => problem.where.startsWith('pages/pricing.json'));
    expect(pricing?.code).toBe('IR606');
    expect(pricing?.message).toContain('"pricing-page"');
    expect(pricing?.message).toContain('"plans.list"');
  });
});

describe('how shared state is kept', () => {
  const withSession = (change: (slice: { keep?: unknown; shareAcrossTabs?: unknown }) => void): string[] =>
    codes(
      checkWith(d => {
        const slice = d.contract.state['session'];
        if (slice === undefined) throw new Error('no session slice');
        change(slice as { keep?: unknown; shareAcrossTabs?: unknown });
      }),
    );

  test('IR611 a slice kept or shared in a way no target knows is refused', () => {
    expect(
      withSession(slice => {
        slice.keep = 'forever';
        slice.shareAcrossTabs = 'yes';
      }),
    ).toEqual(['IR611', 'IR611']);
  });

  test('a slice kept in the tab and shared across tabs passes', () => {
    expect(
      withSession(slice => {
        slice.keep = 'tab';
        slice.shareAcrossTabs = true;
      }),
    ).toEqual([]);
  });
});

describe('names in shared state', () => {
  test('IR612 a slice name that is not a plain identifier is refused', () => {
    for (const bad of ['a.b.c', 'two words', '1st', 'my-slice', '', 'a_b']) {
      const found = checkWith(d => {
        const slice = d.contract.state['session'];
        if (slice === undefined) throw new Error('no session slice');
        (d.owners['session']?.slices as Record<string, unknown>)[bad] = slice;
      });
      const mine = found.filter(problem => problem.code === 'IR612');
      expect(mine.length).toBe(1);
      expect(mine[0]?.message).toContain(JSON.stringify(bad));
      expect(mine[0]?.fix).toContain('letter');
    }
  });

  test('IR612 a field name that is not a plain identifier is refused', () => {
    const found = checkWith(d => {
      const properties = d.contract.state['session']?.shape.properties as Record<string, unknown> | undefined;
      if (properties === undefined) throw new Error('no session shape');
      properties['b.c'] = { type: 'string' };
    });
    const mine = found.filter(problem => problem.code === 'IR612');
    expect(mine.length).toBe(1);
    expect(mine[0]?.message).toContain('"b.c"');
    expect(mine[0]?.where).toContain('session');
  });

  test('plain names, with digits after the first letter, pass', () => {
    expect(
      codes(
        checkWith(d => {
          const slice = d.contract.state['session'];
          if (slice === undefined) throw new Error('no session slice');
          (d.contract.state as Record<string, unknown>)['stepTwo2'] = slice;
        }),
      ),
    ).toEqual([]);
  });
});

describe('other APIs, headers, fixed values and maps (#85, #86)', () => {
  const cms = { purpose: 'The content service.', base: { $setting: 'cms.url' }, headers: { Authorization: { $secret: 'cms.token', prefix: 'Bearer ' } } };
  const posts = (extra: Record<string, unknown> = {}): Call =>
    ({
      purpose: 'Posts.',
      backend: { method: 'GET', path: '/spaces/{space}/entries', api: 'cms' },
      fixed: { space: { $setting: 'cms.space' }, content_type: 'post' },
      returns: { type: 'object', properties: { items: { type: 'array' } }, required: ['items'] },
      ...extra,
    }) as unknown as Call;
  const withCms = (one: Call, apis: Record<string, unknown> = { cms }): string[] =>
    codes(
      checkWith(d => {
        (d.contract as { apis?: unknown }).apis = apis;
        (d.contract.calls as Record<string, unknown>)['cms.posts'] = one;
      }),
    );

  test('a call to another API needs no backend description, and a fixed value may fill a path blank', () => {
    expect(withCms(posts())).toEqual([]);
  });

  test('IR632 a header typed into the definition, or one that is neither a setting nor a secret', () => {
    expect(withCms(posts({ headers: { Accept: 'application/json' } }))).toEqual(['IR632']);
    expect(withCms(posts({ headers: { Authorization: { $secret: 'cms.token', extra: 1 } } }))).toEqual(['IR632']);
    expect(withCms(posts(), { cms: { ...cms, headers: { 'X-Token': 'abc' } } })).toEqual(['IR632']);
  });

  test('IR633 a call to an API that is not declared, and an API whose address is not a setting', () => {
    expect(withCms(posts(), {})).toEqual(['IR633']);
    expect(withCms(posts(), { cms: { ...cms, base: 'https://cms.example' } })).toEqual(['IR633']);
  });

  test('IR634 a secret as a fixed value, a fixed value that is also taken, and an object that is not a setting', () => {
    expect(withCms(posts({ fixed: { space: 's', token: { $secret: 'cms.token' } } }))).toEqual(['IR634']);
    expect(withCms(posts({ fixed: { space: 's', limit: 3 }, takes: { type: 'object', properties: { limit: { type: 'integer' } } } }))).toEqual(['IR634']);
    expect(withCms(posts({ fixed: { space: 's', where: { a: 1 } } }))).toEqual(['IR634']);
  });

  const named = (backend: Record<string, unknown>, extra: Record<string, unknown> = {}): Call => ({ purpose: 'Posts.', backend: { api: 'cms', ...backend }, takes: { type: 'object', properties: { tag: { type: 'string' } } }, returns: { type: 'object' }, ...extra }) as unknown as Call;

  test('a call that names only its API may be kept and told it changed when it reads, and not when it writes', () => {
    const changes = { returns: { type: 'object', properties: { version: { type: 'integer' } } }, changes: { by: ['tag'], version: 'version' } };
    expect(withCms(named({ reads: true }, changes))).toEqual([]);
    expect(withCms(named({ reads: false }))).toEqual([]);
    expect(withCms(named({ reads: false }, changes))).toEqual(['IR628']);
  });

  const FIELDS = { rev: { type: 'string' }, at: { type: 'number' }, count: { type: 'integer' }, items: { type: 'array' }, counts: { type: 'array', items: { type: 'integer' } }, names: { type: 'array', items: { type: 'string' } }, live: { type: 'boolean' }, meta: { type: 'object', properties: { count: { type: 'integer' } } } };

  test('IR687 the version of the data is a number at the top of what a reading call returns', () => {
    const returns = { type: 'object', properties: FIELDS };
    const says = (version: unknown, more: Record<string, unknown> = {}, reads = true): string[] => withCms(named({ reads }, { returns, changes: { by: ['tag'], version }, ...more }));
    for (const field of ['at', 'count']) expect(says(field)).toEqual([]);
    // A text is not a version, and nor is a list: an answer has one version.
    for (const field of ['rev', 'counts', 'revision', 'items', 'live', 'meta', 'meta.count', 'toString', '', 3, null]) expect(says(field)).toEqual(['IR687']);
    expect(says('count', { returns: {} })).toEqual(['IR687']);
    expect(says('length', { returns: { type: 'array', items: { type: 'object' } } })).toEqual(['IR687']);
    // On a call that writes, the whole of "changes" is refused, once.
    expect(says('count', {}, false)).toEqual(['IR628']);
  });

  test('IR689 a call the backend can signal says where its version is, and is told what to write', () => {
    const problemOf = (returns: unknown): Problem | undefined => {
      const problems = checkWith(d => {
        (d.contract as { apis?: unknown }).apis = { cms };
        (d.contract.calls as Record<string, unknown>)['cms.posts'] = named({ reads: true }, { returns, changes: { by: ['tag'] } });
      });
      expect(codes(problems)).toEqual(['IR689']);
      return problems[0];
    };
    const has = problemOf({ type: 'object', properties: FIELDS });
    expect(has?.where).toBe('contract/calls.json: cms.posts.changes');
    expect(has?.fix).toContain('write "changes": { "by": ["tag"], "version": "at" }');
    expect(has?.fix).toContain('POST /changed');
    expect(problemOf({ type: 'object', properties: { items: { type: 'array' } } })?.fix).toContain('Add "version": "integer" at the top of "returns"');
    // A list has no top to put it at.
    expect(problemOf({ type: 'array', items: { type: 'object' } })?.fix).toContain('Have the call return an object');
    expect(withCms(named({ reads: false }, { changes: { by: ['tag'] } }))).toEqual(['IR628']);
  });

  test('IR688 an action that makes old a call the backend signals says which versions its writing call made', () => {
    const calls = {
      'cms.posts': named({ reads: true }, { returns: { type: 'object', properties: { count: { type: 'integer' } } }, changes: { by: ['tag'], version: 'count' } }),
      'cms.plain': named({ reads: true }),
      'cms.add': named({ reads: false }, { returns: { type: 'object', properties: FIELDS } }),
      'cms.drop': named({ reads: false }),
    };
    const found = (more: Record<string, unknown>): Problem[] =>
      checkWith(d => {
        (d.contract as { apis?: unknown }).apis = { cms };
        Object.assign(d.contract.calls, structuredClone(calls));
        // An action is held by its owner and in the contract's one list, as when a definition is read.
        for (const held of [d.owners['team']?.actions, d.contract.actions]) (held as Record<string, unknown>)['team.post'] = { purpose: 'Adds a post.', call: 'cms.add', invalidates: ['cms.posts'], version: 'count', ...more };
      });
    const says = (more: Record<string, unknown>): string[] => codes(found(more));
    // One number, or a list of them.
    for (const version of ['at', 'count', 'counts']) expect(says({ version })).toEqual([]);
    for (const version of [undefined, 'rev', 'names', 'revision', 'items', 'meta', 'meta.count', 'toString', '', 3, null]) expect(says({ version })).toEqual(['IR688']);
    expect(says({ invalidates: ['cms.plain', 'cms.posts'] })).toEqual([]);
    expect(says({ invalidates: ['cms.plain', 'cms.posts'], version: undefined })).toEqual(['IR688']);
    for (const more of [{ invalidates: ['cms.plain'] }, { invalidates: [] }, { invalidates: undefined }, { call: undefined }, { call: 'cms.posts' }]) expect(says(more)).toEqual(['IR688']);
    // None is asked of an action that makes no version, or of one that makes old only what is never signalled.
    for (const more of [{ invalidates: ['cms.plain'] }, { invalidates: undefined }, { call: undefined }, { call: 'cms.posts' }]) expect(says({ ...more, version: undefined })).toEqual([]);
    // A call that is not there is said once, by its own rule.
    for (const version of ['count', undefined]) expect(says({ call: 'cms.gone', version })).toEqual(['IR605']);
    const [missing] = found({ call: 'cms.drop', version: undefined });
    expect([missing?.message, missing?.where]).toEqual(['The action "team.post" makes "cms.posts" out of date, which the backend also signals, but does not say which version its change made. A page would ask twice for one change.', 'state/team.json: team.post.version']);
    expect(missing?.fix).toContain('Add "version": "integer" (or ["integer"] for several entries) at the top of what "cms.drop" returns');
    const [problem] = found({ invalidates: ['cms.plain'] });
    expect(problem?.message).toBe('The action "team.post" says which version its change made, but the backend signals no call in its "invalidates", so there is nothing to compare it with.');
    expect(problem?.fix).toContain('"cms.plain"');
  });

  test('IR690 a file goes only to the top of what a writing call takes', () => {
    const file: Schema = { type: 'file' };
    const group = (properties: Record<string, Schema>): Schema => ({ type: 'object', properties });
    const withCall = (backend: Call['backend'], takes: Schema, returns: Schema = { type: 'object' }): string[] =>
      codes(checkWith(d => {
        (d.contract as { apis?: unknown }).apis = { cms };
        Object.assign(d.contract.calls, { 'cms.send': { purpose: 'Sends.', backend, takes, returns } });
      }));
    const post = { method: 'POST', path: '/send', api: 'cms' } as const;
    expect(withCall(post, group({ cv: file, more: { type: 'array', items: file } }))).toEqual([]);
    expect(withCall({ api: 'cms', reads: false }, group({ cv: file }))).toEqual([]);
    expect(withCall(post, group({ inner: group({ cv: file }) }))).toEqual(['IR690']);
    expect(withCall(post, group({}), group({ cv: file }))).toEqual(['IR690']);
    expect(withCall({ api: 'cms', reads: true }, group({ cv: file }))).toEqual(['IR690']);
    for (const method of ['GET', 'DELETE'] as const) expect(withCall({ ...post, method }, group({ cv: file }))).toEqual(['IR690']);
    expect(withCall({ ...post, path: '/send/{cv}' }, { ...group({ cv: file }), required: ['cv'] })).toEqual(['IR690']);
  });

  test("a call that names only its API and writes cannot use the site's own token", () => {
    const held = { cms: { ...cms, headers: {}, session: { source: 'site-token', token: { $secret: 'cms.token' } } } };
    expect(withCms(named({ reads: true }), held)).toEqual([]);
    expect(withCms(named({ reads: false }), held)).toEqual(['IR656']);
  });

  test('IR673 a method or a path beside "reads", and IR184 a "reads" that is not yes or no', () => {
    expect(withCms(named({ method: 'GET', path: '/posts', reads: true }))).toEqual(['IR673']);
    expect(withCms(named({ reads: 'yes' }))).toEqual(['IR184']);
    expect(withCms(named({ path: '/posts', reads: true }))).toEqual(['IR184']);
    expect(withCms(named({}))).toEqual(['IR184']);
  });

  const plansShape = (d: Mutable<Definition>): Schema => call(d, 'plans.list').returns as Schema;
  const withMap = (change: (d: Mutable<Definition>) => { from: string; shape: Schema }): ReturnType<typeof checkWith> =>
    checkWith(d => {
      const map = change(d);
      (d.contract as { maps?: unknown }).maps = { 'plans.cards': { purpose: 'x', ...map } };
      const pricing = d.entries['pricing-page'] as { data?: Record<string, { call: string; map?: string }> };
      if (pricing.data?.['plans'] !== undefined) pricing.data['plans'].map = 'plans.cards';
    });

  test('a page that turns its data with a map is checked against what the map gives', () => {
    expect(codes(withMap(d => ({ from: 'plans.list', shape: plansShape(d) })))).toEqual([]);
    const problems = withMap(() => ({ from: 'plans.list', shape: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } } }, required: ['items'] } }));
    expect(codes(problems)).toEqual(['IR606']);
    expect(problems[0]?.message).toContain('the map "plans.cards"');
  });

  test('IR635 a map that is for another call, or one the page names that does not exist', () => {
    expect(codes(withMap(d => ({ from: 'team.list', shape: plansShape(d) })))).toEqual(['IR635']);
    const problems = checkWith(d => {
      const pricing = d.entries['pricing-page'] as { data?: Record<string, { call: string; map?: string }> };
      if (pricing.data?.['plans'] !== undefined) pricing.data['plans'].map = 'plans.cards';
    });
    expect(codes(problems)).toEqual(['IR635']);
  });
});

describe('named shapes in what a map or a call gives (#133)', () => {
  const spelledOut = (name: string): unknown => structuredClone(NAMED_SHAPES[name]);
  /** The sample with a content service, a call for an article, a map that turns it, and a page that draws it. */
  const withArticle = (returns: unknown, gives: unknown, value = '@data.article'): Problem[] =>
    check(
      applyOverlay(
        SAMPLE,
        {
          contract: {
            apis: { cms: { purpose: 'The content service.', base: { $setting: 'cms.url' } } },
            calls: { 'cms.article': { purpose: 'One article.', backend: { method: 'GET', path: '/article', api: 'cms' }, returns } as unknown as Call },
            maps: { 'article.body': { purpose: 'Turns an article into rich text.', from: 'cms.article', shape: gives as Schema } },
          },
          entries: [
            {
              name: 'article-page',
              level: 'page',
              kind: 'composition',
              route: '/article',
              purpose: 'Shows one article.',
              data: { article: { call: 'cms.article', map: 'article.body' }, raw: { call: 'cms.article' } },
              composition: [{ 'page-shell': { main: [{ 'rich-text': { value } }] } }],
            } as unknown as BlockCard,
          ],
        },
        'test.json',
      ),
    );

  test('a map that gives "rich-text" passes, as the tree spelled out does', () => {
    expect(codes(withArticle({ body: 'object' }, 'rich-text'))).toEqual([]);
    expect(codes(withArticle({ body: 'object' }, spelledOut('rich-text')))).toEqual([]);
  });

  test('a call that returns "rich-text" can feed the block with no map, as the tree spelled out can', () => {
    expect(codes(withArticle({ body: 'rich-text' }, 'rich-text', '@data.raw.body'))).toEqual([]);
    expect(codes(withArticle({ body: spelledOut('rich-text') }, 'rich-text', '@data.raw.body'))).toEqual([]);
  });

  test('a named shape that does not fit is refused with the same words as the tree spelled out', () => {
    const named = withArticle({ body: 'object' }, 'picture');
    expect(codes(named)).toEqual(['IR606']);
    expect(named).toEqual(withArticle({ body: 'object' }, spelledOut('picture')));
    const fromCall = withArticle({ body: 'picture' }, 'rich-text', '@data.raw.body');
    expect(codes(fromCall)).toEqual(['IR606']);
    expect(fromCall).toEqual(withArticle({ body: spelledOut('picture') }, 'rich-text', '@data.raw.body'));
  });

  test('IR100 a name the product has no shape for, in a map or a call', () => {
    const map = withArticle({ body: 'object' }, 'rich-txt');
    expect(codes(map)).toEqual(['IR100']);
    expect(map[0]?.message).toContain('"rich-txt" is not a shape');
    expect(map[0]?.message).toContain('a named shape (rich-text, picture)');
    expect(codes(withArticle({ body: 'richtext' }, 'rich-text'))).toEqual(['IR100']);
  });
});

describe('fields kept in the address (0073)', () => {
  type Loose = Record<string, unknown>;
  const found = (address: unknown, change: (slice: Loose) => void = () => undefined, sets?: Loose): string[] =>
    codes(
      checkWith(d => {
        // A slice and an action of their own: the sample's pages hand a call's answer to "session.choosePlan".
        const slice = { purpose: 'Test.', initial: { chosenPlan: '' }, shape: { type: 'object', properties: { chosenPlan: { type: 'string' }, on: { type: 'boolean' }, many: { type: 'array', items: { type: 'string' } }, deep: { type: 'object' }, sizes: { type: 'array', items: { type: 'number' } } } }, address } as unknown as Loose;
        const action = { purpose: 'Test.', sets: sets ?? {} };
        change(slice);
        (d.contract.state as unknown as Loose)['picked'] = slice;
        (d.contract.actions as unknown as Loose)['picked.set'] = action;
        (d.owners as unknown as Loose)['picked'] = { name: 'picked', file: 'state/picked.json', purpose: 'Test.', slices: { picked: slice }, actions: { 'picked.set': action }, extra: [] };
        (d.entries['pricing-page'] as unknown as Loose)['address'] = ['picked'];
      }),
    );

  test('words, yes or no and lists of words pass', () => {
    expect(found({ chosenPlan: 'plan', on: { name: 'on', yes: 'y', no: 'n' }, many: 'many' })).toEqual([]);
  });

  test('IR658 what cannot be written is refused', () => {
    for (const bad of ['plan', { missing: 'm' }, { deep: 'd' }, { sizes: 's' }, { chosenPlan: 'two words' }, { chosenPlan: { name: 'p', yes: '1' } }, { on: { name: 'on', yes: 'x', no: 'x' } }, { on: { name: 'on', off: '0' } }, { chosenPlan: 7 }]) {
      expect({ bad, codes: found(bad) }).toEqual({ bad, codes: ['IR658'] });
    }
  });

  test('IR659 two fields of one slice with one name are refused', () => {
    expect(found({ chosenPlan: 'x', on: 'x' })).toEqual(['IR659']);
  });

  test('IR661 a visitor slice, a secret by its name, and a value from a call never go there', () => {
    expect(found({ chosenPlan: 'plan' }, slice => void (slice['visitor'] = true))).toContain('IR661');
    for (const name of ['token', 'userPassword', 'api_key', 'client.secret', 'otp', 'pwd', 'one-time-code']) expect({ name, codes: found({ chosenPlan: name }) }).toEqual({ name, codes: ['IR661'] });
    for (const name of ['secretary', 'postcode', 'pinned', 'tokenised']) expect({ name, codes: found({ chosenPlan: name }) }).toEqual({ name, codes: [] });
    expect(found({ chosenPlan: 'plan' }, undefined, { 'picked.chosenPlan': { $bind: 'result.id' } })).toContain('IR661');
    expect(found({ chosenPlan: 'plan' }, undefined, { picked: { $bind: 'result.session' } })).toContain('IR661');
    expect(found({ chosenPlan: 'plan' }, undefined, { 'picked.chosenPlan': { $bind: 'args.password' } })).toContain('IR661');
  });
});
