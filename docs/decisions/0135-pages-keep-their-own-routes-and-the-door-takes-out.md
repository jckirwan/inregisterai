# 0135. Pages keep their own routes, the brands go in parts, and the maintainer can take things out

**Status:** Accepted, 2026-12-27, with the merge of the pull request for #398 and #399. Built as written
**Box:** Components: page registry. State: WebSocket. UI config and brand: the UI config registry and the assets registry

Adds to [0005](0005-one-door-guarded-by-the-check.md), [0014](0014-assets-registry.md) and [0124](0124-a-site-follows-an-index-and-fetches-what-changed.md). Replaces point 4 of [0127](0127-scale-steps-apis-and-maps-register-through-the-door.md): the door could not take a step or a brand out.

## Decision

1. **Two pages never share a route** (IR189). `:id`, `[id]` and `{id}` are one parameter whatever it is called, and a slash at the end makes no difference. `/a/:id` beside `/a/new` is allowed, since a router can tell them apart. `migrate upgrade` does not fix this: which page keeps the address is the site's to say.
2. **The brands' stylesheet is also sent in parts**, as the definition is (0124). `brands:index` lists `[name, hash]` in the order of the cascade, and `brands:part:<name>` holds one. The parts are cut where the generator writes them: one for each brand's own block, and one for each thing every brand shares. A follower shows the sheet only when every part matches the newest index. `followBrand` and `followDefinition` use them, and `onState` is still handed `brands`. The `brands` key is as it was, so an older site keeps working, and a newer site follows it where a registry has no index.
3. **The maintainer can take out a brand or a scale step**, with `remove.brands` and `remove.steps`. No record said who may. It is hard to undo, and the definition cannot show what a site's own code names, so it is the maintainer only (on a project, one of its owners). Never the default brand, and not while anything uses it: the refusal names what does. Only a step the definition added itself can go.
4. **The clean-up takes out only files that nothing has ever named.** A file's address holds the hash of its bytes, and a site built a month ago may still ask for it. The registry keeps no old versions and no list of releases, so of a file nothing names now it cannot tell whether something once did. It lists each new file in `uploads.json` and strikes it when an accepted change writes its hash, or when content handed in for a page (`PUT /content/<page>`) names it. Handed-in content is held in memory, so the strike is what lasts past a restart. `cleanUp: "list"` answers with what is left and writes nothing. `cleanUp` with those hashes takes them out. Any writer may, as with `remove.files`.

## Consequences

- A change to one brand sends its own part, the closing mark, and the dark, canvas or print part where that changed too. The dark sides of all brands are still one part.
- A file stored before `uploads.json` was kept is never listed. `remove.files` takes it out, on the word of whoever knows no site asks for it.
- A file that was taken out and uploaded again counts as new.
- Content that lives only in an outside system, and was never handed to this registry, is not seen. Nor is a site's own code that types a file's address. That is why the clean-up lists first.

## Not decided here

- Whether `remove.files` and `remove.assets`, which any writer may send today, should be held to the same proof.
