/** Keys made for one run and thrown away with it. */
import { createHash, createPublicKey } from 'node:crypto';

export interface Keys {
  readonly privateKey: string;
  readonly certificate: string;
}

/** A new RSA key and a self-signed certificate for `localhost`. */
export function makeKeys(): Keys {
  const made = Bun.spawnSync(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', '/dev/stdout', '-out', '/dev/stdout', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-days', '2'], { stderr: 'pipe' });
  const text = made.stdout.toString();
  const block = (label: string): string => {
    const found = new RegExp(`-----BEGIN ${label}-----[\\s\\S]+?-----END ${label}-----`).exec(text)?.[0];
    // What openssl wrote is not said: it may hold the key.
    if (found === undefined) throw new Error(`openssl gave no ${label.toLowerCase()} (exit code ${made.exitCode}).`);
    return `${found}\n`;
  };
  return { privateKey: block('PRIVATE KEY'), certificate: block('CERTIFICATE') };
}

/** The name Chromium knows a certificate's key by, so it trusts this one certificate and checks every other as always. */
export const keyPin = (certificate: string): string => createHash('sha256').update(createPublicKey(certificate).export({ type: 'spki', format: 'der' })).digest('base64');

/** The middle of a PEM certificate, on one line, as SAML metadata writes it. */
export const certificateBody = (certificate: string): string => certificate.replace(/-----[^-]+-----|\s/g, '');
