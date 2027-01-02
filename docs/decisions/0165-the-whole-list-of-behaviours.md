# 0165. The whole list of behaviours, and where each one lives

**Status:** Accepted, 2026-12-30, #489. Built for the web. Row 54 is changed by [0210](0210-text-code-marks-and-an-editor.md). Row 42 is changed by [0185](0185-resize-panes-and-table-columns.md). Row 86 is changed by [0179](0179-a-fuller-calendar-and-a-field-of-parts.md). Widened by [0176](0176-what-menus-toolbars-and-floating-panels-take.md) and [0177](0177-an-overlay-may-open-by-itself.md). Rows 51 and 52 are changed by [0171](0171-a-field-may-shape-what-is-typed.md). Changed in part by [0193](0193-text-areas-codes-and-helpers-in-fields.md) and by [0199](0199-what-opens-floats-and-stays-on-the-screen.md) and by [0209](0209-slides-pictures-frames-and-files.md) and by [0194](0194-tags-in-a-field-mentions-speech-and-fuller-file-fields.md) and by [0201](0201-motion-focus-timing-and-showing-parts.md) and by [0200](0200-windows-that-leave-the-page-usable.md) and by [0208](0208-rows-parts-joined-and-scrolling-to-a-place.md) and by [0197](0197-lists-say-more-and-take-more-keys.md) and by [0210](0210-text-code-marks-and-an-editor.md). Row 36 is changed by [0255](0255-a-tree-renames-tags-and-takes-branches.md).
**Waits for:** the maintainer's yes to the list, and to the 11 rows left out, above all rows 51 and 85, which the first notes meant to build.
**Box:** Components: behaviours and the behaviour registry. Completes [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)

## Context

[0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) says a page can do 88 things, and that the list is closed. The list was never in this repository. So the gap map could only say that "the rest" was missing, and nobody could tell what the rest was.

## Decision

- **The list is here, whole.** Each row has one outcome:
  - **Built before** (33): a behaviour, or the page drawer, did it before this record.
  - **Built here** (40): it was missing, and is built with this record.
  - **Done elsewhere** (21): an atom, the browser, the page drawer or state does it, so a behaviour would be a second way.
  - **Left out** (11): not built on purpose, with the reason and what to use.
- **No behaviour is code without a user.** Each one built here comes with a recipe that uses it.
- **Each has a way that is not a gesture.** What a drag, a swipe or a held finger does, a button or a key does too (WCAG 2.5.1, 2.5.7).
- **A test holds the list** (`tools/records/behaviours.test.ts`). A behaviour in the product's base with no row here fails, and so does a row that names a behaviour, an atom or a recipe that is not there.
- A new behaviour needs a row here or a new record, so the list stays whole.

## The list

