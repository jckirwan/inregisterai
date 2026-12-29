# 0136. The registry's gateway could keep its tokens, sealed with the owner's key

**Status:** Proposed, 2026-12-27, #399. Built as proposed below, and off unless a key is set
**Waits for:** the maintainer to accept that sealed tokens may be kept, in the registry's own store, and that a changed key asks for the tokens again.
**Box:** State: the gateway

Would add to [0060](0060-the-signed-in-visitor-and-the-gateway.md), which leaves open where the registry's gateway keeps tokens beyond memory.

## Context

Today a token set at `PUT /gateway/tokens` is held in the process only. A registry that starts again has none until someone sets them again. On a host that sleeps, that is often.

## Proposal

1. **Off unless set.** Only with `INREGISTER_TOKEN_KEY`, 32 random bytes in base64, which the registry's owner gives in the environment. A key that is not that shape stops the start. With no key, nothing changes and nothing is written.
2. **Sealed at rest.** Tokens and the settings an owner gave are one record, sealed with AES-256-GCM, a fresh nonce each time it is written, with the project's name bound in as additional data, so one project's record cannot be put in another's place.
3. **In the store the registry already has**, under an interface of its own beside `Store` and `AuthStore`, with one contract test for every store. Never a file of the definition, so never in a snapshot, a release, `/live` or an export. With no store, tokens stay in memory.
4. **What the binding says stays true.** The record keeps what each token was bound to (the API and call cards). On start a token whose binding no longer matches the definition is dropped and the record written again (0060).
5. **Gone when it should be.** Cleared by the owner, by a change to what it is bound to, and at its expiry: a token may be set with `expires`, checked on each call and on start. A project that is removed loses its record. The registry's gateway holds no visitor's session, so sign-out touches nothing here.
6. **Never said.** No token, setting value or key in a log, an error or an answer. A record that cannot be opened, as after a changed key, is said once by name and ignored, and is left for the old key.

## Choices for the maintainer

- The store the registry already has, as proposed, or a secret manager of the host's. The store works the same on every host.
- Changing the key: accept one older key to read with, or ask for the tokens again. The proposal is to ask again.

## As built

- The interface is `SealedStore`: one text for each name, `registry` or `project:<name>`. A store module may leave it out. Then tokens stay in memory, and the log says so.
- The key is read once and taken out of the environment, so the process that draws pages is not handed it.
- A change that cannot be saved answers 503. It holds in the running registry, and is tried again later. So a token taken away is never said to be gone while its sealed copy is still there.
- A store that cannot be read stops the start, as it does for the definition. Nothing is then written over what it holds.
- `expires` is a time with its zone, for the tokens of that request. It works with no key too.
- A record that does not open is replaced when tokens are set again, and dropped when every value is taken away.
- There is no way to remove a project yet. When there is, it must drop the project's record.
- A sealed record cannot tell that it is an old one. Someone who can write to the database can put back an earlier record of the same registry, with tokens taken away since. It is still used only where it was set to go.
