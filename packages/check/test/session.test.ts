import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { Api, Call, PageCard } from '@inregister/definition';
import { exportsOf, looksLikeToken } from '../src/session.ts';
import { WHOLE_CHECK_LIMIT, checkWith, codes } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const SESSION_CODES = /^IR6(4\d|5[0-25-7])$/;

const account: Api = { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } };
const me: Call = { purpose: "The visitor's profile.", backend: { method: 'GET', path: '/me', api: 'account' }, returns: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } };

function page(extra: Partial<Omit<PageCard, 'file'>>): PageCard {
  return {
    name: 'account-page',
    level: 'page',
    kind: 'composition',
    route: '/demo/account',
    purpose: "The visitor's account.",
    composition: [{ use: 'heading', props: { rank: 1, text: { $word: 'team.seats.side.title' } } }],
    file: 'pages/account.json',
    ...extra,
  } as PageCard;
}

/** The session codes only: other areas are not this file's business. */
function sessionCodes(change: Parameters<typeof checkWith>[0]): string[] {
  return codes(checkWith(change)).filter(code => SESSION_CODES.test(code));
}

const PROVIDER_CODE = "export async function token(session) { return session; }\nexport async function refresh(session) { return undefined; }\nexport async function signOut(session) {}\n";

describe('the signed-in visitor in the definition (0060)', () => {
  test('a public site with no session source says nothing new', () => {
    expect(sessionCodes(() => undefined)).toEqual([]);
  });

  test('IR640 an unknown source, a session that is not an object, and a field a session may not have', () => {
    expect(sessionCodes(d => void (d.contract.apis = { cms: { ...account, session: { source: 'api-key' } } as unknown as Api }))).toEqual(['IR640']);
    expect(sessionCodes(d => void (d.contract.apis = { cms: { ...account, session: 'site-token' } as unknown as Api }))).toEqual(['IR640']);
    expect(sessionCodes(d => void (d.contract.apis = { cms: { ...account, session: { source: 'none', cookie: 'sid' } } as unknown as Api }))).toEqual(['IR640']);
  });

  test('IR641 a token typed in, as a session token or anywhere a value is written', () => {
    expect(sessionCodes(d => void (d.contract.apis = { cms: { ...account, session: { source: 'site-token', token: 'abc' } } as unknown as Api }))).toEqual(['IR641']);
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl';
    expect(
      sessionCodes(d => {
        const call = d.contract.calls['plans.list'] as Mutable<Call>;
        call.fixed = { auth: jwt };
      }),
    ).toEqual(['IR641']);
  });

  test('IR642 a site token with no secret, and a token or provider on a source that does not use it', () => {
    expect(sessionCodes(d => void (d.contract.apis = { cms: { ...account, session: { source: 'site-token' } } }))).toEqual(['IR642']);
    expect(sessionCodes(d => void (d.contract.apis = { cms: { ...account, session: { source: 'none', token: { $secret: 'cms.token' } } } }))).toEqual(['IR642']);
    expect(sessionCodes(d => void (d.contract.apis = { cms: { ...account, session: { source: 'site-token', token: { $secret: 'cms.token' } } } }))).toEqual([]);
  });

  test('IR643 a provider source with no provider, or one not registered', () => {
    expect(sessionCodes(d => void (d.contract.apis = { account: { ...account, session: { source: 'provider' } } }))).toEqual(['IR643']);
    expect(sessionCodes(d => void (d.contract.apis = { account: { ...account, session: { source: 'provider', provider: 'company-id' } } }))).toEqual(['IR643']);
  });

  test('IR644, IR645, IR646 and IR652: what a page needs, and the sign-in step', () => {
    const withAccount = (d: Mutable<Parameters<Parameters<typeof checkWith>[0]>[0]>): void => {
      d.contract.apis = { account };
      d.contract.calls['account.me'] = me as Mutable<Call>;
    };
    expect(
      sessionCodes(d => {
        withAccount(d);
        d.entries['account-page'] = page({ needs: 'paid' as 'signed-in', data: { me: { call: 'account.me' } } }) as Mutable<PageCard>;
      }),
    ).toEqual(['IR644', 'IR648']);
    expect(
      sessionCodes(d => {
        withAccount(d);
        d.entries['account-page'] = page({ needs: 'signed-in', data: { me: { call: 'account.me' } } }) as Mutable<PageCard>;
      }),
    ).toEqual(['IR645']);
    expect(
      sessionCodes(d => {
        withAccount(d);
        (d.manifest as { signIn?: string }).signIn = 'sign-in-page';
        d.entries['account-page'] = page({ needs: 'signed-in', data: { me: { call: 'account.me' } } }) as Mutable<PageCard>;
      }),
    ).toEqual(['IR646']);
    expect(
      sessionCodes(d => {
        withAccount(d);
        (d.manifest as { signIn?: string }).signIn = 'account-page';
        d.entries['account-page'] = page({ needs: 'signed-in', data: { me: { call: 'account.me' } } }) as Mutable<PageCard>;
      }),
    ).toEqual(['IR646']);
    expect(
      sessionCodes(d => {
        d.contract.apis = { cms: { ...account, session: { source: 'site-token', token: { $secret: 'cms.token' } } } };
        d.contract.calls['account.me'] = { ...me, backend: { ...me.backend, api: 'cms' } } as Mutable<Call>;
        (d.manifest as { signIn?: string }).signIn = 'home-page';
        d.entries['account-page'] = page({ needs: 'signed-in', data: { me: { call: 'account.me' } } }) as Mutable<PageCard>;
      }),
    ).toEqual(['IR652']);
  });

  test('a page that needs sign-in, its sign-in step and a visitor call pass', () => {
    expect(
      sessionCodes(d => {
        d.contract.apis = { account };
        d.contract.calls['account.me'] = me as Mutable<Call>;
        (d.manifest as { signIn?: string }).signIn = 'home-page';
        d.entries['account-page'] = page({ needs: 'signed-in', data: { me: { call: 'account.me' } } }) as Mutable<PageCard>;
      }),
    ).toEqual([]);
  });

  test('IR647 a page that needs sign-in reads a call anyone could make, and IR648 a public page reads visitor data', () => {
    expect(
      sessionCodes(d => {
        d.contract.apis = { account };
        (d.manifest as { signIn?: string }).signIn = 'home-page';
        d.entries['account-page'] = page({ needs: 'signed-in', data: { people: { call: 'team.list' } } }) as Mutable<PageCard>;
      }),
    ).toEqual(['IR647']);
    expect(
      sessionCodes(d => {
        d.contract.apis = { account };
        d.contract.calls['account.me'] = me as Mutable<Call>;
        d.entries['account-page'] = page({ data: { me: { call: 'account.me' } } }) as Mutable<PageCard>;
      }),
    ).toEqual(['IR648']);
  });

  test('IR649 a provider card and code held to the fixed shape', () => {
    const card = { name: 'company-id', kind: 'provider' as const, purpose: 'Signs a visitor in.', targets: { server: 'company-id.ts' }, file: 'providers/company-id.json', extra: [] as string[] };
    expect(
      sessionCodes(d => {
        d.providers = { 'company-id': card };
        d.providerSources = { 'company-id': { server: PROVIDER_CODE } };
        d.contract.apis = { account: { ...account, session: { source: 'provider', provider: 'company-id' } } };
      }),
    ).toEqual([]);
    expect(sessionCodes(d => void ((d.providers = { 'company-id': { ...card, targets: { web: 'x.ts' } } }), (d.providerSources = {})))).toEqual(['IR649']);
    expect(sessionCodes(d => void ((d.providers = { 'company-id': { ...card, extra: ['code'] } }), (d.providerSources = { 'company-id': { server: PROVIDER_CODE } })))).toEqual(['IR649']);
    expect(sessionCodes(d => void ((d.providers = { 'company-id': card }), (d.providerSources = {})))).toEqual(['IR649']);
    expect(sessionCodes(d => void ((d.providers = { 'company-id': card }), (d.providerSources = { 'company-id': { server: `${PROVIDER_CODE}export function steal() {}\n` } })))).toEqual(['IR649']);
    expect(sessionCodes(d => void ((d.providers = { 'company-id': card }), (d.providerSources = { 'company-id': { server: 'export async function token() {}\n' } })))).toEqual(['IR649']);
    // Whose a session is may also be said, so the gateway can hash it for the page; nothing else.
    const withSubject = `${PROVIDER_CODE}export async function subject(session: string) { return session; }\n`;
    expect(
      sessionCodes(d => {
        d.providers = { 'company-id': card };
        d.providerSources = { 'company-id': { server: withSubject } };
        d.contract.apis = { account: { ...account, session: { source: 'provider', provider: 'company-id' } } };
      }),
    ).toEqual([]);
  });

  test('IR650 a provider cannot be named visitor, the name the site\'s own adapter has in a session cookie (security review 2)', () => {
    const card = { name: 'visitor', kind: 'provider' as const, purpose: 'Signs a visitor in.', targets: { server: 'visitor.ts' }, file: 'providers/visitor.json', extra: [] as string[] };
    expect(sessionCodes(d => void ((d.providers = { visitor: card }), (d.providerSources = { visitor: { server: PROVIDER_CODE } })))).toEqual(['IR650']);
  });

  test('IR650 the name visitor is kept, and IR651 a visitor mark is yes or no', () => {
    expect(
      sessionCodes(d => {
        const team = d.owners['team'];
        if (team === undefined) throw new Error('no team owner');
        d.owners['visitor'] = { ...team, name: 'visitor', file: 'state/visitor.json', slices: {}, actions: {} };
      }),
    ).toEqual(['IR650']);
    expect(
      sessionCodes(d => {
        const call = d.contract.calls['team.list'] as Mutable<Call>;
        (call as { visitor?: unknown }).visitor = 'yes';
      }),
    ).toEqual(['IR651']);
  });
});

