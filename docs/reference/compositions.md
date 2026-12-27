# Compositions and pages

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A composition is described as data: a list of placed blocks, with no code of its own. A page is a composition with a route. This definition has 58 compositions and 7 pages. The coded blocks they use are in [blocks](blocks.md).

## Compositions

| Name | Level | Purpose |
|---|---|---|
| [accordion](#accordion) | block | A stack of disclosures where only one is open at a time, made of disclosure atoms. Each disclosure gets one group name, made from the stack's handle, so the browser closes the open one when another opens, with no script. With many, any number can be open at once. A section says its body words, and holds any blocks the page places in panels with that section's key. |
| [alert](#alert) | block | A message in the page that stays until it is dealt with. The tone shows as a symbol and a bar down its start edge, and a screen reader hears it as a word, so it never rests on colour alone. It is a named group (its role) and is not spoken unless asked to be. The body slot holds the longer words. The actions slot holds what to press, such as a button or a link, and is left out of the box when it is empty. |
| [anchored-note](#anchored-note) | block | A button that opens a short note placed just under it, made of atoms and the disclose and anchor-position behaviours. The note stays on the screen at any width. The page owns whether it is open. |
| [atom-example](#atom-example) | block | Shows one atom: its name, what it is for, and a live example of it. |
| [back-to-top](#back-to-top) | block | An arrow at the bottom corner of the screen that goes back to the top of the page. It shows once a person has gone down more than half a screen. Put it last on a page, or in the frame round every page. It takes the bottom edge, so a page that has it has no other bar there. |
| [breadcrumb](#breadcrumb) | block | The way back up from this page to the front of the site: a navigation holding a list of links, with the brand's next symbol between them. The last one is the page being shown. |
| [calendar](#calendar) | block | A month of days with a button either side to change the month, to pick one day or a first and a last. Use it on a page where the days themselves matter, such as a booking with closed days. For one date in a form, use date-field: it is shorter to fill in and a phone shows its own picker. For a start and an end in a form, use date-range, which opens this one. The arrow keys move by a day and a week, Home and End to the ends of the week, Page Up and Page Down by a month, with Shift by a year, and Enter or Space picks. The first day of the week, the month and the days are written as the page's language writes them. It is made of the day-grid, two buttons and a date-time. |
| [carousel](#carousel) | block | Slides shown one at a time, with previous and next buttons, a swipe, and a button that starts and pauses a timed move. It is still until a person presses that button. A moving carousel waits while the pointer is over the slides or the previous and next buttons, or focus is in them. A person who asked for less motion gets no timed move, no slide and no button for it. A slide says its title and words, and holds any blocks the page places in panels with that slide's key. It is made of stacks, buttons and the slides behaviour. |
| [combobox](#combobox) | block | A field you type in, with a list of choices that narrows as you type. The person may type something that is not in the list. Its list is drawn by the block, so it can be long and every browser shows it the same way. For a short list with nothing to style, use suggestions: the browser draws that one. To pick one option from a fixed list, use select. Focus stays in the field: the Down and Up keys open the list and move through it, Enter takes the active choice, Escape closes the list and a second Escape clears the field. The words typed so far are drawn heavier in each choice, the chosen one has a tick, and a screen reader is told how many choices fit. With empty, a search that nothing fits says so, in the site's own words, under the field. It is made of a text field and a stack with the options look, with the live-value, filter, active-descendant and anchor-position behaviours, and an announce for the count. |
| [confirm-overlay](#confirm-overlay) | block | A small modal window that asks one thing, made of atoms and behaviours. It is on the overlay stack: place it with a handle, and open it with { "open": "<handle>" }. It may open on top of another overlay, such as an edit dialog. Escape or a press outside puts it away, the keyboard stays inside while it is open, and the stack gives focus back to where it was when it closes. Its button raises done, which the page answers, such as by closing it. |
| [data-grid](#data-grid) | block | Rows of facts a person sorts, picks and pages through, as a data grid. It is the table atom with the grid look and the grid-cells behaviour: the table is one stop for the Tab key and the arrow keys move cell by cell. Each column's header is a data-grid-head: a button that sorts the rows by it, and pressing it again turns the order round. The sorted column's header shows the way it runs with the brand's up or down arrow, hidden from a screen reader, and says it in aria-sort. With selectable each row starts with a box to tick it, and the header with a box that ticks every row on the page, part ticked when only some are. With pagesize it shows that many rows at a time, with the page it is on and buttons for the page before and after. It keeps its own sort, picks and page, and raises sort, select and page so the page can follow them. Use the table atom for facts a person only reads. |
| [data-grid-head](#data-grid-head) | block | The header of one column of a data grid: a button with the column's words that sorts the rows by it, and, when the rows are sorted by it, the brand's up or down arrow after the words, hidden from a screen reader. The grid says which way the column runs in aria-sort, so the arrow never carries the meaning alone. Pressing the button raises sort; the grid keeps which column and which way. |
| [data-grid-row](#data-grid-row) | block | The cells of one row of a data grid: a box to tick the row when the grid lets rows be picked, then one cell for each value, in the order of the columns. It is placed in a table's cells, once for each row. Ticking the box raises toggle; the grid keeps which rows are picked. |
| [date-range](#date-range) | block | A start date and an end date in a form, as one group: two date fields a person can type in, and one button that opens a calendar in a panel to pick both. The form sends each as its date alone, such as 2026-12-07, with no time and no time zone. For one date, use date-field. The end cannot be before the start, and a day that cannot be picked shows why, whether it was typed or picked. Register the calendar recipe with it, since the panel holds one. It is made of a field-group, two date-field blocks, a button, a card and a calendar, with the live-value, disclose, dialog-role, anchor-position, dismiss and focus-restore behaviours. |
| [demo-shell](#demo-shell) | block | The frame of the demo app, a made-up product built from the registry. Its own bar names the product, links its screens and leads back to the site. A note under the bar says it is a sample, so nobody takes its plans or people for real ones. |
| [dialog](#dialog) | block | A window over the page that must be dealt with before going on. It has a title, words that describe it, a close button, a body and a footer for its actions. It may be an alert, for a question that must be answered, may leave out its close button, and may put first focus in its body, in its footer or on itself. It is on the overlay stack: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }, and read whether it is open as @open.<handle>. A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). It has no open setting and no close event: the stack alone says whether it is open (0056). Escape, its close button or a press outside closes it, the keyboard stays inside while it is open, and focus goes back to where it was. Its width is a step of the panel scale, its height a step of the panel height scale, and its words a step of the size scale. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, and its size and line height may change at each screen size. The page behind it is dimmed, and may be blurred by a step of the blur scale. The title and the footer stay in view while the body scrolls between them, and a fade at the end of the scrolling part shows there is more, as tall as the brand's --dialog-fade. A head or footer with nothing in it takes no room. Its padding is a step of the space scale, its corners a step of the radius scale, and its edge one of a few named edges. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. It is made of an overlay holding a heading, a close button and the page's blocks, with the dismiss and trap-focus behaviours. |
| [drawer](#drawer) | block | A panel that slides in from one edge of the screen and must be dealt with before going on. It is the side version of the dialog, on the overlay stack the same way: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }; it has no open setting and no close event (0056). A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). A link inside it goes where it says and closes it, so write navigation once. A button in a composition placed inside raises an event of that composition, and the use closes on it: "on chosen": { "close": "menu" }. The page behind it cannot be reached, and Escape, its close button, a press outside or pulling it back the way it came in closes it, and focus goes back to where it was. The slide is skipped for a person who has asked for less motion. A side drawer is as wide as its width step, the brand's drawer width when none is named. At the full step it fills the whole screen from any side. Its surface is a step of the surface scale, the overlay surface when none is named, so a light panel can sit on a dark page. On the inverse surface the brand's inverse accent, cards and edges keep their colour, each held readable on the panel. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, with an icon beside it in the same tone, and its size and line height may change at each screen size, and the page behind it may be blurred by a step of the blur scale. Its padding is a step of the space scale, and the corners that face the page a step of the radius scale. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. A use may say print: show to print what it holds as page content. It may describe itself in words under its title, hold a footer for its actions that stays in view, leave out its close button, and put first focus in its body, in its footer or on itself. It is made of an overlay on a side holding a heading, a close button and the page's blocks, with the dismiss, trap-focus and swipe-dismiss behaviours. |
| [empty-state](#empty-state) | block | Says that there is nothing to show yet, and what to do about it. A symbol, a heading, a few words and, if wanted, a button, all centred in a dashed box. |
| [explainer-step](#explainer-step) | block | One step of an explanation: a title and a few words, with an example that shows the step. |
| [fold-links](#fold-links) | block | A row of links that folds behind a menu button on a narrow screen, made of atoms and the fold-when-narrow behaviour. The page owns whether the folded links are shown. |
| [lightbox](#lightbox) | block | A picture that opens full size over the page when pressed. It is drawn like the image block, with a small button on its corner that opens the full view, and pressing the picture does the same. The full view is an overlay on the overlay stack: focus goes into it, Escape or its close button closes it, pressing outside the picture closes it, and focus goes back to where it was. It is named by the picture's alt text, and its picture does not load until it first opens. The page behind it is dimmed, and may be blurred by a step of the blur scale. Its open and close buttons may take a tap size, a step of the tap scale. It is made of a layer, an image and an icon button, and an overlay holding a close button and the image, with the dismiss and trap-focus behaviours. |
| [linked-image](#linked-image) | block | A registered picture that is a link to its own full-size file, such as a photo a person can open larger. It is an outside-link holding an image: the link goes to the picture's file, found by picture-file, and is named by the picture's alt text. With opens set to new it opens in a new window, and a screen reader hears the newwindowlabel words. With brand it links to that brand's own picture where the image has one. |
| [listbox-select](#listbox-select) | block | Pick one option from a short fixed list, drawn by the page in the brand's look instead of by the browser: a labelled button that shows the chosen words, or the placeholder, and opens a list of options, the chosen one with a tick. The button is heard as the field with its label and the chosen words. Enter, Space, Down or a press opens the list at the chosen option; the arrow keys, Home, End and typing a letter move; Enter, Space or a press picks and closes; Escape or a press outside closes, and focus goes back to the button. It raises change with the value. Use select when the browser's own list is enough or the form must be sent without script, and combobox when a person types to narrow a long list. It is made of a text naming it, a button, a card and a stack with the options look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, pick-option, roving-focus and type-ahead behaviours. Options may stand in named groups: an option-group holds them under a name a screen reader says, and a text placed first in it draws that name as a title. While it is open the page behind does not scroll, as a shadcn/ui or MUI select does, unless the brand sets --select-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. Give it option blocks, or option-group blocks holding them. |
| [menu](#menu) | block | A button that opens a list of actions, such as "Edit", "Duplicate" and "Delete". Each item is a button with its own action, the same as any button, drawn as a row of the list. It is for actions, not for going to pages (use links in a navigation) and not for picking a value (use a select). The Down arrow on the button opens it at the first item and the Up arrow at the last. Inside, the arrow keys, Home, End and typing a letter move between items, Escape closes it and puts focus back on the button, and Tab closes it and carries on. Pressing an item does its action and closes the menu. An item may be a checkbox, which ticks and keeps the menu open so several can be ticked, or radios with one name, such as a choice of language: picking one closes the menu, as any choice does, unless keepopen is true. Enter takes either, as Space does. A divider between items is a separator, and an option-group holds items under a name. A menu placed among the items is a submenu: give it side end, and the Right arrow on its button opens it beside the item, and the Left arrow or Escape puts it away and goes back. Words placed among its items, such as a group's label, are not items: the keyboard passes over them. It is made of a button, a card and a stack with the menu look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, roving-focus, type-ahead and menu-role behaviours. To open it from a picture, such as an avatar that opens an account menu or a flag that opens a language menu, put the picture and this in a card and set trigger.cover: a press anywhere on the card opens it (the blocks guide has the card). Its button may take its own tap size, a step of the tap scale. Any setting of its button is set on the use as trigger.<setting> (in the long form, under reach): an icon alone is trigger.icon with trigger.iconalone, its words kept as its name, and another look is trigger.emphasis, trigger.size or trigger.outline. So two that differ only in the button's look are one composition, never a copy. While it is open the page behind does not scroll, as a shadcn/ui or MUI menu does, unless the brand sets --menu-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. The list may line up with the start, the middle or the end of its button, and stands the brand's --panel-offset from it. |
| [menubar](#menubar) | block | A bar of menus side by side, as an editor's File, Edit and View. Give it menu blocks. The bar is one stop for the Tab key: Left and Right move between the menus' buttons, Home and End go to the ends, and with a menu open Left and Right carry it to the next. Each menu opens with Enter, Space or Down and works as a menu always does. It is for a set of menus of actions that belong together, not for going to pages (use a navbar). It is made of a row with the menubar-role behaviour. |
| [nav-disclosure](#nav-disclosure) | block | A button in a site's navigation that shows a panel of links under it, such as "Getting started" opening its pages. It is for going to pages, not for actions: the button says whether its panel is open and the links stay links in a list, with no menu roles, so a screen reader reads them as the navigation they are. Enter or Space opens and closes it; Tab moves through the links; Escape, or a press outside, closes it and puts focus back on the button. Give it link blocks, and place it among a navigation's links. Use menu for a list of actions. It is made of a button, a card and a list, with the disclose, anchor-position, dismiss and focus-restore behaviours. |
| [navbar](#navbar) | block | The bar across the top of a site: a brand, the links and the actions, such as sign in. On a bar too narrow for the links they fold away behind a menu button, and the same links open under it. The bar's own width decides, not the screen's, and a page a server drew is folded before any script runs. Its menu button is drawn at the compact tap step, or at its own tap size, a step of the tap scale, without changing the links and actions the page puts in it. |
| [page-shell](#page-shell) | block | The frame every page of the product's own site sits in. A bar across the top names the product and links the site's pages, then, after a line, the demo app built from the registry and an example health report. It marks the main area as a region and lets a keyboard user skip to it. An arrow at the bottom corner goes back to the top. |
| [pagination](#pagination) | block | Links to the other pages of a long list, with the page being shown marked. Its items are links, not buttons, because each page has its own address: a link works without script, opens in a new tab, can be shared, and keeps the Back button honest. A navigation holding a list with the pages look, and mark-current on the link in the current place. Give the links in order: previous, the pages, next. For a range line such as "11-20 of 95", put a text beside it with the word "{from}-{to} of {count}", its two ends from the page-range helper. |
| [pagination-buttons](#pagination-buttons) | block | Pages turned by buttons, for a list that changes in place with no address of its own, such as rows in a panel or a window: previous and next, the first and last pages, the ones beside the current page and a gap where pages are left out, with the page being shown marked as the current page. Give it count and current; a press raises change with the page asked for, and the page sets current. Small round page buttons are the brand's: --pages-size (24px or more), --pages-radius, --pages-icon-size and, for arrows as wide as the numbers, a small --pages-padding-inline. They size page buttons and links alone, so no brand of their own is needed. When each page has an address, use pagination-pages, whose links work without script and keep the Back button honest. |
| [pagination-pages](#pagination-pages) | block | Page links made from a number of pages and the page being shown, with previous and next, the first and last pages, the ones beside the current page, and a gap where pages are left out. Give it count, current and the address a page number goes after (to). It keeps seven places once there are more than seven pages, so it does not change width as a person moves. A gap is words, not a link, and is not reached by the keyboard. Use pagination when the links are written out one by one, and pagination-buttons for pages with no address. Its page link is marked as the current page. It is made of the page-window helper, links and text in a list with the pages look, and mark-current. For a range line such as "11-20 of 95", put a text beside it with the word "{from}-{to} of {count}", its two ends from the page-range helper. |
| [pagination-range](#pagination-range) | block | A short pager: which records are shown, such as "1-5 of 10", with previous and next. Give it the page, how many records a page holds and how many there are. A press raises change with the page asked for, and the page sets it. The line is a word of your own with its blanks filled, so each language puts it in its own order: { "#orders.range": { "from": { "@state.orders.page": "page-range", "size": 5, "total": "@data.orders.total" }, "to": { the same with "end": "last" }, "total": "@data.orders.total" } }. On the first page previous is a dimmed symbol that cannot be pressed, and on the last page next is, so nothing moves. For numbered pages use pagination-pages or pagination-buttons. |
| [person-row](#person-row) | block | One person in a team, with their role. |
| [plan-card](#plan-card) | block | Shows one plan and lets the person choose it. |
| [popover](#popover) | block | A panel tied to a button that opens beside it, and holds anything, including things to press. It is not a window: the page behind it stays reachable. Its panel is a dialog named by the button. Opening it moves focus into the panel, and Escape or a press away closes it, and focus goes back to the button. Any setting of its button is set on the use as trigger.<setting> (in the long form, under reach): an icon alone is trigger.icon with trigger.iconalone, its words kept as its name, and another look is trigger.emphasis, trigger.size, trigger.outline or, for the icon, trigger.iconsize. An avatar opens it from a card holding the avatar and the popover with trigger.cover. So two that differ only in the button's look are one composition, never a copy. It is made of a button and a card, with the disclose, dialog-role, dismiss, focus-restore and anchor-position behaviours, and the panel sits in the browser's top layer, so nothing clips it. Use a tooltip for a short note, and a dialog for something that must be dealt with first. The panel may line up with the start, the middle or the end of its button, and stands the brand's --panel-offset from it. Its button may take its own tap size, a step of the tap scale, without changing what the panel holds. |
| [pricing-table](#pricing-table) | block | Shows the plans side by side so someone can pick one. |
| [removable-tag](#removable-tag) | block | A tag a person can take away, such as a filter that is on. It is the tag atom with a button inside it, drawn as an icon alone (iconframe padded, as the icon button was), after the words, showing the brand's close symbol. The button's words are what a screen reader says for it. Pressing it raises remove. The tag does not take itself away: the page hears remove and drops it from its list. |
| [reorder-list](#reorder-list) | block | A list a person can put in another order, made of atoms and the reorder behaviour. Alt with an arrow key moves the item with focus, and a drag moves one with the pointer. The page owns the order. |
| [sample-note](#sample-note) | block | Says at the top of a demo page that it is a sample screen for a made-up company, drawn from the registry, so nobody takes its plans or people for real ones. |
| [saved-toast](#saved-toast) | block | A button that saves, and a toast that says it is saved, with an action to take it back. The toast goes by itself after the brand's time, waits while pointed at or focused, and its close button puts it away at once. Made of a button and the toast, holding whether the toast shows as a value of its own. |
| [section-panel](#section-panel) | block | A button that opens and closes a named part of the page, such as a panel of filters. The part is a region of kind section, so a screen reader lists it by its name, and the button says whether it is open and which part it opens. It is made of a button and a region, with the disclose behaviour. |
| [segmented](#segmented) | block | One choice out of a few, drawn as joined segments, such as month or year. Give it radio blocks with the same name. The chosen segment is marked by a heavier edge and bold words as well as by colour. A row with the segments look and the pick-one behaviour, which makes it a named radio group; the radios keep their real inputs, so the arrow keys move between them. |
| [select-field](#select-field) | block | A select with its label, tied together by a handle, so it can be used more than once on a page with no id typed in. |
| [show-more](#show-more) | block | A button that shows and hides a few more words beside it, made of atoms and the disclose behaviour. The page owns whether they are shown. |
| [sidebar](#sidebar) | block | A navigation down the side of a page, with its links in groups that have headings, and the page being shown marked. A button folds it away. Give it sidebar-group blocks, each with its heading and its links. It starts open on a wide screen and folded on a narrow one, or as collapsed says, then follows the person; Escape in it folds it and puts focus back on the button. Its fold button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links the page puts in it. |
| [sidebar-group](#sidebar-group) | block | One group of links in a sidebar: a list named by the heading over it. Give it its heading words and its links. Without a heading it is a plain list of links. A sidebar gives its groups their look. |
| [signup-form](#signup-form) | block | Asks for a name, a company and an email, and starts a sign-up. |
| [signup-panel](#signup-panel) | block | Invites someone to start a free trial. |
| [sortable-list](#sortable-list) | block | A list a person can put in order. Give it its entries, each with a key and its words. Every item has move up and move down buttons, Alt with the Up and Down keys moves the item that has focus, and dragging an item is a third way, never the only one. A move button at an end stays in its place but is out of reach, and focus stays on the button used after its item moves. A spoken update says where the item went, such as "Position 2 of 5", from the page's own words. It raises reorder with the item's key, where it came from and went to, counted from 1, and the keys in the new order. A page that gives order owns the order and sets it from reorder; left out, the list keeps its own. Its move buttons are drawn at the compact tap size, or at movetap, a step of the tap scale. A list made of atoms and the reorder behaviour. |
| [step-list](#step-list) | block | The steps of a task in order, with the one a person is at marked as current for a screen reader, made of atoms and the mark-current behaviour. The steps are only read: use the step-marker recipe when a person presses one. |
| [step-marker](#step-marker) | block | The steps of a task as markers a person can press: each a number and its words, with a line to the next. A done step shows the brand's check in place of its number, and a screen reader hears the done word after its words. The step a person is at is filled and marked as the current step. Pressing one raises choose; the page sets current. Use step-list when the steps are only read. It is made of buttons in a list with the steps look, and mark-current. |
| [tab-set](#tab-set) | block | One panel of several shown at a time, chosen by a row of tabs, made of atoms and the select-one and roving-focus behaviours. The arrow keys move between the tabs. A page that gives selected owns which tab is chosen, and sets it from choose; left out, the set keeps its own choice. A panel says its body words, and holds any blocks the page places in panels with that tab's key. |
| [tabs](#tabs) | block | A row of tabs that chooses one panel to show out of several. Give it its tabs, each with a key and its words, and place the blocks of each panel in panels with that tab's key. The Left and Right keys move to the next tab and choose it, turning round in a language read right to left, and Home and End go to the first and last. A page that gives selected owns which tab is chosen and sets it from change; left out, the tabs keep their own choice, starting at the first. The room between the tabs, to each side of a tab's words and after its number are steps of the space scale, each of which may change at each screen size, so three tabs fit on one line on a phone. A row with the tabs or pills look, buttons, and the select-one and roving-focus behaviours. Use an accordion when the sections may stay open together. |
| [team-list](#team-list) | block | Lists the people in a team and lets someone invite another. |
| [timeline](#timeline) | block | What happened, in order, down a line: each item a marker with a line to the next, its words, and a time and a note where it has them. The line runs between two markers and never after the last. A marker is the brand's symbol for the item's tone, and a screen reader hears the tone as a word before the item's own words, so it never rests on colour. It is made of a bare list, a row for each item, and a divider that runs down. For a marker of your own, such as an avatar, or other parts, such as a card, copy its row into a list of your own. |
| [toast](#toast) | block | A short note that a thing is done, such as "Saved", shown in a corner of the screen over the page, with an action such as "Undo" beside it. It goes by itself after the brand's --notice-time, which no brand may set under the product's least, and waits while the pointer is over it or focus is in it, so a person reading it or about to press its action is never cut off. Its close button puts it away at once. A screen reader says it politely, without moving focus, from a live region that is on the page before it shows. It is for news a person can miss: what it says must also be on the page or where its action leads, and a message that needs an answer is an alert or a dialog. The page owns whether it shows: set shown, and hear dismiss, with the reason time or close, to set it back. It is made of a stack with the notices look and the live-region behaviour, holding a card with the timed-dismiss behaviour, its words, the page's action and a close button. |
| [toggle-group](#toggle-group) | block | A few toggle buttons joined in one row, of which at most one is pressed, such as left, centre and right alignment. Give it toggle-button blocks. Each is a real button that says whether it is pressed, with its own stop for the Tab key, and the pressed one is marked by a tick and a heavier edge as well as by colour. Pressing one unpresses the others and raises pick with its key and place, or an empty key when none is left pressed. Each button still raises its own change. With keep, one always stays pressed. Use segmented when the arrow keys should move the choice and the set is one stop for the Tab key. A row with the segments look and the press-one behaviour. |
| [tooltip](#tooltip) | block | A short note that shows while the thing it describes is pointed at or has keyboard focus, such as what an icon button does. It holds words only, never something to press: use a popover for that. Focus shows it at once, and a resting pointer after the brand's --tip-wait. It stays while the pointer moves onto it, and Escape puts it away. A screen reader reads it after the control's own name. It is drawn on the brand's --tip-surface with --tip-text, in the browser's top layer above what it describes, in the middle of it and the brand's --tip-offset away, or below when there is no room. It is as wide as its words up to the brand's --tip-width-max, then they wrap. It is made of a row holding what it describes and a card with the tip look, with the hover-tip and anchor-position behaviours. |

## Pages

| Name | Route | Purpose |
|---|---|---|
| [atoms-page](#atoms-page) | `/atoms` | Shows every atom, group by group, each with a live example. |
| [home-page](#home-page) | `/demo/signup` | The demo app's sign-up screen: what the product does, beside the form to start a free trial. |
| [how-it-works-page](#how-it-works-page) | `/how-it-works` | Explains how the system works, step by step, with a live example for each step. |
| [landing-page](#landing-page) | `/` | The front door: what InRegisterAi is for, the three kinds of drift it stops, how it works, the same blocks in three brands, and how to run it yourself. |
| [pricing-page](#pricing-page) | `/demo/pricing` | The demo app's plans screen: the plans to choose from, then answers to the usual questions. |
| [starting-from-a-scan-page](#starting-from-a-scan-page) | `/starting-from-a-scan` | Directions for someone who has run the scanner on their own app: how to run it, how to tell it what is shared, how to block new drift in CI, and where each kind of finding would live in InRegisterAi. |
| [team-page](#team-page) | `/demo/team` | The demo app's team screen: the people in the team, with how many of the plan's seats they use. |

## Compositions in detail

### accordion

A stack of disclosures where only one is open at a time, made of disclosure atoms. Each disclosure gets one group name, made from the stack's handle, so the browser closes the open one when another opens, with no script. With many, any number can be open at once. A section says its body words, and holds any blocks the page places in panels with that section's key.

- **Level:** block
- **Other names:** `accordion-group`, `stacked-disclosures`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [disclosure](blocks.md#disclosure), [text](blocks.md#text)
- **Parts a use can set:** `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `list.gap`
- **Defined in:** `recipes/accordion/blocks/accordion.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `sections` | list of { key: string, summary: string, body?: string, open?: boolean } |  | yes | The sections, in order, each with a key, the words that open it and, if it has any, what it says when open. Blocks placed in panels with a section's key are drawn in that section, after its words. A section with open true is open at the start. |
| `many` | boolean |  | no | Lets any number be open at once. |

**Slots:** `panels`

### alert

A message in the page that stays until it is dealt with. The tone shows as a symbol and a bar down its start edge, and a screen reader hears it as a word, so it never rests on colour alone. It is a named group (its role) and is not spoken unless asked to be. The body slot holds the longer words. The actions slot holds what to press, such as a button or a link, and is left out of the box when it is empty.

- **Level:** block
- **Other names:** `banner`, `callout`, `inline-message`
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [row](blocks.md#row), [icon](blocks.md#icon), [stack](blocks.md#stack), [text](blocks.md#text), [announce](blocks.md#announce)
- **Parts a use can set:** `said` ([stack](blocks.md#stack)), `headline` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `said.gap`
- **Defined in:** `recipes/alert/blocks/alert.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tone` | any | `info`, `success`, `warning`, `danger` | no |  |
| `announce` | any | `polite`, `now` | no | Says the alert aloud a moment after it arrives. With polite it waits for the screen reader to finish. With now it cuts in. Left out, the alert is not spoken. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `headline` | plain | yes | The one line that says what the alert is about. |
| `toneword` | plain | yes | The tone said in words, such as "Warning". Hidden text before the headline. Required, so the tone never rests on colour alone. |

**Slots:** `body`, `actions`

### anchored-note

A button that opens a short note placed just under it, made of atoms and the disclose and anchor-position behaviours. The note stays on the screen at any width. The page owns whether it is open.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [card](blocks.md#card), [text](blocks.md#text)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `note` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.field`
- **Defined in:** `definition/compositions/anchored-note.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no | Whether the note is shown. The page sets it from expand. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The words on the button. |
| `note` | plain | yes | What the note says. |

**Events**

| Name | Carries |
|---|---|
| `expand` | `open`: boolean |

### atom-example

Shows one atom: its name, what it is for, and a live example of it.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [inline-code](blocks.md#inline-code), [text](blocks.md#text), [divider](blocks.md#divider)
- **Defined in:** `definition/compositions/atom-example.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `name` | plain | yes | The atom's name, as it is written in a page. |
| `what` | plain | yes | What the atom is for. |

**Slots:** `example`

### back-to-top

An arrow at the bottom corner of the screen that goes back to the top of the page. It shows once a person has gone down more than half a screen. Put it last on a page, or in the frame round every page. It takes the bottom edge, so a page that has it has no other bar there.

- **Level:** block
- **Other names:** `scroll-to-top`, `to-top-button`, `jump-to-top`
- **Drawn by:** web
- **Made from:** [bar](blocks.md#bar), [button](blocks.md#button)
- **Defined in:** `recipes/back-to-top/blocks/back-to-top.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says, such as 'Back to top'. Required, because the button shows only an arrow. |

### breadcrumb

The way back up from this page to the front of the site: a navigation holding a list of links, with the brand's next symbol between them. The last one is the page being shown.

- **Level:** block
- **Other names:** `breadcrumbs`, `trail`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [list](blocks.md#list)
- **Defined in:** `recipes/breadcrumb/blocks/breadcrumb.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `separator` | plain | no | What stands between two crumbs, such as a slash. Left out, the brand's next symbol stands there. A screen reader does not say it. |
| `label` | plain | yes | What a screen reader calls the navigation, such as "Breadcrumb". Required, because a page can hold more than one navigation. |

**Slots:** `items`

### calendar

A month of days with a button either side to change the month, to pick one day or a first and a last. Use it on a page where the days themselves matter, such as a booking with closed days. For one date in a form, use date-field: it is shorter to fill in and a phone shows its own picker. For a start and an end in a form, use date-range, which opens this one. The arrow keys move by a day and a week, Home and End to the ends of the week, Page Up and Page Down by a month, with Shift by a year, and Enter or Space picks. The first day of the week, the month and the days are written as the page's language writes them. It is made of the day-grid, two buttons and a date-time.

- **Level:** block
- **Other names:** `date-calendar`, `booking-calendar`, `inline-calendar`, `range-calendar`, `month-calendar`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button), [date-time](blocks.md#date-time), [day-grid](blocks.md#day-grid)
- **Defined in:** `recipes/calendar/blocks/calendar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `pick` | any | `one`, `range` | no | What a person picks: one day, the default, or a first and a last day. |
| `start` | string |  | no | The day picked, or the first day of a range, such as 2026-12-07. |
| `end` | string |  | no | The last day of a range, such as 2026-12-14. |
| `min` | string |  | no | The first day that can be picked. |
| `max` | string |  | no | The last day that can be picked. |
| `unavailable` | list of { date: string, to?: string, reason: string } |  | no | Days that cannot be picked, each with why. A range never passes over one. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `end` needs `pick: range`. Only a range has a last day.
- `pick: range` needs `startprompt`. A person must be told that the first press is one end of the range.
- `pick: range` needs `endprompt`. A person must be told that the first day was taken and the other is wanted.
- `min` needs `previousreason`. With a first day, the button for the month before stops there, and a person must be told why.
- `max` needs `nextreason`. With a last day, the button for the month after stops there, and a person must be told why.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `previouslabel` | plain | yes | What a screen reader says for the button for the month before, such as "Previous month". |
| `nextlabel` | plain | yes | What a screen reader says for the button for the month after, such as "Next month". |
| `startprompt` | plain | no | What to do first in a range, such as "Pick the first day". Needed with pick: range. |
| `endprompt` | plain | no | What to do next in a range, such as "Pick the last day". Needed with pick: range. |
| `previousreason` | plain | no | Said under the button for the month before while it cannot be pressed. Keep it to a word or two, such as "First month". Needed with min. |
| `nextreason` | plain | no | Said under the button for the month after while it cannot be pressed. Keep it to a word or two, such as "Last month". Needed with max. |

**Events**

| Name | Carries |
|---|---|
| `change` | `start`: string, `end`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `month` | string | `""` | The month shown. Empty until the days say which. |
| `previous` | string | `"unknown"` | The month before, or empty when no day in it can be picked. Unknown until the days say. |
| `next` | string | `"unknown"` | The month after, or empty when no day in it can be picked. Unknown until the days say. |

### carousel

Slides shown one at a time, with previous and next buttons, a swipe, and a button that starts and pauses a timed move. It is still until a person presses that button. A moving carousel waits while the pointer is over the slides or the previous and next buttons, or focus is in them. A person who asked for less motion gets no timed move, no slide and no button for it. A slide says its title and words, and holds any blocks the page places in panels with that slide's key. It is made of stacks, buttons and the slides behaviour.

- **Level:** block
- **Other names:** `slideshow`, `slider-of-slides`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [stack](blocks.md#stack), [button](blocks.md#button), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row)
- **Parts a use can set:** `play` ([button](blocks.md#button)), `stage` ([stack](blocks.md#stack)), `controls` ([row](blocks.md#row)), `previous` ([button](blocks.md#button)), `next` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `play.field`
- **Defined in:** `recipes/carousel/blocks/carousel.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `slides` | list of { key: string, title: string, body?: string } |  | yes | The slides in order, each with a key, its title and, if it has any, its words. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the carousel, such as "Highlights". |
| `previouslabel` | plain | yes | What the button back a slide says. |
| `nextlabel` | plain | yes | What the button on a slide says. |
| `playlabel` | plain | yes | What the button says while the slides are still, such as "Play". |
| `pauselabel` | plain | yes | What it says while they move, such as "Pause". |

**Slots:** `panels`

**Events**

| Name | Carries |
|---|---|
| `move` | `key`: string, `index`: number, `reason`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `current` | string | `""` | The key of the slide shown. Empty is the first. |
| `playing` | boolean | `false` | Whether the timed move is on. It starts off, so nothing moves until a person asks (WCAG 2.2.2). |

### combobox

A field you type in, with a list of choices that narrows as you type. The person may type something that is not in the list. Its list is drawn by the block, so it can be long and every browser shows it the same way. For a short list with nothing to style, use suggestions: the browser draws that one. To pick one option from a fixed list, use select. Focus stays in the field: the Down and Up keys open the list and move through it, Enter takes the active choice, Escape closes the list and a second Escape clears the field. The words typed so far are drawn heavier in each choice, the chosen one has a tick, and a screen reader is told how many choices fit. With empty, a search that nothing fits says so, in the site's own words, under the field. It is made of a text field and a stack with the options look, with the live-value, filter, active-descendant and anchor-position behaviours, and an announce for the count.

- **Level:** block
- **Other names:** `typeahead`, `autocomplete-field`, `searchable-select`, `no-results`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text-field](blocks.md#text-field), [card](blocks.md#card), [text](blocks.md#text), [announce](blocks.md#announce)
- **Parts a use can set:** `field` ([text-field](blocks.md#text-field)), `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `field.name`
- **Defined in:** `recipes/combobox/blocks/combobox.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the typed words are sent under. |
| `field` | string |  | no | The name of the field on the page. A field-hint or field-error with the same "for" is tied to it. |
| `value` | string |  | no | The words in the field to start with. New words given later go in the field when they change. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `autoselect` | boolean |  | no | With true the first choice that fits is active while the person types, so Enter takes it without an arrow key, and a screen reader says it. Left out, Enter takes only a choice the arrow keys reached. |
| `tap` | any | `compact`, `roomy` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field. Required, so a field can never be unlabelled. |
| `result` | plain | yes | Said after the number when one choice fits what was typed, such as "choice". Required, so a screen reader hears how many choices fit. |
| `results` | plain | yes | Said after the number when any other number of choices fits, such as "choices". Required, so a screen reader hears how many choices fit. |
| `empty` | plain | no | Shown under the field, and read out, when nothing in the list fits what was typed, such as "No language found". Left out, the list is just put away and the count is read out. |

**Slots:** `options`

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the list is asked to be shown. It is shown only while some choice fits. |
| `typed` | string | `""` | The words in the field, as they are typed. |
| `count` | number | `0` | How many choices fit what was typed. |

### confirm-overlay

A small modal window that asks one thing, made of atoms and behaviours. It is on the overlay stack: place it with a handle, and open it with { "open": "<handle>" }. It may open on top of another overlay, such as an edit dialog. Escape or a press outside puts it away, the keyboard stays inside while it is open, and the stack gives focus back to where it was when it closes. Its button raises done, which the page answers, such as by closing it.

- **Level:** block
- **Other names:** `confirm-window`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)). Write `<handle>.<setting>` on the use, such as `window.open`
- **Defined in:** `definition/compositions/confirm-overlay.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | Names the window, and says what it asks. |
| `message` | plain | yes | Says a little more. |
| `done` | plain | yes | The words on the button that answers it. |

**Events**

| Name | Carries |
|---|---|
| `done` | nothing |

### data-grid

Rows of facts a person sorts, picks and pages through, as a data grid. It is the table atom with the grid look and the grid-cells behaviour: the table is one stop for the Tab key and the arrow keys move cell by cell. Each column's header is a data-grid-head: a button that sorts the rows by it, and pressing it again turns the order round. The sorted column's header shows the way it runs with the brand's up or down arrow, hidden from a screen reader, and says it in aria-sort. With selectable each row starts with a box to tick it, and the header with a box that ticks every row on the page, part ticked when only some are. With pagesize it shows that many rows at a time, with the page it is on and buttons for the page before and after. It keeps its own sort, picks and page, and raises sort, select and page so the page can follow them. Use the table atom for facts a person only reads.

- **Level:** block
- **Other names:** `datagrid`, `sortable-table`, `grid-view`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [table](blocks.md#table), [checkbox](blocks.md#checkbox), [data-grid-head](#data-grid-head), [data-grid-row](#data-grid-row), [row](blocks.md#row), [text](blocks.md#text), [button](blocks.md#button)
- **Defined in:** `recipes/data-grid/blocks/data-grid.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `columns` | list of { key: string, label: string } |  | yes | The columns, in order, each with a key and the words of its header. |
| `rows` | list of { key: string, cells: list of any } |  | yes | The rows, each with a key and its values in the order of the columns. A number is sorted as a number. |
| `selectable` | boolean |  | no | Each row starts with a box to tick it, and the header with a box that ticks every row on the page. |
| `pagesize` | number |  | no | How many rows are shown at a time. Left out, every row is shown. |
| `numeric` | string |  | no | The columns that hold numbers, counted from 1 with the box column when there is one, written with spaces, such as "4". Their words sit at the end of the cell. |
| `widths` | string (column-steps) |  | no | The width of each column from the first, as steps of the column scale, such as "narrow wide wide regular". |
| `minheight` | any | `short`, `regular`, `tall` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `selectable` needs `selectlabel`. The boxes that pick rows show no words, so a screen reader needs these.
- `selectable` needs `selectalllabel`. The box that ticks every row shows no words, so a screen reader needs these.
- `pagesize` needs `previouslabel`. The button for the page before shows only an arrow, so a screen reader needs these.
- `pagesize` needs `nextlabel`. The button for the page after shows only an arrow, so a screen reader needs these.
- `pagesize` needs `pagesword`. The place of the page, such as 2 of 5, needs the word between the two numbers.
- `pagesize` needs `previousreason`. The button for the page before cannot be pressed on the first page, and a person must be told why.
- `pagesize` needs `nextreason`. The button for the page after cannot be pressed on the last page, and a person must be told why.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | Says what the grid shows. Read aloud, not drawn, as the grid's name. |
| `selectlabel` | plain | no | What a screen reader says for the box that picks a row, such as "Select row". Needed with selectable. |
| `selectalllabel` | plain | no | What a screen reader says for the box that picks every row on the page, such as "Select all rows". Needed with selectable. |
| `previouslabel` | plain | no | What a screen reader says for the button for the page before, such as "Previous page". Needed with pagesize. |
| `nextlabel` | plain | no | What a screen reader says for the button for the page after, such as "Next page". Needed with pagesize. |
| `pagesword` | plain | no | The word between the page and the number of pages, such as "of" in "2 of 5". Needed with pagesize. |
| `previousreason` | plain | no | Said beside the button for the page before while it cannot be pressed, such as "This is the first page". Needed with pagesize. |
| `nextreason` | plain | no | Said beside the button for the page after while it cannot be pressed, such as "This is the last page". Needed with pagesize. |

**Events**

| Name | Carries |
|---|---|
| `sort` | `column`: string, `direction`: string |
| `select` | `count`: number |
| `page` | `page`: number |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `sortby` | string | `""` | The key of the column the rows are sorted by. Empty, the rows keep their order. |
| `direction` | string | `"none"` | Which way the sorted column runs: ascending, descending or none. |
| `chosen` | list of string | `[]` | The keys of the rows a person picked. |
| `page` | number | `1` | The page shown, from 1. |

### data-grid-head

The header of one column of a data grid: a button with the column's words that sorts the rows by it, and, when the rows are sorted by it, the brand's up or down arrow after the words, hidden from a screen reader. The grid says which way the column runs in aria-sort, so the arrow never carries the meaning alone. Pressing the button raises sort; the grid keeps which column and which way.

- **Level:** block
- **Other names:** `grid-header`, `sort-header`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [button](blocks.md#button), [icon](blocks.md#icon)
- **Defined in:** `recipes/data-grid/blocks/data-grid-head.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `label` | string |  | yes | The words of the header. |
| `direction` | any | `ascending`, `descending`, `none` | no | Which way the rows are sorted by this column. None, the default, shows no arrow. |

**Events**

| Name | Carries |
|---|---|
| `sort` | nothing |

### data-grid-row

The cells of one row of a data grid: a box to tick the row when the grid lets rows be picked, then one cell for each value, in the order of the columns. It is placed in a table's cells, once for each row. Ticking the box raises toggle; the grid keeps which rows are picked.

- **Level:** block
- **Other names:** `grid-row`
- **Drawn by:** web
- **Made from:** [checkbox](blocks.md#checkbox), [text](blocks.md#text)
- **Defined in:** `recipes/data-grid/blocks/data-grid-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `cells` | list of any |  | yes | The values of the row, one for each column, in order. |
| `selectable` | boolean |  | no | Whether the row starts with a box to tick it. |
| `checked` | boolean |  | no | Whether the row is picked. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `selectable` needs `selectlabel`. The box that picks a row shows no words, so a screen reader needs these.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `selectlabel` | plain | no | What a screen reader says for the box that picks the row, such as "Select row". Needed when the row can be picked. |

**Events**

| Name | Carries |
|---|---|
| `toggle` | nothing |

### date-range

A start date and an end date in a form, as one group: two date fields a person can type in, and one button that opens a calendar in a panel to pick both. The form sends each as its date alone, such as 2026-12-07, with no time and no time zone. For one date, use date-field. The end cannot be before the start, and a day that cannot be picked shows why, whether it was typed or picked. Register the calendar recipe with it, since the panel holds one. It is made of a field-group, two date-field blocks, a button, a card and a calendar, with the live-value, disclose, dialog-role, anchor-position, dismiss and focus-restore behaviours.

- **Level:** block
- **Other names:** `date-range-picker`, `daterange-picker`, `range-picker`, `start-and-end-date`, `check-in-check-out`
- **Drawn by:** web
- **Made from:** [field-group](blocks.md#field-group), [stack](blocks.md#stack), [row](blocks.md#row), [field-label](blocks.md#field-label), [date-field](blocks.md#date-field), [button](blocks.md#button), [field-error](blocks.md#field-error), [card](blocks.md#card), [calendar](#calendar)
- **Parts a use can set:** `start` ([date-field](blocks.md#date-field)), `end` ([date-field](blocks.md#date-field)), `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)), `days` ([calendar](#calendar)). Write `<handle>.<setting>` on the use, such as `start.name`
- **Defined in:** `recipes/date-range/blocks/date-range.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `startname` | string |  | yes | The name the start is sent under. |
| `endname` | string |  | yes | The name the end is sent under. |
| `start` | string |  | no | The first day, such as 2026-12-07. A person's own is kept until the page gives a new one. |
| `end` | string |  | no | The last day, such as 2026-12-14. A person's own is kept until the page gives a new one. |
| `min` | string |  | no | The first day that can be given. |
| `max` | string |  | no | The last day that can be given. |
| `unavailable` | list of { date: string, to?: string, reason: string } |  | no | Days that cannot be picked, each with why. The range never passes over one. What a form sends must be checked again by the backend, since a day may be taken while the page is open. |
| `required` | boolean |  | no | Both dates must be given before the form is sent. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `min` needs `previousreason`. With a first day, the button for the month before stops there, and a person must be told why.
- `max` needs `nextreason`. With a last day, the button for the month after stops there, and a person must be told why.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the two dates together, such as "Your stay". Read out before each. |
| `startlabel` | plain | yes | Names the start, such as "Arrive". |
| `endlabel` | plain | yes | Names the end, such as "Leave". |
| `open` | plain | yes | What a screen reader says for the button that opens the calendar, such as "Choose dates". It also names the panel. |
| `previouslabel` | plain | yes | What a screen reader says for the button for the month before, such as "Previous month". |
| `nextlabel` | plain | yes | What a screen reader says for the button for the month after, such as "Next month". |
| `startprompt` | plain | yes | What to do first in the calendar, such as "Pick the first day". |
| `endprompt` | plain | yes | What to do next in the calendar, such as "Pick the last day". |
| `previousreason` | plain | no | Said under the button for the month before while it cannot be pressed. Keep it to a word or two, such as "First month". Needed with min. |
| `nextreason` | plain | no | Said under the button for the month after while it cannot be pressed. Keep it to a word or two, such as "Last month". Needed with max. |

**Events**

| Name | Carries |
|---|---|
| `change` | `start`: string, `end`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the calendar is shown. |
| `startday` | string | `""` | The start as it stands: the page's, typed or picked. |
| `endday` | string | `""` | The end as it stands: the page's, typed or picked. |

### demo-shell

The frame of the demo app, a made-up product built from the registry. Its own bar names the product, links its screens and leads back to the site. A note under the bar says it is a sample, so nobody takes its plans or people for real ones.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [skip-link](blocks.md#skip-link), [navbar](#navbar), [text](blocks.md#text), [link](blocks.md#link), [sample-note](#sample-note), [region](blocks.md#region), [back-to-top](#back-to-top)
- **Defined in:** `definition/compositions/demo-shell.json`

**Slots:** `main`

### dialog

A window over the page that must be dealt with before going on. It has a title, words that describe it, a close button, a body and a footer for its actions. It may be an alert, for a question that must be answered, may leave out its close button, and may put first focus in its body, in its footer or on itself. It is on the overlay stack: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }, and read whether it is open as @open.<handle>. A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). It has no open setting and no close event: the stack alone says whether it is open (0056). Escape, its close button or a press outside closes it, the keyboard stays inside while it is open, and focus goes back to where it was. Its width is a step of the panel scale, its height a step of the panel height scale, and its words a step of the size scale. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, and its size and line height may change at each screen size. The page behind it is dimmed, and may be blurred by a step of the blur scale. The title and the footer stay in view while the body scrolls between them, and a fade at the end of the scrolling part shows there is more, as tall as the brand's --dialog-fade. A head or footer with nothing in it takes no room. Its padding is a step of the space scale, its corners a step of the radius scale, and its edge one of a few named edges. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. It is made of an overlay holding a heading, a close button and the page's blocks, with the dismiss and trap-focus behaviours.

- **Level:** block
- **Other names:** `modal`, `modal-dialog`, `popup`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)), `description` ([text](blocks.md#text)), `close` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `window.open`
- **Defined in:** `recipes/dialog/blocks/dialog.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `height` | any | `fit`, `half`, `tall`, `full` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `titlesize` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `titleleading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `titleweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `titleface` | any | `body`, `heading`, `code`, `display` | no |  |
| `titleunseen` | boolean |  | no | With true the title is read by a screen reader and not drawn. It is still the name of the dialog. |
| `titlecase` | any | `none`, `upper`, `lower`, `title` | no | How the letters of the title are drawn. Without it the title takes the brand's heading case. The words stay as written for a screen reader. |
| `titletracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `titletone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `edge` | any | `card`, `line`, `strong`, `none` | no | The edge round the dialog. Card is the brand's card edge and shadow. Line is a thin edge in the brand's line colour. Strong is the card's edge in the brand's strong line colour, with the card's shadow. None draws no edge. The default is card. |
| `scrolling` | any | `dialog`, `body` | no | What scrolls when the dialog holds more than fits. With dialog the whole dialog scrolls, and the title and the footer stick to its top and bottom. With body only the body scrolls: the title, what is in the head, and the footer stay where they are, and the body is a region a person can reach and scroll with the keyboard. The default is dialog. |
| `resettabs` | boolean |  | no | With true, every set of tabs inside goes back to its first tab each time the dialog opens. Without it the dialog opens on the tab that was chosen last. |
| `stacking` | boolean |  | no | With true it may open on top of another overlay, such as a confirm asked for from an open drawer or phone menu. It closes first, and focus goes back to what opened it. Without it, it is refused while another overlay is open. |
| `footerbar` | boolean |  | no | With true the footer is a bar of its own: the brand's --footer-surface under a thin line, with the room all round it. Without it the footer has the surface of the window. |
| `closetap` | any | `compact`, `roomy` | no |  |
| `closeemphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | no |  |
| `closebutton` | any | `show`, `none` | no | Whether it draws its close button. With none, Escape and the buttons the page puts in its footer still close it, and a press outside does too unless it is an alert. The default is show. |
| `alert` | boolean |  | no | With true it is an alert window (role alertdialog), for a question the person must answer, such as whether to delete something. A press outside does not close it; Escape and its own buttons do. |
| `firstfocus` | any | `start`, `body`, `footer`, `window` | no | Where focus goes as it opens. Start is the first thing in it, the browser's own way. Body and footer are the first thing to press in that part, such as the first field, or the answer a person is most likely to give. Window is the window itself, so a screen reader starts at its title. The default is start. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `width: full` cannot go with `height`. A dialog at the full width already fills the whole screen, so a height step has nothing to set.
- `width: full` cannot go with `round`. A dialog at the full width fills the whole screen edge to edge, so rounded corners would only cut its corners off the screen.
- `closebutton: none` cannot go with `closetap`. With no close button drawn, a tap size for it has nothing to size.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The dialog's heading. It is also the name a screen reader gives the dialog. |
| `description` | plain | no | Words under the title that say more, such as what an answer will do. A screen reader says them as the dialog opens. Left out, nothing is drawn. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`, `footer`, `head`

### drawer

A panel that slides in from one edge of the screen and must be dealt with before going on. It is the side version of the dialog, on the overlay stack the same way: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }; it has no open setting and no close event (0056). A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). A link inside it goes where it says and closes it, so write navigation once. A button in a composition placed inside raises an event of that composition, and the use closes on it: "on chosen": { "close": "menu" }. The page behind it cannot be reached, and Escape, its close button, a press outside or pulling it back the way it came in closes it, and focus goes back to where it was. The slide is skipped for a person who has asked for less motion. A side drawer is as wide as its width step, the brand's drawer width when none is named. At the full step it fills the whole screen from any side. Its surface is a step of the surface scale, the overlay surface when none is named, so a light panel can sit on a dark page. On the inverse surface the brand's inverse accent, cards and edges keep their colour, each held readable on the panel. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, with an icon beside it in the same tone, and its size and line height may change at each screen size, and the page behind it may be blurred by a step of the blur scale. Its padding is a step of the space scale, and the corners that face the page a step of the radius scale. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. A use may say print: show to print what it holds as page content. It may describe itself in words under its title, hold a footer for its actions that stays in view, leave out its close button, and put first focus in its body, in its footer or on itself. It is made of an overlay on a side holding a heading, a close button and the page's blocks, with the dismiss, trap-focus and swipe-dismiss behaviours.

- **Level:** block
- **Other names:** `side-sheet`, `sheet`, `slide-over`, `offcanvas`, `navigation-drawer`, `mobile-navigation`, `close-drawer`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)), `description` ([text](blocks.md#text)), `close` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `window.open`
- **Defined in:** `recipes/drawer/blocks/drawer.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `side` | any | `end`, `start`, `bottom`, `top` | no | Which edge it slides in from. End and start follow the reading direction: end is the right in English and the left in Arabic. Bottom is a sheet that rises from the bottom, and top comes down from the top. They may grow as tall as the brand's --sheet-max. The default is end. |
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `motion` | any | `slide`, `spring`, `fade`, `none` | no | How it comes and goes. Slide moves it in from its edge. Spring does the same at the brand's spring pace, going a little past and settling back. Fade lets it appear where it stands. None shows and hides it at once. The times and paces are the brand's motion settings, and nothing moves for a person who asked for less motion. The default is slide. |
| `surface` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `titlesize` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `titleleading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `titleweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `titleface` | any | `body`, `heading`, `code`, `display` | no |  |
| `titleunseen` | boolean |  | no | With true the title is read by a screen reader and not drawn. It is still the name of the drawer. |
| `titlecase` | any | `none`, `upper`, `lower`, `title` | no | How the letters of the title are drawn. Without it the title takes the brand's heading case. The words stay as written for a screen reader. |
| `titletracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `titletone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `titleicon` | string (icon) |  | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `footerbar` | boolean |  | no | With true the footer is a bar of its own: the brand's --footer-surface under a thin line, with the room all round it. Without it the footer has the surface of the window. |
| `closetap` | any | `compact`, `roomy` | no |  |
| `closebutton` | any | `show`, `none` | no | Whether it draws its close button. With none, Escape, a press outside, pulling it back and the buttons the page puts in it still close it. The default is show. |
| `firstfocus` | any | `start`, `body`, `footer`, `window` | no | Where focus goes as it opens. Start is the first thing in it, the browser's own way. Body and footer are the first thing to press in that part, such as the first field, or the answer a person is most likely to give. Window is the window itself, so a screen reader starts at its title. The default is start. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `width: full` cannot go with `round`. A drawer at the full width fills the whole screen edge to edge, so it has no corner that faces the page to round.
- `closebutton: none` cannot go with `closetap`. With no close button drawn, a tap size for it has nothing to size.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The drawer's heading. It is also the name a screen reader gives the drawer. |
| `description` | plain | no | Words under the title that say more. A screen reader says them as the drawer opens. Left out, nothing is drawn. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`, `footer`

### empty-state

Says that there is nothing to show yet, and what to do about it. A symbol, a heading, a few words and, if wanted, a button, all centred in a dashed box.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [icon](blocks.md#icon), [heading](blocks.md#heading), [text](blocks.md#text)
- **Defined in:** `definition/compositions/empty-state.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | Says what is empty. |
| `message` | plain | yes | Says why, or what to do next. |

**Slots:** `action`

### explainer-step

One step of an explanation: a title and a few words, with an example that shows the step.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [columns](blocks.md#columns), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text)
- **Defined in:** `definition/compositions/explainer-step.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `min` | any | `wide`, `full` | yes | With wide, the example sits beside the words when there is room. With full, it always sits under them. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The name of the step. |
| `body` | plain | yes | A few short sentences that explain the step. |

**Slots:** `example`

### fold-links

A row of links that folds behind a menu button on a narrow screen, made of atoms and the fold-when-narrow behaviour. The page owns whether the folded links are shown.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [row](blocks.md#row), [link](blocks.md#link)
- **Parts a use can set:** `toggle` ([button](blocks.md#button)), `links` ([row](blocks.md#row)). Write `<handle>.<setting>` on the use, such as `toggle.field`
- **Defined in:** `definition/compositions/fold-links.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no | Whether the folded links are shown. The page sets it from expand. |
| `links` | list of { key: string, label: string, to: string } |  | yes | The links, each with a key, its words and where it goes. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `menu` | plain | yes | The words on the button that shows the folded links. |

**Events**

| Name | Carries |
|---|---|
| `expand` | `open`: boolean |
| `fold` | `folded`: boolean |

### lightbox

A picture that opens full size over the page when pressed. It is drawn like the image block, with a small button on its corner that opens the full view, and pressing the picture does the same. The full view is an overlay on the overlay stack: focus goes into it, Escape or its close button closes it, pressing outside the picture closes it, and focus goes back to where it was. It is named by the picture's alt text, and its picture does not load until it first opens. The page behind it is dimmed, and may be blurred by a step of the blur scale. Its open and close buttons may take a tap size, a step of the tap scale. It is made of a layer, an image and an icon button, and an overlay holding a close button and the image, with the dismiss and trap-focus behaviours.

- **Level:** block
- **Other names:** `zoomable-image`, `image-viewer`, `picture-viewer`, `enlarge-image`
- **Drawn by:** web
- **Made from:** [layer](blocks.md#layer), [image](blocks.md#image), [button](blocks.md#button), [overlay](blocks.md#overlay), [stack](blocks.md#stack), [row](blocks.md#row)
- **Parts a use can set:** `opener` ([button](blocks.md#button)), `view` ([overlay](blocks.md#overlay)), `close` ([button](blocks.md#button)), `full` ([image](blocks.md#image)). Write `<handle>.<setting>` on the use, such as `opener.field`
- **Defined in:** `recipes/lightbox/blocks/lightbox.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string (image) |  | no |  |
| `picture` | { src: string, alt: string, width?: number, height?: number } |  | no | A picture from content or from a call's answer, bound with $bind and never typed in (0031, 0048), as the image block takes it. Give either name or picture, not both. |
| `fit` | any | `cover`, `contain` | no |  |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `backing` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `openlabel` | plain | yes | What a screen reader says for the button that opens the full view, such as "Show the picture full size". |
| `closelabel` | plain | yes | What a screen reader says for the button that closes the full view. |

### linked-image

A registered picture that is a link to its own full-size file, such as a photo a person can open larger. It is an outside-link holding an image: the link goes to the picture's file, found by picture-file, and is named by the picture's alt text. With opens set to new it opens in a new window, and a screen reader hears the newwindowlabel words. With brand it links to that brand's own picture where the image has one.

- **Level:** block
- **Other names:** `image-link`, `full-size-image`, `picture-link`
- **Drawn by:** web
- **Made from:** [outside-link](blocks.md#outside-link), [image](blocks.md#image)
- **Defined in:** `recipes/linked-image/blocks/linked-image.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string (image) |  | yes |  |
| `brand` | string |  | no | The id of the brand whose own picture the link opens, where the image has one. Left out, the picture every brand shows. |
| `opens` | any | `here`, `new` | no | Where the picture opens. Here, the default, is this window. New is a new window or tab, and needs newwindowlabel. |
| `fit` | any | `cover`, `contain` | no |  |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `maxheight` | any | `short`, `regular`, `tall` | no |  |
| `place` | any | `center`, `top`, `bottom`, `start`, `end`, `top-start`, `top-end`, `bottom-start`, `bottom-end` | no | Where the picture sits in its box, as on the image. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `opens: new` needs `newwindowlabel`. A person who cannot see a new window open must be told first.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `newwindowlabel` | plain | no | Read out after the picture's name when it opens a new window. |

### listbox-select

Pick one option from a short fixed list, drawn by the page in the brand's look instead of by the browser: a labelled button that shows the chosen words, or the placeholder, and opens a list of options, the chosen one with a tick. The button is heard as the field with its label and the chosen words. Enter, Space, Down or a press opens the list at the chosen option; the arrow keys, Home, End and typing a letter move; Enter, Space or a press picks and closes; Escape or a press outside closes, and focus goes back to the button. It raises change with the value. Use select when the browser's own list is enough or the form must be sent without script, and combobox when a person types to narrow a long list. It is made of a text naming it, a button, a card and a stack with the options look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, pick-option, roving-focus and type-ahead behaviours. Options may stand in named groups: an option-group holds them under a name a screen reader says, and a text placed first in it draws that name as a title. While it is open the page behind does not scroll, as a shadcn/ui or MUI select does, unless the brand sets --select-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. Give it option blocks, or option-group blocks holding them.

- **Level:** block
- **Other names:** `custom-select`, `styled-select`, `select-menu`, `dropdown-select`, `listbox`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text), [button](blocks.md#button), [card](blocks.md#card)
- **Parts a use can set:** `name` ([text](blocks.md#text)), `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)), `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `name.size`
- **Defined in:** `recipes/listbox-select/blocks/listbox-select.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string (field) |  | no | The name of the field on the page. A field-hint or a field-error with the same "for" is tied to it: read with the button, and an error marks it as not valid. It draws its own label, so it takes no field-label. |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `shadow` | any | `none`, `low`, `raised`, `floating`, `top` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters on the button are drawn. Without it the button takes the brand's button case. The words stay as written for a screen reader. |
| `value` | string |  | no | The value of the option chosen. A person's pick is kept until the page gives a new value. |
| `tap` | any | `compact`, `roomy` | no |  |
| `labelunseen` | boolean |  | no | The label is read aloud and not drawn, so the button stands alone, as a shadcn/ui select does. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `labelplace` | any | `above`, `inside`, `raised` | no | Where the label sits. Above is the default. Inside draws it on the button, as a text field's labelplace inside does: resting while nothing is chosen, in place of the placeholder, and raised onto the edge once there is a choice. Raised keeps it on the edge with nothing chosen too, beside the placeholder. |
| `arrowicon` | string (icon) |  | no | The icon drawn as the arrow on the button, by name from the brand's icon set, in place of the brand's down symbol. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `labelunseen` cannot go with `labelplace: inside` or `labelplace: raised`. A label inside is a drawn label, so one that is not drawn has no place to sit.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The name of the field, shown above it and said with it. Required, so the field always has a name. |
| `placeholder` | plain | yes | What the button says while nothing is chosen, such as "Pick a fruit". Required, so the button is never empty. |

**Slots:** `options`

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the list is shown. |
| `words` | string | `""` | The words of the chosen option, shown on the button. |

### menu

A button that opens a list of actions, such as "Edit", "Duplicate" and "Delete". Each item is a button with its own action, the same as any button, drawn as a row of the list. It is for actions, not for going to pages (use links in a navigation) and not for picking a value (use a select). The Down arrow on the button opens it at the first item and the Up arrow at the last. Inside, the arrow keys, Home, End and typing a letter move between items, Escape closes it and puts focus back on the button, and Tab closes it and carries on. Pressing an item does its action and closes the menu. An item may be a checkbox, which ticks and keeps the menu open so several can be ticked, or radios with one name, such as a choice of language: picking one closes the menu, as any choice does, unless keepopen is true. Enter takes either, as Space does. A divider between items is a separator, and an option-group holds items under a name. A menu placed among the items is a submenu: give it side end, and the Right arrow on its button opens it beside the item, and the Left arrow or Escape puts it away and goes back. Words placed among its items, such as a group's label, are not items: the keyboard passes over them. It is made of a button, a card and a stack with the menu look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, roving-focus, type-ahead and menu-role behaviours. To open it from a picture, such as an avatar that opens an account menu or a flag that opens a language menu, put the picture and this in a card and set trigger.cover: a press anywhere on the card opens it (the blocks guide has the card). Its button may take its own tap size, a step of the tap scale. Any setting of its button is set on the use as trigger.<setting> (in the long form, under reach): an icon alone is trigger.icon with trigger.iconalone, its words kept as its name, and another look is trigger.emphasis, trigger.size or trigger.outline. So two that differ only in the button's look are one composition, never a copy. While it is open the page behind does not scroll, as a shadcn/ui or MUI menu does, unless the brand sets --menu-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. The list may line up with the start, the middle or the end of its button, and stands the brand's --panel-offset from it.

- **Level:** block
- **Other names:** `action-menu`, `dropdown-menu`, `context-menu`, `kebab-menu`, `avatar-menu`, `account-menu`, `user-menu`, `profile-menu`, `language-menu-with-flag`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [card](blocks.md#card), [stack](blocks.md#stack)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)), `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `trigger.field`
- **Defined in:** `recipes/menu/blocks/menu.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | no | The name of the menu's button on the page, when it shows only a value, such as "Newest". A field-label with the same "for" must stand with it: a screen reader says the label and then the value. |
| `tap` | any | `compact`, `roomy` | no |  |
| `keepopen` | boolean |  | no | With true picking a radio keeps the menu open, so several choices can be made in a row, such as a sort and a view. Left out, a pick closes it. A checkbox always keeps it open. |
| `align` | any | `start`, `center`, `end` | no | Where the list lines up along its button: with its start, its middle or its end. The default is start. |
| `side` | any | `below`, `end` | no | Where the list opens. Below, under its button, as a menu does. End, beside its button, as a submenu placed among another menu's items does: the arrow toward the end opens it and the arrow toward the start puts it away. The default is below. |
| `badgecount` | number |  | no | A count shown on the button that opens it, as a button's badgecount. Give badgelabel with it. For a bell with a number on its corner, give trigger.icon and trigger.iconframe too. |
| `badgetone` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `badgetone` needs `badgecount`. It colours a count, so there must be one.
- `badgecount` needs `badgelabel`. A number alone does not say what it counts.
- `badgelabel` needs `badgecount`. The words are heard after a count, so there must be one.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button that opens the menu says, such as "Actions". Required, because the button must have a name. |
| `badgelabel` | plain | no | What a screen reader hears after the count, such as 'hidden'. |

**Slots:** `items`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the list is shown. |

### menubar

A bar of menus side by side, as an editor's File, Edit and View. Give it menu blocks. The bar is one stop for the Tab key: Left and Right move between the menus' buttons, Home and End go to the ends, and with a menu open Left and Right carry it to the next. Each menu opens with Enter, Space or Down and works as a menu always does. It is for a set of menus of actions that belong together, not for going to pages (use a navbar). It is made of a row with the menubar-role behaviour.

- **Level:** block
- **Other names:** `menu-bar`, `application-menu`, `file-menu-bar`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row)
- **Defined in:** `recipes/menubar/blocks/menubar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `look` | any | `plain`, `bar` | no | How the bar is drawn. Plain is a row of menus. Bar holds them in one edge, as an editor's menu bar does. The default is plain. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the bar, such as "Editor". Required, because a page can hold more than one bar. |

**Slots:** `menus`

### nav-disclosure

A button in a site's navigation that shows a panel of links under it, such as "Getting started" opening its pages. It is for going to pages, not for actions: the button says whether its panel is open and the links stay links in a list, with no menu roles, so a screen reader reads them as the navigation they are. Enter or Space opens and closes it; Tab moves through the links; Escape, or a press outside, closes it and puts focus back on the button. Give it link blocks, and place it among a navigation's links. Use menu for a list of actions. It is made of a button, a card and a list, with the disclose, anchor-position, dismiss and focus-restore behaviours.

- **Level:** block
- **Other names:** `navigation-menu`, `nav-dropdown`, `mega-menu`, `link-panel`, `flyout-links`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [card](blocks.md#card), [list](blocks.md#list)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.field`
- **Defined in:** `recipes/nav-disclosure/blocks/nav-disclosure.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button that opens the links says, such as "Getting started". Required, because the button must have a name. |

**Slots:** `links`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the panel of links is shown. |

### navbar

The bar across the top of a site: a brand, the links and the actions, such as sign in. On a bar too narrow for the links they fold away behind a menu button, and the same links open under it. The bar's own width decides, not the screen's, and a page a server drew is folded before any script runs. Its menu button is drawn at the compact tap step, or at its own tap size, a step of the tap scale, without changing the links and actions the page puts in it.

- **Level:** block
- **Other names:** `site-header`, `top-bar`, `app-bar`, `nav-bar`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [row](blocks.md#row), [button](blocks.md#button)
- **Parts a use can set:** `links` ([region](blocks.md#region)), `toggle` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `links.kind`
- **Defined in:** `recipes/navbar/blocks/navbar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `toggletap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Main". Required, because a page can hold more than one navigation. |
| `togglelabel` | plain | yes | What a screen reader says for the button that opens and folds the links, such as "Menu". |

**Slots:** `brand`, `links`, `actions`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` |  |

### page-shell

The frame every page of the product's own site sits in. A bar across the top names the product and links the site's pages, then, after a line, the demo app built from the registry and an example health report. It marks the main area as a region and lets a keyboard user skip to it. An arrow at the bottom corner goes back to the top.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [skip-link](blocks.md#skip-link), [navbar](#navbar), [image](blocks.md#image), [text](blocks.md#text), [link](blocks.md#link), [divider](blocks.md#divider), [outside-link](blocks.md#outside-link), [region](blocks.md#region), [back-to-top](#back-to-top)
- **Defined in:** `recipes/page-shell/blocks/page-shell.json`

**Slots:** `main`

### pagination

Links to the other pages of a long list, with the page being shown marked. Its items are links, not buttons, because each page has its own address: a link works without script, opens in a new tab, can be shared, and keeps the Back button honest. A navigation holding a list with the pages look, and mark-current on the link in the current place. Give the links in order: previous, the pages, next. For a range line such as "11-20 of 95", put a text beside it with the word "{from}-{to} of {count}", its two ends from the page-range helper.

- **Level:** block
- **Other names:** `pager`, `page-links`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [list](blocks.md#list)
- **Defined in:** `recipes/pagination/blocks/pagination.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `current` | number |  | no | The place of the page being shown among the links, counted from 1. That link is marked as the current page. |
| `arrows` | any | `words`, `icon-only`, `icon-only-narrow` | no | What the first and last links show when they are previous and next. With icon-only only their symbols are seen, and with icon-only-narrow only below the small screen size; their words are still required and a screen reader still reads them. Words is the default. |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Pages". Required, because a page can hold more than one navigation. |

**Slots:** `items`

### pagination-buttons

Pages turned by buttons, for a list that changes in place with no address of its own, such as rows in a panel or a window: previous and next, the first and last pages, the ones beside the current page and a gap where pages are left out, with the page being shown marked as the current page. Give it count and current; a press raises change with the page asked for, and the page sets current. Small round page buttons are the brand's: --pages-size (24px or more), --pages-radius, --pages-icon-size and, for arrows as wide as the numbers, a small --pages-padding-inline. They size page buttons and links alone, so no brand of their own is needed. When each page has an address, use pagination-pages, whose links work without script and keep the Back button honest.

- **Level:** block
- **Other names:** `page-buttons`, `small-page-buttons`, `round-page-buttons`, `button-pagination`, `pagination-without-addresses`, `pager-buttons`, `client-side-pagination`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [list](blocks.md#list), [icon](blocks.md#icon), [button](blocks.md#button), [text](blocks.md#text)
- **Defined in:** `recipes/pagination/blocks/pagination-buttons.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `count` | number |  | yes | How many pages there are. |
| `current` | number |  | yes | The page being shown, counted from 1. That button is marked as the current page. |
| `arrows` | any | `words`, `icon-only`, `icon-only-narrow` | no | What previous and next show. With icon-only only their symbols are seen, and with icon-only-narrow only below the small screen size; their words are still required and a screen reader still reads them. Words is the default. |
| `settled` | boolean |  | no | False while count may still answer an older question, as while the next page of a list loads. Left out, true. A current past the count raises past only while it is true. |
| `keepends` | boolean |  | no | Keep the places of previous and next where they are not there, at the first and the last page, drawn as a dimmed symbol that is not a link. Left out, they are not drawn. |
| `run` | any | `4`, `5` | no | How many pages an end shows: with 4, the first pages are 1 2 3 4, a gap and the last, and every page shows up to five. Left out, 5, and the row keeps seven places. |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Pages". Required, because a page can hold more than one navigation. |
| `previous` | plain | yes | What the link to the page before says, such as "Previous". |
| `next` | plain | yes | What the link to the page after says, such as "Next". |
| `gap` | plain | yes | What stands where pages are left out, such as an ellipsis. It is words, never a link. |

**Events**

| Name | Carries |
|---|---|
| `change` | `page`: integer |
| `past` | `page`: integer |

### pagination-pages

Page links made from a number of pages and the page being shown, with previous and next, the first and last pages, the ones beside the current page, and a gap where pages are left out. Give it count, current and the address a page number goes after (to). It keeps seven places once there are more than seven pages, so it does not change width as a person moves. A gap is words, not a link, and is not reached by the keyboard. Use pagination when the links are written out one by one, and pagination-buttons for pages with no address. Its page link is marked as the current page. It is made of the page-window helper, links and text in a list with the pages look, and mark-current. For a range line such as "11-20 of 95", put a text beside it with the word "{from}-{to} of {count}", its two ends from the page-range helper.

- **Level:** block
- **Other names:** `page-numbers`, `numbered-pagination`, `pagination-with-ellipsis`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [list](blocks.md#list), [icon](blocks.md#icon), [link](blocks.md#link), [text](blocks.md#text)
- **Defined in:** `recipes/pagination/blocks/pagination-pages.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `count` | number |  | yes | How many pages there are. |
| `current` | number |  | yes | The page being shown, counted from 1. That link is marked as the current page. |
| `to` | string (path) |  | yes | The path of a page on this site with its number put after it, such as /list?page=. It must start with one /; anything else (a script, another site) is refused by the check and draws no links. |
| `arrows` | any | `words`, `icon-only`, `icon-only-narrow` | no | What previous and next show. With icon-only only their symbols are seen, and with icon-only-narrow only below the small screen size; their words are still required and a screen reader still reads them. Words is the default. |
| `settled` | boolean |  | no | False while count may still answer an older question, as while the next page of a list loads. Left out, true. A current past the count raises past only while it is true. |
| `keepends` | boolean |  | no | Keep the places of previous and next where they are not there, at the first and the last page, drawn as a dimmed symbol that is not a link. Left out, they are not drawn. |
| `run` | any | `4`, `5` | no | How many pages an end shows: with 4, the first pages are 1 2 3 4, a gap and the last, and every page shows up to five. Left out, 5, and the row keeps seven places. |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Pages". Required, because a page can hold more than one navigation. |
| `previous` | plain | yes | What the link to the page before says, such as "Previous". |
| `next` | plain | yes | What the link to the page after says, such as "Next". |
| `gap` | plain | yes | What stands where pages are left out, such as an ellipsis. It is words, never a link. |

**Events**

| Name | Carries |
|---|---|
| `past` | `page`: integer |

### pagination-range

A short pager: which records are shown, such as "1-5 of 10", with previous and next. Give it the page, how many records a page holds and how many there are. A press raises change with the page asked for, and the page sets it. The line is a word of your own with its blanks filled, so each language puts it in its own order: { "#orders.range": { "from": { "@state.orders.page": "page-range", "size": 5, "total": "@data.orders.total" }, "to": { the same with "end": "last" }, "total": "@data.orders.total" } }. On the first page previous is a dimmed symbol that cannot be pressed, and on the last page next is, so nothing moves. For numbered pages use pagination-pages or pagination-buttons.

- **Level:** block
- **Other names:** `range-pager`, `table-pager`, `rows-shown`, `previous-next`, `records-range`, `1-5-of-10`, `table-pagination`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [row](blocks.md#row), [text](blocks.md#text), [list](blocks.md#list), [icon](blocks.md#icon), [button](blocks.md#button)
- **Defined in:** `recipes/pagination/blocks/pagination-range.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `page` | number |  | yes | The page being shown, counted from 1. |
| `size` | number |  | yes | How many records a page holds. |
| `total` | number |  | yes | How many records there are. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Pages of orders". |
| `range` | with blanks | yes | Which records are shown, such as "{from}-{to} of {total}". Its two ends come from the page-range helper. |
| `previous` | plain | yes | The name of the button to the page before. Only its symbol is drawn. |
| `next` | plain | yes | The name of the button to the page after. Only its symbol is drawn. |

**Events**

| Name | Carries |
|---|---|
| `change` | `page`: integer |

### person-row

One person in a team, with their role.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [text](blocks.md#text), [badge](blocks.md#badge)
- **Defined in:** `definition/compositions/person-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `person` | { id: string, name: string, role: any } |  | yes |  |

### plan-card

Shows one plan and lets the person choose it.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Defined in:** `definition/compositions/plan-card.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `plan` | { id: string, name: string, features: list of string } |  | yes |  |
| `picked` | boolean |  | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `chooseLabel` | plain | yes | What the choose button says. |

### popover

A panel tied to a button that opens beside it, and holds anything, including things to press. It is not a window: the page behind it stays reachable. Its panel is a dialog named by the button. Opening it moves focus into the panel, and Escape or a press away closes it, and focus goes back to the button. Any setting of its button is set on the use as trigger.<setting> (in the long form, under reach): an icon alone is trigger.icon with trigger.iconalone, its words kept as its name, and another look is trigger.emphasis, trigger.size, trigger.outline or, for the icon, trigger.iconsize. An avatar opens it from a card holding the avatar and the popover with trigger.cover. So two that differ only in the button's look are one composition, never a copy. It is made of a button and a card, with the disclose, dialog-role, dismiss, focus-restore and anchor-position behaviours, and the panel sits in the browser's top layer, so nothing clips it. Use a tooltip for a short note, and a dialog for something that must be dealt with first. The panel may line up with the start, the middle or the end of its button, and stands the brand's --panel-offset from it. Its button may take its own tap size, a step of the tap scale, without changing what the panel holds.

- **Level:** block
- **Other names:** `flyout`, `popout`, `disclosure-panel`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [card](blocks.md#card)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.field`
- **Defined in:** `recipes/popover/blocks/popover.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `buttontap` | any | `compact`, `roomy` | no |  |
| `align` | any | `start`, `center`, `end` | no | Where the panel lines up along its button: with its start, its middle or its end. The default is start. |
| `arrow` | any | `show`, `none` | no | Whether the button draws the small arrow after its words. Show is the default. |
| `badgecount` | number |  | no | A count shown on the button that opens it, as a button's badgecount. Give badgelabel with it. For a bell with a number on its corner, give trigger.icon and trigger.iconframe too. |
| `badgetone` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `badgetone` needs `badgecount`. It colours a count, so there must be one.
- `badgecount` needs `badgelabel`. A number alone does not say what it counts.
- `badgelabel` needs `badgecount`. The words are heard after a count, so there must be one.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button says. It also names the panel to a screen reader. Required, because the button must have a name. |
| `badgelabel` | plain | no | What a screen reader hears after the count, such as 'hidden'. |

**Slots:** `body`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the panel is shown. |

### pricing-table

Shows the plans side by side so someone can pick one.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [columns](blocks.md#columns), [plan-card](#plan-card)
- **Defined in:** `definition/compositions/pricing-table.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `plans` | list of { id: string, name: string, features: list of string } |  | yes |  |
| `chosenPlan` | string |  | no | The id of the plan the person chose, if any. |
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Give 1 when it is the title of the page. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The headline. |
| `intro` | plain | yes | One line under the headline. |
| `chooseLabel` | plain | yes | What each choose button says. |

### removable-tag

A tag a person can take away, such as a filter that is on. It is the tag atom with a button inside it, drawn as an icon alone (iconframe padded, as the icon button was), after the words, showing the brand's close symbol. The button's words are what a screen reader says for it. Pressing it raises remove. The tag does not take itself away: the page hears remove and drops it from its list.

- **Level:** block
- **Other names:** `removable-chip`, `deletable-chip`, `dismissible-tag`
- **Drawn by:** web
- **Made from:** [tag](blocks.md#tag), [button](blocks.md#button)
- **Defined in:** `recipes/removable-tag/blocks/removable-tag.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the tag says. |
| `removelabel` | plain | yes | What a screen reader says for the remove button, such as "Remove red". Required, because the button shows only a symbol. |

**Events**

| Name | Carries |
|---|---|
| `remove` | nothing |

### reorder-list

A list a person can put in another order, made of atoms and the reorder behaviour. Alt with an arrow key moves the item with focus, and a drag moves one with the pointer. The page owns the order.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button)
- **Defined in:** `definition/compositions/reorder-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `entries` | list of { key: string, label: string } |  | yes | The items, in order, each with a key and its words. |

**Events**

| Name | Carries |
|---|---|
| `reorder` | `key`: string, `from`: number, `to`: number, `order`: list of string |

### sample-note

Says at the top of a demo page that it is a sample screen for a made-up company, drawn from the registry, so nobody takes its plans or people for real ones.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [alert](#alert), [text](blocks.md#text)
- **Defined in:** `definition/compositions/sample-note.json`

### saved-toast

A button that saves, and a toast that says it is saved, with an action to take it back. The toast goes by itself after the brand's time, waits while pointed at or focused, and its close button puts it away at once. Made of a button and the toast, holding whether the toast shows as a value of its own.

- **Level:** block
- **Other names:** `toast-example`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [toast](#toast)
- **Defined in:** `definition/compositions/saved-toast.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `save` | plain | yes | The words on the button that saves. |
| `message` | plain | yes | What the toast says once it is saved. |
| `undo` | plain | yes | The words on the toast's action that takes it back. |
| `closelabel` | plain | yes | What a screen reader says for the toast's close button. |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `shown` | boolean | `false` | Whether the toast shows. |

### section-panel

A button that opens and closes a named part of the page, such as a panel of filters. The part is a region of kind section, so a screen reader lists it by its name, and the button says whether it is open and which part it opens. It is made of a button and a region, with the disclose behaviour.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [region](blocks.md#region), [text](blocks.md#text)
- **Parts a use can set:** `part` ([region](blocks.md#region)). Write `<handle>.<setting>` on the use, such as `part.kind`
- **Defined in:** `definition/compositions/section-panel.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The words on the button. |
| `name` | plain | yes | Names the part it opens. |
| `body` | plain | yes | The words in the part. |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the part is shown. |

### segmented

One choice out of a few, drawn as joined segments, such as month or year. Give it radio blocks with the same name. The chosen segment is marked by a heavier edge and bold words as well as by colour. A row with the segments look and the pick-one behaviour, which makes it a named radio group; the radios keep their real inputs, so the arrow keys move between them.

- **Level:** block
- **Other names:** `segmented-control`, `button-group`, `choice-bar`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row)
- **Defined in:** `recipes/segmented/blocks/segmented.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the set of choices, such as "Billing". Required, because a page can hold more than one set. |

**Slots:** `items`

### select-field

A select with its label, tied together by a handle, so it can be used more than once on a page with no id typed in.

- **Level:** block
- **Other names:** `labelled-select`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [field-label](blocks.md#field-label), [select](blocks.md#select)
- **Parts a use can set:** `choice` ([select](blocks.md#select)). Write `<handle>.<setting>` on the use, such as `choice.name`
- **Defined in:** `definition/compositions/select-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | The value of the option picked to start with. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The name of the field. |

**Slots:** `options`

### show-more

A button that shows and hides a few more words beside it, made of atoms and the disclose behaviour. The page owns whether they are shown.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [text](blocks.md#text)
- **Parts a use can set:** `more` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `more.size`
- **Defined in:** `definition/compositions/show-more.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no | Whether the words are shown. The page sets it from expand. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The words on the button. |
| `more` | plain | yes | The words it shows and hides. |

**Events**

| Name | Carries |
|---|---|
| `expand` | `open`: boolean |

### sidebar

A navigation down the side of a page, with its links in groups that have headings, and the page being shown marked. A button folds it away. Give it sidebar-group blocks, each with its heading and its links. It starts open on a wide screen and folded on a narrow one, or as collapsed says, then follows the person; Escape in it folds it and puts focus back on the button. Its fold button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links the page puts in it.

- **Level:** block
- **Other names:** `side-nav`, `side-navigation`, `nav-rail`, `left-nav`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [region](blocks.md#region)
- **Parts a use can set:** `toggle` ([button](blocks.md#button)), `nav` ([region](blocks.md#region)). Write `<handle>.<setting>` on the use, such as `toggle.field`
- **Defined in:** `recipes/sidebar/blocks/sidebar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `collapse` | any | `hide`, `rail` | no | What is left when it is folded. With hide, only the button. With rail, a narrow strip with a line beside it. The default is hide. |
| `collapsed` | boolean |  | no | Whether it starts folded. Left out, it starts open on a wide screen and folded on a narrow one. After that, the person decides. |
| `toggletap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Section". Required, because a page can hold more than one navigation. |
| `togglelabel` | plain | yes | What a screen reader says for the button that folds and opens the sidebar, such as "Menu". |

**Slots:** `groups`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `true` | Whether the navigation shows. The sidebar's own: it starts by collapsed or the screen, then the person's button changes it. |

### sidebar-group

One group of links in a sidebar: a list named by the heading over it. Give it its heading words and its links. Without a heading it is a plain list of links. A sidebar gives its groups their look.

- **Level:** block
- **Other names:** `nav-group`, `link-group`, `side-nav-section`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [heading](blocks.md#heading), [list](blocks.md#list)
- **Parts a use can set:** `title` ([heading](blocks.md#heading)). Write `<handle>.<setting>` on the use, such as `title.rank`
- **Defined in:** `recipes/sidebar-group/blocks/sidebar-group.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rank` | any | `2`, `3`, `4` | no | Where the heading sits in the page's outline. The default is 2. It is drawn small and quiet in a sidebar whatever its rank. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `heading` | plain | no | The words over the group, such as "Start". The list is named by them. |

**Slots:** `links`

### signup-form

Asks for a name, a company and an email, and starts a sign-up.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [form](blocks.md#form), [stack](blocks.md#stack), [text-field](blocks.md#text-field), [row](blocks.md#row), [button](blocks.md#button)
- **Defined in:** `definition/compositions/signup-form.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `nameLabel` | plain | yes | Label for the name field. |
| `companyLabel` | plain | yes | Label for the company field. |
| `emailLabel` | plain | yes | Label for the email field. |
| `submitLabel` | plain | yes | What the button says. |

### signup-panel

Invites someone to start a free trial.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [signup-form](#signup-form)
- **Defined in:** `definition/compositions/signup-panel.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Give 1 when it is the title of the page. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The headline. |
| `intro` | plain | yes | One line under the headline. |
| `nameLabel` | plain | yes | Label for the name field. |
| `companyLabel` | plain | yes | Label for the company field. |
| `emailLabel` | plain | yes | Label for the email field. |
| `submitLabel` | plain | yes | What the button says. |

### sortable-list

A list a person can put in order. Give it its entries, each with a key and its words. Every item has move up and move down buttons, Alt with the Up and Down keys moves the item that has focus, and dragging an item is a third way, never the only one. A move button at an end stays in its place but is out of reach, and focus stays on the button used after its item moves. A spoken update says where the item went, such as "Position 2 of 5", from the page's own words. It raises reorder with the item's key, where it came from and went to, counted from 1, and the keys in the new order. A page that gives order owns the order and sets it from reorder; left out, the list keeps its own. Its move buttons are drawn at the compact tap size, or at movetap, a step of the tap scale. A list made of atoms and the reorder behaviour.

- **Level:** block
- **Other names:** `reorderable-list`, `drag-list`, `sortable`, `drag-and-drop-list`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text), [list](blocks.md#list), [row](blocks.md#row), [button](blocks.md#button), [announce](blocks.md#announce)
- **Parts a use can set:** `name` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `name.size`
- **Defined in:** `recipes/sortable-list/blocks/sortable-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `entries` | list of { key: string, label: string } |  | yes | The items, each with a key and its words, in the order they start in. |
| `order` | list of string |  | no | The keys of the entries in the order shown. Given, the page owns the order and sets it from reorder's order. Left out, the list keeps its own order, starting as the entries are given. |
| `movetap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the list, such as "Steps". Required. |
| `moveuplabel` | plain | yes | What the move up button says, such as "Move up". The item's own words are added after it, so each button names its item. |
| `movedownlabel` | plain | yes | What the move down button says, such as "Move down". |
| `positionlabel` | plain | yes | The first word of the spoken update, such as "Position". The update reads like "Position 2 of 5". |
| `oflabel` | plain | yes | The word between the place and the total in the spoken update, such as "of". |

**Events**

| Name | Carries |
|---|---|
| `reorder` | `key`: string, `from`: number, `to`: number, `order`: list of string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `moved` | list of string | `[]` | The order a person chose, read only while the page gives no order (0057). |
| `said` | string | `""` | The spoken update after the last move, such as "Position 2 of 5". |

### step-list

The steps of a task in order, with the one a person is at marked as current for a screen reader, made of atoms and the mark-current behaviour. The steps are only read: use the step-marker recipe when a person presses one.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [list](blocks.md#list), [text](blocks.md#text)
- **Defined in:** `definition/compositions/step-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `steps` | list of { key: string, label: string } |  | yes | The steps, each with a key and its words. |
| `current` | string |  | yes | The key of the step a person is at. |

### step-marker

The steps of a task as markers a person can press: each a number and its words, with a line to the next. A done step shows the brand's check in place of its number, and a screen reader hears the done word after its words. The step a person is at is filled and marked as the current step. Pressing one raises choose; the page sets current. Use step-list when the steps are only read. It is made of buttons in a list with the steps look, and mark-current.

- **Level:** block
- **Other names:** `progress-steps`, `wizard-steps`, `stepper`
- **Drawn by:** web
- **Made from:** [list](blocks.md#list), [button](blocks.md#button)
- **Defined in:** `recipes/step-marker/blocks/step-marker.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `steps` | list of { key: string, label: string, done?: boolean } |  | yes | The steps in order, each with a key, its words and, once it is done, done. |
| `current` | string |  | yes | The key of the step a person is at. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `done` | plain | yes | What a screen reader says after the words of a done step, such as "Done". |

**Events**

| Name | Carries |
|---|---|
| `choose` | `key`: string |

### tab-set

One panel of several shown at a time, chosen by a row of tabs, made of atoms and the select-one and roving-focus behaviours. The arrow keys move between the tabs. A page that gives selected owns which tab is chosen, and sets it from choose; left out, the set keeps its own choice. A panel says its body words, and holds any blocks the page places in panels with that tab's key.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [heading](blocks.md#heading), [row](blocks.md#row), [button](blocks.md#button), [text](blocks.md#text)
- **Parts a use can set:** `title` ([heading](blocks.md#heading)), `panel` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `title.rank`
- **Defined in:** `definition/compositions/tab-set.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tabs` | list of { key: string, label: string, body?: string } |  | yes | The tabs, each with a key, its words and, if it has any, what its panel says. Blocks placed in panels with a tab's key are drawn in that panel, after its words. |
| `selected` | string |  | no | The key of the chosen tab. Given, the page owns it and sets it from choose and move. Left out, the set keeps its own choice, starting at the first tab. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | Names the set of tabs. |

**Slots:** `panels`

**Events**

| Name | Carries |
|---|---|
| `choose` | `key`: string, `index`: number |
| `move` | `key`: string, `index`: number |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `chosen` | string | `""` | The tab a person chose, read only while the page gives no selected (0057). |

### tabs

A row of tabs that chooses one panel to show out of several. Give it its tabs, each with a key and its words, and place the blocks of each panel in panels with that tab's key. The Left and Right keys move to the next tab and choose it, turning round in a language read right to left, and Home and End go to the first and last. A page that gives selected owns which tab is chosen and sets it from change; left out, the tabs keep their own choice, starting at the first. The room between the tabs, to each side of a tab's words and after its number are steps of the space scale, each of which may change at each screen size, so three tabs fit on one line on a phone. A row with the tabs or pills look, buttons, and the select-one and roving-focus behaviours. Use an accordion when the sections may stay open together.

- **Level:** block
- **Other names:** `tab-bar`, `tab-list`, `tabbed-panel`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text), [row](blocks.md#row), [button](blocks.md#button)
- **Parts a use can set:** `name` ([text](blocks.md#text)), `panel` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `name.size`
- **Defined in:** `recipes/tabs/blocks/tabs.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tabs` | list of { key: string, label: string } |  | yes | The tabs, in order, each with a key and the words on it. The blocks placed in panels with a tab's key are its panel. |
| `selected` | string |  | no | The key of the chosen tab. Given, the page owns it and sets it from change. Left out, the tabs keep their own choice, starting at the first. |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `look` | any | `underline`, `pill`, `track` | no | How the row of tabs is drawn. Underline sits the tabs on a thin rule and marks the chosen one with a bar in the action colour; a brand that fills its chosen tab keeps this look unfilled with --tab-underline-surface and --tab-underline-text. Pill fills the chosen one with the brand's highlight surface. Track sits all the tabs in one muted rounded track and lifts the chosen one onto the surface. In both the chosen tab is also semibold, so it never rests on colour alone. The default is underline. |
| `labels` | any | `plain`, `numbered` | no | With numbered, each tab shows its place, 01, 02, 03, before its words, in the muted colour or the numbertone step. The number is part of the tab's name, so a screen reader says what is shown. The default is plain. |
| `numbertone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `numbergap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters on the tabs are drawn. Without it the tabs take the brand's button case. The words stay as written for a screen reader. |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `tabpadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `overflow` | any | `wrap`, `scroll` | no | What the row does when the tabs do not fit on one line, as on a phone. Wrap puts them on a second line. Scroll keeps them on one line that scrolls sideways; the chosen tab is always brought into view, and the keys still move between them. The default is wrap. |
| `tap` | any | `compact`, `roomy` | no |  |
| `panelgap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `numbertone` needs `labels: numbered`. The number tone colours the numbers before the tabs' words, and only numbered tabs show numbers.
- `numbergap` needs `labels: numbered`. The number gap is the room after each tab's number, and only numbered tabs show numbers.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the row of tabs, such as "Plan details". Required, because a page can hold more than one set of tabs. |

**Slots:** `panels`

**Events**

| Name | Carries |
|---|---|
| `change` | `selected`: number, `key`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `chosen` | string | `""` | The tab a person chose, read only while the page gives no selected (0057). |

### team-list

Lists the people in a team and lets someone invite another.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [person-row](#person-row), [row](blocks.md#row), [text-field](blocks.md#text-field), [button](blocks.md#button)
- **Defined in:** `definition/compositions/team-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `people` | list of { id: string, name: string, role: any } |  | yes |  |
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Give 1 when it is the title of the page. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The headline. |
| `inviteLabel` | plain | yes | Label for the invite field. |
| `inviteButton` | plain | yes | What the invite button says. |

### timeline

What happened, in order, down a line: each item a marker with a line to the next, its words, and a time and a note where it has them. The line runs between two markers and never after the last. A marker is the brand's symbol for the item's tone, and a screen reader hears the tone as a word before the item's own words, so it never rests on colour. It is made of a bare list, a row for each item, and a divider that runs down. For a marker of your own, such as an avatar, or other parts, such as a card, copy its row into a list of your own.

- **Level:** block
- **Other names:** `activity-feed`, `history`, `event-list`, `timeline-connector`, `audit-trail`, `vertical-steps`
- **Drawn by:** web
- **Made from:** [list](blocks.md#list), [row](blocks.md#row), [stack](blocks.md#stack), [icon](blocks.md#icon), [divider](blocks.md#divider), [text](blocks.md#text), [date-time](blocks.md#date-time)
- **Defined in:** `recipes/timeline/blocks/timeline.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `entries` | list of { key: string, tone: any, toneword: string, title: string, date?: string, note?: string } |  | yes | What happened, in the order it is drawn, each with a key, a tone, the tone in a word and its words. The tone picks the marker: the brand's symbol for it, in its colour. Toneword is what a screen reader hears for the marker, such as Failed, from content in the page's language. Date is the moment in the standard form, such as 2026-12-07T09:30:00Z, written as the page's language writes it. Note is a longer line under the words. |
| `show` | any | `date`, `time`, `both` | no | What is written of each date. The default is date. |

### toast

A short note that a thing is done, such as "Saved", shown in a corner of the screen over the page, with an action such as "Undo" beside it. It goes by itself after the brand's --notice-time, which no brand may set under the product's least, and waits while the pointer is over it or focus is in it, so a person reading it or about to press its action is never cut off. Its close button puts it away at once. A screen reader says it politely, without moving focus, from a live region that is on the page before it shows. It is for news a person can miss: what it says must also be on the page or where its action leads, and a message that needs an answer is an alert or a dialog. The page owns whether it shows: set shown, and hear dismiss, with the reason time or close, to set it back. It is made of a stack with the notices look and the live-region behaviour, holding a card with the timed-dismiss behaviour, its words, the page's action and a close button.

- **Level:** block
- **Other names:** `snackbar`, `notification-toast`, `sonner`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [card](blocks.md#card), [row](blocks.md#row), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `region` ([stack](blocks.md#stack)), `note` ([card](blocks.md#card)), `close` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `region.gap`
- **Defined in:** `recipes/toast/blocks/toast.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `shown` | boolean |  | no | Whether the note shows. The page owns it: it sets it to true to show the note, and back to false when it hears dismiss. |
| `closebutton` | any | `show`, `none` | no | Whether it draws its close button. With none, the note still goes by itself after a time. The default is show. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `message` | plain | yes | What happened, in a few words, such as "Saved". A screen reader says it as it shows. |
| `description` | plain | no | A second line under the message, such as when it happened, in a quieter tone. |
| `closelabel` | plain | yes | What a screen reader says for the close button, such as "Dismiss". |

**Slots:** `action`

**Events**

| Name | Carries |
|---|---|
| `dismiss` | `reason`: string |

### toggle-group

A few toggle buttons joined in one row, of which at most one is pressed, such as left, centre and right alignment. Give it toggle-button blocks. Each is a real button that says whether it is pressed, with its own stop for the Tab key, and the pressed one is marked by a tick and a heavier edge as well as by colour. Pressing one unpresses the others and raises pick with its key and place, or an empty key when none is left pressed. Each button still raises its own change. With keep, one always stays pressed. Use segmented when the arrow keys should move the choice and the set is one stop for the Tab key. A row with the segments look and the press-one behaviour.

- **Level:** block
- **Other names:** `toggle-button-group`, `exclusive-buttons`, `pressed-buttons`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row)
- **Defined in:** `recipes/toggle-group/blocks/toggle-group.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `keep` | boolean |  | no | One stays pressed: pressing the pressed one changes nothing. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the group, such as "Alignment". Required, because a page can hold more than one group. |

**Slots:** `items`

**Events**

| Name | Carries |
|---|---|
| `pick` | `key`: string, `index`: number |

### tooltip

A short note that shows while the thing it describes is pointed at or has keyboard focus, such as what an icon button does. It holds words only, never something to press: use a popover for that. Focus shows it at once, and a resting pointer after the brand's --tip-wait. It stays while the pointer moves onto it, and Escape puts it away. A screen reader reads it after the control's own name. It is drawn on the brand's --tip-surface with --tip-text, in the browser's top layer above what it describes, in the middle of it and the brand's --tip-offset away, or below when there is no room. It is as wide as its words up to the brand's --tip-width-max, then they wrap. It is made of a row holding what it describes and a card with the tip look, with the hover-tip and anchor-position behaviours.

- **Level:** block
- **Other names:** `tip`, `hover-text`, `hint-bubble`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [card](blocks.md#card), [text](blocks.md#text)
- **Parts a use can set:** `trigger` ([row](blocks.md#row)), `note` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.spread`
- **Defined in:** `recipes/tooltip/blocks/tooltip.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The note. Keep it short. A screen reader reads it after the control's own name. |

**Slots:** `trigger`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the note is shown. |

## Pages in detail

### atoms-page

Shows every atom, group by group, each with a live example.

- **Level:** page
- **Route:** `/atoms`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row), [outside-link](blocks.md#outside-link), [columns](blocks.md#columns), [atom-example](#atom-example), [link](blocks.md#link), [rich-text](blocks.md#rich-text), [code-sample](blocks.md#code-sample), [inline-code](blocks.md#inline-code), [quote](blocks.md#quote), [list](blocks.md#list), [term-list](blocks.md#term-list), [amount](blocks.md#amount), [date-time](blocks.md#date-time), [table](blocks.md#table), [badge](blocks.md#badge), [data-grid](#data-grid), [button](blocks.md#button), [popover](#popover), [disclosure](blocks.md#disclosure), [divider](blocks.md#divider), [key](blocks.md#key), [highlight](blocks.md#highlight), [toggle-button](blocks.md#toggle-button), [icon](blocks.md#icon), [skip-link](blocks.md#skip-link), [text-field](blocks.md#text-field), [field-label](blocks.md#field-label), [number-field](blocks.md#number-field), [text-area](blocks.md#text-area), [select-field](#select-field), [option](blocks.md#option), [checkbox](blocks.md#checkbox), [radio](blocks.md#radio), [switch](blocks.md#switch), [slider](blocks.md#slider), [date-field](blocks.md#date-field), [day-grid](blocks.md#day-grid), [time-field](blocks.md#time-field), [file-field](blocks.md#file-field), [colour-field](blocks.md#colour-field), [select](blocks.md#select), [field-hint](blocks.md#field-hint), [field-error](blocks.md#field-error), [field-group](blocks.md#field-group), [option-group](blocks.md#option-group), [form](blocks.md#form), [suggestions](blocks.md#suggestions), [removable-tag](#removable-tag), [tag](blocks.md#tag), [progress](blocks.md#progress), [meter](blocks.md#meter), [busy](blocks.md#busy), [placeholder](blocks.md#placeholder), [status-dot](blocks.md#status-dot), [announce](blocks.md#announce), [image](blocks.md#image), [linked-image](#linked-image), [avatar](blocks.md#avatar), [figure](blocks.md#figure), [video](blocks.md#video), [audio](blocks.md#audio), [layer](blocks.md#layer), [overlay](blocks.md#overlay), [bar](blocks.md#bar), [masonry](blocks.md#masonry), [card](blocks.md#card), [brand-section](blocks.md#brand-section), [region](blocks.md#region), [scroll-box](blocks.md#scroll-box), [ratio-box](blocks.md#ratio-box), [spacer](blocks.md#spacer), [dialog](#dialog), [tooltip](#tooltip), [saved-toast](#saved-toast), [accordion](#accordion), [breadcrumb](#breadcrumb), [pagination](#pagination), [alert](#alert), [empty-state](#empty-state), [calendar](#calendar), [date-range](#date-range), [menu](#menu), [listbox-select](#listbox-select), [menubar](#menubar), [toggle-group](#toggle-group), [nav-disclosure](#nav-disclosure), [drawer](#drawer), [lightbox](#lightbox), [sortable-list](#sortable-list), [step-marker](#step-marker), [carousel](#carousel), [tabs](#tabs), [combobox](#combobox), [confirm-overlay](#confirm-overlay), [show-more](#show-more), [section-panel](#section-panel), [anchored-note](#anchored-note), [step-list](#step-list), [tab-set](#tab-set), [fold-links](#fold-links), [reorder-list](#reorder-list), [navbar](#navbar), [sidebar](#sidebar), [sidebar-group](#sidebar-group)
- **Defined in:** `definition/pages/atoms.json`

- **Content key:** `atoms`

### home-page

The demo app's sign-up screen: what the product does, beside the form to start a free trial.

- **Level:** page
- **Route:** `/demo/signup`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [demo-shell](#demo-shell), [columns](blocks.md#columns), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [list](blocks.md#list), [signup-panel](#signup-panel)
- **Defined in:** `definition/pages/home.json`

- **Content key:** `home`

### how-it-works-page

Explains how the system works, step by step, with a live example for each step.

- **Level:** page
- **Route:** `/how-it-works`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [explainer-step](#explainer-step), [code-sample](blocks.md#code-sample), [pricing-table](#pricing-table), [card](blocks.md#card), [signup-form](#signup-form), [columns](blocks.md#columns), [brand-section](blocks.md#brand-section), [signup-panel](#signup-panel), [team-list](#team-list), [plan-card](#plan-card), [row](blocks.md#row), [outside-link](blocks.md#outside-link)
- **Defined in:** `definition/pages/how-it-works.json`

- **Content key:** `how-it-works`
- **Data:** `plans` from the call `plans.list`, `people` from the call `team.list`

### landing-page

The front door: what InRegisterAi is for, the three kinds of drift it stops, how it works, the same blocks in three brands, and how to run it yourself.

- **Level:** page
- **Route:** `/`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [columns](blocks.md#columns), [wordmark](blocks.md#wordmark), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row), [outside-link](blocks.md#outside-link), [mosaic](blocks.md#mosaic), [quote](blocks.md#quote), [drift-picture](blocks.md#drift-picture), [change-story](blocks.md#change-story), [layers-picture](blocks.md#layers-picture), [brand-section](blocks.md#brand-section), [badge](blocks.md#badge), [pricing-table](#pricing-table), [card](blocks.md#card), [form](blocks.md#form), [field-label](blocks.md#field-label), [colour-field](blocks.md#colour-field), [button](blocks.md#button), [list](blocks.md#list), [code-sample](blocks.md#code-sample)
- **Defined in:** `definition/pages/landing.json`

- **Content key:** `landing`
- **Data:** `plans` from the call `plans.list`

### pricing-page

The demo app's plans screen: the plans to choose from, then answers to the usual questions.

- **Level:** page
- **Route:** `/demo/pricing`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [demo-shell](#demo-shell), [pricing-table](#pricing-table), [stack](blocks.md#stack), [heading](blocks.md#heading), [accordion](#accordion)
- **Defined in:** `definition/pages/pricing.json`

- **Content key:** `pricing`
- **Data:** `plans` from the call `plans.list`

### starting-from-a-scan-page

Directions for someone who has run the scanner on their own app: how to run it, how to tell it what is shared, how to block new drift in CI, and where each kind of finding would live in InRegisterAi.

- **Level:** page
- **Route:** `/starting-from-a-scan`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [explainer-step](#explainer-step), [code-sample](blocks.md#code-sample), [term-list](blocks.md#term-list), [row](blocks.md#row), [link](blocks.md#link)
- **Defined in:** `definition/pages/starting-from-a-scan.json`

- **Content key:** `starting-from-a-scan`

### team-page

The demo app's team screen: the people in the team, with how many of the plan's seats they use.

- **Level:** page
- **Route:** `/demo/team`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [demo-shell](#demo-shell), [columns](blocks.md#columns), [stack](blocks.md#stack), [busy](blocks.md#busy), [alert](#alert), [team-list](#team-list), [card](blocks.md#card), [heading](blocks.md#heading), [text](blocks.md#text), [meter](blocks.md#meter), [link](blocks.md#link)
- **Defined in:** `definition/pages/team.json`

- **Content key:** `team`
- **Data:** `people` from the call `team.list`
