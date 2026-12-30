/** What a sign-in recipe is held to with a real provider, in a real browser. */
import type { Browser, BrowserContext, Page } from 'playwright';
import { clientSecretOf } from './provider.ts';
import { createSignIn } from '../../recipes/sign-in-oidc/server/oidc.ts';
import { developmentStore as oidcStore } from '../../recipes/sign-in-oidc/server/store.ts';
import { createServiceProvider } from '../../recipes/sign-in-saml/service-provider.ts';
import { createSessions, developmentStore as samlStore } from '../../recipes/sign-in-saml/sessions.ts';
import { clearSessionCookie, sessionCookie } from '../../packages/gateway/src/index.ts';
import type { Keys } from './keys.ts';
import { signInAt } from './person.ts';
import type { OidcAccount, Person, SamlAccount } from './settings.ts';
import { ADAPTER, startSite } from './site.ts';

export interface Trial {
  readonly browser: Browser;
  readonly port: number;
  readonly site: string;
  readonly entityId: string;
  readonly tls: Keys;
  /** The certificate of a provider on this machine, for the server's own requests to it. */
  readonly providerCertificate?: string;
  readonly say: (line: string) => void;
}

/** Says each thing held, and stops at the first that is not. The words of a failure never hold a value. */
const holds = (say: Trial['say']) => (what: string, held: boolean, otherwise = ''): void => {
  if (!held) throw new Error(`Not held: ${what}.${otherwise === '' ? '' : ` ${otherwise}`}`);
  say(`  held: ${what}`);
};

const ask = (page: Page, path: string, method = 'GET'): Promise<{ status: number; body: Record<string, unknown> }> =>
  page.evaluate(
    async ([to, how]) => {
      const answer = await fetch(to as string, { method: how as string, ...(how === 'POST' ? { headers: { 'content-type': 'application/json' }, body: '{}' } : {}) });
      return { status: answer.status, body: (await answer.json().catch(() => ({}))) as Record<string, unknown> };
    },
    [path, method],
  );
const callOrders = (page: Page): ReturnType<typeof ask> => ask(page, '/ir-gateway/call/orders.list', 'POST');
const signedIn = async (page: Page): Promise<boolean> => (await ask(page, '/ir-gateway/session')).body['signedIn'] === true;

/** Everything the browser holds or was told, and every address it went to. */
async function seenBy(context: BrowserContext, page: Page, answers: readonly string[], addresses: readonly string[]): Promise<string> {
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  return [JSON.stringify(await context.cookies()), stored, ...answers, ...addresses].join('\n');
}

/** Goes to a sign-in, has the person sign in, and waits to be back on the page asked for. */
async function goThrough(page: Page, trial: Trial, start: string, person: Person | undefined, log: readonly string[]): Promise<void> {
  await page.goto(`${trial.site}${start}`);
  await signInAt(page, trial.site, person, trial.say);
  const landed = new URL(page.url());
  if (landed.pathname !== '/orders') throw new Error(`The sign-in ended at ${landed.pathname}${landed.searchParams.has('sign-in') ? ` (${landed.searchParams.get('sign-in')})` : ''}. The recipe said: ${log.at(-1) ?? 'nothing'}`);
}