| # | What a person can do, or is spared | Outcome | Where |
|---|---|---|---|
| 1 | Keep focus inside a window that is open | Built before | Behaviour `trap-focus` |
| 2 | Put focus on the right first thing as a part opens | Built before | Behaviour `focus-restore` (`into`), and `firstfocus` on the atom `overlay` |
| 3 | Put focus back as a part closes | Built before | Behaviour `focus-restore` |
| 4 | One stop for Tab in a group, with arrows inside it | Built before | Behaviour `roving-focus` |
| 5 | Keep focus in a field while the arrows move through a list | Built before | Behaviour `active-descendant` |
| 6 | Arrows over the cells of a grid | Built before | Behaviour `grid-cells`, and the atom `day-grid` for days |
| 7 | Arrows through a tree, opening and folding its branches | Built here | Behaviour `tree-keys`, in the recipe `tree` |
| 8 | Type a letter to jump to an item | Built before | Behaviour `type-ahead` |
| 9 | Never leave what has focus out of sight or under a fixed bar | Done elsewhere | The browser scrolls to it, the atom `bar` keeps its own room clear, and behaviour `active-descendant` scrolls to the item it is on |
| 10 | A key that does something from anywhere | Built before | Behaviour `shortcut` |
| 11 | F6 to go round the parts of a page | Left out | F6 is the browser's own key. Landmarks and the atom `skip-link` do the job |
| 12 | Close by Escape, a press outside, or the phone's back button | Built before | Behaviour `dismiss` |
| 13 | Hold the page still behind a window | Built before | Behaviour `hold-page` |
| 14 | Pick one of a set | Built before | Behaviour `select-one`, behaviour `pick-one`, behaviour `pick-option` and behaviour `press-one` |
| 15 | Pick many, with a range | Built here | Behaviour `tick-range`, in the recipe `data-grid`. Ticking one or all was there before |
| 16 | A button that stays pressed | Done elsewhere | Atom `toggle-button` |
| 17 | A box that is mixed when some under it are ticked | Done elsewhere | State: the helpers `holds-all` and `holds-part`, with the atom `checkbox`, as the recipe `data-grid` does |
| 18 | Take an item away by a key | Built here | Behaviour `remove-item`, in the recipe `tag-field` |
| 19 | Sort a table by a column | Built before | Behaviour `grid-cells` for the heading, and the helper `sorted` for the rows |
| 20 | Narrow a list by typed words | Built before | Behaviour `filter` |
| 21 | Show and hide a part | Built before | Behaviour `disclose`, and the atom `disclosure` |
| 22 | Only one part of a group open at a time | Done elsewhere | The browser, through `group` on the atom `disclosure` |
| 23 | A short note on hover and on focus | Built before | Behaviour `hover-tip` |
| 24 | Content that shows only on hover | Left out | A keyboard and a finger cannot reach it. The definition's `left-out.json` says so, and points to the recipe `popover` |
| 25 | A menu that opens beside its item | Built before | Behaviour `open-at-last`, with behaviour `anchor-position` |
| 26 | Fold a group on a narrow screen | Built before | Behaviour `fold-when-narrow` |
| 27 | Move what does not fit into a menu | Built here | Behaviour `fold-overflow`, in the recipe `action-row` |
| 28 | Place a part next to what opened it | Built before | Behaviour `anchor-position` |
| 29 | Hold a part to an edge while the rest scrolls | Done elsewhere | Atom `bar` |
| 30 | One press from a mouse, a finger or a key | Done elsewhere | Atom `button` |
| 31 | Change the look on hover | Done elsewhere | Looks from the brand, on the atom `card` and the atom `button` |
| 32 | Hold a finger down | Built here | Behaviour `open-context`, in the recipe `context-menu`. The menu's button does the same |
| 33 | Open a menu by a second press | Built here | Behaviour `open-context`, in the recipe `context-menu` |
| 34 | Swipe | Built before | Behaviour `swipe-dismiss` and behaviour `slides` |
| 35 | Make a picture larger and move it | Built here | Behaviour `pan-zoom`, in the recipe `zoom-picture` |
| 36 | A double press | Left out | Nobody can find it, and on a phone it fights the browser's own zoom. Use a button |
| 37 | Shake or tilt the device | Left out | Many people cannot do it, or do it by accident (WCAG 2.5.4). Use a button |
| 38 | Pull the page down to load it again | Left out | The browser has its own. Use a button |
| 39 | Move an item up or down a list | Built before | Behaviour `reorder` |
| 40 | Move an item from one list to another | Built here | Behaviour `move-between`, in the recipe `board` |
| 41 | Drop files on a page | Built here | Behaviour `drop-files`, in the recipe `drop-zone` |
| 42 | Change how two parts share their width | Built here | Behaviour `resize-parts`, in the recipe `split-view` |
| 43 | A panel a person drags anywhere | Left out | It covers what is under it, and there is no good way to place it without a drag. Use the recipe `drawer` or the recipe `split-view` |
| 44 | Say a field's words as they are typed | Built before | Behaviour `live-value` |
| 45 | A text area that grows | Done elsewhere | Atom `text-area` |
| 46 | Say how many letters are left | Built here | Behaviour `count-left`, in the recipe `counted-text-area` |
| 47 | Empty a field | Built before | Behaviour `active-descendant` in the recipe `combobox`, behaviour `live-value` with a button, and the browser's own search field |
| 48 | Show a password | Done elsewhere | The atom `text-field` and the atom `toggle-button`, put together in the recipe `show-password` |
| 49 | Turn typed words into tags | Built here | Behaviour `tag-entry`, in the recipe `tag-field` |
| 50 | Change words in place | Built here | Behaviour `edit-keys`, in the recipe `inline-edit` |
| 51 | Tidy an amount as the person leaves the field | Left out | A field sends what was typed, so nothing changes behind the person's back. The atom `amount` shows the tidy form beside it |
| 52 | Put marks in while a person types | Left out | It moves the cursor and breaks paste. Say the format in a hint |
| 53 | One box for each digit of a code | Done elsewhere | `boxes` on the atom `text-field`, which stays one field |
| 54 | Edit rich text | Built here | Atom `rich-text-editor` with behaviour `format-text`, in the recipe `rich-editor` ([0210](0210-text-code-marks-and-an-editor.md)) |
| 55 | Say what is wrong with one field | Done elsewhere | State: the constraints of [0105](0105-rules-on-a-field-are-settings-the-browser-checks.md), shown by the atom `field-error` |
| 56 | List what is wrong after a form is refused | Built here | Behaviour `gather-errors`, in the recipe `checked-form` |
| 57 | A rule across two fields | Done elsewhere | State: the constraints of [0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md), such as `matches` |
| 58 | Hold a button while its action runs | Done elsewhere | Atom `button`, and behaviour `hold-together` for two that share a save |
| 59 | Say why a control cannot be used | Done elsewhere | `reason` on the atom `button` |
| 60 | Ask before work is lost | Built here | Behaviour `hold-unsaved`, in the recipe `edit-form`. A step that cannot be undone asks with the recipe `dialog` |
| 61 | Say a part is waiting for its data | Built before | Behaviour `mark-busy` |
| 62 | Scroll a part by the keyboard | Done elsewhere | Atom `scroll-box` |
| 63 | Show there is more to scroll to | Done elsewhere | Atom `scroll-box` |
| 64 | Mark the link to the section in view | Built here | Behaviour `mark-in-view`, in the recipe `page-contents` |
| 65 | Show one of many, with next and previous | Built before | Behaviour `slides` |
| 66 | Add more to a list by a button | Built here | Behaviour `show-added`, in the recipe `load-more-list` |
| 67 | Load more by itself at the end of a list | Left out | The foot of the page can never be reached. Use the recipe `load-more-list` or the recipe `paged-list` |
| 68 | Draw only the rows near the screen | Built before | Behaviour `skip-offscreen`. A very long list goes in pages, by the recipe `paged-list` |
| 69 | Play motion as a part comes and goes | Done elsewhere | The page drawer, with the brand's steps |
| 70 | Stop what moves by itself | Built before | Behaviour `slides`, whose play button stops it, and the browser's own controls on the atom `video` |
| 71 | Warn before time runs out, and give more | Built here | Behaviour `time-left`, in the recipe `time-limit` |
| 72 | Show the time left | Built here | Behaviour `time-left`, in the recipe `time-limit` |
| 73 | Say a message aloud | Built before | Behaviour `live-region`, and the atom `announce` |
| 74 | A message that goes by itself | Built before | Behaviour `timed-dismiss` |
| 75 | Slides that change by themselves | Built before | Behaviour `slides`, only once a person presses play. Slides that start alone are left out |
| 76 | Text that scrolls by itself | Left out | Many people cannot read it, and it must have a stop button (WCAG 2.2.2). Use plain text. Changed by [0209](0209-slides-pictures-frames-and-files.md): row 92 moves only after a press, and pauses |
| 77 | Play, pause and captions | Done elsewhere | The browser, through the atom `video` and the atom `audio` |
| 78 | Full screen | Built here | Behaviour `full-screen`, in the recipe `stage` |
| 79 | Load a picture only when it is near | Done elsewhere | The browser, through the atom `image` |
| 80 | Keep the screen on | Built here | Behaviour `keep-awake`, in the recipe `stage` |
| 81 | Copy words | Built before | Behaviour `copy-text`, now in the recipe `share-bar` too |
| 82 | Share a link | Built before | Behaviour `share-link`, now in the recipe `share-bar` too |
| 83 | A value on a line | Done elsewhere | Atom `slider` and atom `number-field` |
| 84 | Two ends of a range that cannot cross | Built here | Behaviour `keep-apart`, in the recipe `range-slider` |
| 85 | Pick a point in an area | Left out | The browser's own colour field picks a colour, by the atom `colour-field`. For a place in a picture, use one slider for each way |
| 86 | A date typed in parts | Done elsewhere | The browser, through the atom `date-field` |
| 87 | Mark where the person is | Built before | Behaviour `mark-current` |
| 88 | Take focus along to a new page | Built before | The page drawer ([0156](0156-when-a-step-acts-copy-share-and-focus-after-a-move.md)) |
| 89 | Move through a set of tools as one Tab stop | Built here | Behaviour `toolbar-role`, in the recipe `toolbar` |
| 90 | See a window nobody pressed for, once | Built here | Behaviour `open-by-itself`, in the recipe `popup-offer` |
| 91 | Scroll a strip by a press or a drag, resting on a block | Built here | Behaviour `scroll-strip`, in the recipe `media-strip` ([0209](0209-slides-pictures-frames-and-files.md)) |
| 92 | Move content by itself, with a pause | Built here | Behaviour `marquee`, in the recipe `marquee-row` ([0209](0209-slides-pictures-frames-and-files.md)) |
| 93 | Uncover one picture over another | Built here | Behaviour `reveal`, in the recipe `compare-picture` ([0209](0209-slides-pictures-frames-and-files.md)) |
| 94 | Save a file the browser makes | Built here | Behaviour `save-file`, in the recipe `part-export` ([0209](0209-slides-pictures-frames-and-files.md)) |
| 95 | Print one part | Built here | Behaviour `print-part`, in the recipe `part-export` ([0209](0209-slides-pictures-frames-and-files.md)) |
| 96 | Leave focus in a field as a button beside it is pressed | Built here | Behaviour `hold-focus`, in the recipe `show-password` ([0201](0201-motion-focus-timing-and-showing-parts.md)) |
| 97 | End a button's passing state | Built here | Behaviour `revert-after`, in the recipe `copy-button` ([0201](0201-motion-focus-timing-and-showing-parts.md)) |
| 98 | Move a value on while work goes on | Built here | Behaviour `advance-value`, in the recipe `load-bar` ([0201](0201-motion-focus-timing-and-showing-parts.md)) |
| 99 | Tell the page as a part comes and goes | Built here | Behaviour `tell-arrival`, in the recipe `load-bar` ([0201](0201-motion-focus-timing-and-showing-parts.md)) |
| 100 | Slide one mark to the chosen item | Built here | Behaviour `slide-mark`, in the recipe `sliding-toggles` ([0201](0201-motion-focus-timing-and-showing-parts.md)) |
| 101 | Make panels look like one that moves | Built here | Behaviour `share-box`, in the recipe `shared-panels` ([0201](0201-motion-focus-timing-and-showing-parts.md)) |
| 102 | Turn a part toward the pointer | Built here | Behaviour `tilt`, in the recipe `tilt-card` ([0201](0201-motion-focus-timing-and-showing-parts.md)) |
| 103 | Type a colour, or one channel of it, and step it with the arrows | Built here | Behaviour `colour-entry`, in the recipe `colour-fields` ([0237](0237-a-typed-colour-is-a-field-with-a-behaviour.md)) |
| 104 | Pick a colour from anywhere on the screen | Built here | Behaviour `pick-screen-colour`, in the recipe `screen-colour` ([0237](0237-a-typed-colour-is-a-field-with-a-behaviour.md)) |
| 105 | Tick every box of a part of the page at once | Built here | Behaviour `tick-all`, in the recipe `all-ticks` ([0238](0238-one-box-may-stand-for-the-boxes-of-a-part.md)) |

