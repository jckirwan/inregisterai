# Architecture

InRegisterAi has two paths. The build path turns the definition into what each platform needs. The live path serves the definition from a running registry and sends each accepted change to every site that follows it.

## The packages

| Package | Folder | What it does |
|---|---|---|
| definition | `packages/definition` | Reads a definition folder into memory. Holds the types, the shorthand (a shorter way to write a card) and `format`, which rewrites files in it |
| check | `packages/check` | The check. Walks the definition and returns problems, each with a code, a place and a fix |
| generate | `packages/generate` | Writes what each platform needs. Also holds `find`, the card schema, and the code behind `bun run docs` |
| web | `packages/web` | The web target: the blocks as custom elements, the page drawer, the backend contract layer, `followDefinition` and `followRegistry`, drawing on a server |
| service | `packages/service` | The registry: one door for every change, the MCP server, the HTTP pages, the WebSocket, sign-in, storage, and its own gateway for site tokens |
| gateway | `packages/gateway` | The gateway a site mounts on its server: calls by name, every token held on the server, the visitor's session in an HttpOnly cookie ([0060](decisions/0060-the-signed-in-visitor-and-the-gateway.md)) |
| release | `packages/release` | Builds a release a site can use with none of this source, also as the npm package `@inregisterai/release` |
| migrate | `packages/migrate` | Starts a site's move from a scan's findings |
| scan | `packages/scan` | Reads ordinary app code and finds what should have come from the definition |

The sample lives in `definition/` and `registered/`. Two demo apps, `apps/react-demo` and `apps/plain-demo`, draw it. `apps/messy-app` is made-up drifted code for the scanner to read.

## The four layers and what holds them

InRegisterAi is four layers. Each is a product base plus an empty registry the customer fills, all registering into one state registry and followed live through a subscription. The first three are from [0003](decisions/0003-three-layers-each-a-base-plus-an-empty-registry.md) and keep their shape and order. The fourth, content, language and region, sits below them and follows the same two paths ([0054](decisions/0054-a-fourth-layer-content-language-and-region.md)). Behaviours and the behaviour registry, and atoms as the only coded blocks, are from [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md). The base holds atoms and behaviours only: every composition is a recipe a site registers ([0062](decisions/0062-the-product-ships-atoms-and-recipes.md), [recipes guide](recipes.md)). Every issue names one of these boxes.

```mermaid
flowchart TB
    Connectors["A site's own code, not a box:<br/>connectors to its API tool"]:::own
    SignIn["A site's own code, not a box:<br/>sign-in with its provider"]:::own
    classDef own stroke-dasharray: 5 5
    subgraph State["State layer"]
        UIOnly["UI only<br/>local state, overlay stack"]
        API["API"]
        Gateway["Gateway<br/>holds every token"]
        Visitor["Signed-in visitor"]
        WS["WebSocket"]
        Deriv["Derivations"]
        Effects["Effects and timing"]
        Constraints["Constraints"]
        StateReg[("State registry<br/>everything registers here, JIT")]
    end
    subgraph Brand["UI config and brand layer"]
        BrandSub["Subscription"]
        BaseConfig["Base UI config<br/>with conditions"]
        Assets["Assets: fonts, icons, images"]
        ConfigReg[("UI config registry")]
        AssetReg[("Assets registry")]
    end
    subgraph Components["Components layer"]
        CompSub["Subscription"]
        Atoms["Atoms, the only coded blocks"]
        Behaviours["Behaviours: focus, roles, tips,<br/>live regions and timed dismiss"]
        Recipes["Recipes: ready compositions<br/>a site registers, found by MCP"]
        BlockReg[("Block registry: the site's compositions")]
        PageReg[("Page registry")]
        BehaviourReg[("Behaviour registry")]
    end
    subgraph Content["Content, language and region layer"]
        ContentSub["Subscription"]
        Words["Words and languages"]
        Formatters["Formatters"]
        Messages["Messages"]
        ContentReg[("Content registry")]
    end
    ConfigReg --> StateReg
    AssetReg --> StateReg
    Recipes -. a site registers one .-> BlockReg
    Recipes -. variant sets name looks .-> BlockReg
    BlockReg --> StateReg
    PageReg --> StateReg
    BehaviourReg --> StateReg
    ContentReg --> StateReg
    StateReg --> WS
    API -- calls by name --> Gateway
    Visitor -. clears on sign-out .-> API
    Connectors -. register into .-> API
    Connectors -. or into .-> Gateway
    SignIn -. adapter .-> Gateway
    WS --> BrandSub
    WS --> CompSub
    WS --> ContentSub
    Behaviours -. reads motion and timing .-> BaseConfig
    BlockReg -. compositions use<br/>atoms and behaviours .-> Behaviours
```

