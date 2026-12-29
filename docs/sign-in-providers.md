# Trying the sign-in recipes with a real provider

`bun run sign-in` runs the [sign-in recipes](sign-in.md#sign-in-recipes) against a real identity provider, in Chromium, with the real gateway. It is for people who work on the recipes, and for you when you want to know that your own provider works with them.

## With Keycloak, and no account

```sh
bun run sign-in --keycloak
```

Keycloak is a real provider that anyone may run. This starts one in a container, makes a person and keys for the run, tries both recipes, and takes the container away. It needs Docker. CI runs it on every pull request that changes a sign-in recipe or the gateway.

## With a provider you have an account with

1. Make an app registration at the provider, for trying this only, and a person who may use nothing else.
2. Register these addresses with it. The port is 4460, or the one you give with `--port`.

   | Recipe | Address | What it is |
   |---|---|---|
   | OpenID Connect | `https://localhost:4460/sign-in/callback` | Redirect address |
   | OpenID Connect | `https://localhost:4460/` | Sign-out address |
   | SAML | `https://localhost:4460/saml` | Your entity ID |
   | SAML | `https://localhost:4460/sign-in/answer` | Where the answer is posted |
   | SAML | `https://localhost:4460/sign-in/logout` | Single logout, when you use it |

3. Set the values in your shell, then run `bun run sign-in`. Keep them out of the repository.

   | Name | |
   |---|---|
   | `SIGN_IN_OIDC_ISSUER`, `SIGN_IN_OIDC_CLIENT_ID`, `SIGN_IN_OIDC_CLIENT_SECRET` | Needed for OpenID Connect |
   | `SIGN_IN_OIDC_SCOPE`, `SIGN_IN_OIDC_PARAMETERS` | What your provider needs, from [where providers differ](../recipes/sign-in-oidc/README.md#where-providers-differ). Parameters are written `access_type=offline&prompt=consent` |
   | `SIGN_IN_OIDC_SECRET_AS` | `basic` when the provider wants that. Default `body` |
   | `SIGN_IN_OIDC_REVOKE` | `off` for Google |
   | `SIGN_IN_SAML_ENTITY_ID`, `SIGN_IN_SAML_SIGN_IN_URL`, `SIGN_IN_SAML_CERTIFICATE` | Needed for SAML: the identity provider's. A certificate may be on one line, with `\n` between its lines |
   | `SIGN_IN_SAML_LOGOUT_URL`, `SIGN_IN_SAML_SITE_KEY`, `SIGN_IN_SAML_SITE_CERTIFICATE` | For single logout. The key signs your requests, and the provider holds the certificate |
   | `SIGN_IN_SAML_ID_ATTRIBUTE` | When the person's lasting id is an attribute and not the NameID |
   | `SIGN_IN_OIDC_USER` and `_PASSWORD`, `SIGN_IN_SAML_USER` and `_PASSWORD` | The person who signs in |

A recipe with none of its settings is skipped, and the run says so. A recipe with only some of them fails.

**When the provider asks for a second factor, or refuses a browser that is driven**, as Google does, leave the user and password out and sign in yourself:

```sh
bun run sign-in --by-hand
```

## What it holds

| OpenID Connect | SAML |
|---|---|
| A person signs in and comes back signed in | The same |
| The backend is sent the provider's token, and the provider takes it | The backend is sent the site's own token |
| A refused token is renewed, and the visitor stays signed in | The same answer a second time is refused |
| No token and no secret reaches the browser or the log | The same, and not the person's id |
| Signing out ends the session, and the refresh token at the provider | Signing out ends the session, and the one at the provider when single logout is set |
| Leaving the provider ends on the site | The same person has the same id at the next sign-in |

## In CI

The workflow `.github/workflows/sign-in.yml` has two jobs. `keycloak` needs nothing. `accounts` runs once a week and by hand, on `main` only and never on a pull request. It reads the names above as secrets of the GitHub environment `sign-in-providers`, and says "skipped" for a recipe that has none.

To turn it on, the maintainer:

1. Makes the app registration and the person above. The person must be able to sign in with a password alone.
2. Makes the environment `sign-in-providers` in the repository's settings, and allows only `main` to use it.
3. Sets the secrets there, and runs the workflow once by hand.
