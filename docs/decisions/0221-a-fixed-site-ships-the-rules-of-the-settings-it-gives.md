# 0221. A site fixed at build time ships the rules of the settings it gives

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer's yes, and a fixed site that places atoms in code of its own.
**Box:** Components: atoms (the shared stylesheet)

Changes what [0089](0089-a-site-may-be-fixed-at-build-time.md) trims from the stylesheet. Its other points stay.

## Context

A fixed site kept every rule of each atom it used. A button on one page brought the rules of each of its looks and sizes. The atoms of 0.25.0 have many more settings than before, and the sample site's stylesheet passed its gzipped budget by about 6 KB. The budget stays.

## Decision

- **The release says which settings each class needs**, in `web/ir-atoms.needs.json`. Only `generate` reads it, for a fixed site. No browser loads it.
- **It is read off what the atoms draw.** `bun run saved-html` draws each atom with one setting at a time, with every value of every setting beside every value of every other, and with mixes of half the settings. A class needs the settings that every drawing with it had.
- **A class the code puts on needs nothing.** That is what the drawer, a behaviour or a press writes, and what an atom's file says that no drawing showed. A class the list does not name stays.
- **A rule goes only when no atom on the site can write its class**: each needs a setting the site never gives that atom. A setting is given by a use, its words, a variant it picks, or a bind, which counts with every value. A name the code sets on an element, or a behaviour says, is given to every atom.
- **An atom in `keep`, or named by its tag in the site's own coded atoms, keeps every rule.**
- **A rule that needs an attribute or a class of the product's own that only left-out code says goes too.**
- **The site's own mixes of three or more settings are drawn while it is built.** The list holds every pair, not every three. So `generate` draws each distinct mix the site's pages and compositions give an atom, with the release's server drawer, and keeps every class it writes. A setting read from data is drawn with each of its values.
- **Where such a mix cannot be drawn, the atom keeps every class.** That is a value from data that cannot be listed, such as a number or a list, more than 256 drawings for one use or 3,000 for a build, or a drawing that fails. `generate` names those atoms.
- **Only the drawer that ships beside the running command is ever run, and only when it is of the release the site's library is built from**, with an empty folder and none of the build's environment, so nothing a definition or a folder it names chose is run; otherwise every class of those atoms stays.
- **Where in doubt, the rule stays.** A release without the list keeps every class of a kept atom.

## Consequences

- **An atom your own code places or draws goes in `keep`, even when a page uses it too.** Code may give it a setting no page gives, and `generate` cannot read that. Its rules for that setting would not be there. This is new.
- Settings given in two uses of one atom count together, so a class that takes both stays though no one use takes it.
- A mix that takes three settings is kept because the site's own use of it is drawn, not because the list knows it.
- Drawing the mixes adds under a second to most builds. 1,600 mixes took 1.9 seconds.
- A mix made of two uses, or by code, is not one use's mix. Code of your own is covered by `keep`.
- The list is drawn in a process of its own, so what drawing holds on to is let go. It adds about a minute to the recorder.
