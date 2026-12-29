/**
 * Keycloak, a real identity provider anyone may run, in a container for one run of `bun run sign-in --keycloak`. It needs no
 * account and no secret: every key and password is made here and goes with the container. It answers on this machine only.
 */
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { certificateBody } from './keys.ts';
import type { Keys } from './keys.ts';
import type { OidcAccount, SamlAccount } from './settings.ts';

/** By its digest, so what runs is what was looked at. Take a newer one on purpose. */
const IMAGE = 'quay.io/keycloak/keycloak:26.8.4@sha256:d6fa62cdbf02f731d58ecc23d26dc90d3696a7bd839d6452189ad19b454bb165';
const REALM = 'try';
/** A first run downloads the image, and a small machine takes a while to start it. */
const START_WAIT = 180_000;

export interface Keycloak {
  readonly oidc: OidcAccount;
  readonly saml: SamlAccount;
  stop(): void;
}

const secret = (): string => randomBytes(24).toString('hex');

export async function startKeycloak(options: { readonly port: number; readonly site: string; readonly entityId: string; readonly tls: Keys; readonly signing: Keys; readonly log: (line: string) => void }): Promise<Keycloak> {
  const { port, site, entityId, tls, signing } = options;
  if (Bun.which('docker') === null) throw new Error('Keycloak runs in a container, and no `docker` is on the PATH.');
  const at = `https://localhost:${port}`;
  const folder = mkdtempSync(join(tmpdir(), 'inregister-keycloak-'));
  // The container's own user reads these two. They are for this run only.
  chmodSync(folder, 0o755);
  for (const [name, text] of [['certificate.pem', tls.certificate], ['key.pem', tls.privateKey]] as const) writeFileSync(join(folder, name), text, { mode: 0o644 });
  const admin = secret();
  const name = `inregister-keycloak-${randomBytes(6).toString('hex')}`;
  const stop = (): void => {
    // By the name given here, so no other container is touched.
    Bun.spawnSync(['docker', 'rm', '--force', name], { stdout: 'ignore', stderr: 'ignore' });
    rmSync(folder, { recursive: true, force: true });
  };
  try {
    const run = Bun.spawnSync(
      ['docker', 'run', '--detach', '--name', name, '--publish', `127.0.0.1:${port}:8443`, '--volume', `${folder}:/certificates:ro`, '--env', 'KC_BOOTSTRAP_ADMIN_USERNAME', '--env', 'KC_BOOTSTRAP_ADMIN_PASSWORD', '--env', `KC_HOSTNAME=${at}`, '--env', 'KC_HTTPS_CERTIFICATE_FILE=/certificates/certificate.pem', '--env', 'KC_HTTPS_CERTIFICATE_KEY_FILE=/certificates/key.pem', IMAGE, 'start-dev'],
      // The password goes by the environment, so it is not in the list of what runs on this machine.
      { env: { ...process.env, KC_BOOTSTRAP_ADMIN_USERNAME: 'admin', KC_BOOTSTRAP_ADMIN_PASSWORD: admin }, stdout: 'ignore', stderr: 'pipe' },
    );
    if (run.exitCode !== 0) throw new Error(`Keycloak could not be started: ${run.stderr.toString().trim().split('\n').at(-1) ?? ''}`);
    const ask = (path: string, init: RequestInit = {}): Promise<Response> => fetch(`${at}${path}`, { ...init, tls: { ca: tls.certificate } } as RequestInit);
    options.log('Keycloak is starting.');
    for (const end = Date.now() + START_WAIT; ; await Bun.sleep(1000)) {
      const ready = await ask('/realms/master/.well-known/openid-configuration').then(answer => answer.ok, () => false);
      if (ready) break;
      if (Date.now() > end) throw new Error(`Keycloak did not answer in ${START_WAIT / 1000} seconds.\n${Bun.spawnSync(['docker', 'logs', '--tail', '20', name], { stderr: 'pipe' }).stdout.toString()}`);
    }
    const signedIn = await ask('/realms/master/protocol/openid-connect/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: 'admin', password: admin }) });
    if (!signedIn.ok) throw new Error(`Keycloak did not let its administrator in (${signedIn.status}).`);
    const { access_token: token } = (await signedIn.json()) as { access_token: string };
    const make = async (what: string, path: string, body: unknown): Promise<void> => {
      const answer = await ask(`/admin/realms${path}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!answer.ok) throw new Error(`Keycloak refused ${what} (${answer.status}).`);
    };
    const [clientSecret, password] = [secret(), secret()];
    await make('the realm', '', { realm: REALM, enabled: true });
    await make('the OpenID Connect client', `/${REALM}/clients`, {
      clientId: 'site',
      protocol: 'openid-connect',
      publicClient: false,
      secret: clientSecret,
      standardFlowEnabled: true,
      directAccessGrantsEnabled: false,
      redirectUris: [`${site}/sign-in/callback`],
      attributes: { 'pkce.code.challenge.method': 'S256', 'post.logout.redirect.uris': `${site}/` },
    });
    await make('the SAML client', `/${REALM}/clients`, {
      clientId: entityId,
      protocol: 'saml',
      redirectUris: [`${site}/sign-in/answer`],
      frontchannelLogout: true,
      attributes: {
        'saml.server.signature': 'true',
        'saml.assertion.signature': 'true',
        'saml.signature.algorithm': 'RSA_SHA256',
        'saml.client.signature': 'true',
        'saml.signing.certificate': certificateBody(signing.certificate),
        'saml.authnstatement': 'true',
        'saml.force.post.binding': 'true',
        saml_name_id_format: 'persistent',
        saml_force_name_id_format: 'true',
        saml_assertion_consumer_url_post: `${site}/sign-in/answer`,
        saml_single_logout_service_url_post: `${site}/sign-in/logout`,
        saml_single_logout_service_url_redirect: `${site}/sign-in/logout`,
      },
    });
    const person = { user: 'person-one', password };
    await make('the person', `/${REALM}/users`, { username: person.user, enabled: true, email: 'person-one@example.com', emailVerified: true, firstName: 'Person', lastName: 'One', credentials: [{ type: 'password', value: password, temporary: false }] });
    const descriptor = await (await ask(`/realms/${REALM}/protocol/saml/descriptor`)).text();
    const certificate = /<(?:\w+:)?X509Certificate>([^<]+)</.exec(descriptor)?.[1];
    if (certificate === undefined) throw new Error('Keycloak gave no certificate in its SAML metadata.');
    const issuer = `${at}/realms/${REALM}`;
    return {
      stop,
      oidc: { issuer, clientId: 'site', clientSecret, secretAs: 'body', revoke: true, person },
      saml: { entityId: issuer, signInUrl: `${issuer}/protocol/saml`, logoutUrl: `${issuer}/protocol/saml`, certificate: `-----BEGIN CERTIFICATE-----\n${certificate.replace(/\s/g, '').replace(/(.{64})/g, '$1\n').trim()}\n-----END CERTIFICATE-----\n`, signing, person },
    };
  } catch (problem) {
    stop();
    throw problem;
  }
}
