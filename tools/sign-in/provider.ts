/** The client secret, sent the way the provider wants it: for the recipe, and for the one request the check makes by itself. */
import * as client from 'openid-client';
import type { OidcAccount } from './settings.ts';

export function clientSecretOf({ clientId, clientSecret, secretAs }: OidcAccount): { readonly clientAuthentication: client.ClientAuth; readonly byHand: { readonly headers: Record<string, string>; readonly fields: Record<string, string> } } {
  if (secretAs === 'body') return { clientAuthentication: client.ClientSecretPost(clientSecret), byHand: { headers: {}, fields: { client_id: clientId, client_secret: clientSecret } } };
  const basic = Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString('base64');
  return { clientAuthentication: client.ClientSecretBasic(clientSecret), byHand: { headers: { authorization: `Basic ${basic}` }, fields: {} } };
}
