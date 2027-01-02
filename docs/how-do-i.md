# How do I

Look here when you want something and do not see a block with that name. Each row names the atom, behaviour, setting or shipped recipe that does it. `bun run find <words>` searches the same names, and the [reference](reference/) says what each setting takes.

## Pickers and forms

| I want | The way |
|---|---|
| A country code or other picker at a field's edge | `search-select` recipe in the `start` slot of `text-field`, with `labelunseen` |
| A picker whose button shows the words for a value you hold | `search-select` with `value` |
| A picker made from any parts, with a header, a footer and closing on a pick | A button with `disclose`; a card with `anchor-position`, `dismiss` and `focus-restore`; in it a stack with `look: options`, `pick-option` and `roving-focus` |
| A date range in one frame | `segment-field` with `range`, `endsnamed` and `divider: arrow` |
| Typed words read as a date | `text-field` with `format: date` |
| A read-only date field that opens its calendar | `disclose` with `picker` on the field |
| A column of hours that opens with the chosen one first | `option-list` recipe in a `scroll-box`, with `chosenat: top` |
| Years or months three to a row | `day-grid` with `unit` and `perrow: 3` |
| Stars to rate with, halves too | `radio` with `markicon`, `upto` and `markpart`; `noted-stars` recipe |
| Colour squares to pick from | `radio` or `checkbox` with `look: swatch` |
| Radios drawn as joined buttons | `segmented` recipe, or `radio` with `look: card` and `chosenfill` in a `row` with `look: joined` |
| Letters or numbers that answer a question | `shortcut` with `within`, on buttons with a `key` beside |
| Errors from the server under their fields | `field-error` with `for` naming the field |

## Lists, trees and tables

| I want | The way |
|---|---|
| A tree to choose rows and tick boxes in | `data-tree` with `select`, `tick` and `foldby: arrow` |
| A file tree with folder symbols and no arrow | `data-tree` with `arrow: none`, `branchicon` and `openicon` |
| A tree row that is a link | `tree-link-branch`, in the `tree` recipe |
| Table rows that take focus, as a tree or flat | `table` with `grid-cells` and its `rows`, and `levels` for a tree |
| Double press to edit a cell | `double-press` behaviour |
| A chosen row filled solid | `table` with `tintticked`, and the brand's `--row-chosen-surface` with `--row-chosen-text` |
| Older items loaded without losing your place | `scroll-to` with `keeps` |
| "+12 more", with a count of your own | A shared word with a `{count}` blank and its plural forms |

## Time and planning

| I want | The way |
|---|---|
| A staff or room planner for a week, with hours | `schedule` with `view: timeline`, `days: 7`, resources and `edit` |
| A staff or room planner for a month | `schedule` with `view: days`, `span: month`, resources and `edit` |
| A calendar with content in its days | `day-grid` or `calendar` recipe with `contentdates` and the `content` slot |

## Progress, panels and waiting

| I want | The way |
|---|---|
| A stepper whose lines share the width | `list` with `look: steps` and `equal`, or `step-marker` recipe with `equal` |
| A note that waits, then says done or failed | An action's `before`, `sets` and `failed` with the `notices` recipe |
| A note raised from anywhere with its own words | `notices` recipe, registered as state; raise it with your words |
| A part or the whole screen blocked while waiting | `layer` with `waiting`, and `wholescreen` |
| A bottom sheet that stops at set heights | `snap-sheet` recipe |
| The page stepping back behind a sheet | `overlay` with `giveway` and `drawback` |
| A window in a corner that does not block the page | `overlay` with `modal: false` and `place` |
| A side bar that becomes a sheet on a phone | `sidebar` recipe |
| A button at the edge of a side bar that folds it | in a `row`, the side, then a `button` with `iconframe: square`, `emphasis: quiet` and the `disclose` behaviour on the side's `handle`. The button keeps its own height; it is not a strip down the whole edge |
| Names and values with lines between | `term-list`, which draws them |
| Two months in a popover | `popover` with `panelwidth: wide`, or the `date-range` recipe with `months: "2"` and `panelwidth: wide` |
| A drop area with a large symbol | `file-field` with `drawn: area`, `icon` and `iconsize` |
| A spinner in a chart's colour | `busy` with `fill` |
| A sideways scroll that shows there is more | `scroll-box` with `fade` |
| To know when a masonry moves its blocks | its `arrange` event |
| A mark outlined in a category's colour | `badge` or `button` with `tone` and `outline: tone` |
| A table of contents | `page-contents` recipe |

## Charts and words

| I want | The way |
|---|---|
| A list of bars with their values | `plot` with `across`, `barfill: soft` and `valueplace: inside` |
| A heat map or bullet chart told apart by shade | `plot` with `shade: bands` |
| A falling candle drawn solid | `plot` series with `fall` and `fallfill: solid` |
| "Read more" where the text is cut | `unfold-cut` behaviour with `inline` |
| Words only a screen reader hears | `text` with `unseen`, or `spokenlabel` on a link |
