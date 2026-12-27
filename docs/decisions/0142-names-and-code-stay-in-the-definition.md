# 0142. Names and code stay in the definition's own folders

**Status:** Accepted, 2026-12-27, with the merge of the pull request for #398 and #399. Adds to [0005](0005-one-door-guarded-by-the-check.md), [0126](0126-nothing-is-sent-that-fails-the-check.md) and [0127](0127-scale-steps-apis-and-maps-register-through-the-door.md)
**Box:** State: the state registry, and the one door

## Context

The registry keeps a definition as files. A card, a call, content and a brand each give a file its name, and a coded card names a file of code. One service may hold many projects side by side, each in a folder of its own. So where a name leads must be one rule, held in one place, and not a rule for each kind of thing.

## Decision

1. **One rule for a name that becomes a file.** Letters, digits, dots, hyphens and underscores, starting with a letter, a digit or an underscore, at most 100. The door holds every new name to it (IR913), and the check warns of one in a definition's own files (IR190). It only warns, since an older registry may already hold such a name: saved work with one is laid back at the next start, and the name still leads nowhere outside. A kind with a stricter rule, such as a brand, keeps it.
2. **One place decides where a file is written.** Every write and every removal asks for its place first. The place must really be in the definition's folder, with links followed (IR914). The one other place is a card's own file in a folder the owner names in `registerFrom`, where the card already is. Saved files laid back at start and a project's folder ask the same way.
3. **Two names that differ only in capital letters are not both written** (IR915), because some disks hold them as one file.
4. **Code is read from known folders only.** They are the definition, the folders in `registerFrom`, and the product's own web code. The file must be an ordinary file of at most 500,000 bytes. Anything else is a load problem (IR100), and the rest of the definition is still read.
5. **Only a coded card names code.** `targets` on any other card is refused at the door (IR916), warned of in files (IR191), and never read.
6. **A canned answer is served from what was read**, by the call's own name.

## Consequences

- A site whose atom's code is outside the definition names that folder in `registerFrom`, or moves the file.
- A definition with a name that breaks the rule still loads, and the check refuses it until it is renamed. `migrate upgrade` does not do this, since the new name is the site's to choose.
- A hosted registry answers a canned answer changed on its disk once it has taken that change, as with any other file.
