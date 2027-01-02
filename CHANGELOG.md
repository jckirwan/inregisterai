# Changelog

What changed in each release of InRegisterAi: the definition format, the check, the web runtime and the release a site installs. The drift scanner and the migration tool have their own: [packages/scan/CHANGELOG.md](packages/scan/CHANGELOG.md) and [packages/migrate/CHANGELOG.md](packages/migrate/CHANGELOG.md).

The version is set in one place, `RELEASE_VERSION` in `packages/web/src/release.ts`. Before 1.0, a change that breaks a site raises the minor version.

## Unreleased

### Fixed

- `generate` and `serve` from a release write and serve the code of an owner of state under Node. Before, only Bun could, and under Node the code was left out with no word. `generate` now names an owner whose code it had to leave out (#556).
- `web/server.js` draws a site's own atoms in a page's HTML, when the site registers them after importing it. Before, they were left empty until the browser drew them. One that fails on the server is left to the browser ([on a server](docs/blocks-guide.md#on-a-server), #557).
- The Tailwind preset (`web/tailwind.css`) builds on a site whose Tailwind has a prefix (#558).

## 0.26.0 - 2027-01-02

A release's core no longer holds every behaviour, so a page loads far less. The rest is what rebuilding other libraries' components showed was missing or broken in 0.25.0. Each new decision record, [0222](docs/decisions/0222-settings-are-refused-only-where-they-can-hold-together.md) to 0338, says what is left out, and why.

### Added

**Fields and choices**

- `option-group` takes `ruleabove`, a line that parts it from the group before. `stack` takes `paddinginlinestart` and `paddinginlineend`, room at one side of its lines.
- The icon scale has a step `regular-5` between `regular` and `large` (`--icon-size-regular-5`), half way between them unless the brand says another, such as 24px between 16px and 32px. So has every `iconsize`, and the `size` of `busy`.
- `day-grid` takes `weekrows: month`, which draws only the weeks its month has. Six weeks stay the default.
- Room above and below on one use, by a step of the space scale: `itempadding` on a row of tabs or segments, a list of pages or a trail and a stack of menu rows or options, and on the recipes `tabs`, `segmented`, `pagination`, `menu` and `listbox-select`; `paddingblock` on `toggle-button`. Each part is then as tall as its words and that room, and never under 24px.
- The icon scale has two more steps between small and regular: `small-5` and `small-75`, half way and three quarters of the way unless a brand sets them.
- A brand may ask for thinner letters in the browsers that draw them, `--letter-smoothing: antialiased`. Nothing is written for a brand that does not.
- A brand may set how thick the line under a link is, `--link-line-width`: a length, `auto` or `from-font`. The default is the rule width, as before.
- `field-hint` takes `tone`, `option` takes `weight`, `day-grid` takes `headweight` and `headtone` for the names of the weekdays, and `plot` takes `iconsize` for the marks of its key.
- `segment-field`, `data-tree`, `option` and `plot` take `tracking`, and `data-tree` takes `iconsize` for the icons of its rows.
- Every field takes `fieldpadding`, the room at the two sides of its words, such as 0 for an underlined one. `listbox-select` takes `paddinginline`.
- `button`, `select` and `listbox-select` take `boxwidth`, a step of the extent scale, so one use has a width of its own and the list of a drawn select is as wide. `listbox-select` takes `listwidth: words`, a list as wide as its longest option.
- Brand setting `--small-tracking`: the letter spacing of every word drawn small, as `--small-leading` is their line height.
- `field-label` takes a `leading` step, as `text` does.
- Fields take `labeltone`. `text-field` takes `format: money` with `currency` and `format: percent`, and `disclose` may sit on it, so the field opens its own dialog, such as a calendar for a typed date ([0234](docs/decisions/0234-a-text-field-may-open-its-own-dialog.md)).
- `listbox-select` takes `look`, `chips`, `framed` and a slot `end`, `button` takes `chips`, `row` takes `look: field`, `combobox` takes slots `start` and `end`, and `option` a slot `content`. `text-area` takes `signlook: tokens` ([0235](docs/decisions/0235-a-drawn-list-and-typed-words-take-more-of-a-fields-shape.md)).
- `join-form` raises `formsent` and `formreset`, and with no `form` only tells.
- A colour typed as words or one channel at a time: behaviour `colour-entry`, recipe `colour-fields` ([0237](docs/decisions/0237-a-typed-colour-is-a-field-with-a-behaviour.md)). Behaviour `pick-screen-colour`, recipe `screen-colour`. A colour area can send its value with a form, show it and stand upright. A colour chip takes `stops` ([0283](docs/decisions/0283-a-colour-chip-shows-a-gradient.md)).
- Behaviour `tick-all` and recipe `all-ticks`: one box for the boxes of a part ([0238](docs/decisions/0238-one-box-may-stand-for-the-boxes-of-a-part.md)). A checkbox card has a content slot, a checkbox takes `look: swatch`, and a toggle button takes `chosentone`. The combobox behaviour takes `picked` and raises `named`, and `search-select` takes `value` and `labelunseen`.
- Three brand settings for an underlined field by state: `--field-underline-line`, `-focus` and `-open` ([0275](docs/decisions/0275-one-use-takes-more-named-looks.md)).
- Constraint `not-below`: a number, day, time or moment no less than another input of the same action ([0265](docs/decisions/0265-a-rule-across-two-inputs-and-printing-asked-from-elsewhere.md)).
- `highlight` takes a colour for each term (`washes`) and finds words with or without accents (`noaccents`). An avatar takes a registered `image` and raises `loading`. A dial writes `marks` round its ring. `progress` draws `sections` on a bar, with `shownames`.
- The `time-left` behaviour counts down to a moment (`until`) or up from one (`since`).
- The rich text editor has highlight, subscript, superscript, clear, rule and alignment ([0264](docs/decisions/0264-an-editor-sets-a-side-and-no-first-level-heading.md)).
- `listbox-select` takes `lettertakes`, as do `pick-option` and `active-descendant`: a letter on the closed button picks its match, as a browser's own select does ([0286](docs/decisions/0286-panels-of-one-group-and-a-letter-that-picks.md)).
- A field's own label may stand beside it: `labelplace: beside` on `text-field`, `text-area`, `select` and the number, date, time and segment fields. Labels are as wide as `--field-label-width`, so a form lines up, and stand above by themselves where there is no room.
- A rating of radios with `upto` takes `clears`, so the chosen star can be let go, and `emptytone` for its empty stars. `noted-stars` takes both, with `tone` and `iconsize` ([0287](docs/decisions/0287-a-rating-may-go-back-to-none.md)).
- The `colour-fields` recipe takes `value`, and it and `colour-panel` show a new value given later, so a picker and the number boxes beside it set each other.

**Buttons, links and marks**

- `ownlook` keeps the brand's own button colours on a washed, dark or picture ground. IR528 refuses it only where the words cannot be read ([0270](docs/decisions/0270-a-button-may-keep-its-own-look-on-a-ground.md)). `inheritink` does the other thing: a text button takes the colour of the words round it ([0258](docs/decisions/0258-a-button-may-take-the-colour-round-it-and-other-small-looks.md)).
- A link that stands alone may have no underline at any weight and tone. Beside words on one line it keeps its line unless it is bold (IR197, [0272](docs/decisions/0272-a-link-that-stands-alone-may-have-no-underline.md)).
- `outside-link` drawn as a button takes `tone` and `outline` ([0274](docs/decisions/0274-a-link-drawn-as-a-button-takes-a-tone-and-an-edge.md)). `heading` may hold the link that is its words (IR198, [0273](docs/decisions/0273-a-heading-may-hold-the-link-that-is-its-words.md)).
- A current link may be marked by `underline`, `beside` or `solid`, with `--current-mark-width` and `--current-mark-offset` ([0271](docs/decisions/0271-the-current-link-may-be-marked-by-a-line-the-brand-places.md)).
- A button's picture may be an avatar or a colour chip. Any button takes `paddinginline` and `paddingblock`.
- The `radius` scale has the steps `small` and `medium`, for one use in a square brand ([0275](docs/decisions/0275-one-use-takes-more-named-looks.md)).
- `drop-files` takes `kinds`: an item that is neither a file nor words, dropped or pasted, raises `item` with its kind and what it holds. `field` may be left out where no file is taken.

**Lists, trees and steps**

- `data-tree` takes `rename` with a button `renamebutton`, `removelabel`, `removed`, `choosebranch`, `depth`, `expandicon` and `collapseicon`, and its events carry the path ([0255](docs/decisions/0255-a-tree-renames-tags-and-takes-branches.md)). Recipes `choice-tags`, `transfer-list`, `transfer-tree` and `tree-link-branch`.
- `term-list` takes `nameplace: fit`. A board takes `search`. A timeline takes `sides` and `reverse`. An accordion takes `arrowplace`.
- Steps may be marked by dots, and a row may draw tabs as steps. The tabs recipe takes the looks cards and steps, `barside`, `tabweight`, `chosenweight`, `barthickness` and `railthickness`, and tabs that are disabled or done. Recipe `closable-tabs` ([0259](docs/decisions/0259-steps-take-dots-and-tabs-and-tabs-close-by-a-mark.md)).
- Page buttons take `round`, `pageframe`, `chosentone`, `siblings` and `boundaries` ([0260](docs/decisions/0260-page-buttons-take-looks-per-use-and-a-tree-branch-may-be-a-link.md)). Recipes `pagination-every` and `pagination-every-button` show every page number.
- A card can take a list that names its icons, checked where the list is written ([0231](docs/decisions/0231-a-list-a-card-takes-may-name-its-icons.md)).
- `data-tree` takes `select` beside `tick` with `foldby: arrow`: a press on a row's words chooses it, its box ticks it and its arrow folds it.
- `grid-list` takes `typeahead`: typing goes to the next row whose words start with the letters, as `grid-cells` has it for the rows of a table.

**Tables, the schedule and dates**

- Operation `pivot` and recipe `pivot-table` ([0252](docs/decisions/0252-records-added-up-in-a-pivot.md)). Recipe `column-table`. `table` takes `rowheadercolumns` and `columncount`, and a tree of rows can be sorted ([0253](docs/decisions/0253-tables-with-several-row-headers-no-heads-and-a-sorted-tree.md)).
- In a grid, a menu or window over a cell keeps its keys. On a button that opens something the arrows move the grid, and Enter opens it ([0254](docs/decisions/0254-keys-in-a-grid-with-windows-over-its-cells.md)).
- `schedule` takes resources as a tree, days together with resources, `firstday`, `weekends` and `daypress`. Recipe `event-editor` ([0246](docs/decisions/0246-items-of-a-schedule-and-a-window-beside-its-opener.md)).
- The calendar and day grid pick several weeks, or a first and a last one, can be emptied, take ready picks and an error text, and days of a month can hold blocks. The calendar recipe takes `firstshown`, `titletone` and `titlerank` ([0249](docs/decisions/0249-calendars-take-weeks-unpick-ready-picks-and-days-that-hold-blocks.md)). Formatter `quarter`, helper `time-out`, and the dial raises `done` ([0250](docs/decisions/0250-a-clock-face-says-when-a-pick-is-done-and-a-column-knows-what-is-outside.md)).

**Windows, bars and layout**

- `overlay` takes places at the corners and edges, `beside`, `drawback`, `backdrop: faint` or `deep`, and a slot `corner` for a close button in the corner of the screen ([0240](docs/decisions/0240-a-window-that-leaves-the-page-usable-is-left-by-a-press-and-more.md), [0275](docs/decisions/0275-one-use-takes-more-named-looks.md)). `popover` takes `shown` and raises `openchange`. `dialog` and `floating-window` take `place`, and `popover` and `menu` take `panelwidth`. `dialog-role` takes `active`.
- `bar` takes `pinpast` and raises `pin`. `shortcut` with `within` takes one key. `roving-focus` takes `from`, `toolbar-role` takes `first`, `focus-restore` takes `giveback`, and `scroll-to` takes `peek` ([0243](docs/decisions/0243-keys-focus-and-a-bar-that-holds-once-passed.md)).
- `row` takes `direction` by screen, `columns` takes `auto` and `grow`, `columns` and `masonry` can be read as a list, and `row` and `stack` can show on hover ([0228](docs/decisions/0228-direction-and-shares-by-screen-lists-and-actions-shown-on-hover.md)). The sidebar opens as a sheet on a narrow screen ([0229](docs/decisions/0229-a-side-bar-opens-as-a-sheet-with-one-copy.md)). The sidebar recipe takes `side`, `surface` and `closelabel`. `disclose` unfolds sideways, and `page-contents` and `mark-in-view` take `line` ([0230](docs/decisions/0230-sideways-unfold-and-the-line-a-contents-list-reads-by.md)). Notices and toasts take `jumpkeys`, `cornerlabel` and `notelabel`, and a tooltip takes `keylabel`.
- `disclosure` takes `expandicon`, `collapseicon`, `arrowturn`, `arrowgap` and `look: filled-summary`. `stack` takes `scrimstrength`, and `stack` and `card` take `joinedabove` ([0275](docs/decisions/0275-one-use-takes-more-named-looks.md)).
- Behaviour `print-when-asked` ([0265](docs/decisions/0265-a-rule-across-two-inputs-and-printing-asked-from-elsewhere.md)).
- `dismiss` takes `group`, as do the recipes `popover` and `nav-disclosure`: a panel stays open while focus is on another button of its group, so Shift with Tab goes back into it, and one panel of the group is open at a time ([0286](docs/decisions/0286-panels-of-one-group-and-a-letter-that-picks.md)).
- `scroll-box` takes `scrollbarstays`: how long a scroll bar shown on hover stays after the pointer has gone, by the brand settings `--scrollbar-stay-short` and `--scrollbar-stay-long`.
- `slide-mark` takes `marks: open`, so the line of a navigation goes to the open button and not to the current page's link.

**Charts, pictures and words**

- `plot` takes `shade: bands`, `barfill: soft`, `rowheight`, `narrow` and `mark` for a bullet chart, `nokey` and `fallfill: hatched` ([0261](docs/decisions/0261-a-plot-lists-marks-bands-and-hatches.md)).
- QR codes take a tone, a ground and an error level. Watermarks take a second line, an angle and a picture. Recipes `marked-code` and `moment-clock`. Carousel slides follow a drag, the compare slider can sit on the pictures, and `zoom-picture` takes `turn` and `flip` ([0232](docs/decisions/0232-what-a-picture-or-mark-may-be-asked-for.md)).
- A `duration` formatter written as a clock takes `keephour`: `0:02:03` under an hour, so a running time keeps its width.

**The check and the guards**

- Warning IR296: an embed that will show nothing because of `frameHosts`. IR317 says when a whole number is wanted. In the shorthand, `slot name` gives a slot that shares its name with a setting ([0251](docs/decisions/0251-a-slot-may-be-written-slot-name.md)).
- Every setting of every atom is drawn with and without it, and a setting that changes nothing fails ([0224](docs/decisions/0224-every-setting-is-drawn-with-and-without.md)).
- `bun run size` holds the download of the core, the stylesheet and a typical page.
- A recipe may match a component of any library, by its package or by its tag in a template, and the migration tool uses it. `migrate recipes <folder>` says what it would ignore ([0285](docs/decisions/0285-what-a-library-is-comes-from-the-recipes.md)). In a `recipe.json`, a key of `props` or `events` is one prop, and `other` holds the rest.
- A brand may give a chosen table row its own fill and words, with `--row-chosen-surface` and `--row-chosen-text`. A bar marks the row, and the check holds the words at 4.5 to 1.
- A brand may set `--overlay-radius`, the corners of a dialog, a drawer or a sheet that face the page.
- A brand may set `--required-mark-place: start`, which stands the required mark before the words of every field's label.
- A brand may set `--avatar-fit`, and an avatar with a `size` step is then a circle that many times its letters wide.
- `resize-parts` takes `onrelease`: a drag moves only the handle, and the parts take the size when it is let go.
- `segment-field`: the setting `end`, the end of a range, is now `endvalue`, since the slot `end` has that name. The check says so. The `change` event still gives `end`.
- A card's `tone` takes `action`. A button takes `showlabel`, which draws its words beside its picture, and `arrow: still`. A badge takes `iconplace: end`.
- `unfold-cut` takes `inline`: while the words are cut, its button stands at the end of the last line, after the ellipsis.
- `text` with `unseen` is no paragraph, so hidden words are only words.
- `disclose` takes `picker`: a read-only field whose value is chosen in the part opens it, as a date nobody types does.
- The `step-marker` recipe takes `equal`: a linear stepper whose lines share the width.
- `tilt` takes `device`: the atom turns as the phone is turned, for decoration alone.
- A behaviour `double-press` presses the button it reads when a person presses twice on the atom, such as a table cell that starts editing. The button stays the keyboard's and the single press's way.
- `segment-field` takes `leadingzero: drop`, which writes a month, a day or an hour under ten with no zero before it.
- A brand may set `--field-parts: inside`, so a button or a part of a date in a field's frame gives up the frame's edges and the frame keeps `--field-height`. Never under 24px.
- The product's own sizes for words, room, controls, icons and marks are in rem, at the same size, so they follow the size a person sets in their browser.
- The check refuses a size of words written in px (IR549) and gives the rem value to write. A brand with one must change it. `migrate` drafts them in rem.
- One state of a control may take a tone: `--button-tone-hover`, `--tick-wrong-box-surface`, `chosenlook` and `chosenwash` on a chip, and `chosentone` on underlined tabs. The handle of a ring of hues shows its hue again.
- A brand may set `--label-leading`, the line height of a field's own label, a number or `normal`.
- `image` takes `iconsize`, a square at a step of the icon scale, such as a small flag or swatch.
- `highlight` takes `leading`, as `text` does. A brand may set `--table-caption-gap`, the room between a table and its caption.
- `overlay` takes `toppaddingend` and `toppaddinginlineend`, room below its top and at the end of its top's lines.
- A brand may set `--field-text`, the colour of what is typed or chosen in a field, held to 4.5 to 1 on the field.
- A brand may set `--segment-width`, the least width of a part of a date, never under 24px. `segment-field` takes `labeltone`, as the other fields do.
- `segment-field` takes `periodplaceholder`, the words in an empty part for before or after noon.
- The size scale has a step `tiny` under `small`, for every setting that takes a size. A brand sets it with `--text-tiny`, `--tiny-tracking` and `--tiny-leading`, never under 12px. Left out, it draws as small.
- A brand may set `--disclosure-summary-height-open`, the height of a disclosure's summary while it is open.
- `colour-area` takes `boxwidth`, `ratio` for its square and `valueplace: beside`. A brand may set `--colour-knob` and `--colour-strip-height`.
- A brand may set `--choice-row: words`, so the row of a checkbox, a radio or a switch is as tall as its box and words. A press still counts within 24px of height.
- `list` takes `weight`, how heavy the words of its rows are, its steps among them. Left out, each row keeps its own.
- `plot` takes `axisline`, `griddash` and `flush`. A brand may set `--plot-room-start`, `--plot-room-end`, `--plot-room-top` and `--plot-room-bottom`, the room a plot keeps for its axes.
- `schedule` takes `columngap`, `headsize`, `headweight`, `eventsize`, `eventweight`, `eventround`, `eventpadding` and `notime`. A brand may set `--schedule-row-height`, never under 24px.
- A month of a `schedule` takes `weekrows`, `headtone`, `headrule` and `dayalign`, and `headsize` and `headweight`. A brand may set `--schedule-week-height` and `--schedule-head-height`.
- `day-grid` takes `size` and `headsize`, and the `calendar` recipe `daysize`, `headsize`, `headweight` and `titleweight`. A brand may set `--day-gap-inline` and `--day-gap-block`.
- `data-tree` takes `size`, `labelsize`, `indent` and `tap`. A brand may set `--tree-selected-weight` and `--tree-selected-mark`, a bar down the chosen row. A weight under 600 needs the bar (IR560).
- `file-field` takes `iconsize`, and `busy` takes `fill`, a data colour.
- The `date-range` recipe takes `months` and `panelwidth`. Two months stand side by side in a wide panel. In a `popover`, `panelwidth: wide` already does it.
- With `fade`, a `scroll-box` that scrolls sideways fades at each side that has more.
- `day-grid` takes `perrow`, such as years three to a row.
- A `plot` series takes `fallfill: solid`: a solid fall beside a hollow rise.
- `data-tree` takes `arrow: none` and `endplace`.
- `option-list` and `pick-option` take `chosenat: top`, so a column of hours can open with the chosen one first.
- A brand may set `--dial-size`, `--dial-thumb`, `--dial-dot`, `--dial-surface`, `--dial-line` and `--dial-chosen-weight` for a dial's clock face.
- `schedule` takes `headlook: line` and `weeknumbers`, and a brand may set `--schedule-today-surface` and `--schedule-today-text`.

### Changed

- **The core holds less.** Each behaviour has its own file, and `generate` writes the ones your pages use ([0225](docs/decisions/0225-a-release-loads-a-behaviour-when-a-page-uses-it.md)).
- A dialog or drawer with `modal: false` no longer holds Tab. It stays open at a press outside, unless `outside: true` ([0280](docs/decisions/0280-a-window-used-along-with-the-page-stays-open.md)).
- A press made while a behaviour is still loading is held, and made once it has arrived ([0281](docs/decisions/0281-a-press-waits-for-a-behaviour-on-its-way.md)). `web/index.js`, for a site with no bundler, holds the behaviours a typical page uses ([0282](docs/decisions/0282-index-holds-the-behaviours-a-typical-page-uses.md)).
- Helpers few pages use have files of their own, in `web/helpers/`, and `generate` writes the ones your pages use. The code that follows a registry is loaded when a site asks for it ([0284](docs/decisions/0284-the-first-load-holds-only-what-a-page-needs.md)). Run `generate` again after you update.
- A `term-list` with a `gap` gives the value beside a name the same room as the name. It kept the small one, so the two did not line up.
- A plot grid with a set cell size is only as tall as its grid.
- The check refuses two settings only where they can really hold together ([0222](docs/decisions/0222-settings-are-refused-only-where-they-can-hold-together.md), [0247](docs/decisions/0247-fair-cases-the-check-no-longer-refuses.md)). A tone on a see-through button takes the area's colour there ([0223](docs/decisions/0223-a-tone-on-a-see-through-button-is-the-areas.md)).
- A `registerFrom` block that takes a name your own block lists as another name is a warning (IR133), not an error.
- The `select` event of the data grid carries the keys of the rows picked.
- A text button inside a tag takes the tag's words colour. In a ticked tree with `foldby: arrow`, a press on a branch's words ticks it.

### Fixed

- A page a server drew keeps, as it wakes, the shape of a picture turned on its side and the least width of a card. Both were taken off.
- A popover that starts open is not drawn in the corner of the screen before the page wakes. A calendar keeps the blocks of days it does not show, for when their month comes.
- A saved page with a window's corner part is refused, as with anything else put over the page.
- Settings that drew nothing: `text-area` `rows` and `maxrows`, `joined`, `boxgap` and `boxwidth` of a code in boxes, `invalidtone`, plot `shown` as a list, data-tree `boxheight`, list `thickness` with steps, disclosure `tap`, badge `dashed`, an avatar's `late` wait, and a month's `boxheight`.
- Rules lost from `ir-atoms.css`: numbered code lines, fold corners, text wrap, the titled divider, the spotlight of `anchor-position`, and the schedule's line for now.
- The plate that slides under raised segments has the chosen fill, so the chosen words can be read.
- A box with a pale wash inside a filled area or an inverse panel gives the page's words, links, edges and controls back to what stands in it. Before, a link there was white on a pale grey. A framed icon, a key, a button and a toggle button with a pale wash keep their own tones there too.
- IR528 reads a button in a pale box on that box, and not on the dark area round it. An emphasis or a tone chosen by a `match` is each step the match can give, and no other. A `bar` filled with a dark wash is an area too, so an unreadable button on one is now refused.
- An icon named by a field with a fixed list is known through every list helper: `numbered`, `computed`, `grouped`, `grouped-levels`, `by-day`, `values` and the rows of `grid-rows`. Only the ones that keep the shape of a list passed before (IR806).
- A field with two `field-error` blocks is marked and described by the one that has words, whichever comes first. Both had the same id, so an empty first one left the field with no error for a screen reader.
- A card whose `slots` is not a list of names is refused with its place (IR184). It stopped the check.
- An open disclosure with a fill (`filled`, `filled-summary`, `nested`) can be read in a filled area, on an inverse panel and in a picked card. Its words were white on a pale grey there. So can a chosen tree row in a brand that sets `--tree-selected-surface`, and a box with a pale wash in a picked card.
- The chosen row of a `data-tree` takes `--tree-selected-surface`.
- Two settings a use hands to a composition from one value of its own are no longer refused when they can never hold together (IR136), such as a `look` and a `tone` picked by the same `variant`.
- A link with `reach: words` in a list with the trail look is as tall as its words.
- `select` takes `paddingblock`, as `text-field` does. With the room it has of its own it could not be as low as a small `--field-height`.
- `file-field` drawn `plain` is as tall as the brand's fields and its words are the body size. They were small, in the room of a button it does not draw.
- A field's description, and the label of every kind of field, take `--small-leading`.
- A filled button may have a fully clear edge (`--button-border-color: transparent`, and the same for each kind and state). Its fill is then held at 3 to 1 in the edge's place (IR505).
- `disclose` takes `wait` and `linger`: how long a mouse rests before this part opens, and how long it stays once the mouse has left.
- An `overlay` may pick out the words of the field it opens on: `selectfirst`.
- An `overlay` on a side may have its edge only where it faces the page: `edgeside: "page"`.
- Brand setting `--focus-ring-offset`: how far the focus ring stands from what it goes round, from 0px to 4px.
- `outside-link` takes `tracking`, a step of letter spacing, as `link` does.
- Brand setting `--side-item-room-block`: the room above and below the words of a link, a button or a group heading in a side navigation, so its rows can have a height of their own. Never under 24px.
- Brand setting `--button-leading`: the line height of the words on a button, as a number, or `normal` to leave it to the typeface.
- A button may hold its look under a pointer, or pressed, while the menu, popover or panel it opens is open: `--button-open-look`, and one for each kind, such as `--button-quiet-open-look`.
- A brand may run a button's fill under its edge with `--button-fill-box: border-box`. It always stopped inside, so a clear edge showed a thin ring of the page.
- A button with no fill of its own, in the `corner` of an `overlay`, is drawn in the scrim's words. It kept the words it has on the page, which could be black on black. The check now reads a button there as it does elsewhere on a scrim (IR528).
- A side or a rail whose parts are all hidden or left out takes no room. It stayed a bare strip as wide as the side.
- A label resting in a field with a `density` stands on the field's middle. In a compact field it was 6px low.
- `--field-disabled-tint` reaches a file field drawn as a box or an area.
- `migrate` reads a swap rule whose looks hold a step written as a number, or a step for each screen. Such a rule was ignored.
- A link or a button with `reach: words` is at least 24px wide, and has room above and below where its line is shorter than 24px, so nothing comes within reach of its middle (WCAG 2.5.8). Between parts of a column, and in a table cell, only the room that is missing is added.
- `--small-leading` reaches the label and the error of a `segment-field` and a `rich-text-editor`, and the label of a `file-field`.
- A code in `boxes` that is off takes `--field-disabled-tint` in each box. It filled the room between the boxes, and left the boxes white.
- What a waiting `layer` covers stays out of reach when a page a server drew wakes. It could be pressed and reached by the keyboard again.
- A head in the body or the foot of a table keeps no id but its own when a saved page wakes.
- A card's own setting may hold a value for each screen size, such as `"down md:along"`, and hand it to a setting that changes with the screen, such as `direction` on `row`. It was refused (IR105).
- A card whose `slots` is not a list is told so (IR184) wherever another card places it. The check stopped with an error.
- Radios drawn as cards in a `joined` row stand in one frame. Each kept its own round corners.
- The current page button keeps its fill under a pointer, and a button with no fill on a bare overlay takes the scrim's words colour.
- A page's handle reaches a window that is a composition of a composition, however many wrap it, and `resize-parts` and `move-panel` work on one.
- A button with `when` and `otherwise` passes the check again, and the share-bar recipe no longer clashes with `copy-button`.
- The data grid's `select` event said 0 rows were picked.
- A rich text editor on a page drawn by `drawPage` can be typed in at once.
- Names round a radial plot are no longer cut, and radial rings past half a turn draw as rings.
- `active-descendant` with `escapekeeps`: Escape where no choice fits what was typed puts the list away as Tab does, so the chosen words can be put back. It did nothing.
- A press on the words that name a button over an `active-descendant` list puts focus on the button, as it does where the list is `pick-option`.
- A field with `tag-entry` whose tags stand in a `grid-list`, such as `choice-tags`: Backspace goes to the last tag, and the arrow past the last one goes back to the field.
- A standing list of options in a popover, such as an `option-list` of hours in a `scroll-box`, opens with the chosen one in view.
- A button no longer warns that it left out its `spokenlabel` while a page changes its words and its spoken name together.

### Upgrading from 0.25.0

- Run `generate` again. Without it a behaviour your page names is loaded when first needed, and a page that uses a helper for dates, groups, page lists or words shows nothing in its place for a moment ([0284](docs/decisions/0284-the-first-load-holds-only-what-a-page-needs.md)).
- Draw saved HTML again. HTML saved by an older release has the older class names, so some looks are missing from it until then.
- Write a brand's sizes of words in rem. One in px is refused (IR549), and the message gives the value to write: 16px is `1rem`. Room, edges and heights may stay in px.
- On a `segment-field`, write `endvalue` where you wrote `end`.
- Copy the `helpers.json` cards of the product's own helpers again if your definition keeps copies. An old copy is refused (IR319).
- The size scale has a new step, `tiny`, under `small`. A size step of your own placed `before: small` is now over `tiny`. If its value is smaller, place it `before: tiny` (IR510).
- A mistake in what you give `followRegistry` is now said in the console and not thrown.
- A `match` answer that is not a step of its scale is now refused. It passed before and drew the default.
- A link drawn as a button in a filled area is now read for contrast (IR528), so an unreadable one that passed before is refused.
- A `gap` on an inline list now sets the room between its items. Before, it did nothing, so a list that names one will move.
- `fold-when-narrow` raises `fold` once when first drawn narrow.
- A link with no underline beside other words on one line is refused (IR197). Give it a line, or make it bold.
- A brand with a dark side may get a new warning, IR547, for `--wash-danger-solid`, and still passes. Write that fill in the dark side.
- A brand with a more contrast side that uses `scrimstrength: soft` sets `--wash-scrim-soft: var(--wash-scrim);` in that side, or the check refuses it (IR505).

## 0.25.0 - 2027-01-01

Thirty decision records come with this release, [0192](docs/decisions/0192-fields-edges-labels-and-notes.md) to 0221. Each says what is left out, and why.

A site may say where each screen step starts: `screens` in `inregister.json`, in rem, such as `"md": "56.25rem"` ([0220](docs/decisions/0220-a-site-says-where-each-screen-step-starts.md)). A site that loads the release's `ir-atoms.css` loads the `web/ir-atoms.screens-<hash>.css` that `generate` writes in its place. IR388 to IR390 refuse widths that cannot work.

### Added

**New atoms**

- `data-tree` draws a tree of any depth from nested data or a JSON object, in rows or columns, with a search field, ticks, moves and rows fetched when opened ([0198](docs/decisions/0198-a-tree-drawn-from-data-is-one-atom.md)). It takes a slot `ends` with `endrows` for blocks at the end of a row ([0216](docs/decisions/0216-marks-rows-and-clocks-take-the-rest.md)). Ticking raises `picked` too.
- `colour-area` picks part of a colour as a square, a ring of hues or a strip for one channel, and `gradient-field` holds the stops of a gradient on one track ([0214](docs/decisions/0214-fields-and-choices-second-round.md)). Recipes `colour-panel` and `gradient-editor` join them to typed fields, swatches and buttons.
- `dial`, a value set round a ring, such as an hour or a minute ([0202](docs/decisions/0202-periods-weeks-a-dial-and-more-calendar-settings.md)).
- `qr-code` and `watermark` ([0204](docs/decisions/0204-bars-rings-spinners-placeholders-a-qr-code-and-a-watermark.md)).
- `embed` frames another site's content, sandboxed, from the hosts listed in `frameHosts`. IR295 refuses an entry that is not a plain host name ([0209](docs/decisions/0209-slides-pictures-frames-and-files.md)).
- `rich-text-editor`, with the behaviour `format-text` and the recipe `rich-editor` ([0210](docs/decisions/0210-text-code-marks-and-an-editor.md)).

**Fields and choices**

- Fields take `description`, `endlook` and `labelplace: within`. `text-field` takes `characters`, `iconsize`, `icontone` and `round`, `text-area` takes `slotplace`, and `segment-field` takes `label`, `start`, `end`, `divider` and `separator`. `field-group` takes `disabled`, `reason` and `invalid` ([0192](docs/decisions/0192-fields-edges-labels-and-notes.md)).
- `text-area` takes `rows`, `maxrows`, `resize`, `readonly`, `minlength`, `maxlength` and `format: json`. A code in boxes takes `letters`, `boxgroup`, `joined`, `boxgap` and `boxwidth`. `select` takes `multiple`, `chosen` and `rows`. Behaviours `send-on-enter`, `check-on-leave` and `field-helper`. Recipes `message-box`, `checked-address` and `clearing-search` ([0193](docs/decisions/0193-text-areas-codes-and-helpers-in-fields.md)).
- `text-field` takes `maskletters`, `wraps`, `restore`, `decimals`, `step`, `min` and `max`. `tag-entry` takes `closed`, `split` and `leaving`. `file-field` takes `drawn`, `size`, `placeholder` and `hint`. Behaviours `mentions` and `dictate`. Recipes `chips-field`, `multi-select-chips`, `mention-field`, `voice-field`, `drop-area` and `upload-cards` ([0194](docs/decisions/0194-tags-in-a-field-mentions-speech-and-fuller-file-fields.md)).
- A radio and a checkbox take looks, a symbol in place of the box and a chosen tone. A switch takes `checkedwords`, `uncheckedwords`, `knob` and `knobicon`. A slider takes `reversed`, `nofill`, `fillfrom`, `valuewhen` and `tone`. `toggle-button` takes `restwash`, `pressededge` and `weight` ([0195](docs/decisions/0195-choices-sliders-and-colours.md)).
- `pick-option` takes `required`, `invalid`, `disabled` and `reason`, and `listbox-select` takes `required`. Behaviour `tell-pointed`. Recipes `tree-tag-field` and `noted-stars` ([0214](docs/decisions/0214-fields-and-choices-second-round.md)).

**Buttons, links and marks**

- A link takes `disabled` and `underline`. `link`, `button` and `region` take a current mark. A button may hold a picture, and takes `waitingplace` and `fullwidth`. `key`, `tag`, `badge`, `status-dot` and `toggle-button` take more settings ([0196](docs/decisions/0196-buttons-links-tags-and-marks.md)).
- `icon`, `text`, `badge`, `status-dot`, `amount`, `button` and `card` take `motion` ([0201](docs/decisions/0201-motion-focus-timing-and-showing-parts.md)). A button takes `motion: burger`, and a `row` or `stack` takes `react: ring` ([0217](docs/decisions/0217-folding-by-clip-and-more-that-shows-and-takes-focus.md)).

**Lists, trees and long rows**

- Behaviour `grid-list`. `skip-offscreen` takes `rows`, for the rows of a long list, and `scroll-strip` takes `box`, for buttons that scroll another part. An option takes `icontone`, `hint`, `hintlook` and `ruled`, a `card` takes `kind: alert` or `log`, and `combobox` and `listbox-select` take `disabled` and `reason`. Recipes `keyed-list`, `long-list`, `scroll-arrows` and `search-select` ([0197](docs/decisions/0197-lists-say-more-and-take-more-keys.md)).
- `window` on a repeated node, and `longrows` on `data-tree`, keeps only the rows near what is seen on the page ([0213](docs/decisions/0213-long-rows-mount-only-what-is-near.md)).

**Tables, the schedule and dates**

- `day-grid` takes `unit`, `view`, `pick: week`, `notes`, `promptunseen` and `fullwidth`. The calendar recipe takes `zoom`. Recipe `moment-range`. Five brand settings, `--day-*` ([0202](docs/decisions/0202-periods-weeks-a-dial-and-more-calendar-settings.md)).
- `schedule` takes `view` (timeline, days or month), `span`, `now`, `hourcycle`, `headlook`, `size` and all-day events. `table` takes `headunseen`, `headrule`, `headmarks`, `edge`, `stretch`, `groupkeys`, `levels` and `treecolumn`. `grid-cells` takes `rows` and `typeahead` ([0205](docs/decisions/0205-tables-and-the-schedule-take-more-from-config.md)).
- A month of a `schedule` takes `boxheight`, and `cut` holds each title to one line ([0216](docs/decisions/0216-marks-rows-and-clocks-take-the-rest.md)).
- Helpers `grouped-levels`, `column-groups` and `first-unread` group by up to four fields and draw column groups over column groups. Control+Enter on a column head presses its second control ([0218](docs/decisions/0218-data-grouped-by-several-fields.md)).

**Charts, bars and waiting signs**

- `plot` draws radar, radial, funnel, pyramid, tree, waffle, map, flows and sunburst, can be zoomed (IR283 asks for the buttons), and writes on its marks with many more settings ([0203](docs/decisions/0203-a-plot-draws-more-looks-and-can-be-zoomed.md)). It also takes `thickness` and `columntop` ([0216](docs/decisions/0216-marks-rows-and-clocks-take-the-rest.md)).
- A new `thickness` scale, hairline to heavy, for `progress`, `meter`, `busy` and `divider`. `progress` and `meter` take `tone`, `round`, `track`, `finish`, `upright`, `sections` and `sweep`. `busy` takes `look`, and `placeholder` takes `round`, `wash` and `motion` ([0204](docs/decisions/0204-bars-rings-spinners-placeholders-a-qr-code-and-a-watermark.md)).
- A straight `progress` bar takes `width` and `valuewords`. `timed-dismiss` can count down and be paused (`counted`, `paused`, `tick`), and `time-left` takes `paused` ([0216](docs/decisions/0216-marks-rows-and-clocks-take-the-rest.md)).

**Menus, panels and windows**

- `disclose` takes `hover`, `onfocus` and `from`, `dismiss` takes `onpick`, and `anchor-position` takes `alignoffset`, `edgepadding` and `spotlight` (IR271). Popovers, menus and navigation may open under a resting pointer. `bar` takes `fixed`: the bar stays on the screen. Across a whole edge it takes its own room and must be written directly on the page (IR196); a corner bar (`hug`) makes no room and may be anywhere. Recipe `tour-step` ([0199](docs/decisions/0199-what-opens-floats-and-stays-on-the-screen.md)).
- An overlay, a dialog and a drawer take `modal`, `bare`, `giveway` and `backdrop`, so a window may leave the page usable. A `disclosure` takes `arrowplace`, `look`, `region` and `keepopen`. `resize-parts` takes `points`, `collapsible` and `ofgroup`. Behaviour `move-panel`. Recipes `floating-window` and `snap-sheet` ([0200](docs/decisions/0200-windows-that-leave-the-page-usable.md)).
- A menu may open a submenu in line. `dialog-role` takes `alert`, `title` and `describedby`, and `disclose` takes `fromfocus`. Recipes `ask-notice` and `action-chip` ([0215](docs/decisions/0215-looks-for-steps-menus-ribbons-and-boxes.md), [0217](docs/decisions/0217-folding-by-clip-and-more-that-shows-and-takes-focus.md)).

**Motion and focus**

- More `enter` and `leave` steps, and `pace`, `ease`, `delay`, `keepmounted`, `focusfirst` and `reveal` on a node. `disclose` takes `motion`, with `drop` and `slide` among its steps, and `pace`. Behaviours `hold-focus`, `revert-after`, `advance-value`, `tell-arrival`, `slide-mark`, `share-box` and `tilt`. Recipes `copy-button`, `load-bar`, `sliding-toggles`, `shared-panels` and `tilt-card` ([0201](docs/decisions/0201-motion-focus-timing-and-showing-parts.md)). `tilt` takes `depth` ([0217](docs/decisions/0217-folding-by-clip-and-more-that-shows-and-takes-focus.md)).

**Layout and looks**

- `columns` takes `spans` and `rowspans`, `row` and `stack` take `dividers`, `look: joined` joins parts, and `container` takes `breakout`. `masonry` takes `pins` and `fill: down`. A `list` takes `marker`, `start` and `reversed`. Behaviours `scroll-to`, `watch-in-view` and `watch-width`. Recipes `jump-to-part`, `load-at-end` and `narrow-watch` ([0208](docs/decisions/0208-rows-parts-joined-and-scrolling-to-a-place.md)).
- A named step on every size an atom reads: `boxwidth` and `boxheight` on `stack` and `row`, `boxwidth` on a framed icon, `leastwidth`, `leastcolumn`, `controlsize` on `select`, `text-field`, `slider` and a list of pages, and heading ranks 5 and 6 ([0206](docs/decisions/0206-a-named-step-on-every-size-an-atom-reads.md)).
- Washes `faint` and solid status and secondary washes. `stack` and `card` take `fill`, `card` takes `toneedge`, `quote` takes `edge` (action, line or none) and `schedule` takes `tint` ([0207](docs/decisions/0207-fills-edges-and-words-on-a-fill.md)).
- A list in the steps look takes `chosentone`, `thickness` and `overflow`, and `kind: inline-numbered` puts a numbered list on one line. A stack takes `unseen`, `hoverwash`, `foldcorner` and `chosenfill`, a layer takes `circlemarks`, slides take `arrowkeys` and a sidebar takes `foldbelow` ([0215](docs/decisions/0215-looks-for-steps-menus-ribbons-and-boxes.md)).

**Text and code**

- `text` takes `wrap`, `cut` and `gradient`, and a heading takes `wrap`, `pressable` and `cover`. `stack` takes `foldheight`, with the behaviour `unfold-cut` and the recipe `read-more`. `code-sample` colours code, numbers lines and compares two texts. Rich text takes more marks, quotations, code and tables, and `highlight` takes `find` and `terms` (IR330 asks for words for struck text) ([0210](docs/decisions/0210-text-code-marks-and-an-editor.md)).

**Pictures and files**

- `slides` takes `perview`, `loop`, `down`, `effect`, `pace` and `tabs`. `image` takes `stretch`, `turn`, `flip` and `faded`. `avatar` takes `icon`, `fromname`, `late` and `ring`. Behaviours `scroll-strip`, `marquee`, `reveal`, `save-file` and `print-part`. Recipes `media-strip`, `marquee-row`, `compare-picture` and `part-export` ([0209](docs/decisions/0209-slides-pictures-frames-and-files.md)).

**State and words**

- Helpers for dates, lists and runs, such as `now`, `date-at`, `date-gap`, `numbered`, `appended`, `by-day` and `computed`. Formatters `signed`, `clock` and `long-date-ordinal`, with more formatter settings. An action takes `before` and `failed` (IR363), and a form's `submit` carries `values`. Behaviours `watch-value`, `colour-scheme`, `reading-direction` and `focus-place`. Recipes `appearance` and `focus-spot` ([0211](docs/decisions/0211-more-named-operations-and-page-state.md)).
- An icon's name may come from data whose shape has a fixed list of names. `select` and `link` take `iconsize` and `icontone`. A variant may set a button's `iconframe` and a toggle button's `mark: none` ([0212](docs/decisions/0212-a-closed-list-names-an-icon-and-settings-that-fight-are-found.md)).

- Recipe `timed-notice`: a notice whose time runs down, with a button to pause it. IR373 refuses `window` on a table with spans, detail or levels.

### Refused, for accessibility

Some asks were left out on purpose. Each record says which, and these come up most:

- No order set apart from the written one. A screen reader and the Tab key follow what is written (WCAG 1.3.2, 2.4.3).
- No note that follows the pointer, and no panel that only hover opens. A keyboard cannot reach either (WCAG 1.4.13, 2.1.1).
- No field marked wrong with no words to say why (WCAG 3.3.1, 1.4.1).
- No words under 12px ([0030](docs/decisions/0030-brands-set-their-own-type-sizes.md)).
- No colour or length typed on a use. A floor can only hold what a brand setting or a named step says.

### Changed

- As a page a server drew wakes, a schedule, a plot and a data tree that is not a field each draw in a turn of their own just after the page is taken over, so a slow phone is held still for less time. A press, a key or focus in one has it draw at once. What the server drew stays until then.
- The atoms stylesheet is written in fewer bytes and stays under its budget: a rule that names one of the product's own classes says no mark ([0219](docs/decisions/0219-a-rule-that-names-the-products-own-needs-no-mark.md)). Its declarations and what each weighs are the same. A host's element that carries an `ir:` class is now styled by it.
- A site fixed at build time ships only the rules of the settings it gives its atoms, and each mix of three or more that its pages give is drawn while it is built. **Name in `keep` every atom your own code places or draws, even one a page also uses**, or a setting only your code gives has no rules ([0221](docs/decisions/0221-a-fixed-site-ships-the-rules-of-the-settings-it-gives.md)).
- The first styles of a drawn page are smaller: a rule that needs an element name or an attribute the page does not have is left for the whole sheets ([0144](docs/decisions/0144-a-drawn-page-is-ready-before-the-code.md)).
- A small icon button at `controlsize` small is 32px, where it was 34.
- A `controlsize` step also sets the height of a field, a tab, the pages of a list and a slider's thumb. A step a site adds needs only its height.
- A disclosure is uncovered by a clip instead of growing in height ([0217](docs/decisions/0217-folding-by-clip-and-more-that-shows-and-takes-focus.md)).
- Ticking a branch of a tree no longer ticks its disabled rows.
- A combobox's divider shows while nothing is typed. Space presses a link in a toolbar, and moving onto a disabled item raises no `move`.
- A required set of checkboxes passes where it gives `invalid` words (IR328). IR215 accepts controls in a set that is off.
- IR513 asks 3 to 1, not 4.5, of a data tone on `busy`, `progress` and `meter`. A progress bar with no value takes its `fill` colour.
- An avatar shows its initials or symbol while its picture loads. `slides` move by themselves only where a `play` button is named, and swipe only where `previous` and `next` are.
- A width step narrows a sheet from the top or bottom, and a height step other than `fit` is allowed there.
- A function key may be a shortcut on its own. A note's clock waits while the window is not in use.
- A `tag-entry` also goes to the last entry on the arrow toward the start, with the caret at the start.
- A text button with `expands`, `arrowplace: end` and a width step takes that width.
- A card with a filled wash or fill has its see-through buttons measured (IR528), and a wash picked by `match` is measured only for the washes it picks.
- The `edit-form`, `side-actions-form` and `checked-form` recipes send `values` with their events.
- `plot` loads its radar, radial, funnel, pyramid, tree, waffle, map, flows and sunburst looks on first use. `min` and `max` are allowed on a plot of cells.
- An event of a schedule that runs past a day writes its dates with its times.

### Fixed

- In Safari, an entrance in a part with a stylesheet of its own no longer plays a second time when a page a server drew is moved into place.
- A required mark in front of a label is no longer taken out and put back each time the label is drawn.
- Data from outside costs bounded work: colouring HTML, comparing two texts, `grouped-levels` with long names, line numbers in a code sample, a schedule's `after` (32 for an event), flows (500 drawn, all listed), gradient stops (32) and a detailed map border.
- A CSV cell holding `;` or a tab is quoted. The editor keeps no link that would not be made one. Dictation leaves a password field alone. A frame let do less is loaded again, and a server's drawing has no frame address.
- The check finds settings that fight by way of a variant or a composition, and passes two bound settings that can never both hold a value.
- A tooltip or panel bound open as the page loads could stay hidden. A part placed on the screen was drawn on the page when left out. A tooltipped button among a menu's items is a menu item.
- A press outside a modal list gives focus back to its button. A press on a drawn select's label focuses it.
- A form reset empties a text field and a typed field whose value the page had bound. A name was read twice, and a full code now takes typing over a box and a paste.
- A field typed in parts says its error on each part.
- A branch of a tree whose rows are all ticked loads ticked, and links in a tree are items.
- A meter filled part of its track, a placeholder with a width drew nothing in a row, and a spinner sat off the middle of its line.
- A bare plot takes its `minheight` and has a width in a row, and an axis ends at its `min` or `max`.
- A data colour on an icon or a line is held at 3 to 1, as a shape. A clear button in a filled area takes the area's words.
- A named width holds inside a row or a stack, and a side bar that stays clears a bottom bar.
- A table column with a set width can be sized by key. A current row with a link and another control marks the link.
- A disabled file button showed the browser's field over itself. Joining a list held in one value drew nothing.
- The `code-check` recipe registers with no warning.

### Upgrading from 0.24.0

- Take the release, run `generate` again, and run the check. The registry goes first, then the site.
- **Settings that fight are refused by every way they can meet** (IR136): through a variant, a setting handed to a composition, or a `match` bind. These passed before. Take one of the two off the use, or ask for another variant. The migration tool does not do this for you.
- **The names of the new atoms are taken.** A site's own atom or block called `data-tree`, `colour-area`, `gradient-field`, `dial`, `qr-code`, `watermark`, `embed` or `rich-text-editor` stops the definition from loading, as does its own behaviour with the name of a new one. The check refuses its own helper with the name of a new one (IR319). Rename the site's.
- **A page node now has `window`, `pace`, `ease`, `delay`, `keepmounted`, `focusfirst` and `reveal`.** A site's own block with a setting of one of these names must rename it.
- **A brand is held to the floors of a new look once something asks for it.** A watermark, a filled or nested disclosure, and coloured or numbered code each have floors of their own. They count where a page, a composition or a variant can draw the look, or where the brand sets its colour. A brand whose quiet grey only just reads on the page may then need a fainter `--watermark-ink` or a darker `--code-comment`. Rich text counts as coloured code, since it may hold some. The check names each setting that fails.
- A brand file that lists every setting by hand needs `--thickness-hairline`, `--thickness-thin`, `--thickness-thick` and `--thickness-heavy` (IR501). One made of a base and its own changes needs nothing.
- Where a site keeps what `list-files` raises in state of its own, give its shape `bytes` and `size`.
- A site that registered a recipe keeps its own card. To get what is new in one, such as `calendar`, register it again.

## 0.24.0 - 2026-12-31

Twenty-one decision records come with this release, [0171](docs/decisions/0171-a-field-may-shape-what-is-typed.md) to 0191. Each says what is left out, and why.

### Added

**Charts and a schedule**

- A `plot` atom draws bars, lines, areas, points, a pie, a donut and a grid of cells from bound rows: stacked, grouped or across, with a second axis, lines to compare with, ranges and bubbles. Every figure is reached with the arrow keys and stands in a table, and a series has a pattern, a dash or a shape beside its colour ([0180](docs/decisions/0180-one-plot-atom-draws-charts-from-numbers.md)). Recipe `chart-card`. IR242 refuses figures typed into a page, and IR244 a series with no name.
- `progress` and `meter` take `look` ring or arc, `width` and `words` ([0181](docs/decisions/0181-a-ring-look-and-slices-of-a-whole.md)).
- A `schedule` atom places events by the hour, for up to seven days, or for several people or rooms on one day. With `edit`, an event is moved, resized or made by dragging or with the keys, and moved and resized with buttons ([0182](docs/decisions/0182-a-schedule-atom-for-events-by-the-hour.md)). Recipe `booking-schedule`. IR243 refuses one that can be edited and has no buttons.

**Dates and sums**

- A `segment-field` atom: a date, a time or both, typed part by part in the brand's look, or a range in one edge ([0179](docs/decisions/0179-a-fuller-calendar-and-a-field-of-parts.md)).
- The grid of days shows the days of the months beside it, a tint for the weekend, week numbers and two months. It takes a first day of the week, several picked days, `disabled` with a reason, and `readonly`. The calendar recipe jumps to a month and a year.
- Eight brand settings for a day, `--day-*`: the picked fill, its text and its line, the band of a range, the weekend, today, the size and the shape. Each colour has a floor.
- Helpers `times`, `divided`, `average`, `least`, `most`, `date-add`, `date-test`, `date-part` and `date-days`. `join` takes a named mark, and there are more date forms ([0178](docs/decisions/0178-helpers-for-sums-and-plain-days.md)).

**Lists, trees and tables**

- `listbox-select`, `combobox` and the new recipe `option-list` take several choices: `multiple` and `chosen` ([0175](docs/decisions/0175-lists-take-several-choices-and-a-tree-keeps-them.md)).
- An `option` takes `icon`, `size`, a second line in `description`, and `disabled` with a `reason`. The browser's own select cannot draw them, and IR162 says so.
- Page Up and Page Down in lists and menus. `tabtakes`: Tab takes the active choice. `openonfocus` on a combobox and a menu.
- `tree-keys` and the recipe `tree` keep what is selected and what is ticked, one or many. A row may hold other controls.
- A `table` takes cells over several rows and columns (`spans`, `groupspans`, `footspans`), headings over groups, a foot, `lines` and rows that open (`detail`) ([0186](docs/decisions/0186-tables-disclosures-and-file-lists.md)). Recipe `expandable-table`.
- `resize-parts` sizes more than two parts, parts one above the other, and the columns of a table, and `reset` puts them back ([0185](docs/decisions/0185-resize-panes-and-table-columns.md)). Recipes `three-panes`, `stacked-panes` and `resizable-head`.
- `disclosure` takes `rank`, which puts its button in a heading, and `description`, a second line.

**Fields and files**

- `number-field`, `date-field`, `time-field`, `text-area` and `select` take `start`, `end`, `label` and `labelplace`, as `text-field` does ([0172](docs/decisions/0172-every-field-may-hold-things-in-its-edge-and-a-set-has-one-error.md)).
- `text-field` takes `mask`, such as `(###) ###-####`, and `format: thousands`. The plain value is what is sent and what an event says ([0171](docs/decisions/0171-a-field-may-shape-what-is-typed.md)). IR230 refuses words in a mask.
- `field-group` takes `field` and `required`, so one `field-error` speaks for the set. `radio` and `switch` take `required`. IR328 refuses a required set of checkboxes, which no browser holds anyone to.
- `file-field` takes `multiple`, `folder`, `capture`, and `disabled` with a `reason`. Behaviours `list-files` and `unpick-file`, atom `file-preview`, recipe `upload-list`.

**Controls**

- `controlsize`, small or large, on a checkbox, radio, switch, button and toggle button. None is ever under 24px.
- `description`, a second line that describes a control and is no part of its name. `spokenlabel`, a fuller name for a screen reader, which must hold the words that are shown (IR235). `iconplace: top`.
- `waiting` on a button, a switch and an outside link, for work the site does itself ([0173](docs/decisions/0173-a-button-or-switch-may-be-put-into-waiting-from-outside.md)). `readonly` on a checkbox, a switch and a slider.
- A slider takes `upright`, `marks` (IR236), `showvalue` and `bigstep`. The behaviour `one-track` puts two or more on one track. Recipe `price-bands`.
- Form duties: `name`, `value` and `resets` on a button, `value` on a switch, `name` and `reset` on a form, and the behaviours `join-form` and `send-when-full` ([0174](docs/decisions/0174-controls-do-form-duties-share-a-track-and-take-a-size.md)). Recipes `side-actions-form` and `code-check`.

**Menus, panels and windows**

- A row of a menu takes `hint`, for a shortcut or a note, and shows its `tone`. A menu takes `ticks`, `hover` and `openonfocus`, and tabs take `pressonly` ([0176](docs/decisions/0176-what-menus-toolbars-and-floating-panels-take.md)).
- The behaviour `toolbar-role` and the recipe `toolbar`: one Tab stop, and arrows between the tools.
- `pointed`, `gap` and `atpointer` on a popover and a tooltip.
- `open-by-itself` opens an overlay after a time, at a place in the page or as someone leaves. It waits while they type and while another is open, and is not shown again for 30 days, or as many as it says ([0177](docs/decisions/0177-an-overlay-may-open-by-itself.md)). Recipe `popup-offer`, IR192 to IR195.
- An overlay takes `place: top`, `height: fit` at a side, `float`, and a `backdrop` of `dim`, `solid` or `none`.

**Surfaces and notices**

- One card, picture, avatar, scrolling area or placeholder takes a width and a height from the new scale `extent`: `boxwidth` and `boxheight` ([0184](docs/decisions/0184-sizes-windows-tabs-and-rings-by-named-steps.md)).
- Washes `info`, `pale` and `data-1` to `data-8`, with `washedge`, on a card and a bar too.
- `--focus-ring-width`, `--focus-ring-color` and `--focus-ring-softness`. A brand's ring is at least 2px wide (IR558) and 3 to 1 against the page (IR559).
- Tabs take the looks `cards` and `outline`, `upright`, `equal` and `raised`.
- Notices stand at any of eight places, and a bar that hugs its content at a named corner ([0183](docs/decisions/0183-notices-and-a-hugging-bar-may-stand-at-any-named-place.md)).
- Notes are a list in state that any part of a page adds to: `$put`, `$change` and `$drop` in an action's `sets` (IR362), with `stay` and `of` on `timed-dismiss` ([0187](docs/decisions/0187-notes-are-a-list-in-state-that-any-part-changes.md)). Recipe `notices`.

**The registry and the release**

- The registry serves the WordPress files at `/wordpress/<file>`, each with an `ETag`. `/wordpress/index.json` lists them with their hashes, and `/live` says when they change ([0189](docs/decisions/0189-a-registry-serves-the-wordpress-files.md)).
- `@inregisterai/release/tools` is the check and the generator for a browser. It writes the same files as the command line, byte for byte ([0190](docs/decisions/0190-the-check-and-the-generator-run-in-a-browser.md)).
- A site's own card may say `"own": true`. Its closeness to one of the product's blocks (IR403) is then a warning ([0188](docs/decisions/0188-a-sites-own-block-may-sit-close-to-another.md)).

### Changed

- The atoms stylesheet is about 12 KB smaller than in 0.23.0, with four more atoms in it. Neighbouring rules of one class are written inside each other, and what no supported browser reads is left out. No rule moved, and the size limit is as it was.
- `web/definition.json` leaves out the shapes of each atom's settings, which no page reads, and is about 40% smaller. A site fixed at build time leaves out the animations its pages never play.
- Tailwind's own properties in it are named `--ir_shadow`, where they were `--ir-tw-shadow`.
- The check says more: a path of more than 64 parts (IR329), a `distinctFrom` that is not a list (IR404), a local `start` that reads like a bind (IR358), a comparison between two kinds of value (IR360), pictures and columns handed on through a card (IR827, IR828, IR122), a data colour given to words by a bind (IR513), and too many hand-ons to follow (IR359). A new warning says when the arrows of a list cannot reach a control in it (IR361).
- A loop's own name is read before any other start of a path, on the page as in the check.
- `--tip-text` is an optional brand setting that takes the page's surface colour, and its contrast floor holds in a release.
- What a button or link says beyond its words, such as a count or a hint, is parted from them by a comma.
- Words a WordPress site's saved HTML may hold for dates and numbers come from a fixed list of about 60 languages, so every machine writes the same file.
- A combobox opens at the chosen option. In a tree, Tab goes to the chosen item until a person moves.
- The search name `toolbar` finds the recipe `toolbar`, and no longer `action-row`.

### Fixed

- No file of the release holds a private key. Four held the public test key of a library they are built with, which made secret scanners stop a commit.
- WordPress theme files name a brand's fonts as the stylesheet does, `--ir-font-*`.
- The guides say to read a drawn page's data only from its own `script[id=...]`.
- A `table` with no headers passed the check and drew nothing (IR247). Groups of columns that do not fit are refused too (IR248).
- `match` with a list in `to` never matched.
- The check stopped with an error on a `distinctFrom` that is not a list.
- A loop named `event`, or any other start of a path, drew nothing.
- A meter draws the data colour its `fill` names.
- What an action is sent holds each field joined to its form from elsewhere on the page (`form`, or `join-form`) and the `name` and `value` of the button that sent it. A field inside one form that is joined to another goes with the other, as the browser does it.
- A text field whose label went away for a moment lost what the page had put at its ends. It comes back whole.
- A field kept neither focus nor the caret when something was first put in its edge. A press on a list or a menu row in that edge went to the field. A part of `end` drawn on a condition landed in `start`. A `select` kept its first options when they changed.
- A disabled checkbox or radio that is chosen shows its mark, and a disabled radio no longer holds the arrow keys. A bound `pressed` on a toggle button follows its value.
- Focus goes back to the right control when a card is taken out on a condition, when the button that opened a panel is drawn again, and when `to` names a field.
- Headings in rich text have their brand sizes. `widen: step` on a container works. A menu in a row keeps its least width. A shadow step is drawn on any card. A tag with a `tone` draws its outline.

### Upgrading from 0.23.0

- Take the release, run `generate` again, and run the check. The registry goes first, then the site.
- **The names of the new atoms are taken.** A site's own atom or block called `plot`, `schedule`, `segment-field` or `file-preview` stops the definition from loading, as does its own behaviour with the name of a new one. The check refuses its own helper with the name of a new one (IR319). Rename the site's. One called by another name of a new atom, such as `chart` or `scheduler`, keeps its name: the site's wins, with a warning (IR133).
- **The check refuses some definitions that passed before**, each for something that drew wrongly or not at all: IR122, IR358, IR360, IR404, IR513, IR827 and IR828, under Changed above. Each says where it is and what to write. A path of more than 64 parts is refused too (IR329, [0191](docs/decisions/0191-what-a-page-is-not-given-and-how-long-a-path-may-be.md)). That is a limit on the check's own work.
- **A tag with a `tone` takes no `wash`.** It never drew one. Take the `wash` off. The next release of the migration tool does it for you.
- **A `table` needs `headers`.** Give one for each column.
- **A brand whose tip is light must set `--tip-text`** to a dark colour. Such a tip took whatever colour was round it.
- **A brand is refused when a toned row or a hint in a menu cannot be read** on `--highlight-surface` or `--color-overlay`. Pick a colour that can.
- A brand file that lists every setting by hand needs the new ones, or the check says which are missing (IR501). One made of a base and its own changes needs nothing.
- The id of a `suggestions` list is `<name>-suggestions`. Site code, and a `<datalist>` a site writes itself, must use it.
- Site CSS that reads `--ir-tw-*` finds nothing. Those names were never a setting: use the brand's.
- A `select`'s options carry `data-ir-slot="options"`, and drawn pages have other bytes for the same page. A site that compares saved HTML sees each block change once.

## 0.23.0 - 2026-12-30

### Added

- A block editor's browser can draw the blocks of the post it saves. `createBlockDrawer` in the release's `web/editor.js` gives the HTML `renderBlockToHtml` gives in Node, from a worker of its own (`web/draw-block-worker.js`), for the address the post will have, and asks nothing of the network. It refuses values larger than the hosted service takes. The guide says how a site signs what it keeps, and `wordpress/signature.tests.json` has cases ([guide](docs/wordpress.md#where-a-blocks-html-comes-from), [0170](docs/decisions/0170-an-editor-draws-the-blocks-it-saves.md), proposed, #520).
- `generate` writes the list a WordPress site holds saved HTML to: `wordpress/saved-html.json` and `wordpress/words/<language>.json`, read off what the drawer writes by `bun run saved-html`. A site shows saved HTML only from someone who may put any HTML on it already, and this check is the second line. `savedHtmlProblem` does it in JavaScript, and `wordpress/saved-html.tests.json` has the cases for a plugin's own (#521).
- Saved HTML is held closer to its atoms. A name, a role or a place in the Tab order inside an atom is refused unless a setting of the atom or a behaviour writes it, and a name must be the atom's own. A shape in a drawing holds nothing. The site signs the release and the pieces too, on a new first line (`inregister-saved-html-2`), and `signature.tests.json` has cases for meta that holds a list, a number or nothing ([guide](docs/wordpress.md#3-keep-it), [0170](docs/decisions/0170-an-editor-draws-the-blocks-it-saves.md), #521, #522).
- `valuesHash`, one hash of a block's values that JavaScript and PHP work out the same, says whether saved HTML is old. `wordpress/values-hash.tests.json` has values with their hashes (#522).
- The hosted drawing service is easy to set up. `deploy/draw` has an image with that service alone, a Render blueprint, a Fly.io file and a Compose file with HTTPS. The draw key is made for you. `inregister draw --hosted <name> --check` says whether the settings are safe to go live, and ends with 1 when they are not. With `--follow`, `inregister draw` needs no definition file ([guide](docs/hosted-drawing.md#set-one-up), #482).
- `bun run parity` measures how close each recipe is to the shadcn/ui or MUI component it matches, and CI fails when a figure in a recipe is not what is measured. The figures and pictures are new ([0166](docs/decisions/0166-parity-is-measured-in-the-repository.md), #510).
- `bun run parity` gives the same figures from run to run: Chromium draws each tile whole, and a page is measured once two looks at it agree (#533).
- `generate` can write what a WordPress site needs, for a manifest whose `targets` name `wordpress`: a block type for each composition an editor can use by itself, a form for its settings and words, and each brand's settings as `theme.json` data. It writes files only, and there is no plugin yet ([guide](docs/wordpress.md), #484).
- A site that saves drawn blocks can tell which to draw again. `POST /draw-blocks` says the pieces each block was drawn from, with the hashes of the registry's index, and `GET /pieces` gives every hash as it is now. `piecesOfBlock` lists them for a server in JavaScript ([guide](docs/hosted-drawing.md#know-what-to-draw-again), #483).
- `inregister draw` can draw public blocks for a site on another machine, for hosts with no Node. It is off unless started with `--hosted <host name>`, and [0149](docs/decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md) says why. It takes compositions and no page, has a key that can only draw, and keeps nothing. `POST /draw-blocks` draws up to 50 blocks in one ask, beside the site too ([guide](docs/hosted-drawing.md), #482).
- One composition can be drawn by itself, for a page of the site's own such as a post. `renderBlockToHtml` draws it on a server, `inregister draw` answers for a `block` as for a `page`, and `drawBlock` and `drawBlocks` take it over in the browser with every atom's element kept. Many blocks on one page share no id, and use one contract layer. What is handed in is only a value, and `blockProblems` says what does not fit the card ([guide](docs/using-in-a-site.md#blocks-in-a-page-of-your-own), [0149](docs/decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md), #481).
- The Swift and MAUI outputs carry a brand's more contrast sides. A solid Swift colour follows the reader's contrast setting, and MAUI gets a second dictionary, `Brand.<id>.MoreContrast.xaml`, under the same keys ([guide](docs/brands.md#more-contrast-outside-the-web), #466).
- A backend's change signal says which version the data now has: `POST /changed` takes `version`, a whole number that only grows, beside `call` and `where`. The registry sends a tag made from it on `/live`, and never the version itself, so a page can tell that its answer has that change already. That holds for a signal about one entry and for one about a whole call. Signals close together are sent as one with the greatest version, and a late one with a lower version is not sent on ([guide](docs/registry.md#the-backends-change-signals), [0148](docs/decisions/0148-one-question-has-one-request-on-its-way.md), #459).
- `--press-wash`, a brand setting: a press on a button spreads from the point that was pressed, in a share of the button's own words' colour. The default is none, so nothing changes until a brand sets it. The words are held readable on it (IR505, IR528) (#478).
- The halo a brand sets with `--halo-size` and `--halo-tint` is drawn round a checkbox or radio the browser draws too, not only a `drawn` one (#478). It is one halo for a native box and a drawn one: it lies behind the box, and is there at once with no fade.
- A record proposes how a site with no Node on its machine may have its public blocks drawn: a hosted service of its own for each project, that takes no visitor's data and keeps nothing ([0149](docs/decisions/0149-public-blocks-may-be-drawn-by-a-hosted-service.md), #480).
- A backend may give the `version` the data now has with a change signal: `POST /changed` takes it beside `call` and `where`. The registry sends a tag made from it on that entry's live key, and never the version itself, so a page can tell that its answer has that change already. Without a version nothing changes, and a site on an older release asks each time, as before ([guide](docs/using-in-a-site.md), [0148](docs/decisions/0148-one-question-has-one-request-on-its-way.md), #459).
- A call's `changes` may name the `version` field of its answer. When the backend signals a change with its version, a page whose answer has that version already does not ask again. So an action's `invalidates` and the signal for the same change are one request, not two. `follow` now gives `onSignal` the key's value: a site with a `followKey` of its own hands it on, and asks each time, as before, until it does ([0148](docs/decisions/0148-one-question-has-one-request-on-its-way.md), #459).
- A call's `changes` names the `version` field of its answer, a whole number that grows with every change. A page whose answer has the version a signal is about does not ask again, for a signal about one entry and for one about the whole call. So an action's `invalidates` and the signal for the same change are one request, not two. `follow` now gives `onSignal` the key's value. A site with a `followKey` of its own hands it on: until it does it asks each time, and the console says so once ([guide](docs/using-in-a-site.md#the-backend-contract-client), [0148](docs/decisions/0148-one-question-has-one-request-on-its-way.md), #459).
- A step of an event may say when it acts: `debounce`, `throttle` or `delay`, from 100 to 2000 milliseconds, and `once`. A press never waits (IR161) ([guide](docs/definition-format.md#when-a-step-acts), [0156](docs/decisions/0156-when-a-step-acts-copy-share-and-focus-after-a-move.md), #399).
- Two behaviours for a button: `copy-text` copies words, and `share-link` opens the device's own way to share a link, or copies it. They raise `copied`, `shared` and `failed` ([0156](docs/decisions/0156-when-a-step-acts-copy-share-and-focus-after-a-move.md), #399).
- When another page is shown in the same `ir-page`, or drawn by `drawPage` on the same element, focus goes to its title. It moves only from a link, from something that went with the old page, or from nowhere ([0156](docs/decisions/0156-when-a-step-acts-copy-share-and-focus-after-a-move.md), #399).
- A call that writes may take a `file`, or a list of files. The file chosen in the `file-field` of that name goes with the call as `multipart/form-data`, and is never kept in state, in storage or in the API cache (IR690). A connector gets `files` and `form` ([guide](docs/definition-format.md#sending-files), [0158](docs/decisions/0158-a-call-may-send-files.md), #399).
- The gateway takes a visitor's files for such a call, once it knows the session, up to 10 MB in one call. `files` on `createGateway` changes the limits ([0158](docs/decisions/0158-a-call-may-send-files.md), #399).
- A call whose token the gateway adds may stay live: give `streams` to `createGateway`, and `live: gatewayStreams('/ir-gateway', [...])` to the layer. The gateway holds the stream while the session lasts, and the page never has the token ([guide](docs/sign-in.md#a-live-answer-through-the-gateway), [0159](docs/decisions/0159-the-gateway-may-hold-a-calls-stream.md), #399).
- The API recipes send files: `api-graphql` by the GraphQL multipart request convention, and `api-apollo` with `sendsFiles: true` and a link that can. A site that copied a connector before copies it again to send files (#399).
- **Breaking for a definition with `changes`.** IR689: a call with `changes` names its `version`. IR687: that is a number at the top of what the call returns. An answer that is a list becomes an object that holds the list and the version. `migrate upgrade` lists what to do and cannot do it, because the backend must send the version (#459).
- An action names the `version` field of its call's answer, beside `invalidates`: the version its change made, or a list with one for each entry it changed. When the backend's signal reaches the page before the action's own answer, the page has asked already, and does not ask again. So an action and its signals are one request for each entry, in either order. The one case left is an entry past the first 16 of a call, asked once more when its signal comes last ([guide](docs/using-in-a-site.md#the-backend-contract-client), [0148](docs/decisions/0148-one-question-has-one-request-on-its-way.md), #459).
- The registry's gateway keeps its site tokens past a restart, when its owner sets `INREGISTER_TOKEN_KEY` and a database. They are sealed with that key, and used only where they were set to go. With no key they are held in memory, as before ([guide](docs/registry.md#the-gateways-tokens), [0136](docs/decisions/0136-the-registry-gateway-could-keep-tokens-sealed.md), #470).
- A site token may be set with `expires`, a time after which it is not sent and is forgotten (#470).
- A store module may export `openSealedStore`, for those tokens (#470).
- IR688: an action whose call writes and that marks a call with `changes` old names its `version`: a number, or a list of numbers, at the top of what its call returns. **Breaking** for a definition with such an action (#459).
- The sample's `plans.list` returns `{ "items": [...], "version": 1 }`, not a list (#459).
- IR723: a site's own atom draws one new thing. It may give a reason in `alsoMakes` for the parts of one of the product's atoms, such as a chart's own list of figures. A whole atom, such as a heading or a picture, or parts of two atoms, is a block, and is refused, as is a plain element given a role such as `button`. Write it as a composition ([0137](docs/decisions/0137-a-sites-atom-and-also-makes.md), #464).
- `grouped` takes `total`, a field to add up in each group, and `total` takes `of`, a field to add up over a list ([0155](docs/decisions/0155-a-total-of-one-field-for-each-group.md), #399).
- IR548 (warning): a brand's typed length lands on a step. 140 settings of the base say a `step` beside their least and most: 0.5px for lines and words, 1px for room and corners, 2px for the sizes of parts, 4px for widths. Nothing is refused and no page draws differently. A site that gets the warning writes one of the two lengths it names ([0138](docs/decisions/0138-brand-lengths-on-steps.md), #491).
- Variant sets for 22 more atoms, as recipes made only of steps: amount, date-time, quote, rich-text, field-label, list, link, outside-link, divider, icon, image, video, ratio-box, stack, bar, overlay, table and the five other fields. Looks of the product's own say `ir`, such as `ir.stat`. [The guide](docs/variants.md#the-sets-that-ship) lists every set, and says why 35 atoms have none (#473).
- A variant may give a field its `look`: `outlined`, `filled` or `underlined`. So `mui.filled` and `mui.standard` are there for every field but the file, colour and slider ones. The floors for a field, and IR535, read the look and size a variant gives ([0063](docs/decisions/0063-a-variant-is-a-named-look-for-one-block.md), #473).
- Regions register through the door, as languages do ([0164](docs/decisions/0164-regions-register-through-the-door.md), #485). `regions` and `defaultRegion` in `inregister.json`, both optional, say which regions a site writes for and which one a page is for when nobody gives it one. `ir-page` takes a `region`, the registry serves `/pages/<name>?region=NZ`, and `find` and `get` show the regions. A code that is not a region is refused (IR228), and so is a default that is not listed (IR229).
- Twenty behaviours, which finish the closed list: `tree-keys`, `tick-range`, `remove-item`, `tag-entry`, `open-context`, `fold-overflow`, `pan-zoom`, `move-between`, `resize-parts`, `count-left`, `hold-unsaved`, `gather-errors`, `mark-in-view`, `show-added`, `time-left`, `full-screen`, `keep-awake`, `keep-apart`, `edit-keys` and `drop-files`. The whole list of 88, with where each one lives or why it is left out, is in [0165](docs/decisions/0165-the-whole-list-of-behaviours.md) ([guide](docs/definition-format.md#which-behaviour-does-what), #489).
- Nineteen recipes: `tree`, `tag-field`, `context-menu`, `action-row`, `zoom-picture`, `board`, `split-view`, `counted-text-area`, `edit-form`, `checked-form`, `page-contents`, `load-more-list`, `time-limit`, `stage`, `range-slider`, `inline-edit`, `drop-zone`, `show-password` and `share-bar` (#489).
- In the `data-grid` recipe, Shift with a press or with Space ticks every row from the last one ticked (#489).
- `bun run sign-in --keycloak` runs both sign-in recipes against Keycloak, a real identity provider, in a container and with no account. `bun run sign-in` does the same with a provider you have an account with ([guide](docs/sign-in-providers.md), #499).

### Changed

- A look is a class, and no longer an inline style (#530): an inverse panel and a filled wash, a field's look, a tick's tone, the room in a card to pick, the lines `keeplines` keeps, a column or a table's head that stays in view, a bar's place and a size container with no name. An inverse panel had 47 style properties, each written again at every draw, and now has two more classes. A page with a strict content security policy needs less, and saved HTML that says one of these in a `style` is refused. The atoms' stylesheet is smaller by about 4.3 KB, since the rows of a menu, the rows of a list of options and the two label looks are one class each, and a brand stylesheet has about 3.7 KB more, a class for each step. **A site puts in the new release and runs `generate` together**, since the new atoms read those classes.
- The first draw of a page walks it once for all that its behaviours and fields say as they settle. Each one that set a local value walked the whole page, 7 to 9 times on a page with every atom. Over a page a server drew, that walk has a turn of its own, and `data-ir-drawing` stays until it is made (#445).
- A served page is styled for its woken atoms, the room its bars take among it, before the turn that draws it (#445).
- Putting right a long page a server drew costs next to nothing as it wakes. The server's stylesheet goes in the moment a bar has the page styled again, so that happens once and not twice (#535).
- Drawing over a long page a server drew takes no longer than before it was put right. The page is read in a turn of its own while its atoms wake, and the browser says what changed since, so only that is read again (#543).
- An element inside an atom that only says it is a place for the site's own content (`data-ir-place`) loses its handler and the mark when a browser takes the page over. It kept both, and so did an element with a hyphen in its name put in after the page was read. An element a site moves out of the page before it is drawn keeps its handler. A calendar in a language the browser does not know no longer stops the page's wake, and at most 4 calendars are worded ahead (#543).
- Taking a page over no longer stops at an element that gives its `observedAttributes` as a `Set`. An element of a site's own no longer keeps a handler such as `onclick` by naming it there. If code of a site's own fails while the page is put right, the handlers in the HTML still go, and a page drawn again after that answers a press once, not twice (#543).
- On the demo site's atoms page, with the processor slowed four times, the longest task went from about 530 ms to about 150 ms, with the changes to the demo site below.
- `bun run wake-cost` measures the demo site's atoms page too, and holds it to a budget (#445).
- The cost gates no longer pass on what they did not see. A load in which `bun run wake-cost` saw no wake counted as 0 ms. It is made again, up to 2 more times, and then the run fails and says which page. `state-cost` and `sheet-cost` fail too when the browser gives no figure (#547).
- `find` lists a set of looks after a recipe that does a job, where both fit a search as well (#473).
- `day-refusal` asks the `open-day` rule, so a closed day typed in a `date-range` is refused for the reason the constraint gives when the form is sent. An end on a closed day before its start now says so ([0157](docs/decisions/0157-one-judge-for-a-closed-day.md), #399).
- `context-menu` is a recipe of its own, and no longer another name for `menu` (#489).

### Fixed

- Saved HTML of a block with a setting that changes with the screen, such as `"gap": "3 lg:5"` or `"align": "center lg:start"`, passes the check, so a reader with no JavaScript and a search engine get the block (#540). A step at a screen size passes only as the atom's own setting says it, and only when the definition has the step. `wordpress/saved-html.json` has two new fields for it, `screenPattern` and `screenSteps`, and `screens` on an element. A plugin with its own check adds the rule in [the guide](docs/wordpress.md#4-check-the-html), and refuses such a block until then, as before.
- A checkbox, radio or switch with `"tone": "action"` is filled in the action colour. It was drawn in the browser's own colour, since the setting was pointed at itself (#530).
- A stack with both a wash and a surface no longer keeps the wash's colour for what is disabled in it (#530).
- A page a server drew is put right inside its atoms too when it wakes. A name, a role or a `tabindex` the atom did not write is taken off its control, and what stands there twice is taken out, such as a checkbox's words. Before, a button could keep a wrong `aria-label` and stay out of the Tab order (#521).
- On a page a server drew, a button or a tab inside a menu, or any atom whose behaviour works over what it holds, waits for the runtime when it is pressed early. It opened its window at once, and the behaviour never heard the press. The definition `generate` writes left out what the server asks to know this, so generate again and draw saved pages again (#524).
- `avatar`, `video` and `audio` hold their `src`, `poster` and `captions` to the rule of a picture: a path on this site, or `https:` on a host in `pictureHosts`. They took any address, `javascript:` and `//other.example` among them. A `data:` address of their own kind is still drawn. **Breaking** for a site that shows a file from a host it does not list ([guide](docs/brands.md#pictures-from-content), #482).
- The drawing process measures a page's HTML before it sends it, and stops before writing out one that is far too large, so the service never holds it (#482).
- `inregister draw --hosted` has smaller limits: a body of 256 KB, 2 seconds for a block, 20 seconds of drawing in a minute, 10,000 characters in a text, 200 items in a list, 5,000 values in a block and 100 connections. It tries a new definition with the compositions it drew lately before it uses it. The [guide](docs/hosted-drawing.md#check-each-answer-before-you-save-it) and record 0149 say what a site must check before it saves an answer (#482).
- `GET /pieces` names only the pieces a block can be drawn from, and no page or content (#482).
- A page a server drew is as the drawer would have made it once the browser has taken it over, also when its HTML was saved and is old or was changed. An extra class, style, setting or handler such as `onclick` on an atom's own tag stayed, and so did an element with no mark. What a site puts in a place of its own is left alone ([guide](docs/server-rendering.md#html-that-was-saved-or-changed-since), #523).
- The HTML a server draws has `&lt;` and `&gt;` in attribute values, where it had a raw `<` and `>`. A strict filter, such as a content system's, ended the tag at the first `>` in a class name (#523).
- A block is the same bytes drawn on a server and in a browser. A named size container was written in two ways, and the `style` stood in another place on the tag. A `video` drawn on a server now says `playsinline` (#523).
- The process that draws pages, for the registry and for `inregister draw`, is given a short list of environment variables and not the service's own, so no key or database address reaches it. `inregister draw --hosted` refuses a draw key that is the project's key when it follows no registry too, and an address that keeps asking without the key cannot fill its log.
- Text typed into a page a server drew is kept when another page on the same document wakes first. A browser defines an atom for the whole document, so the first page woke the fields of every other one (#481).
- `GET /state/<key>` for a `changed:` key counts toward the 600 an address may ask for in a minute, as a follow on `/live` does. It had no limit, so anyone could try guessed entries there as fast as they liked (#459).
- `separatortone` colours the words between the steps of a trail, such as a breadcrumb's. It passed the check and did nothing (#478).
- `amount`, `date-time`, the days of a calendar and the count on a button or a link are written for the page's region. They read the language alone. They also follow when the language of an open page changes (#485).
- An image a server drew keeps its `<img>` when the page wakes, so its file is not asked for twice. `load` and `error` are still said when the file came, or failed, before the page woke (#443).
- Text typed into a field before a page a server drew has woken is kept in a part with a shadow root of its own too, and so is focus. A password or a one-time code is still never kept (#440).
- `slides`, `disclose`, `anchor-position`, `hover-tip`, `select-one`, `overlay`, `image` and `rich-text` no longer make the browser style and lay out the whole page in the turn that draws it (#445).
- The demo site is built for the browsers its stylesheet needs. It was written for older ones, which doubled the stylesheet and the time to style a page. It no longer puts the brands on the page again when the registry sends the ones it was built with (#445).
- A page a server drew keeps its elements when it wakes, with blocks nested inside a layer's child. The whole page was made again. A place for the site's own content that sits straight in a layer keeps its name too, so `pagePlace` finds it. A layer now marks its children with `data-ir-spot`, not `data-ir-place` (#449).
- One question to the backend has one request on its way, and one change asks it once ([0148](docs/decisions/0148-one-question-has-one-request-on-its-way.md), #446). These asked twice:
  - A call primed or asked with no input, and shown by a page that gives it an empty one, or one with no field set. They are one question now.
  - An action that changes what a call is asked with and names that call in `invalidates`, such as a search. So did an action whose `runs` names another that marks the same call old.
  - A change the backend signals, on a site showing more than 16 entries of one call. An entry with a live key of its own is also left alone when only another entry changed.
  - A visitor's call that a site's own code asks as the sign-in arrives.
  - A stream (`live`) whose last listener leaves and comes back at once, as when a framework mounts a part twice while developing. It stays open a quarter of a second after the last one leaves, and ends then if no one is back (#451).
  - An action whose call only reads, run while the same question was on its way. It shares that request, and its answer is kept for the page. It is now held to the call's `wait` and `returns`, as a page's data is. An action that writes is sent each time, as before (#451).
  - Who is signed in, when a site calls `layer.visitor.check()` as it makes the layer. The layer's own first ask is left out then (#451).
- A page with two contract layers for one contract is told so once on the console, when both read from the backend. Each has its own cache, so a call both ask is sent twice ([0148](docs/decisions/0148-one-question-has-one-request-on-its-way.md), #459).
- Focus in a part with a shadow root of its own goes where it goes in the page ([0051](docs/decisions/0051-several-parts-on-one-page.md), #454). The atoms and behaviours asked the document what has focus, and it names only the part's host. In such a part:
  - A window opened before the runtime arrived, or from an item of a menu, gives focus back to what opened it, or to the menu's button, as it closes. It went to the part's last control, or nowhere.
  - `trap-focus` lets Tab go through a window. Each press went back to its first control.
  - `focus-restore` gives focus back, `reorder` keeps it on the item's move buttons, and `timed-dismiss` waits while focus is inside.
  - A combobox with `autoselect` has its first choice ready, a label inside a field lifts on focus, and a reason shown on request stays while its control has focus.
- A press or a key in a part with a shadow root of its own does what it does in the page (#457). The document hears it as made on the part's host, so it read as a press outside. In such a part:
  - A press inside an open popover or menu keeps it open, so an item of a menu acts on a click. A press on its button closes it, where it closed and opened again, and so does Tab past its end. A press on the backdrop closes a window.
  - Escape folds what `disclose` and `fold-when-narrow` showed, and the button of `fold-when-narrow` works.
  - A press on a disabled control keeps its reason shown, and one on a cell with cut words keeps their note.
  - `clickedRoute` gives the route of a link, so a site changes page without a full reload.
  - A window opened by a tap before the runtime arrived shows no focus ring in Safari.
- A page a server drew for a signed-in visitor, asked for again without `inSteps` while it is still waking and after that visitor has left, is drawn from nothing. What was typed on it was kept. With `inSteps` it already went.

### Upgrading from 0.22.1

- **An avatar, video or recording from another host needs that host in `pictureHosts`.** Left out of it, the avatar shows the initials, the player has no file, and the console says why. An `http:` address and a path with no `/` first, such as `a.mp4`, are not drawn either.
- The HTML of a drawn page or block has other bytes, for the same page: `&gt;` in class names, `style` last on each tag, and `container: name / inline-size`. A site that keeps a hash of saved HTML, or compares it, sees each block change once. HTML drawn by 0.22.1 is still taken over with every element kept.
- A site whose own script puts a class, a style, an attribute or an element on an atom of a served page **before** the runtime takes it over loses it then. Do it after, or put the element in a place of the site's own (`data-ir-place`).
- **A backend that sends `POST /changed` must give `version` with every item.** The registry refuses one without it, with `400`. Send a whole number that grows with every change, the same one the call's answer gives. Change the backend first: a registry on 0.22.1 takes the field and pays it no heed.
- A site that bundles the stylesheet should name its browsers to the bundler: Chrome and Edge 111, Firefox 128 and Safari 16.4, or later. Some bundlers write for much older ones when nothing is said.
- A site that puts the brands `followDefinition` hands it on the page can leave out a sheet equal to the one it was built with, as `apps/react-demo/src/live.ts` does.

## 0.22.1 - 2026-12-29

### Changed

- `drawPage` with `inSteps` wakes a page a server drew over several turns, as `<ir-page>` does, and draws it once its atoms are awake. A site with a framework of its own woke every atom in one turn. On the demo site, with the processor slowed four times, the longest task went from about 270 ms to about 90 ms, with the other changes here. The element has `data-ir-drawing` until then, and the handle works meanwhile: what it is told is what the page is drawn with (0147, #441).
- The first look at a page's stylesheets takes about a third less time, and a linked stylesheet is looked through once, not again each time a stylesheet joins the page (#441).

### Fixed

- A page with a bar at the top and one at the bottom is styled once for the room they take, not twice (#441).
- `scroll-to-top` looks at the scroll place in the next frame, before it is painted. It looked in the turn that drew the page, so the browser styled and laid out all of it at once (#441).

### Upgrading from 0.22.0

- Take the release, run `generate` again, and build and deploy the site.
- A site that draws over a server's page with `drawPage` gets the shorter tasks by passing `inSteps: true`. One that already does, and reads the page straight after, must wait for `data-ir-drawing` to go from the element.

## 0.22.0 - 2026-12-29

### Added

- `--inverse-text`, an optional brand setting for the words of an inverse panel. The default is `--color-surface`, so a brand looks as it did. A dark side can now have a deep panel with light words ([0146](docs/decisions/0146-what-inverse-looks-like-is-the-brands-choice.md), #428).
- The check warns when a dark side does not say what a large fill is, such as `--inverse-panel`, and it comes out light (IR547). To keep a light panel, write it in the side.

### Changed

- An inverse panel inside another dark area draws the brand's inverse pair, which the floors hold. It could take its words from the area round it.
- With `--toggle-hover-tint` set, a toggle button under a pointer is held on the solid wash, and no longer on the primary button's fill.
- `<ir-page>` wakes a page a server drew over several turns, and draws it once its atoms are awake, not at the end of the turn it was given its `contract`. On a page of 2,500 elements with the processor slowed four times, the longest turn went from about 185 ms to about 55 ms. The element has `data-ir-drawing` until then (#422).
- When a call answers again with the same words, the page is not walked and the answer is not mapped again. The cache keeps the answer it had, `query().get().value` is the same object, and `ir-data` is still raised (#422).
- A fade, a rise and a slide start from an opacity of 0.01, not 0. A browser leaves words at 0 out of the largest paint until something paints them again, so a page whose first words arrive with an entrance reported it a second or more late. Nobody sees the words sooner: the report now says when they start to arrive (#422).

### Fixed

- A site that bundles the release with Bun, not minified, no longer stops with `I7 is not a function`. Bun before 1.4.1 could give a local the name of a helper in the same file. No name in the release can meet another that way now, whatever a site calls its own (#436).
- A page drawn on a server shows what each control was given: a switch that is on, a slider's value, a date, a colour. The HTML held none of it, so each showed as empty or off, and stayed so once the page woke (#420).
- A table drawn on a server works out its layout as it wakes: a wide one whose heads stay gets its box that scrolls, a grid is one Tab stop, and none says its heads are missing. A column that fits is as narrow in the server's HTML as it is once awake (#434).
- A page a server drew wakes with what the page knows by then. Only a control the reader changed keeps what it held, where every control kept the server's value over a newer one. A select given `value: ""` shows nothing picked once awake (#434).
- **Security:** a secret is in no part of a server's HTML. A password was left out of the control, but was still in the `value` of the atom that drew it, and a one-time code was in both. A field holds a secret when its `kind` or `type` is `password`, when its `type` is `hidden`, or when its `autocomplete` has `current-password`, `new-password`, `one-time-code`, `cc-number`, `cc-csc`, `cc-exp`, `cc-exp-month` or `cc-exp-year`. It goes whether or not the field drew a control, and the page gives it again as it wakes. What you hand the page as `data` is still in its source, so do not send a secret there (#434).
- A page drawn on a server is laid out the same before and after the browser wakes it (#421):
  - Columns that follow a container are drawn at the count that fits from the start. They were one column until the page woke.
  - A masonry has its gap between blocks before they are placed, and leaves no empty gap under its last block.
  - A select, a disclosure and an option keep what the server drew. Each drew its parts a second time, so a disclosure had to be opened twice.
  - A select shows the choice it was given in the server's HTML, and keeps it when it wakes. It showed and kept its first choice.
  - Only a link to the page being drawn is marked as the current one. A link to `/` was marked on every page.
  - A page woken with a definition given only to its `ir-page` keeps its registered pictures.
- A button, a tag, a link, an outside link and an icon on a page a server drew keep what is in them as they wake. They made it anew, and the browser then styled and laid out the whole page again (#422).
- An item with `enterOn: view` on a page drawn on a server is shown, and still arrives as it comes into view. Where the process that drew the page could tell what is in view, as a site's own build may, the item was written out still waiting, and stayed unseen for good. A server's HTML now waits for nothing, and the browser watches these items once the page wakes.

### Upgrading from 0.21.0

- Take the release, run `generate` again, and build and deploy the site.
- A brand with a dark side may get a new warning, IR547, and still passes. It says a large fill, such as `--inverse-panel`, comes out light on the dark side and nobody chose that. Write the fill in the dark side, with `--inverse-text` for its words, or write `--inverse-panel: var(--color-text);` to keep the light panel.
- A served `<ir-page>` is no longer drawn at the end of the turn it was given its `contract`. Code that reads the page straight after must wait for `data-ir-drawing` to go from it.
- An inverse panel inside another dark area now draws the brand's inverse pair. Look at a drawer or a card in a filled section once.
- A page drawn on a server now holds what each control was given, and never a secret. A field is secret when its kind is a password, it is hidden, or its `autocomplete` asks for a password, a one-time code or a card. Give a field that is secret only by its name one of these.

## 0.21.0 - 2026-12-28

### Added

- A tab pressed on a page a server drew is chosen at once, before the page's code has arrived, when a site uses `earlyPress`. Its panel shows, and the live tabs start from that choice and raise `choose` once. A tab whose own press does more waits, as before ([0145](docs/decisions/0145-tabs-answer-every-press.md), #414).
- A mouse click in the gap between two tabs goes to the nearer one, up to 24 px away. It did nothing. A finger's tap was already given to a tab by the browser (0145, #414).

### Fixed

- `moveDrawnPage` no longer makes the browser lay the page out twice more to carry its entrances on. On a slow phone that held the page up for about 60 ms (#412).

### Upgrading from 0.20.1

- Take the release, run `generate` again, and build and deploy the site. Nothing else is asked of a site.
- The tabs' height is the brand's `--tab-height`, as before. On a phone, 44 px or more is easier to hit.

## 0.20.1 - 2026-12-28

### Fixed

- A page moved with `moveDrawnPage` no longer plays its entrances twice. What had arrived stays, and what was half way goes on from there, in a part too (#412).

### Upgrading from 0.20.0

- Take the release, run `generate` again, and build and deploy the site. Nothing else is asked of a site.

## 0.20.0 - 2026-12-28

### Added

- A page a server drew paints before its stylesheets have come. `firstStyles({ html, sheets, brand, nonce })`, from `web/server.js`, gives the rules the drawn page uses, to be written into the page, and brings the whole sheets after it. `stylesReady()` waits for them: take the page over after it. See [the first paint](docs/using-in-a-site.md#the-first-paint) ([0144](docs/decisions/0144-a-drawn-page-is-ready-before-the-code.md), #410).
- A press on a page a server drew works before the page's code has arrived. `earlyPress({ nonce })`, from `web/server.js`, gives a script under 1 kB gzipped for the page's head. A button that only opens or closes a dialog or drawer does so at once, and any other press is remembered and made when the page is live. `drawPage` and `ir-page` take over by themselves. `moveDrawnPage` moves a drawn page into another element with an open window kept open. See [a press before the code arrives](docs/using-in-a-site.md#a-press-before-the-code-arrives) (#410).
- `overlayStack().open` takes the control that focus goes back to as a second value, for code that opens a window from somewhere other than what has focus (#410).

### Fixed

- Words typed on a page a server drew, before its code arrived, are kept when the runtime's own drawing is what wakes the fields. They were lost (#410).
- An overlay on a page a server drew keeps its top, body and footer when it wakes. It made new ones round the old ones (#410).
- With `partStylesheets`, the parts of an overlay are no longer written as shadow roots of their own (#410).
- A window opened with a finger or a mouse no longer shows the keyboard's focus ring in Safari, on an iPhone above all. The first key press brings the ring back. The same holds wherever the product moves focus itself: a drawer, a popover, a menu, and what opened a window as it closes. A text field keeps its ring, since it says where typing goes (#409).
- The focus ring of a window's scrolling body takes the window's round corners, so they no longer cut it (#409).
- The fade at the end of a window's scrolling body, and of a framed `scroll-box`, reaches the bottom edge whatever the room inside. Words no longer show below it. The fade of a `scroll-box` is not drawn in forced colours (#409).
- `columns` and `masonry` no longer warn about a missing container when a page is drawn on a server, or before they are on the page. In a browser they still warn when there is none (#409).

### Upgrading from 0.19.0

- Take the release, run `generate` again, and build and deploy the site. Nothing else is asked of a site.
- To paint sooner on a slow connection, a site that draws on a server takes up `firstStyles`, `stylesReady` and `earlyPress`. There is a [guide for Next.js](docs/using-in-a-site.md#with-nextjs) (0144, #410).
- A brand that set `--dialog-fade` to `0px` because the fade stopped short can take that out (#409).

## 0.19.0 - 2026-12-28

### Changed

- **Breaking** for code that reads a card's text from `definition.json`. A site downloads less. `web/definition.json` and the live keys hold what a page draws from, and no longer what a card says for people and AI tools: its `purpose`, its other names, what each setting means, and worked cases. Every card is still there, so a site follows its registry as before. Code that read a card's `purpose` or other names from `definition.json` reads `registry/shared-list.json`. The rest is in the definition and in `get` ([0143](docs/decisions/0143-a-page-gets-what-it-draws-from.md), #405).

### Fixed

- A site fixed at build time keeps a field named `description` in what a block's local value starts with. It was left out ([0143](docs/decisions/0143-a-page-gets-what-it-draws-from.md), #405).
- A site fixed at build time (`fixedAtBuild`) keeps its own helpers. They were left out, and a value that went through one could not be worked out ([0143](docs/decisions/0143-a-page-gets-what-it-draws-from.md), #405).

### Upgrading from 0.18.0

- Take the release, run `generate` again, and build and deploy the site. Nothing else changes for a site that only draws its pages.
- Code of your own that reads `purpose`, `aliases` or a description from `web/definition.json` or a live key reads `registry/shared-list.json`, or asks the registry with `get` (0143, #405).
- A site and its registry may be on different releases while you upgrade. The site fetches the pieces whose form differs once, and draws the same (0143, #405).

## 0.18.0 - 2026-12-27

### Changed

- **Breaking.** Every scale says what its steps take, and every other brand setting the product reads says its kind, with a least and a most or a scale, in the base's `optional.json` or `kinds.json`. A value of another kind, such as a word for a length, is refused (IR536), and so is a scale or an optional setting that says no kind (IR537) ([0129](docs/decisions/0129-every-optional-brand-setting-says-its-kind.md), #387).
- Through the door, only the maintainer (on a project, one of its owners) may send a visitor's login or a secret to a place it does not go yet: a new API with a session or a secret header, another address for one, or a call that carries a secret (IR906). Calls and plain APIs stay open to any writer, and files in a repository are not affected ([0127](docs/decisions/0127-scale-steps-apis-and-maps-register-through-the-door.md), #383).
- **Breaking.** A call's path starts with one `/` and has no backslash, space, `#` or `.` and `..` step (IR685). The generated client and the gateway send a call only under the address it is added to: the client's `baseUrl`, or the API's setting. To upgrade, run the check and correct each path it names, then run `generate` again with this release, update the gateway, and build the site again.
- A brand value may have at most 2,000 characters, written or with every `var()` followed, and may go through at most 32 settings that point at one another. A setting's name may have 128 (#383).
- **Breaking.** An atom may make no other atom in its code, and no other of itself: `createElement('ir-button')`, `new IrButton()` and markup such as `<ir-button></ir-button>` are refused (IR721). Reading one with a selector or `closest` is fine. Something that joins atoms is a composition ([0128](docs/decisions/0128-an-atoms-code-is-read-and-only-atoms-are-coded.md), #385).
- The base UI config (shared settings, floors, optional settings and scales) is the product's own, in `packages/definition/base/brands/`, not the sample's. Every definition stands on it: a release carries a copy, and a definition built on no library reads it directly, with its own files added on top. The product ships one neutral brand, `library/brands/neutral.css`, and a new project on a hosted registry starts from it. A project made before keeps its brand. A copy saved in a registry's store at an old path, such as `brands/shared.css`, is dropped at the next start, with the change it was saved with. The base's code font, `--font-code`, is now the reader's own monospace, not `"JetBrains Mono"`: a site that bundles that font sets it in its own `brands/shared.css` ([0132](docs/decisions/0132-the-base-config-is-the-products-with-one-neutral-brand.md), #388).
- The registry never sends out what fails the check ([0126](docs/decisions/0126-nothing-is-sent-that-fails-the-check.md), #384). `PUT /content/<page>` refuses content that a `register` would refuse (`422`). A hosted registry takes a file changed outside it, and lays a saved file back at start, only when it passes; `/health` says what it holds back. A registry on your own machine takes edits as before.
- The trial of a brand colour, `/try/brand`, is off by default and answers `404`. When it is on, the colour comes back in the answer as `css`, and no follower is sent it. It no longer lasts ten minutes on the registry (#393).
- The `table` card says when to give `minwidth`, so `find` lists it for a wide table on a phone. The setting itself is as it was, and now has browser tests (#375).
- Focus is kept when one part of a page takes the place of another, such as an open item in place of its list. It goes to the first thing to press in what arrived. Going back puts it on the item that was opened, known by its `each` key, or on the next one if that item has gone. No setting asks for it (#375).
- **Breaking.** An atom built on another atom's class is refused (IR722). The rules on an atom's code also read a class under another name or fetched by its element name, an element made with `new`, `createElement` handed on, and the files an atom imports from its card's own folder (IR706, IR707, IR718, IR721) (0141, #399).
- **Breaking.** A canned answer in `contract/mock/` that is not of the shape its call `returns` is refused (IR686) (0141, #399).
- **Breaking.** Two pages that share a route are refused (IR189). `:id`, `[id]` and `{id}` count as one name. `/a/:id` beside `/a/new` is fine (0135, #399).
- **Breaking.** One rule says which names can become a file: letters, digits, `.`, `-` and `_`, at most 100. The door holds every new name to it (IR913), and the check warns of one in a definition's own files (IR190). Two names that differ only in capital letters are not both written (IR915) (0142, #399).
- **Breaking.** A card's code is read only from the definition, the folders in `registerFrom` and the product's own code, and only from an ordinary file of at most 500,000 bytes. The registry writes only inside the definition's own folder (IR914). Only a coded atom, a behaviour or a provider names code: `targets` on another card is refused at the door (IR916) and warned of by the check (IR191) (0142, #399).
- The stand-in backend, `/backend`, answers from the loaded definition, and a brand setting is written exactly as it was sent (#399).

### Added

- A brand may have a more contrast side, for a reader who asks for more contrast: `brands/<id>.more-contrast.css` and `brands/<id>.dark.more-contrast.css`. They set colours and line widths only, text is held to 7 to 1, and no pair of settings is brought closer (IR543 to IR546). `register` takes `more-contrast` and `dark.more-contrast` (0130, #398).
- A brand's dark side reaches the Swift and MAUI outputs. Solid Swift colours follow the system, and other values are under `Dark`. MAUI gets `Dark.` keys to bind with `AppThemeBinding`. A Laravel site takes the side from the web stylesheet (0130, #398).
- The `grouped` helper puts a list in groups by a field. `where` takes `pass: "any"`, and a test takes `also` to look in more fields (0133, #399).
- The `unit` formatter writes a measure such as kilometres, and `month` a month and year (0141, #399).
- The product has its own base of words in English, Spanish and French: the missing value, ordinals and a message for each constraint. A site's own word wins (0139, #399).
- A site's formatters register through the door, and `find` and `get` give the words (#399).
- The brands' stylesheet is also sent in parts (`brands:index` and `brands:part:<name>`), so a change to one brand sends only what changed. `followBrand` and `followDefinition` use them. The `brands` key is as it was (0135, #399).
- The maintainer can take out a brand or a scale step that nothing uses: `register` with `remove.brands` and `remove.steps` (IR907 to IR909) (0135, #399).
- `register` takes canned answers as `mocks`, by call name, and a call taken out takes its answer with it (0141, #399).
- A clean-up of unused files: `register` with `cleanUp` lists the files nothing has named since they were uploaded, then removes the ones you name (IR910 to IR912) (0135, #399).
- Groups inside the list of a select the page draws, `arrowicon` on `select`, and variant sets for text, headings and avatars (#399).

- Constraints: a state owner's file names rules from a fixed list, such as `required`, `min-length`, `matches`, `not-past`, `open-day` and `file-size`, and an action's inputs and a slice's fields say which they `must` meet. The words for each are content, by the constraint's name, and are said on the field. Give `createContractLayer` the contract's `constraints` ([0125](docs/decisions/0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md), #391).
- A brand may have a dark side: `brands/<id>.dark.css` holds only what differs, and is held to every floor the brand is (IR538 to IR541). A reader who asks for dark gets it, and `data-color-scheme` holds a page or a part to one side. `register` takes `dark`. A brand with no such file is written byte for byte as before (0130, #391).
- `--tap-min-coarse`: a larger least tap size where the pointer is a finger (IR542) (0130, #391).
- A `field-error` shows the words of the constraint that refused its field, and its `text` may be left out (0125, #391).
- `followDefinition` takes `onInStep`, called once when the registry holds what was built, so a page a server drew need not wait to follow (0124, #386).
- Scale steps, APIs and maps register through the door, and `find` and `get` show them and the brands (0127, #383).
- The registry also serves the definition in pieces: `index` on `/live` lists each with a hash, and `def:<piece>` holds one, so a follower can take only what changed. `web/definition.json` carries the hashes it was built with, as `index`. `definition` and every other key stay as they are ([0124](docs/decisions/0124-a-site-follows-an-index-and-fetches-what-changed.md), #386).
- `followDefinition` follows a registry and fetches only the pieces that changed, keeps the last good definition, and falls back to the `definition` key for an older registry or build. `followRegistry` takes `onMissing`, told when a key is not there, and gives `reconnect` (0124, #386).
- App state goes live: `layer.setContract(contract, plan)` takes new and changed owners made of declarations alone into a running site. Owners with code or with a new call still need a build, and calls, APIs and maps never change live (0124, #382). What has to do with a signed-in visitor changes only with a build, and where a newer definition has as a visitor's what this build holds as public, the site stops writing or asking for it until a build.
- A site can follow a project on a hosted registry. `followRegistry` and `followBrand` take `ticket`, a one-time code asked for before every connect; the gateway takes `live` and answers `POST /ir-gateway/live-ticket` with the code only, so no browser holds the project key; `inregister draw --follow` asks with `INREGISTER_PROJECT_KEY` ([0123](docs/decisions/0123-a-site-gets-its-live-code-from-its-own-gateway.md), #380).
- `ir-page` draws a long page in steps: its first screen, then the rest after the browser has painted, from the top down. `drawPage` does so with `inSteps`. The element has `data-ir-drawing` until the page is whole, for a test to wait on (0121, #375).
- The `scroll-to-top` behaviour and the `back-to-top` recipe: an arrow at the bottom corner, shown once a person has gone down the page. `bar` takes `bare`, with `hug`: nothing is drawn behind it, for filled buttons alone (IR188) (0122, #375).
- `--reason-place: request` shows the reason a control is disabled on request: heard with the control as before, and drawn in a box on focus, hover or a touch press, so a form is no taller. A radio keeps its reason in sight. The default is `below`, as before ([0120](docs/decisions/0120-a-brand-may-show-a-reason-on-request.md), #375).

### Fixed

- A change that only sets values of a brand is answered about three times sooner. The rules that read no brand would find the same again, so the check uses what they found. Trying a colour at `/try/brand` took several seconds on a small server.
- A running site given a newer plan no longer answers `ready` for a state owner it was not built with. Such a name answers `absent`, and the console says once which owner needs a build (#381).
- A disabled `text-field` with something in its box, and a disabled `select` whose choices changed, stay fully off when they draw themselves again: read only, with the reason still heard. A hint or an error that arrives later no longer takes the reason away (#375).
- A page no longer has all its styles worked out again at each small change, such as a menu opening. Two rules asked the document what it holds (`:root:has(...)` in the brand stylesheet and `html:has(ir-bar)` in the blocks'), and the document holds every brand setting. The page drawer now writes the page's brand on the document (`data-ir-behind`). A rule for the blocks of a page that holds a spacer did the same to the page, and is now a value the page sets. On the sample's longest page, drawing goes from about 1.3 to 0.55 seconds, going there from another page from about 1.2 to 0.4, and a press that opens something from about 90 to 16 milliseconds (#375).
- Images with a picture for each brand, a sticky bar and a disabled control's reason ask the browser for sizes and styles once the page is whole, not each as it goes on the page (#375).
- The deploy's live-site check no longer passes when the host's bot protection refused it on every page. With `--registry` it builds the same commit's site and watches that follow the live registry; without it, it fails (#375).
- A `table` whose `pagescroll`, `stickyheads` or `stickycolumns` changes while the page is open, as when a registry sends a new definition, fits its box at once, and keeps a focused control clear of the columns that stay. It kept the old fit until something changed size (#375).

### Upgrading from 0.17.0

- A brand value of the wrong kind is refused (IR536 names it, and the fix says what it takes). In a site's own `brands/optional.json`, give each setting a kind, and take it off one that a scale reads. A site with its own whole copies of the base `scales.json`, `floors.json`, `optional.json` or `shared.css` takes them out and keeps only what it added (IR537). `migrate upgrade` does none of this (0129, 0132, #387, #388).
- A site that ships JetBrains Mono and relied on the base for it writes `--font-code` in its own `brands/shared.css`: the base now names the reader's own monospace (0132, #388).
- Every call's path is held to its address (IR685). Run the check and correct each path it names, take the new release and gateway, run `generate` again, and build and deploy the site: the generated client holds it from then on (#383).
- To use constraints, give `createContractLayer` both `constraints: definition.contract.constraints` and `plan: definition.plan`. Without the first, no `must` is judged, and the console says so (#391).
- Optional: move from `followRegistry` to `followDefinition` to fetch only what changed and to take app state live ([the guide](docs/using-in-a-site.md#following-a-registry-live)). A site that stays on `followRegistry` works as before (#386, #382).
- On a hosted registry, an API recipe or a migration that adds an API with a session or a secret header needs the maintainer, or a project's owner, signed in (IR906, 0127).
- A site's own atom that makes an `ir-` element is refused (IR721, once for each element). Run the check to see each one. Take the element out of the atom's code, register a composition that places the atom and the one it made, and use the composition on the pages. `migrate upgrade` does not do this: how the two are joined has no one right answer (#385).
- A site's own atom that makes an element from a name it was handed is refused (IR707), a helper such as `const make = (tag) => document.createElement(tag)` included, for every atom whose file holds it. Give the helper the element instead: `dress(document.createElement('dl'), classes)`. Typed names are then read, so an element that a product atom already draws, such as `dl`, needs its reason in the card's `alsoMakes` (IR706) (#385).
- A registry that offered the colour trial: set `INREGISTER_TRIAL_BRAND` and `INREGISTER_TRIAL_SETTINGS`. A page that tries a colour puts the answer's `css` in its own document, as `apps/react-demo/src/trial.ts` does (#393).
- A script that sends `PUT /content/<page>`: send content of the shape on the page card. A `422` names each problem and its fix. `Live.setContent` answers the problems, so check them (#384).
- An atom built on another atom's class is refused (IR722). Register a composition that places the product's atom, with the settings it needs, and use that. `migrate upgrade` does not do this (#399).
- The files an atom imports from its card's own folder are read with it, so a helper can raise IR706, IR707, IR718, IR721 or IR722 where the definition passed before. More than 40 such files, or 500,000 bytes, is refused (IR100) (0141, #399).
- Canned answers that have drifted from their call are refused (IR686). Run the check and correct each file it names in `contract/mock/` (#399).
- A name in the definition's files that cannot be a file's is warned of (IR190). It works as before, but rename it when you can: the door takes no new one. Code that lives outside the definition is no longer read: add its folder to `registerFrom`, or move the file. A definition folder that is a link to somewhere else takes no change through the door (0142, #399).
- Two pages on one route are refused (IR189). Give one of them another route. `migrate upgrade` does not do this (0135, #399).

## 0.17.0 - 2026-12-26

### Changed

- The atoms' stylesheet is about 9 KB smaller, and matches the same elements with the same weight. The reset's selectors and the spaces are written shorter, and its budget comes down from 233 to 226 KiB (#375).
- A disabled `button` or `toggle-button` drawn as its icon alone no longer shows its reason beside it. The reason is heard with it, and shown in a box on focus, hover or a touch press ([0103](docs/decisions/0103-where-a-disabled-buttons-reason-shows.md)) (#375).
- `select`, `text-area` and `number-field` take `size`, by screen, as `text-field` does, and the `combobox` recipe's `size` may differ by screen. The check warns (IR535) about a field whose own size is under 16px on a phone, where an iPhone zooms in. A `text-field`, `date-field` or `time-field` that already has such a size now has the warning too (#375).

### Added

- `radio` with `look: card` takes `padding`, a step of the space scale for the room inside the card. Left out it is step 3, as before (#375).
- `combobox` takes `autoselect`, and the `active-descendant` behaviour reads it: the first choice that fits is active while the person types, so Enter takes it. Off by default (#375).
- `stack` takes `shadow`, a step of the brand's shadows. On `stack` and `card`, `shadow` and `round` may change with the screen, such as `none lg:low`, so an inset panel is flat on a phone ([0115](docs/decisions/0115-a-panel-has-a-shadow-and-a-side-column-a-named-width.md), proposed, #375).
- `card` takes `round`, a step of the brand's corners, for one card (#375).
- `columns` takes `sidewidth`, a step of the `maxwidth` scale, for its side column, and the proportions `rest:side`, `1:4` and `4:1` (#375).
- `paddingstart` and `paddingend` on `stack`, `row`, `card` and `region` may change with the screen, such as `1 lg:0` (#375).
- `--inverse-nav-current-mark`: the mark down the current item of a side navigation on the dark surface. Unset, it is the words' colour, as before. It must be seen (3) on the item's fill; with `transparent` the fill must be seen (3) on the panel (IR505) ([0114](docs/decisions/0114-the-current-item-of-a-dark-side-has-a-mark-of-its-own.md)) (#375).
- `--side-item-gap`: the room between the icon and the words of a link in a side navigation (`region` with `look: side`). The default is step 2 of the space scale, as before (#375).
- `--side-link-text` and `--inverse-side-link-text`: the colour of the links of a side navigation at rest, apart from the muted words, on a light and on a dark side. The check holds each at 4.5. Unset, a link takes the words' colour, as before (#375).
- `--side-column-width`: the width of the side column of `columns {proportions: side:rest}`, such as a list beside the shell's side bar. The default is `--sidebar-width`, as before (#375).
- `find` leads to a `region` with `look: bar` for header links with a line under the current page (#375).
- `--table-cell-padding-inline` says how much room is at the sides of a table's cells and heads. The default is the third space step, as before (#375).
- `table`: `widths` takes `fit`, a column no wider than what is in it, such as one of tick boxes, and `rest`, one with no width of its own. `cut` lists columns whose words end in an ellipsis and show in full in a note on hover, focus or a touch, with no row moving ([0118](docs/decisions/0118-a-cut-cell-shows-its-words-when-reached.md), proposed, #375).
- The `pagination-range` recipe: which records are shown, such as "1-5 of 10", with previous and next (#375).
- `rich-text` takes `tone`, for every word in it. A link takes the tone and keeps its line (#375).
- `--pages-current-text` colours the words of the page being shown in a pager. The check holds it at 4.5 on `--pages-current-surface` (IR505). The default is the text colour, as before (#375).
- `divider` takes `direction: down`, a line from top to bottom, and the `timeline` recipe uses it between its markers (#375).
- `scroll-box` takes `contentwidth`, the least width of what is in it, and `height: all`, so a group of rows in a card scrolls sideways on a phone (#375).
- `--table-head-size` says how big the words of a table's heads are, and `--display-wrap: wrap` stops a heading at display size balancing its lines. The defaults draw as before (#375).
- `button` takes `badgecount` with `iconframe`: the count sits over the corner of the icon, such as a bell with a number, on a `menu` and a `popover` too (`trigger.icon`, `trigger.iconframe`) (#375).
- `--tab-underline-surface` and `--tab-underline-text`: the chosen tab of an underlined row may differ from filled pills in the same brand ([0116](docs/decisions/0116-an-underlined-row-of-tabs-and-a-solid-fill-have-settings-of-their-own.md)) (#375).
- `outside-link` takes `iconframe`, and `button` and `outside-link` take `round` for that frame, so an icon alone may be a circle (#375).
- The wash scale has `solid`, a flat fill of the action colour beside an action wash that is a gradient, and a framed `icon` takes `fill`, a data colour (#375).
- A field takes `fullwidth`: in a row it is as wide as its `maxwidth` step, such as a 250px filter, in place of only as wide as what it holds ([0117](docs/decisions/0117-looks-of-a-field-with-less-drawn.md), proposed, #375).
- `text-field`, `text-area` and `select` take `look: bare`, with no edge and no fill at rest, for a composer in a panel or a small list of choices. The first two need a `placeholder` with it (IR136) (#375).
- `text-field` takes `boxes`: a one-time code drawn in one box for each digit. It is still one field, so a paste, a code the phone offers and a screen reader work as before (#375).
- `--small-leading` is the line height of field labels, hints, errors, reasons and button words, a plain number such as 1.43. Unset, nothing changes (#375).

### Fixed

- `register` lists errors from before the change in every file it writes, not only in cards. After a brand change that takes in `brands/floors.json`, so a step added by hand with no floor is no longer passed over in silence (#375).
- A `layer` inside a `layer` keeps its own `inset`: the inner one's no longer moves it within the outer one, and left out it takes none from the outer one. The brand stylesheet's `ir-inset-<step>` class now sets what the layer holds, so a block of a site's own that takes the `inset` scale has it set on its children (#375).
- A change to the rows of a `table` no longer has the browser style the whole table again. A block writes its own class only when it says something new. Taking rows out of a table of 300 rows and 20 columns takes from a quarter to two fifths of the time it did (#375).
- A `stack` that holds only an `avatar` keeps the picture's width in a tight row, so what follows starts after it (#375).
- A `text` or `rich-text` in a `stack` with `look: quiet` keeps the `leading` and `tone` it names (#375).
- A `link` with `cover` and a `tone` keeps its tone when it goes to the page being shown. Before, its words turned muted (#375).
- A value the check knows is a whole number is taken where a behaviour reads a number (IR151) (#375).
- `trigger.badgetone` on a `popover` or `menu` that has a `badgecount` of its own is no longer refused (IR136). The check reads what a use gives a part through the composition's own settings (#375).

## 0.16.0 - 2026-12-25

### Added

- `drawer` and `dialog` take `titleunseen`, and `heading` takes `unseen`: a title read by a screen reader and not drawn (#375).
- Fixed: a `link` in a side navigation keeps its own `size` and `tap` when set, in place of the row's size and height (#375).
- `text-field`, `text-area`, `number-field`, `date-field`, `time-field` and `select` take `look`: `outlined`, `filled` or `underlined`, with the optional setting `--field-filled-surface`. A field's floors hold on each look a page draws (#375).
- `--reason-place: beside` also puts the reason of a disabled `checkbox`, `radio`, `switch` or typed field beside it, where the line has room. A brand that already says `beside` sees those move (#375).
- `checkbox`, `radio` and `switch` take `tone` for the filled part, held at 3 to 1 on what it can stand on: the page and its surfaces, pale washes, a footer bar, a table's head and rows, a card or box under a pointer, a picked card and a data fill (IR505). In a dark area it takes the area's words (#375).
- `outside-link` takes `newwindowmark: none`, to open a new window with no drawn symbol. The words still say so to a screen reader ([0112](docs/decisions/0112-an-outside-link-may-leave-out-the-new-window-mark.md)) (#375).
- A panel filled with a gradient: `--wash-action-end` and `--wash-action-direction` run the action wash to a second colour. The check measures it all the way and refuses a direction or a colour it cannot draw (IR534) ([0111](docs/decisions/0111-the-action-wash-may-run-to-a-second-colour.md)) (#375).
- The block reference lists the new settings and words of these changes (#375).
- `find` leads to `row {narrow: stack}` for a row on a wide screen that is a stack on a phone (#375).
- `find` and the brands guide say how a grey button, or one in any colour but the action colour, is drawn (#375).
- `find` and the blocks guide lead to a `popover` opened by an avatar, and to the icon size of its button (#375).
- The blocks guide says how to draw a main part inset beside a side bar, with blocks as they are, and `find` leads to it (#375).
- Fixed: the current item of a `stack` with `look: rail` is filled and marked as in the open side bar, in place of only muted, which on an icon alone read as faded (#375).
- The count on a `link` takes `badgetone`, a step of the wash scale (#375).
- `date-field` and `time-field` take `paddingblock` and `size`, and the `combobox` recipe takes them too, so they stand as tall as a `text-field` (#375).
- `find` leads to a search button of a set width with a key hint, which blocks already draw (#375).
- A `scroll-box` takes `height: rest`, the room the others in its stack leave, such as a chat between its head and its composer. It needs a stack with height stays or screen round it; anywhere else it is as tall as `max` (#375).
- A `scroll-box` takes `look: bare`, with no edge and no room, its focus rings drawn inside (#375).
- `bar` takes `hug`: it is only as wide as what it holds, so a help or source link or one button stays at a corner of the screen while the page scrolls ([0113](docs/decisions/0113-a-bar-may-hold-a-corner.md), proposed, #375).
- `button` takes `badgetone`, a step of the washes for its count alone, on a `menu` and a `popover` too, such as a red count beside status badges that keep their own look (#375).
- IR219 for an icon in an `outside-link` picture slot says to write `icon` with `show: icon-only`, and the card and `find` say the same (#375).
- The `row` card says a text with `truncate` in the growing item is cut on one line, with `narrow: keep` to hold the row on one line (#375).
- Fixed: a picture in a `layer` with `fit: cover`, and no ratio or maxheight, fills the layer when something beside it is taller (#375).
- `register` says which errors are still in the cards it accepted, when they were in the definition before the change, such as from a file changed by hand. The answer has them as `standing` (#375).
- Fixed: a side that stays (`stack {height: "stays"}`) leaves no room for a sticky bar anywhere inside the column beside it, not only straight in it (#375).
- Fixed: an `outside-link` drawn as a button takes the brand's `--button-height` and button padding with no `density` too, so it stands level with a `button`. A brand that sets those sees such links move (#375).
- Fixed: in a `row {grow: first, narrow: keep}` the first item takes the room left at every width. Before, a row narrower than 24rem left that room empty (#375).
- Fixed: a `text-area` is at least `--text-area-min` tall (96px by default), as the setting always said. Before, it was only as tall as a one-line field, so an empty one is taller now (#375).
- Fixed: a `text-field` with something at its start or end is as tall as one without at every `density` (#375).
- Fixed: an `outside-link` drawn as a button keeps its button look in a navigation bar and in a side navigation, where its words could be unreadable on its fill (#375).
- `overlayStack()` takes an overlay's handle: `open`, `close` and `isOpen` work from a site's code without an id or a press on a button (#375).
- The `shortcut` behaviour: keys such as `Mod+K` press a button, told to assistive tools. The check refuses keys without Mod, Control, Alt or Meta (IR159) (#375).
- `active-descendant` takes `stays`, for a command menu, and raises `take` with the choice's `value` (#375).
- The `dialog` recipe takes `stacking`, to open over an open drawer (#375).
- Fixed: a click on a label or a picture in a `drawer` lands, such as on a radio card (#375).
- Fixed: `filter` and `active-descendant` reach options held in an `option-group` (#375).
- Fixed: a move made as code closes an overlay is no longer undone (#375).
- `find` for a filled icon says which filled drawings there are and how to register another. The guide no longer calls the Material sample set filled (#375).
- A `stack` takes its `gap` by screen, such as `"2 lg:6"`, as `row` and `columns` already did (#375).
- `--side-item-room` says where the words start inside a link of a side navigation (`region` with `look: side`). The default is step 2 of the space scale, as before (#375).
- `--table-head-line-width` says how thick the line under a table's heads is. The default is the tier edge width, as before (#375).
- Fixed: an optional brand setting written in `brands/shared.css` is read by every brand that does not write its own. Before, the default silently beat it (#375).
- The check warns (IR533) about a tone on something in a stack with `"wash": "action"` or `"scrim"`, which takes the fill's words colour instead ([0090](docs/decisions/0090-a-section-filled-with-the-action-colour.md), #375).
- In a dark area (an inverse panel, a section filled with the action colour, a scrim) the chosen tab, the current page number and the line under a table's heads take the area's colours (#375).
- An avatar or a flag that opens a menu is a `card` holding it and a `menu` whose button covers the card, tried by pointer and keyboard. The blocks guide has the card and `find` leads to it (#375).
- `file-field` with `drawn: button` takes `icon`, and `iconalone` for the icon alone with the button words as its name (#375).
- A field drawn filled, or with only a line under it, is the brand's `--field-surface` and `--field-border-width`, which `find` and the brands guide now lead to. A label inside a field with only a line under it starts where the words do, in place of at its very edge (#375).
- How tall a `progress` bar is comes from the brand's `--meter-height`, which `find` now leads to (#375).
- `stack`, `row`, `card`, `region` and `bar` take `padding`, `paddinginline` and `paddingblock` by screen, such as `"3 sm:4"` (#375).
- A `select` with `value: ""` and no placeholder starts with nothing chosen and no words, and its `field-label` still names it: the card, `find` and IR218 now say so, and a label inside such a select rests (#375).
- The `pagination` recipe has `pagination-buttons`: pages turned by buttons where a page has no address, with the current page said and drawn as the links are. The `page-window` helper gives each item its `page` number. The list's `pages` look is one rule in the stylesheet, which made it smaller (#375).
- `checkbox`, `radio` and `switch` take `icon`: a symbol before the words of the label (#375).
- The `listbox-select` recipe takes `field`: a `field-hint` and a `field-error` for it are read with its button, and an error marks it as not valid (#375).
- `scroll-box` takes `follow`: it starts at its end and stays there as rows are added, unless the person has scrolled up, as a chat does (#375).
- `table` takes `stickycolumns`, 1 or 2: the first columns stay as it scrolls sideways, with the row's tint and the column heads, and a focused control is scrolled clear of them (#375).
- A shell is drawn once: a page may write an outlet itself, a named place the site fills with its own content or another `ir-page`, with `page.place(name)` or `pagePlace` ([0106](docs/decisions/0106-a-page-keeps-a-place-for-the-sites-own-content.md), proposed, IR187, #375).
- A site's own atom: the docs' example imports from `@inregister/release/core`, says to call `registerOwnBlocks()`, takes a list of rows and is built against a real release by a test. An atom may set `drawsOnBrand` to be drawn again when the brand changes (#375).
- `radio` takes `look: card`: a card to pick, with its content above the label and no dot drawn (#375).
- `switch` and `checkbox` take `controlplace: end`: the label first and the control at the end of the line, as in a list of settings (#375).
- The `combobox` recipe takes `empty`, shown and read out when nothing fits (#375).
- `text-area` takes a `placeholder`, as `text-field` does (#375).
- `columns` takes `proportions: side:rest`: a side column of the brand's `--sidebar-width` beside one that takes the rest (#375).
- The blocks guide has worked cards for these, and says a submit button stays on while the form says what is missing (#375).
- The atoms stylesheet's budget is 233 KiB, up from 229 (#375).
- A data colour refused as a shape (IR505) now says what to do instead: a darker step, or for a pale label a `wash` with an edge (#375).
- An icon in a site's own set may have faint parts: `opacity` from 0.2 to 1, with at least one part at full strength ([0109](docs/decisions/0109-an-icon-may-have-a-faint-part.md), proposed, #375).
- Words over a picture: `wash: scrim` on a `stack` placed over a picture in a `layer`, with `--wash-scrim-color`, `--wash-scrim-strength` and `--wash-scrim-text`, held readable over a pure white and a pure black picture ([0107](docs/decisions/0107-words-over-a-picture-go-on-a-scrim.md), proposed). `find` answers "scrim", "overlay on image", "text over image" and "hero image" (#375).
- `stack` takes `surface`, so a side bar can have a surface of its own, such as a dark one with `inverse`. An inverse panel may set its own primary and quiet button (`--inverse-button-*`, `--inverse-quiet-*`) and current item (`--inverse-nav-current-surface`) ([0110](docs/decisions/0110-a-side-bar-has-a-surface-of-its-own.md), proposed, #375).
- `labelplace: "raised"` on `select`, `text-field` and the `listbox-select` recipe keeps a label inside the field lifted onto its border, over an empty value too (#375).
- `find call to action button` and `find large button` lead to `button`, whose `density: roomy` draws one larger button at `--control-height-roomy` (#375).
- `find page buttons` leads to `pagination-buttons`, and the blocks guide says how to draw them small and round with the `--pages-*` settings (#375).
- `table` takes `headfit`: a tick box with an unseen label in a column head is no taller than the head's words. `find table density` leads to `table`, whose `padding`, `paddinginline` and `paddingblock` give one table its own room (#375).
- `stack` takes `washwords`: what is inside a washed stack takes the wash's words colour, such as `--wash-warning-text`, as it does under the action wash (#375).
- A link in a side navigation keeps its own `tone`, and `--inverse-muted` says what muted words are on the inverse surface, such as the quiet links of a dark side bar. Unset, they are the words' colour, as before (#375).
- The current item of a side navigation takes `--nav-current-surface`, `--nav-current-text` and `--nav-current-mark` (#375).
- `stack` takes `height: stays`: a side bar as tall as the screen that stays as the page scrolls and scrolls its own list (#375).
- `bar` takes `edge: none` and `surface` (#375).
- `button` takes `cover`, so a whole row of a list can be pressed. `card` with a covering link or button is that row (#375).
- `icon` takes `wash` with `framed`: a symbol in a round filled with a brand colour (#375).
- `spacer` `size` may change by screen, such as `"8 lg:0"` (#375).
- `file-field` takes `drawn: button`, with the words in `button` and an `emphasis`: a button that opens the file chooser, the chosen file's name after it (#375).
- `stack` takes `round`. A stack with `wash`, `round` and `padding`, in a row, is a chat bubble as wide as its words (#375).
- `row` takes `grow: ends`: the first and last items share the room, as two dividers round "or continue with" (#375).
- `slider` and `disclosure` take `disabled` with a `reason`, and `text-field` takes `readonly` (#375).
- `text-field` takes `autocomplete: one-time-code`. Separate boxes for a code are proposed in [0104](docs/decisions/0104-a-one-time-code-in-separate-boxes.md), not built (#375).
- The blocks guide says a block writes what it is handed as text, and what to watch for round a chart library (#375).
- `find` leads to `stack` for a chat bubble, to `row` for a divider with words, and to `rich-text` for a link among words (#375).

- Rules on a field: `text-field` takes `minlength`, `maxlength` and `digits`, and the words `invalid` for what a person is told ([0105](docs/decisions/0105-rules-on-a-field-are-settings-the-browser-checks.md), proposed, [guide](docs/using-in-a-site.md#rules-on-a-field), #375).
- A picture from content or a call's answer may be a path on this site, such as `/assets/product-1.webp`, with no host listed. IR832 is retired ([0101](docs/decisions/0101-small-display-parts.md), proposed, #375).
- A bind or a word inside a written-out setting, such as a picture built field by field, is refused (IR105) with how to hand it on whole. It used to be accepted by an open shape and draw nothing (#375).
- Picking a radio in a `menu` closes it, as any choice does. `keepopen: true` keeps it open; a checkbox always does (#375).
- `columns` in a `bar` takes the line, so buttons in a row inside it are no longer drawn with no width (#375).
- A side column (`look: side` or `rail`) beside wide content in a row keeps its width (#375).
- `layer` takes `stretch: true`: what is in its top or bottom slot takes the whole width, as a caption bar does (#375).
- `text` takes `keeplines: true` with `clamp`: it keeps room for that many lines, so cards in a row line up (#375).
- The padding of a `bar` may change by screen, such as `"2 lg:4"` (#375).
- Short dates and times: a `date` kind of formatter, and the formatters `date` ("25 Dec 2026"), `day-month` ("Dec 25") and `time` ("3:40 PM"). "2 hours ago" is `relative-time`, as before (#375).
- `inline-code` takes a `weight`, `divider` takes `line: dashed`, and the helper `page-range` gives the first and last record of a page, for a line such as "11-20 of 95" (#375).
- The brand setting `--tip-width-max` sets how wide a tooltip's note grows before it wraps. It falls back to `--overlay-width-max`, as before (#375).
- `row` takes `overlap`, a space step: small pictures partly over each other on one line ([0101](docs/decisions/0101-small-display-parts.md), proposed, #375).
- `find` leads to `layer` for a badge on a picture and to `image` for a swatch, a flag or a logo in its own colours (#375).
- `switch` takes `labelunseen`: the label is read out and not drawn, as for a switch in a row of a table (#375).
- The brand setting `--required-mark` marks the label of a required field with an asterisk (`asterisk` or `asterisk-danger`, IR532). A screen reader does not read it. `field-label` takes `required` (#375).
- `select` and the `listbox-select` recipe take `labelplace: inside`, as `text-field` does: the label rests in the box and is raised once there is a choice. `stack` has the looks `label-resting` and `label-raised` (#375).
- `text-field` has `start` and `end` slots, inside its box: a search icon, a unit, or a button such as one that shows a password (#375).
- The `page-window` helper and `pagination-pages` take `run`, 4 or 5: how many pages an end shows. With 4 the first pages are 1 2 3 4, a gap and the last (#375).
- `register` adds a brand: a new name in `brands`, sent with every setting the default brand sets. It is listed in `inregister.json`. The door adds up to 64 brands (#375).
- Optional brand settings give one part a look of its own, each falling back to what drew it before: `--table-head-padding-block`, `--tab-selected-surface`, `--radius-button`, `--table-head-surface`, `--card-line` and `--card-hover-surface` ([guide](docs/brands.md#one-part-with-a-look-of-its-own), #375).
- The `wash` scale has `success` and `warning`, for a tinted status label (`--wash-success`, `--wash-warning`, each with `-text`, #375).
- `serve` takes `--files <folder>`, so fonts and pictures are written where the site serves them (#375).
- The release exports `defineBlocks()`, which defines every loaded block as an element (#375).
- The MCP prompt `migrate-screen`: the steps to move one file of a migrated site into the definition ([0099](docs/decisions/0099-migration-connects-the-brand-first.md), proposed, #375). `migrate-finding` is as it was.
- The `dialog` recipe says how to open it from a button.
- `followBrand(url, { onBrand })` follows a registry's brand and nothing else ([guide](docs/using-in-a-site.md#following-only-the-brand), #375).
- `register` takes `recipes` by name, each optionally under another name, at most 100 a change (#375).
- The brand connection: `migrate` has a site's own design settings come from the brand, so its old screens follow it ([0099](docs/decisions/0099-migration-connects-the-brand-first.md), proposed, #375).
- The release has an entry `@inregister/release/mui`, which lays the brand's changes over a site's own MUI theme (#375).
- The check refuses a `--site-*-hsl` setting that is not three HSL parts (IR531, #375).
- `migrate --registry <address>` has the site follow that registry's brand (#375).
- The check refuses a call with no `returns` (IR674), and warns when `contract/backend.json` says `"returns": {}` for an operation a call uses (IR675).
- `stack` takes `height: screen`: it is at least as tall as the screen, for a column on a plain page or each of two halves side by side. A spacer that fills then centres what it holds (#375).
- `spread` and `align` on a row, and `align` on a stack, text and heading, may differ by screen size: `"center lg:start"` ([0102](docs/decisions/0102-places-and-room-that-differ-by-width-and-side.md), proposed).
- `card`, `stack`, `row` and `region` take `paddingstart` and `paddingend`, a space step for the room above only or below only.
- `find col-span` leads to `columns`: `proportions: "2:1"` with `split` is a wide part beside a narrow one.
- A row in the item that takes the room left in a row, or in a container, keeps following its own width.
- A node may say `screens`, such as `lg` or `max-lg`, and is shown at those widths only. At others it is out of reach of the keyboard and screen readers too ([0100](docs/decisions/0100-a-node-may-be-shown-at-some-screen-widths.md), proposed, #375). The check refuses anything else (IR185).
- The brand setting `--table-cell-padding-block`: the room above and below a table's cells, so the head keeps the brand's `--table-head-padding-block`. A table given only `paddinginline` keeps that head room too (#375).
- The brand setting `--icon-frame-size`: how large the frame of a framed `icon` is, 3rem until a brand says (#375).
- `link` takes `iconalone` for the icon alone with its words as its name, and `badgecount` with `badgelabel` for a count at its end, as `button` has (#375).
- `link` takes `currenticon`: the icon it draws while it is the current one, such as the filled form of its symbol (#375).
- `columns` `proportions` takes the splits of a twelve column grid (`3:9` to `9:3`) and of seven (`3:4`, `4:3`). The seven of twelve are true spans, which hold the gaps inside them at any gap; `2:1` and the others share the room less the one gap, as before (#375).
- `disclosure` takes `icon`, drawn before its words. Which way its arrow points, closed and open, is the brand's `--disclosure-arrow-turn` and `--disclosure-arrow-open-turn`, such as `-90deg` and `0deg` for right and then down (#375).
- A stack with the `side` or `rail` look takes `edge: none`, for no line down its end (#375).
- `link` takes `badgeplace: words`, to set its `badgecount` right after the words instead of at the end of the line (#375).
- `--nav-current-weight`: the weight of the current item of a side navigation, semibold unless a brand says otherwise (#375).
- The definition format guide says how two parts change order by screen: each order written once, with `screens`. There is no order setting, since what is read would come apart from what is seen (WCAG 1.3.2, 2.4.3) (#375).

### Changed

- The `form` atom says it checks its fields before it sends, and `find` answers "form validation" with it. The blocks guide shows one Save button in place of two swapped by `when` (#375).
- The check refuses two fields of one page or composition with the same `field`, when both are always drawn (IR186, #375). The page had two controls with one id, so a label or a radio reached the wrong one.
- IR105 on a composition says when the setting belongs to one of its parts, and how to write it (`trigger.icon`, or `reach` in the long form). IR401 to IR403 say a part's look is set on the use, so no copy is needed. The `menu` and `popover` recipes say so too (#375).
- **`returns` is required on every call** in `contract/calls.json` (IR674). A call without it was accepted, and then failed in the browser. Write `"returns": {}` where the shape is not known.
- The `avatar` and `button` cards and the blocks guide say how a picture is a button, and `find avatar-button` leads there (#375).
- A stack with `"look": "rail"` is only as wide as what it holds while every link in it has `iconalone`, as a narrow bar of icons is. Before, only a hidden part narrowed it. A rail with words in a link, or with no link, is the sidebar width as before (#375).
- `find` leads a search button of a set width to `button`: one that opens a box, given `maxwidth`, is that wide, and the brand sets each step, such as `--max-width-regular: 16rem` for 256px. Nothing new was needed (#375).

### Fixed

- A label resting on a field's edge paints only behind its words below the edge, in the field's own surface, so a card of another colour shows above it (`text-field`, `select`, `label-raised`, #375).
- A see-through button fill is measured only in a dark area that a button of its emphasis can be inside, by any slot or composition (IR528). A button placed there later is refused then (#375).
- An icon set with an icon that cannot be read is refused by that icon's name and its fault (IR809), and by nothing that calls the set unregistered (#375).
- A command's report read through a pipe is whole, its last line included, whatever its length: the release's `cli.mjs`, `@inregisterai/scan` and `@inregisterai/migrate` (#375).
- A followed brand shows on a page however its brand stylesheet is loaded: linked, imported or bundled, with its settings in the `inregister` layer or in none. A custom property the site's own CSS sets over the stylesheet stays the site's ([guide](docs/using-in-a-site.md#following-only-the-brand), #375).
- A list or object handed to a site's own atom stays one, set before or after the element is defined, and is cleared when the page's value goes, such as at sign-out (#375).
- `web/registered.ts` and the runtime import on a server with no DOM (#375).
- `serve --out` writes what `generate` does: when it starts, and after files change by hand (#375).
- A card's setting may be called `items`, `enum`, `required` or `properties` (#375).
- `generate` names the classes of a site's own atom that the release has no rule for (#375).
- The door's refusal of a coded atom says the steps that work, and the second-copy message names a stale build cache (#375).
- A link keeps `aria-current` right when the address moves without it being drawn again, as in a shell drawn once (#375).
- A button in a `row` with `look: segments` is drawn, joined like a toggle button, where it was hidden (#375).
- IR179 no longer warns about two spacers that are never shown at the same width (#375).
- The refusal for closing a parent's drawer from a child composition (IR304) says to raise an event and close it where the child is placed, and `find` and the docs say the same (#375).
- A link inside a drawer or a dialog goes where it says. Closing the drawer no longer steps back over the link's move, a link closes the drawer or menu it is in, and Back then returns one page (#375).
- A part shown by `when` or `each` that goes while it holds focus no longer stops the page with a `removeChild` error, and the rest of the press runs. Focus moves to what comes next, or else what came before, not to the top of the page (#375).
- An alert, and an icon or card with a tone, draws success and warning in `--color-success` and `--color-warning`, where it drew the action and ink colours. An icon and an avatar keep their size in a narrow row, where they were squeezed (#375).
- IR114 says to use `outside-link` for an address the site serves with no page in the definition, and `find` leads there (#375).
- An action never stops in silence. A failed, refused or unknown one is said on the console, and an `invalid` outcome names the `field`. A value the action's `args` give, such as an empty string, is sent even when a field of that name on the page is empty (#375).
- `web/jsx.d.ts` no longer hides a site's own elements on the types of React 17 and 18 before 18.2.7, where `component="div"` on another library failed the type check (#375).
- The check keeps the shape of the rows through `grid-rows` with `"part": "rows"`, and reads `keys` as words (#375).
- The generated `contract/client.ts` compiles for a site whose `lib` is ES2020 (#375).
- The MCP prompt `migrate-screen` no longer needs `parts`: the work list holds them (#375).
- A refused icon name is answered with real names by what it meant, and `find` over MCP lists icon names for a word such as `trash` or `more` (#375).
- The check refuses a field that a slice, an action or a call does not have, and names the right one, such as `initial` for `start` (IR676). Before, it was dropped without a word (#375).
- The generated `contract/client.ts` trips fewer style rules of a site's linter (#375).
- A search over MCP is at most 500 characters, and a very long search or icon name costs little (#375).
- A shape with a field called `type` beside other fields is read as fields, so a helper that takes `type` is no longer said to take nothing (#375).
- A migration draft writes `"returns": {}` on each call, so the client no longer throws on the first answer.
- A table gives a button and the panel it places beside it one cell, so a menu in a row no longer moves the cells that follow. A window over the page is no cell either; a table that had a header for such an empty column should drop it (#375).
- A window opened from an item of a menu gives focus back to the menu's button when it closes, or to the nearest thing still there, and no longer leaves it on the page (WCAG 2.4.3, #375).
- A text field with its label inside raises the label when the page gives it a value, on the first draw and on a server too, and no longer draws the label over the words (#375).
- The refusal of an icon name from data (IR806) says what to do instead, and the definition format shows it under "An icon picked by data" (#375).
- `find` and `get` say a text field raises change only on leaving it or on Enter, and that filtering as a person types needs `live-value`. `find` gives the text field for a search box (#375).
- A link that covers its card and nudges (`cover` with `cardhover: nudge`) no longer shrinks its cover to itself on hover, so the whole card can still be pressed (#375).
- A `spacer` that fills, placed straight in the list of a page with the full frame, takes the room left of the screen's height. Two share it, so what is between them sits in the middle (#375).
- A `row` in a card that sits in a row or a centred stack no longer wraps its words one letter at a time. `fit` is not needed for that (#375).
- A `stack` with `look: side` and `height: stays` is the height of the window; the side look's own height won (#375).
- A `bar` in the column beside a `stack` with `height: stays` no longer pushes that stack down by the bar's height (#375).
- A `stack` with `look: side` or `rail` is the brand's sidebar width when a column inside a `row` holds it; it was as narrow as its words (#375).
- An `avatar` is as tall as its picture; a line's room under it made a 40px picture about 47px tall (#375).
- A `stack` with `height: screen` that holds a `spacer` is hidden at the widths its `screens` leave out (#375).
- A `list`'s own `gap` holds in a side navigation (`region` with `look: side`); it was always 0 (#375).
- A `card` in a `bar` that holds a `row` is as wide as what it holds; it shrank to its padding (#375).
- Faster: the rows a long table brings back are made with less work (#362, #375).
- A setting changed after the first draw draws as it would from the start, now tried for every atom and every choice, yes or no and scale setting. `columns` no longer keeps a style of its `proportions` once they are taken off (#375).

## 0.15.0 - 2026-12-25

### Added

- The `api-graphql` recipe takes `useGet`, so a content service can be read by GraphQL with a site's own token, through the site's own gateway (#90).
- **A call may stay live** ([0098](docs/decisions/0098-a-call-may-stay-live.md), proposed, #378). Give `createContractLayer` a stream by call name in `live`, such as a GraphQL subscription. Your tool holds the connection, and its answers go into the one cache. `api-graphql` and `api-apollo` have a `live.ts` for it.
- `find` gives `api-query-functions` for Contentful, with how to register a content service's own kit.

### Fixed

- An answer that was on its way when its call was made out of date, and that no one was showing when it came, is asked for again when next shown.

## 0.14.0 - 2026-12-24

### Upgrading from 0.13

- Run `generate` again, so the client and the gateway's contract are the new ones.
- A call's path takes no `.` or `..` step, encoded or with a `;` parameter. An id that would make one is refused.
- A success with no body is now `{}`. An action whose call `returns` more than that fails and sets nothing.

### Added

- **Any way of calling a backend registers into the contract as a connector** ([0096](docs/decisions/0096-ways-to-call-an-api-are-recipes-that-register-into-the-contract.md), proposed, #237). Give `createClient` a `connector` for your own backend, or `connectors` by API name. An API whose token a gateway adds takes its connector on your own gateway, which hands it a `send`. The contract keeps the names, the shapes and the one cache.
- **A call may name only its API and whether it reads**, such as a GraphQL one: `"backend": { "api": "shop", "reads": true }` (IR673).
- **Nine API recipes**: axios, TanStack Query and SWR, Redux, RTK Query, GraphQL, Apollo, Laravel, Vue and Pinia, and WordPress. One shared test proves each. See [recipes](docs/recipes.md#api-and-sign-in-recipes).
- **Two sign-in recipes for the gateway**: OpenID Connect (Microsoft 365, Google, Okta, Auth0, Keycloak) and SAML 2.0 (Shibboleth). They are tested against stand-in providers, not real ones.
- **`limitCallers`**, exported by the gateway, gives a sign-in route the same limit per caller as the gateway's own.
- **`find` and `get` serve API and sign-in recipes** over MCP. The registry reads them as text and never runs them.
- **The runtime on npm** as `@inregisterai/release`, installed as `@inregister/release`. See [from npm](docs/using-in-a-site.md#from-npm). A release carries each recipe's code.

### Changed

- **A read is stopped when nobody can use its answer**: past its `wait`, when the visitor changes, or when the cache lets it go. A listener leaving stops nothing, since the answer is shared.
- A call on its way ends with its session: once the visitor signs out, the gateway sends nothing more for it.

### Fixed

- A text field keeps a value set before its input is drawn, as React sets it on the first draw.
- The gateway's generated contract type-checks in a TypeScript site.

## 0.13.1 - 2026-12-24

### Fixed

- **A bare card no longer clips what it holds** (#373). With `padding: 0`, a card clips to `--radius-card`. A `bare` card has no edge or surface, so nobody could see those corners, and a large radius cut the first letters of words at its edge. A `shadow` step, `react: "lift"`, a tone or `picked` keeps the clip, as every other card does. **What you may see:** a picture flush in a bare card keeps its own corners. Give it `round` if it was leaning on the card's.

## 0.13.0 - 2026-12-23

### Changed: what an existing site will see

- **The steps after an action run only when it worked** ([0093](docs/decisions/0093-buttons-that-share-a-save-are-held-together.md), #370). An event written as `["team.save", { "close": "edit" }]` now stays open after a save that failed. Before, it closed. A raise still holds nothing up. **A React site hands back what `layer.run` answers from `onAction`**, or the later steps still run after a failure.
- **A control whose save did not work shows the page's data again** (0093, #370): `toggle-button`, `switch`, `checkbox`, `select`, `slider`, `radio` with its whole set, and a list with `pick-option`. Before, a star stayed lit, and a select kept the new choice, after a save that failed. One tied to a local value, or with no action, stays as pressed.
- With no contract layer, a promise from `onAction` that throws no longer reaches the console as an unhandled error from a switch, a checkbox or a field, as it already did not from a button. Log it where the call is made.
- **Words in a `row` with `align` are lined up as they would be anywhere else** (#369). Chrome read the setting as an old one of HTML, and centred or end-aligned the words inside each item. For centred words, use `align` on `text` or `stack`.
- **A `field-label` is as tall as its own words** (#369). A small one stood about 3px taller than the same words in `text`, and what is under it moves up by that much. Its `align` now works.

### Added

- **Buttons that share one save are held together** ([0093](docs/decisions/0093-buttons-that-share-a-save-are-held-together.md), #370). The `hold-together` behaviour, on the `row` or `stack` round them: while one saves, the others take no press and keep their place, and all are let go when the save ends, worked or failed. **IR158** refuses it round fewer than two buttons, round a whole list, or with a control inside that saves and cannot be held.
- **Looks for `outside-link`** (#369). `gap` is the room between the words and their symbol, `align: "start"` sets words that wrap at the start, `tone` colours the words, and `density` makes the button look as tall as a `button` at that step.
- **A link as short as its words** (#369), `reach: "words"` on `link` and `outside-link`, as a text button has. A long table then keeps its row height. It may be under 24px, which the WCAG gate allows only where no other target is too near. `outside-link` also takes `leading`, as `link` does.
- **A colour for the line under a link** (#369), `--link-line-colour`. It is the colour of the words unless a brand says another, and it must be seen at 3 to 1 on every surface words are read on (IR505).
- **`push: "last-end"` on `row`** (#369) sets the last item at the end of its line, with no line of its own.
- **`emphasis: "raised"` on `card`** (#369), the raised surface with no edge, shadow or corners, such as a bar across the top of a page.
- **A button or a menu named by a label above it** ([0095](docs/decisions/0095-a-button-named-by-a-label-and-three-more-small-looks.md), #369). Give it `field` and a `field-label` with the same `for`: the button shows only its value, and a screen reader says the label and then the value. IR118 refuses one with no label.
- **Three brand settings for controls** (#369). `--toggle-surface` is the resting fill of a toggle button, held readable. `--chosen-weight` is the weight of the words of a chosen control. `--reason-place` puts the reason of a disabled button `beside` it where there is room, or `below` it as now (IR529).

### Fixed

- **A button keeps its own `density` inside a `row` with none** (#369). The row could take the step's height off it, depending on which was drawn first.
- **A step between two others works per screen** (#369), such as `"2-5 md:3"`. The check took it and nothing was drawn.
- **An empty `field-error` draws nothing** (#369). It drew its symbol, and took a line's height, with nothing to say.

## 0.12.0 - 2026-12-23

**Move a site to 0.12.0 before its registry takes its first helper of its own** ([0084](docs/decisions/0084-a-sites-own-helper-is-steps-not-code.md)). An older release cannot draw a page that uses one. The registry says so when it takes the first.

### Added

- **A helper of your own** ([0084](docs/decisions/0084-a-sites-own-helper-is-steps-not-code.md), #335). A name for steps made of the product's helpers, in `helpers.json` or sent with `register` in `helpers`. No code: the door runs its worked cases, holds it to limits, and a site following live gets it with no redeploy. `find` and `get` now give helpers too, the site's own first. New refusals: IR322 to IR327. **Move a site to this release before its registry takes its first one:** an older release cannot run it, and a page that uses it will not draw. See [a helper of your own](docs/definition-format.md#a-helper-of-your-own).
- **`contains`, and helpers that compare groups, stay quick on odd data** (#335). Ten thousand small groups against one of 100,000 fields took 15 seconds, and a very long search in long words took 6. Both now take a small part of a second.
- **IR184** refuses a card with no purpose in words, or a part nothing could read. One such card made `find` fail for everyone, and it now gets past a bad card already on disk.
- **IR661 reads the name of a field too.** A helper told to read a field whose name is made while the page runs counts as a secret on its way to an address. Type the name in. So does a group with a secret field, compared whole with another.
- **A step marker** ([0087](docs/decisions/0087-a-step-marker-is-a-list-look-and-slides-move-only-when-asked.md), #341). `list` takes `look: "steps"`, holding buttons only (IR183), and `button` takes `done` and `donelabel`. The `step-marker` recipe is pressable numbered steps with lines between them, a check for a done step and `aria-current="step"`.
- **Carousel motion** (#341). A `slides` behaviour and a `carousel` recipe: previous, next, a swipe, a slide between panels, and a timed move that is off until a person presses play. It waits under the pointer and focus, and nothing moves for a person who asked for less motion. A `playing` that nothing can turn off is refused (IR153), and so is a previous, next or play part that is not a button (IR151). The same holds for the parts `fold-when-narrow`, `pick-option`, `menu-role` and `dialog-role` wait to be pressed.
- **Experimental: a site may be fixed at build time** ([0089](docs/decisions/0089-a-site-may-be-fixed-at-build-time.md), #365). With `fixedAtBuild` in `inregister.json`, `generate` writes the cards and stylesheet rules the site's pages reach. It is off unless asked for, and refused on a site that follows a registry live, which stays the normal way, by `generate` and by `inregister draw --follow`. It stops brand and word changes too, though it trims neither. It may change or go.
- **A section filled with the action colour** ([0090](docs/decisions/0090-a-section-filled-with-the-action-colour.md), #340). `"wash": "action"` on a `stack`, and what is in it takes the colour that reads on the fill. `--wash-action` and `--wash-action-text` set the pair, and the check holds it at 4.5. A badge, a tag and a button take the step too.
- **A calendar and a range of dates** ([0086](docs/decisions/0086-a-calendar-is-one-coded-grid-and-two-recipes.md), #341). Two recipes, `calendar` and `date-range`, over one new atom, `day-grid`. By keyboard, touch and at 320px, in the page's language, with least and greatest dates and days that cannot be picked, each with a reason. A form sends plain dates. For one date, `date-field` is still the first choice, and `find` says so.
- **`day-refusal`,** a helper that says why a typed day cannot be picked, from the same list the calendar reads.
- **The format `changing`,** for a setting a person changes by using the block. Typed in, or bound to a value nothing on the card or page sets, it is refused (IR181). A block that takes it as a setting hands the rule on to whoever gives it.
- `date-time` takes `show: "month"`, the month and its year. `focus-restore` takes `to`, the part that takes focus as a panel opens.
- **IR528** refuses a button tone that cannot be read on the button's own fill, and a see-through button fill that leaves words unreadable inside an inverse panel or a stack filled with the action colour.
- **Pages drawn for a site whose server is not JavaScript** ([0085](docs/decisions/0085-a-site-in-any-language-asks-the-one-renderer-beside-it.md), #342). `inregister draw` runs beside the site and answers a page's HTML, with its data in it, to a server in any language. It is `renderPageToHtml`'s own HTML, so the browser adopts it. It follows the registry, so an accepted change is in the next page with no new build. It answers its own machine only, needs a key, and keeps and logs nothing it is given. The [guide](docs/server-rendering.md) has a client in PHP.
- **A badge named apart from its letters** (#368). `badge` takes a `spokenlabel` word, said by a screen reader in place of the letters. A badge of one letter without it is refused (IR225).
- **`leading` on `link`** (#368), a step of the leading scale, also per screen, as `text` has it, so a wrapped address stands as tall as the words round it. With no step a link now reads the brand's `--body-leading`, as `text` does.
- **A card skipped while off screen** ([0083](docs/decisions/0083-marks-in-a-long-list.md), #368). The `skip-offscreen` behaviour, on the cards of a long list, sets `content-visibility: auto` once a card has been drawn and keeps its height, so the page's height does not move. Print draws every card. It is off unless a composition names it, and only a framed card takes it (IR157).
- **A toggle button waits for its own save** (#368). While the action its `change` runs is under way, it takes no second press, and after the brand's short wait says `aria-busy` and `aria-disabled`, with focus kept and nothing drawn differently. A button already did this, with a spinner. No setting is needed, and `disabled` with a `reason` stays for a control that cannot be used.
- **A star and a thumbs-down can be drawn** ([0083](docs/decisions/0083-marks-in-a-long-list.md), #368). `toggle-button` takes `iconsize`, `icontone` (the symbol not pressed), `pressedtone` (pressed) and `pressedwash` (the pressed fill). The icon scale gains `tiny` (`--icon-size-tiny`, 14px), both icon sets gain `thumbs-down-filled`, and the new brand setting `--toggle-hover-tint` fills a toggle button lightly under a pointer. Nothing changes until it is asked for.
- **A panel closes when focus leaves it** (#368). A popover, menu, select, navigation panel or date range no longer stays over the page after Tab has moved past it, and focus stays where it went.
- **A toggle button reads in a dark area** (#368). With `wash: "clear"`, its words, and a symbol in a data or disabled tone, take the area's words colour in an inverse panel, a band and a stack filled with the action colour.
- **A clear wash clears a pressed filled mark** (#368). With `mark: "filled"`, `wash` and `outline: "none"` now hold while pressed too. Before, the chosen fill was drawn over them.
- **A button inside a composition waits for its save** (#368). When a composition raises an event and the page ties it to an action, the run comes back to the button, toggle button or form that was pressed, through any depth of compositions. It is held and takes no second press. Before, it did not wait. An event no one ties to an action waits for nothing, as before.
- **A small toggle button with an icon alone** (#368). With `iconalone` at the compact density, or with a `tap` step, it is a square of that height, down to 24px where the brand asks for it.
- **A pressed state shown by a filled symbol** ([0083](docs/decisions/0083-marks-in-a-long-list.md), #368). `toggle-button` takes `icon`, and `mark: "filled"` draws that symbol's filled form while pressed, such as a filled star. With `wash: "clear"` there is no fill, and the filled symbol takes the brand's `--chosen-line`, or `--pick-line`. Both icon sets gain `star-filled`; a set of your own names a filled form with `-filled` on the end. The check refuses a use where only colour would change: `mark: "none"` with a `wash` (IR136), or a filled symbol drawn the same as the outlined one (IR833). A brand whose set has no filled form is refused (IR803).
- **A list its API searches, sorts and pages** ([0088](docs/decisions/0088-a-call-may-follow-shared-state.md), #366, [guide](docs/paged-lists.md)). A page's call input may bind shared state (`"page": "@state.books.page"`), and the call is asked again as it changes. The `paged-list` recipe comes with its wiring, and `get` now gives every card a recipe is made with. Behaviours `mark-busy`, `within-count` and `hold-place`; `@address.<name>` for page links; `pageInputs` for a server.
- IR664 to IR669 refuse a list with a piece left out.
- **Every recipe is taken as `get` gives it.** `date-range`, `page-shell` and `paged-list` left out a card they are made with. A variant set's recipe was refused for its other names, and on a release for looks its atoms already seemed to have: a release's atoms no longer carry the sample site's looks. IR101 now names the recipe that gives a missing block, and says to `get` it.

### Changed

- **The registry refuses a part of a change it does not know** (IR900, #335), inside `edits`, `remove`, `assets` and each asset too. It used to say "accepted", raise the version and write nothing. So is a change that would write nothing, and taking out a name that is not there.
- **What a change costs at the registry.** A change of 1,600 cards took over two minutes to check, and now takes a second or two. One change holds at most 2,000 cards, edits and removals and 8 MB, and a change with more than 10,000 problems is refused in one sentence (IR900). Both say to send it in parts.
- **A page that takes too long to draw** ends its own process and fails alone. The pages waiting are drawn in a new one.
- `carousel` and `slideshow` are no longer other names of the left-out `auto-playing-carousel`.
- `find` answers more of a person's words first: a call to action or filled section is `stack`, a star, favourite or bookmark is `toggle-button`, and a stepper is the `step-marker` recipe or `list`. `stepper` is no longer another name of `number-field`.
- IR803 for a filled form a set lacks asks for that symbol filled, not another symbol.
- A button that turns a value over with `not` now counts as a way to set it back to false (IR153).
- **Buttons are ringed in a dark area** ([0091](docs/decisions/0091-a-dark-area-keeps-what-is-drawn-in-it-readable.md), #350). In an inverse panel, a band or a stack filled with the action colour, every button with a fill or an edge is ringed in the area's words, as thick as `--rule-width`. This is a visible change on existing sites. A block of your own that swaps colours sets `--ir-area-ring` and `--ir-area-words` ([guide](docs/brands.md#a-dark-area)).
- **A card, or any part of a change, that nests over 100 deep is refused** (IR182, #342), at the door, by the check, `generate` and `format`. One deep enough used to stop the service. A site keeps its last good definition when one like it arrives, or one with a part of the wrong kind.

### Fixed

- **A name every object has, such as `constructor`, is a name nobody gave** (#335), in the check, the registry and the page. Sixteen helpers threw while a page was drawn when a backend's answer had a field called `toString`; a bind to `props.constructor` passed the check.
- **A secret field read by name through a helper cannot reach the address** (IR661, #335), such as `{ "@local.form": "at", "key": "token" }`. The check now looks at the field a helper is told to read.
- **Long lists are quick in `kept`, `dropped`, `added`, `ordered`, `holds-all` and `holds-part`** (#335). Ten thousand items against ten thousand took one to six seconds, and now take a few thousandths.
- **`get` gives everything `find` names.** A behaviour, a formatter or a name left out on purpose used to answer that there is no such entry. Each now comes with its card and, for the first two, one use. `find` names formatters too.
- **A button with a tone can be read in an inverse panel and in a band** (#350). A second, quiet or text button keeps its own fill there, so its tone is now the page's, not the dark area's light words.
- **A button's shape is seen in an inverse panel and in a band** (#350). Every button with a fill or an edge is ringed there in the area's words, as thick as `--rule-width`. This changes how those buttons look in dark areas on existing sites. A block of your own that swaps colours sets `--ir-area-ring` to get the same ([guide](docs/brands.md#a-dark-area)).
- A `date-field` whose value the page holds as it changes keeps the parts still typed when one part is cleared (#341).
- **Success and warning words, and the filled part of a meter, a progress bar and a spinner, can be seen in a dark area** (#350).
- **Text the registry was given can no longer start a new line in its log** (#342).
- **A page that cannot be sent to the drawing process leaves no timer behind** (#342).
- **The drawing process stops when its service is ended in the middle of a page** (#342).
- **A page with a coded atom that asks `CSS.supports` is drawn on a server** (#342). It failed with `CSS is not defined`, so the registry answered 404 for that page at `/pages/<name>`.
- A button held while its action runs keeps saying `aria-disabled` when it is drawn again in the meantime.
- A table a server drew is taken over with its rows, so a later change of rows no longer leaves empty ones beside the new.
- An action that makes a failed call out of date asks it again at once.
- When a signed-in visitor leaves, the public parts of a page stay while they are asked for again. `prime` does not take a visitor's answer.
- When a signed-in visitor leaves or changes, the cache forgets every answer asked with any input, such as one a `useQuery` of your own asked with their value. Public answers asked with no input stay ([0092](docs/decisions/0092-the-check-follows-a-visitors-value-and-the-page-goes-by-the-mark.md)).
- A signed-in person's own list can be written with the `paged-list` recipe as two slices: what is pressed in the address, what is typed in a marked slice. See the [guide](docs/paged-lists.md#a-signed-in-persons-own-list).
- A setting that holds an address says so on its card (`"format": "address"`), and a secret put in one, or joined to a path, is refused (IR661).
- The check follows where values go in far less time. A change with too much to follow is refused (IR672).
- IR670 follows what is typed through every event of a typed field, and through a call asked with words typed on a signed-in page. IR661 also covers a link put together with a path or query from a visitor's value or from words typed privately.
- A visitor who leaves takes the page's typed words with them on a page drawn with `drawPage` too, and from every query handle a site's own code holds.
- A composition that raises an event is heard once, from its raise, not also from the block inside it.
- A composition's event may share a name with one of the browser's, such as `search` or `change`: the page now hears only what a block or behaviour raised. Before, the field inside could also run the page's action, with no values.
- A page drawn inside React keeps its rows while the next answer loads, with the new `usePageData` hook.

### Upgrading from 0.11

- Run `generate` again, and ship the runtime and the stylesheet together.
- **Two things look different.** A button in a dark area has a thin ring in the area's words colour, just inside its edge (0091). It shows on a button with another fill, and a link takes the brand's `--body-leading`, as text does. Look at your dark areas and long links once.
- A `toggle-button` with `iconalone` at the compact density, or with a `tap` step, is now square and narrower than before.
- `--pick-line` is now held to 3 to 1 on `--color-raised` and `--color-overlay` as well. If IR505 names it there, change one of the two colours.
- A badge of one letter needs a `spokenlabel` (IR225).
- A `toggle-button` with `mark: "none"` and a `wash` is refused (IR136). Keep the tick, or give it an `icon` and `mark: "filled"`.
- A slice that can be given a visitor's value must say `"visitor": true` (IR670). It is an error, and the fix it prints is the line to add. A marked slice is emptied when the visitor leaves, and may not have an `address`. So is any slice that words typed on a page that needs them signed in, or for their call, can reach. A mark with no visitor's session to sign out of is refused (IR671).
- A part that `fold-when-narrow`, `pick-option`, `menu-role` or `dialog-role` waits to be pressed must be a button (IR151). Put the handle on a `button`.

## 0.11.0 - 2026-12-23

### Added

- **Wide tables of records** ([0078](docs/decisions/0078-a-long-table-keeps-its-heads-tints-rows-and-gives-cells-room-by-side.md), [0081](docs/decisions/0081-the-page-may-scroll-for-a-wide-table-from-48rem.md), #354, #357). Column heads that stay in view (`stickyheads`), in the table's own box or, with `pagescroll`, as the page scrolls. Tinted rows (`rowtones`), a hover look (`rowhover`), and cell room by side (`paddinginline`, `paddingblock`). A plain table can say its sort (`sortcolumn`, `direction`) and name a column other than the first to head each row (`rowheadercolumn`; `rowheader` stays for the first).
- **Dense screens** ([0079](docs/decisions/0079-the-looks-of-a-dense-screen.md), #355). Space steps `1-5`, `2-5`, `3-5` and `4-5`, control widths `tiny` and `short`, a gap for each direction (`gapinline`, `gapblock`), a `row` placeholder with `--placeholder-height`, `face` on fields, struck words with a label for a screen reader, and a dashed badge. `read-number` reads a money sign with `currency`.
- **Compact controls** (#356). A count on a button, menu or popover (`badgecount`, `badgelabel`). Settings for a compact toggle button, still easy to press. A card may be an `article` or a named `status`, and `emphasis: "bare"` takes its frame off.
- **Field groups with no frame (`look: "bare"`), unseen text field labels,** and a placeholder and room for number fields (#357).
- **Words under 12px, by choice** ([0082](docs/decisions/0082-a-site-may-choose-words-under-12px.md), #358). A site names its least size and a reason with `smallWords` in `inregister.json`, and each use is an accessibility warning (IR526). Without it, IR512 is still an error. A scale's own steps may be placed with `before`.
- **Colours of a chosen control** (#360). `--chosen-surface`, `--chosen-text` and `--chosen-line` colour a pressed toggle button, the chosen segment of a row and a picked card. Unset, each draws as before.
- **`term-list` can put each name above its value** (`nameplace: "above"`, #360).
- **A named section of a page** (`region` with `kind: "section"`, #361), such as a panel of filters a button opens with `disclose`. It needs a `label` (IR136), since a section with no name is no landmark.
- **Near copies of one brand are said from the list of brands** (IR241, a warning, #360): four or more with no colour, typeface, icon set or picture of their own.
- **Rich text and lists follow running text** ([0077](docs/decisions/0077-rich-text-lists-and-table-heads-match-running-text.md), #352). Both take `leading`. Rich text links can open a new window, and say so (IR224), and its icons take a size and tone. Lists gain `markertone`, and tables `headlook: "muted"`.

### Changed

- **Every switch keeps a box at least 24px tall** (WCAG 2.5.8, #356). A brand with a shorter switch is drawn differently without setting anything.
- **The atoms' stylesheet no longer slows a large page** ([0076](docs/decisions/0076-the-stylesheet-asks-for-one-mark-above-an-element.md), #351). On a page of 19,000 elements, restyling went from 1,325 ms to 24 ms. `data-ir-no-reset` keeps the reset off another company's content, and a site's own atom no longer loads every atom.
- **`--text-badge`, `--button-size`, `--menu-row-size` and `--disclosure-size` are held to 12px too** (IR512, #358). A small one used to pass when the setting beside it was larger. A `--heading-size` under 17.2px is a warning, since a rank 4 heading then falls under 12px.
- **A short value inside a step written long is refused** (IR321, #356). It used to be kept as those letters.

### Fixed

- **An open menu, popover or list stays by its button on a scrolled page** (#361). On a card, the atoms' stylesheet beat the panel's placement, so it was drawn the scrolled distance away, and focus moving into it could jump the page to the top.
- **A button half out of sight is scrolled into view as its menu, popover or list opens** (#361), without animation. A button in view does not move the page.
- **An icon named on a part of a composition is in the generated set,** such as `"trigger.icon"`, and so is each choice of a setting with a fixed list that ends up as an icon (#361). Where a name cannot be known, IR806 says so.
- **A disabled item no longer stops the arrow keys, Home or End** in a menu or another list (#359).
- `listbox-select` follows a new value from the page, such as a choice changed by the address (#356).
- A new-window link in rich text no longer changes the height of its line, and bold words use `--weight-bold` (#352).
- **Sorting a long table spends less time on styles** ([0076](docs/decisions/0076-the-stylesheet-asks-for-one-mark-above-an-element.md), #364). On 300 rows and 20 columns the style work went from 192 to 138 ms, against 1,564 in 0.10.0. The stylesheet reaches what it reached before. It is 42 KB larger, about 1 KB once compressed.
- **A long table filters and sorts faster** (#362). Rows that go are taken away whole, and each block does less as it is made. On 300 rows and 20 columns, a filter to 60 rows and one typed letter take about a fifth less time.

### Upgrading from 0.10

- Run `generate` again, and ship the runtime and the stylesheet together.
- A Jest test with atoms of your own imports from `@inregister/release/core`.
- If IR505 names `--color-text` on `--pick-surface`, words on a pressed toggle or a picked card cannot be read there. Change one of the two, or set `--chosen-surface` and `--chosen-text`.
- If IR512 now names a badge, button, menu row or disclosure size, make it 12px or more, or allow small words.
- If you added your own space or width steps named `1-5`, `2-5`, `3-5`, `4-5`, `tiny` or `short`, rename them.
- If you registered `listbox-select`, register it again. The old copy keeps a choice that was picked over a new value from the page.
- In a step written long, `{ "action": ..., "args": ... }`, write `{ "$bind": "event.value" }` and not `"@event.value"` (IR321).
- A `--heading-size` under 17.2px is now a warning. A build that allows no warnings needs it at 17.2px or more.
- A size the check cannot read on `--text-badge`, `--button-size`, `--menu-row-size` or `--disclosure-size` is now refused. Write it as a length such as 13px.

## 0.10.0 - 2026-12-22

### Added

- **State kept in the page's address** ([0073](docs/decisions/0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md), #347). A slice names the fields it keeps with `address`, and a page names the slices. A filtered view can be bookmarked, shared, reopened and drawn on a server. A visitor's slice, a name that looks like a secret and a value from a call's answer are never written there. New codes IR658 to IR663. New in `@inregister/web`: `layer.addressChanged()`, the `address` option of `drawPage` and `renderPageToHtml`, `stateForAddress`, `readAddress`, `writeAddress` and `overlayStack().tookPop(event)`.
- **Filter, sort and search a list** ([0074](docs/decisions/0074-filter-sort-and-search-a-list-by-named-tests.md), #346). New helpers `where`, `sorted`, `values` and `read-number`; `count` counts a group's filled fields. An arg may hold binds inside a list or a group. IR320 names a field the items do not have.
- **A variant set may say `as`** ([0070](docs/decisions/0070-a-variant-is-asked-for-within-its-sets-name.md), #338), so two libraries can each have a `default`.
- **The device's own font** ([0071](docs/decisions/0071-a-brand-may-ask-for-the-devices-own-font.md), #339). A brand puts `system-ui`, `ui-serif`, `ui-monospace` or `ui-rounded` first, with no file and no IR816.
- **More button and slider looks** (#340). Button: `dashed`, `padded`, `success` and `warning` emphasis, and `outline: tone`. New optional brand settings: `--button-success-*`, `--button-warning-*`, `--edge-tone`, `--slider-thumb-ring` and `--slider-thumb-ring-width`.
- **A gateway adapter may say a session was just renewed** ([0075](docs/decisions/0075-a-sign-in-that-cannot-tell-says-so.md), #348) with `justRenewed(session)`, so several copies of a site do not sign out a visitor who renews twice at once.

### Changed

- **The shipped variant looks are picked within their library's name** (0070): `shadcn.secondary`, `mui.outlined`. See below.
- **A shipped helper's card must be the product's own** ([0072](docs/decisions/0072-a-shipped-helpers-card-is-the-products-own.md), IR319, #345). A card with the same name that says something else is refused.
- **More helper args are held to their shape** (#345): `with-field`, `toggled` and `added` (IR311) and `plus` (IR309).
- Words drawn in a see-through page colour now give IR509, a warning.

### Fixed

- **A sign-in service that fails no longer signs visitors out** (#348). The gateway answers "cannot tell now", the cookie stays and the page asks again. A sign-out that failed is reported, and `signOut()` rejects.
- **What is on the page belongs to the visitor who is signed in** (#349, 0075). When the visitor changes or signs out, in this tab or another, the page drops what it drew, loaded and was typed for the one before, open dialogs included. A page brought back by the Back button asks again before it shows anything of a visitor's. Kept state is shown only once sign-in is confirmed, and is not erased by a reload. A press made while sign-in is being checked waits, then runs on the kept state.
- **A sign-out holds** (#348, 0075). From the moment it is asked, the gateway never honours that session again, nor one renewed from it, and the page and the other tabs forget the visitor without waiting for the gateway.
- **A table keeps the rows that stay** when its list changes, and a long list is worked out again only when what it reads changed (#346).

### Upgrading from 0.9

- **Variant names.** `bun packages/migrate/src/cli.ts upgrade <definition folder> --write` rewrites them, then run `bun run format <definition folder>`.
- **Helpers.** Copy the release's whole `library/` folder. Take product helpers out of your own `helpers.json`: a copy from an older release may differ and be refused.
- **Fonts.** A registered font named as one of the device's own (IR811) needs another name.
- **A sign-in adapter must give a new session at each sign-in.** One that gives the same session again after a sign-out is refused, and the visitor cannot sign back in until that copy restarts.
- **`layer.visitor.check()`** now takes the visitor off the page when the gateway does not answer, since someone else may have just signed in. A site that only wants to look again calls `check({ routine: true })`.
- **Your own `OverlayStack` or `ContractLayer`** needs the new method. Run `generate` again so the plan carries `address`.

## 0.9.0 - 2026-12-22

### Added

- **Named operations on lists, numbers and groups** ([0069](docs/decisions/0069-a-small-set-of-named-operations-composed-through-args.md), #333). Twelve helpers, `kept`, `dropped`, `added`, `keys`, `count`, `taken`, `total`, `at`, `with-field`, `plus`, `compare` and `not`, composed by nesting binds in args, so a transfer list moves every ticked item and a stepper marks the steps before the current one. A helper card may give the `value` it is passed, refused when it does not fit (IR317), and `keepsShape`. A helper the product does not ship is refused (IR318). The helpers reference is generated.

### For contributors

- **The a11y gate runs on pull requests into main** (#336). A pull request into an integration branch skips it, and the whole gate runs once on that branch's pull request into main and on every push to main.

### Upgrading from 0.8

- **A helper your definition declares itself is refused** (IR318). No platform has code to run it, so a page using it failed when drawn. Use the product's helpers, combining them through args, or ask for a new one in the product. A helper code registry for a site's own helpers is #335.
- **A value a helper cannot take is refused** (IR317). Most often a list of rows set into a list of keys through `toggled`, `moved` or `ordered`, which now give back the shape they were passed. Set the value into a local of the same shape, or pass it through `keys` first.

## 0.8.0 - 2026-12-22

The first entry in this file. It covers what changed since 0.7.0, the release this repository started at. Each line names its pull request or decision record.

### Added

- **Formatters by name in the content layer** ([0067](docs/decisions/0067-formatters-by-name-in-the-content-layer.md), #310). A bind names one with `as`, such as `"@order.total as money"`. Eight kinds, written once on `Intl`: number, money, percent, duration, compact, ordinal, list and relative time. A site registers its own in `formatters.json`, laid over the release's `library/formatters.json`. `drawPage` takes `region` beside `language`. One missing-value word per language, `format.missing`. New check rules IR314 (unknown formatter), IR315 (a wrong card), IR316 (a wrong bind) and IR208 (a needed word missing, only when a bind uses a formatter).
- **Sentences built from formatted parts** (#311). A word's forms are picked by the plural rules, or by the ordinal rules when `count` is shown by an ordinal formatter (IR212). IR209: a word with two blanks or more names the one called `count`.
- **A section rhythm** (#315). The stack atom's `look: sections` takes its room from the new brand settings `--section-gap` and `--section-heading-gap`. IR179 (a warning) names two or more spacers in a row.
- **Text can reserve its line** (#314), so a word that arrives late does not move the page.
- **The button atom draws an icon alone** (#309): `iconframe: square` (the close button's frame) and `iconframe: padded` (the icon button's), and `move: up | down` for the arrow `reorder` listens for. A new optional brand setting, `--symbol-hover-wash`, sets the hover wash (12% by default).
- **`removable-tag`**, a recipe: a tag with a remove button that raises `remove` (#312). The tag atom gains an `end` slot.
- **The select list holds the page** while it is open, as the menu does, with its own setting `--select-hold-page` (#305).
- **Recipes** ([0062](docs/decisions/0062-the-product-ships-atoms-and-recipes.md)). Every composition the product had is a recipe in `recipes/<name>/`, with what it matches in shadcn/ui and MUI and its measured parity (#258, #320). A release copies them into `recipes/`. MCP `find` lists them and `get` gives the card to register.
- **Variants** ([0063](docs/decisions/0063-a-variant-is-a-named-look-for-one-block.md)): a named look for one block, on atoms and on compositions (#267).
- **Behaviours** ([0053](docs/decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) and the behaviour registry. Only atoms are coded; a composition is live, opened by a handle ([0056](docs/decisions/0056-a-composed-window-is-opened-by-its-handle.md)), with keyed outlets ([0057](docs/decisions/0057-keyed-outlets-one-owner-for-a-choice-and-grouped-sidebars.md)) and the overlay stack.
- **A fourth layer, content, language and region** ([0054](docs/decisions/0054-a-fourth-layer-content-language-and-region.md)).
- **The signed-in visitor and the gateway** ([0060](docs/decisions/0060-the-signed-in-visitor-and-the-gateway.md)): a site mounts `packages/gateway`, and every token stays on the server. Projects with owners who sign in ([0058](docs/decisions/0058-a-project-has-owners-who-sign-in.md)).
- **Several parts on one page** ([0051](docs/decisions/0051-several-parts-on-one-page.md)): one shared atoms stylesheet, a second copy refused in development, and parts in their own shadow root.
- **Check rules** for a site's own atoms: IR716 (looks typed into its code) and IR717 (classes no stylesheet makes), both warnings (#318). IR715 refuses every control listed in `alsoMakes`, the product's own atoms included, except the links of `rich-text` ([0068](docs/decisions/0068-no-atom-draws-a-control-it-does-not-keep.md), which replaces 0064; #269, #324).
- Releases say atoms where they ship atoms (#308).

- **`data-grid`**, a recipe built from the table and checkbox atoms and one new behaviour, `grid-cells` (#321). It sorts by column (said in `aria-sort`), selects rows and pages, and raises `sort`, `select` and `page`. `grid-cells` gives a table grid roles, one Tab stop and arrow keys cell by cell, in a new behaviour place, `cells`. The checkbox gains `labelunseen`. New helpers: `grid-rows`, `grid-pages`, `holds`, `holds-all`, `holds-part`, `toggled`, `place-of` and `page-step`.
- **`linked-image`**, a recipe: a registered picture that links to its own file (#324). `outside-link` takes one picture in a new `picture` slot and is named by its alt text. A new helper, `picture-file`, gives a registered picture's file address from its name. New check rules IR223 (a link with no name) and IR219 (the picture slot holds anything but one image).

### Changed

- **Three levels: atom, block and page** ([0066](docs/decisions/0066-atoms-blocks-and-pages.md)). `molecule`, `organism` and `template` are read as `block` for this release, with a warning (IR177). A block may hold atoms and blocks, never a page (IR103) or itself (IR178). The atoms folder is `definition/atoms/` and `library/atoms/`.
- **The atoms' stylesheet is `web/ir-atoms.css`**, exported as `./ir-atoms.css` (0066). `web/blocks.css` holds the same bytes for this release.
- **The close button no longer closes the dialog round it** (#309, 0053). The page or the composition it sits in says what a press does, such as `{ "close": "window" }`.
- **Hold words are checked** (#305). `hold-page` names its setting per kind (`menu` or `select`), and IR151 refuses a use that names none. IR525 refuses a `--<kind>-hold-page` value other than `hold` or `free`, so a typo such as `freee` no longer holds the page in silence.
- **A word that is only spaces is refused** (IR218, #314), in any language and any number form.
- `amount` and the pagination numbers are written by the formatters (#310). For en, es and fr the output is the same; a language with its own digits now writes them.
- A variant on a composition draws (#267).
- **The table redraws its rows** when they are sorted, paged or set to fewer or none (#321). Before, rows set to an empty list stayed on screen. A table a server drew is adopted, not drawn again.
- Your own blocks register by a call, `registerOwnBlocks()`; `ir-image` takes only `name`; a DELETE call sends its fields in the address; rows wrap on narrow screens; `targets` is honoured. See below.

### Removed

- **The `close-button` and `icon-button` atoms** (#309). The recipes `recipes/close-button` and `recipes/icon-button` keep the names for this release.
- **The `hidden-text` atom** (#289). The recipe `recipes/hidden-text` keeps the name for this release.
- **The image's link** (#324): `fullsize`, `opens`, `newwindowlabel` and its `alsoMakes` are gone from the image atom.
- **The tag's own remove button** (#312): `removelabel`, the `remove` event, `tap` and its `alsoMakes` are gone from the tag atom.
- **Compositions in the release's library** (0062). They are recipes a site registers.
- **`passes` on a card** (0053). IR142 refuses a card that still writes it.

### Upgrading from 0.7

Run `migrate upgrade` first. It makes the changes that have one right answer and lists the rest ([migrating](docs/migrating.md#move-a-definition-to-a-newer-release)):

```sh
bun packages/migrate/src/cli.ts upgrade definition          # a dry run
bun packages/migrate/src/cli.ts upgrade definition --write
bun run format definition
bun run check
```

Then, for each change:

- **Add the missing-value word.** A page whose binds use a formatter (`as money` and the like) needs a `format.missing` word in its default language, such as "Not known", or the check refuses it (IR208). `upgrade` does not add it, since only you know the words.
- **Register the recipes you use.** The release ships atoms and behaviours only. A dialog, tabs, menu or any other composition a page uses is unknown until you register its recipe: name the recipe's `blocks` folder in `registerFrom` (a release carries them under `recipes/`), or ask MCP `get` for the recipe and register it. The check names a missing one as an unknown block.
- **`close-button` and `icon-button`.** `upgrade` rewrites each use to `button`: `close-button` gets `"iconframe": "square", "icon": "close"`, `icon-button` gets `"iconframe": "padded"`, and every other setting stays. A definition with its own card of that name is left alone. Or register the recipes of the same name, kept for this release only.
- **A close button must say what it closes.** It no longer closes the dialog round it. Give it `"on press": { "close": "window" }`, or the handle of what it closes. `upgrade` lists each one with no `on press`.
- **`hidden-text`.** `upgrade` rewrites each use to `{ "text": { "unseen": true, "text": ... } }`.
- **A tag a person can remove.** Register the `removable-tag` recipe and use it with `label`, `removelabel` and `on remove`. A plain tag told to `remove` is now IR109, and a tag given `tap` IR105. `upgrade` lists each tag with a remove label or action.
- **The image no longer draws a link** (#324). `fullsize`, `opens` and `newwindowlabel` are gone from `image`. A picture that opens its own file is now the `linked-image` recipe: `{ "linked-image": { "name": "landscape", "opens": "new", "newwindowlabel": "@content.newWindow" } }`. For a picture from content, put the `image` inside an `outside-link` whose `href` is the picture's `src`. The check refuses the old settings (IR105 or IR202), and its fix names `linked-image`.

  `upgrade` rewrites an image with `fullsize` to `linked-image` when the site registers the recipe and every setting on the use is one the recipe takes, and lists the rest.
- **Levels and the atoms folder.** `upgrade` writes `"level": "block"` for `molecule`, `organism` and `template`. Move a `blocks/` folder of atoms to `atoms/`, with the web paths in each card. Both still work this release with IR177 warnings; the next release refuses them.
- **The stylesheet.** Load `web/ir-atoms.css` (or import `@inregister/release/ir-atoms.css`) in place of `web/blocks.css`, which goes in the next release.
- **Hold words.** Write `hold` or `free` for `--menu-hold-page` and `--select-hold-page`; anything else is IR525. The select list now holds the page by default: set `--select-hold-page: free` to keep the page scrollable. A behaviour of your own that uses `hold-page` names its `setting` (IR151).
- **Blank words.** Give every word real text in every language (IR218). A word with two blanks or more names the one that picks its form `count` (IR209).
- **`passes`.** Take it off the card. A setting reaches a part through the part's handle, and the owner holds one fixed with a lock (IR142).
- **Windows by handle and grouped sidebars.** `migrate open-by-handle`, `migrate sidebar-groups` and `migrate entries` rewrite a definition to the shapes of 0056 and 0057.
- **Your own blocks register by a call.** `generated/web/registered.ts` no longer registers blocks when it is imported. Call `registerOwnBlocks()` from it. Keep each block's code in its own folder, `registered/<name>/web.ts`; the check refuses code beside its card (IR713).
- **Images are drawn by name.** `ir-image` takes only `name`. Register each picture as an image asset with its alt text, then replace `src`, `width`, `height` and `description` with `name`.
- **A DELETE call sends its fields in the address.** Check that your backend reads a DELETE's fields from the query string.
- **Rows wrap on narrow screens.** A row with `grow="first"` still stacks. Any other row now wraps. Set `narrow` on the row to choose.
- **`targets` is honoured.** `generate` writes only the targets `inregister.json` names, and removes the files it wrote for a target you take out.
