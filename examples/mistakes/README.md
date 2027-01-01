# Mistake files

Each file here is one realistic mistake an AI coding tool would make. The check refuses every one of them and says what to do instead.

Run one from the repository root:

```sh
bun packages/check/src/cli.ts definition --with examples/mistakes/hand-rolled-button.json
```

`--with` can be given more than once. The files in `definition/` are never changed. The mistake is laid on top of the definition in memory, and then the check runs.

| File | The mistake | Code |
|---|---|---|
| `hand-rolled-button.json` | A page uses an invented "primary-button" | IR101 |
| `recomposed-pricing.json` | A page rebuilds the pricing table from small blocks | IR402 |
| `typed-in-words.json` | A page has words typed straight in | IR201 |
| `missing-spanish.json` | A new word exists in English only, not in Spanish or French | IR210 |
| `distinct-from-not-a-list.json` | A card writes one `distinctFrom` entry without the brackets | IR404 |
| `local-start-is-a-bind.json` | A card's local value starts with a bind, which would be drawn as words | IR358 |
| `equals-another-kind.json` | A status code listed as numbers is compared with the words "404" | IR360 |
| `settings-handed-on-too-far.json` | Cards hand parts of a setting down, two ways each, more deeply than the check follows | IR359 |
| `arrows-pass-the-buttons-by.json` | `roving-focus` sits over buttons that are each inside a row (a warning) | IR361 |
| `list-edit-with-no-key.json` | An action adds a note to a list with no key | IR362 |
| `unused-word.json` | A shared word that no page or composite uses (a warning) | IR214 |
| `screen-step-that-is-not-one.json` | `screens` names a step of its own | IR388 |
| `screen-width-in-pixels.json` | `screens` gives a width in pixels | IR389 |
| `screen-steps-out-of-order.json` | `screens` moves a step past the next one | IR390 |
| `unreadable-brand.json` | A brand's button text cannot be read on its button | IR505 |
| `toned-button-on-a-dark-fill.json` | A brand makes its second button dark, and a button there names a tone that cannot be read on it | IR528 |
| `brand-value-with-css.json` | A brand value carries a semicolon and a brace, so it would end its line and open a new rule | IR514 |
| `small-words-with-no-reason.json` | A brand has 11px words and `smallWords` gives no reason, so nothing is allowed | IR512, IR527 |
| `backend-renamed-field.json` | The backend renames a field the pricing page uses | IR602, IR607 |
| `wrong-level.json` | A block holds a page | IR103 |
| `old-level-name.json` | A card still says `molecule`, a level from before 0066 (a warning) | IR177 |
| `block-holds-itself.json` | Two blocks that hold each other | IR178 |
| `name-no-file-can-have.json` | A block has a slash in its name, and files are named after it | IR190 |
| `composition-that-names-code.json` | A composition has `targets`, which only a coded atom or a behaviour has (a warning) | IR191 |
| `settings-that-fight.json` | A row with a growing field and spread set to center, and a container with a frame step and the old max | IR136 |
| `split-without-proportions.json` | Equal columns given split, which only works with proportions | IR136 |
| `side-width-without-a-side.json` | Columns given sidewidth with a proportion that has no side column | IR136 |
| `motion-without-its-list.json` | Stagger on a node that does not repeat, enterOn with no enter step, otherwise with no when | IR136 |
| `link-with-no-line-in-a-sentence.json` | A link with no underline beside words on one line | IR197 |
| `heading-with-no-words.json` | A heading with no text and no link | IR198 |
| `icon-only-link-without-icon.json` | An outside link shown icon only, with no icon | IR136 |
| `outside-link-loud-and-coloured.json` | An outside link drawn as a button that also takes the action colour on card hover | IR136 |
| `dialog-width-and-height.json` | A dialog is given the full width and a height step on one use, two settings that fight | IR136 |
| `drawer-surface-colour.json` | A drawer's surface is a typed-in colour, not a step naming one of the brand's surfaces | IR125 |
| `lightbox-picture-typed-in.json` | A lightbox's picture is typed into a page, not bound to content | IR826 |
| `space-per-screen-typed-in.json` | A container's padding per screen typed in as pixels, not steps | IR125 |
| `children-not-said.json` | A block with a slot that does not say what a framework may do to its children | IR134 |
| `misspelled-manifest-key.json` | `inregister.json` has a misspelled key, which would otherwise be ignored in silence | IR135 |
| `region-that-is-not-one.json` | `regions` in `inregister.json` has `UK`, and the code for that region is `GB` | IR228 |
| `default-region-not-listed.json` | The default region is not one of the regions | IR229 |
| `state-in-a-composite.json` | A composite reads shared state itself | IR303 |
| `list-without-a-key.json` | A page repeats a plan card over a list with no key | IR144 |
| `unknown-helper.json` | A bind is passed through a helper that was made up | IR310 |
| `helper-wrong-value.json` | A list helper is passed a yes or no: `count` on whether a list is open, not on the ticked keys | IR317 |
| `site-own-helper.json` | A site writes its own helper, `double`, with no steps, so nothing would run it | IR318 |
| `helper-step-reads-the-page.json` | A step of a site's own helper reads shared state, not what it is handed | IR322 |
| `helper-reaches-itself.json` | Two of a site's helpers use each other | IR323 |
| `helper-grows-too-large.json` | A helper doubles its answer at every step | IR324 |
| `helper-gives-the-wrong-answer.json` | A worked case says one thing and the steps another | IR325 |
| `helper-with-no-dot.json` | A site's own helper has a name a later release could take | IR326 |
| `helper-with-no-purpose.json` | A site's own helper does not say what it is for | IR184 |
| `helper-copied.json` | One helper under two names | IR327 |
| `redeclared-helper.json` | A site rewrites the card of a shipped helper, `count`, while the product's code still runs | IR319 |
| `helper-sets-wrong-shape.json` | `with-field` sets a whole-number field to words | IR311 |
| `link-to-nowhere.json` | A page links to a route no page has | IR114 |
| `pagination-to-a-script.json` | Numbered pagination is given a script address to put page numbers after | IR137 |
| `asks-for-a-hover-card.json` | A page asks for a hover card, which is left out on purpose | IR120 |
| `nested-too-deep.json` | A page wraps one line in thirty-six stacks, deeper than anything may nest | IR182 |
| `toast-too-quick.json` | A brand sets a toast's time under the 5s least | IR524 |
| `tap-step-too-small.json` | A brand's compact tap step is under 24px | IR512 |
| `dark-side-with-a-light-panel.json` | A dark side that never says what its inverse panel is, so it is a light slab on a dark page (a warning) | IR547 |
| `dark-side-with-no-current-mark.json` | A dark side bar whose current item has no mark and no fill of its own | IR505 |
| `side-links-too-faint.json` | The links of a dark side bar in a grey that cannot be read on it | IR505 |
| `brand-per-part.json` | A brand made for one part: a copy of brand a with two settings changed, put round a badge with `brand-section` (a warning) | IR240 |
| `shadow-step-not-set.json` | A brand leaves out the raised shadow step | IR501 |
| `handle-setting-reaches-nothing.json` | A use sets `chioce.tap` on select-field, misspelling the handle `choice` | IR305 |
| `handle-and-setting-reach-one-part.json` | A use sets a composition's own `size` and `choice.tap`, which reach the same setting of one select | IR306 |
| `lock-names-nothing.json` | `locks.json` locks a setting the part does not take | IR307 |
| `sets-a-locked-setting.json` | A use sets a setting the application owner locked; the check says the owner's reason | IR308 |
| `tap-step-not-on-scale.json` | A button use names a tap step that is not on the scale | IR105 |
| `tap-and-density-on-one-use.json` | One button use sets both `density` and `tap` | IR136 |
| `registered-block-rolls-a-button.json` | A registered coded block makes its own button | IR706 |
| `icon-brand-b-lacks.json` | A page asks for an icon that one brand's icon set does not have | IR803 |
| `icon-set-with-script.json` | An icon set draws a script element | IR801 |
| `font-wrong-shape.json` | A font has no faces and an unknown fallback | IR811 |
| `font-css-injection.json` | A font face carries a character range that would break out of its stylesheet rule | IR811 |
| `path-blank-not-taken.json` | A call has `{id}` in its path, but what it takes has no `id` to fill it | IR613 |
| `font-file-not-stored.json` | A font face names a file that is not stored | IR812 |
| `font-file-not-a-font.json` | A font face is a file that is not a font | IR813 |
| `font-same-family.json` | Two fonts have the same family | IR814 |
| `font-weight-missing.json` | A brand sets a weight its font does not have | IR815 (warning) |
| `font-button-weight-missing.json` | A brand sets a button weight its body font does not have | IR815 (warning) |
| `font-system-body.json` | A brand draws its body in a system font | IR816 (warning) |
| `image-no-alt-text.json` | An image has no alt text and is not marked decorative | IR821 |
| `image-svg-with-script.json` | A logo's SVG carries a script and an event attribute | IR820 |
| `state-name-in-two-owners.json` | A name is provided by the session owner and by the old central file | IR614 (and IR625) |
| `page-activates-unknown-name.json` | A page activates a name no owner declares | IR615 |
| `owner-makes-itself-eager.json` | An owner's file names its own tier | IR616 |
| `slice-says-start.json` | A slice says `start` where it says `initial` | IR676 |
| `tiers-names-no-owner.json` | The tiers file lists an owner that does not exist | IR617 |
| `action-sets-other-owners-state.json` | An action changes another owner's state | IR620 |
| `owner-wait-too-short.json` | An owner waits 10 milliseconds | IR623 |
| `state-still-in-central-files.json` | A slice is added to the old central file (a warning) | IR625 |
| `name-without-owner-prefix.json` | An action does not start with its owner's name | IR626 |
| `action-runs-its-own-owner.json` | An action runs another action of its own owner | IR627 |
| `action-invalidates-unknown-call.json` | An action says it makes an unknown call out of date | IR622 |
| `call-fresh-out-of-range.json` | A call keeps its answer new for far too long | IR623 |
| `call-changes-on-a-write.json` | A call that writes says the backend can signal its data changed | IR628 |
| `call-changes-by-unknown-field.json` | A call picks out entries by a field it does not take | IR628 |
| `call-version-not-in-the-answer.json` | A call names a version its answer does not have | IR687 |
| `action-version-not-in-the-answer.json` | An action names a version its answer does not have | IR688 |
| `file-kept-in-state.json` | A file a person chose is kept in shared state | IR690 |
| `action-with-no-version.json` | An action makes a call old that the backend signals, and does not say which version it made | IR688 |
| `call-changes-with-no-version.json` | A call the backend can signal does not say where its version is | IR689 |
| `owner-code-leaves-its-folder.json` | An owner's code path climbs out of the definition | IR630 |
| `owner-code-imports-a-file.json` | An owner's code imports a file beside it, which is not served | IR631 |
| `owner-code-imports-by-name-at-run.json` | An owner's code imports a file by an absolute path, and another by a name worked out when it runs | IR631 |
| `call-header-typed-in.json` | A call types its access token into the definition as a header | IR632 |
| `call-to-unknown-api.json` | A call goes to an API that `contract/apis.json` does not declare | IR633 |
| `session-source-unknown.json` | An API names a session source the product does not have | IR640 |
| `call-sets-the-host-header.json` | A call sets the Host header, which would send the site token to another app | IR655 |
| `site-token-call-writes.json` | A call deletes with the site's own token | IR656 |
| `secret-named-in-what-a-call-takes.json` | A call names a secret where nothing fills it in | IR657 |
| `session-token-typed-in.json` | A content service's token is typed into the definition as the API's session token | IR641 |
| `site-token-without-a-secret.json` | An API holds one token for the site but names no secret for it | IR642 |
| `provider-not-registered.json` | An API takes the visitor's session from a provider whose adapter was never registered | IR643 |
| `signed-in-page-without-sign-in-step.json` | A page needs a signed-in visitor, and no sign-in step is named | IR645 |
| `signed-in-page-reads-a-public-call.json` | A page for signed-in visitors reads a call anyone could make without signing in | IR647 |
| `provider-wrong-shape.json` | A sign-in adapter has a browser target and the wrong exports | IR649 |
| `slice-named-visitor.json` | A feature takes the name `visitor`, which the product keeps for the signed-in visitor | IR650 |
| `provider-named-visitor.json` | A sign-in adapter is named `visitor`, the site's own adapter's name in a cookie | IR650 |
| `visitor-mark-with-no-session.json` | A slice is marked as the visitor's, and no API has a visitor's session, so nothing would ever clear it | IR671 |
| `too-much-to-follow.json` | Sixteen blocks each place the one before twice, more than the check can follow | IR672 |
| `call-sends-secret-in-address.json` | A call sends a secret as a fixed value, which would put it in the address | IR634 |
| `map-for-unknown-call.json` | A map turns the answer of a call that does not exist | IR635 |
| `map-shape-name-misspelled.json` | A map says it gives `"rich-txt"`, a named shape the product does not have | IR100 |
| `state-name-not-plain.json` | A slice name has three parts | IR612 |
| `page-warms-an-always-owner.json` | A page warms an owner that is always active (a warning) | IR618 |
| `page-uses-a-cold-owner.json` | A page shows state whose owner it does not activate (a warning) | IR619 |
| `page-over-its-budget.json` | A page activates more owners than its budget | IR624 |
| `page-budget-out-of-range.json` | A page has a budget of nothing | IR623 |
| `image-file-not-stored.json` | An image names a file that is not stored | IR818 |
| `image-not-registered.json` | A page asks for an image that is not registered | IR824 |
| `image-wrong-brand.json` | An image has a picture for a brand that does not exist | IR823 |

