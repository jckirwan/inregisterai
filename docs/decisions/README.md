# Decision records

Each record says what was decided, why, and what follows from it, and names the box of the architecture it serves ([0003](0003-three-layers-each-a-base-plus-an-empty-registry.md)). A record is never rewritten to mean something else: a new record replaces it, and the old one's status says so.

| Record | Decision | Box |
|---|---|---|
| [0001](0001-record-decisions-here.md) | Decisions are recorded here | None (how the project works) |
| [0002](0002-not-a-component-library.md) | InRegisterAi is not a component library | All three layers |
| [0003](0003-three-layers-each-a-base-plus-an-empty-registry.md) | Three layers, each a base plus an empty registry | All three layers |
| [0004](0004-one-state-registry-register-and-listen.md) | Every layer registers into one state registry and listens to it | State: state registry and WebSocket |
| [0005](0005-one-door-guarded-by-the-check.md) | One door, guarded by the check | State: state registry (its door) |
| [0006](0006-first-paint-from-a-snapshot.md) | First paint from a built snapshot, live after | State: WebSocket; components: subscription |
| [0007](0007-brand-is-a-setting.md) | Brand is a setting | UI config and brand: base UI config, UI config registry |
| [0008](0008-pages-are-described.md) | Pages are described, not hand-written | Components: page registry |
| [0009](0009-blocks-hold-no-words.md) | Blocks hold no words of their own | Components: atoms, block registry |
| [0010](0010-atomic-levels-and-one-list.md) | Atomic levels and one list of building blocks | Components: atoms, block registry |
| [0011](0011-one-doorway-to-the-backend.md) | One doorway to the backend | State: API |
| [0012](0012-state-slices-keys-and-owners.md) | State slices, unique keys, one owner | State: UI only, API, state registry |
| [0013](0013-just-in-time-activation.md) | Just-in-time activation, asked for by name. Partly replaced by 0023: the answers a caller can get | State: state registry (JIT mode) |
| [0014](0014-assets-registry.md) | An assets registry in the brand layer | UI config and brand: assets, assets registry |
| [0015](0015-agnostic-icon-atom.md) | An agnostic Icon atom over registered icon sets | Components: atoms; UI config and brand: assets registry |
| [0016](0016-html-first-and-agnostic.md) | HTML first, and agnostic of the app's stack | Components: atoms; all targets |
| [0017](0017-accessibility-proved-by-tests.md) | Accessibility proved by tests | Components: atoms, block registry, page registry |
| [0018](0018-the-scanner-measures.md) | The scanner measures drift; it is not the product | None: outside the three layers, by design |
| [0019](0019-the-pixel-perfect-bar.md) | The pixel-perfect bar | All three layers |
| [0020](0020-any-label-can-carry-an-icon.md) | Any label can carry an icon | Components: atoms, block registry; UI config and brand: assets registry |
| [0021](0021-fonts-load-the-right-way.md) | Fonts are named by family and load the right way | UI config and brand: assets registry |
| [0022](0022-blocks-and-frameworks-that-own-the-dom.md) | Blocks and frameworks that own the DOM | Components: atoms, block registry |
| [0023](0023-state-pieces-tiers-file-and-one-api-cache.md) | State pieces register by owner, tiers live in one registry file, one API cache in the core, and the backend can say its data changed. Replaces 0013's answer set | State: state registry (JIT), UI only, API, WebSocket; components: page registry |
| [0024](0024-per-use-looks-are-named-steps.md) | A look set on one use is a named step from the brand | UI config and brand: base UI config, UI config registry; Components: atoms, block registry |
| [0025](0025-a-hosted-registry-holds-projects.md) | A hosted registry holds projects, one key each, and says which blocks are not in its release. Point 3 partly replaced by 0028 | State: state registry (its door, MCP); components: block registry |
| [0026](0026-migration-is-a-separate-tool-built-on-the-scan.md) | Migration is a separate tool built on the scan: it drafts a definition from findings.json and applies only codemods with one right answer | None: outside the three layers, by design |
| [0027](0027-the-migration-loop-is-a-prompt-and-a-doc.md) | The migration loop is a prompt and a guide, not a fourth tool | The registry service: MCP |
| [0028](0028-the-registry-owners-make-projects.md) | The registry's owners (the write key and `INREGISTER_MAINTAINERS`) make projects and give them new keys. Replaces 0025 point 3 | State: state registry (its door) |
| [0034](0034-owner-code-changes-need-the-maintainer.md) | Proposed: changing an owner's code through the door needs the maintainer (IR902) | State: state registry (its door), owners |
| [0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md) | Proposed: calls can go to other APIs, send headers from settings or secrets the site gives, fix values, and be turned by registered maps | State: API (the contract layer) |

## Adding one

Copy the shape of any record: a title that states the decision, **Status** and date, **Box**, then Context, Decision and Consequences. Number it one past the highest. Link it here. Write in plain words.
