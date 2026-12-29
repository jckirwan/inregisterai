import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { keyPin, makeKeys } from './keys.ts';
import { oidcFrom, samlFrom } from './settings.ts';

const OIDC = { SIGN_IN_OIDC_ISSUER: 'https://id.example', SIGN_IN_OIDC_CLIENT_ID: 'site', SIGN_IN_OIDC_CLIENT_SECRET: 'a-secret' };
const SAML = { SIGN_IN_SAML_ENTITY_ID: 'https://id.example/saml', SIGN_IN_SAML_SIGN_IN_URL: 'https://id.example/sso', SIGN_IN_SAML_CERTIFICATE: 'one\\ntwo' };

describe('the settings of a real provider', () => {
  test('with none, or only empty ones as an unset secret gives, there is nothing to try and nothing wrong', () => {
    expect(oidcFrom({})).toEqual({ wrong: [] });
    expect(samlFrom({ SIGN_IN_SAML_ENTITY_ID: '', SIGN_IN_SAML_USER: ' ' })).toEqual({ wrong: [] });
  });

  test('some and not all is wrong, by name and never by value', () => {
    expect(oidcFrom({ ...OIDC, SIGN_IN_OIDC_ISSUER: '' }).wrong).toEqual(['SIGN_IN_OIDC_ISSUER is not set.']);
    expect(oidcFrom({ SIGN_IN_OIDC_PASSWORD: 'a-password' }).wrong).toHaveLength(4);
    const { account, wrong } = oidcFrom({ ...OIDC, SIGN_IN_OIDC_PASSWORD: 'a-password', SIGN_IN_OIDC_SECRET_AS: 'a-typo' });
    expect(account).toBeUndefined();
    expect(wrong).toHaveLength(2);
    expect(wrong.join()).not.toMatch(/a-password|a-secret|a-typo/);
    expect(samlFrom({ ...SAML, SIGN_IN_SAML_LOGOUT_URL: 'https://id.example/slo' }).wrong).toHaveLength(1);
  });

  test('a whole set is read', () => {
    expect(oidcFrom({ ...OIDC, SIGN_IN_OIDC_PARAMETERS: 'access_type=offline&prompt=consent', SIGN_IN_OIDC_REVOKE: 'off' }).account).toMatchObject({ secretAs: 'body', revoke: false, parameters: { access_type: 'offline', prompt: 'consent' } });
    expect(oidcFrom({ ...OIDC, SIGN_IN_OIDC_USER: 'one', SIGN_IN_OIDC_PASSWORD: 'two' }).account?.person).toEqual({ user: 'one', password: 'two' });
    expect(samlFrom(SAML).account?.certificate).toBe('one\ntwo');
  });
});

test('a key pin is the hash of the key, as Chromium wants it', () => {
  expect(Buffer.from(keyPin(makeKeys().certificate), 'base64')).toHaveLength(32);
});

test('with no settings the run says each recipe was skipped, and does not say it passed', () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('SIGN_IN_')));
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'run.ts')], { env, stdout: 'pipe', stderr: 'pipe' });
  const said = run.stdout.toString();
  expect(said.match(/SKIPPED, not tried/g)).toHaveLength(2);
  expect(said).not.toContain('passed');
  expect(run.exitCode).toBe(0);
});