Arrows into the state registry are registrations. Arrows out of the WebSocket are the live path to each layer's subscription. A dashed node is code a site owns, outside the layers. The diagram shows the boxes, not their status. This gap map says what holds each box today: built, partial or missing. A row with something missing names an open issue; its closed ones are the history. [#399](https://github.com/jckirwan/inregisterai/issues/399) holds what has no issue of its own.

| Layer | Box | Status | What holds it today | What is missing | Issue |
|---|---|---|---|---|---|
| State | UI only | Built (web) | `definition/state/<owner>.json`: one file per owner, with its slices (a shape, how long they are kept, sharing across tabs) and its actions; `planOf`. Activation at run time: `packages/web/src/contract/activation.ts`, `store.ts`, `keep.ts` ([0023](decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)) | Other targets | [#23](https://github.com/jckirwan/inregisterai/issues/23), [#91](https://github.com/jckirwan/inregisterai/issues/91) |
| State | API | Built (web) | `definition/contract/` calls and actions, the generated typed client, `createContractLayer`, the stand-in backend. One shared cache in the core, and actions that name the calls they make out of date with `invalidates` (`packages/web/src/contract/cache.ts`, `layer.ts`; [0023](decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)). A site's own way of calling a backend registers as a connector, given to `createClient` (`packages/web/src/contract/connector.ts`; [0096](decisions/0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md)), with nine [API recipes](recipes.md#api-and-sign-in-recipes). A call may name only its API and whether it reads (IR673). A read is stopped when nobody can use its answer. A site's own stream, such as a GraphQL subscription, may keep a call live (`packages/web/src/contract/live.ts`; [0098](decisions/0098-a-call-may-stay-live.md)). For a call whose token the gateway adds, the site's gateway holds the stream while the session lasts (`packages/gateway/src/streams.ts`, `packages/web/src/contract/gateway-live.ts`; [0159](decisions/0159-the-gateway-may-hold-a-calls-stream.md)). A page's call input follows shared state, so a list its API searches, sorts and pages is definition ([0088](decisions/0088-a-call-may-follow-shared-state.md); [guide](paged-lists.md)) A call is sent only under its address: the check holds the path (IR685), and the generated client and the gateway hold it again. A call that writes may take a `file`, sent as a form, by a connector or through the gateway (IR690; [0158](decisions/0158-a-call-may-send-files.md)). APIs and maps register through the door ([0127](decisions/0127-scale-steps-apis-and-maps-register-through-the-door.md)). Calls, APIs and maps never change on a running site: they come with a build ([0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md)). | Other targets. A stream through the gateway reaches a backend that streams over HTTP, not one with a socket | [#23](https://github.com/jckirwan/inregisterai/issues/23), [#237](https://github.com/jckirwan/inregisterai/issues/237), [#383](https://github.com/jckirwan/inregisterai/issues/383), [#91](https://github.com/jckirwan/inregisterai/issues/91), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| State | Tiers file and the maintainer-only door rule | Built | `definition/state/tiers.json` lists the `always` owners. The door refuses a change to it unless the writer is a signed-in maintainer (`INREGISTER_MAINTAINERS`, IR901, `packages/service/src/registry.ts`) ([0023](decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)) | | [#23](https://github.com/jckirwan/inregisterai/issues/23) |
| State | Backend change signal | Built | The backend posts to `POST /changed` with its own key. `/live` sends the signal only to sites subscribed to that entry (`packages/service/src/live.ts`). It carries a tag for the version the data now has, never the version itself, and a page that has that version asks nothing. An entry past the first 16 of a call may be asked once more (0148) ([0023](decisions/0023-state-pieces-tiers-file-and-one-api-cache.md), [0148](decisions/0148-one-question-has-one-request-on-its-way.md)) | | [#23](https://github.com/jckirwan/inregisterai/issues/23) |
| State | Gateway | Built | `packages/gateway`: a site mounts it; calls to an API with a session source go to it by name, and it adds the token on the server. Refreshes once on 401, then signs out. The registry's own, for `site-token` only: named reads to the API's own public address, rate-limited, per project, tokens never shown back (`packages/service/src/gateway.ts`), and kept past a restart, sealed with the owner's key, when one is set (`packages/service/src/sealed.ts`, proposed in [0136](decisions/0136-the-registry-gateway-could-keep-tokens-sealed.md)). A site's connectors send through it: it adds the token inside `send`, which goes only under the API's own address (0096). `limitCallers` gives its limit to a sign-in route. Session sources in `contract/apis.json`, rules IR640 to IR654 ([0060](decisions/0060-the-signed-in-visitor-and-the-gateway.md)) | | [#114](https://github.com/jckirwan/inregisterai/issues/114), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| State | Signed-in visitor | Built (web) | The product's `visitor` slice (`packages/web/src/contract/visitor.ts`), only when an API takes a visitor's session. Sign-out clears every visitor answer and slice; `ir-page` holds a page that `needs: signed-in` and draws the `signIn` step ([0060](decisions/0060-the-signed-in-visitor-and-the-gateway.md)). Sign-in recipes for [OpenID Connect and SAML 2.0](sign-in.md#sign-in-recipes) What has to do with a visitor changes only with a build, and a page's contract is read before the page is drawn, so nothing of theirs is held as public ([0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md)). | Other targets. The sign-in recipes are tested against [Keycloak](sign-in-providers.md), and not against a provider that needs an account | [#114](https://github.com/jckirwan/inregisterai/issues/114), [#91](https://github.com/jckirwan/inregisterai/issues/91), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| State | WebSocket | Built | `/live` in `packages/service/src/live.ts`: sends only keys whose value changed. A site keeps drawing its last good definition when the registry sends one it cannot draw (`packages/web/src/last-good.ts`, `whyNotDrawable`), and `/health` says `ok: false` when the definition fails the check ([#247](https://github.com/jckirwan/inregisterai/issues/247)) `followDefinition` follows an `index` of hashed pieces and fetches only those that changed. It swaps only when every piece matches the newest index ([0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md)). A site follows its project on a hosted registry with a one-time code: its own gateway holds the key and hands the browser only the code, and `inregister draw --follow` asks with the key itself ([0123](decisions/0123-a-site-gets-its-live-code-from-its-own-gateway.md)). The brands' stylesheet is sent in parts ([0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)). | | [#380](https://github.com/jckirwan/inregisterai/issues/380), [#386](https://github.com/jckirwan/inregisterai/issues/386), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| State | State registry (JIT) | Built (web) | The registry service holds the definition and serves keys live (`stylesheet`, `brands`, `definition`, pages, `plan`). Tiers, and the four answers *ready*, *pending*, *absent* and *error*, in `packages/web/src/contract/activation.ts`. Pages list what they `activates` and `warms` ([0013](decisions/0013-just-in-time-activation.md), [0023](decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)) `/live` serves an `index` and one `def:<piece>` key each. App state is the piece `def:app`, and `layer.setContract` takes it into a running site, owner by owner ([0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md)). Nothing that fails the check is sent: content handed in, files changed outside the door and a restore are held to it, on a hosted registry ([0126](decisions/0126-nothing-is-sent-that-fails-the-check.md)). A new place for a login or a secret needs the maintainer (IR906, [0127](decisions/0127-scale-steps-apis-and-maps-register-through-the-door.md)). Canned answers are held to what their call returns (IR686). Every write and removal is held to the definition's own folder ([0142](decisions/0142-names-and-code-stay-in-the-definition.md)). | An owner with code, a new call, and what has to do with a signed-in visitor wait for a build | [#23](https://github.com/jckirwan/inregisterai/issues/23), [#381](https://github.com/jckirwan/inregisterai/issues/381), [#382](https://github.com/jckirwan/inregisterai/issues/382), [#384](https://github.com/jckirwan/inregisterai/issues/384), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| UI config and brand | Base UI config | Built | `packages/definition/base/brands/` (`shared.css`, `floors.json`, `optional.json`, `scales.json`, `kinds.json`), under every definition: a release carries a copy. One neutral brand ships, and a new project starts from it ([0132](decisions/0132-the-base-config-is-the-products-with-one-neutral-brand.md)). Every setting the product reads says its kind, with a least and a most or a scale (IR536, IR537, [0129](decisions/0129-every-optional-brand-setting-says-its-kind.md)). A brand sets its own button and field heights and padding, and its tick, switch and slider sizes, apart from the tap size and held by the 24px floor (IR512); fields, buttons and cards take a `maxwidth` step (`scales.json`). A section may be filled with the action colour, a wash step ([0090](decisions/0090-a-section-filled-with-the-action-colour.md)), and a dark area keeps what is drawn in it readable, held by IR528 ([0091](decisions/0091-a-dark-area-keeps-what-is-drawn-in-it-readable.md)). A brand says what an inverse panel's words are with `--inverse-text`, and a dark side that never chose a large fill is warned when it comes out light (IR547, [0146](decisions/0146-what-inverse-looks-like-is-the-brands-choice.md)) A length typed between two of its setting's steps is a warning (IR548, [0138](decisions/0138-brand-lengths-on-steps.md)) | Nothing | [#228](https://github.com/jckirwan/inregisterai/issues/228), [#387](https://github.com/jckirwan/inregisterai/issues/387), [#388](https://github.com/jckirwan/inregisterai/issues/388), [#491](https://github.com/jckirwan/inregisterai/issues/491) |
| UI config and brand | UI config registry | Built | A definition's own brands in its `brands/` (the sample's are `a`, `b` and `c`), with its own additions to the base. Brands and scale steps register through the door, are checked (IR5xx) and reach sites over `/live` ([0127](decisions/0127-scale-steps-apis-and-maps-register-through-the-door.md)). A shadow scale (`--shadow-none` to `--shadow-top`) names how high a surface sits; a card, a button or a window takes a step per use, and the brand's per-part shadows point at steps (#235). The maintainer takes out a brand or a step nothing uses ([0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)) | | [#383](https://github.com/jckirwan/inregisterai/issues/383), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| UI config and brand | Assets | Built | Icon sets: Lucide as the base (`packages/definition/base/icons/`), Material in the sample (`definition/assets/`), each brand picks one with `--icon-set`. Fonts: the registry serves each brand's WOFF2 files and writes the `@font-face` rules with matched fallbacks ([0021](decisions/0021-fonts-load-the-right-way.md)). Images and logos: named assets with a picture per brand, alt text or a decorative mark, drawn by the `image` block, which shapes each use with named steps ([0024](decisions/0024-per-use-looks-are-named-steps.md)) | | [#22](https://github.com/jckirwan/inregisterai/issues/22), [#36](https://github.com/jckirwan/inregisterai/issues/36), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| UI config and brand | Assets registry | Built | Icon sets, fonts and images register through the door (MCP `register`, `assets.iconSets`, `assets.fonts`, `assets.images`), checked by area 8 (IR801 to IR824). Files are stored by SHA-256 and served at hashed, immutable addresses (`PUT` and `GET /assets/files`). A clean-up lists, then removes, the files nothing has named since they were uploaded ([0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)) | | [#22](https://github.com/jckirwan/inregisterai/issues/22), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| UI config and brand | Subscription | Built (web) | `followDefinition` and `followRegistry` take the `brands` key, `followBrand` one brand. Native targets get generated settings | | |
| Components | Atoms | Built | The atoms in `definition/atoms/` and `packages/web/src/blocks/`, `overlay` and `option-group` among them, and the site's own coded blocks in `registered/`. Atoms are the only coded kind: every block and page is a composition ([0066](decisions/0066-atoms-blocks-and-pages.md), [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md), #174, #180). Each atom makes its control once and keeps it, and is told its role; an atom that holds other blocks may give them a look from a closed list ([0055](decisions/0055-looks-for-slotted-content-on-atoms.md)). Every icon, in the Icon atom and inside other blocks, is drawn from the brand's set ([0015](decisions/0015-agnostic-icon-atom.md)). The Image atom draws a registered image (`definition/atoms/image.json`). A text field takes a placeholder word and a starting value, the browser's own select a placeholder word, and a date or time field stays inside its card in Safari on a phone (#228) The check holds this: an atom's code may not write markup or looks as text, a site may not code a second copy of a product atom, a coded card above atom level is refused, and an atom makes no other atom and is built on none (IR707, IR718 to IR722, [0128](decisions/0128-an-atoms-code-is-read-and-only-atoms-are-coded.md)). The files it imports from its own folder are read too. A site's atom draws one new thing: a reason in `alsoMakes` covers the parts of one product atom, never a whole one or two (IR723, [0137](decisions/0137-a-sites-atom-and-also-makes.md)). | | [#174](https://github.com/jckirwan/inregisterai/issues/174), [#180](https://github.com/jckirwan/inregisterai/issues/180), [#228](https://github.com/jckirwan/inregisterai/issues/228), [#385](https://github.com/jckirwan/inregisterai/issues/385), [#464](https://github.com/jckirwan/inregisterai/issues/464) |
| Components | Block registry | Built | `definition/compositions/`, folders named in `registerFrom` (the recipes the site uses, `recipes/<name>/blocks`, and its own coded blocks in `registered/`), MCP `register`. Since 0062 the product ships no composition in its atoms folder (`definition/atoms/` since 0066): dialog, tabs, menu, tooltip and the rest are recipes. A composition attaches behaviours to atoms, names its parts with `handle`, and a page may set a setting on a part unless the owner locked it in `locks.json`. `passes` is retired: a card that still writes it is refused (IR142). The dialog and drawer open by their handle on the overlay stack ([0056](decisions/0056-a-composed-window-is-opened-by-its-handle.md)); outlets pick a page's blocks by key and a choice has one owner ([0057](decisions/0057-keyed-outlets-one-owner-for-a-choice-and-grouped-sidebars.md)). Menus and choices are compositions too (#227): `listbox-select` (a select the page draws, beside the browser's own `select`), `menubar`, `toggle-group` and `nav-disclosure`; a menu's items may tick, pick one or open a submenu. So are the overlays a common UI kit has (#226): the tooltip, a popover whose panel is a dialog, a menu whose words are read as words, the dialog's alert kind, description, first focus and leaving out its close button, a drawer's footer, a trigger that shows only its icon, and the toast, back from the left-out list ([0061](decisions/0061-a-toast-that-waits-for-the-reader.md)). A site that does not follow a registry may be fixed at build time and ship only what its pages reach; the registry and `find` stay whole ([0089](decisions/0089-a-site-may-be-fixed-at-build-time.md)) | | [#174](https://github.com/jckirwan/inregisterai/issues/174), [#226](https://github.com/jckirwan/inregisterai/issues/226), [#227](https://github.com/jckirwan/inregisterai/issues/227), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| Components | Recipes | Built | `recipes/<name>/`: the composition card a site registers, `recipe.json` (the shadcn/ui, MUI or MUI X components it matches, with `importFrom`, the measured visual and behaviour parity, and notes) and two small pictures a measured match. `find` and `get` give them over MCP, `register` takes the card ([0062](decisions/0062-the-product-ships-atoms-and-recipes.md), [recipes guide](recipes.md)). The sample site registers the ones it uses in `definition/inregister.json` (recipes are not shown on the public site). `step-marker` and `carousel` use the `steps` list look and the `slides` behaviour ([0087](decisions/0087-a-step-marker-is-a-list-look-and-slides-move-only-when-asked.md)). `calendar` and `date-range` use the coded `day-grid` atom ([0086](decisions/0086-a-calendar-is-one-coded-grid-and-two-recipes.md)). `bun run parity` measures each figure again in CI, beside the library's own component, and a match or recipe with nothing measured says why ([0166](decisions/0166-parity-is-measured-in-the-repository.md)) | | [#236](https://github.com/jckirwan/inregisterai/issues/236), [#510](https://github.com/jckirwan/inregisterai/issues/510) |
| Components | Variants | Built | A variant set (card kind `variants`, [0063](decisions/0063-a-variant-is-a-named-look-for-one-block.md)) names looks for one atom, shipped as a recipe or sent through MCP `register` (written to `variants/`, found and read by `find` and `get`). The loader gives the block a `variant` setting, the renderer merges it, the check holds it to steps (IR174, IR175). 34 of the 69 atoms have a set, and [the guide](variants.md#atoms-with-no-set-and-why) says why the other 35 have none. A test holds the list. | | #241, [#473](https://github.com/jckirwan/inregisterai/issues/473) |
| UI config and brand | Looks that were gaps | Built | Settings added so a variant or a page can say a look: `unseen` on a text or field label (read aloud, not drawn), `overhang` on a layer (a count on the corner of an icon), `labelplace: inside` on a text field (a floating label), `look: track` on tabs, `iconalone`, `wash` and `outline` on a toggle button, a width step on a button that opens a list, `--tag-height` for a tag apart from a badge, a switch knob that hangs over its track with its own shadow and on colour (`--switch-thumb`, `--switch-thumb-shadow`, `--switch-thumb-on`, `--switch-track-on-mix`, #244), a tooltip arrow that follows the side the note sits on (`--tip-arrow-size`, #245), a halo round a checkbox, a radio and a switch knob on hover and focus (`--halo-size`, `--halo-tint`, #246), a tab's height, words and chosen colour (`--tab-height`, `--tab-weight`, `--tab-weight-selected`, `--tab-selected-text`), a row height and a symbol size each brand sets (`--row-height`, `--icon-size`), a tooltip's words, corners and room (`--tip-size`, `--tip-radius`, `--tip-padding-inline`, `--tip-padding-block`), a `weight`, `tone`, `wash`, `outline` and `fieldheight` on a button (a select's trigger drawn as a field), an `iconsize` and `icontone` on an icon and a `tone` on an icon button, a second button's own edge (`--button-secondary-border-width`), a slider's rail and thumb fill (`--slider-rail`, `--slider-thumb-surface`, `--slider-thumb-hover`), and a table's header weight and rule, a caption below or unseen and a cell padding step. A press that spreads from the point that was pressed (`--press-wash`), a halo round a box the browser draws too, a select's label on its edge (`labelplace: raised`), words between the steps of a breadcrumb (`separator`, with a tone), and a variant set on a composition | | #248, #258, #267, [#478](https://github.com/jckirwan/inregisterai/issues/478) |
| Components | Page registry | Built | `definition/pages/`, drawn to HTML5 by `render-page.ts` and served at `/pages/<name>`. A page a server drew can carry the styles of its first paint, and answer a press on a dialog's button or a tab before its code arrives (0144, 0145). A site whose server is not JavaScript gets the same HTML, with its own data, from `inregister draw` beside it, which follows the registry (`packages/service/src/draw-service.ts`, [0085](decisions/0085-a-site-in-any-language-asks-the-one-renderer-beside-it.md)). One composition is drawn by itself too, for a post of the site's own, with as many on the page as it likes (`renderBlockToHtml`, `drawBlocks`, `packages/web/src/render/block-page.ts`, [0149](decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md)). For a site whose host has no Node, the same service can draw public blocks on another machine. It is off unless started with `--hosted`, until 0149 is accepted. A block editor's browser draws the same HTML in a worker when a post is saved (`packages/web/src/block-drawer.ts`), and a site holds it to a list read off the drawer before it shows it (`packages/web/src/saved-html.ts`, `tools/saved-html`, [0170](decisions/0170-an-editor-draws-the-blocks-it-saves.md), proposed). A page is the top-level composition, kept up to date by one live, keyed runtime (`packages/web/src/render/live.ts`). A page lists what it activates and warms, held to a budget by the check ([0023](decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)) A long page is drawn in steps ([0121](decisions/0121-a-long-page-is-drawn-in-steps.md)). A page a server drew wakes its atoms a few at a time, and its HTML says what each control holds, never a secret ([0147](decisions/0147-a-served-page-wakes-a-few-atoms-at-a-time.md)); `bun run wake-cost` holds the cost on a slow phone to a budget. Two pages that share a route are refused (IR189, [0135](decisions/0135-pages-keep-their-own-routes-and-the-door-takes-out.md)). | | [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| Components | Subscription | Built (web) | `followDefinition` fetches the pages and blocks that changed. Drawn pages have their own keys over `/live` | | |
| Content, language and region | Words and languages | Built | `packages/definition/base/words/`, the product's own words in English, Spanish and French, and `definition/words/` for the site's, which win. Plural rules ([0054](decisions/0054-a-fourth-layer-content-language-and-region.md), [0139](decisions/0139-the-base-of-words-is-the-products.md)) | | [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| Content, language and region | Formatters | Built (web) | `definition/formatters.json`: ten coded kinds on `Intl` (number, money, percent, duration, compact, ordinal, list, relative-time, date, unit), named by a bind's `as`, with worked cases per language ([0067](decisions/0067-formatters-by-name-in-the-content-layer.md)); `packages/web/src/format.ts`; one missing-value word `format.missing`; the page drawer's `region`; `amount` and the pagination page window go through it; sentences from parts are words with formatted blanks, the blank `count` picking the form by plural or ordinal rules; IR208, IR209, IR314 to IR316 | Other targets. A unit is written, never changed to another | [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| Content, language and region | Messages | Built (web) | The words of a constraint, found by its name, in each language, shown on the field or in its `field-error` ([0125](decisions/0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md)). What is said of a call that waits, fails or finds nothing is a word of the page, shown by its status ([0140](decisions/0140-messages-apart-from-constraints.md); [guide](definition-format.md#what-a-person-is-told-about-a-call)) | Other targets | [#391](https://github.com/jckirwan/inregisterai/issues/391), [#91](https://github.com/jckirwan/inregisterai/issues/91), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| Content, language and region | Content registry | Built | Page content read by pages. Words, languages, formatters and regions register through the door ([0164](decisions/0164-regions-register-through-the-door.md), Proposed) | | |
| Content, language and region | Subscription | Built (web) | Words are pieces of the definition, followed by `followDefinition` ([0124](decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md)), and are inside each page key (`page:<name>:<language>`) | | |
| State | Local state and overlay stack | Built (web) | A composition's `local` values and `{ "raise" }` events in the live runtime (`packages/web/src/render/local.ts`); one overlay stack in UI-only state (`packages/web/src/contract/overlays.ts`); rules IR145 to IR149 and IR309 ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) | Other targets | [#171](https://github.com/jckirwan/inregisterai/issues/171), [#91](https://github.com/jckirwan/inregisterai/issues/91) |
| State | Derivations | Built (web) | Named helpers composed through args: a small closed set of operations on lists, numbers, groups and yes or no, with shapes that flow (`value`, `keepsShape`) and IR310 to IR313 and IR317 to IR320 ([0069](decisions/0069-a-small-set-of-named-operations-composed-through-args.md)). A list is filtered by named tests on its items' fields (`where`), sorted by a field (`sorted`), put in groups by one (`grouped`), and asked for the values of a field (`values`); typed numbers are read (`read-number`) ([0074](decisions/0074-filter-sort-and-search-a-list-by-named-tests.md)); see [the helpers reference](reference/helpers.md). Tests may pass when any one does, and look in several fields ([0133](decisions/0133-groups-any-of-and-a-search-over-several-fields.md)), and one field may be added up, over a list or in each group ([0155](decisions/0155-a-total-of-one-field-for-each-group.md)). A site registers its own as steps made of these, proved by their cases at the door, found with `find` and followed live: IR318, IR322 to IR327 ([0084](decisions/0084-a-sites-own-helper-is-steps-not-code.md), [#335](https://github.com/jckirwan/inregisterai/issues/335)) | Other targets | [#333](https://github.com/jckirwan/inregisterai/issues/333), [#346](https://github.com/jckirwan/inregisterai/issues/346), [#91](https://github.com/jckirwan/inregisterai/issues/91), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| State | Effects and timing | Built (web) | Keeping fields of a slice in the page's address: `address` on a slice and on a page, `packages/web/src/contract/address-bar.ts`, rules IR658 to IR663 ([0073](decisions/0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md)). Keeping a slice in the browser with `keep`, and a toast that goes by itself, `timed-dismiss`. A step of an event may wait or act once (`packages/web/src/render/timing.ts`, IR161), `copy-text` and `share-link`, and focus that goes to the title of the page a person moves to (`packages/web/src/render/page-focus.ts`) ([0156](decisions/0156-when-a-step-acts-copy-share-and-focus-after-a-move.md)) | Other targets | [#347](https://github.com/jckirwan/inregisterai/issues/347), [#91](https://github.com/jckirwan/inregisterai/issues/91), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| State | Constraints | Built (web) | A closed list of named rules, held on an action's inputs and on slices, judged in the contract layer and where kept values are read back: `packages/definition/src/constraints.ts`, `packages/web/src/contract/judge.ts` ([0125](decisions/0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md)). They are taken live with the state that names them. The `open-day` rule also judges a day as it is typed, through the helper `day-refusal` ([0157](decisions/0157-one-judge-for-a-closed-day.md)). On a field: `required` and the kind (`email`, `url`), `minlength`, `maxlength` and `digits` on `text-field`, `min`, `max` and `step` on `number-field`, checked by the browser, with the `invalid` words as the message ([0105](decisions/0105-rules-on-a-field-are-settings-the-browser-checks.md)) | Other targets. A file is judged by what the browser says of it, so the backend must check it again. | [#391](https://github.com/jckirwan/inregisterai/issues/391), [#91](https://github.com/jckirwan/inregisterai/issues/91), [#399](https://github.com/jckirwan/inregisterai/issues/399) |
| UI config and brand | Conditions | Built | Settings per screen size. Print brand values ([0032](decisions/0032-print-looks-are-brand-settings.md)). A brand's dark side, a file of what differs, held to every floor, with `data-color-scheme` to hold one side. A larger tap size where the pointer is a finger, `--tap-min-coarse`. A brand's more contrast sides. Both in the Swift and MAUI outputs too. A use kept off paper, or only on it, with `print` ([0032](decisions/0032-print-looks-are-brand-settings.md)). Container sizes, as the `@md:` steps of a use. Forced colours, reduced motion and text size are the reader's, not a brand's to change ([0130](decisions/0130-a-brand-may-have-a-dark-and-a-more-contrast-side.md)) | | [#391](https://github.com/jckirwan/inregisterai/issues/391), [#398](https://github.com/jckirwan/inregisterai/issues/398), [#466](https://github.com/jckirwan/inregisterai/issues/466) |
| Components | Behaviours and behaviour registry | Built (web) | The whole closed list of 88, with where each one lives, is in [0165](decisions/0165-the-whole-list-of-behaviours.md), held by `tools/records/behaviours.test.ts`. The product's base in `definition/behaviours/` (each one is in [the behaviours reference](reference/behaviours.md)), among them `pick-option`, `menubar-role` and `press-one` (#227), `hover-tip`, `dialog-role`, `live-region` and `timed-dismiss` (#226), and `skip-offscreen` for the cards of a long list ([0083](decisions/0083-marks-in-a-long-list.md), #368) and `hold-together` for buttons that share one save ([0093](decisions/0093-buttons-that-share-a-save-are-held-together.md), #370), and `packages/web/src/behaviours/`, attached by `packages/web/src/render/behave.ts`. A company's behaviour card in a `registerFrom` folder, or sent through MCP `register`, joins the behaviour registry. Checked by IR150 to IR158; a read of words takes a shared word, checked as a text slot's is (IR204), and a toast's time is checked by IR524. Only the maintainer names a behaviour's code (IR903, IR904). See [the behaviours reference](reference/behaviours.md) | Nothing | [#170](https://github.com/jckirwan/inregisterai/issues/170), [#399](https://github.com/jckirwan/inregisterai/issues/399), [#489](https://github.com/jckirwan/inregisterai/issues/489) |
| State | Projects on a hosted registry | Built | A project is a registry of its own, with its own key, under `/p/<name>/` (`packages/service/src/projects.ts`; [0025](decisions/0025-a-hosted-registry-holds-projects.md)) The colour trial, `/try/brand`, is off by default and seen only by who asked ([#393](https://github.com/jckirwan/inregisterai/issues/393)). | | |
| Outside the boxes | Migration | Built | `packages/migrate`: one command ([migrating](migrating.md#two-steps)) over `draft`, `fix` and `swap`, and `verify`, built on a scan's `findings.json` and, after one yes, changing the site ([0097](decisions/0097-migration-may-change-a-site-after-one-yes.md)) ([0026](decisions/0026-migration-is-a-separate-tool-built-on-the-scan.md)), and `capture`, which reads a running site and drafts its brand ([0037](decisions/0037-capture-reads-the-rendered-site.md)) | On eight public sites the first run moved the brand on 7 and swapped 1 of about 1,700 library uses. The rest is for a person or an AI tool. `left-to-do.md` is the work list for it, file by file, with the `migrate-screen` prompt ([0099](decisions/0099-migration-connects-the-brand-first.md)). | [#375](https://github.com/jckirwan/inregisterai/issues/375) |

Outside the layers, on purpose: the registry service is the state registry made real, and the scanner (`packages/scan`) measures drift in other codebases ([0018](decisions/0018-the-scanner-measures.md)).

## The flow

```mermaid
flowchart TB
    Files[("Definition files<br/>blocks, brands, words, pages, contract")]
    Check{"check<br/>refuses a rule broken"}
    Generate["generate"]
    Web["Web: brand stylesheet,<br/>definition.json, registered blocks"]
    Phones["Swift, MAUI and Laravel files:<br/>words, and settings or scales"]
    Contract["Typed backend client"]

    Files --> Check
    Check -->|passes| Generate
    Generate --> Web
    Generate --> Phones
    Generate --> Contract

    Agent(["AI tool"])
    Person(["Person or script"])
    Registry["Registry service<br/>checks, writes, version +1"]
    Pages["HTTP pages, /stylesheet.css,<br/>/state/key"]
    Live["WebSocket /live"]
    Site(["Site using followDefinition"])
    Tab(["Open browser tab"])

    Agent -->|"MCP: find, get, register"| Registry
    Person -->|"HTTP + write key"| Registry
    Registry -->|"would add a problem: refused"| Agent
    Registry --> Check
    Check -->|passes| Files
    Files -->|"after each accepted change"| Registry
    Registry --> Pages
    Registry --> Live
    Pages --> Tab
    Live -->|"only keys that changed"| Site
    Live --> Tab
```

Read it in two halves.

**The build path** (top). `bun run check` reads the files and refuses a definition that breaks a rule. `bun run generate` writes `generated/`: the web stylesheet with every brand, `web/definition.json`, the list of registered blocks, the shared list, brand settings and words for Swift and MAUI, words and scales for Laravel, and a typed client for the backend. Nothing is hand-edited there. `generated/` is not committed.

**The live path** (bottom). The service holds the definition in memory and on disk. An AI tool hands it a change over MCP. The service lays the change over the definition as it would be, runs the same check, and refuses the change if it adds a problem. If it passes, the service writes the files in the shorthand, writes the generated files when `--out` is given, raises its version by one, and works out again every key anyone is using. A key whose value changed is sent to the sockets that subscribed to it.

## One change, step by step

1. The tool calls `register` over MCP (or a script calls it with the write key).
2. The registry reads the files again if they changed outside it.
3. It applies the change to a copy of the definition and runs the check.
4. A change that adds a problem is answered `Refused. Nothing was written.` with each problem and its fix. The version does not move.
5. A change that passes is written to the definition files. If a database is set, the files are also saved there.
6. The version goes up by one. Subscribers to the registry (the live side, the build hook, the store) hear of it.
7. The live side works out each key in use again. Where a value changed, its version goes up and it is sent over `/live`.
8. If `INREGISTER_BUILD_HOOK` is set, the site's host is asked to build again, once things have been quiet for 15 seconds.

## Keys

The live side serves pieces of state, each with a key:

| Key | What it is |
|---|---|
| `stylesheet` | The atoms' stylesheet and every brand's settings, as one CSS text |
| `brands` | Every brand's settings alone, for a site that has the atoms' stylesheet already |
| `definition` | The definition as JSON, whole |
| `index` | Each piece of the definition with its hash, for a site that follows it |
| `def:<piece>` | One piece: a page, a block, words, or app state (`def:app`) |
| `plan` | Which owner holds what, and what each page activates |
| `page:<name>:<language>` | One page, drawn to HTML |

A key is worked out when it is first asked for. After that it is worked out again after each accepted change, and its version goes up only if its value changed.

## The drawing process

Pages are drawn to HTML on the server by the same blocks and the same drawer the browser uses. The service runs that code in a separate process (`draw-worker`), one page at a time, so a page that fails to draw cannot take the registry down. In the product's own source this is `packages/service/src/draw-worker.ts`. In a release it is `web/draw-worker.js`. A page has 15 seconds to draw. One that takes longer fails alone: its process is ended, and the pages waiting are drawn in a new one. When processes end in a row with no page drawn between them, the next one starts after a pause of 1 to 5 seconds.

## Sites

A site draws its first view from what it was built with. Then `followDefinition` opens a WebSocket to the registry, compares what it has with the registry's index, and fetches only the pieces that differ. A site that does not set a registry address is drawn only from its build and never follows. See [using it in a site](using-in-a-site.md).

## Why one replica

The subscribers are held inside the registry process. A second copy would not tell them about a change made on the first. Run one. See [self-hosting](self-hosting.md#one-replica-only).

## Where the rules are

| Question | Where |
|---|---|
| What counts as a problem? | `packages/check/src/*.ts`. Codes are grouped by area in `problem.ts` |
| What is written for each platform? | `packages/generate/src/web.ts`, `phones.ts`, `contract.ts`, `card-schema.ts`, `wordpress.ts`, `saved-html.ts` |
| How is a page drawn? | `packages/web/src/render/render-page.ts` |
| How does a change get in? | `packages/service/src/registry.ts` |
| How is it served? | `packages/service/src/live.ts` |
| How is sign-in done? | `packages/service/src/auth.ts` |
