/**
 * `bun run sign-in [--keycloak] [--by-hand] [--port <n>]`: the sign-in recipes against real identity providers, in Chromium.
 *
 * With `--keycloak` it starts Keycloak in a container, with a realm, a person and keys made for the run, and tries both
 * recipes with it. It needs Docker, and no account. Without it, it tries the provider the environment names: see settings.ts
 * and docs/sign-in-providers.md. A recipe with no settings is skipped, and that is said. A recipe with only some fails.
 *
 * With `--by-hand` the browser is shown, and a person signs in. It is for a provider that asks for a second factor, or
 * refuses a browser that is driven.
 *
 * Nothing it says holds a password, a token, a code or a secret. It stops only what it started. Exits 1 on any failure.
 */
import { chromium } from '../browser/playwright.ts';
import { tryOidc, trySaml } from './checks.ts';
import type { Trial } from './checks.ts';
import { startKeycloak } from './keycloak.ts';
import type { Keycloak } from './keycloak.ts';
import { keyPin, makeKeys } from './keys.ts';
import { OIDC_NEEDS, SAML_NEEDS, oidcFrom, samlFrom } from './settings.ts';

const args = process.argv.slice(2);
const at = args.indexOf('--port');
const port = at === -1 ? 4460 : Number(args[at + 1]);
if (!Number.isInteger(port) || port < 1024 || port > 65_000) throw new Error('--port needs a number from 1024 to 65000.');
const byHand = args.includes('--by-hand');
const site = `https://localhost:${port}`;
const entityId = `${site}/saml`;
const say = (line: string): void => console.log(line);

const secrets = new Set<string>();
/** An error may carry an address with a code in it, or a value that was typed. */
const plainly = (problem: unknown): string => {
  let text = problem instanceof Error ? problem.message : String(problem);
  for (const one of secrets) if (one !== '') text = text.replaceAll(one, '(left out)');
  return text.replace(/(https?:\/\/[^\s"'?#]+)[?#][^\s"']*/g, '$1?(left out)');
};

let keycloak: Keycloak | undefined;
const stop = (): void => {
  keycloak?.stop();
  keycloak = undefined;
};
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    stop();
    process.exit(1);
  });
}

async function main(): Promise<number> {
  const tls = makeKeys();
  let failed = 0;
  let [oidc, saml] = [oidcFrom(process.env), samlFrom(process.env)];
  if (args.includes('--keycloak')) {
    keycloak = await startKeycloak({ port: port + 1, site, entityId, tls, signing: makeKeys(), log: say });
    [oidc, saml] = [{ account: keycloak.oidc, wrong: [] }, { account: keycloak.saml, wrong: [] }];
  }
  for (const [name, { account, wrong }, needs] of [['OpenID Connect', oidc, OIDC_NEEDS], ['SAML 2.0', saml, SAML_NEEDS]] as const) {
    if (wrong.length > 0) {
      failed += 1;
      say(`${name}: FAILED, the settings are not whole.\n${wrong.map(line => `  ${line}`).join('\n')}`);
      continue;
    }
    if (account === undefined) {
      say(`${name}: SKIPPED, not tried. ${needs.join(', ')} are not set. See docs/sign-in-providers.md.`);
      continue;
    }
    if (account.person === undefined && !byHand) {
      failed += 1;
      say(`${name}: FAILED, the settings name no user and password. Give both, or sign in yourself with --by-hand.`);
      continue;
    }
    for (const value of [account.person?.password, account.person?.user, 'clientSecret' in account ? account.clientSecret : undefined, 'signing' in account ? account.signing?.privateKey : undefined]) if (value !== undefined) secrets.add(value);
    const person = byHand && !args.includes('--keycloak') ? undefined : account.person;
    // Only the certificate made for this run is trusted without a name behind it. Every other one is checked as always.
    const browser = await chromium.launch({ headless: !byHand, args: [`--ignore-certificate-errors-spki-list=${keyPin(tls.certificate)}`] });
    const trial: Trial = { browser, port, site, entityId, tls, say, ...(keycloak === undefined ? {} : { providerCertificate: tls.certificate }) };
    say(`${name}, with ${new URL('issuer' in account ? account.issuer : account.signInUrl).host}`);
    try {
      const { person: _person, ...rest } = account;
      const given = { ...rest, ...(person === undefined ? {} : { person }) };
      await ('issuer' in given ? tryOidc(trial, given) : trySaml(trial, given));
      say(`${name}: passed.`);
    } catch (problem) {
      failed += 1;
      say(`${name}: FAILED. ${plainly(problem)}`);
    } finally {
      await browser.close();
    }
  }
  return failed;
}

let failed = 1;
try {
  failed = await main();
} catch (problem) {
  say(`FAILED. ${plainly(problem)}`);
} finally {
  stop();
}
process.exit(failed === 0 ? 0 : 1);
