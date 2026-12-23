/**
 * A small identity provider for the tests of `recipes/sign-in-saml`, and a browser that keeps cookies as a real one does.
 * Every key is made when the tests run. It is for tests only: it signs in whoever it is told to.
 */
import { createPublicKey, createSign, createVerify } from 'node:crypto';
import { createRequire } from 'node:module';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
// Under lib/ and so not the library's public API. Only this stand-in signs XML; the recipe itself never does.
import { signXml } from '@node-saml/node-saml/lib/xml';

export interface Keys {
  readonly privateKey: string;
  readonly certificate: string;
}

/** A new RSA key and a self-signed certificate for it. */
export function makeKeys(name: string): Keys {
  const made = Bun.spawnSync(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', '/dev/stdout', '-out', '/dev/stdout', '-subj', `/CN=${name}`, '-days', '2'], { stderr: 'pipe' });
  const text = made.stdout.toString();
  const block = (label: string): string => {
    const found = new RegExp(`-----BEGIN ${label}-----[\\s\\S]+?-----END ${label}-----`).exec(text)?.[0];
    if (found === undefined) throw new Error(`openssl gave no ${label}: ${made.stderr.toString()}`);
    return `${found}\n`;
  };
  return { privateKey: block('PRIVATE KEY'), certificate: block('CERTIFICATE') };
}

export const IDP = 'https://idp.example/entity';
export const IDP_SIGN_IN = 'https://idp.example/sso';
export const IDP_LOGOUT = 'https://idp.example/slo';
export const SITE = 'https://site.example';
export const ENTITY = 'https://site.example/entity';
export const ANSWER = `${SITE}/sign-in/answer`;
export const PERSISTENT = 'urn:oasis:names:tc:SAML:2.0:nameid-format:persistent';

const NAMESPACES = 'xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"';
const SUCCESS = '<samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>';
const at = (offset: number): string => new Date(Date.now() + offset).toISOString();
const newId = (): string => `_${crypto.randomUUID().replaceAll('-', '')}`;
export const base64 = (text: string): string => Buffer.from(text, 'utf8').toString('base64');

/** Signs the one element of this name, with the signature after its Issuer, where SAML puts it. */
export function sign(xml: string, element: 'Assertion' | 'Response' | 'LogoutRequest' | 'LogoutResponse', keys: Keys): string {
  const where = `/*[local-name(.)='${element}']`;
  const xpath = xml.startsWith(`<saml:${element}`) || xml.startsWith(`<samlp:${element}`) ? where : `/*${where}`;
  return signXml(xml, xpath, { reference: `${xpath}/*[local-name(.)='Issuer']`, action: 'after' }, { privateKey: keys.privateKey, signatureAlgorithm: 'sha256', digestAlgorithm: 'sha256' });
}

export interface Says {
  readonly nameId?: string;
  readonly format?: string;
  readonly audience?: string | null;
  readonly recipient?: string;
  readonly inResponseTo?: string | null;
  /** When it was issued, and when it runs out, in milliseconds from now. */
  readonly issued?: number;
  readonly until?: number;
  readonly sessionEnds?: number;
  readonly issuer?: string;
  readonly attributes?: Readonly<Record<string, readonly string[]>>;
}

export function assertion(requestId: string, says: Says = {}): string {
  const answers = says.inResponseTo === null ? '' : ` InResponseTo="${says.inResponseTo ?? requestId}"`;
  const audience = says.audience === null ? '' : `<saml:AudienceRestriction><saml:Audience>${says.audience ?? ENTITY}</saml:Audience></saml:AudienceRestriction>`;
  const ends = says.sessionEnds === undefined ? '' : ` SessionNotOnOrAfter="${at(says.sessionEnds)}"`;
  const attributes = Object.entries(says.attributes ?? {}).map(([name, values]) => `<saml:Attribute Name="${name}">${values.map(value => `<saml:AttributeValue>${value}</saml:AttributeValue>`).join('')}</saml:Attribute>`);
  return [
    `<saml:Assertion ${NAMESPACES} ID="${newId()}" Version="2.0" IssueInstant="${at(says.issued ?? 0)}"><saml:Issuer>${says.issuer ?? IDP}</saml:Issuer>`,
    `<saml:Subject><saml:NameID Format="${says.format ?? PERSISTENT}">${says.nameId ?? 'person-one'}</saml:NameID>`,
    `<saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData NotOnOrAfter="${at(says.until ?? 120_000)}" Recipient="${says.recipient ?? ANSWER}"${answers}/></saml:SubjectConfirmation></saml:Subject>`,
    `<saml:Conditions NotBefore="${at((says.issued ?? 0) - 1000)}" NotOnOrAfter="${at(says.until ?? 120_000)}">${audience}</saml:Conditions>`,
    `<saml:AuthnStatement AuthnInstant="${at(says.issued ?? 0)}" SessionIndex="at-the-provider-1"${ends}><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:unspecified</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement>`,
    attributes.length === 0 ? '' : `<saml:AttributeStatement>${attributes.join('')}</saml:AttributeStatement>`,
    '</saml:Assertion>',
  ].join('');
}

/** The whole answer round an assertion, or round none. */
export function response(requestId: string | null, inside: string): string {
  const answers = requestId === null ? '' : ` InResponseTo="${requestId}"`;
  return `<samlp:Response ${NAMESPACES} ID="${newId()}" Version="2.0" IssueInstant="${at(0)}" Destination="${ANSWER}"${answers}><saml:Issuer>${IDP}</saml:Issuer>${SUCCESS}${inside}</samlp:Response>`;
}

/** Encrypts an assertion for the site, as an identity provider does when it has the site's encryption certificate. */
export async function encrypt(xml: string, certificate: string): Promise<string> {
  const near = createRequire(createRequire(import.meta.url).resolve('@node-saml/node-saml'));
  const xmlenc = near('xml-encryption') as { encrypt(text: string, options: object, done: (problem: Error | null, made: string) => void): void };
  const publicKey = createPublicKey(certificate).export({ type: 'spki', format: 'pem' });
  const made = await new Promise<string>((done, fail) => xmlenc.encrypt(xml, { rsa_pub: publicKey, pem: certificate, encryptionAlgorithm: 'http://www.w3.org/2009/xmlenc11#aes256-gcm', keyEncryptionAlgorithm: 'http://www.w3.org/2001/04/xmlenc#rsa-oaep-mgf1p' }, (problem, text) => (problem === null ? done(text) : fail(problem))));
  return `<saml:EncryptedAssertion>${made}</saml:EncryptedAssertion>`;
}

export function logoutRequest(nameId: string, keys: Keys, id = newId()): string {
  return sign(`<samlp:LogoutRequest ${NAMESPACES} ID="${id}" Version="2.0" IssueInstant="${at(0)}" Destination="${SITE}/sign-in/logout"><saml:Issuer>${IDP}</saml:Issuer><saml:NameID Format="${PERSISTENT}">${nameId}</saml:NameID></samlp:LogoutRequest>`, 'LogoutRequest', keys);
}

export function logoutResponse(requestId: string, keys: Keys): string {
  return sign(`<samlp:LogoutResponse ${NAMESPACES} ID="${newId()}" Version="2.0" IssueInstant="${at(0)}" Destination="${SITE}/sign-in/logout" InResponseTo="${requestId}"><saml:Issuer>${IDP}</saml:Issuer>${SUCCESS}</samlp:LogoutResponse>`, 'LogoutResponse', keys);
}

/** A message as the query of an address, signed the way the redirect binding signs: over the query text itself. */
export function asQuery(name: 'SAMLRequest' | 'SAMLResponse', xml: string, keys: Keys): string {
  const covered = new URLSearchParams({ [name]: deflateRawSync(xml).toString('base64'), RelayState: 'theirs', SigAlg: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256' }).toString();
  return `${covered}&${new URLSearchParams({ Signature: createSign('RSA-SHA256').update(covered).sign(keys.privateKey, 'base64') }).toString()}`;
}

/** The message in an address the site sent the browser to, its ID, and whether these keys signed it. */
export function readMessage(address: string, keys?: Keys): { readonly xml: string; readonly id: string; readonly signed: boolean } {
  const url = new URL(address);
  const xml = inflateRawSync(Buffer.from(url.searchParams.get('SAMLRequest') ?? url.searchParams.get('SAMLResponse') ?? '', 'base64')).toString('utf8');
  const signature = url.searchParams.get('Signature');
  const covered = ['SAMLRequest', 'SAMLResponse', 'RelayState', 'SigAlg'].filter(name => url.searchParams.has(name)).map(name => new URLSearchParams({ [name]: url.searchParams.get(name) ?? '' }).toString()).join('&');
  return { xml, id: / ID="([^"]+)"/.exec(xml)?.[1] ?? '', signed: signature !== null && keys !== undefined && createVerify('RSA-SHA256').update(covered).verify(keys.certificate, signature, 'base64') };
}

/** A browser: keeps cookies, and sends none but SameSite=None ones with a POST that another site's page made. */
export class Browser {
  readonly cookies = new Map<string, { readonly value: string; readonly sameSite: string }>();
  constructor(readonly serve: (request: Request) => Promise<Response>) {}

  async send(address: string, init: RequestInit & { readonly from?: string } = {}): Promise<Response> {
    const { from, ...rest } = init;
    const crossPost = from !== undefined && from !== SITE && rest.method === 'POST';
    const headers = new Headers(rest.headers);
    const sent = [...this.cookies].filter(([, cookie]) => !crossPost || cookie.sameSite === 'None').map(([name, cookie]) => `${name}=${cookie.value}`);
    if (sent.length > 0) headers.set('cookie', sent.join('; '));
    if (from !== undefined) headers.set('origin', from);
    const answer = await this.serve(new Request(new URL(address, SITE), { ...rest, headers }));
    for (const line of answer.headers.getSetCookie()) {
      const [pair = '', ...parts] = line.split('; ');
      const name = pair.slice(0, pair.indexOf('='));
      if (name.startsWith('__Host-') && !(parts.includes('Secure') && parts.includes('Path=/') && parts.includes('HttpOnly'))) throw new Error(`A browser refuses this cookie: ${line}`);
      if (parts.includes('Max-Age=0')) this.cookies.delete(name);
      else this.cookies.set(name, { value: pair.slice(name.length + 1), sameSite: parts.find(part => part.startsWith('SameSite='))?.slice(9) ?? 'Lax' });
    }
    return answer;
  }

  /** The identity provider's page posts its answer to the site. */
  post(address: string, fields: Readonly<Record<string, string>>, from = 'https://idp.example'): Promise<Response> {
    return this.send(address, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString(), from });
  }
}
