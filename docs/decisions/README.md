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
| [0014](0014-assets-registry.md) | An assets registry in the brand layer. Partly replaced by 0031: a picture from content may come by address | UI config and brand: assets, assets registry |
| [0015](0015-agnostic-icon-atom.md) | An agnostic Icon atom over registered icon sets | Components: atoms; UI config and brand: assets registry |
| [0016](0016-html-first-and-agnostic.md) | HTML first, and agnostic of the app's stack | Components: atoms; all targets |
| [0017](0017-accessibility-proved-by-tests.md) | Accessibility proved by tests | Components: atoms, block registry, page registry |
| [0018](0018-the-scanner-measures.md) | The scanner measures drift; it is not the product | None: outside the three layers, by design |
| [0019](0019-the-pixel-perfect-bar.md) | The pixel-perfect bar | All three layers |
| [0020](0020-any-label-can-carry-an-icon.md) | Any label can carry an icon | Components: atoms, block registry; UI config and brand: assets registry |
| [0021](0021-fonts-load-the-right-way.md) | Fonts are named by family and load the right way | UI config and brand: assets registry |
| [0022](0022-blocks-and-frameworks-that-own-the-dom.md) | Blocks and frameworks that own the DOM | Components: atoms, block registry |
| [0023](0023-state-pieces-tiers-file-and-one-api-cache.md) | State pieces register by owner, tiers live in one registry file, one API cache in the core, and the backend can say its data changed. Replaces 0013's answer set | State: state registry (JIT), UI only, API, WebSocket; components: page registry |
| [0024](0024-per-use-looks-are-named-steps.md) | A look set on one use is a named step from the brand. Extended by 0029 (tap size) and 0030 (type sizes) | UI config and brand: base UI config, UI config registry; Components: atoms, block registry |
| [0025](0025-a-hosted-registry-holds-projects.md) | A hosted registry holds projects, one key each, and says which blocks are not in its release. Point 3 partly replaced by 0028 | State: state registry (its door, MCP); components: block registry |
| [0026](0026-migration-is-a-separate-tool-built-on-the-scan.md) | Migration is a separate tool built on the scan: it drafts a definition from findings.json and applies only codemods with one right answer | None: outside the three layers, by design |
| [0027](0027-the-migration-loop-is-a-prompt-and-a-doc.md) | The migration loop is a prompt and a guide, not a fourth tool | The registry service: MCP |
| [0028](0028-the-registry-owners-make-projects.md) | The registry's owners (the write key and `INREGISTER_MAINTAINERS`) make projects and give them new keys. Replaces 0025 point 3 | State: state registry (its door) |
| [0029](0029-tap-targets-the-aa-floor-and-a-brand-choice.md) | Tap targets: the product floor is WCAG 2.2 AA 2.5.8 (24px, or the spacing exception), and each brand picks its own size at or above it. Extends 0024 (IR512). Extended by 0038 (tap steps on one use) | UI config and brand: base UI config; Components: atoms (the WCAG gate) |
| [0030](0030-brands-set-their-own-type-sizes.md) | Brands set their own type sizes, held by readability floors (body 14px, small 12px, 4.5 to 1 at every size). Extends 0024 from space to type | UI config and brand: base UI config, UI config registry |
| [0031](0031-content-may-supply-a-picture-address-from-listed-hosts.md) | Content may supply a picture's address, only from hosts the definition lists, with alt text required. Partly replaces 0014, for content pictures only | Components: atoms (`image`); UI config and brand: assets registry |
| [0032](0032-print-looks-are-brand-settings.md) | Print looks are brand settings, and each block says whether it is on paper | UI config and brand: base UI config, UI config registry; Components: page registry |
| [0033](0033-a-draft-is-built-on-the-release-and-writes-only-what-can-pass.md) | A migration draft is built on the release and writes only what can pass; `generate` writes a typed `word()`. Replaces parts of 0026 | None: outside the three layers, by design |
| [0034](0034-owner-code-changes-need-the-maintainer.md) | Changing an owner's code through the door needs the maintainer (IR902) | State: state registry (its door), owners |
| [0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md) | Calls can go to other APIs, send headers from settings or secrets the site gives, fix values, and be turned by registered maps | State: API (the contract layer) |
| [0036](0036-fonts-follow-the-site-and-files-go-through-register.md) | Font-synthesis is the brand's to set, font settings are prefixed in the stylesheet, a font the site loads is registered by family, and `register` may carry files. Replaces a line each of 0014 and 0021 | UI config and brand: assets registry |
| [0037](0037-capture-reads-the-rendered-site.md) | `migrate capture` reads a running site, in its own module apart from draft and fix, and drafts a brand that passes the check, listing every value it cannot fit. Extends 0026 and 0033 | UI config and brand: the brand draft; the migration tool stays outside the boxes |
| [0038](0038-a-tap-size-for-one-use.md) | One use of a pressed block may name a step of the `tap` scale (`compact`, `roomy`), each a brand setting held to the 24px floor. Extends 0029 and 0024 | Components: atoms, block registry; UI config and brand: base UI config |
| [0039](0039-settings-that-go-together-and-a-button-size-of-words.md) | A card says which settings go together or fight on one use (`together`, IR136), and a button's `size` is the size of its words. Retires the button's old `size: small` early | Components: atoms (link, outside-link, button), block registry |
| [0040](0040-layout-steps-per-screen-and-motion-on-view.md) | Proposed: space steps per screen, frame, measure and stagger scales, row spread and align, columns split, an inline list, `otherwise`, motion on view one after another, and settings that fight refused as `together` rules (IR136, 0039). Extends 0024 | Components: atoms, the page drawer; UI config and brand: base UI config |
| [0041](0041-a-surface-for-one-use-and-settings-that-fight.md) | Proposed: a surface for one use is a step naming a brand surface (`inverse` swaps the page's own pair), blur and dialog height are steps, a picture out of sight holds its address, and a dialog's full width and a height step are refused together as a `together` rule (IR136, 0039). Extends 0024 | UI config and brand: base UI config; Components: atoms, block registry |
| [0042](0042-a-page-backdrop-from-brand-colours-and-site-steps-in-the-middle.md) | Proposed: a page backdrop of up to three glows built from brand colours, held by every floor on the page and off in print and forced colours (IR518); a site may place its own step in the middle of a growing scale with `after` (IR510 holds it) | UI config and brand: base UI config, UI config registry |
| [0044](0044-named-shapes-fixed-by-the-product.md) | Proposed: named shapes such as `rich-text` are fixed by the product and read as their tree spelled out, in maps, calls and every other shape | State: API (the contract layer) |
| [0045](0045-block-utilities-carry-the-ir-prefix.md) | Proposed: every utility a block writes has `ir:` in front, and every other class starts with `ir-`, so a site's own Tailwind reading the blocks' code makes no rule for them. Adds to 0016 and #78 | Components: atoms, block registry |
| [0046](0046-a-page-draws-before-its-calls-answer.md) | Proposed: a page draws before its calls answer, reads where each call is as `status.<name>` (pending, ready, error), holds back a part that reads a call until it answers, and a failed call ends its wait. Adds to 0023 | State: API; Components: page registry (the page drawer) |
| [0047](0047-an-inverse-panel-keeps-brand-colours-and-overlays-take-steps.md) | Proposed: an inverse panel keeps four brand colours of its own (panel, accent, card, edge), each with a floor; a dialog and a drawer take padding, corners, edge, a brand fade, a still head and a scrolling body, a title tone and icon, and tab reset; tabs take a number tone, size and room as steps, a list a separator tone. Extends 0041 | UI config and brand: base UI config; Components: atoms, block registry |
| [0048](0048-where-a-link-opens-quiet-edges-short-text-buttons-and-pictures-from-answers.md) | Proposed: every block that draws a link takes `opens: here | new`, told in words and a symbol, refused on blocks that are no link (IR139); an outside link may drop its line when bold; a quiet button may have a faint edge; icons in buttons take a size and tone; a close button may be a bare symbol; a text button may be as short as its words; tags and badges take weight and corners, and a filled tag may have no edge; a picture may come from a call's answer (IR832), be cut to a height, placed, and link to its full size. Changes a line each of 0024 and 0031 | Components: atoms, block registry; UI config and brand: base UI config; State: API |
| [0049](0049-type-per-screen-and-a-backdrop-apart-from-the-frame.md) | Proposed: type size and line height take a step per screen; the page backdrop is apart from the frame, with its own `backdrop` switch, a brand page padding, a grain (IR518), the document canvas and selection colours (a floor, 4.5). Extends 0040 and changes one line of 0042 | UI config and brand: base UI config; Components: the page drawer |

## Adding one

Copy the shape of any record: a title that states the decision, **Status** and date, **Box**, then Context, Decision and Consequences. Number it one past the highest. Link it here. Write in plain words.