export async function tryOidc(trial: Trial, account: OidcAccount): Promise<void> {
  const held = holds(trial.say);
  const log: string[] = [];
  const say = (line: string): void => void log.push(line);
  /** Every token the server was given, to look for in what the browser saw. */
  const tokens = new Set<string>();
  let refreshToken: string | undefined;
  const store = oidcStore();
  const send = (address: string | URL, init: RequestInit = {}): Promise<Response> => fetch(address, { ...init, ...(trial.providerCertificate === undefined ? {} : { tls: { ca: trial.providerCertificate } }) } as RequestInit);
  const signIn = createSignIn({
    site: trial.site,
    issuer: account.issuer,
    clientId: account.clientId,
    clientSecret: account.clientSecret,
    clientAuthentication: clientSecretOf(account).clientAuthentication,
    ...(account.scope === undefined ? {} : { scope: account.scope }),
    ...(account.parameters === undefined ? {} : { parameters: account.parameters }),
    revoke: account.revoke,
    // The account is for trying this out. A site says who may enter.
    allow: () => true,
    store: {
      ...store,
      set: (key, value, ...rest) => {
        if (key.startsWith('sign-in:')) {
          const kept = JSON.parse(value) as { accessToken: string; refreshToken?: string };
          tokens.add(kept.accessToken);
          refreshToken = kept.refreshToken;
          if (kept.refreshToken !== undefined) tokens.add(kept.refreshToken);
        }
        return store.set(key, value, ...rest);
      },
    },
    sessionCookie: session => sessionCookie(session, { adapter: ADAPTER }),
    log: say,
    fetch: (address, init) => send(address, init as RequestInit),
  });
  const sent: string[] = [];
  const refused = new Set<string>();
  const takes = async (token: string): Promise<boolean> => {
    sent.push(token);
    return token !== '' && !refused.has(token);
  };
  const site = startSite({ port: trial.port, tls: trial.tls, adapter: signIn.adapter, signIn, log: say, takes });
  const context = await trial.browser.newContext();
  try {
    const page = await context.newPage();
    const addresses: string[] = [];
    page.on('request', request => addresses.push(request.url()));
    await goThrough(page, trial, '/sign-in/start?to=/orders', account.person, log);
    held('a person signs in at the provider and comes back signed in', await signedIn(page), `The recipe said: ${log.at(-1) ?? 'nothing'}`);
    held('a call goes to the backend with the token the provider gave', (await callOrders(page)).status === 200 && sent.length === 1 && tokens.has(sent[0] ?? ''));

    const metadata = (await (await send(`${account.issuer.replace(/\/$/, '')}/.well-known/openid-configuration`)).json()) as Record<string, string | undefined>;
    const about = metadata['userinfo_endpoint'] === undefined ? undefined : await send(metadata['userinfo_endpoint'], { headers: { authorization: `Bearer ${sent[0]}` } });
    if (about?.ok === true) held('the provider itself takes the token, and says a person with it', typeof ((await about.json()) as { sub?: unknown }).sub === 'string');
    else trial.say('  not looked at: whether the provider takes the token, since it is for another API or the provider has no place to ask');

    if (refreshToken === undefined) throw new Error('The provider gave no refresh token, so a visitor is signed out when the first token runs out. See "Where providers differ" in recipes/sign-in-oidc/README.md.');
    refused.add(sent[0] ?? '');
    const again = await callOrders(page);
    held('a token the backend refuses is renewed, and the visitor stays signed in', again.status === 200 && !refused.has(sent.at(-1) ?? '') && (await signedIn(page)), `The recipe said: ${log.at(-1) ?? 'nothing'}`);

    const seen = await seenBy(context, page, site.answers, addresses);
    held('no token, and not the client secret, reached the browser or the log', [...tokens, account.clientSecret].every(one => !seen.includes(one) && !log.join('\n').includes(one)));

    const last = refreshToken;
    held('signing out ends the session', (await ask(page, '/ir-gateway/sign-out', 'POST')).status === 200 && (await callOrders(page)).status === 401 && !(await signedIn(page)));
    if (account.revoke && metadata['revocation_endpoint'] !== undefined && metadata['token_endpoint'] !== undefined) {
      const { headers, fields } = clientSecretOf(account).byHand;
      const tried = await send(metadata['token_endpoint'], { method: 'POST', headers, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: last, ...fields }) });
      const said = ((await tried.json().catch(() => ({}))) as { error?: string }).error;
      held('the refresh token is worth nothing at the provider after that', tried.status === 400 && said === 'invalid_grant', `It answered ${tried.status}.`);
    } else trial.say('  not looked at: whether the refresh token was ended, since this provider or these settings do not revoke one');

    await page.goto(`${trial.site}/sign-in/leave`);
    await signInAt(page, trial.site, undefined, trial.say, 'leave');
    held('leaving the provider ends on the site', new URL(page.url()).origin === trial.site);
  } finally {
    await context.close();
    site.stop();
  }
}