## The format

A mistake file is a JSON object. Every field is optional. In every map, a value of `null` removes that item.

| Field | What it does |
|---|---|
| `story` | One plain sentence saying what went wrong. Printed at the top of the report |
| `entries` | A list of cards, written as they would be in `atoms/`, `compositions/` or `pages/`. A card with the name of an existing entry replaces it. Otherwise it is added |
| `removeEntries` | A list of names to take out of the shared list |
| `words` | `{ "<language>": { "<key>": "word" } }`. Adds or replaces shared words |
| `brands` | `{ "<brand>": { "--setting": "value" } }`. Adds or replaces brand settings. Use the brand id `shared` for `brands/shared.css` |
| `floors` | A list of extra floors, added to the ones in `brands/floors.json` |
| `scales` | `{ "<scale>": { "steps": [...], "after": { "<step>": "<step before it>" } } }`. A site's own `brands/scales.json`, laid over the scales as the loader lays it: new steps, and where each goes |
| `content` | `{ "<key>": { "<language>": { ... } } }`. Adds or replaces page content |
| `iconSets` | `{ "<name>": { "name", "kind": "icon-set", "style", "viewBox", "licence", "icons" } }`. Registers or replaces an icon set |
| `fonts` | `{ "<name>": { "name", "kind": "font", "family", "fallback", "licence", "faces" } }`. Registers or replaces a font |
| `images` | `{ "<name>": { "name", "kind": "image", "variants", "alt" or "decorative", "licence" } }`. Registers or replaces an image |
| `assetFiles` | `{ "<sha256>": { "path", "bytes" } }`. Adds a stored file. The path is relative to the repository root |
| `helpers` | `{ "<name>": { ... } }`. Adds or replaces named helpers |
| `sources` | `{ "<entry name>": { "web": "the code, as text" } }`. The code that draws a coded entry. This is how a mistake file carries the code half of a registration |
| `leftOut` | A list of extra things left out on purpose, added to the ones in `left-out.json` |
| `locks` | `{ "<composition>": { "<handle>.<setting>": "<why it is locked>" } }`. The application owner's locks, laid over `locks.json`. `null` takes a composition's locks away |
| `appWords` | What `app-words.json` holds: word keys the app's own code reads, such as `"nav.home"` or `"footer.*"`. It replaces the list. `null` takes the file away |
| `contract.calls` | `{ "<name>": { ... } }`. Adds or replaces calls |
| `contract.actions` | `{ "<name>": { ... } }`. Adds or replaces actions |
| `contract.state` | `{ "<name>": { ... } }`. Adds or replaces shared state |
| `contract.backend` | `{ "<path>": { "<method>": { "takes": ..., "returns": ... } } }`. Replaces what the backend says about one method of one path |
| `unsound-behaviour-card.json` | A company's behaviour has no purpose, a motion setting no brand sets, no WCAG criterion and no code | IR150 |
| `unknown-behaviour.json` | A composition asks for a behaviour that is not registered, and puts disclose on a card | IR151 |
| `two-behaviours-one-key.json` | Two behaviours on one overlay both take the Escape key | IR152 |
| `trap-with-no-way-out.json` | trap-focus on an overlay with nothing to set it back to false | IR153 |
| `behaviour-on-a-remade-control.json` | A behaviour on a heading whose rank is bound, so its element is made again | IR154 |
| `behaviour-value-no-one-reads.json` | disclose is given a speed it does not read, and a composition says it raises an event nothing raises | IR155 |
| `tabs-without-a-panel-each.json` | Tabs with one panel for all of them instead of one per tab | IR156 |
| `days-with-no-way-on.json` | A page uses the bare grid of days with its month typed in, so no one can reach the next month | IR181 |
| `days-bound-to-a-month-nothing-sets.json` | A page binds the days to a month in shared state that nothing on it sets | IR181 |
| `toned-tick-lost-on-a-card.json` | A tick in a tone on a picked card filled with nearly that colour | IR505 |
| `wash-gradient-end-unreadable.json` | A wash that runs to a colour the words fade out on | IR505 |
| `pressed-mark-none-with-a-wash.json` | A toggle button with no tick and a fill for the pressed state alone, so only the colour would change | IR136 |
| `filled-mark-without-an-icon.json` | A toggle button asks for a filled symbol and names no symbol | IR136 |
| `filled-mark-with-no-filled-symbol.json` | A toggle button asks for a filled form no brand's set has | IR803 |
| `filled-symbol-drawn-the-same.json` | A filled symbol drawn the same as the outlined one | IR833 |
| `bare-card-skipped-off-screen.json` | A card with no frame asked to be skipped while off screen | IR157 |
| `stack-skipped-off-screen.json` | A stack asked to be skipped while off screen | IR157 |
| `letter-badge-with-no-name.json` | A badge of one letter with no words for a screen reader | IR225 |
| `closed-days-from-a-call-that-changes.json` | The closed days of a rule come from a call that does not only read | IR684 |
| `file-kinds-by-their-endings.json` | A file rule names file endings, not media types | IR679 |
| `slice-starts-against-its-rule.json` | A slice starts with a value its own rule refuses | IR682 |
| `constraint-that-is-not-there.json` | An action asks for a constraint whose name is misspelled | IR677 |
| `must-on-an-input-not-taken.json` | An action says what an input must be that it does not take | IR678 |
| `constraint-with-a-rule-of-its-own.json` | A constraint names a pattern, a rule that is not on the list | IR679 |
| `constraint-on-the-wrong-type.json` | A number rule on a typed company name | IR680 |
| `constraint-matches-no-input.json` | A field must match an input the action does not have | IR681 |
| `constraint-with-no-words.json` | A constraint in use has no message: the product's own was taken out | IR226 |
| `constraint-word-with-a-blank-not-filled.json` | A message has a blank its rule does not fill | IR227 |
| `field-rule-that-disagrees-with-its-constraint.json` | A field allows more characters than the action it sends to (a warning) | IR683 |

Example:

```json
{
  "story": "An AI tool added a new shared word in English and forgot the other languages.",
  "words": { "en": { "plans.compare": "Compare plans" } }
}
```

In the report, a card that came from a mistake file shows the mistake file as its place.

Two codes cannot be shown by a mistake file, because a mistake file cannot place files: IR713 (code beside its card) and IR819 (a file that is not the image its name says). IR817 (an image entry's shape) and IR822 (alt text missing in a language) have no mistake file yet. All four are proved by tests in `packages/check/test`.
