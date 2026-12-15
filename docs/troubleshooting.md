# Troubleshooting

Real messages, and what fixes them. The check's messages each carry a code (`IR101`), a place and a fix, so read the `fix:` line first. This page adds the cases that need a word more.

Run `bun run check --json` for every problem as data. The first digit of a code is its area: 1 shared list and structure, 2 text and words, 3 binding, 4 duplicates, 5 brands, 6 contract, 7 the registry.

## The check says no

### Shared list and structure (IR1xx)

| Code | What it says | What to do |
|---|---|---|
| IR100 | The definition could not be read cleanly: two entries with one name, a brand file with a selector in it, a folder named in `inregister.json` that is missing, a file in the shorthand that cannot be read, a site step in `brands/scales.json` placed `after` a step the scale does not have. A misspelled named shape says `"rich-txt" is not a shape. Use string, number, integer, boolean, object, array, a named shape (rich-text, picture), or a list of values such as "small \| large"` | Fix this first. Other results change once it is fixed. For a named shape, use one of the names the message lists ([named shapes](definition-format.md#named-shapes)) |
| IR101 | A page or composition uses a block that is not in the shared list. If the name is another name for a block, the message says which | Use the block it names, or run `bun run find` for what you need |
| IR102 | A placed block has neither `use` nor `outlet`, or both | Give exactly one |
| IR103 | An entry uses another that is not at a lower level | Use a smaller block, or move the entry up a level |
| IR104 | An atom is built out of other blocks | Make it a molecule, or make it a coded block with no composition |
| IR105 | A setting is given that the block does not accept, or its value does not fit. For a step of a scale: `"settings-page" gives "button" a value that does not fit: tap must be one of "compact", "roomy", but is "huge".` | Use a setting on the block's card in [blocks](reference/blocks.md), with the right type or one of its choices. For a scale the fix lists its steps; a step that is missing is added to the scale in `brands/scales.json`, and every brand then sets it |
| IR106 | A setting the block needs is missing | Give it |
| IR107 | A placed block fills a slot the block does not have | Use a slot the card lists |
| IR108 | `outlet` names a slot the enclosing card does not declare | Add the slot to the card's `slots` |
| IR109 | `on` listens for an event the block does not raise | Use an event the card lists |
| IR110 | `on` asks for an action that does not exist | Add it to `contract/actions.json`, or use an existing one |
| IR111 | `each` does not point at a list, or has no `as` | Point `each` at a list and name each item with `as` |
| IR112 | `when` is not a binding | Set `when` to a `@path` value |
| IR113 | What is handed to an action does not fit what it takes | Make the args match the action's `takes` |
| IR114 | A link points at a route no page has | Fix the route, or add the page. When a page's route changes, the check names every link that still uses the old one |
| IR115 | A setting with format `brand` names a brand that does not exist | Use a brand in `inregister.json` |
| IR116 | A card gives a setting a format the check does not know, or on something that is not a string | Use `route`, `brand`, `field` or `columns`, on a string |
| IR117 | A `field-label`, `field-hint` or `field-error` points at a field that is not in the same card | Make `for` match a field's `field` setting |
| IR118 | A field with no label of its own has no `field-label` pointing at it | Add a `field-label` for it |
| IR119 | Another name is already a name or another name of something else | Keep it on the one block people mean by it |
| IR120 | A page asks for something left out on purpose | Read the reason, and use what it says: see [left out on purpose](reference/left-out.md) |
| IR121 | A left-out item says to use a block that is not on the list | Name a block that exists |
| IR122 | A `columns` setting cannot be read | Write it the Tailwind way: `"1 md:2 xl:3"`, `"1 @md:2"`, `"1 @3xl/page:2"` |
| IR123 | `container` on a node is not `true` and not a lower-case-words name | Use `true` or a name such as `page` |
| IR124 | A value follows a named container that no page or composition names | Mark a node with that `container` name |
| IR125 | A look setting was given a typed-in value (`gap: "20px"`, a colour, a percentage, `var()` or `calc()`) where a step is expected, or a step per screen holds one (`"32px lg:48px"`) | Use one of the steps the message lists. A look is a named step on a brand scale, never a value. Per screen, write steps: `"5 lg:6"`. See [scales](brands.md#scales) |
| IR126 | A card gives a look setting (`gap`, `padding` and so on) a list of its own, or names a scale that does not exist | Write the setting as `"scale:space"`, or use a scale from `brands/scales.json` |
| IR127 | A card has a setting called `style`, `class`, `css` or `margin` | Remove it. Space comes from `gap`, `padding` and the `spacer` block |
| IR128 | A page or composition has two `bar` blocks held to the same edge. The second would sit over the first | Keep one bar on each edge, or put both rows in one bar |
| IR129 | A card gives `clamp` or `truncate` to a block whose full words must be read (a heading, a field label, a field hint or error, an alert, a dialog, a drawer) | Remove the setting. Clamp text, quotes and dates instead |
| IR130 | A block whose code can be dragged has no `drag` on its card, or the card names no block, setting or event that does the same without dragging (WCAG 2.5.7) | Add `"drag": { "does": "...", "instead": "close-button" }`, naming a block in `madeFrom` or a setting or event the block has |
| IR131 | Warning. An old step name such as `gap: "large"`. It still works for one release | Run `bun run format definition`. It rewrites the old names to steps. After one release the check refuses them |
| IR133 | A block you registered has the name, or another name, of a released block's other name (a warning) | Nothing, if you meant it: yours wins. To reach the released block, use its own name |
| IR134 | A coded block with a slot does not say `children`, or gives a value that is not `stable`, `keyed` or `free` | Add `"children"` to the card. `free`: the block never moves its children. `keyed`: the page may add, remove and reorder them. `stable`: the block takes a fixed set once |
| IR135 | `inregister.json has the key "defaultLangauge", which the product does not read.` A misspelled key would otherwise be ignored in silence | Use the key the fix names (`Did you mean "defaultLanguage"?`), or take the key out. The fix lists every key `inregister.json` may have, and every key `state` may have. `$schema` is allowed |
| IR136 | `"links-page" gives "outside-link" "show: icon-only" without "icon". With the words hidden and no icon, nothing would be seen.` A setting on one use of a block needs another the use does not give, or two settings that fight are both given (`both "density" and "tap", which fight`: both set the least height of one control, see [A tap size for one use](brands.md#a-tap-size-for-one-use)). Every such rule is on the block's card, in `together`: a row's `spread` fights a growing item, a container's `frame` fights `max` and `widen: step`, columns' `split` and `stick` need `proportions`, a list's `separator` needs `kind: inline`, a dialog's `width: full` fights `height`. A node's own fields follow the same rules: `otherwise` needs `when`, `enterOn` needs `enter`, and `stagger` needs `each` and `enter`. Also raised for a card whose `together` rule names a setting or word the card does not have, a value it does not take, no `needs` or `refuses`, or no `why` | Do what the fix says: give the setting it names, or take one of the two off. The block reference lists each block's settings that go together. For a card, name only its own settings, words and values, and say why in one sentence ([0039](decisions/0039-settings-that-go-together-and-a-button-size-of-words.md)) |
| IR139 | `"badge" takes "opens", but it draws no link, so there is nothing to open in a new window.` Or `opens` takes values other than `here` and `new`, or the card has no `newwindowlabel` word | Take `opens` off a block that draws no link. On one that does, write `"opens?": { "enum": ["here", "new"] }`, add the word `newwindowlabel` (not required) and the `together` rule `{ "if": { "opens": "new" }, "needs": "newwindowlabel" }`. A composite that takes it hands it on with `{ "$bind": "props.opens" }` (record 0048) |
| IR140 | `A use of "divider" in "print-page" says "paper" about print, which is not one of "show", "hide" and "only".` Or a card says something about print that is not `prints` or `hidden` | On a use: `print: hide` keeps it off paper, `print: only` shows it on paper and never on screen (such as a phone number for the printed page), `print: show` prints a block its card hides (such as a closed drawer, which then prints as page content). Leave it out and the card decides. On a card: `"print": "hidden"` for a control, navigation or an overlay, `"prints"` for content, or leave it out ([0032](decisions/0032-print-looks-are-brand-settings.md)) |
| IR142 | `"closing-note" has "passes", which no longer exists. A setting reaches a part through the part's handle, and the owner holds one fixed with a lock.` `passes` is retired ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md), answer 6): every block that drew a control of its own is a composition now | Take `passes` off the card. Make the block a composition that names the part with a `handle`, so a use sets `<handle>.<setting>`, such as `close.tap: "roomy"`. A composition may also bind a setting of its own to the part (`"tap": "@props.closetap"`). To stop uses setting it, the application owner locks it in `locks.json` ([locks](definition-format.md#the-owner-locks-a-setting)) |
| IR144 | `"plan-list-page" repeats "plan-card" over "data.plans" with no key, so an item cannot keep its place when the list changes.` Or the `key` is not a binding, or a node has a `key` and does not repeat | Add `"key"` beside `each`, bound to what tells one item from another, read in the item's scope: `"each": "@data.plans as plan", "key": "@plan.id"`. For a list of plain words, the word itself: `"key": "@feature"`. The page drawer keeps each item by it, so a list that reorders or loses an item keeps the rest, with their focus and typing. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR141 | `"signup-widget-page" puts a part boundary inside "form", which owns what it holds. A shadow root there would split "form" from it: a screen reader, a label and the browser would no longer see them together.` Or `"signup-widget-page" points "field-hint" at the field "email" across the edge of a part.` Or `part` is not `true` | Put `"part": true` on a node that holds the whole form, list, field group, table or tab set, never on something inside one. Keep a field and the label, hint or error that points at it on the same side of every part edge. See [0051](decisions/0051-several-parts-on-one-page.md) |
| IR143 | `"plan-chooser" names two parts "plan". A handle names one part of its composition, so a pointer at it finds one id.` Or a handle that is not a name (`"Title Words"`), or a handle on an outlet | Give each part its own handle, in lowercase letters, digits and hyphens, starting with a letter, and only on a placed block. Each composition has its own handles, so the same name in two compositions is fine. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR145 | `"fold-panel" has "open" both as a setting the page passes in and as a local value. A value has one owner.` Or `"test-page" passes "marked" to "marker", but "marker" keeps "marked" as a local value of its own.` | A value is either passed in by the page (a setting) or local to the composition, never both. Keep it local if only the composition changes it; make it a setting, and take it off `local`, if the page decides it. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR146 | `"save-row" raises "saved", which its card does not list under "events".` Or a page raises an event, or what is raised does not fit the event's shape | List the event on the card with what it carries, `"events": { "saved": {} }`, and raise it with `{ "raise": "saved" }`. The page that places the composition answers it with `on saved`, as it answers an atom's event. A page raises nothing: ask for an action instead. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR147 | `"own-open-window" places an overlay with no handle, so it cannot register into the overlay stack.` Or an overlay given `open`, or `open`, `close` or `@open.<handle>` pointing at a part that is not an overlay | The overlay stack owns whether an overlay is open. Give the overlay a handle and take `open` off; open it with `{ "open": "edit" }`, close it with `{ "close": "edit" }`, and read it with `@open.edit`. A composition whose root is one overlay, placed with a handle, is that overlay to the page. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR148 | `"edit-with-help" opens "help" from inside the overlay "edit", but "help" is not marked stacking, so the overlay stack would refuse it while "edit" is open.` | Give the second overlay `"stacking": true` if it belongs on top, such as a confirm, or close the first before opening it. At run time the stack refuses it and says so on the console. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR149 | `"nameless-window" places an overlay with neither a "label" nor a "labelledby", so a screen reader has no name for it.` Or `labelledby` that does not point at a handle | Give the overlay a `label`, or put `"handle": "title"` on the heading inside it and give the overlay `"labelledby": "@handle.title"`. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR150 | `"wobble" reads the motion setting "motion-wobble", which no brand sets.` Or a behaviour card with no purpose, a read of a kind the product does not know, ARIA at a place it cannot reach, no WCAG criterion, a need that points at nothing, or no web code | Fix the card in `behaviours/<name>.json`: a plain purpose, each read with a `type` (`boolean`, `number`, `string`, `handle` or `parts`) and a description, ARIA by place (`element`, `control`, `items`, `outside`, or a read of type `handle` or `parts`), each WCAG criterion it meets with how, and `"targets": { "web": "<file>" }`. Motion settings are brand settings every brand sets, such as `motion-quick`. The reference is `docs/reference/behaviours.md`. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR151 | `"wrong-behaviours" uses a behaviour called "focus-trap", which is not in the behaviour registry.` Or behaviours on a composition or an outlet, a behaviour on a control it does not sit on (disclose on a card), a value it needs left out, or a value of the wrong kind | Use a registered behaviour (`bun run find <words>` finds behaviours too), on the atom it acts on: an overlay, a row, a button. Give every read the card marks as needed. A read of type `handle` or `parts` is `"@handle.<name>"` of a part of the same composition. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR152 | `"dismiss" and "dismiss" on one "overlay" in "twice-dismissed" both take the Escape key.` Or two behaviours that keep one ARIA attribute true at one place | One key and one ARIA attribute have one owner on an atom. Keep one of the two, or put one on another atom. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR153 | `"trap-focus" on "overlay" in "held-window" holds a person with no way out: nothing sets "open.window" back to false.` | On an overlay on the overlay stack, add `{ "dismiss": { "active": "@open.window" } }` to the same atom: the stack closes it when it is dismissed. Or give a control inside `{ "close": "window" }`. Elsewhere, add dismiss and answer `on dismiss` (on a page) or list `dismiss` in the composition's `events` (so the page answers it), or give a control inside an `on press` whose action sets the value to false. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR154 | `"focus-restore" sits on a "heading" in "ranked-title" whose "rank" is bound, so it can change after the first draw and make the control again under it.` | A setting the atom's card lists under `remakes` chooses its element, and a browser cannot change an element's tag. Give it a fixed value where a behaviour sits, or put the behaviour on an atom whose control stays. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR155 | `"slow-more" gives "disclose" a value "speed", which it does not read.` Or `"slow-more" says it raises "close", but nothing in it raises that event.` | Give a behaviour only what its card reads; timing comes from the brand. A composition's `events` are the ones something inside raises: an atom's own, or a behaviour's, which bubble up to the page. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR156 | `"select-one" on "row" in "one-panel-tabs" needs one "panels" part for each item, but the part "panel" is not repeated over the same list, "props.tabs".` Or select-one without roving-focus beside it | Draw the tabs with `each` over a list, draw the panel with `each` over the same list, with a key and `"handle": "panel"`, and give `"panels": "@handle.panel"`. Put `roving-focus` on the same row. See `tab-set` in `definition/compositions/` and [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR160 | `"save-bar" gives "press" on "button" an empty list of steps, so the event does nothing.` Or a step inside the list that is itself a list, or not an object | An event may run several steps in order: `"on press": ["team.save", { "close": "edit" }]`. Give the list at least one step, and put every step side by side in one list. Each step is held to its own rules, and a problem names its place, such as `on.press[1]`. See [several steps for one event](definition-format.md#several-steps-for-one-event) |
| IR170 | `An "announce" in "quiet-news" is given neither "text" nor "says", so it has nothing to read aloud.` Or both | Give it `text`, the words to read aloud, or `says`, a part whose words it reads, as `"@handle.name"`. Never both. See [0055](decisions/0055-looks-for-slotted-content-on-atoms.md) |
| IR171 | `"mark-current" on "list" in "trail-marked-twice" is given both "current" and "last", so two things say which item is current.` Or neither | Give it `current`, the key of the current item, or `"last": true` when the last item is current, as in a trail. See [0055](decisions/0055-looks-for-slotted-content-on-atoms.md) |
| IR172 | `"fold-when-narrow" on "row" in "folded-links" folds within a container, but nothing around it in "folded-links" is marked as one.` | Mark a node around it with `"container": true`, such as the composition's root, so the fold measures that width. Or fold within the screen. See [0055](decisions/0055-looks-for-slotted-content-on-atoms.md) |
| IR173 | `An "icon" in "bare-symbol" is given neither a "name" nor a "tone", so nothing says which symbol to draw.` | Give it a `name` from the brand's icon set, or a `tone` (`info`, `success`, `warning` or `danger`), which draws that tone's own symbol. See [0055](decisions/0055-looks-for-slotted-content-on-atoms.md) |

### Words and text (IR2xx)

| Code | What it says | What to do |
|---|---|---|
| IR201 | A text value is typed in | Use `#key` (a shared word) or `@content.x` |
| IR202 | A placed block gives text for a slot the block does not have | Use a text slot on the card |
| IR203 | A text slot the block needs is not filled | Fill it from a word or content. A screen reader's words are required for this reason |
| IR204 | A shared word does not exist in the default language | Add it to `words/<language>.json` |
| IR205 | A word picked from data (`select`) is missing for some values the data can have, or `select` points at nothing | Add every word in the family |
| IR206 | `values` does not fill exactly the blanks the word has | Fill each `{blank}` and no others, with a `@bind` |
| IR207 | Text is bound to something that is not text | Bind to a string or a number |
| IR210 | A language is missing a word the default language has. Example: `The word "plans.compare" exists in "en" but not in "es".` | Add it. Give new words in every language in the same change |
| IR211 | A language has a word the default language does not | Add it to the default language, or remove it |
| IR212 | A word with number forms is missing a form its language needs | English needs `one` and `other`. Spanish and French need `one`, `many` and `other` |
| IR213 | A translation has a blank the default language does not | Use only the default language's blanks |
| IR214 | A word in the default language that no page, composite or image uses, and that `app-words.json` does not list. Example: `The word "header.menu" is not used by any page, composite or image, and app-words.json does not list it.` A warning | Remove it with `register` and `remove`, or use it. If the app's own code reads it, add the key (or its family, `header.*`) to `app-words.json` |
| IR217 | `app-words.json` lists a key, or a family, that no word in the default language has. Example: `app-words.json lists "header.menu-button", but no word in "en" has that key.` A warning | Take it out of `app-words.json`, or add the word the app reads |
| IR220 | A page's content is missing for a language | Add `content/<key>.<language>.json` |
| IR221 | A page's content does not fit the shape the page expects | Make the content match the shape on the page card |
| IR222 | `An "icon-button" in "bare-mover" is given neither an "icon" nor a "move", so nothing says which symbol it shows.` | Give it an `icon` from the brand's icon set, or `move` (`up` or `down`), which draws the product's own symbol for moving an item. See [0057](decisions/0057-keyed-outlets-one-owner-for-a-choice-and-grouped-sidebars.md) |
| IR240 | `"brand-section" puts a part in brand "chip", which differs from brand "a" in only 2 of its 253 settings. A brand is a whole look a site chooses, not a way to restyle one part.` (a warning) | Take the part out of `brand-section` and give it its look with the block's own settings, each a step from the brand's scales. If no step gives the look, record it as a gap. A brand is never one per part. See [0059](decisions/0059-a-brand-is-a-whole-look-never-one-per-part.md) |

### Binding and helpers (IR3xx)

| Code | What it says | What to do |
|---|---|---|
| IR301 | A `$bind` path starts with a word that cannot be used here | Start it with one of the starts the fix lists: see [where a bind path can start](definition-format.md#where-a-bind-path-can-start) |
| IR302 | A `$bind` path points at something that is not in the settings, words or shape it follows | Use one of the choices the fix lists |
| IR303 | A composition reads shared state with `state.` | Give the composition a prop and let the page pass the state in, or declare it under `local` if only the composition uses it, and read it with `local.` |
| IR304 | `"handle.plan" points at a part called "plan", but "plan-chooser" has no part with that handle.` Or the pointer reaches into a part, not just its id (`handle.plan.id`), or it points from outside an `each` at a part the `each` repeats | Point at a handle the same composition gives one of its parts, as `@handle.<name>`; the fix lists the handles it has. A handle in another composition is that composition's own. Point at a repeated part from inside the same `each`. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR305 | `"size-row" sets "chioce.tap" on "select-field", but "select-field" has no part with the handle "chioce".` Or the part's block has no such setting, the composition ties that setting to a part's id (`"field": "@handle.choice"`), the block has code and no handles, or the handle settings are not written as `"<handle>.<setting>": value` | Set a setting the part takes, on a handle the composition gives one of its parts; the fix lists them, and [compositions](reference/compositions.md) lists each composition's parts a use can set. A setting tied to a part's id is the composition's own, so its label keeps its field. See [handle settings](definition-format.md#a-use-sets-a-setting-on-a-handle) |
| IR306 | `"size-row" sets "choice.tap" on "size-picker", and also "size", which "size-picker" hands to the same setting of the same part. Only one of them would show.` The other setting is one the composition binds to that part setting (`"tap": "@props.size"`), or one its `passes` hands there | Keep one of the two on the use. The handle setting sets the part alone; the composition's own setting is the one it offers for it |
| IR307 | `locks.json locks "choice.colour" on "select-field", but its part "choice" is a "select", which has no setting called "colour".` Or the lock names something not in the shared list, a block with code, a handle the composition does not have, a key that is not `<handle>.<setting>`, or has no reason | Write `locks.json` as `{ "<composition>": { "<handle>.<setting>": "<why it is locked>" } }`, naming a composition, one of its handles and a setting that part takes, with the reason in one plain sentence. See [locks](definition-format.md#the-owner-locks-a-setting) |
| IR308 | `"size-row" sets "choice.tap" on "select-field", which the owner of this registry locked: Our forms keep one control height, so rows line up.` Or a setting of the composition that reaches the locked one (a bind to it, or its `passes`) | Take the setting off the use, so the part keeps what the composition gives it. Only the application owner can lift the lock, in `locks.json` |
| IR309 | `"picker-row" reads "local.picked", but its card declares no local value "picked".` Or a set of an undeclared value, a set of something other than `local.<name>`, a set to a value of the wrong shape, a start that does not fit its shape, or a page that sets a local value | Declare it on the composition: `"local": { "picked": { "shape": "boolean", "start": false } }`. Read it as `@local.picked`, set it with `{ "set": { "local.picked": true } }`. Local values are not in the state registry; each drawn copy has its own. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |
| IR350 | `The local value "picked" of "picker-row" is not written as a shape and a start: it has "type" and "initial" and no "shape".` | Write it as `"local": { "picked": { "shape": "boolean", "start": false } }`. `type` and `initial` are how other tools write state; a local value has a `shape`, a `start` and, if you like, a `purpose` |
| IR351 | `The outlet "panels" in "keyed-box" picks by "props.chosen", which is not an item of a list around it.` Or the `pick` is a fixed value, not a bind | Put the outlet inside an `each` and pick by the item's key: `{ "outlet": "panels", "pick": "@item.key" }`. Each item then draws only the blocks the page keyed to it. See [0057](decisions/0057-keyed-outlets-one-owner-for-a-choice-and-grouped-sidebars.md) |
| IR352 | `A block in the "panels" slot of "accordion" in "faq-box" has no item key, so "accordion" never draws it.` Or its key is a bind, or it repeats with `each` | Write `"key": "<item key>"` in plain words on each block placed in that slot, such as `"key": "billing"` for the section whose key is `billing`. Several blocks may share a key; they are drawn in the order written |
| IR310 | A bind passes through a helper that does not exist | Use a name in `helpers.json` |
| IR311 | What a bind hands a helper does not fit what the helper takes, or an arg is missing or extra | Match the helper's `takes` |
| IR312, IR313 | A helper has no worked cases, or a case does not fit its own shapes | Give each helper at least one case that fits |

### Duplicates (IR4xx)

| Code | What it says | What to do |
|---|---|---|
| IR401 | Part of a page arranges blocks exactly as an existing composition does | Use that composition |
| IR402 | The same, nearly | Use it, or say why it differs with `distinctFrom` on the card |
| IR403 | Two compositions have matching bodies | Keep one and use it in both places |

### Brands (IR5xx)

See [brands](brands.md#what-the-check-enforces). The most common is IR505, a brand under a readability floor: the message gives both colours and the ratio, and the fix is to pick a darker or lighter colour for one of the two. A button's hover and press looks are held the same way: `In brand "a", "--button-hover-text" (#2447F9) on "--button-hover-surface" (#1A35C4) has a contrast of 1.42.` A press look follows the hover look unless the brand sets it, so one broken hover pair is reported for the press pair too; fixing the hover pair fixes both.

| Code | What it says | What to do |
|---|---|---|
| IR132 | A block that takes a `tone` and is a link is drawn without an underline | Draw it with an underline, so colour alone never marks a link, or take `tone` off the block |
| IR501 (steps) | `Brand "c" does not set "--space-9", which the steps of the scale "space" read.` A step a customer added has no value in a brand | Add the setting to the brand file. Every brand must give every step a value |
| IR511 | A scale asks for a readability floor on each step (`brands/scales.json`) and `brands/floors.json` has none for a step | Add a floor for the step against the surface the message names |
| IR514 | `In brand "a", the value of "--color-surface" holds ";".` A brand value holds `;`, `{`, `}`, `<`, `/*`, `*/`, a backslash, a new line or other control character, `@import`, a function other than rgb, rgba, hsl, hsla, hwb, lab, lch, oklab, oklch, color, color-mix, calc, var, clamp, min, max, cubic-bezier and steps (so `url(`, `image-set(` and `expression(` are refused), a quote that is never closed, or a setting name is not `--` and letters, digits, hyphens or underscores | Write the setting as a plain value such as a colour, a length or a font stack. Quotes and commas are fine |
| IR515 | A step of a scale in `brands/scales.json` has a name that is not lowercase letters, digits and hyphens | Rename the step, for example `9` or `wide` |
| IR513 | A data colour (`tone: data-3`) colours words, and it cannot be read as words (4.5) on the page or on a field in one or more brands. The message names them | Use the colour as a `fill`, or use a text tone. Or make the data colour darker or lighter in every brand |
| IR512 | `In brand "b", --tap-min (20px) is under 24px, the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029).` Also a step of a scale under the least the scale allows (a compact control or a tap step under 24px: `In brand "b", step compact of the scale "tap" (20px) is under 24px, the smallest a target may be (WCAG 2.2 AA 2.5.8, record 0029).`), body text under 14px or small text under 12px (record 0030), or one of these written so the check cannot read it (a `calc()`) | Make the setting at least the size the message names, in px or rem, or as `clamp()` whose first value is in px or rem. A brand may pick any size at or above the floor; 44px is the sample's tap size |
| IR215 | A control is disabled and gives no `reason` | Give it a `reason` text, such as the step that has to come first |
| IR216 | `"filters-page" ties "remove" on "tag" to an action, but gives no "removelabel" text. Without it the control that raises "remove" is not drawn, so nobody can use it.` | Fill the words for the control from a shared word or from content, or take the action away. A plain tag with no remove action needs no remove words |
| IR510 | `In brand "c", step 4 of the scale "space" (6px) is smaller than step 3 before it.` | Make the step at least as large as the one before it. A brand may choose its own values, but a bigger step never gives less. A site step placed in the middle with `after` is held to the step on each side: `In brand "a", step body-plus of the scale "size" (14px) is smaller than step body before it.` |
| IR516 | `In brand "a", step normal of the scale "leading" (24px) is not written as a plain number such as 1.5, so it would not follow the size of the words it is used with.` A leading step is not a plain number, or a tracking step is not in em | Write a leading step as a plain number such as 1.5, and a tracking step in em such as 0.05em, or 0. Then the step follows whatever size the words are |
| IR517 | `In brand "a", "--font-synthesis" is "bold", which is not a font-synthesis value.` | Write `auto` to leave it to the site, `none` to stop the browser inventing a bold or an italic, or a list of `weight`, `style`, `small-caps` and `position` |
| IR518 | `In brand "c", "--page-backdrop-1" (40rem) is not one colour the check can read, so the page backdrop would not be built from a brand colour.` Or a glow's `-at` is not a place, or its `-size` is not a size | Write the glow as one colour, usually a see-through brand colour such as `color-mix(in srgb, var(--palette-cyan) 14%, transparent)`, or `transparent` to turn it off. Write `-at` as one or two of a percentage, a length, `left`, `center`, `right`, `top` or `bottom`, and `-size` as one length (a circle) or two lengths or percentages (an ellipse). The product writes the gradient; a brand never does |
| IR522 | `In brand "c", on paper #BBBBBB on #FFFFFF has a contrast of 1.92, for "--color-text" on "--color-surface", ... The least allowed is 4.5.` A floor fails on paper: the paper is white, and the brand's print inks are laid over its settings | Pick a darker `--print-ink`, `--print-muted`, `--print-action` or `--print-line`, or give a light data colour a darker `--print-data-<n>` (and `--print-data-<n>-text` for the words on it), until each floor holds on white ([0032](decisions/0032-print-looks-are-brand-settings.md)) |
| IR523 | `In brand "a", --print-text-size (8pt) is under 10.5pt (14px), the smallest body text may be (record 0030).` Or a print margin is under 5mm, or is not one to four lengths | Make `--print-text-size` at least 10.5pt, such as 11pt, and write `--print-margin` as one to four lengths of at least 5mm, such as `18mm` |
| IR518 | `In brand "c", "--page-grain" (8%) is not a number from 0 to 1, so the grain over the page backdrop cannot be drawn or measured.` Or `--page-grain-color` is not one colour, or `--page-grain-size` is not one length | Write `--page-grain` as a number from 0 to 1, such as `0.05` (`0` turns it off), `--page-grain-color` as one colour such as `var(--color-text)`, and `--page-grain-size` as one length greater than 0, such as `180px` |
| IR505 | `In brand "a", "--color-accent" (#0E7C66) on the page where its backdrop grain is strongest (rgb(230 230 230), "--page-grain" over "--color-surface") has a contrast of 4.11. The least allowed is 4.5.` | Make the grain fainter (a smaller `--page-grain`) or its colour nearer the page colour, or the glows fainter |
| IR505 (page backdrop) | `In brand "a", "--color-accent" (#0E7C66) on the page where its backdrop glows are strongest (rgb(221 232 244), "--page-backdrop-1" and "--page-backdrop-2" over "--color-surface") has a contrast of 4.13.` | Every floor that sits on the page is measured again where all the glows meet at full strength. Make the glows fainter, a smaller share in `color-mix`, or pick colours nearer the page colour |
| IR506 | Warning. `The readability of "--button-text" on "--button-surface" cannot be measured, because "color-mix(in oklab, red, blue)" is not a colour the check can read.` | Write the setting as hex, `rgb()`, `hsl()`, `oklch()`, `oklab()`, `color-mix(in srgb, ...)` or a colour name, with no `var()` left in it (a `var(--x, fallback)` is not followed) |
| IR530 | Warning. `The site's step "soft" of the scale "radius" is used by no page, composition or block, so changing --radius-soft changes nothing on the page.` A step a site added in its own `brands/scales.json` over the product's scales that no page, composition or block gives to a setting, no block's code names and no brand setting reads. The product's own steps are never warned about | Give the step to a block where it is wanted, such as `"round": "soft"` on a badge, or take it out of `brands/scales.json` and its setting out of every brand |
| IR509 | Warning. `"--color-surface" (rgb(255 255 255 / 50%)) is see-through, and it is the page colour itself, so there is no solid colour behind it to measure against.` | Make the setting a solid colour with no alpha, or give `--color-surface` a solid colour |

### Assets (IR8xx)

| Code | What it says | What to do |
|---|---|---|
| IR801 | `The icon "close" in the set "sneaky" uses the element "script", which an icon may not do.` An icon set uses an element, attribute or value outside the short allowed list | Draw the icon with only `path`, `circle`, `rect`, `line`, `polyline`, `polygon`, `ellipse` and `g`. Values are plain numbers and letters, never `url`. `fill` may only be `currentColor` |
| IR802 | `Brand "b" uses the icon set "nowhere", which is not registered.` | Set `--icon-set` in the brand file to a registered set, or register the set first |
| IR803 | `"launch-page" asks for the icon "rocket", but brand "b" uses the set "material", which does not have it.` Every brand must have every icon a page uses | Use an icon in the closest names the fix lists, add the icon to that set, or pin it to a set that has it as `set:name` |
| IR804 | `"home-page" pins the icon "star" to the set "nowhere", which is not registered.` Or the set is there but lacks the icon | Pin to a registered set, with an icon it has |
| IR805 | `Brand "b" uses the icon set "material", which lacks "close". The blocks draw it themselves.` | Add the icon to the set, under its own name or as an alias, or pick another set for the brand |
| IR806 | `"home-page" gives an icon a value that is bound, not a name typed in.` The check cannot see a bound value, so it cannot promise the icon exists in every brand | Type the icon name in. To choose between two icons, put each on its own node and show one with `when` |
| IR807 | `The alias "sparkle" in the set "material" points at "sparkles_gone", which the set does not have.` | Point the alias at an icon the set has, or add the icon |
| IR808 | `The icon set name "Brand Marks" is not lowercase letters, digits and hyphens.` Or `The icon set "brandmarks" is too large. The most is 2 MB.` The name goes into style names and file names | Name the set with lowercase letters, digits and hyphens, such as `brandmarks`. For size, put fewer icons in the set, or split them into more than one set |
| IR809 | `The icon set "brandmarks" has "icons" that is not an object of icons.` The set is not the shape an icon set has: `kind`, `style`, `viewBox`, `licence`, `icons`, `aliases` or `flip` is wrong or missing. The other asset rules wait until this is fixed | Give it `"kind": "icon-set"`, a `style` of `line` or `fill`, a `viewBox` of four numbers, a `licence`, `icons` as lists of `[tag, attributes]`, and optional `aliases` and `flip` |
| IR810 | `The icon set "lucide" takes the name of the base set, which would change the shared names under every page.` | Pick another name for the set. Set `--icon-set` in a brand to use it, pin an icon as `set:name`, or add an alias in your set |
| IR811 | `The font "inter" has a "fallback" that is not "sans", "serif" or "mono". It has 1 more shape problem.` The font is not the shape a font has: `kind`, `name`, `family`, `fallback`, `licence`, `display` or `faces` is wrong or missing, a face lacks a `file`, a `weight` (a number or a range such as `100 900`, from 1 to 1000) or a `style`, or a `family`, `stretch`, `unicodeRange` or `subset` holds a character that could break out of the stylesheet rule it is written into | Give it `"kind": "font"`, a `name` of lowercase letters, numbers and hyphens, a `family`, a `fallback` of `sans`, `serif` or `mono`, a `licence`, and `faces` that each give a `file` (its sha256), a `weight` and a `style`. A font the site loads itself says `"loaded": "site"` and has no faces; its `variable`, if given, is a CSS variable name such as `--font-inter` that does not start with `--ir-`. `display` may be `swap` or `optional`. The `family` may hold only letters, digits, spaces and hyphens. A `stretch` is a percentage such as `62%`, a range such as `62% 125%`, or a CSS width keyword. A `unicodeRange` is a comma-separated list such as `U+0000-00FF,U+0131`. A `subset` is lowercase letters, digits and hyphens, such as `latin` |
| IR812 | `The font "inter" has a face (100 900 normal) whose file aaaaaaaaaaaa is not stored.` | Store the WOFF2 file first, then give its sha256 as the face `file` |
| IR813 | `The font "inter" has a face (100 900 normal) whose file bbbbbbbbbbbb cannot be read as a font.` The file is not WOFF2, is damaged, or (for a face with plain Latin letters) has no measurements to match a fallback to | Use a WOFF2 font file as the font maker shipped it |
| IR814 | `The fonts "figtree" and "figtree-copy" both have the family "Figtree".` A brand picks a font by its family, so it could not tell them apart | Give one font its own family, or take one out. To add weights or styles, add faces to the font that is already there |
| IR815 | Warning. `Brand "a" sets heading text at 950 (--heading-weight), but the font "archivo" has no normal face at that weight. Its weights are "100 900".` Or the same for the body font at normal (400), medium (500, `font-medium`), semibold (600, `font-semibold`) or bold (700, `font-bold`) text, or at `--button-weight`. `--heading-weight: bold` is read as 700. Blocks never let the browser invent a weight, so the text would be drawn at the nearest weight the font has | Pick a weight the font has, add a face at that weight to the font, or pick another font |
| IR816 | Warning. `Brand "b" draws its body in "Helvetica Neue", which is not a registered font, so it looks different on each device.` A system font fails the pixel-perfect bar. It is allowed, and warned about | Register the font with its WOFF2 files. If the site loads the font itself (a framework's font loader, its own `@font-face`), register it with `"loaded": "site"` and no faces. Or keep the system font and accept that it will differ between devices |
| IR817 | `The image "photo" has no "default" variant. It has 1 more shape problem.` The image is not the shape an image has: `kind`, `name`, `licence`, `alt` or `decorative` is wrong, or a variant lacks a `file` (a sha256), a `width` or a `height` (whole pixels, 1 to 20000) | Give it `"kind": "image"`, a `name` of lowercase letters, numbers and hyphens, a `licence`, and `variants` with a `default` that gives a `file`, a `width` and a `height`. Add `alt` or `decorative` |
| IR818 | `The image "logo" has a variant "b" whose file aaaaaaaaaaaa is not stored.` | Upload the file first with `PUT /assets/files`, then give the sha256 it answers with as the variant `file` |
| IR819 | `The image "logo" has a variant "default" whose file bbbbbbbbbbbb is not a readable PNG image.` The bytes are not the image their stored name says (a web page named `.png`, or an empty file) | Use a PNG, JPEG, WebP, AVIF or SVG file, whole, as it was exported |
| IR820 | `The image "logo" has a variant "default" whose SVG has a <script>, which could run code.` Or an event attribute (`onload`), a link that points outside the drawing, a `<style>`, a `<foreignObject>`, an entity or a DOCTYPE. The file is refused, never cleaned | Export the SVG again with only plain shapes, paths, gradients and links to its own parts (`#id`). Remove scripts, event attributes, styles and anything that points at another address |
| IR821 | `The image "banner" has no alt text and is not marked decorative.` Or it has both | Add `"alt": "<a shared word key>"` saying what the picture shows, or `"decorative": true` if a screen reader should skip it. Not both |
| IR822 | `The alt text "images.logo.alt" of the image "logo" is missing in "es" and "fr".` | Add the key to every words file, as plain text saying what the picture shows |
| IR823 | `The image "logo" has a variant for "d", which is not a brand.` | Name a brand from `inregister.json`, or `default`. The default is what every brand without its own shows |
| IR824 | `"welcome-page" asks for the image "banner", which is not registered.` | Use a registered image (the message names the closest), or register it first: upload its file, then register its entry |
| IR825 | `"welcome-page" gives "image" both "name" and "picture". It draws one or the other.` Or neither | Give `name` for a registered image, or bind `picture` to a picture in content |
| IR826 | `"welcome-page" types a picture straight into "image". A picture's address comes from content, never from a page.` Or it comes through a helper, or from shared state, or a composite reads a call itself | Put the picture (`src` and `alt`) in the page's content and write `"picture": { "$bind": "content.photo" }`, or bind it to the answer of a call the page names, such as `"picture": { "$bind": "person.photo" }` in a list over `data.people`, with no helper. Or register the image and give its `name` (records 0031 and 0048) |
| IR827 | `The picture at "photo" in the "fr" content of "about-page" has an address that is on "cdn.example.net", which is not one of "pictures.example.com".` | Use an `https:` address on a host listed in `pictureHosts` in `inregister.json`, or add the host there. No port, name or password in the address |
| IR828 | `The picture at "photo" in the "en" content of "about-page" has no alt text.` | Add `alt` beside `src` in that language's content: plain words saying what the picture shows. A picture from content always has alt text |
| IR829 | `"pictureHosts" in inregister.json holds "*.example.com", which is not a plain host name.` | List each host exactly, in lower case, such as `pictures.example.com`: no `https://`, port, path or `*` |
| IR832 | `"people-page" binds the picture of "image" to "person.photo", a call's answer, but inregister.json lists no picture hosts. The block draws only pictures on a listed host, so it would never draw this one.` | Add the host the answer's pictures are on to `pictureHosts` in `inregister.json`. An answer arrives only while the site runs, so the block holds the host and the alt text at draw time: a picture off the list, or with blank alt text, draws nothing (record 0048) |
| IR830 | Warning. `The image "old-banner" is registered, but no page or composite shows it.` Or a font no brand draws in (no `--font-*` setting puts its family first), or an icon set no brand picks and no icon pins. It is said only when every asset is otherwise sound. An asset from a released library is left alone | Remove it with `register`, `"remove": { "assets": ["old-banner"] }`, or use it |
| IR831 | Warning. `The stored file aaaaaaaaaaaa is named by no font face and no image.` | Remove it with `register`, `"remove": { "files": ["<sha256>"] }`, or name it in a font face or an image variant |

### Contract (IR6xx)

| Code | What it says | What to do |
|---|---|---|
| IR601 | A call goes to a method and path the backend does not have | Check against `contract/backend.json` |
| IR602 | The backend does not return what the frontend says the call returns | Match the shapes. The message names the pages that will break |
| IR603 | The call does not send what the backend needs | Match what the call takes to the backend |
| IR604, IR605 | A page's data or an action names a call that does not exist | Add the call, or use the one the fix names |
| IR606, IR607 | A page hands a block the result of a call that does not give what the block expects | Fix the call's shape, the block's prop, or the binding |
| IR608 | An action sets state that does not exist | Name a state slice and a path in its shape |
| IR609 | `"args.planId" points at something that is not in what the action "session.choosePlan" takes.` A value an action sets is bound to something not there. `"@args.planId"` in `sets` is a bind, as on a page | Use `"@args.<name>"` from its `takes`, or `"@result.<path>"` when it has a `call`. For text that starts with `@`, write `"\\@"` |
| IR610 | A value an action sets does not fit the state's shape | Set a value with the shape `state.json` gives |
| IR611 | State asks to be kept or shared in a way no target knows | `keep` is `page`, `tab` or `browser`. `shareAcrossTabs` is true or false |
| IR612 | `The shared state name "wizard.step.one" is not a plain name.` An owner, a slice (one dot allowed) or a field is not plain | Use letters and digits only, starting with a letter, and at most one dot in a slice name, such as `cart.draft` |
| IR613 | `The call "team.remove" goes to /v2/team/members/{id}, but what it takes has no required "id" to fill the blank {id}.` | Add the field to `takes` as a required string or number. The client puts it in the path |
| IR614 | `The name "session" is provided by two owners: "session" and "app".` | Keep the name in one owner. Rename it in the other, or ask for it by name |
| IR615 | `"cart-page" activates "cart.add", but no owner declares that name.` | Declare the name in `state/<owner>.json` first, or use one of the closest names it lists |
| IR616 | `The owner "trial" sets "tier", which only the registry may set.` | Take it out. Tiers are set in `state/tiers.json`, and a page lists what it activates and warms on its own card |
| IR617 | `state/tiers.json lists "cart" as always, but there is no owner called that.` | Use `always`, and only owners that exist |
| IR618 | Warning: `"warm-page" warms "session", but the owner "session" is always active.` Also when the page activates the name, or the owner has no code | Take it out of `warms`. There is nothing to download |
| IR619 | Warning: `"cold-page" shows or runs "trial.message", whose owner "trial" is not in its "activates".` | Add the name to the page's `activates`, or the page draws it as pending first |
| IR620 | `The action "team.forgetPlan" of "team" sets "session.chosenPlan", which belongs to "session".` | Run the other owner's action by name with `runs`, or move the action to the owner whose state it changes |
| IR623 | `The owner "signup" waits 10, which is outside 100 to 15000 milliseconds.` Also a page `budget.activates`, or `state.budget` in `inregister.json`, outside 1 to 50 | Use a value inside the range |
| IR628 | `The call "team.invite" says the backend can tell it changed, but it does not read.` | Put `changes` only on a GET call, and list in `by` only fields from what the call takes |
| IR631 | `The web code of the owner "signup" imports "./helper.ts", but it stands alone at its own address and nothing beside it is served.` Also for an absolute path (`/srv/a.js`, `C:/a.js`, `file:///a.js`), and `The web code of the owner "signup" imports with "import(name)", whose name is only known when it runs, so the check cannot tell what it loads.` | Put what the import brings into the owner's file, or import a package by its name, written out in quotes |
| IR632 | `The header "Authorization" is typed into the definition, where everyone who reads it can see it.` | Fill it from what the site gives: `{ "$secret": "cms.token", "prefix": "Bearer " }`, or `{ "$setting": "<name>" }`. A fixed value such as a content type goes in `fixed` |
| IR633 | `The call "cms.posts" goes to the API "cms", which contract/apis.json does not have.` Also an API whose `base` is not a setting | Add the API to `contract/apis.json` with `"base": { "$setting": "cms.url" }` |
| IR634 | `The call "cms.posts" sends the secret "cms.token" as the fixed value "access_token", which would put it in the address or the body.` Also a field both fixed and taken, or an object that is not a setting | Send a secret only in a header. Keep a field in `fixed` or in `takes`, not both |
| IR635 | `The map "posts.cards" turns the answer of "posts.lsit", but there is no call named that.` Also a page that names a map that does not exist, or one for another call | Declare the map in `contract/maps.json` with the right `from`, and register its code with the contract layer |
| IR630 | `The owner "signup" names its web code as "../../../outside.ts", which climbs out of its folder.` | Name a script file (.js, .ts, .tsx or .mjs) beside the owner's file or below it |
| IR624 | `"heavy-page" activates 3 owners, which is over its budget of 1.` The count is the always owners plus the owners of the page's `activates` | Take a name out of `activates` so it activates when asked for, or raise the page's `budget.activates` |
| IR625 | Warning: `The definition still keeps its shared state and actions in contract/state.json and contract/actions.json.` | Move each slice and action into `state/<owner>.json`, with every name starting with the owner's name |
| IR626 | `The owner "team" publishes the action "sendInvite", which does not start with its name.` | Rename it `<owner>.<name>`, such as `team.invite`. A slice is named the owner, or `<owner>.<name>`, and is never also a field of another slice |
| IR627 | `The action "signup.again" runs "signup.start", which belongs to the same owner.` | Run another owner's action that runs nothing further, or set the state directly if it is your own |
| IR621 | `The action "x" sets "y" from what the reading call "z" returned.` | Read the call through the page's `data`. The cache holds the answer |
| IR622 | `The action "team.invite" says it makes "team.members" out of date, but there is no call named that.` | Name a reading (GET) call from `contract/calls.json` |
| IR623 | `The call "plans.list" has "fresh" set to 604800, which is outside 0 to 86400 seconds.` | Use `fresh` from 0 to 86400 seconds and `wait` from 100 to 15000 milliseconds |
| IR629 | `inregister.json still has "rtk": true` | Take `"rtk"` out. Read calls with `useQuery` from `@inregister/web/react` |
| IR640 | `The API "account" names the session source "cookie", which the product does not have.` Also a session that is not an object, or has a field other than `source`, `token`, `provider`, `header`, `prefix` (record [0060](decisions/0060-the-signed-in-visitor-and-the-gateway.md)) | Use `none`, `site-token`, `visitor-session` or `provider`. Leave `session` out for a public API |
| IR641 | `The token of the API "cms" is typed into the definition, where everyone who reads it can see it.` Also `A value in the definition reads as a token.`, for such text in an API, a call's `fixed`, a slice's `initial` or a page's data | Name a secret instead: `"token": { "$secret": "cms.token" }`, and give its value to the gateway, never in a file |
| IR642 | `The API "cms" holds one token for the whole site, but does not say which secret it is.` Also a `token` on a source that does not use one, or a `provider` on a source other than `provider` | Add `"token": { "$secret": "<name>" }` to a `site-token` session, and keep each field on its own source |
| IR643 | `The API "account" names the provider "company-id", which providers/ does not have.` Also a `provider` source that names none | Register the provider through the door as `providers/<name>.json` |
| IR644 | `The page "account-page" needs "admin", which a page cannot need.` | Use `"needs": "signed-in"`, or leave `needs` out for a public page |
| IR645 | `The page "account-page" needs a signed-in visitor, but inregister.json names no sign-in step to show in its place.` | Add `"signIn": "<page>"` to `inregister.json`: the public page shown until the visitor signs in |
| IR646 | `The sign-in step is "login", which is not a page.` Also `The sign-in step "login" itself needs a signed-in visitor, so no one could ever reach it.` | Name a public page as `signIn` |
| IR647 | `The page "account-page" needs a signed-in visitor, but its "me" data comes from "plans.list", which goes straight to the app's own backend.` Anyone could call it directly | Send it through the gateway: declare the API in `contract/apis.json` with a session source, and point the call at it |
| IR648 | Warning: `The page "home-page" reads the visitor's own data from "account.me", but does not need a signed-in visitor. It fails for anyone who is not signed in.` | Mark the page `"needs": "signed-in"`, or read only public calls on it |
| IR649 | `The code of the provider "company-id" exports "steal", which the fixed shape does not have.` Also a card with no `purpose` or another field, a target other than `server`, a path that is not beside the card, a missing file, or a missing export | Export exactly `token`, `refresh` and `signOut`, and `subject` if the adapter can say whose a session is. Each takes the session text and answers a promise |
| IR650 | `An owner is named "visitor", which the product keeps for the signed-in visitor.` Also a slice of that name | Rename it, such as `account`. Read `@state.visitor.status` to know where the visitor is |
| IR651 | `The call "account.me" has a "visitor" mark that is not true or false.` Also for a slice | Write `"visitor": true` to mark a call or slice as the visitor's own, so sign-out clears it |
| IR652 | `The page "account-page" needs a signed-in visitor, but no API takes a visitor's session, so nothing can tell who is signed in.` | Give the API that holds the visitor's data `"session": { "source": "visitor-session" }` or a provider |
| IR655 | `The header "X-Forwarded-Host" is not one a call may send. Only headers about what is asked are sent, never where the request goes, how it is framed, or which method it is.` Also for an API's headers and a session's `header` | Use `Accept`, `Accept-Language`, `Authorization`, `Content-Type`, `If-None-Match`, `If-Modified-Since` or `User-Agent`, or a header of the API's own such as `X-Api-Version`. The gateway takes any other away, with a token in it |
| IR656 | `The call "cms.save" POSTs to "cms", which takes the site's own token. Anyone who can reach the gateway could make it.` | Make it a `GET`, or give the API a visitor's session (`visitor-session` or a provider) so only a signed-in visitor can write |
| IR657 | `"cms.token" is named at contract/calls.json: cms.entry.takes.properties.key.default, where nothing fills it in.` | Name a setting or a secret only as an API's `base`, its session's `token`, a header's value, or a call's fixed value, as `{ "$setting": "<name>" }` or `{ "$secret": "<name>" }` with an optional `prefix` and nothing else |

### The door (IR901)

`IR901: Only the maintainer may change state/tiers.json, which decides what loads on every page.` The write key, and a signed-in writer who is not on `INREGISTER_MAINTAINERS` as `login:id` (a bare login matches no one), cannot change the tiers file. Leave `state/tiers.json` out of the change, and ask the maintainer to make the tier change while signed in. On a project (`/p/<name>`), the project's key is refused too: ask one of the project's owners, signed in (record [0059](decisions/0058-a-project-has-owners-who-sign-in.md)).

### The door (IR653, IR654)

`IR653: Only the maintainer may add the sign-in adapter "company-id" or change its code, which runs in every gateway that signs a visitor in with it.` A provider card (`kind: "provider"`) is registered by name through the door. The write key and a writer who is not the maintainer cannot add one or change its `targets`. On a project, ask one of the project's owners, signed in. `IR654` says the adapter's code is not a file beside its card: give a path relative to the card with no `..`, such as `company-id.ts`.

### The registry's gateway

`PUT /gateway/tokens` answers 403 for an API's address unless you are the project's owner or the maintainer. It answers 400 for an address that is not `https`, holds a user name, does not resolve, or resolves to a private, loopback, link-local or metadata address. When an answer lists `cleared`, a token was taken away because the address it goes to changed: set it again in the same request as the new address. `DELETE /gateway/tokens` answers 403 unless you are the project's owner or the maintainer, because it takes the addresses too. A token is cleared when anything it is used for changes: the API card, or any call to that API (its method, path, what it takes, fixed values, headers, wait, or a setting's value). Changing only a call's `purpose`, `returns`, `fresh` or `changes` keeps it. Set it again after such a change. A call answers 404 with `There is no such call.` for a project, or a call, that is not there, and also for a public call, a visitor's call, a call that does more than read, and any method but `POST`. It answers 429 after 120 calls a minute from one address, and 408 for a body that takes too long.

### A site's own gateway

- **It does not start: `The gateway cannot tell callers apart.`** Give `clientOf`, the address your server's socket saw (in Bun, `server.requestIP(request)?.address`), or your own `over`. The gateway never trusts a forwarding header on its own.
- **It does not start: a pass-through session needs `endSession`.** An API with `visitor-session` and no adapter passes your session through as it is. Give `endSession(session)` so sign-out can end it.
- **It does not start: the cookie name.** A renamed cookie must start with `__Host-`.
- **It does not start: `subjectKey`.** Give at least 32 bytes, or leave it out.
- **A call answers 500 `must be https`.** Plain `http` is allowed only to `localhost`, `127.0.0.1` or `::1`.
- **A call answers 403 `does more than read`.** A call to a `site-token` API must be a `GET` (IR656).
- **Every route answers 429.** Each caller has `DEFAULT_CALLS_A_MINUTE` (300) a minute on every route. Check that `clientOf` gives each caller their own address, not your proxy's.
- **A signed-in visitor is told they are signed out.** A session goes only to the adapter that issued it: set the cookie with `sessionCookie(session, { adapter: '<name>' })`. With two adapters, an unnamed session goes to neither.
- **A revoked session still works for a moment.** The gateway keeps an adapter's answer at most two seconds. Call `gateway.forget(session)` when you revoke one.
- **A bearer caller gets `{ "error": "expired" }`.** It is never refreshed by the gateway: renew the session and call again.
- **A visitor's kept slices are gone after sign-in.** They are read back only for the visitor who kept them, by the gateway's subject. Give your adapter a `subject` and keep `subjectKey` the same across restarts.

### The door (IR902)

`IR902: Only the maintainer may change the code of the owner "signup", which runs on every site that activates it.` Adding `code` to an owner, pointing it at another file, taking it away, or removing an owner that has code needs the maintainer's sign-in, as for the tiers file (record [0034](decisions/0034-owner-code-changes-need-the-maintainer.md)). A change that keeps `code` as it is goes on as before. Leave `code` as it is, and ask the maintainer to make the code change while signed in. On a project, ask one of its owners ([0059](decisions/0058-a-project-has-owners-who-sign-in.md)).

### The door (IR903)

`IR903: Only the maintainer may name or change the code of the behaviour "dismiss", which runs on every site that uses it.` A behaviour card sent through MCP `register` may change its purpose, other names, reads or ARIA, but `targets` must stay as the stored card has them. A new behaviour that names code needs the maintainer's sign-in too, as an owner's code does (IR902). Leave `targets` as they are, and ask the maintainer to make the code change while signed in. On a project, ask one of its owners ([0059](decisions/0058-a-project-has-owners-who-sign-in.md)). See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md).

### The door (IR904)

`IR904: The behaviour "dismiss" names its web code as "../../../../etc/hosts", which is not a file beside its card.` Even for the maintainer, a behaviour's code sits beside its card or in a folder named in `registerFrom`: a path relative to the card, with no `..` and not starting at `/`. Put the file there and name it, such as `"targets": { "web": "dismiss.ts" }`. When the maintainer points a card at other code, the check reads the newly named file; if it is not there, IR150 says so.

### The door (IR905)

`IR905: Only the maintainer may change locks.json, the locks the owner of this registry puts on compositions.` A lock binds every writer of the registry, people and AI tools alike, so a lock any writer could lift would hold no one. The write key, and a signed-in writer who is not on `INREGISTER_MAINTAINERS`, cannot set, change or lift one. A registry on your own machine has one user, who is the maintainer. On a project (`/p/<name>`), the project's key cannot either: a signed-in owner of the project can, on that project only ([0059](decisions/0058-a-project-has-owners-who-sign-in.md)). Leave `locks` out of the change, and ask the maintainer to make the lock change while signed in. A lock the maintainer sends is held to IR307, and every page is checked again: a lock that a use already breaks is refused with IR308, `Locking "choice.tap" on "select-field" would break "size-row", which sets it.` Take the setting off those uses first, in the same change or an earlier one. See [0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md), answer 6.

### The registry (IR7xx)

See [the blocks guide](blocks-guide.md#what-the-check-reads). Most common: IR706, a block's code makes its own `<button>`, `<a>`, `<input>` or `<h1>`. Make the atom's element instead. IR702: export the element as `IrName`. IR708 and IR709: no words or colours in code. IR713: the code sits beside a file with the same name, usually its card (`tooltip.json` and `tooltip.ts`). A bundler asked for `tooltip` without an extension can pick the card. Move the code into a folder of its own and point the card at it: `{ "web": "tooltip/web.ts" }`. IR714: `"star-rating" is an atom, but its card does not name the control it makes.` Add `"control"` to the card: the tag of the one element the atom makes once and keeps, such as `"button"`, or `"self"` when it draws on its own element. Only atoms name one ([0053](decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)).

### IR900

Not from the check. The registry says IR900 when a change cannot even be tried: an edit at an address that is not there, a card with no name, a language or brand that does not exist, a name from a released library. Use `get` for the outline and addresses. To add a language, put `"languages": ["es"]` in the same change as its words.

## A page made of parts

The runtime says these in the browser console (record [0051](decisions/0051-several-parts-on-one-page.md)). In development and in CI it throws, so the build or the test run fails. In production it only warns, once, and leaves the second copy alone, so a live part never goes blank. See [Pages made of parts](using-in-a-site.md#pages-made-of-parts).

| Message | Cause | Fix |
|---|---|---|
| `InRegisterAi: a second copy of the blocks stylesheet is on the page (release 0.7.0, beside the installed copy of the same release).` | A part built the blocks' CSS into its own bundle, or the page links `blocks.css` twice. Every copy uses the same class names, so the copy loaded last decides how blocks look | Build no blocks CSS into a part. Install the release's `web/blocks.css` once, with `installBlocksStylesheet` or `mountPart`, or link it once in the page's head with `data-ir-stylesheet` |
| `InRegisterAi: a copy of the blocks stylesheet from another release is on the page (release 0.6.0, beside the installed release 0.7.0).` | A part still carries an older release's sheet | Every part on the page moves to the new release together |
| `InRegisterAi: the blocks stylesheet is from release 0.6.0, and the runtime is from release 0.7.0.` | The page loads the script of one release and the sheet of another, often a cached old sheet | Load both from one release. `web/manifest.json` names the pair, each with its hash and a copy named by it, so a long cache cannot mix them |
| `InRegisterAi: a runtime from release 0.6.0 installed the blocks stylesheet, and a runtime from release 0.7.0 is installing it again.` | Two parts of two releases on one page | Move every part to one release |
| `InRegisterAi: a second brand stylesheet is on the page (Sample company 1a2b..., beside the installed Sample company 3c4d...).` | A part generated its own `brands.css`, often from an older definition | Load the site's `brands.css` once. Two parts that need two brands choose them with `data-brand` on their own root |
| `InRegisterAi: there is no blocks stylesheet to install.` | `installBlocksStylesheet` or `mountPart` was called with no `css`, and the page links no sheet | Hand in the text of `web/blocks.css` as `css`, or link it in the head with `data-ir-stylesheet` |
| `InRegisterAi: this element already holds a part.` | `mountPart` was called twice on one host | Call `dispose()` on the first part, then mount again |
| A shadow-root part draws with no brand colours | The host has no `data-brand` and the brand stylesheet is from before 0051 | Run `generate` again: the brand stylesheet now has `:host(:not([data-brand]))` for the default brand |
| `The blocks stylesheet has "html.dark" ..., which is not on the closed list` (from `bun run release`) | A rule in `styles.css` is anchored on the document with an anchor a shadow-root part cannot follow | Anchor it on a block's element. The closed list is in `packages/generate/src/anchors.ts` |
| `The blocks stylesheet is ... bytes, over its budget` (from `bun run release`) | The sheet grew past `STYLESHEET_BUDGET` | Find what grew before raising the budget in `packages/release/src/css.ts` |

## Commands

| Message | Cause | Fix |
|---|---|---|
| `<dir> is not a definition folder. It has no inregister.json.` | Wrong folder | Give the folder that holds `inregister.json` |
| `Unknown option --x.` | A flag the command does not have | See the usage line printed under it. Exit code 2 |
| `Say what to look for.` | `find` with no words | `bun run find modal` |
| `generated/registry/shared-list.json is missing. Run generate first.` | `find` before `generate` | `bun run generate` |
| `No release was made: the definition does not pass the check.` | `bun run release` refuses a failing sample | Fix the check first |
| `serve needs Node 20 or later. This is Node 18...` | A release's `serve` on an old Node | Use Node 20 or later. The other commands work on 18 |
| `nothing is written` after `Refused` | Working as meant | Read the problems, fix, send again |
| `A card needs a name.`, `"x" is not a page or a composite. Only those can be registered here.` | `register` cannot take a coded block | A block with its own code is registered from a folder named in `inregister.json` |
| `Nothing was rewritten. Fix these first.` | `format` found a file it cannot read | Fix what it printed above |

### The registry starts and then stops at once

Without `--public`, the registry stops when its standard input closes, which is how an AI tool ends it. Started in the background with no input, it stops straight away with exit code 0. Run it in a terminal you leave open, or keep input open:

```sh
sleep 86400 | bun run serve definition-copy --port 4320
```

For something that should keep running, use `--public` (see [self-hosting](self-hosting.md)), which has no standard input.

### Nothing answers on the port

- Local mode listens on `127.0.0.1` only. A request that names another host is `403`: `This service answers its own machine only.`
- Check the port: `curl http://127.0.0.1:4320/health`.
- A page may take a moment to appear after a change: the live side works it out again just after the change is accepted.

## The registry's start-up messages

These go to standard error when a hosted service starts (`--public`).

| Message | Meaning and fix |
|---|---|
| `Both DATABASE_URL and MONGODB_URI are set. Set only one: ...` | The service refuses to start. Remove one |
| `DATABASE_URL "..." does not start with a known scheme. Use postgres:// or postgresql://, mongodb:// or mongodb+srv://, sqlite:<path>, file:<folder>.` | The service refuses to start. Fix the address, or name a store module of your own in `INREGISTER_STORE_MODULE` |
| `DATABASE_URL "C:\data" starts with a drive letter, not a scheme. Write sqlite:C:\data for a SQLite file, or file:C:\data for a folder of JSON files.` | A Windows path with no scheme. Write the scheme in front |
| `INREGISTER_STORE_MODULE could not load "x": ...` or `... must export both openStore(url) and openAuthStore(url).` | The module is missing or incomplete. See [storage](registry.md#any-other-database) |
| `WARNING: no database is set (DATABASE_URL), so nothing registered here is saved. ...` | Every change is lost at the next restart. Set a database, see [storage](registry.md#storage) |
| `No write key and no GitHub sign-in are set, so nothing can be changed.` | Read-only. Set `INREGISTER_WRITE_KEY` or the GitHub settings |
| `WARNING: INREGISTER_WRITERS is empty, so nobody can sign in to write.` | GitHub sign-in is on and nobody is listed. Set it, then restart |
| `auth: no host name is set, so signing in is off: set INREGISTER_HOSTS.` | Sign-in needs a public address. Set `INREGISTER_HOSTS` |
| `No host name is set, so only this machine is answered: set INREGISTER_HOSTS.` | Outsiders get `403: This service does not answer for that host name.` Set the names you serve |
| `Sign-ins are kept in memory only: they are lost when the service restarts...` | Sign-ins are not saved without a database. People sign in again after a restart |
| `No INREGISTER_BUILD_HOOK is set, so the site is not asked to build again after a change.` | Fine if you do not want it |
| `The site's build hook answered 404. The next accepted change will try again.` | The hook address is wrong or expired |
| `store: dropped N saved file(s) because the repository's own copy has changed: ...` | You shipped a newer file than the saved copy. Yours won |
| `N problems to fix` in the first line | The definition has errors already. A change that adds none is still accepted |
| `auth: a sign-in change was NOT saved: ...` or a save that failed | The database is not reachable. The change holds until restart |

## Signing in and writing

| You see | Cause | Fix |
|---|---|---|
| `401` on `register`, with `WWW-Authenticate` | Not signed in | Sign in from the tool (`/mcp` in Claude Code), or send the write key |
| `401` with `error="invalid_token"` | The token or key is wrong or expired. An access token lasts an hour | Sign in again, or fix the key |
| `Sign in first. Nothing was written.` | A tool reached `register` without a sign-in | Sign in |
| `403: This service does not answer for that host name.` | The `Host` is not in `INREGISTER_HOSTS` | Add it |
| `429 slow_down` | More than 40 sign-in requests a minute from one address | Wait a minute |
| Signed in but cannot write | The login is not in `INREGISTER_WRITERS`, or the `login:id` number differs | Add it and restart |

## Accessibility gate

| You see | Fix |
|---|---|
| `The site did not build.` | Run `bun run --cwd apps/react-demo build` and read its error |
| A browser is missing | `bunx playwright install chromium` |
| A failure line such as `axe` or `checks` with a brand and a selector | Find the block, fix it in all three brands, run that section again: `bun run a11y checks --skip-build` |

See [accessibility](accessibility.md).