export async function trySaml(trial: Trial, account: SamlAccount): Promise<void> {
  const held = holds(trial.say);
  const log: string[] = [];
  const say = (line: string): void => void log.push(line);
  const store = samlStore();
  const made: string[] = [];
  const people: string[] = [];
  const sessions = createSessions({
    store,
    forBackend: {
      makeToken: async person => {
        people.push(person.id);
        const token = `made-for-this-run-${crypto.randomUUID()}`;
        made.push(token);
        return token;
      },
    },
  });
  let forget: (session: string) => void = () => undefined;
  const signIn = createServiceProvider({
    site: trial.site,
    entityId: trial.entityId,
    identityProvider: { entityId: account.entityId, signInUrl: account.signInUrl, certificates: [account.certificate], ...(account.logoutUrl === undefined ? {} : { logoutUrl: account.logoutUrl }) },
    ...(account.signing === undefined ? {} : { signing: { privateKey: account.signing.privateKey, certificates: [account.signing.certificate] as const } }),
    ...(account.idAttribute === undefined ? {} : { idAttribute: account.idAttribute }),
    store,
    sessions,
    cookies: { set: (session, maxAge) => sessionCookie(session, { adapter: ADAPTER, maxAge }), clear: () => clearSessionCookie() },
    failedPage: '/failed',
    signedOutPage: '/signed-out',
    onEnd: session => forget(session),
    log: say,
  });
  const site = startSite({ port: trial.port, tls: trial.tls, adapter: sessions.adapter, signIn, log: say, takes: async token => made.includes(token), gatewayMade: gateway => void (forget = session => gateway.forget(session)) });
  const context = await trial.browser.newContext();
  try {
    const page = await context.newPage();
    const addresses: string[] = [];
    let answer: string | undefined;
    page.on('request', request => {
      addresses.push(request.url());
      if (request.url() === `${trial.site}/sign-in/answer`) answer = request.postData() ?? undefined;
    });
    const start = '/sign-in/start?returnTo=/orders';
    await goThrough(page, trial, start, account.person, log);
    held('a person signs in at the identity provider, and its signed answer is taken', await signedIn(page), `The recipe said: ${log.at(-1) ?? 'nothing'}`);
    held("a call goes to the backend with a token of the site's own", (await callOrders(page)).status === 200 && people.length > 0);
    const [first] = people;
    const seen = await seenBy(context, page, site.answers, addresses);
    held("neither that token nor the person's id reached the browser or the log", [...made, first ?? ''].every(one => !seen.includes(one) && !log.join('\n').includes(one)));

    const refusals = log.filter(line => line.includes('refused an answer')).length;
    await page.evaluate(async body => void (await fetch('/sign-in/answer', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: body as string })), answer ?? '');
    held('the same answer a second time is refused', answer !== undefined && log.filter(line => line.includes('refused an answer')).length === refusals + 1);

    await page.goto(`${trial.site}/orders`);
    await Promise.all([page.waitForURL(address => address.pathname !== '/orders'), page.click('#out button')]);
    await signInAt(page, trial.site, undefined, trial.say, 'leave');
    held('signing out ends the session', new URL(page.url()).pathname === '/signed-out' && !(await signedIn(page)) && (await callOrders(page)).status === 401);
    if (account.logoutUrl !== undefined) held('the identity provider says it signed the person out too', !log.some(line => line.includes('did not confirm')), `The recipe said: ${log.at(-1) ?? 'nothing'}`);

    await goThrough(page, trial, start, account.person, log);
    await callOrders(page);
    held('the same person has the same id at the next sign-in', first !== undefined && people.at(-1) === first && people.length > 1);
  } finally {
    await context.close();
    site.stop();
  }
}