describe('reading tokens and exports', () => {
  test('what reads as a token, and what does not', () => {
    for (const token of ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl', 'Bearer abcdefgh12345', 'sk_live_abcdefgh1234', 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8']) expect(looksLikeToken(token)).toBe(true);
    for (const plain of ['page', 'Bearer ', 'application/json', '-fields.order', 'a-very-long-but-plain-words-only-slug-for-a-post']) expect(looksLikeToken(plain)).toBe(false);
  });

  test('exports read from code', () => {
    expect(exportsOf(PROVIDER_CODE).sort()).toEqual(['refresh', 'signOut', 'token']);
    expect(exportsOf('const a = 1; export { a as token, b };\nexport default 3;').sort()).toEqual(['b', 'default', 'token']);
  });
});

describe('the gateway sends only what it should (security review 1)', () => {
  const cms: Api = { purpose: 'Content.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } };
  const entry: Call = { purpose: 'One entry.', backend: { method: 'GET', path: '/entries', api: 'cms' }, returns: { type: 'object' } };
  const only = (code: string, change: Parameters<typeof checkWith>[0]): string[] => codes(checkWith(change)).filter(found => found === code);

  test('IR655 a header that routes or frames the request is refused on an API, a call or a session', () => {
    for (const header of ['Host', 'content-length', 'Transfer-Encoding', 'Connection', 'Upgrade', 'TE', 'Trailer', 'Keep-Alive', 'Proxy-Authorization', 'Forwarded', 'X-Forwarded-Host', 'X-Real-IP', 'Cookie', 'X-HTTP-Method-Override', 'X-Original-URL', 'X-Rewrite-URL', 'X-Host', 'X-HTTP-Host-Override', 'X-Forwarded', 'Via', 'True-Client-IP', 'X-Client-IP', 'Origin', 'Referer']) {
      expect([header, only('IR655', d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, headers: { [header]: { $setting: 'h' } } } })))]).toEqual([header, ['IR655']]);
    }
    expect(only('IR655', d => void (d.contract.apis = { cms: { ...cms, headers: { Host: { $setting: 'h' } } } }))).toEqual(['IR655']);
    expect(only('IR655', d => void (d.contract.apis = { cms: { ...cms, session: { source: 'site-token', token: { $secret: 'cms.token' }, header: 'Host' } } }))).toEqual(['IR655']);
    expect(only('IR655', d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, headers: { 'X-Api-Version': { $setting: 'v' } } } })))).toEqual([]);
  });

  test('IR656 a call to a site-token API only reads', () => {
    expect(sessionCodes(d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.write': { ...entry, backend: { method: 'POST', path: '/entries', api: 'cms' } } })))).toEqual(['IR656']);
    expect(sessionCodes(d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': entry })))).toEqual([]);
  });

  test('IR657 a setting or a secret named where the gateway does not fill it in', () => {
    const misplaced: [string, Parameters<typeof checkWith>[0]][] = [
      ['in what a call takes', d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, takes: { type: 'object', properties: { slug: { type: 'string', default: { $secret: 'cms.token' } } } } } }))],
      ['in a fixed list', d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, fixed: { ids: [{ $setting: 'cms.id' }] } } }))],
      ['in a fixed object', d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, fixed: { filter: { by: { $secret: 'cms.token' } } } } }))],
      ['in the answer', d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, returns: { $setting: 'cms.url' } } }))],
      ['in the backend', d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, backend: { ...entry.backend, version: { $setting: 'cms.version' } } } }))],
      ['in the session', d => void (d.contract.apis = <never>{ cms: { ...cms, session: { ...cms.session, prefix: { $setting: 'cms.prefix' } } } })],
    ];
    for (const [where, change] of misplaced) expect([where, only('IR657', change)]).toEqual([where, ['IR657']]);
    // In the places the gateway does fill in, a reference is fine.
    expect(only('IR657', d => void ((d.contract.apis = { cms: { ...cms, headers: { 'X-Api-Version': { $setting: 'v', prefix: 'v' } } } }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, fixed: { locale: { $setting: 'cms.locale' } }, headers: { Authorization: { $secret: 'cms.token', prefix: 'Bearer ' } } } })))).toEqual([]);
  });

  test('a reference with a stray key is refused in every place the gateway fills in', () => {
    const stray = { $secret: 'cms.token', also: 'x' };
    const refused = (change: Parameters<typeof checkWith>[0]): boolean => codes(checkWith(change)).some(code => /^IR6(3[234]|4[0-2]|57)$/.test(code));
    expect(refused(d => void (d.contract.apis = <never>{ cms: { ...cms, base: { $setting: 'cms.url', also: 'x' } } }))).toBe(true);
    expect(refused(d => void (d.contract.apis = <never>{ cms: { ...cms, session: { source: 'site-token', token: stray } } }))).toBe(true);
    expect(refused(d => void (d.contract.apis = <never>{ cms: { ...cms, headers: { Authorization: stray } } }))).toBe(true);
    expect(refused(d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, headers: { Authorization: stray } } })))).toBe(true);
    expect(refused(d => void ((d.contract.apis = { cms }), (d.contract.calls = <never>{ ...d.contract.calls, 'cms.entry': { ...entry, fixed: { locale: { $setting: 'cms.locale', also: 'x' } } } })))).toBe(true);
  });
});
