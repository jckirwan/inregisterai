/**
 * What `bun run sign-in` is told of a real provider, in the environment. A provider is tried when all it needs is there, and
 * left out when none of it is. Some of it and not the rest is a mistake, and is said, so a check nobody ran never looks like one
 * that passed. A value is never said, only a name.
 */
export interface Person {
  readonly user: string;
  readonly password: string;
}

export interface OidcAccount {
  readonly issuer: string;
  readonly clientId: string;
  readonly clientSecret: string;
  /** How the provider wants the secret: in the body, or as basic authentication. */
  readonly secretAs: 'body' | 'basic';
  readonly scope?: string;
  readonly parameters?: Readonly<Record<string, string>>;
  /** Whether the site revokes the refresh token at sign-out. */
  readonly revoke: boolean;
  /** Who signs in. Left out, a person does, in the window. */
  readonly person?: Person;
}

export interface SamlAccount {
  readonly entityId: string;
  readonly signInUrl: string;
  readonly certificate: string;
  readonly logoutUrl?: string;
  /** The site's own key, which signs its requests. Needed with `logoutUrl`. */
  readonly signing?: { readonly privateKey: string; readonly certificate: string };
  readonly idAttribute?: string;
  readonly person?: Person;
}

type Environment = Readonly<Record<string, string | undefined>>;
type Read<T> = { readonly account?: T; readonly wrong: readonly string[] };

const OIDC = 'SIGN_IN_OIDC_';
const SAML = 'SIGN_IN_SAML_';
export const OIDC_NEEDS = ['ISSUER', 'CLIENT_ID', 'CLIENT_SECRET'].map(name => `${OIDC}${name}`);
export const SAML_NEEDS = ['ENTITY_ID', 'SIGN_IN_URL', 'CERTIFICATE'].map(name => `${SAML}${name}`);
const OIDC_MAY = ['SECRET_AS', 'SCOPE', 'PARAMETERS', 'REVOKE', 'USER', 'PASSWORD'].map(name => `${OIDC}${name}`);
const SAML_MAY = ['LOGOUT_URL', 'SITE_KEY', 'SITE_CERTIFICATE', 'ID_ATTRIBUTE', 'USER', 'PASSWORD'].map(name => `${SAML}${name}`);

/** A secret that is not set reaches a workflow as an empty text, so empty is not given. */
const given = (env: Environment, name: string): string | undefined => (env[name]?.trim() === '' ? undefined : env[name]);
/** A PEM text kept on one line, with `\n` written out, is put back on its own lines. */
const pem = (text: string): string => text.replaceAll('\\n', '\n');

/** Whether anything of this provider is given, and what is missing of what it needs. */
function missing(env: Environment, needs: readonly string[], may: readonly string[]): readonly string[] | 'nothing given' {
  return [...needs, ...may].every(name => given(env, name) === undefined) ? 'nothing given' : needs.filter(name => given(env, name) === undefined).map(name => `${name} is not set.`);
}

function personIn(env: Environment, prefix: string, wrong: string[]): { readonly person?: Person } {
  const [user, password] = [given(env, `${prefix}USER`), given(env, `${prefix}PASSWORD`)];
  if ((user === undefined) !== (password === undefined)) wrong.push(`${prefix}USER and ${prefix}PASSWORD go together: give both, or neither and sign in by hand.`);
  return user === undefined || password === undefined ? {} : { person: { user, password } };
}

export function oidcFrom(env: Environment): Read<OidcAccount> {
  const lacks = missing(env, OIDC_NEEDS, OIDC_MAY);
  if (lacks === 'nothing given') return { wrong: [] };
  const wrong = [...lacks];
  const secretAs = given(env, `${OIDC}SECRET_AS`) ?? 'body';
  if (secretAs !== 'body' && secretAs !== 'basic') wrong.push(`${OIDC}SECRET_AS must be "body" or "basic".`);
  const revoke = given(env, `${OIDC}REVOKE`) ?? 'on';
  if (revoke !== 'on' && revoke !== 'off') wrong.push(`${OIDC}REVOKE must be "on" or "off".`);
  const [scope, parameters] = [given(env, `${OIDC}SCOPE`), given(env, `${OIDC}PARAMETERS`)];
  const person = personIn(env, OIDC, wrong);
  if (wrong.length > 0) return { wrong };
  return {
    wrong,
    account: {
      issuer: given(env, `${OIDC}ISSUER`) as string,
      clientId: given(env, `${OIDC}CLIENT_ID`) as string,
      clientSecret: given(env, `${OIDC}CLIENT_SECRET`) as string,
      secretAs: secretAs as 'body' | 'basic',
      revoke: revoke === 'on',
      ...(scope === undefined ? {} : { scope }),
      ...(parameters === undefined ? {} : { parameters: Object.fromEntries(new URLSearchParams(parameters)) }),
      ...person,
    },
  };
}

export function samlFrom(env: Environment): Read<SamlAccount> {
  const lacks = missing(env, SAML_NEEDS, SAML_MAY);
  if (lacks === 'nothing given') return { wrong: [] };
  const wrong = [...lacks];
  const [logoutUrl, key, certificate, idAttribute] = ['LOGOUT_URL', 'SITE_KEY', 'SITE_CERTIFICATE', 'ID_ATTRIBUTE'].map(name => given(env, `${SAML}${name}`));
  if ((key === undefined) !== (certificate === undefined)) wrong.push(`${SAML}SITE_KEY and ${SAML}SITE_CERTIFICATE go together.`);
  else if (logoutUrl !== undefined && key === undefined) wrong.push(`${SAML}LOGOUT_URL needs ${SAML}SITE_KEY and ${SAML}SITE_CERTIFICATE: a logout request is signed.`);
  const person = personIn(env, SAML, wrong);
  if (wrong.length > 0) return { wrong };
  return {
    wrong,
    account: {
      entityId: given(env, `${SAML}ENTITY_ID`) as string,
      signInUrl: given(env, `${SAML}SIGN_IN_URL`) as string,
      certificate: pem(given(env, `${SAML}CERTIFICATE`) as string),
      ...(logoutUrl === undefined ? {} : { logoutUrl }),
      ...(key === undefined || certificate === undefined ? {} : { signing: { privateKey: pem(key), certificate: pem(certificate) } }),
      ...(idAttribute === undefined ? {} : { idAttribute }),
      ...person,
    },
  };
}
