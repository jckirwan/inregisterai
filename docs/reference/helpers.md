# Helpers

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A helper is a small pure function with a name, shapes and worked cases. A bind passes its value through one with `via`, and hands it the rest in args, each a value or another bind, so helpers compose by nesting (record 0069). A structure never holds a formula. A site adds its own as steps, each one of these (record 0084). In the list helpers an item is known by its `key` field, as words, or by itself when it has none. This definition has 62 helpers.

```json
{ "set": { "local.right": { "@local.right": "added", "with": { "@local.left": "kept", "keys": "@local.ticked" } } } }
{ "when": { "@props.active": "compare", "is": "above", "than": { "@step.key": "place-of", "in": "@props.steps" } } }
```

| Name | Passed | Gives | Purpose |
|---|---|---|---|
| [added](#added) | list of any | the shape of its value | A list with each item of another put at the end, in its order, unless the list already holds one with the same key. An item's key is its key field, as words, or the item itself when it has none. |
| [appended](#appended) | list of any | the shape of its value | A list with a new item at the end, with a key no other item has, such as a new tab, row or message shown before a site answers. The item's own key is kept when it is free. |
| [at](#at) | any | any | One part of a value: in a group, the field named by the key; in a list, the first item with that key. Nothing when there is none. |
| [average](#average) | list of any | number | The average of the numbers in a list. An item that is not a number is left out, and a list with no number gives 0. With of set to a field, the average of that field across the items. |
| [by-day](#by-day) | list of any | list of any | A list of events as one item for each day it is on, in the order of the days, with the field day, ready to be grouped by day. from names the field with the day or moment it starts, to the field it ends. every names a field holding day, week, month or year for one that repeats, until a field with its last day. first and last hold the list to the days shown, and a repeat with no last day of its own stops at last. Each keeps its fields, has its own key and, in of, the key of its event. |
| [changed](#changed) | list of any | the shape of its value | A list with some fields of one item changed, the one with the given key, such as an edited event or row. Every other item and field is kept. |
| [column-groups](#column-groups) | list of any | list of any | The groups over a table's columns, from up to four fields of each column: a run is the columns side by side that share that field and every field before it. Runs come row by row, the top row first, each with a key, its level, its label and its span, which is the order the table's groups slot takes its blocks in. With part keys, each column's names instead, for the table's groupkeys. Sort the columns so those that belong together are side by side. |
| [compare](#compare) | number | boolean | True when a number is below, at most, above or at least another. False when either is not a number. |
| [computed](#computed) | list of any | list of any | Each item of a list with one more field worked out from two of its fields, by one of a closed list of operations, such as a column a person adds to a table by picking two others. An item without both numbers is left as it is. |
| [count](#count) | list of any | integer | How many items a list holds, or how many fields a group has. With filled, only those that hold something: not left out, null, empty words, an empty list or false, such as how many filters are set. Anything else holds none. |
| [date-add](#date-add) | string | string | A day moved by days, weeks, months or years, such as the day a month from now or the start of the next week's view. A day is its date alone, with no time zone. A month with no such date gives its last day. Anything that is not a day gives nothing. |
| [date-at](#date-at) | any | string | A day at a time of day, as one moment such as 2026-12-07T09:30, so a calendar and a time column can set one value. The value is a day, or a moment whose day is kept. With no time, the day alone. Split a moment with date-part, date and time. |
| [date-days](#date-days) | string | list of { key: string, date: string, outside: boolean } | The days of the week or of the month that holds a day, as a list, so a page can draw a week or a month of its own, such as a schedule. Each has date, such as 2026-12-07, the same as its key, and outside, true for a day of another month. A week starts on first, or else on the day the page's language and region start it. With whole, a month is filled out to full weeks. Anything that is not a day or a month gives an empty list. It also gives a run of days from the day (of days, with count), the twelve months or four quarters of its year, each as its first day, or the ten years of its decade, each as its 1 January. With whole, a decade has a year either side. A year alone, such as 2026, is read too. |
| [date-gap](#date-gap) | string | integer | How many whole seconds, minutes, hours or days from one day or moment to another, such as the seconds left to hand to the time-left behaviour. Less than 0 when the other is earlier. 0 when either is not a day or a moment. |
| [date-part](#date-part) | string | string | One part of a day, as words: its year, its month such as 2026-12, its month of the year such as 12 or 03, its day of the month, its day of the week from 1 for Monday, or its ISO week number. A month alone, such as 2026-12, has a year and a month. So does a quarter, such as 2026-Q3, which is its first month, and a year, which is its January. Anything else gives nothing. A moment, such as 2026-12-07T09:30, also has its date, its time, its hour, its minute, its second and its quarter. One with a time zone is read in the reader's own. |
| [date-test](#date-test) | string | boolean | True when a day is before, on or before, the same as, on or after, or after another, such as whether a task is overdue. False when either is not a day. It also compares two times of day, such as 09:00 and 17:30, and two moments. With a time on only one of two, their days are compared. |
| [day-refusal](#day-refusal) | any | string | Why a day cannot be picked, in the page's own words, or nothing when it can. It reads the same list of days as the calendar, so a date typed in a date-field is held to what the calendar shows. With from it looks at every day from that one to this, since a range never passes over a day that cannot be picked. A day is its date alone, such as 2026-12-25, with no time zone. The open-day rule judges it, so this says as a day is typed what an open-day constraint on the action says when the form is sent. |
| [divided](#divided) | number | number | A number divided by another, such as a part by the whole for a share, or records by a page size for a count of pages. With round it gives a whole number. Dividing by 0, or a value that is not a number, gives 0. |
| [dropped](#dropped) | list of any | the shape of its value | The items of a list whose key is none of the keys, in the list's own order. An item's key is its key field, as words, or the item itself when it has none. |
| [equals](#equals) | any | boolean | True when two values are the same. |
| [first-unread](#first-unread) | list of any | string | The key of the first of the last so many items of a list, such as the first message not yet read, to put a marker before. Empty when the count is nothing, so no marker shows. |
| [grid-pages](#grid-pages) | any | integer | How many pages a data grid's rows fill at a size, at least 1, so the grid can say "2 of 5" and knows its last page. With no size, or one that is not a whole number above 0, it is 1. |
| [grid-rows](#grid-rows) | any | list of any | Slice or paginate a list: one page of its rows from a page number and a page size, put in order by one column first, as a data grid shows them. Each row has a key and its cells in the order of the columns. Numbers are put in order as numbers and words by their letters, the same in every language. With direction descending the order is turned round; a column not in the list, or no direction, keeps the rows as they were, and rows that are the same in that column keep their own order. Pages count from 1; with no size every row is on page 1, and a page past the end is the last page. Ask for one part: rows, the rows on the page, or keys, their keys. grid-pages says how many pages there are. |
| [grouped](#grouped) | list of any | list of any | A list split into groups by one field: each group has the field's value as its key, and its items in the list's own order. Groups come in the order they are first met, so sort the list first for another order. Items with no value are one group with an empty key, last. A field that is a list or a group is no value. With total set to a field, each group also has the sum of that field's numbers as its total, so the groups can be sorted by it. With part, the field holds a day or a moment, and the items are grouped by its day or its month. |
| [grouped-levels](#grouped-levels) | list of any | list of any | A list grouped by up to four fields, as one flat list in the order a tree is drawn: a row for each group, one level for each field, and under the last level its items. Every row has a key and its level, so the same list repeats a table's cells and is its levels. A group row has the group's name as its label, the number of items under it as its count, and each total under the field's own name. An item keeps its fields, with the field named by leaf as its label. Groups come in the order they are first met, so sort the list first; items with no value are one group with an empty name, last. |
| [holds](#holds) | any | boolean | True when a list holds a value, such as whether a row's key is among the chosen ones. |
| [holds-all](#holds-all) | any | boolean | True when a list holds every one of some values, and there is at least one, as the box that ticks every row of a grid is ticked when each row is. |
| [holds-part](#holds-part) | any | boolean | True when a list holds some of a few values but not every one, as the box that ticks every row of a grid shows it is part ticked. |
| [join](#join) | any | string | Words put together with a space between them, or with the separator named in between, leaving out any that are empty, such as the words of a button and the item it acts on, or a place and a total. Each part is the page's own words or a number, so nothing is typed. A list is its items, each a part. |
| [kept](#kept) | list of any | the shape of its value | The items of a list whose key is one of the keys, in the list's own order. An item's key is its key field, as words, or the item itself when it has none. |
| [keys](#keys) | list of any | list of string | The key of each item of a list, as words, in order. An item with no key field is left out. |
| [least](#least) | list of any | number | The smallest of the numbers in a list, such as the low end of a scale. An item that is not a number is left out, and a list with no number gives 0. With of set to a field, the smallest of that field across the items. |
| [match](#match) | any | any | One value when the value is the same as another, or as any of a list of others, and a second value when it is not, so a composition can turn one of its settings into a setting of a part without a formula. A value that is itself a list is compared with "to" whole. |
| [most](#most) | list of any | number | The largest of the numbers in a list, such as the high end of a scale or the longest bar. An item that is not a number is left out, and a list with no number gives 0. With of set to a field, the largest of that field across the items. |
| [moved](#moved) | list of any | the shape of its value | A list with one item moved from one place to another, both counted from 1, as a person puts a list in a new order. A place outside the list gives the list as it was. |
| [not](#not) | boolean | boolean | True when a value is not true: false, left out, or anything else. |
| [now](#now) | any | string | The day, the time or the moment on the reader's clock as it is asked, such as for a Today button or a Now link that sets a value. It takes no notice of the value handed to it. It is worked out when the value is, so it does not tick: a clock that runs is the time-left behaviour. A page drawn on a server shows the server's clock until it wakes. |
| [number-run](#number-run) | integer | list of { key: string, number: integer } | The whole numbers from the value to another, as a list, such as the years a list offers or the cells of a chart. Each has a number and the same number as its key. It runs down when the other is lower. At most 1000. |
| [numbered](#numbered) | list of any | list of any | Each item of a list with its place from 1, in the field place, odd for every other one from the first, and last for the final one, such as the sides of a timeline that alternate. With next, the named field of the item after is in next. With reverse true the list is turned round first, from the last to the first. |
| [or](#or) | any | any | The value, or another when the value is left out or empty, so a composition can give a setting a default the page may change. |
| [ordered](#ordered) | list of any | the shape of its value | The items of a list put in the order of a list of their keys, as a list a person put in order shows. An item whose key is not in the order comes after, in its own place in the list. A key with no item is passed over. With no order, the list as it was. |
| [page-range](#page-range) | any | integer | The first or the last record a page shows, for a range line in a pager such as "11-20 of 95". The value is the page, counted from 1. Put each end in a blank of one word, such as "{from}-{to} of {count}". With nothing to show both are 0, and a page past the end is the last page. |
| [page-step](#page-step) | any | integer | The page before or after one, held between the first and the last, as the previous and next buttons of a grid move. Pages count from 1. |
| [page-window](#page-window) | any | any | The page links a long list needs, from the place of the page being shown and the number of pages: the first and last pages, the ones beside the current page, and a gap where pages are left out, as many pagination controls draw them. It always gives seven places once there are more than seven pages, so the row does not change width as a person moves. With run 4, an end shows four pages and not five (1 2 3 4, a gap, the last), every page is shown up to five, and the row is one place shorter at the ends than in the middle. Ask for one part at a time: the first run, the middle run, the last run, a gap before or after the middle (one item, or none), and the previous and next links (none at an end), and the previous-off and next-off places (one item at the end where the link is not there, so a page that keeps its place can draw it as unavailable). Each link has a key, its number as page, the same number as a label for a formatter to write in the page's language, and its address, which is the address given with the number after it. The address must be a path on this site (one / first, no backslash, space or control character); with anything else, such as a script or another site, it gives no links. |
| [picture-file](#picture-file) | any | string | The address of a registered picture's own file, from its name, so a link can open the picture at full size. With brand it gives that brand's own picture where the image has one, and the picture every brand shows where it has not. A brand is chosen in the page's style, not known to the drawer, so a page that shows one brand's own picture names that brand here. It reads only the image registry, never the page, so it gives the same on every page of one definition. A name that is not registered gives nothing. |
| [pivot](#pivot) | list of any | list of any | Records made into a pivot table: a row for each group of the by fields, up to six, as one flat list in the order a tree is drawn, and a column for each group of the across fields, up to two, and each value, up to four. A value is a number field to add up, or a group with field, is and label, where is is sum, count, average, least or most. part says which list to give. rows, the default: each row has a key, its level, its label, the number of records as its count, branch (true where rows are under it), and cells, one for each column, each with the column key and its value, null where no record is. So the rows repeat a table's cells and are its levels. columns: each column with its key, the names over it as group, its label, and total for the columns that add every group across. keys: the names over each column for a table's groupkeys, one more first for the column of row names. groups: the runs of those names, for the table's groups slot. totals: the cells over every record, for a foot. Groups come in the order they are first met, so sort the records first. At most 200 columns are made. |
| [place-of](#place-of) | any | integer | The place, counted from 1, of the item with a key in a list, or 0 when no item has it, such as which column a grid is sorted by. With after, that many places come first, such as a column of boxes before the grid's own columns. |
| [plus](#plus) | number | the shape of its value | A number with another added, then held between a least and a most when they are given. A value that is not a number counts as 0. Use a negative number to take away, and by 0 with a most for the smaller of two. |
| [read-number](#read-number) | any | any | The number a person typed. It reads digits, commas between groups of three, a full stop for the point, a minus, and k or m at the end for thousand or million, in every language. Words that do not read give nothing, and so does nothing typed. With part unreadable it gives true when something was typed that does not read, so a page can say so. A number given as a number is itself. |
| [share-cells](#share-cells) | list of any | list of { key: string, item: string, place: integer } | Cells shared out among the items of a list by their amounts, such as the squares of a waffle chart. Each cell has its key, the key of its item and the item's place from 1, so a page can tone it. The cells add up to count. |
| [sorted](#sorted) | list of any | the shape of its value | The items of a list in order of one field, ascending or descending. Numbers go in order of size, and words in the order of the page's language, with digits inside words read as numbers. An item with no value in the field goes last, both ways, and items that are the same keep their own order. With by empty, or a direction that is neither, the list is as it was. |
| [taken](#taken) | list of any | the shape of its value | Part of a list: from one place, counted from 1, for a number of items. For one page from a page number and a page size, use grid-rows, since no helper multiplies. Left out, from is 1 and count is every item after it. A place past the end gives an empty list. |
| [text-changes](#text-changes) | string | list of { key: string, kind: any, text: string, parts: list of object } | Compares two texts, the value as it was and "with" as it is, into changed lines: each with its kind (same, added or removed), its words, and its parts, of which the changed ones are the words the other side does not have. It draws nothing, so what draws it says each kind in words or with a sign, never by colour alone. |
| [text-direction](#text-direction) | any | string | Which way a language is written: ltr or rtl. The value is a language tag, and left out it is the page's language. |
| [time-out](#time-out) | any | boolean | True when an hour or a time of day is outside the first and the last allowed, so a column of hours or minutes can mark it unavailable. The value is a time such as 09:30, or an hour, as 9 or "09". For a column of minutes hand each minute as the value and the chosen hour as hour. An hour alone is outside only when none of its minutes is allowed. With period the hour is of a 12 hour clock. With no hour yet, or no limit, nothing is outside. |
| [times](#times) | number | number | A number multiplied by another, such as a price by a quantity or a share by 100. A value that is not a number counts as 0. |
| [toggled](#toggled) | list of any | the shape of its value | A list with a value taken out when it holds it, and put at the end when it does not, as a person ticks and unticks a row. |
| [tone-for](#tone-for) | any | any | Turns a stable id (a person, a team, a topic) into one of the eight data colours, so the same id always gets the same colour in every brand and on every platform. |
| [total](#total) | list of any | number | The sum of the numbers in a list. An item that is not a number counts as nothing, and an empty list gives 0. With of set to a field, the sum of that field's numbers across the items. |
| [values](#values) | list of any | list of any | What a field holds across a list, each once, in order: numbers by size and words in the order of the page's language, such as the choices a filter offers. A field that is a list gives each of its names. An item with no value gives none. |
| [where](#where) | list of any | the shape of its value | The items of a list that pass every test, or with pass set to any at least one, in the list's own order. Each test names a field of the items, with more in also to search several at once, one of a closed list in is, and what to compare with in to. at-least and at-most: the field is a number not below, or not above, to. equals: the field is the same as to. one-of and not-one-of: the field is, or is not, one of the names in to (one name or a list). has: the field is a list that holds every name in to (one name or a list). contains: the field holds the words of to, whatever the letter case. filled: the field holds something, when to is true. A test with nothing to compare with (to left out, null, empty words or an empty list) is off, so every item passes it, and so is a bound that is not a number. starts and ends: the field begins or ends with the words of to, whatever the letter case. empty: the field holds nothing, when to is true. |
| [with-field](#with-field) | map of any | the shape of its value | A group with one field set to a value, the other fields as they were. Anything that is not a group starts empty. |

## added

A list with each item of another put at the end, in its order, unless the list already holds one with the same key. An item's key is its key field, as words, or the item itself when it has none.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`with`**: list of any. The items to put at the end.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","label":"A"}]` | `{"with":[{"key":"c","label":"C"},{"key":"a","label":"A"},{"key":"b","label":"B"}]}` | `[{"key":"a","label":"A"},{"key":"c","label":"C"},{"key":"b","label":"B"}]` |
| `["a"]` | `{"with":["b","a","b"]}` | `["a","b"]` |
| `["a"]` | `{"with":[]}` | `["a"]` |
| `null` | `{"with":["a"]}` | `["a"]` |

## appended

A list with a new item at the end, with a key no other item has, such as a new tab, row or message shown before a site answers. The item's own key is kept when it is free.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`item`**: any. The fields of the new item.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","title":"One"}]` | `{"item":{"title":"Two"}}` | `[{"key":"a","title":"One"},{"title":"Two","key":"new-2"}]` |
| `null` | `{"item":{"title":"One"}}` | `[{"title":"One","key":"new-1"}]` |

## at

One part of a value: in a group, the field named by the key; in a list, the first item with that key. Nothing when there is none.

- **Passed:** any value
- **Gives:** any
- **`key`**: string. The name of the field, or the key of the item.

| Value | Handed | Gives |
|---|---|---|
| `{"a":1,"b":2}` | `{"key":"b"}` | `2` |
| `[{"key":"a","label":"A"},{"key":"b","label":"B"},{"key":"c","label":"C"}]` | `{"key":"c"}` | `{"key":"c","label":"C"}` |
| `{"a":1}` | `{"key":"z"}` | `null` |
| `null` | `{"key":"a"}` | `null` |

## average

The average of the numbers in a list. An item that is not a number is left out, and a list with no number gives 0. With of set to a field, the average of that field across the items.

- **Passed:** list of any
- **Gives:** number
- **`of`** (may be left out): string (field-of-value). The name of a number field of each item to use, in place of the items themselves.

| Value | Handed | Gives |
|---|---|---|
| `[1,3,8]` |  | `4` |
| `[{"n":2},{"n":6},{"n":"9"},{"n":4}]` | `{"of":"n"}` | `4` |
| `[4,"x",null,-1]` |  | `1.5` |
| `[]` |  | `0` |
| `null` |  | `0` |

## by-day

A list of events as one item for each day it is on, in the order of the days, with the field day, ready to be grouped by day. from names the field with the day or moment it starts, to the field it ends. every names a field holding day, week, month or year for one that repeats, until a field with its last day. first and last hold the list to the days shown, and a repeat with no last day of its own stops at last. Each keeps its fields, has its own key and, in of, the key of its event.

- **Passed:** list of any
- **Gives:** list of any
- **`from`**: string (field-of-value). The field with the day or moment an event starts.
- **`to`** (may be left out): string (field-of-value). The field with the day or moment it ends.
- **`every`** (may be left out): string (field-of-value). The field that says how it repeats: day, week, month or year.
- **`until`** (may be left out): string (field-of-value). The field with the last day of a repeat.
- **`first`** (may be left out): string. No day before this one.
- **`last`** (may be left out): string. No day after this one.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","start":"2026-12-07","end":"2026-12-08"}]` | `{"from":"start","to":"end"}` | `[{"key":"a@2026-12-07","start":"2026-12-07","end":"2026-12-08","of":"a","day":"2026-12-07"},{"key":"a@2026-12-08","start":"2026-12-07","end":"2026-12-08","of":"a","day":"2026-12-08"}]` |
| `null` | `{"from":"start"}` | `[]` |

## changed

A list with some fields of one item changed, the one with the given key, such as an edited event or row. Every other item and field is kept.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`key`**: string. The key of the item to change.
- **`with`**: any. The fields to change, by name.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","title":"One"},{"key":"b","title":"Two"}]` | `{"key":"b","with":{"title":"Three"}}` | `[{"key":"a","title":"One"},{"key":"b","title":"Three"}]` |

## column-groups

The groups over a table's columns, from up to four fields of each column: a run is the columns side by side that share that field and every field before it. Runs come row by row, the top row first, each with a key, its level, its label and its span, which is the order the table's groups slot takes its blocks in. With part keys, each column's names instead, for the table's groupkeys. Sort the columns so those that belong together are side by side.

- **Passed:** list of any
- **Gives:** list of any
- **`by`**: any. The field to group by, or a list of up to four, the top row first.
- **`part`** (may be left out): `"runs"`, `"keys"`. Runs, the default, or each column's names.

| Value | Handed | Gives |
|---|---|---|
| `[{"year":"2025","area":"East"},{"year":"2025","area":"West"},{"year":"2026","area":"West"}]` | `{"by":["year","area"]}` | `[{"key":"1-1","level":1,"label":"2025","span":2},{"key":"1-3","level":1,"label":"2026","span":1},{"key":"2-1","level":2,"label":"East","span":1},{"key":"2-2","level":2,"label":"West","span":1},{"key":"2-3","level":2,"label":"West","span":1}]` |
| `[{"year":"2025","area":"East"}]` | `{"by":["year","area"],"part":"keys"}` | `[["2025","East"]]` |

## compare

True when a number is below, at most, above or at least another. False when either is not a number.

- **Passed:** number
- **Gives:** boolean
- **`is`**: `"below"`, `"at-most"`, `"above"`, `"at-least"`. How the value stands to the other.
- **`than`**: number. The other number.

| Value | Handed | Gives |
|---|---|---|
| `1` | `{"is":"below","than":2}` | `true` |
| `2` | `{"is":"below","than":2}` | `false` |
| `2` | `{"is":"at-most","than":2}` | `true` |
| `3` | `{"is":"above","than":2}` | `true` |
| `2` | `{"is":"at-least","than":3}` | `false` |
| `null` | `{"is":"below","than":2}` | `false` |

## computed

Each item of a list with one more field worked out from two of its fields, by one of a closed list of operations, such as a column a person adds to a table by picking two others. An item without both numbers is left as it is.

- **Passed:** list of any
- **Gives:** list of any
- **`first`**: string (field-of-value). The first field.
- **`second`**: string (field-of-value). The second field.
- **`is`**: `"plus"`, `"minus"`, `"times"`, `"divided"`. The operation.
- **`as`** (may be left out): string. The name of the new field. result when left out.

| Value | Handed | Gives |
|---|---|---|
| `[{"price":3,"count":2}]` | `{"first":"price","second":"count","is":"times","as":"line"}` | `[{"price":3,"count":2,"line":6}]` |
| `null` | `{"first":"a","second":"b","is":"plus"}` | `[]` |

## count

How many items a list holds, or how many fields a group has. With filled, only those that hold something: not left out, null, empty words, an empty list or false, such as how many filters are set. Anything else holds none.

- **Passed:** list of any
- **Gives:** integer
- **`filled`** (may be left out): boolean. Count only the items or fields that hold something.

| Value | Handed | Gives |
|---|---|---|
| `["a","b","c"]` |  | `3` |
| `[]` |  | `0` |
| `null` |  | `0` |
| `{"min":"","max":"950k","genres":[],"signed":false,"words":"sea"}` |  | `5` |
| `{"min":"","max":"950k","genres":[],"signed":false,"words":"sea"}` | `{"filled":true}` | `2` |
| `["a","",0]` | `{"filled":true}` | `2` |

## date-add

A day moved by days, weeks, months or years, such as the day a month from now or the start of the next week's view. A day is its date alone, with no time zone. A month with no such date gives its last day. Anything that is not a day gives nothing.

- **Passed:** string
- **Gives:** string
- **`by`**: integer. How far to move. Less than 0 moves back.
- **`unit`** (may be left out): `"day"`, `"week"`, `"month"`, `"year"`. What by counts. Days when left out.

| Value | Handed | Gives |
|---|---|---|
| `"2026-12-31"` | `{"by":1}` | `"2027-01-01"` |
| `"2026-03-02"` | `{"by":-3}` | `"2026-02-27"` |
| `"2026-12-07"` | `{"by":2,"unit":"week"}` | `"2026-12-21"` |
| `"2026-01-31"` | `{"by":1,"unit":"month"}` | `"2026-02-28"` |
| `"2028-02-29"` | `{"by":1,"unit":"year"}` | `"2029-02-28"` |
| `"2026-02-30"` | `{"by":1}` | `""` |
| `null` | `{"by":1}` | `""` |

## date-at

A day at a time of day, as one moment such as 2026-12-07T09:30, so a calendar and a time column can set one value. The value is a day, or a moment whose day is kept. With no time, the day alone. Split a moment with date-part, date and time.

- **Passed:** any value
- **Gives:** string
- **`time`** (may be left out): string. The time of day, such as 09:30.

| Value | Handed | Gives |
|---|---|---|
| `"2026-12-07"` | `{"time":"09:30"}` | `"2026-12-07T09:30"` |
| `"2026-12-07T09:30"` | `{"time":"17:00"}` | `"2026-12-07T17:00"` |
| `null` |  | `""` |

## date-days

The days of the week or of the month that holds a day, as a list, so a page can draw a week or a month of its own, such as a schedule. Each has date, such as 2026-12-07, the same as its key, and outside, true for a day of another month. A week starts on first, or else on the day the page's language and region start it. With whole, a month is filled out to full weeks. Anything that is not a day or a month gives an empty list. It also gives a run of days from the day (of days, with count), the twelve months or four quarters of its year, each as its first day, or the ten years of its decade, each as its 1 January. With whole, a decade has a year either side. A year alone, such as 2026, is read too.

- **Passed:** string
- **Gives:** list of { key: string, date: string, outside: boolean }
- **`of`**: `"week"`, `"month"`, `"days"`, `"months"`, `"quarters"`, `"decade"`. Which days to give.
- **`first`** (may be left out): `"monday"`, `"tuesday"`, `"wednesday"`, `"thursday"`, `"friday"`, `"saturday"`, `"sunday"`. The day a week starts on. Left out, the page's language and region decide.
- **`whole`** (may be left out): boolean. Fills a month out to full weeks with days of the months either side.
- **`count`** (may be left out): integer. For of days, how many days to give from the day, at most 400.

| Value | Handed | Gives |
|---|---|---|
| `"2026-12-31"` | `{"of":"week","first":"monday"}` | `[{"key":"2026-12-28","date":"2026-12-28","outside":false},{"key":"2026-12-29","date":"2026-12-29","outside":false},{"key":"2026-12-30","date":"2026-12-30","outside":false},{"key":"2026-12-31","date":"2026-12-31","outside":false},{"key":"2027-01-01","date":"2027-01-01","outside":false},{"key":"2027-01-02","date":"2027-01-02","outside":false},{"key":"2027-01-03","date":"2027-01-03","outside":false}]` |
| `"2026-12-31"` | `{"of":"week"}` | `[{"key":"2026-12-27","date":"2026-12-27","outside":false},{"key":"2026-12-28","date":"2026-12-28","outside":false},{"key":"2026-12-29","date":"2026-12-29","outside":false},{"key":"2026-12-30","date":"2026-12-30","outside":false},{"key":"2026-12-31","date":"2026-12-31","outside":false},{"key":"2027-01-01","date":"2027-01-01","outside":false},{"key":"2027-01-02","date":"2027-01-02","outside":false}]` |
| `"2026-12-31"` | `{"of":"week"}` | `[{"key":"2026-12-28","date":"2026-12-28","outside":false},{"key":"2026-12-29","date":"2026-12-29","outside":false},{"key":"2026-12-30","date":"2026-12-30","outside":false},{"key":"2026-12-31","date":"2026-12-31","outside":false},{"key":"2027-01-01","date":"2027-01-01","outside":false},{"key":"2027-01-02","date":"2027-01-02","outside":false},{"key":"2027-01-03","date":"2027-01-03","outside":false}]` |
| `"2026-02"` | `{"of":"month"}` | `[{"key":"2026-02-01","date":"2026-02-01","outside":false},{"key":"2026-02-02","date":"2026-02-02","outside":false},{"key":"2026-02-03","date":"2026-02-03","outside":false},{"key":"2026-02-04","date":"2026-02-04","outside":false},{"key":"2026-02-05","date":"2026-02-05","outside":false},{"key":"2026-02-06","date":"2026-02-06","outside":false},{"key":"2026-02-07","date":"2026-02-07","outside":false},{"key":"2026-02-08","date":"2026-02-08","outside":false},{"key":"2026-02-09","date":"2026-02-09","outside":false},{"key":"2026-02-10","date":"2026-02-10","outside":false},{"key":"2026-02-11","date":"2026-02-11","outside":false},{"key":"2026-02-12","date":"2026-02-12","outside":false},{"key":"2026-02-13","date":"2026-02-13","outside":false},{"key":"2026-02-14","date":"2026-02-14","outside":false},{"key":"2026-02-15","date":"2026-02-15","outside":false},{"key":"2026-02-16","date":"2026-02-16","outside":false},{"key":"2026-02-17","date":"2026-02-17","outside":false},{"key":"2026-02-18","date":"2026-02-18","outside":false},{"key":"2026-02-19","date":"2026-02-19","outside":false},{"key":"2026-02-20","date":"2026-02-20","outside":false},{"key":"2026-02-21","date":"2026-02-21","outside":false},{"key":"2026-02-22","date":"2026-02-22","outside":false},{"key":"2026-02-23","date":"2026-02-23","outside":false},{"key":"2026-02-24","date":"2026-02-24","outside":false},{"key":"2026-02-25","date":"2026-02-25","outside":false},{"key":"2026-02-26","date":"2026-02-26","outside":false},{"key":"2026-02-27","date":"2026-02-27","outside":false},{"key":"2026-02-28","date":"2026-02-28","outside":false}]` |
| `"2026-02-14"` | `{"of":"month","whole":true}` | `[{"key":"2026-02-01","date":"2026-02-01","outside":false},{"key":"2026-02-02","date":"2026-02-02","outside":false},{"key":"2026-02-03","date":"2026-02-03","outside":false},{"key":"2026-02-04","date":"2026-02-04","outside":false},{"key":"2026-02-05","date":"2026-02-05","outside":false},{"key":"2026-02-06","date":"2026-02-06","outside":false},{"key":"2026-02-07","date":"2026-02-07","outside":false},{"key":"2026-02-08","date":"2026-02-08","outside":false},{"key":"2026-02-09","date":"2026-02-09","outside":false},{"key":"2026-02-10","date":"2026-02-10","outside":false},{"key":"2026-02-11","date":"2026-02-11","outside":false},{"key":"2026-02-12","date":"2026-02-12","outside":false},{"key":"2026-02-13","date":"2026-02-13","outside":false},{"key":"2026-02-14","date":"2026-02-14","outside":false},{"key":"2026-02-15","date":"2026-02-15","outside":false},{"key":"2026-02-16","date":"2026-02-16","outside":false},{"key":"2026-02-17","date":"2026-02-17","outside":false},{"key":"2026-02-18","date":"2026-02-18","outside":false},{"key":"2026-02-19","date":"2026-02-19","outside":false},{"key":"2026-02-20","date":"2026-02-20","outside":false},{"key":"2026-02-21","date":"2026-02-21","outside":false},{"key":"2026-02-22","date":"2026-02-22","outside":false},{"key":"2026-02-23","date":"2026-02-23","outside":false},{"key":"2026-02-24","date":"2026-02-24","outside":false},{"key":"2026-02-25","date":"2026-02-25","outside":false},{"key":"2026-02-26","date":"2026-02-26","outside":false},{"key":"2026-02-27","date":"2026-02-27","outside":false},{"key":"2026-02-28","date":"2026-02-28","outside":false}]` |
| `"2026-03"` | `{"of":"month","first":"monday","whole":true}` | `[{"key":"2026-02-23","date":"2026-02-23","outside":true},{"key":"2026-02-24","date":"2026-02-24","outside":true},{"key":"2026-02-25","date":"2026-02-25","outside":true},{"key":"2026-02-26","date":"2026-02-26","outside":true},{"key":"2026-02-27","date":"2026-02-27","outside":true},{"key":"2026-02-28","date":"2026-02-28","outside":true},{"key":"2026-03-01","date":"2026-03-01","outside":false},{"key":"2026-03-02","date":"2026-03-02","outside":false},{"key":"2026-03-03","date":"2026-03-03","outside":false},{"key":"2026-03-04","date":"2026-03-04","outside":false},{"key":"2026-03-05","date":"2026-03-05","outside":false},{"key":"2026-03-06","date":"2026-03-06","outside":false},{"key":"2026-03-07","date":"2026-03-07","outside":false},{"key":"2026-03-08","date":"2026-03-08","outside":false},{"key":"2026-03-09","date":"2026-03-09","outside":false},{"key":"2026-03-10","date":"2026-03-10","outside":false},{"key":"2026-03-11","date":"2026-03-11","outside":false},{"key":"2026-03-12","date":"2026-03-12","outside":false},{"key":"2026-03-13","date":"2026-03-13","outside":false},{"key":"2026-03-14","date":"2026-03-14","outside":false},{"key":"2026-03-15","date":"2026-03-15","outside":false},{"key":"2026-03-16","date":"2026-03-16","outside":false},{"key":"2026-03-17","date":"2026-03-17","outside":false},{"key":"2026-03-18","date":"2026-03-18","outside":false},{"key":"2026-03-19","date":"2026-03-19","outside":false},{"key":"2026-03-20","date":"2026-03-20","outside":false},{"key":"2026-03-21","date":"2026-03-21","outside":false},{"key":"2026-03-22","date":"2026-03-22","outside":false},{"key":"2026-03-23","date":"2026-03-23","outside":false},{"key":"2026-03-24","date":"2026-03-24","outside":false},{"key":"2026-03-25","date":"2026-03-25","outside":false},{"key":"2026-03-26","date":"2026-03-26","outside":false},{"key":"2026-03-27","date":"2026-03-27","outside":false},{"key":"2026-03-28","date":"2026-03-28","outside":false},{"key":"2026-03-29","date":"2026-03-29","outside":false},{"key":"2026-03-30","date":"2026-03-30","outside":false},{"key":"2026-03-31","date":"2026-03-31","outside":false},{"key":"2026-04-01","date":"2026-04-01","outside":true},{"key":"2026-04-02","date":"2026-04-02","outside":true},{"key":"2026-04-03","date":"2026-04-03","outside":true},{"key":"2026-04-04","date":"2026-04-04","outside":true},{"key":"2026-04-05","date":"2026-04-05","outside":true}]` |
| `""` | `{"of":"week"}` | `[]` |
| `null` | `{"of":"month"}` | `[]` |
| `"2026"` | `{"of":"quarters"}` | `[{"key":"2026-01-01","date":"2026-01-01","outside":false},{"key":"2026-04-01","date":"2026-04-01","outside":false},{"key":"2026-07-01","date":"2026-07-01","outside":false},{"key":"2026-10-01","date":"2026-10-01","outside":false}]` |

## date-gap

How many whole seconds, minutes, hours or days from one day or moment to another, such as the seconds left to hand to the time-left behaviour. Less than 0 when the other is earlier. 0 when either is not a day or a moment.

- **Passed:** string
- **Gives:** integer
- **`to`**: string. The later day or moment.
- **`unit`** (may be left out): `"seconds"`, `"minutes"`, `"hours"`, `"days"`. What is counted. Seconds when left out.

| Value | Handed | Gives |
|---|---|---|
| `"2026-12-07T09:00"` | `{"to":"2026-12-07T10:30","unit":"minutes"}` | `90` |
| `"2026-12-07"` | `{"to":"2026-12-10","unit":"days"}` | `3` |
| `null` | `{"to":"2026-12-10"}` | `0` |

## date-part

One part of a day, as words: its year, its month such as 2026-12, its month of the year such as 12 or 03, its day of the month, its day of the week from 1 for Monday, or its ISO week number. A month alone, such as 2026-12, has a year and a month. So does a quarter, such as 2026-Q3, which is its first month, and a year, which is its January. Anything else gives nothing. A moment, such as 2026-12-07T09:30, also has its date, its time, its hour, its minute, its second and its quarter. One with a time zone is read in the reader's own.

- **Passed:** string
- **Gives:** string
- **`part`**: `"year"`, `"month"`, `"month-of-year"`, `"day"`, `"weekday"`, `"week"`, `"quarter"`, `"date"`, `"time"`, `"hour"`, `"minute"`, `"second"`. The part to give.

| Value | Handed | Gives |
|---|---|---|
| `"2026-03-07"` | `{"part":"year"}` | `"2026"` |
| `"2026-03-07"` | `{"part":"month"}` | `"2026-03"` |
| `"2026-03"` | `{"part":"month-of-year"}` | `"03"` |
| `"2026-03-07"` | `{"part":"day"}` | `"7"` |
| `"2026-12-07"` | `{"part":"weekday"}` | `"1"` |
| `"2026-12-13"` | `{"part":"weekday"}` | `"7"` |
| `"2027-01-01"` | `{"part":"week"}` | `"53"` |
| `"2026-12-28"` | `{"part":"week"}` | `"53"` |
| `"2027-01-04"` | `{"part":"week"}` | `"1"` |
| `"2026-03"` | `{"part":"day"}` | `""` |
| `null` | `{"part":"year"}` | `""` |
| `"2026-06-15T09:30"` | `{"part":"time"}` | `"09:30"` |

## date-test

True when a day is before, on or before, the same as, on or after, or after another, such as whether a task is overdue. False when either is not a day. It also compares two times of day, such as 09:00 and 17:30, and two moments. With a time on only one of two, their days are compared.

- **Passed:** string
- **Gives:** boolean
- **`is`**: `"before"`, `"on-or-before"`, `"same"`, `"on-or-after"`, `"after"`. How the value stands to the other day.
- **`than`**: string. The other day, such as 2026-12-07.

| Value | Handed | Gives |
|---|---|---|
| `"2026-12-06"` | `{"is":"before","than":"2026-12-07"}` | `true` |
| `"2026-12-07"` | `{"is":"before","than":"2026-12-07"}` | `false` |
| `"2026-12-07"` | `{"is":"on-or-before","than":"2026-12-07"}` | `true` |
| `"2026-12-07"` | `{"is":"same","than":"2026-12-07"}` | `true` |
| `"2027-01-01"` | `{"is":"after","than":"2026-12-31"}` | `true` |
| `"2026-12-07"` | `{"is":"on-or-after","than":"2026-12-07"}` | `true` |
| `""` | `{"is":"same","than":""}` | `false` |
| `null` | `{"is":"before","than":"2026-12-07"}` | `false` |
| `"17:00"` | `{"is":"before","than":"09:00"}` | `false` |

## day-refusal

Why a day cannot be picked, in the page's own words, or nothing when it can. It reads the same list of days as the calendar, so a date typed in a date-field is held to what the calendar shows. With from it looks at every day from that one to this, since a range never passes over a day that cannot be picked. A day is its date alone, such as 2026-12-25, with no time zone. The open-day rule judges it, so this says as a day is typed what an open-day constraint on the action says when the form is sent.

- **Passed:** any value
- **Gives:** string
- **`in`**: any. The days that cannot be picked: a list of groups with date, the last day of a run in to, and reason.
- **`from`** (may be left out): any. The first day of a range this day ends. Left out or empty, only the day itself is looked at.

| Value | Handed | Gives |
|---|---|---|
| `"2026-12-25"` | `{"in":[{"date":"2026-12-25","reason":"Closed"}],"from":"2026-12-28"}` | `"Closed"` |
| `"2026-12-25"` | `{"in":[{"date":"2026-12-24","to":"2026-12-26","reason":"Closed"}]}` | `"Closed"` |
| `"2026-12-27"` | `{"in":[{"date":"2026-12-24","to":"2026-12-26","reason":"Closed"}]}` | `""` |
| `"2026-12-28"` | `{"in":[{"date":"2026-12-25","reason":"Closed"}],"from":"2026-12-20"}` | `"Closed"` |
| `"2026-12-28"` | `{"in":[{"date":"2026-12-25","reason":"Closed"}],"from":"2026-12-26"}` | `""` |
| `""` | `{"in":[{"date":"2026-12-25","reason":"Closed"}]}` | `""` |
| `"2026-12-25"` | `{"in":null}` | `""` |

## divided

A number divided by another, such as a part by the whole for a share, or records by a page size for a count of pages. With round it gives a whole number. Dividing by 0, or a value that is not a number, gives 0.

- **Passed:** number
- **Gives:** number
- **`by`**: number. The number to divide by.
- **`round`** (may be left out): `"down"`, `"up"`, `"nearest"`. Rounds to a whole number. Left out, nothing is rounded.

| Value | Handed | Gives |
|---|---|---|
| `10` | `{"by":4}` | `2.5` |
| `95` | `{"by":10,"round":"up"}` | `10` |
| `95` | `{"by":10,"round":"down"}` | `9` |
| `95` | `{"by":10,"round":"nearest"}` | `10` |
| `3` | `{"by":0}` | `0` |
| `null` | `{"by":4}` | `0` |

## dropped

The items of a list whose key is none of the keys, in the list's own order. An item's key is its key field, as words, or the item itself when it has none.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`keys`**: list of any. The keys to take out.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","label":"A"},{"key":"b","label":"B"},{"key":"c","label":"C"}]` | `{"keys":["c","a"]}` | `[{"key":"b","label":"B"}]` |
| `["a","b","c"]` | `{"keys":["b","z"]}` | `["a","c"]` |
| `[{"key":"a","label":"A"},{"key":"b","label":"B"},{"key":"c","label":"C"}]` | `{"keys":[]}` | `[{"key":"a","label":"A"},{"key":"b","label":"B"},{"key":"c","label":"C"}]` |
| `null` | `{"keys":["a"]}` | `[]` |

## equals

True when two values are the same.

- **Passed:** any value
- **Gives:** boolean
- **`to`**: any. The value to compare with.

| Value | Handed | Gives |
|---|---|---|
| `"a"` | `{"to":"a"}` | `true` |
| `"a"` | `{"to":"b"}` | `false` |
| `2` | `{"to":2}` | `true` |
| `"2"` | `{"to":2}` | `false` |
| `""` | `{"to":""}` | `true` |

## first-unread

The key of the first of the last so many items of a list, such as the first message not yet read, to put a marker before. Empty when the count is nothing, so no marker shows.

- **Passed:** list of any
- **Gives:** string
- **`count`**: number. How many items at the end are unread.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a"},{"key":"b"},{"key":"c"}]` | `{"count":2}` | `"b"` |
| `[{"key":"a"}]` | `{"count":0}` | `""` |
| `[{"key":"a"}]` | `{"count":5}` | `"a"` |

## grid-pages

How many pages a data grid's rows fill at a size, at least 1, so the grid can say "2 of 5" and knows its last page. With no size, or one that is not a whole number above 0, it is 1.

- **Passed:** any value
- **Gives:** integer
- **`size`**: any. How many rows are on a page.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"size":2}` | `2` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"size":0}` | `1` |
| `null` | `{"size":2}` | `1` |

## grid-rows

Slice or paginate a list: one page of its rows from a page number and a page size, put in order by one column first, as a data grid shows them. Each row has a key and its cells in the order of the columns. Numbers are put in order as numbers and words by their letters, the same in every language. With direction descending the order is turned round; a column not in the list, or no direction, keeps the rows as they were, and rows that are the same in that column keep their own order. Pages count from 1; with no size every row is on page 1, and a page past the end is the last page. Ask for one part: rows, the rows on the page, or keys, their keys. grid-pages says how many pages there are.

- **Passed:** any value
- **Gives:** list of any
- **`by`** (may be left out): any. The key of the column to sort by. Empty, the rows keep their order.
- **`columns`**: any. The columns, in order, each with a key, so the place of the column is known.
- **`direction`** (may be left out): any. ascending or descending. Anything else keeps the order.
- **`page`** (may be left out): any. The page shown, from 1.
- **`size`** (may be left out): any. How many rows are on a page. Left out or not a whole number above 0, every row is on one page.
- **`part`**: any. Which part to give: rows or keys.
- **`level`** (may be left out): any. The name of the field of a row that says how deep it is, from 1, for rows drawn as a tree: rows are then put in order among those under the same one, and each keeps the rows under it.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"by":"age","direction":"ascending","part":"rows"}` | `[{"key":"c","cells":["Arya",11]},{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]}]` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"by":"name","direction":"descending","part":"rows"}` | `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"by":"name","direction":"ascending","part":"keys"}` | `["c","b","a"]` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"by":"","direction":"ascending","part":"keys"}` | `["a","b","c"]` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"by":"age","direction":"none","part":"keys"}` | `["a","b","c"]` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"by":"age","direction":"ascending","page":2,"size":2,"part":"keys"}` | `["b"]` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"page":9,"size":2,"part":"keys"}` | `["c"]` |
| `null` | `{"columns":[{"key":"name"},{"key":"age"}],"part":"rows"}` | `[]` |
| `[{"key":"a","cells":["Jon",14]},{"key":"b","cells":["Cersei",31]},{"key":"c","cells":["Arya",11]}]` | `{"columns":[{"key":"name"},{"key":"age"}],"part":"other"}` | `[]` |
| `[{"key":"b","level":1,"cells":["Books"]},{"key":"z","level":2,"cells":["Zoo"]},{"key":"a","level":2,"cells":["Atlas"]},{"key":"m","level":1,"cells":["Art"]}]` | `{"columns":[{"key":"name"}],"by":"name","direction":"ascending","level":"level","part":"keys"}` | `["m","b","a","z"]` |

## grouped

A list split into groups by one field: each group has the field's value as its key, and its items in the list's own order. Groups come in the order they are first met, so sort the list first for another order. Items with no value are one group with an empty key, last. A field that is a list or a group is no value. With total set to a field, each group also has the sum of that field's numbers as its total, so the groups can be sorted by it. With part, the field holds a day or a moment, and the items are grouped by its day or its month.

- **Passed:** list of any
- **Gives:** list of any
- **`by`**: string (field-of-value). The name of the field to group by.
- **`total`** (may be left out): string (field-of-value). The name of a number field to add up in each group. An item with no number there counts as nothing.
- **`part`** (may be left out): `"day"`, `"month"`. Groups by the day or the month of the moment the field holds, such as the day a message was sent.

| Value | Handed | Gives |
|---|---|---|
| `[{"genre":"history","n":1},{"n":2},{"genre":"poetry","n":3},{"genre":"history","n":4}]` | `{"by":"genre"}` | `[{"key":"history","items":[{"genre":"history","n":1},{"genre":"history","n":4}]},{"key":"poetry","items":[{"genre":"poetry","n":3}]},{"key":"","items":[{"n":2}]}]` |
| `[{"genre":"history","n":1},{"n":2},{"genre":"poetry","n":"3"},{"genre":"history","n":4.5}]` | `{"by":"genre","total":"n"}` | `[{"key":"history","items":[{"genre":"history","n":1},{"genre":"history","n":4.5}],"total":5.5},{"key":"poetry","items":[{"genre":"poetry","n":"3"}],"total":0},{"key":"","items":[{"n":2}],"total":2}]` |
| `null` | `{"by":"genre"}` | `[]` |

## grouped-levels

A list grouped by up to four fields, as one flat list in the order a tree is drawn: a row for each group, one level for each field, and under the last level its items. Every row has a key and its level, so the same list repeats a table's cells and is its levels. A group row has the group's name as its label, the number of items under it as its count, and each total under the field's own name. An item keeps its fields, with the field named by leaf as its label. Groups come in the order they are first met, so sort the list first; items with no value are one group with an empty name, last.

- **Passed:** list of any
- **Gives:** list of any
- **`by`**: any. The field to group by, or a list of up to four, the outermost first.
- **`total`** (may be left out): any. A number field to add up for each group, or a list of up to twelve. None may be named key, level, label, count or open.
- **`leaf`** (may be left out): string (field-of-value). The field of an item that labels its row.
- **`leaves`** (may be left out): boolean. False gives the group rows alone, as a summary.
- **`open`** (may be left out): number. How many levels start open. All of them when left out.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","region":"East","sales":2,"who":"Ann"},{"key":"b","region":"West","sales":3,"who":"Bo"},{"key":"c","region":"East","sales":4,"who":"Cy"}]` | `{"by":"region","total":"sales","leaf":"who"}` | `[{"key":"/East","level":1,"label":"East","count":2,"sales":6},{"key":"a","region":"East","sales":2,"who":"Ann","level":2,"label":"Ann"},{"key":"c","region":"East","sales":4,"who":"Cy","level":2,"label":"Cy"},{"key":"/West","level":1,"label":"West","count":1,"sales":3},{"key":"b","region":"West","sales":3,"who":"Bo","level":2,"label":"Bo"}]` |
| `[{"year":"2025","half":"first","n":1},{"year":"2025","half":"second","n":2}]` | `{"by":["year","half"],"total":["n"],"leaves":false,"open":0}` | `[{"key":"/2025","level":1,"label":"2025","count":2,"n":3,"open":false},{"key":"/2025/first","level":2,"label":"first","count":1,"n":1},{"key":"/2025/second","level":2,"label":"second","count":1,"n":2}]` |
| `null` | `{"by":"region"}` | `[]` |

## holds

True when a list holds a value, such as whether a row's key is among the chosen ones.

- **Passed:** any value
- **Gives:** boolean
- **`item`**: any. The value to look for.

| Value | Handed | Gives |
|---|---|---|
| `["a","b"]` | `{"item":"b"}` | `true` |
| `["a","b"]` | `{"item":"c"}` | `false` |
| `null` | `{"item":"a"}` | `false` |

## holds-all

True when a list holds every one of some values, and there is at least one, as the box that ticks every row of a grid is ticked when each row is.

- **Passed:** any value
- **Gives:** boolean
- **`all`**: any. The values to look for.

| Value | Handed | Gives |
|---|---|---|
| `["a","b","c"]` | `{"all":["a","b"]}` | `true` |
| `["a"]` | `{"all":["a","b"]}` | `false` |
| `["a"]` | `{"all":[]}` | `false` |
| `null` | `{"all":["a"]}` | `false` |

## holds-part

True when a list holds some of a few values but not every one, as the box that ticks every row of a grid shows it is part ticked.

- **Passed:** any value
- **Gives:** boolean
- **`all`**: any. The values to look for.

| Value | Handed | Gives |
|---|---|---|
| `["a"]` | `{"all":["a","b"]}` | `true` |
| `["a","b"]` | `{"all":["a","b"]}` | `false` |
| `["c"]` | `{"all":["a","b"]}` | `false` |
| `null` | `{"all":["a"]}` | `false` |

## join

Words put together with a space between them, or with the separator named in between, leaving out any that are empty, such as the words of a button and the item it acts on, or a place and a total. Each part is the page's own words or a number, so nothing is typed. A list is its items, each a part.

- **Passed:** any value
- **Gives:** string
- **`with`**: any. What comes after the value.
- **`then`** (may be left out): any. What comes after that.
- **`last`** (may be left out): any. What comes last.
- **`between`** (may be left out): `"space"`, `"none"`, `"hyphen"`, `"comma"`, `"slash"`, `"dash"`, `"dot"`, `"colon"`. What is put between the parts: a space when left out, nothing, a hyphen, a comma and a space, a slash, a dash with spaces, or a middle dot with spaces, or a colon, as between hours and minutes.

| Value | Handed | Gives |
|---|---|---|
| `"Move up"` | `{"with":"Milk"}` | `"Move up Milk"` |
| `"Position"` | `{"with":2,"then":"of","last":5}` | `"Position 2 of 5"` |
| `""` | `{"with":"Milk"}` | `"Milk"` |
| `null` | `{"with":"Milk","then":""}` | `"Milk"` |
| `"2026"` | `{"with":"12","between":"hyphen"}` | `"2026-12"` |
| `"Mon"` | `{"with":"7","between":"comma"}` | `"Mon, 7"` |
| `"9"` | `{"with":"17","between":"dash"}` | `"9 – 17"` |
| `"a"` | `{"with":"","then":"b","between":"slash"}` | `"a/b"` |
| `1` | `{"with":2,"between":"none"}` | `"12"` |
| `"a"` | `{"with":"b","between":"dot"}` | `"a · b"` |
| `["Ada","Grace"]` | `{"with":"","between":"comma"}` | `"Ada, Grace"` |

## kept

The items of a list whose key is one of the keys, in the list's own order. An item's key is its key field, as words, or the item itself when it has none.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`keys`**: list of any. The keys to keep.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","label":"A"},{"key":"b","label":"B"},{"key":"c","label":"C"}]` | `{"keys":["c","a"]}` | `[{"key":"a","label":"A"},{"key":"c","label":"C"}]` |
| `["a","b","c"]` | `{"keys":["b"]}` | `["b"]` |
| `[{"key":"a","label":"A"},{"key":"b","label":"B"},{"key":"c","label":"C"}]` | `{"keys":[]}` | `[]` |
| `null` | `{"keys":["a"]}` | `[]` |

## keys

The key of each item of a list, as words, in order. An item with no key field is left out.

- **Passed:** list of any
- **Gives:** list of string

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","label":"A"},{"key":"b","label":"B"},{"key":"c","label":"C"}]` |  | `["a","b","c"]` |
| `[{"key":1},{"label":"none"},"loose"]` |  | `["1"]` |
| `null` |  | `[]` |

## least

The smallest of the numbers in a list, such as the low end of a scale. An item that is not a number is left out, and a list with no number gives 0. With of set to a field, the smallest of that field across the items.

- **Passed:** list of any
- **Gives:** number
- **`of`** (may be left out): string (field-of-value). The name of a number field of each item to use, in place of the items themselves.

| Value | Handed | Gives |
|---|---|---|
| `[1,3,8]` |  | `1` |
| `[{"n":2},{"n":6},{"n":"9"},{"n":4}]` | `{"of":"n"}` | `2` |
| `[4,"x",null,-1]` |  | `-1` |
| `[]` |  | `0` |
| `null` |  | `0` |

## match

One value when the value is the same as another, or as any of a list of others, and a second value when it is not, so a composition can turn one of its settings into a setting of a part without a formula. A value that is itself a list is compared with "to" whole.

- **Passed:** any value
- **Gives:** any
- **`to`**: any. The value to compare with, or a list of them, meaning any of them.
- **`then`**: any. What to give when the two are the same.
- **`else`**: any. What to give when they are not.

| Value | Handed | Gives |
|---|---|---|
| `"rail"` | `{"to":"rail","then":"rail","else":"side"}` | `"rail"` |
| `"hide"` | `{"to":"rail","then":"rail","else":"side"}` | `"side"` |
| `null` | `{"to":"rail","then":"rail","else":"side"}` | `"side"` |
| `2` | `{"to":"2","then":true,"else":false}` | `false` |
| `"b"` | `{"to":["a","b"],"then":true,"else":false}` | `true` |
| `"c"` | `{"to":["a","b"],"then":true,"else":false}` | `false` |
| `"b"` | `{"to":["b"],"then":true,"else":false}` | `true` |
| `"a"` | `{"to":[],"then":true,"else":false}` | `false` |
| `["a","b"]` | `{"to":["a","b"],"then":true,"else":false}` | `true` |

## most

The largest of the numbers in a list, such as the high end of a scale or the longest bar. An item that is not a number is left out, and a list with no number gives 0. With of set to a field, the largest of that field across the items.

- **Passed:** list of any
- **Gives:** number
- **`of`** (may be left out): string (field-of-value). The name of a number field of each item to use, in place of the items themselves.

| Value | Handed | Gives |
|---|---|---|
| `[1,3,8]` |  | `8` |
| `[{"n":2},{"n":6},{"n":"9"},{"n":4}]` | `{"of":"n"}` | `6` |
| `[4,"x",null,-1]` |  | `4` |
| `[]` |  | `0` |
| `null` |  | `0` |

## moved

A list with one item moved from one place to another, both counted from 1, as a person puts a list in a new order. A place outside the list gives the list as it was.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`from`**: integer. The place the item was at, from 1.
- **`to`**: integer. The place it goes to, from 1.

| Value | Handed | Gives |
|---|---|---|
| `["a","b","c"]` | `{"from":1,"to":3}` | `["b","c","a"]` |
| `["a","b","c"]` | `{"from":3,"to":2}` | `["a","c","b"]` |
| `["a","b","c"]` | `{"from":2,"to":9}` | `["a","b","c"]` |
| `null` | `{"from":1,"to":2}` | `[]` |

## not

True when a value is not true: false, left out, or anything else.

- **Passed:** boolean
- **Gives:** boolean

| Value | Handed | Gives |
|---|---|---|
| `true` |  | `false` |
| `false` |  | `true` |
| `null` |  | `true` |

## now

The day, the time or the moment on the reader's clock as it is asked, such as for a Today button or a Now link that sets a value. It takes no notice of the value handed to it. It is worked out when the value is, so it does not tick: a clock that runs is the time-left behaviour. A page drawn on a server shows the server's clock until it wakes.

- **Passed:** any value
- **Gives:** string
- **`part`** (may be left out): `"date"`, `"time"`, `"moment"`. The day such as 2026-12-07, the time such as 09:30, or both. The day when left out.
- **`at`** (may be left out): string. A day or a moment to read in place of the clock.

| Value | Handed | Gives |
|---|---|---|
| `null` | `{"at":"2026-12-07T09:30"}` | `"2026-12-07"` |
| `null` | `{"at":"2026-12-07T09:30","part":"time"}` | `"09:30"` |

## number-run

The whole numbers from the value to another, as a list, such as the years a list offers or the cells of a chart. Each has a number and the same number as its key. It runs down when the other is lower. At most 1000.

- **Passed:** integer
- **Gives:** list of { key: string, number: integer }
- **`to`**: integer. The last number.
- **`step`** (may be left out): integer. How far apart. 1 when left out.

| Value | Handed | Gives |
|---|---|---|
| `2026` | `{"to":2028}` | `[{"key":"2026","number":2026},{"key":"2027","number":2027},{"key":"2028","number":2028}]` |
| `null` | `{"to":3}` | `[{"key":"0","number":0},{"key":"1","number":1},{"key":"2","number":2},{"key":"3","number":3}]` |

## numbered

Each item of a list with its place from 1, in the field place, odd for every other one from the first, and last for the final one, such as the sides of a timeline that alternate. With next, the named field of the item after is in next. With reverse true the list is turned round first, from the last to the first.

- **Passed:** list of any
- **Gives:** list of any
- **`next`** (may be left out): string (field-of-value). A field of the following item to read.
- **`reverse`** (may be left out): boolean. With true the items are given from the last to the first, and their place is counted in that order.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a"},{"key":"b"}]` | `{"reverse":true}` | `[{"key":"b","place":1,"odd":true,"last":false},{"key":"a","place":2,"odd":false,"last":true}]` |
| `[{"loading":false},{"loading":true}]` | `{"next":"loading"}` | `[{"loading":false,"place":1,"odd":true,"last":false,"next":true},{"loading":true,"place":2,"odd":false,"last":true}]` |
| `null` |  | `[]` |

## or

The value, or another when the value is left out or empty, so a composition can give a setting a default the page may change.

- **Passed:** any value
- **Gives:** any
- **`else`**: any. What to give when the value is left out or empty.

| Value | Handed | Gives |
|---|---|---|
| `"warning"` | `{"else":"info"}` | `"warning"` |
| `null` | `{"else":"info"}` | `"info"` |
| `""` | `{"else":"compact"}` | `"compact"` |
| `0` | `{"else":3}` | `0` |
| `false` | `{"else":true}` | `false` |

## ordered

The items of a list put in the order of a list of their keys, as a list a person put in order shows. An item whose key is not in the order comes after, in its own place in the list. A key with no item is passed over. With no order, the list as it was.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`by`**: any. The keys of the items, in the order to show them.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a"},{"key":"b"},{"key":"c"}]` | `{"by":["c","a","b"]}` | `[{"key":"c"},{"key":"a"},{"key":"b"}]` |
| `[{"key":"a"},{"key":"b"},{"key":"c"}]` | `{"by":["b","x"]}` | `[{"key":"b"},{"key":"a"},{"key":"c"}]` |
| `[{"key":"a"},{"key":"b"}]` | `{"by":[]}` | `[{"key":"a"},{"key":"b"}]` |
| `null` | `{"by":["a"]}` | `[]` |

## page-range

The first or the last record a page shows, for a range line in a pager such as "11-20 of 95". The value is the page, counted from 1. Put each end in a blank of one word, such as "{from}-{to} of {count}". With nothing to show both are 0, and a page past the end is the last page.

- **Passed:** any value
- **Gives:** integer
- **`size`**: any. How many records are on a page.
- **`total`**: any. How many records there are.
- **`end`** (may be left out): `"first"`, `"last"`. Which end of the range. The default is first.

| Value | Handed | Gives |
|---|---|---|
| `1` | `{"size":10,"total":100}` | `1` |
| `1` | `{"size":10,"total":100,"end":"last"}` | `10` |
| `10` | `{"size":10,"total":95}` | `91` |
| `12` | `{"size":10,"total":95,"end":"last"}` | `95` |
| `1` | `{"size":10,"total":0}` | `0` |
| `null` | `{"size":"25","total":30,"end":"last"}` | `25` |

## page-step

The page before or after one, held between the first and the last, as the previous and next buttons of a grid move. Pages count from 1.

- **Passed:** any value
- **Gives:** integer
- **`by`**: any. How far to move: -1 for the page before, 1 for the page after.
- **`count`**: any. How many pages there are.

| Value | Handed | Gives |
|---|---|---|
| `2` | `{"by":1,"count":3}` | `3` |
| `3` | `{"by":1,"count":3}` | `3` |
| `1` | `{"by":-1,"count":3}` | `1` |
| `"x"` | `{"by":1,"count":3}` | `2` |

## page-window

The page links a long list needs, from the place of the page being shown and the number of pages: the first and last pages, the ones beside the current page, and a gap where pages are left out, as many pagination controls draw them. It always gives seven places once there are more than seven pages, so the row does not change width as a person moves. With run 4, an end shows four pages and not five (1 2 3 4, a gap, the last), every page is shown up to five, and the row is one place shorter at the ends than in the middle. Ask for one part at a time: the first run, the middle run, the last run, a gap before or after the middle (one item, or none), and the previous and next links (none at an end), and the previous-off and next-off places (one item at the end where the link is not there, so a page that keeps its place can draw it as unavailable). Each link has a key, its number as page, the same number as a label for a formatter to write in the page's language, and its address, which is the address given with the number after it. The address must be a path on this site (one / first, no backslash, space or control character); with anything else, such as a script or another site, it gives no links.

- **Passed:** any value
- **Gives:** any
- **`count`**: any. How many pages there are.
- **`part`**: any. Which part to give: first, middle, last, gap-start, gap-end, previous, next, previous-off or next-off, or all for every page, up to 500.
- **`run`** (may be left out): any. How many pages an end shows: 4 or 5. Left out, 5.
- **`to`**: any. The address of a page, with its number put after it, such as /list?page=.
- **`siblings`** (may be left out): integer. How many pages are drawn each side of the one shown, from 0 to 10. 1 when left out with boundaries given. Given, run is not used.
- **`boundaries`** (may be left out): integer. How many pages are drawn at each end, from 0 to 10. 1 when left out with siblings given.

| Value | Handed | Gives |
|---|---|---|
| `3` | `{"count":10,"part":"first","run":4,"to":"/p?page="}` | `[{"key":"1","label":1,"page":1,"to":"/p?page=1"},{"key":"2","label":2,"page":2,"to":"/p?page=2"},{"key":"3","label":3,"page":3,"to":"/p?page=3"},{"key":"4","label":4,"page":4,"to":"/p?page=4"}]` |
| `9` | `{"count":10,"part":"last","run":4,"to":"/p?page="}` | `[{"key":"7","label":7,"page":7,"to":"/p?page=7"},{"key":"8","label":8,"page":8,"to":"/p?page=8"},{"key":"9","label":9,"page":9,"to":"/p?page=9"},{"key":"10","label":10,"page":10,"to":"/p?page=10"}]` |
| `4` | `{"count":10,"part":"middle","run":4,"to":"/p?page="}` | `[{"key":"3","label":3,"page":3,"to":"/p?page=3"},{"key":"4","label":4,"page":4,"to":"/p?page=4"},{"key":"5","label":5,"page":5,"to":"/p?page=5"}]` |
| `1` | `{"count":5,"part":"first","to":"/p?page="}` | `[{"key":"1","label":1,"page":1,"to":"/p?page=1"},{"key":"2","label":2,"page":2,"to":"/p?page=2"},{"key":"3","label":3,"page":3,"to":"/p?page=3"},{"key":"4","label":4,"page":4,"to":"/p?page=4"},{"key":"5","label":5,"page":5,"to":"/p?page=5"}]` |
| `1` | `{"count":5,"part":"last","to":"/p?page="}` | `[]` |
| `1` | `{"count":5,"part":"gap-end","to":"/p?page="}` | `[]` |
| `1` | `{"count":5,"part":"previous","to":"/p?page="}` | `[]` |
| `1` | `{"count":5,"part":"next","to":"/p?page="}` | `[{"key":"next","page":2,"to":"/p?page=2"}]` |
| `5` | `{"count":5,"part":"next","to":"/p?page="}` | `[]` |
| `1` | `{"count":5,"part":"previous-off","to":"/p?page="}` | `[{"key":"previous-off"}]` |
| `2` | `{"count":5,"part":"previous-off","to":"/p?page="}` | `[]` |
| `5` | `{"count":5,"part":"next-off","to":"/p?page="}` | `[{"key":"next-off"}]` |
| `4` | `{"count":5,"part":"next-off","to":"/p?page="}` | `[]` |
| `5` | `{"count":5,"part":"previous","to":"/p?page="}` | `[{"key":"previous","page":4,"to":"/p?page=4"}]` |
| `1` | `{"count":10,"part":"first","to":"/p?page="}` | `[{"key":"1","label":1,"page":1,"to":"/p?page=1"},{"key":"2","label":2,"page":2,"to":"/p?page=2"},{"key":"3","label":3,"page":3,"to":"/p?page=3"},{"key":"4","label":4,"page":4,"to":"/p?page=4"},{"key":"5","label":5,"page":5,"to":"/p?page=5"}]` |
| `1` | `{"count":10,"part":"gap-end","to":"/p?page="}` | `[{"key":"gap-end"}]` |
| `1` | `{"count":10,"part":"gap-start","to":"/p?page="}` | `[]` |
| `1` | `{"count":10,"part":"last","to":"/p?page="}` | `[{"key":"10","label":10,"page":10,"to":"/p?page=10"}]` |
| `5` | `{"count":10,"part":"first","to":"/p?page="}` | `[{"key":"1","label":1,"page":1,"to":"/p?page=1"}]` |
| `5` | `{"count":10,"part":"gap-start","to":"/p?page="}` | `[{"key":"gap-start"}]` |
| `5` | `{"count":10,"part":"middle","to":"/p?page="}` | `[{"key":"4","label":4,"page":4,"to":"/p?page=4"},{"key":"5","label":5,"page":5,"to":"/p?page=5"},{"key":"6","label":6,"page":6,"to":"/p?page=6"}]` |
| `5` | `{"count":10,"part":"gap-end","to":"/p?page="}` | `[{"key":"gap-end"}]` |
| `5` | `{"count":10,"part":"last","to":"/p?page="}` | `[{"key":"10","label":10,"page":10,"to":"/p?page=10"}]` |
| `8` | `{"count":10,"part":"first","to":"/p?page="}` | `[{"key":"1","label":1,"page":1,"to":"/p?page=1"}]` |
| `8` | `{"count":10,"part":"gap-start","to":"/p?page="}` | `[{"key":"gap-start"}]` |
| `8` | `{"count":10,"part":"middle","to":"/p?page="}` | `[]` |
| `8` | `{"count":10,"part":"gap-end","to":"/p?page="}` | `[]` |
| `8` | `{"count":10,"part":"last","to":"/p?page="}` | `[{"key":"6","label":6,"page":6,"to":"/p?page=6"},{"key":"7","label":7,"page":7,"to":"/p?page=7"},{"key":"8","label":8,"page":8,"to":"/p?page=8"},{"key":"9","label":9,"page":9,"to":"/p?page=9"},{"key":"10","label":10,"page":10,"to":"/p?page=10"}]` |
| `4` | `{"count":10,"part":"first","to":"/p?page="}` | `[{"key":"1","label":1,"page":1,"to":"/p?page=1"},{"key":"2","label":2,"page":2,"to":"/p?page=2"},{"key":"3","label":3,"page":3,"to":"/p?page=3"},{"key":"4","label":4,"page":4,"to":"/p?page=4"},{"key":"5","label":5,"page":5,"to":"/p?page=5"}]` |
| `null` | `{"count":3,"part":"first","to":"/p?page="}` | `[{"key":"1","label":1,"page":1,"to":"/p?page=1"},{"key":"2","label":2,"page":2,"to":"/p?page=2"},{"key":"3","label":3,"page":3,"to":"/p?page=3"}]` |
| `99` | `{"count":3,"part":"previous","to":"/p?page="}` | `[{"key":"previous","page":2,"to":"/p?page=2"}]` |
| `2` | `{"count":0,"part":"first","to":"/p?page="}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"javascript:alert(1)//"}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"javascript:alert(1)//"}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"javascript:alert(1)//"}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"data:text/html,x"}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"data:text/html,x"}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"data:text/html,x"}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"//evil.example/"}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"//evil.example/"}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"//evil.example/"}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"/\\evil.example"}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"/\\evil.example"}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"/\\evil.example"}` | `[]` |
| `2` | `{"count":5,"part":"first","to":" JaVaScRiPt:alert(1)"}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":" JaVaScRiPt:alert(1)"}` | `[]` |
| `2` | `{"count":5,"part":"next","to":" JaVaScRiPt:alert(1)"}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"/ x"}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"/ x"}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"/ x"}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"/\t/evil.example"}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"/\t/evil.example"}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"/\t/evil.example"}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"https://evil.example/?p="}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"https://evil.example/?p="}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"https://evil.example/?p="}` | `[]` |
| `2` | `{"count":5,"part":"first","to":"list?page="}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":"list?page="}` | `[]` |
| `2` | `{"count":5,"part":"next","to":"list?page="}` | `[]` |
| `2` | `{"count":5,"part":"first","to":""}` | `[]` |
| `2` | `{"count":5,"part":"previous","to":""}` | `[]` |
| `2` | `{"count":5,"part":"next","to":""}` | `[]` |
| `10` | `{"count":20,"part":"middle","siblings":0,"to":"/p?page="}` | `[{"key":"10","label":10,"page":10,"to":"/p?page=10"}]` |

## picture-file

The address of a registered picture's own file, from its name, so a link can open the picture at full size. With brand it gives that brand's own picture where the image has one, and the picture every brand shows where it has not. A brand is chosen in the page's style, not known to the drawer, so a page that shows one brand's own picture names that brand here. It reads only the image registry, never the page, so it gives the same on every page of one definition. A name that is not registered gives nothing.

- **Passed:** any value
- **Gives:** string
- **`brand`** (may be left out): any. The id of a brand, such as b. Left out, the picture every brand shows.

| Value | Handed | Gives |
|---|---|---|
| `""` | `{}` | `""` |
| `"not-a-registered-picture"` | `{}` | `""` |
| `"not-a-registered-picture"` | `{"brand":"b"}` | `""` |
| `7` | `{}` | `""` |

## pivot

Records made into a pivot table: a row for each group of the by fields, up to six, as one flat list in the order a tree is drawn, and a column for each group of the across fields, up to two, and each value, up to four. A value is a number field to add up, or a group with field, is and label, where is is sum, count, average, least or most. part says which list to give. rows, the default: each row has a key, its level, its label, the number of records as its count, branch (true where rows are under it), and cells, one for each column, each with the column key and its value, null where no record is. So the rows repeat a table's cells and are its levels. columns: each column with its key, the names over it as group, its label, and total for the columns that add every group across. keys: the names over each column for a table's groupkeys, one more first for the column of row names. groups: the runs of those names, for the table's groups slot. totals: the cells over every record, for a foot. Groups come in the order they are first met, so sort the records first. At most 200 columns are made.

- **Passed:** list of any
- **Gives:** list of any
- **`by`**: any. The name of the field the rows are grouped by, or a list of up to six, the outermost first.
- **`across`** (may be left out): any. The name of the field whose values are the columns, or a list of two, the top one first.
- **`values`**: any. The name of the field to add up, or a list of up to four, each a name or { field, is, label }.
- **`is`** (may be left out): any. How a value with no is of its own is put together: sum, the default, count, average, least or most.
- **`total`** (may be left out): boolean. Adds a column for each value that adds every across group together.
- **`open`** (may be left out): number. How many levels of rows start open. All of them when left out.
- **`part`** (may be left out): `"rows"`, `"columns"`, `"keys"`, `"groups"`, `"totals"`. Which list to give. rows when left out.

| Value | Handed | Gives |
|---|---|---|
| `[{"region":"East","year":"2025","sales":2},{"region":"West","year":"2026","sales":3},{"region":"East","year":"2026","sales":4}]` | `{"by":"region","across":"year","values":"sales"}` | `[{"key":"/East","level":1,"label":"East","count":2,"branch":false,"cells":[{"key":"c1","value":2},{"key":"c2","value":4}]},{"key":"/West","level":1,"label":"West","count":1,"branch":false,"cells":[{"key":"c1","value":null},{"key":"c2","value":3}]}]` |
| `[{"region":"East","year":"2025","sales":2},{"region":"West","year":"2026","sales":3},{"region":"East","year":"2026","sales":4}]` | `{"by":"region","across":"year","values":"sales","part":"columns","total":true}` | `[{"key":"c1","group":["2025"],"label":"sales","field":"sales","is":"sum","total":false},{"key":"c2","group":["2026"],"label":"sales","field":"sales","is":"sum","total":false},{"key":"c3","group":[],"label":"sales","field":"sales","is":"sum","total":true}]` |
| `[{"region":"East","year":"2025","sales":2},{"region":"West","year":"2026","sales":3},{"region":"East","year":"2026","sales":4}]` | `{"by":"region","across":"year","values":"sales","part":"keys"}` | `[[],["2025"],["2026"]]` |
| `[{"region":"East","year":"2025","sales":2},{"region":"West","year":"2026","sales":3},{"region":"East","year":"2026","sales":4}]` | `{"by":"region","across":"year","values":["sales",{"field":"sales","is":"count","label":"Deals"}],"part":"groups"}` | `[{"key":"1-2","level":1,"label":"2025","span":2},{"key":"1-4","level":1,"label":"2026","span":2}]` |
| `[{"region":"East","year":"2025","sales":2},{"region":"West","year":"2026","sales":3},{"region":"East","year":"2026","sales":4}]` | `{"by":"region","across":"year","values":"sales","part":"totals","is":"average"}` | `[{"key":"c1","value":2},{"key":"c2","value":3.5}]` |
| `null` | `{"by":"region","values":"sales"}` | `[]` |

## place-of

The place, counted from 1, of the item with a key in a list, or 0 when no item has it, such as which column a grid is sorted by. With after, that many places come first, such as a column of boxes before the grid's own columns.

- **Passed:** any value
- **Gives:** integer
- **`in`**: any. The list, each item with a key.
- **`after`** (may be left out): any. How many places come before the list. Left out, none.

| Value | Handed | Gives |
|---|---|---|
| `"age"` | `{"in":[{"key":"name"},{"key":"age"}]}` | `2` |
| `"height"` | `{"in":[{"key":"name"},{"key":"age"}]}` | `0` |
| `""` | `{"in":[{"key":"name"},{"key":"age"}]}` | `0` |
| `"age"` | `{"in":[{"key":"name"},{"key":"age"}],"after":1}` | `3` |
| `"height"` | `{"in":[{"key":"name"},{"key":"age"}],"after":1}` | `0` |

## plus

A number with another added, then held between a least and a most when they are given. A value that is not a number counts as 0. Use a negative number to take away, and by 0 with a most for the smaller of two.

- **Passed:** number
- **Gives:** the shape of its value
- **`by`**: number. The number to add.
- **`least`** (may be left out): number. The smallest it may be.
- **`most`** (may be left out): number. The largest it may be.

| Value | Handed | Gives |
|---|---|---|
| `2` | `{"by":3}` | `5` |
| `2` | `{"by":-5}` | `-3` |
| `4` | `{"by":1,"most":4}` | `4` |
| `1` | `{"by":-1,"least":1}` | `1` |
| `7` | `{"by":0,"most":3}` | `3` |
| `null` | `{"by":1.5}` | `1.5` |

## read-number

The number a person typed. It reads digits, commas between groups of three, a full stop for the point, a minus, and k or m at the end for thousand or million, in every language. Words that do not read give nothing, and so does nothing typed. With part unreadable it gives true when something was typed that does not read, so a page can say so. A number given as a number is itself.

- **Passed:** any value
- **Gives:** any
- **`currency`** (may be left out): string. Also reads a money sign before the number, as people type it. A currency code such as EUR reads that currency's signs as the page's language writes them, and any reads any currency symbol, such as $ or €. A minus may come before the sign or after it, -$5 and $-5 both give -5. Left out, a sign does not read.
- **`part`** (may be left out): `"number"`, `"unreadable"`. What to give: the number, the default, or whether the words do not read.

| Value | Handed | Gives |
|---|---|---|
| `"1,800"` |  | `1800` |
| `"950k"` |  | `950000` |
| `"1.2m"` |  | `1200000` |
| `" 2M "` |  | `2000000` |
| `"1.005k"` |  | `1005` |
| `"-5"` |  | `-5` |
| `".5"` |  | `0.5` |
| `"0"` |  | `0` |
| `12.5` |  | `12.5` |
| `""` |  | `null` |
| `null` |  | `null` |
| `"abc"` |  | `null` |
| `"1,80"` |  | `null` |
| `"1.8.0"` |  | `null` |
| `"$5"` |  | `null` |
| `"$1,800"` | `{"currency":"any"}` | `1800` |
| `"€ 950k"` | `{"currency":"any"}` | `950000` |
| `"-$5"` | `{"currency":"any"}` | `-5` |
| `"$-5"` | `{"currency":"any"}` | `-5` |
| `"-$-5"` | `{"currency":"any"}` | `null` |
| `"5$"` | `{"currency":"any"}` | `null` |
| `"$$5"` | `{"currency":"any"}` | `null` |
| `"$"` | `{"currency":"any"}` | `null` |
| `"$5"` | `{"currency":"USD"}` | `5` |
| `"US$5"` | `{"currency":"EUR"}` | `null` |
| `"€5"` | `{"currency":"EUR"}` | `5` |
| `"$5"` | `{"currency":"EUR"}` | `null` |
| `"£5"` | `{"currency":"GBP"}` | `5` |
| `"5"` | `{"currency":"GBP"}` | `5` |
| `"$5"` | `{"currency":"not a code"}` | `null` |
| `"$5"` | `{"currency":"any","part":"unreadable"}` | `false` |
| `"k"` |  | `null` |
| `"9e9"` |  | `null` |
| `"9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999"` |  | `null` |
| `"abc"` | `{"part":"unreadable"}` | `true` |
| `""` | `{"part":"unreadable"}` | `false` |
| `"  "` | `{"part":"unreadable"}` | `false` |
| `null` | `{"part":"unreadable"}` | `false` |
| `"950k"` | `{"part":"unreadable"}` | `false` |
| `"1,80"` | `{"part":"unreadable"}` | `true` |

## share-cells

Cells shared out among the items of a list by their amounts, such as the squares of a waffle chart. Each cell has its key, the key of its item and the item's place from 1, so a page can tone it. The cells add up to count.

- **Passed:** list of any
- **Gives:** list of { key: string, item: string, place: integer }
- **`of`** (may be left out): string (field-of-value). The field with each item's amount.
- **`count`** (may be left out): integer. How many cells. 100 when left out, at most 1000.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","n":2},{"key":"b","n":1}]` | `{"of":"n","count":3}` | `[{"key":"1","item":"a","place":1},{"key":"2","item":"a","place":1},{"key":"3","item":"b","place":2}]` |
| `null` |  | `[]` |

## sorted

The items of a list in order of one field, ascending or descending. Numbers go in order of size, and words in the order of the page's language, with digits inside words read as numbers. An item with no value in the field goes last, both ways, and items that are the same keep their own order. With by empty, or a direction that is neither, the list is as it was.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`by`**: string (field-of-value). The name of the field to sort by. Empty, the list is as it was.
- **`direction`**: string. ascending or descending. Anything else keeps the order.
- **`level`** (may be left out): string (field-of-value). The field that says how deep each item is, from 1, as grouped-levels gives, for a list drawn as a tree: items are then put in order among those under the same one, and each keeps the items under it.

| Value | Handed | Gives |
|---|---|---|
| `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` | `{"by":"pages","direction":"ascending"}` | `[{"key":"d","pages":60},{"key":"a","title":"Volume 10","pages":320},{"key":"e","title":"","pages":320},{"key":"c","title":"Atlas","pages":450},{"key":"b","title":"volume 2","pages":null}]` |
| `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` | `{"by":"pages","direction":"descending"}` | `[{"key":"c","title":"Atlas","pages":450},{"key":"a","title":"Volume 10","pages":320},{"key":"e","title":"","pages":320},{"key":"d","pages":60},{"key":"b","title":"volume 2","pages":null}]` |
| `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` | `{"by":"title","direction":"ascending"}` | `[{"key":"c","title":"Atlas","pages":450},{"key":"b","title":"volume 2","pages":null},{"key":"a","title":"Volume 10","pages":320},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` |
| `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` | `{"by":"title","direction":"descending"}` | `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` |
| `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` | `{"by":"","direction":"ascending"}` | `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` |
| `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` | `{"by":"pages","direction":"none"}` | `[{"key":"a","title":"Volume 10","pages":320},{"key":"b","title":"volume 2","pages":null},{"key":"c","title":"Atlas","pages":450},{"key":"d","pages":60},{"key":"e","title":"","pages":320}]` |
| `[{"key":"o","title":"Öl"},{"key":"z","title":"Zebra"}]` | `{"by":"title","direction":"ascending"}` | `[{"key":"o","title":"Öl"},{"key":"z","title":"Zebra"}]` |
| `[{"key":"o","title":"Öl"},{"key":"z","title":"Zebra"}]` | `{"by":"title","direction":"ascending"}` | `[{"key":"z","title":"Zebra"},{"key":"o","title":"Öl"}]` |
| `null` | `{"by":"pages","direction":"ascending"}` | `[]` |
| `[{"key":"b","level":1,"name":"Books"},{"key":"z","level":2,"name":"Zoo"},{"key":"a","level":2,"name":"Atlas"},{"key":"m","level":1,"name":"Art"}]` | `{"by":"name","direction":"ascending","level":"level"}` | `[{"key":"m","level":1,"name":"Art"},{"key":"b","level":1,"name":"Books"},{"key":"a","level":2,"name":"Atlas"},{"key":"z","level":2,"name":"Zoo"}]` |

## taken

Part of a list: from one place, counted from 1, for a number of items. For one page from a page number and a page size, use grid-rows, since no helper multiplies. Left out, from is 1 and count is every item after it. A place past the end gives an empty list.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`from`** (may be left out): integer. The first place to take, from 1.
- **`count`** (may be left out): integer. How many items to take.

| Value | Handed | Gives |
|---|---|---|
| `["a","b","c","d"]` | `{"from":2,"count":2}` | `["b","c"]` |
| `["a","b","c","d"]` | `{"count":1}` | `["a"]` |
| `["a","b","c","d"]` | `{"from":3}` | `["c","d"]` |
| `["a","b"]` | `{"from":5,"count":1}` | `[]` |
| `["a","b"]` | `{"from":0,"count":-1}` | `[]` |
| `null` | `{}` | `[]` |

## text-changes

Compares two texts, the value as it was and "with" as it is, into changed lines: each with its kind (same, added or removed), its words, and its parts, of which the changed ones are the words the other side does not have. It draws nothing, so what draws it says each kind in words or with a sign, never by colour alone.

- **Passed:** string
- **Gives:** list of { key: string, kind: any, text: string, parts: list of object }
- **`with`**: any. The text as it is now.

| Value | Handed | Gives |
|---|---|---|
| `"a"` | `{"with":"a"}` | `[{"key":"1","kind":"same","text":"a","parts":[{"text":"a","changed":false}]}]` |
| `"one two"` | `{"with":"one six"}` | `[{"key":"1","kind":"removed","text":"one two","parts":[{"text":"one ","changed":false},{"text":"two","changed":true}]},{"key":"2","kind":"added","text":"one six","parts":[{"text":"one ","changed":false},{"text":"six","changed":true}]}]` |
| `""` | `{"with":"new"}` | `[{"key":"1","kind":"added","text":"new","parts":[{"text":"new","changed":false}]}]` |

## text-direction

Which way a language is written: ltr or rtl. The value is a language tag, and left out it is the page's language.

- **Passed:** any value
- **Gives:** string

| Value | Handed | Gives |
|---|---|---|
| `"ar"` |  | `"rtl"` |
| `null` |  | `"ltr"` |

## time-out

True when an hour or a time of day is outside the first and the last allowed, so a column of hours or minutes can mark it unavailable. The value is a time such as 09:30, or an hour, as 9 or "09". For a column of minutes hand each minute as the value and the chosen hour as hour. An hour alone is outside only when none of its minutes is allowed. With period the hour is of a 12 hour clock. With no hour yet, or no limit, nothing is outside.

- **Passed:** any value
- **Gives:** boolean
- **`min`** (may be left out): string. The first time allowed, such as 09:00.
- **`max`** (may be left out): string. The last time allowed, such as 17:30.
- **`period`** (may be left out): `"am"`, `"pm"`. Which half of the day an hour of a 12 hour clock is in.
- **`hour`** (may be left out): string. The chosen hour, when the value is a minute of it.

| Value | Handed | Gives |
|---|---|---|
| `"08:59"` | `{"min":"09:00","max":"17:30"}` | `true` |
| `"17:30"` | `{"min":"09:00","max":"17:30"}` | `false` |
| `45` | `{"max":"17:30","hour":"17"}` | `true` |
| `"17"` | `{"max":"17:30"}` | `false` |
| `"8"` | `{"min":"09:00","period":"pm"}` | `false` |
| `15` | `{"min":"09:00","hour":""}` | `false` |
| `null` | `{}` | `false` |

## times

A number multiplied by another, such as a price by a quantity or a share by 100. A value that is not a number counts as 0.

- **Passed:** number
- **Gives:** number
- **`by`**: number. The number to multiply by.

| Value | Handed | Gives |
|---|---|---|
| `3` | `{"by":4}` | `12` |
| `0.25` | `{"by":100}` | `25` |
| `2` | `{"by":-1.5}` | `-3` |
| `null` | `{"by":4}` | `0` |

## toggled

A list with a value taken out when it holds it, and put at the end when it does not, as a person ticks and unticks a row.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`item`**: any. The value to put in or take out.

| Value | Handed | Gives |
|---|---|---|
| `["a","b"]` | `{"item":"b"}` | `["a"]` |
| `["a"]` | `{"item":"c"}` | `["a","c"]` |
| `null` | `{"item":"a"}` | `["a"]` |

## tone-for

Turns a stable id (a person, a team, a topic) into one of the eight data colours, so the same id always gets the same colour in every brand and on every platform.

- **Passed:** any value
- **Gives:** any

| Value | Handed | Gives |
|---|---|---|
| `"ada"` | `{}` | `"data-7"` |
| `"grace"` | `{}` | `"data-1"` |
| `""` | `{}` | `"data-1"` |
| `"user-42"` | `{}` | `"data-1"` |
| `"team/blue"` | `{}` | `"data-5"` |
| `"é"` | `{}` | `"data-2"` |
| `7` | `{}` | `"data-8"` |

## total

The sum of the numbers in a list. An item that is not a number counts as nothing, and an empty list gives 0. With of set to a field, the sum of that field's numbers across the items.

- **Passed:** list of any
- **Gives:** number
- **`of`** (may be left out): string (field-of-value). The name of a number field of each item to add up, in place of the items themselves.
- **`times`** (may be left out): string (field-of-value). A second field of each item, multiplied with the first before adding up, such as a price and a quantity.

| Value | Handed | Gives |
|---|---|---|
| `[{"genre":"history","n":1},{"n":2.5},{"n":"4"},8]` | `{"of":"n"}` | `3.5` |
| `[1,2,3.5]` |  | `6.5` |
| `[4,"x",null,-1]` |  | `3` |
| `[]` |  | `0` |
| `null` |  | `0` |

## values

What a field holds across a list, each once, in order: numbers by size and words in the order of the page's language, such as the choices a filter offers. A field that is a list gives each of its names. An item with no value gives none.

- **Passed:** list of any
- **Gives:** list of any
- **`field`**: string (field-of-value). The name of the field.

| Value | Handed | Gives |
|---|---|---|
| `[{"genre":"history","themes":["classic","new"],"copies":4},{"genre":"poetry","themes":["classic"],"copies":12},{"genre":"history","copies":2},{"genre":""}]` | `{"field":"genre"}` | `["history","poetry"]` |
| `[{"genre":"history","themes":["classic","new"],"copies":4},{"genre":"poetry","themes":["classic"],"copies":12},{"genre":"history","copies":2},{"genre":""}]` | `{"field":"themes"}` | `["classic","new"]` |
| `[{"genre":"history","themes":["classic","new"],"copies":4},{"genre":"poetry","themes":["classic"],"copies":12},{"genre":"history","copies":2},{"genre":""}]` | `{"field":"copies"}` | `[2,4,12]` |
| `[{"genre":"history","themes":["classic","new"],"copies":4},{"genre":"poetry","themes":["classic"],"copies":12},{"genre":"history","copies":2},{"genre":""}]` | `{"field":"none"}` | `[]` |
| `null` | `{"field":"genre"}` | `[]` |

## where

The items of a list that pass every test, or with pass set to any at least one, in the list's own order. Each test names a field of the items, with more in also to search several at once, one of a closed list in is, and what to compare with in to. at-least and at-most: the field is a number not below, or not above, to. equals: the field is the same as to. one-of and not-one-of: the field is, or is not, one of the names in to (one name or a list). has: the field is a list that holds every name in to (one name or a list). contains: the field holds the words of to, whatever the letter case. filled: the field holds something, when to is true. A test with nothing to compare with (to left out, null, empty words or an empty list) is off, so every item passes it, and so is a bound that is not a number. starts and ends: the field begins or ends with the words of to, whatever the letter case. empty: the field holds nothing, when to is true.

- **Passed:** list of any
- **Gives:** the shape of its value
- **`pass`** (may be left out): `"all"`, `"any"`. Whether an item must pass every test, or any one of them. The default is all.
- **`tests`**: list of { field: string (field-of-value), also?: list of string (field-of-value), is: any, to?: any }. The tests an item is put to.

| Value | Handed | Gives |
|---|---|---|
| `[{"title":"Dune","author":"Herbert"},{"title":"Emma","author":"Austen"}]` | `{"tests":[{"field":"title","also":["author"],"is":"contains","to":"aus"}]}` | `[{"title":"Emma","author":"Austen"}]` |
| `[{"pages":90,"signed":false},{"pages":200,"signed":true},{"pages":80,"signed":true},{"pages":500,"signed":false}]` | `{"pass":"any","tests":[{"field":"pages","is":"at-most","to":90},{"field":"signed","is":"equals","to":true}]}` | `[{"pages":90,"signed":false},{"pages":200,"signed":true},{"pages":80,"signed":true}]` |
| `[{"pages":90}]` | `{"pass":"any","tests":[{"field":"pages","is":"at-least","to":""}]}` | `[{"pages":90}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"pages","is":"at-least","to":120}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"pages","is":"at-least","to":121},{"field":"pages","is":"at-most","to":340}]}` | `[{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"pages","is":"at-most","to":""},{"field":"pages","is":"at-least"}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"pages","is":"at-least","to":"340"}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"pages","is":"at-most","to":120}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"genre","is":"one-of","to":["poetry","drama"]}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"genre","is":"one-of","to":[]}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"genre","is":"one-of","to":"history"}]}` | `[{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"genre","is":"not-one-of","to":["poetry"]}]}` | `[{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"key","is":"not-one-of","to":[]}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"themes","is":"has","to":"classic"}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"themes","is":"has","to":["classic","new"]}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"themes","is":"has","to":""}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"themes","is":"filled","to":true}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"themes","is":"filled","to":false}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"note","is":"contains","to":"  école "}]}` | `[{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"note","is":"contains","to":"BLUE"}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"pages","is":"contains","to":34}]}` | `[{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"signed","is":"equals","to":true}]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"signed","is":"equals","to":false}]}` | `[{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[{"field":"genre","is":"one-of","to":["poetry","history"]},{"field":"pages","is":"at-least","to":200},{"field":"themes","is":"has","to":"classic"}]}` | `[{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false}]` |
| `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` | `{"tests":[]}` | `[{"key":"a","pages":120,"genre":"poetry","themes":["new","classic"],"note":"Blue cover","signed":true},{"key":"b","pages":340,"genre":"history","themes":["classic"],"note":"A gift from the ÉCOLE","signed":false},{"key":"c","genre":"drama","themes":[]}]` |
| `null` | `{"tests":[{"field":"pages","is":"at-least","to":1}]}` | `[]` |
| `[{"title":"Dune"},{"title":"Emma"}]` | `{"tests":[{"field":"title","is":"starts","to":"em"}]}` | `[{"title":"Emma"}]` |

## with-field

A group with one field set to a value, the other fields as they were. Anything that is not a group starts empty.

- **Passed:** map of any
- **Gives:** the shape of its value
- **`key`**: string. The name of the field.
- **`to`**: any. The value it is set to.

| Value | Handed | Gives |
|---|---|---|
| `{"a":1,"b":2}` | `{"key":"b","to":3}` | `{"a":1,"b":3}` |
| `{"a":1}` | `{"key":"c","to":"x"}` | `{"a":1,"c":"x"}` |
| `null` | `{"key":"a","to":true}` | `{"a":true}` |