## Behaviours beyond the list

These came with a composition that needed them. Most say what a part is, for a screen reader.

| Behaviour | What it does |
|---|---|
| Behaviour `dialog-role` | A part is a window, and says its name |
| Behaviour `hold-place` | A part stays where it is in the window while what is above it changes height |
| Behaviour `hold-together` | Two buttons are both held while either saves |
| Behaviour `menu-role` | A part is a menu, and says its items |
| Behaviour `menubar-role` | A row is a bar of menus |
| Behaviour `scroll-to-top` | A button goes back to the top of the page |
| Behaviour `within-count` | A page past the end of a list goes back to the last one |
| Behaviour `watch-value` | A composition sets its own value from one the page hands it, or once it wakes in the browser |
| Behaviour `print-when-asked` | Prints one part when a number goes up, for a print button in another composition ([0265](0265-a-rule-across-two-inputs-and-printing-asked-from-elsewhere.md)) |
| Behaviour `colour-scheme` | The page is held to light or dark by a choice kept on the device |
| Behaviour `reading-direction` | One part is read left to right or right to left |
| Behaviour `focus-place` | Focus can rest on a part, and keys can move it there |
| Behaviour `one-track` | Several sliders share one track, filled between ([0174](0174-controls-do-form-duties-share-a-track-and-take-a-size.md)) |
| Behaviour `join-form` | Controls elsewhere on the page belong to a form |
| Behaviour `send-when-full` | A form is sent when a code is complete |
| Behaviour `list-files` | Says which files a field holds, so a page can list them ([0186](0186-tables-disclosures-and-file-lists.md)) |
| Behaviour `unpick-file` | A button takes one chosen file out ([0186](0186-tables-disclosures-and-file-lists.md)) |
| Behaviour `check-on-leave` | Says what is wrong with a field as it is left ([0193](0193-text-areas-codes-and-helpers-in-fields.md)) |
| Behaviour `send-on-enter` | Enter in a field of several lines sends its form ([0193](0193-text-areas-codes-and-helpers-in-fields.md)) |
| Behaviour `field-helper` | A button that helps a field, out of the Tab order, that may repeat while held ([0193](0193-text-areas-codes-and-helpers-in-fields.md)) |
| Behaviour `mentions` | A sign typed in a field offers names beside the caret ([0194](0194-tags-in-a-field-mentions-speech-and-fuller-file-fields.md)) |
| Behaviour `dictate` | A button writes what a person says into a field ([0194](0194-tags-in-a-field-mentions-speech-and-fuller-file-fields.md)) |
| Behaviour `move-panel` | A button moves a panel anywhere over the page, by drag, keys or a press ([0200](0200-windows-that-leave-the-page-usable.md)) |
| Behaviour `scroll-to` | A part or an item is brought into view when the page names it, in the recipe `jump-to-part` ([0208](0208-rows-parts-joined-and-scrolling-to-a-place.md)) |
| Behaviour `watch-in-view` | The page is told a part came into view, in the recipe `load-at-end` ([0208](0208-rows-parts-joined-and-scrolling-to-a-place.md)) |
| Behaviour `watch-width` | The page is told whether the screen is narrow, in the recipe `narrow-watch` ([0208](0208-rows-parts-joined-and-scrolling-to-a-place.md)) |
| Behaviour `grid-list` | Rows with their own controls are one stop for Tab, and a row says whether it is selected ([0197](0197-lists-say-more-and-take-more-keys.md)) |
| Behaviour `unfold-cut` | A button unfolds cut words or content, and is drawn only when something is cut ([0210](0210-text-code-marks-and-an-editor.md)) |
| Behaviour `tell-pointed` | A note for the choice pointed at or in focus, in the recipe `noted-stars` ([0214](0214-fields-and-choices-second-round.md)) |
| Behaviour `double-press` | A double press on a part presses one of its buttons, such as a cell's Edit ([0320](0320-a-double-press-is-a-second-way-to-press-a-button.md)) |

## Consequences

- The gap map row has nothing missing. It points here.
- The behaviours are built for the web. Other platforms keep their own rows in the gap map.
- A site can still register a behaviour card of its own, as before.

## Turned down

- **A behaviour for each row.** Where an atom or the browser does the job, a second way would be one more thing to keep true.
- **A key to pick up a card on a board, then arrows, then a key to drop it.** It has a state a person must remember. Alt with an arrow, and a button each way, move it in one step.
