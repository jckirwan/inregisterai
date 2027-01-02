# Compositions and pages

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A composition is described as data: a list of placed blocks, with no code of its own. A page is a composition with a route. This definition has 116 compositions and 9 pages. The coded blocks they use are in [blocks](blocks.md).

## Compositions

| Name | Level | Purpose |
|---|---|---|
| [accordion](#accordion) | block | A stack of disclosures where only one is open at a time, made of disclosure atoms. Each disclosure gets one group name, made from the stack's handle, so the browser closes the open one when another opens, with no script. With many, any number can be open at once. A section says its body words, and holds any blocks the page places in panels with that section's key. |
| [action-row](#action-row) | block | A row of actions that stays on one line. Those that do not fit go into a menu at its end, and come back when there is room. Give it the actions, each with a key and its words, the most used first. A press raises pick with the key, from the row or from the menu. |
| [alert](#alert) | block | A message in the page that stays until it is dealt with. The tone shows as a symbol and a bar down its start edge, and a screen reader hears it as a word, so it never rests on colour alone. It is a named group (its role) and is not spoken unless asked to be. The body slot holds the longer words. The actions slot holds what to press, such as a button or a link, and is left out of the box when it is empty. |
| [all-ticks](#all-ticks) | block | One box that ticks every box in the part under it, however they are placed there, such as in a grid or in cards. It is ticked when all are, and mixed when some are. |
| [anchored-note](#anchored-note) | block | A button that opens a short note placed just under it, made of atoms and the disclose and anchor-position behaviours. The note stays on the screen at any width. The page owns whether it is open. |
| [appearance](#appearance) | block | A choice of light, dark or the device's own setting for the whole page, kept on the device, with a part that can be read the other way. The choice is drawn once the page wakes, since a server does not know it. |
| [atom-example](#atom-example) | block | Shows one atom: its name, what it is for, and a live example of it. |
| [atoms-cover](#atoms-cover) | block | Shows a waiting state over the whole screen, started by a button and ended by one. |
| [back-to-top](#back-to-top) | block | An arrow at the bottom corner of the screen that goes back to the top of the page. It shows once a person has gone down more than half a screen. Put it last on a page, or in the frame round every page. It takes the bottom edge, so a page that has it has no other bar there. |
| [board](#board) | block | Cards in columns, such as work to do, in hand and done, that a person sends from one column to another. Each card has a button for the column before and one for the column after, Alt with the Left or Right key does the same, and a drag is a third way, never the only one. Give it its lanes, each with a key and its words, and its entries, each with the lane it starts in. With search, from a search field on the page, only the cards that hold those words show. A card goes to the end of its new column, focus goes with it, and a spoken update says where it went. It raises move with the card's key, the lane it was in and the one it goes to, and shows the move at once. |
| [board-card](#board-card) | block | One card of a board, with a button for the column before and one for the column after. At an end there is no button for that side. The board draws it. |
| [booking-schedule](#booking-schedule) | block | A week or a day of bookings that a person can move, lengthen and make: the schedule with a button for each thing a drag does. It raises move, make and open. The page keeps the list of events. |
| [breadcrumb](#breadcrumb) | block | The way back up from this page to the front of the site: a navigation holding a list of links, with the brand's next symbol between them. The last one is the page being shown. |
| [calendar](#calendar) | block | A month of days with a button either side to change the month, to pick one day, a week, or a first and a last. With unit it picks a month, a quarter, a year or a decade. It picks several weeks or a first and a last week, takes ready picks such as This month, says a wrong pick, and holds blocks in its days. With zoom the heading goes up to the months and the years. Use it on a page where the days themselves matter, such as a booking with closed days. For one date in a form, use date-field: it is shorter to fill in and a phone shows its own picker. For a start and an end in a form, use date-range, which opens this one. The arrow keys move by a day and a week, Home and End to the ends of the week, Page Up and Page Down by a month, with Shift by a year, and Enter or Space picks. The first day of the week, the month and the days are written as the page's language writes them. With monthoptions and yearoptions two lists stand in place of the heading, to jump to any month and year. It is made of the day-grid, two buttons and a date-time, and two selects for the jump. |
| [carousel](#carousel) | block | Slides shown one at a time, with previous and next buttons, a swipe, and a button that starts and pauses a timed move. It is still until a person presses that button. A moving carousel waits while the pointer is over the slides or the previous and next buttons, or focus is in them. A person who asked for less motion gets no timed move, no slide and no button for it. A slide says its title and words, and holds any blocks the page places in panels with that slide's key. It is made of stacks, buttons and the slides behaviour. |
| [chart-card](#chart-card) | block | A card with a heading and a chart of up to two series under it, such as sales and costs by month. It is made of the card, a heading and the plot. For more series, a second axis or slices, place the plot yourself. |
| [checked-form](#checked-form) | block | A form that lists every field that is not right in one place when it is sent, at its top, each as a button that goes to its field. The words are the ones each field was given, else the browser's. Put the fields in body and tie an action to send. A short form does not need it: the browser shows one at a time. |
| [closable-tabs](#closable-tabs) | block | A row of tabs a person can close and add to, such as open files. Each tab ends in a close mark, and Delete closes the tab with focus. The page owns the list: on close takes the tab with that key out (the helper dropped), and on add puts one more in, with a key no other has (the helper appended). When the chosen tab goes, the one now in its place is chosen. Give each tab its words, and the words of its panel where it has any. |
| [colour-fields](#colour-fields) | block | One colour typed as a hex value or channel by channel: red, green, blue and how solid it is. The fields hold one colour between them, the arrow keys step them, and what is no colour is put back. Each field is sent with a form. |
| [column-table](#column-table) | block | A table whose columns the page gives, each saying how its cells are drawn: words, a link, tags, or buttons that act on the row. A drawing of another kind is a cell block of your own: register this recipe and add it to column-table-cell. |
| [column-table-cell](#column-table-cell) | block | One cell of a column table, drawn by its column's kind: words, a link, tags, or buttons that act on the row. The column table draws it. |
| [column-table-row](#column-table-row) | block | The cells of one row of a column table, one for each column the page gave. The column table draws it. |
| [combobox](#combobox) | block | A field you type in, with a list of choices that narrows as you type. The person may type something that is not in the list. Its list is drawn by the block, so it can be long and every browser shows it the same way. For a short list with nothing to style, use suggestions: the browser draws that one. To pick one option from a fixed list, use select. Focus stays in the field: the Down and Up keys open the list and move through it, Enter takes the active choice, Escape closes the list and a second Escape clears the field. The words typed so far are drawn heavier in each choice, the chosen one has a tick, and a screen reader is told how many choices fit. With empty, a search that nothing fits says so, in the site's own words, under the field. Page Up and Page Down move by a listful, and the list opens at its chosen choice. With multiple, several choices may be taken: the list stays open, each has a tick, chosen holds the values the page gives, and picks says every chosen value. With tabtakes, Tab takes the active choice. With openonfocus, the list opens as the field takes focus. What is in start and end stands inside the field's edge, such as a button that clears it and a busy mark. It is made of a text field and a stack with the options look, with the live-value, filter, active-descendant and anchor-position behaviours, and an announce for the count. |
| [compare-picture](#compare-picture) | block | Two pictures laid on each other, with a slider that uncovers one over the other, as before and after are compared. Both stay whole. The slider moves with the arrow keys, a press on its track or a drag. It is made of a layer, two images, a slider and the reveal behaviour. With onpicture the handle is on the divider, over the pictures. |
| [confirm-overlay](#confirm-overlay) | block | A small modal window that asks one thing, made of atoms and behaviours. It is on the overlay stack: place it with a handle, and open it with { "open": "<handle>" }. It may open on top of another overlay, such as an edit dialog. Escape or a press outside puts it away, the keyboard stays inside while it is open, and the stack gives focus back to where it was when it closes. Its button raises done, which the page answers, such as by closing it. |
| [context-menu](#context-menu) | block | A thing with a menu of its own, such as a file in a list. A second press on it, a finger held on it, the menu key or Shift with F10 opens the menu, and so does the button beside it, which is always there. Put the thing in body and the menu's buttons in items. The arrow keys, letters and Escape work as they do in a menu. |
| [counted-text-area](#counted-text-area) | block | A field of several lines that says how many more characters fit. A person may type on past the end, sees how many are too many, and cuts them. A screen reader is told once when few are left and once when there are too many, not at every letter. What a form sends must be checked again by the backend. |
| [data-grid](#data-grid) | block | Rows of facts a person sorts, picks and pages through, as a data grid. It is the table atom with the grid look and the grid-cells behaviour: the table is one stop for the Tab key and the arrow keys move cell by cell. Each column's header is a data-grid-head: a button that sorts the rows by it, and pressing it again turns the order round. The sorted column's header shows the way it runs with the brand's up or down arrow, hidden from a screen reader, and says it in aria-sort. With selectable each row starts with a box to tick it, and the header with a box that ticks every row on the page, part ticked when only some are. With pagesize it shows that many rows at a time, with the page it is on and buttons for the page before and after. It keeps its own sort, picks and page, and raises sort, select and page so the page can follow them. Use the table atom for facts a person only reads. |
| [data-grid-head](#data-grid-head) | block | The header of one column of a data grid: a button with the column's words that sorts the rows by it, and, when the rows are sorted by it, the brand's up or down arrow after the words, hidden from a screen reader. The grid says which way the column runs in aria-sort, so the arrow never carries the meaning alone. Pressing the button raises sort; the grid keeps which column and which way. |
| [data-grid-row](#data-grid-row) | block | The cells of one row of a data grid: a box to tick the row when the grid lets rows be picked, then one cell for each value, in the order of the columns. It is placed in a table's cells, once for each row. Ticking the box raises toggle; the grid keeps which rows are picked. |
| [date-range](#date-range) | block | A start date and an end date in a form, as one group: two date fields a person can type in, and one button that opens a calendar in a panel to pick both. The form sends each as its date alone, such as 2026-12-07, with no time and no time zone. For one date, use date-field. The end cannot be before the start, and a day that cannot be picked shows why, whether it was typed or picked. Register the calendar recipe with it, since the panel holds one. It is made of a field-group, two date-field blocks, a button, a card and a calendar, with the live-value, disclose, dialog-role, anchor-position, dismiss and focus-restore behaviours. |
| [demo-shell](#demo-shell) | block | The frame of the demo app, a made-up product built from the registry. Its own bar names the product, links its screens and leads back to the site. A note under the bar says it is a sample, so nobody takes its plans or people for real ones. |
| [dialog](#dialog) | block | A window over the page that must be dealt with before going on. It has a title, words that describe it, a close button, a body and a footer for its actions. It may be an alert, for a question that must be answered, may leave out its close button, and may put first focus in its body, in its footer or on itself. It is on the overlay stack: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }, and read whether it is open as @open.<handle>. A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). It has no open setting and no close event: the stack alone says whether it is open (0056). Escape, its close button or a press outside closes it (with modal false a press outside does not, unless outside is true), the keyboard stays inside while it is open, and focus goes back to where it was. Its width is a step of the panel scale, its height a step of the panel height scale, and its words a step of the size scale. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, and its size and line height may change at each screen size. The page behind it is dimmed, and may be blurred by a step of the blur scale. The title and the footer stay in view while the body scrolls between them, and a fade at the end of the scrolling part shows there is more, as tall as the brand's --dialog-fade. A head or footer with nothing in it takes no room. Its padding is a step of the space scale, its corners a step of the radius scale, and its edge one of a few named edges. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. It is made of an overlay holding a heading, a close button and the page's blocks, with the dismiss and trap-focus behaviours. |
| [drawer](#drawer) | block | A panel that slides in from one edge of the screen and must be dealt with before going on. It is the side version of the dialog, on the overlay stack the same way: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }; it has no open setting and no close event (0056). A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). A link inside it goes where it says and closes it, so write navigation once. A button in a composition placed inside raises an event of that composition, and the use closes on it: "on chosen": { "close": "menu" }. The page behind it cannot be reached, and Escape, its close button, a press outside or pulling it back the way it came in closes it (with modal false a press outside does not, unless outside is true), and focus goes back to where it was. The slide is skipped for a person who has asked for less motion. A side drawer is as wide as its width step, the brand's drawer width when none is named. At the full step it fills the whole screen from any side. Its surface is a step of the surface scale, the overlay surface when none is named, so a light panel can sit on a dark page. On the inverse surface the brand's inverse accent, cards and edges keep their colour, each held readable on the panel. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, with an icon beside it in the same tone, and its size and line height may change at each screen size, and the page behind it may be blurred by a step of the blur scale. Its padding is a step of the space scale, and the corners that face the page a step of the radius scale. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. A use may say print: show to print what it holds as page content. It may describe itself in words under its title, hold a footer for its actions that stays in view, leave out its close button, and put first focus in its body, in its footer or on itself. It is made of an overlay on a side holding a heading, a close button and the page's blocks, with the dismiss, trap-focus and swipe-dismiss behaviours. |
| [drop-zone](#drop-zone) | block | A place to give a file: choose it with the browser's own chooser, let it go anywhere on the card, or paste it. It is one file field, so the file is sent under one name however it came. The card is marked while a file is carried over it, and says so when a file is not of a kind it takes. It raises change with the file's name. The backend must check the file again. |
| [edit-form](#edit-form) | block | A form that is not lost by a slip. Once a person has changed something and not sent it, a line says so, closing the tab has the browser ask, and a press on a link that would leave the page opens a window that asks whether to stay. Put the fields in body and tie an action to save. When the save works the form is clean again. |
| [empty-state](#empty-state) | block | Says that there is nothing to show yet, and what to do about it. A symbol, a heading, a few words and, if wanted, a button, all centred in a dashed box. |
| [event-editor](#event-editor) | block | A window to change one event, beside the event that was pressed, with the page left as it is seen: its title, a switch for a whole day, when it starts and ends, and buttons to save and to remove it. With all day on, only the two days are asked. Place it with a handle and open it from the schedule's open, with { "open": "<handle>" }. It keeps nothing: the page holds the event's values, and takes each change as it is made. Save and remove close the window. |
| [expandable-row](#expandable-row) | block | One row of a table that opens for detail: a button, a name, a value and the detail. Place it in the cells of a table with detail set, one for each record. The button says whether the row is open. |
| [expandable-table](#expandable-table) | block | A table whose rows open for detail. Each record has a button that shows and hides what else is known about it, under its row. Made of the table atom with detail set and the expandable-row recipe. |
| [explainer-step](#explainer-step) | block | One step of an explanation: a title and a few words, with an example that shows the step. |
| [floating-window](#floating-window) | block | A small window that stands over the page and can be moved anywhere in it while the page is still used. Open it with { "open": "<handle>" }. Its handle is dragged, moved with the arrow keys and Home, or pressed to take it to each corner in turn. Escape and its close button close it. |
| [focus-spot](#focus-spot) | block | A part the keyboard can rest on and jump to with keys, such as the corner notes stand in, reached with F8. |
| [fold-links](#fold-links) | block | A row of links that folds behind a menu button on a narrow screen, made of atoms and the fold-when-narrow behaviour. The page owns whether the folded links are shown. |
| [inline-edit](#inline-edit) | block | Words a person can change where they stand, such as a title. A press on the button puts a field in their place with the words chosen. Enter or the save button saves, Escape or the other button gives up, and focus goes back to the button. The page owns the words: it hears save and gives the new ones. |
| [lightbox](#lightbox) | block | A picture that opens full size over the page when pressed. It is drawn like the image block, with a small button on its corner that opens the full view, and pressing the picture does the same. The full view is an overlay on the overlay stack: focus goes into it, Escape or its close button closes it, pressing outside the picture closes it, and focus goes back to where it was. It is named by the picture's alt text, and its picture does not load until it first opens. The page behind it is dimmed, and may be blurred by a step of the blur scale. Its open and close buttons may take a tap size, a step of the tap scale. It is made of a layer, an image and an icon button, and an overlay holding a close button and the image, with the dismiss and trap-focus behaviours. |
| [linked-image](#linked-image) | block | A registered picture that is a link to its own full-size file, such as a photo a person can open larger. It is an outside-link holding an image: the link goes to the picture's file, found by picture-file, and is named by the picture's alt text. With opens set to new it opens in a new window, and a screen reader hears the newwindowlabel words. With brand it links to that brand's own picture where the image has one. |
| [listbox-select](#listbox-select) | block | Pick one option, or with multiple several, from a short fixed list, drawn by the page in the brand's look instead of by the browser: a labelled button that shows the chosen words, or the placeholder, and opens a list of options, the chosen one with a tick. The button is heard as the field with its label and the chosen words. Enter, Space, Down or a press opens the list at the chosen option; the arrow keys, Home, End and typing a letter move; Enter, Space or a press picks and closes; Escape or a press outside closes, and focus goes back to the button. It raises change with the value. Use select when the browser's own list is enough or the form must be sent without script, and combobox when a person types to narrow a long list. It is made of a text naming it, a button, a card and a stack with the options look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, pick-option, roving-focus and type-ahead behaviours. Options may stand in named groups: an option-group holds them under a name a screen reader says, and a text placed first in it draws that name as a title. While it is open the page behind does not scroll, as a shadcn/ui or MUI select does, unless the brand sets --select-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. With multiple the list stays open as options are ticked, chosen holds the values the page gives, picks says every chosen value, and the button shows their words. With tabtakes, Tab on an option chooses it. Give it option blocks, or option-group blocks holding them. |
| [load-more-list](#load-more-list) | block | A list that shows more when a person asks, with a button at its end and never by itself as they scroll. Focus goes to the first of the new ones, so nobody loses their place. The page owns the entries: it hears more, fetches the next ones and gives the longer list. Set more to false when there are no others, and the button goes. |
| [marked-code](#marked-code) | block | A QR code with a picture in its middle, such as a mark. The code is drawn at the highest error correction, so it still reads with the picture over it. Put a link to the same address beside it. It is made of a layer, a qr-code and an image. |
| [marquee-row](#marquee-row) | block | Short notices or names that go by in one line, round and round, once a person presses play. Still, they wrap and can all be read. It waits under the pointer and stops while focus is inside it. It is made of stacks, a row, texts, a button and the marquee behaviour. |
| [media-strip](#media-strip) | block | A row of pictures that scrolls sideways, several in view, with previous and next buttons that hide at each end. It rests at the start of a picture, a finger or a mouse can drag it, and a side fades while there is more that way. It is made of a scroll box, a row, buttons and the scroll-strip behaviour. |
| [menu](#menu) | block | A button that opens a list of actions, such as "Edit", "Duplicate" and "Delete". Each item is a button with its own action, the same as any button, drawn as a row of the list. It is for actions, not for going to pages (use links in a navigation) and not for picking a value (use a select). The Down arrow on the button opens it at the first item and the Up arrow at the last. Inside, the arrow keys, Home, End and typing a letter move between items, Escape closes it and puts focus back on the button, and Tab closes it and carries on. Pressing an item does its action and closes the menu. An item may be a checkbox, which ticks and keeps the menu open so several can be ticked, or radios with one name, such as a choice of language: picking one closes the menu, as any choice does, unless keepopen is true. Enter takes either, as Space does. A divider between items is a separator, and an option-group holds items under a name. A menu placed among the items is a submenu: give it side end, and the Right arrow on its button opens it beside the item, and the Left arrow or Escape puts it away and goes back. Words placed among its items, such as a group's label, are not items: the keyboard passes over them. It is made of a button, a card and a stack with the menu look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, roving-focus, type-ahead and menu-role behaviours. To open it from a picture, such as an avatar that opens an account menu or a flag that opens a language menu, put the picture and this in a card and set trigger.cover: a press anywhere on the card opens it (the blocks guide has the card). Its button may take its own tap size, a step of the tap scale. Any setting of its button is set on the use as trigger.<setting> (in the long form, under reach): an icon alone is trigger.icon with trigger.iconalone, its words kept as its name, and another look is trigger.emphasis, trigger.size or trigger.outline. So two that differ only in the button's look are one composition, never a copy. While it is open the page behind does not scroll, as a shadcn/ui or MUI menu does, unless the brand sets --menu-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. The list may line up with the start, the middle or the end of its button, and stands the brand's --panel-offset from it. |
| [menubar](#menubar) | block | A bar of menus side by side, as an editor's File, Edit and View. Give it menu blocks. The bar is one stop for the Tab key: Left and Right move between the menus' buttons, Home and End go to the ends, and with a menu open Left and Right carry it to the next. Each menu opens with Enter, Space or Down and works as a menu always does. It is for a set of menus of actions that belong together, not for going to pages (use a navbar). It is made of a row with the menubar-role behaviour. |
| [moment-clock](#moment-clock) | block | The time left to a moment, or the time gone since one, written as a clock does and changed each second. Give until to count down, or since to count up. It says done when the moment comes. It is made of a stack, texts and the time-left behaviour. |
| [nav-disclosure](#nav-disclosure) | block | A button in a site's navigation that shows a panel of links under it, such as "Getting started" opening its pages. It is for going to pages, not for actions: the button says whether its panel is open and the links stay links in a list, with no menu roles, so a screen reader reads them as the navigation they are. Enter or Space opens and closes it; Tab moves through the links, and the Up and Down arrows, Home and End move between them too; Escape, or a press outside, closes it and puts focus back on the button. Give it link blocks, and place it among a navigation's links. Use menu for a list of actions. It is made of a button, a card and a list, with the disclose, anchor-position, dismiss, focus-restore and roving-focus behaviours. To draw a line under the open button, put slide-mark with look line on the row that holds these. Where the row holds the current page's link too, give it marks open, so the line goes to the open button and not to that link. |
| [navbar](#navbar) | block | The bar across the top of a site: a brand, the links and the actions, such as sign in. On a bar too narrow for the links they fold away behind a menu button, and the same links open under it. The bar's own width decides, not the screen's, and a page a server drew is folded before any script runs. Its menu button is drawn at the compact tap step, or at its own tap size, a step of the tap scale, without changing the links and actions the page puts in it. |
| [option-list](#option-list) | block | A list of options that stands on the page, under its name, to pick one or, with multiple, several. It opens scrolled to the chosen one. The arrow keys, Home, End, Page Up, Page Down and typing a letter move, Enter, Space or a press picks, and Tab goes to the chosen one. A screen reader hears a list box, its name and whether it takes several. It raises change with the option pressed and picks with every chosen value. Give it option blocks, or option-group blocks holding them, with a text first in a group as its title. It is made of a text and a stack with the options look, with the pick-option, roving-focus and type-ahead behaviours. Use listbox-select for a list behind a button. |
| [page-contents](#page-contents) | block | The parts of a long page as a list of links, such as beside an article or a guide. The link of the part being read is marked as the page scrolls. Give each entry the anchor of its region, written as "#name", and its words. |
| [page-shell](#page-shell) | block | The frame every page of the product's own site sits in. A bar across the top names the product and links the site's pages, then, after a line, the demo app built from the registry and an example health report. It marks the main area as a region and lets a keyboard user skip to it. An arrow at the bottom corner goes back to the top. |
| [pagination](#pagination) | block | Links to the other pages of a long list, with the page being shown marked. Its items are links, not buttons, because each page has its own address: a link works without script, opens in a new tab, can be shared, and keeps the Back button honest. A navigation holding a list with the pages look, and mark-current on the link in the current place. Give the links in order: previous, the pages, next. For a range line such as "11-20 of 95", put a text beside it with the word "{from}-{to} of {count}", its two ends from the page-range helper. |
| [pagination-buttons](#pagination-buttons) | block | Pages turned by buttons, for a list that changes in place with no address of its own, such as rows in a panel or a window: previous and next, the first and last pages, the ones beside the current page and a gap where pages are left out, with the page being shown marked as the current page. Give it count and current; a press raises change with the page asked for, and the page sets current. Small round page buttons are the brand's: --pages-size (24px or more), --pages-radius, --pages-icon-size and, for arrows as wide as the numbers, a small --pages-padding-inline. They size page buttons and links alone, so no brand of their own is needed. When each page has an address, use pagination-pages, whose links work without script and keep the Back button honest. |
| [pagination-every](#pagination-every) | block | Every page number written out, with previous and next, for a list with few enough pages that none need leaving out (up to 500). It wraps onto more lines as the row fills. It is pagination-pages with no gaps. |
| [pagination-every-button](#pagination-every-button) | block | Every page number written out, with previous and next, for a list with few enough pages that none need leaving out (up to 500). It wraps onto more lines as the row fills. It is pagination-buttons with no gaps. |
| [pagination-pages](#pagination-pages) | block | Page links made from a number of pages and the page being shown, with previous and next, the first and last pages, the ones beside the current page, and a gap where pages are left out. Give it count, current and the address a page number goes after (to). It keeps seven places once there are more than seven pages, so it does not change width as a person moves. A gap is words, not a link, and is not reached by the keyboard. Use pagination when the links are written out one by one, and pagination-buttons for pages with no address. Its page link is marked as the current page. It is made of the page-window helper, links and text in a list with the pages look, and mark-current. For a range line such as "11-20 of 95", put a text beside it with the word "{from}-{to} of {count}", its two ends from the page-range helper. |
| [pagination-range](#pagination-range) | block | A short pager: which records are shown, such as "1-5 of 10", with previous and next. Give it the page, how many records a page holds and how many there are. A press raises change with the page asked for, and the page sets it. The line is a word of your own with its blanks filled, so each language puts it in its own order: { "#orders.range": { "from": { "@state.orders.page": "page-range", "size": 5, "total": "@data.orders.total" }, "to": { the same with "end": "last" }, "total": "@data.orders.total" } }. On the first page previous is a dimmed symbol that cannot be pressed, and on the last page next is, so nothing moves. For numbered pages use pagination-pages or pagination-buttons. |
| [part-export](#part-export) | block | A part with buttons that print it, save its drawing as a picture and save its rows as a CSV file. It is made of stacks, buttons and the print-part and save-file behaviours. |
| [person-row](#person-row) | block | One person in a team, with their role. |
| [pivot-row](#pivot-row) | block | The cells of one row of a pivot table: its name, as a button that opens and closes the rows under it where there are some, and one number for each column. The pivot table draws it. |
| [pivot-table](#pivot-table) | block | Records added up in a table: a row for each group of the row fields, as a tree that opens and closes, and a column for each group of the column fields and each value, under heads worked out from the records. The row fields, column fields and values can be a page's choice, such as from a board of fields. |
| [plan-card](#plan-card) | block | Shows one plan and lets the person choose it. |
| [popover](#popover) | block | A panel tied to a button that opens beside it, and holds anything, including things to press. It is not a window: the page behind it stays reachable. Its panel is a dialog named by the button. Opening it moves focus into the panel, and Escape or a press away closes it, and focus goes back to the button. Any setting of its button is set on the use as trigger.<setting> (in the long form, under reach): an icon alone is trigger.icon with trigger.iconalone, its words kept as its name, and another look is trigger.emphasis, trigger.size, trigger.outline or, for the icon, trigger.iconsize. An avatar opens it from a card holding the avatar and the popover with trigger.cover. So two that differ only in the button's look are one composition, never a copy. It is made of a button and a card, with the disclose, dialog-role, dismiss, focus-restore and anchor-position behaviours, and the panel sits in the browser's top layer, so nothing clips it. Use a tooltip for a short note, and a dialog for something that must be dealt with first. The panel may line up with the start, the middle or the end of its button, and stands the brand's --panel-offset from it. Its button may take its own tap size, a step of the tap scale, without changing what the panel holds. |
| [popup-offer](#popup-offer) | block | A window that opens by itself, once: after a time, once the page is scrolled a way, or when the mouse leaves the page, such as an offer or a sign-up. It has a title, a close button and a body. Escape, its close button and a press outside close it, and focus goes back where it was. It is shown once to a reader, then not again for days, never while a person types in a field and never over something already open. Say when: after, scrolled or leaving. Use a dialog for a window a person opens. It is made of an overlay with the open-by-itself, dismiss and trap-focus behaviours. |
| [pricing-table](#pricing-table) | block | Shows the plans side by side so someone can pick one. |
| [range-slider](#range-slider) | block | Two sliders for the two ends of a range, such as a lowest and a highest price. Neither can pass the other. Each has its own label and is moved by a drag, a press on its line or the arrow keys, and the two numbers are shown as they move. It raises change with both. |
| [removable-tag](#removable-tag) | block | A tag a person can take away, such as a filter that is on. It is the tag atom with a button inside it, drawn as an icon alone (iconframe padded, as the icon button was), after the words, showing the brand's close symbol. The button's words are what a screen reader says for it. Pressing it raises remove. The tag does not take itself away: the page hears remove and drops it from its list. |
| [reorder-list](#reorder-list) | block | A list a person can put in another order, made of atoms and the reorder behaviour. Alt with an arrow key moves the item with focus, and a drag moves one with the pointer. The page owns the order. |
| [resizable-head](#resizable-head) | block | The head of a table column a person can size: its words, a button that makes it narrower, a handle that is dragged or moved with the arrow keys, a button that makes it wider, and one that gives it back the table's own width. Place it in a table's headers. It raises resize with the column's share of the table, out of 100, and 0 for the table's own. |
| [sample-note](#sample-note) | block | Says at the top of a demo page that it is a sample screen for a made-up company, drawn from the registry, so nobody takes its plans or people for real ones. |
| [saved-toast](#saved-toast) | block | A button that saves, and a toast that says it is saved, with an action to take it back. The toast goes by itself after the brand's time, waits while pointed at or focused, and its close button puts it away at once. Made of a button and the toast, holding whether the toast shows as a value of its own. |
| [screen-colour](#screen-colour) | block | A button that picks any colour on the screen with the browser's own eye dropper, and raises it as pick. A browser with no eye dropper shows no button, so keep a typed field or a colour area beside it. |
| [section-panel](#section-panel) | block | A button that opens and closes a named part of the page, such as a panel of filters. The part is a region of kind section, so a screen reader lists it by its name, and the button says whether it is open and which part it opens. It is made of a button and a region, with the disclose behaviour. |
| [segmented](#segmented) | block | One choice out of a few, drawn as joined segments, such as month or year. Give it radio blocks with the same name. The chosen segment is marked by a heavier edge and bold words as well as by colour. A row with the segments look and the pick-one behaviour, which makes it a named radio group; the radios keep their real inputs, so the arrow keys move between them. |
| [select-field](#select-field) | block | A select with its label, tied together by a handle, so it can be used more than once on a page with no id typed in. |
| [share-bar](#share-bar) | block | A link a person can copy or share. It shows the address, a button that copies it, and a button that opens the device's own way to share. What came of it is shown and read out. |
| [show-more](#show-more) | block | A button that shows and hides a few more words beside it, made of atoms and the disclose behaviour. The page owns whether they are shown. |
| [show-password](#show-password) | block | A field for a password with a button that shows and hides what is typed. It starts hidden. Say whether it is a new password or the current one, so a password manager helps. The field takes another kind and keeps what is typed, and with hold-focus a press on the button by pointer leaves the caret where it was. It hides again when the form it stands in is sent or reset. |
| [sidebar](#sidebar) | block | A navigation down the side of a page, with its links in groups that have headings, and the page being shown marked. A button folds it away. Give it sidebar-group blocks, each with its heading and its links. It starts open on a wide screen and folded on a narrow one, or as collapsed says, then follows the person; Escape in it folds it and puts focus back on the button. Its fold button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links the page puts in it. With narrow sheet, below the foldbelow step it is not in the page: its button opens the same groups over the page as a sheet with a scrim, which holds the keyboard and which Escape, a press outside or its close button closes. Its side, width and surface may be set for one use. |
| [sidebar-group](#sidebar-group) | block | One group of links in a sidebar: a list named by the heading over it. Give it its heading words and its links. Without a heading it is a plain list of links. A sidebar gives its groups their look. |
| [signup-form](#signup-form) | block | Asks for a name, a company and an email, and starts a sign-up. |
| [signup-panel](#signup-panel) | block | Invites someone to start a free trial. |
| [snap-sheet](#snap-sheet) | block | A sheet from the bottom of the screen that rests at three heights: a third, more than half and nearly all of it. Its handle is dragged or moved with the Up and Down keys, and a button on each side does the same with a press. Open it with { "open": "<handle>" }. |
| [sortable-list](#sortable-list) | block | A list a person can put in order. Give it its entries, each with a key and its words. Every item has move up and move down buttons, Alt with the Up and Down keys moves the item that has focus, and dragging an item is a third way, never the only one. A move button at an end stays in its place but is out of reach, and focus stays on the button used after its item moves. A spoken update says where the item went, such as "Position 2 of 5", from the page's own words. It raises reorder with the item's key, where it came from and went to, counted from 1, and the keys in the new order. A page that gives order owns the order and sets it from reorder; left out, the list keeps its own. Its move buttons are drawn at the compact tap size, or at movetap, a step of the tap scale. A list made of atoms and the reorder behaviour. |
| [split-view](#split-view) | block | Two parts side by side with a handle between them that shares the width, such as a list and the thing picked in it. The handle is dragged, or moved with the arrow keys, Home and End, and a button on each side of it does the same with a press. On a narrow place the two stand one under the other and the handle is gone. It raises resize with the share of the first part, out of 100. |
| [stacked-panes](#stacked-panes) | block | Three parts one above another with a handle between each pair, such as a preview over a log. Each handle sets the height of the part above it, as a share of the window, by drag or by the Up and Down keys, between limits, and a button on each side does the same. One button, or Enter on a handle, gives the parts their starting heights. |
| [stage](#stage) | block | A part a person can show over the whole screen and keep lit, such as a recipe followed while cooking, a talk or a ticket shown at a door. One button shows it over the whole screen and puts it back, and one keeps the screen from going dark. Where the device cannot show it larger, that button is not there, and where it will not stay lit, that button turns itself off again. |
| [step-list](#step-list) | block | The steps of a task in order, with the one a person is at marked as current for a screen reader, made of atoms and the mark-current behaviour. The steps are only read: use the step-marker recipe when a person presses one. |
| [step-marker](#step-marker) | block | The steps of a task as markers a person can press: each a number and its words, with a line to the next. A done step shows the brand's check in place of its number, and a screen reader hears the done word after its words. The step a person is at is filled and marked as the current step. Pressing one raises choose; the page sets current. Use step-list when the steps are only read. It is made of buttons in a list with the steps look, and mark-current. |
| [tab-set](#tab-set) | block | One panel of several shown at a time, chosen by a row of tabs, made of atoms and the select-one and roving-focus behaviours. The arrow keys move between the tabs. A page that gives selected owns which tab is chosen, and sets it from choose; left out, the set keeps its own choice. A panel says its body words, and holds any blocks the page places in panels with that tab's key. |
| [tabs](#tabs) | block | A row of tabs that chooses one panel to show out of several. Give it its tabs, each with a key and its words, and place the blocks of each panel in panels with that tab's key. The Left and Right keys move to the next tab and choose it, turning round in a language read right to left, and Home and End go to the first and last. A page that gives selected owns which tab is chosen and sets it from change; left out, the tabs keep their own choice, starting at the first. The room between the tabs, to each side of a tab's words and after its number are steps of the space scale, each of which may change at each screen size, so three tabs fit on one line on a phone. A row with the tabs or pills look, buttons, and the select-one and roving-focus behaviours. Use an accordion when the sections may stay open together. |
| [tag-field](#tag-field) | block | A field that gathers several short entries, such as tags, names or addresses. Enter or a comma adds what is typed, and a paste of several adds each. Each entry is a tag with a button that takes it away, and Delete or Backspace on that button does the same. Backspace in the empty field goes to the last entry. An entry already there is not added twice. It raises change with every entry. A page that gives tags owns the list and sets it from add and drop; left out, the field keeps its own. |
| [team-list](#team-list) | block | Lists the people in a team and lets someone invite another. |
| [three-panes](#three-panes) | block | Three parts side by side with a handle between each pair, such as folders, a list and the thing picked. Each handle sizes the part before it, by drag or by keys, between limits, and a button on each side does the same. One button, or Enter on a handle, gives the parts their starting sizes. On a narrow place they stand one under the other. |
| [time-limit](#time-limit) | block | A time that runs out, such as a seat held while a person pays. Nothing is shown until a little before the end. Then a card says how long is left and offers more time with one press. A screen reader hears it once, not each second. It raises more when time is asked for, and done when it has run out, for the page to act on. The backend keeps the real time. |
| [timed-notice](#timed-notice) | block | A notice that goes by itself after a time, with a bar that runs down and a button that pauses it. The time is the brand's --notice-time, and stay gives it longer or keeps it until it is closed. It waits while the pointer is over it or focus is in it. Pause holds the time until Resume, so nobody is rushed (WCAG 2.2.1). A screen reader says the message once, not the bar each second. What it says must also be on the page or where the person goes next; for a message they must not miss, set stay to until-closed, and then no bar or Pause is drawn. The page owns whether it shows: set shown, and hear dismiss, with the reason time or close, to set it back. |
| [timeline](#timeline) | block | What happened, in order, down a line: each item a marker with a line to the next, its words, and a time and a note where it has them. The line runs between two markers and never after the last. A marker is the brand's symbol for the item's tone, and a screen reader hears the tone as a word before the item's own words, so it never rests on colour. With sides alternate the items stand on the two sides of the line in turn. With newest last in the list and reverse true, it is drawn from the last to the first. An item that is pending has a dashed line leading to it, and no item needs to say which side it is on. It is made of a bare list, a row for each item, and a divider that runs down. For a marker of your own, such as an avatar, or other parts, such as a card, copy its row into a list of your own. |
| [toast](#toast) | block | A short note that a thing is done, such as "Saved", shown in a corner of the screen over the page, with an action such as "Undo" beside it. It goes by itself after the brand's --notice-time, which no brand may set under the product's least, and waits while the pointer is over it or focus is in it, so a person reading it or about to press its action is never cut off. Its close button puts it away at once. A screen reader says it politely, without moving focus, from a live region that is on the page before it shows. It is for news a person can miss: what it says must also be on the page or where its action leads, and a message that needs an answer is an alert or a dialog. The page owns whether it shows: set shown, and hear dismiss, with the reason time or close, to set it back. It is made of a stack with the notices look and the live-region behaviour, holding a card with the timed-dismiss behaviour, its words, the page's action and a close button. |
| [toggle-group](#toggle-group) | block | A few toggle buttons joined in one row, of which at most one is pressed, such as left, centre and right alignment. Give it toggle-button blocks. Each is a real button that says whether it is pressed, with its own stop for the Tab key, and the pressed one is marked by a tick and a heavier edge as well as by colour. Pressing one unpresses the others and raises pick with its key and place, or an empty key when none is left pressed. Each button still raises its own change. With keep, one always stays pressed. Use segmented when the arrow keys should move the choice and the set is one stop for the Tab key. A row with the segments look and the press-one behaviour. |
| [toolbar](#toolbar) | block | A named row of controls, such as the tools of an editor. It is one stop for the Tab key: the arrow keys move between the controls, and Home and End go to the first and the last. Put buttons, toggle buttons and menus in tools. A row placed among them is a group, and a divider with direction down is a separator. It is made of a row with the toolbar-role behaviour. |
| [tooltip](#tooltip) | block | A short note that shows while the thing it describes is pointed at or has keyboard focus, such as what an icon button does. It holds words only, never something to press: use a popover for that. Focus shows it at once, and a resting pointer after the brand's --tip-wait. It stays while the pointer moves onto it, and Escape puts it away. A screen reader reads it after the control's own name. It is drawn on the brand's --tip-surface with --tip-text, in the browser's top layer above what it describes, in the middle of it and the brand's --tip-offset away, or below when there is no room. It is as wide as its words up to the brand's --tip-width-max, then they wrap. It is made of a row holding what it describes and a card with the tip look, with the hover-tip and anchor-position behaviours. |
| [tree](#tree) | block | A tree of things inside things, such as folders and files or the pages of a guide. Put tree-branch and tree-leaf in it. It is one stop for the Tab key: the arrow keys go through what is shown, open a branch and fold it, and a letter goes to the next one that starts with it. With select it keeps which rows are selected, one or many, and with tick which are ticked, a branch ticking all that is in it; picks and ticked say every value. A row with a link, a button or a field beside its button is made of a row holding them, and only the button names the tree item. The page nests branches to any depth; a block cannot draw itself from data of any depth, so for rows that come as data use the data-tree atom. A tree made of atoms and the tree-keys behaviour. |
| [tree-branch](#tree-branch) | block | A branch of a tree: a row that shows and folds what is in it. Put more tree-branch and tree-leaf blocks in it. It starts folded unless startopen is true. |
| [tree-leaf](#tree-leaf) | block | One thing at the end of a tree, with nothing in it. A press raises pick with its value. With current it is marked as the one being shown. |
| [tree-link-branch](#tree-link-branch) | block | A branch of a tree that is also a link, such as a section with a page of its own and pages under it. The link names the row: Enter follows it, and Space, the arrows and the button beside it show and fold what is under it. Put it in a tree, with tree-branch, tree-leaf or more tree-link-branch blocks in it. |
| [upload-list](#upload-list) | block | Several files to send, each listed with a preview of a picture, how much is sent, and a button that takes it out. It is one file field and the list-files behaviour: the chooser is the browser's own, and the files go with the call under one name. It raises change with the names chosen. The backend must check every file again. |
| [zoom-picture](#zoom-picture) | block | A picture a person can look at closely, such as a floor plan or a map drawn as an image. Buttons make it larger and smaller and put it back, and so do two fingers, the wheel with Control held, and the plus, minus and 0 keys. While it is larger, a drag or the arrow keys move it, and a press brings that point to the middle. It is never larger than four times. |

## Pages

| Name | Route | Purpose |
|---|---|---|
| [atoms-more-page](#atoms-more-page) | `/atoms-more` | Shows the settings and looks of atoms that the atoms page has no room for. |
| [atoms-page](#atoms-page) | `/atoms` | Shows every atom, group by group, each with a live example. |
| [atoms-screen-page](#atoms-screen-page) | `/atoms-screen` | Shows fixed bars and a waiting state over the whole screen, which would cover any other page. |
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
- **Parts a use can set:** `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `list.react`
- **Defined in:** `recipes/accordion/blocks/accordion.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `sections` | list of { key: string, summary: string, body?: string, open?: boolean } |  | yes | The sections, in order, each with a key, the words that open it and, if it has any, what it says when open. Blocks placed in panels with a section's key are drawn in that section, after its words. A section with open true is open at the start. |
| `arrowturn` | any | `flip`, `side`, `none` | no | How the arrows of this accordion turn, as the disclosure's arrowturn. |
| `expandicon` | string (icon) |  | no | An icon in place of the arrow while a section is closed. Give collapseicon with it. |
| `collapseicon` | string (icon) |  | no | The icon in place of the arrow while a section is open. |
| `arrowplace` | any | `start`, `end` | no | Which side of the words the arrow is on. |
| `arrowgap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `look` | any | `plain`, `filled`, `nested`, `filled-summary` | no | The look of each section, as the disclosure's look. |
| `many` | boolean |  | no | Lets any number be open at once. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `expandicon` needs `collapseicon`. One icon says closed and the other open.
- `collapseicon` needs `expandicon`. One icon says closed and the other open.
- `arrowturn` cannot go with `expandicon`. The two icons take the place of the arrow, and do not turn.

**Slots:** `panels`

### action-row

A row of actions that stays on one line. Those that do not fit go into a menu at its end, and come back when there is room. Give it the actions, each with a key and its words, the most used first. A press raises pick with the key, from the row or from the menu.

- **Level:** block
- **Other names:** `overflow-toolbar`, `priority-actions`, `responsive-actions`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [button](blocks.md#button), [menu](#menu)
- **Parts a use can set:** `more` ([row](blocks.md#row)). Write `<handle>.<setting>` on the use, such as `more.react`
- **Defined in:** `recipes/action-row/blocks/action-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `entries` | list of { key: string, label: string } |  | yes | The actions, the most used first. |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `morelabel` | plain | yes | What the button of the menu says, such as "More". |

**Events**

| Name | Carries |
|---|---|
| `pick` | `key`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `folded` | list of string | `[]` | The keys of the actions that do not fit. |

### alert

A message in the page that stays until it is dealt with. The tone shows as a symbol and a bar down its start edge, and a screen reader hears it as a word, so it never rests on colour alone. It is a named group (its role) and is not spoken unless asked to be. The body slot holds the longer words. The actions slot holds what to press, such as a button or a link, and is left out of the box when it is empty.

- **Level:** block
- **Other names:** `banner`, `callout`, `inline-message`
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [row](blocks.md#row), [icon](blocks.md#icon), [stack](blocks.md#stack), [text](blocks.md#text), [announce](blocks.md#announce)
- **Parts a use can set:** `said` ([stack](blocks.md#stack)), `headline` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `said.react`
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

### all-ticks

One box that ticks every box in the part under it, however they are placed there, such as in a grid or in cards. It is ticked when all are, and mixed when some are.

- **Level:** block
- **Other names:** `check-all-group`, `select-all-group`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [checkbox](blocks.md#checkbox)
- **Parts a use can set:** `boxes` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `boxes.react`
- **Defined in:** `recipes/all-ticks/blocks/all-ticks.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the top box is sent under. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the top box says, such as "All days". |

**Slots:** `boxes`

### anchored-note

A button that opens a short note placed just under it, made of atoms and the disclose and anchor-position behaviours. The note stays on the screen at any width. The page owns whether it is open.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [card](blocks.md#card), [text](blocks.md#text)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `note` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.chips`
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

### appearance

A choice of light, dark or the device's own setting for the whole page, kept on the device, with a part that can be read the other way. The choice is drawn once the page wakes, since a server does not know it.

- **Level:** block
- **Other names:** `theme-switcher`, `dark-mode-toggle`, `direction-provider`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [select](blocks.md#select), [option](blocks.md#option)
- **Defined in:** `recipes/appearance/blocks/appearance.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `preset` | string |  | no |  |
| `way` | any | `ltr`, `rtl`, `auto` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the choice, such as 'Appearance'. |
| `light` | plain | yes | The light choice. |
| `dark` | plain | yes | The dark choice. |
| `auto` | plain | yes | The device's own setting. |

**Slots:** `body`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `choice` | string | `"auto"` | The side chosen. |
| `awake` | boolean | `false` | Whether the browser has drawn the page. |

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

### atoms-cover

Shows a waiting state over the whole screen, started by a button and ended by one.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [layer](blocks.md#layer), [stack](blocks.md#stack), [text](blocks.md#text), [button](blocks.md#button), [card](blocks.md#card), [busy](blocks.md#busy)
- **Defined in:** `definition/compositions/atoms-cover.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `body` | plain | yes | What is on the page under the cover. |
| `show` | plain | yes | What starts the waiting. |
| `waiting` | plain | yes | Why the screen waits. |
| `stop` | plain | yes | What ends the waiting. |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `waiting` | boolean | `false` | Whether the screen waits. |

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

### board

Cards in columns, such as work to do, in hand and done, that a person sends from one column to another. Each card has a button for the column before and one for the column after, Alt with the Left or Right key does the same, and a drag is a third way, never the only one. Give it its lanes, each with a key and its words, and its entries, each with the lane it starts in. With search, from a search field on the page, only the cards that hold those words show. A card goes to the end of its new column, focus goes with it, and a spoken update says where it went. It raises move with the card's key, the lane it was in and the one it goes to, and shows the move at once.

- **Level:** block
- **Other names:** `kanban`, `kanban-board`, `task-board`, `columns-of-cards`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [columns](blocks.md#columns), [heading](blocks.md#heading), [list](blocks.md#list), [board-card](#board-card), [announce](blocks.md#announce)
- **Parts a use can set:** `title` ([heading](blocks.md#heading)), `lane` ([list](blocks.md#list)). Write `<handle>.<setting>` on the use, such as `title.rank`
- **Defined in:** `recipes/board/blocks/board.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `lanes` | list of { key: string, label: string } |  | yes | The columns, in order, each with a key and its words. |
| `entries` | list of { key: string, label: string, lane: string } |  | yes | The cards, each with a key, its words and the key of the lane it starts in. |
| `search` | string |  | no | Shows only the cards whose words hold this, whatever the letter case, each in its own column. Give it from a search field on the page. Empty, every card shows. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `backlabel` | plain | yes | What the button for the column before says, such as "Move back". The card's own words are added after it. |
| `onlabel` | plain | yes | What the button for the column after says, such as "Move on". |
| `movedlabel` | plain | yes | Said when a card has moved, before the column's words, such as "Moved to". |

**Events**

| Name | Carries |
|---|---|
| `move` | `key`: string, `from`: string, `to`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `moved` | list of { key: string, lane: string } | `[]` | Each card a person has moved, with the lane it is in now. |
| `last` | string | `""` | The lane the last card went to. |

### board-card

One card of a board, with a button for the column before and one for the column after. At an end there is no button for that side. The board draws it.

- **Level:** block
- **Other names:** `kanban-card`
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [row](blocks.md#row), [text](blocks.md#text), [button](blocks.md#button)
- **Defined in:** `recipes/board/blocks/board-card.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `card` | { key: string, label: string } |  | yes | The card's key and words. |
| `place` | number |  | yes | Which column it is in, counted from 1. |
| `count` | number |  | yes | How many columns there are. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `backlabel` | plain | yes | What the button for the column before says. |
| `onlabel` | plain | yes | What the button for the column after says. |

**Events**

| Name | Carries |
|---|---|
| `send` | `by`: number |

### booking-schedule

A week or a day of bookings that a person can move, lengthen and make: the schedule with a button for each thing a drag does. It raises move, make and open. The page keeps the list of events.

- **Level:** block
- **Other names:** `week-scheduler`, `room-bookings`, `editable-calendar`
- **Drawn by:** web
- **Made from:** [schedule](blocks.md#schedule), [button](blocks.md#button)
- **Defined in:** `recipes/booking-schedule/blocks/booking-schedule.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `events` | list of { id?: string, title?: string, start: string, end?: string, fill?: any, resource?: string } |  | yes | The events. Bind it to the page's content or an answer. |
| `start` | string |  | no | The first day shown, such as 2026-06-01, or the day of the resources. Left out, today. Bind it to a value the page's buttons change. |
| `days` | any | `1`, `2`, `3`, `4`, `5`, `6`, `7` | no | How many days stand side by side. One, unless said. |
| `resources` | list of { id: string, name?: string } |  | no | Rooms, people or other things, a column for each on the day start. |
| `from` | number |  | no | The first hour shown, 0 to 23. 8, unless said. |
| `to` | number |  | no | The hour the grid ends at, 1 to 24. 18, unless said. |
| `step` | any | `quarter`, `half`, `hour` | no | The step a drag, a key or a button moves by. Half an hour, unless said. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the schedule. |
| `hint` | plain | yes | What a screen reader says after an event: the keys that change it. |
| `earlier` | plain | yes | The words on the button that starts the event in hand a step earlier. |
| `later` | plain | yes | The words on the button that starts it a step later. |
| `back` | plain | yes | The words on the button that moves it to the column before. |
| `forward` | plain | yes | The words on the button that moves it to the next column. |
| `shorter` | plain | yes | The words on the button that ends it a step sooner. |
| `longer` | plain | yes | The words on the button that ends it a step later. |

**Events**

| Name | Carries |
|---|---|
| `move` | `id`: string, `start`: string, `end`: string, `resource`: string |
| `make` | `start`: string, `end`: string, `resource`: string |
| `open` | `id`: string |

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
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `separator` | plain | no | What stands between two crumbs, such as a slash. Left out, the brand's next symbol stands there. A screen reader does not say it. |
| `label` | plain | yes | What a screen reader calls the navigation, such as "Breadcrumb". Required, because a page can hold more than one navigation. |

**Slots:** `items`

### calendar

A month of days with a button either side to change the month, to pick one day, a week, or a first and a last. With unit it picks a month, a quarter, a year or a decade. It picks several weeks or a first and a last week, takes ready picks such as This month, says a wrong pick, and holds blocks in its days. With zoom the heading goes up to the months and the years. Use it on a page where the days themselves matter, such as a booking with closed days. For one date in a form, use date-field: it is shorter to fill in and a phone shows its own picker. For a start and an end in a form, use date-range, which opens this one. The arrow keys move by a day and a week, Home and End to the ends of the week, Page Up and Page Down by a month, with Shift by a year, and Enter or Space picks. The first day of the week, the month and the days are written as the page's language writes them. With monthoptions and yearoptions two lists stand in place of the heading, to jump to any month and year. It is made of the day-grid, two buttons and a date-time, and two selects for the jump.

- **Level:** block
- **Other names:** `date-calendar`, `booking-calendar`, `inline-calendar`, `range-calendar`, `month-calendar`, `month-picker`, `quarter-picker`, `year-picker`, `week-picker`, `decade-picker`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button), [select](blocks.md#select), [option](blocks.md#option), [text](blocks.md#text), [heading](blocks.md#heading), [date-time](blocks.md#date-time), [day-grid](blocks.md#day-grid)
- **Defined in:** `recipes/calendar/blocks/calendar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `pick` | any | `one`, `range`, `several`, `week`, `weeks`, `weekrange` | no | What a person picks: one day, the default, a first and a last day, several separate days, a whole week in one press, several whole weeks, or a first and a last week. |
| `days` | list of string |  | no | The days picked with pick: several, or a day of each week with pick: weeks. |
| `start` | string |  | no | The day picked, or the first day of a range, such as 2026-12-07. |
| `end` | string |  | no | The last day of a range, such as 2026-12-14. |
| `min` | string |  | no | The first day that can be picked. |
| `max` | string |  | no | The last day that can be picked. |
| `unavailable` | list of { date: string, to?: string, reason: string } |  | no | Days that cannot be picked, each with why. A range never passes over one. |
| `firstday` | any | `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday` | no | The day a week starts on. Left out, the page's language and region decide. |
| `weekdaynames` | any | `short`, `narrow`, `two` | no | How the days of the week head the columns: short, the default, one letter, or two letters where the language's script can be cut so. A screen reader hears the whole name. |
| `outside` | boolean |  | no | Shows the days of the months either side, quieter. |
| `weekends` | boolean |  | no | Tints the weekend. |
| `weeknumbers` | boolean |  | no | A first column gives each week's number. |
| `months` | any | `1`, `2` | no | How many months side by side. |
| `readonly` | boolean |  | no | The days picked are shown and cannot be changed. |
| `monthfield` | string |  | no | The name of the list of months of the jump, such as arrive-month. Two calendars on a page differ. |
| `yearfield` | string |  | no | The name of the list of years of the jump, such as arrive-year. |
| `monthoptions` | list of { key: string, label: string } |  | no | The twelve months for the jump list, each with key, such as 01, and label, such as January. |
| `yearoptions` | list of { key: string, label: string } |  | no | The years a person may jump to, each with key, such as 2026, and label. |
| `unit` | any | `day`, `month`, `quarter`, `year`, `decade` | no | What a cell is and what is picked, day by default. A month is written 2026-12, a quarter 2026-Q4, a year 2026 and a decade by its first year, such as 2020. |
| `notes` | list of { date: string, label: string } |  | no | Words drawn in a day under its number, and read out with it. Two for one day are both written. |
| `promptunseen` | boolean |  | no | The words under a range that say what to do next are read out and not drawn. |
| `fullwidth` | boolean |  | no | The grid takes the whole width it is given, and its cells share it. |
| `zoom` | boolean |  | no | The heading is a button that goes up a level, to the months, the years and the decades, and from the widest back again. A press on a cell of a level goes down one. Give the two buttons words that fit every level, such as Previous and Next. |
| `firstshown` | string |  | no | The month shown first, such as 2027-03, when it is not the month of the picked day or of today. With a wider unit, any month of the page to show, such as 2027-01 for that year. |
| `unpick` | boolean |  | no | A second press on the picked day, week or period takes the pick away. |
| `titletone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `presets` | list of { key: string, label: string, start: string, end?: string } |  | no | Ready picks, each a button under the days. A press picks it, shows its month and raises change. |
| `contentdates` | list of string |  | no | The day of each block in the slot content, in the same order. |
| `tap` | any | `compact`, `roomy` | no |  |
| `titlerank` | any | `2`, `3`, `4`, `5`, `6` | no | Writes the month's title as a heading of this rank, so a screen reader finds it among the page's headings. Left out, it is not a heading. |
| `daysize` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `headsize` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `headweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `titleweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `end` needs `pick: range` or `pick: week` or `pick: weekrange`. Only a range or a week has a last day.
- `pick: week` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days make a week.
- `pick: weeks` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days make a week.
- `pick: weekrange` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days make a week.
- `outside` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. It is for a grid of days.
- `weekends` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. It is for a grid of days.
- `weeknumbers` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. It is for a grid of days.
- `weekdaynames` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. It is for a grid of days.
- `months` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. It is for a grid of days.
- `notes` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. It is for a grid of days.
- `monthoptions` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. It is for a grid of days.
- `monthoptions` cannot go with `zoom`. Both are ways to jump, in the place of the heading.
- `promptunseen` needs `pick: range` or `pick: weekrange`. Only a range has words under it.
- `unpick` cannot go with `pick: range` or `pick: weekrange` or `pick: several` or `pick: weeks`. A range starts again on a press, and several are already let go by one.
- `titletone` needs `zoom`. It colours the heading that is a button.
- `contentdates` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Blocks are put in days.
- `days` needs `pick: several` or `pick: weeks`. Only several days or weeks are a list.
- `start` cannot go with `pick: several` or `pick: weeks`. Several days or weeks are given in days.
- `weeknumbers` needs `weekheading`. The column of week numbers must be named.
- `monthoptions` needs `yearoptions`. A jump needs a month and a year.
- `yearoptions` needs `monthoptions`. A jump needs a month and a year.
- `monthoptions` needs `monthfield`. The two lists need names of their own.
- `monthoptions` needs `yearfield`. The two lists need names of their own.
- `monthoptions` needs `monthlabel`. The list of months needs a label.
- `monthoptions` needs `yearlabel`. The list of years needs a label.
- `pick: range` needs `startprompt`. A person must be told that the first press is one end of the range.
- `pick: weekrange` needs `startprompt`. A person must be told that the first press is one end of the range.
- `pick: range` needs `endprompt`. A person must be told that the first day was taken and the other is wanted.
- `pick: weekrange` needs `endprompt`. A person must be told that the first day was taken and the other is wanted.
- `min` needs `previousreason`. With a first day, the button for the month before stops there, and a person must be told why.
- `max` needs `nextreason`. With a last day, the button for the month after stops there, and a person must be told why.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `weekheading` | plain | no | What a screen reader says for the column of week numbers, such as "Week". Needed with weeknumbers. |
| `monthlabel` | plain | no | The label of the list of months, such as "Month". |
| `yearlabel` | plain | no | The label of the list of years, such as "Year". |
| `previouslabel` | plain | yes | What a screen reader says for the button for the month before, such as "Previous month". |
| `nextlabel` | plain | yes | What a screen reader says for the button for the month after, such as "Next month". |
| `startprompt` | plain | no | What to do first in a range, such as "Pick the first day". Needed with pick: range. |
| `endprompt` | plain | no | What to do next in a range, such as "Pick the last day". Needed with pick: range. |
| `previousreason` | plain | no | Said under the button for the month before while it cannot be pressed. Keep it to a word or two, such as "First month". Needed with min. |
| `nextreason` | plain | no | Said under the button for the month after while it cannot be pressed. Keep it to a word or two, such as "Last month". Needed with max. |
| `error` | plain | no | Why what is picked is wrong. While it has words they are shown under the grid and read out, and the grid is marked invalid. Give none when the pick is right. |
| `firstquarter` | plain | no | What the first quarter's cell says, such as "Q1". Left out, its months are written. |
| `secondquarter` | plain | no | The same for the second quarter. |
| `thirdquarter` | plain | no | The same for the third quarter. |
| `fourthquarter` | plain | no | The same for the fourth quarter. |

**Slots:** `content`

**Events**

| Name | Carries |
|---|---|
| `change` | `start`: string, `end`: string, `days`: list of string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `year` | string | `""` | The year shown, for the list of years. |
| `monthofyear` | string | `""` | The month of the year shown, such as 03, for the list of months. |
| `month` | string | `""` | The month shown. Empty until the days say which. |
| `previous` | string | `"unknown"` | The month before, or empty when no day in it can be picked. Unknown until the days say. |
| `next` | string | `"unknown"` | The month after, or empty when no day in it can be picked. Unknown until the days say. |
| `view` | string | `""` | The wider level shown to move by, such as year. Empty shows what is picked. |
| `title` | string | `""` | The words for what is on screen, such as December 2026 or 2020 – 2029. |
| `above` | string | `""` | The level the heading goes up to, or empty at the widest. |
| `ready` | string | `""` | The ready pick just pressed, handed to the days once. |

### carousel

Slides shown one at a time, with previous and next buttons, a swipe, and a button that starts and pauses a timed move. It is still until a person presses that button. A moving carousel waits while the pointer is over the slides or the previous and next buttons, or focus is in them. A person who asked for less motion gets no timed move, no slide and no button for it. A slide says its title and words, and holds any blocks the page places in panels with that slide's key. It is made of stacks, buttons and the slides behaviour.

- **Level:** block
- **Other names:** `slideshow`, `slider-of-slides`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [stack](blocks.md#stack), [button](blocks.md#button), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row)
- **Parts a use can set:** `play` ([button](blocks.md#button)), `stage` ([stack](blocks.md#stack)), `controls` ([row](blocks.md#row)), `previous` ([button](blocks.md#button)), `next` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `play.chips`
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

### chart-card

A card with a heading and a chart of up to two series under it, such as sales and costs by month. It is made of the card, a heading and the plot. For more series, a second axis or slices, place the plot yourself.

- **Level:** block
- **Other names:** `chart-panel`, `dashboard-chart`
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [plot](blocks.md#plot)
- **Defined in:** `recipes/chart-card/blocks/chart-card.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rows` | list of map of any |  | yes | The figures, one object for each place along the plot, such as a month. Bind it to the page's content or an answer. |
| `x` | string |  | no | The field in each row that names it, such as month. |
| `series` | list of { value: string, kind?: any, fill?: any, stack?: string, axis?: any, from?: string, size?: string } |  | yes | What is drawn, at most eight. The words for series 1 are nameone, and so on. |
| `kind` | any | `number`, `money`, `percent` | no |  |
| `currency` | string |  | no | The three-letter code of the currency, such as EUR, for money. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The card's heading, which also names the chart. |
| `nameone` | plain | yes | What the first series is called. |
| `nametwo` | plain | no | What the second series is called. Needed with two series. |

### checked-form

A form that lists every field that is not right in one place when it is sent, at its top, each as a button that goes to its field. The words are the ones each field was given, else the browser's. Put the fields in body and tie an action to send. A short form does not need it: the browser shows one at a time.

- **Level:** block
- **Other names:** `error-summary-form`, `validation-summary`, `long-form`
- **Drawn by:** web
- **Made from:** [form](blocks.md#form), [stack](blocks.md#stack), [card](blocks.md#card), [heading](blocks.md#heading), [list](blocks.md#list), [button](blocks.md#button), [row](blocks.md#row)
- **Parts a use can set:** `summary` ([card](blocks.md#card)), `title` ([heading](blocks.md#heading)), `link` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `summary.leastwidth`
- **Defined in:** `recipes/checked-form/blocks/checked-form.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `wrongtitle` | plain | yes | The title of the list, such as "These need another look". |
| `sendlabel` | plain | yes | What the button that sends the form says, such as "Send". |

**Slots:** `body`

**Events**

| Name | Carries |
|---|---|
| `send` | `values`: map of string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `wrong` | list of { key: string, name: string, message: string } | `[]` | The fields that are not right, from the last send. |

### closable-tabs

A row of tabs a person can close and add to, such as open files. Each tab ends in a close mark, and Delete closes the tab with focus. The page owns the list: on close takes the tab with that key out (the helper dropped), and on add puts one more in, with a key no other has (the helper appended). When the chosen tab goes, the one now in its place is chosen. Give each tab its words, and the words of its panel where it has any.

- **Level:** block
- **Other names:** `editable-tabs`, `closeable-tabs`, `add-and-close-tabs`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text), [row](blocks.md#row), [button](blocks.md#button)
- **Parts a use can set:** `name` ([text](blocks.md#text)), `panel` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `name.motion`
- **Defined in:** `recipes/tabs/blocks/closable-tabs.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tabs` | list of { key: string, label: string, body?: string } |  | yes | The tabs in order, each with a key, its words and the words of its panel. |
| `selected` | string |  | no | The key of the chosen tab. Given, the page owns it and sets it from change. Left out, the tabs keep their own choice, starting at the first. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the row of tabs. |
| `add` | plain | yes | What the button that adds a tab says, such as "New tab". |

**Events**

| Name | Carries |
|---|---|
| `change` | `key`: string |
| `close` | `key`: string |
| `add` | nothing |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `chosen` | string | `""` | The tab a person chose, read only while the page gives no selected (0057). |

### colour-fields

One colour typed as a hex value or channel by channel: red, green, blue and how solid it is. The fields hold one colour between them, the arrow keys step them, and what is no colour is put back. Each field is sent with a form.

- **Level:** block
- **Other names:** `hex-and-rgb-fields`, `colour-channel-fields`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [text-field](blocks.md#text-field), [number-field](blocks.md#number-field)
- **Parts a use can set:** `red` ([number-field](blocks.md#number-field)), `green` ([number-field](blocks.md#number-field)), `blue` ([number-field](blocks.md#number-field)), `opacity` ([number-field](blocks.md#number-field)). Write `<handle>.<setting>` on the use, such as `red.labeltone`
- **Defined in:** `recipes/colour-fields/blocks/colour-fields.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the hex value is sent under. |
| `value` | string |  | no | The colour it starts with. A new one given later is shown in every field, so a picker beside it sets them. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `hex` | plain | yes | Names the hex field. |
| `red` | plain | yes | Names the red field. |
| `green` | plain | yes | Names the green field. |
| `blue` | plain | yes | Names the blue field. |
| `opacity` | plain | yes | Names the opacity field, from 0 to 100. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `colour` | string | `""` | The one colour every field shows, once one has been typed or given anew. |

### column-table

A table whose columns the page gives, each saying how its cells are drawn: words, a link, tags, or buttons that act on the row. A drawing of another kind is a cell block of your own: register this recipe and add it to column-table-cell.

- **Level:** block
- **Other names:** `columns-from-data`, `custom-cell-rendering`, `column-definitions`
- **Drawn by:** web
- **Made from:** [table](blocks.md#table), [text](blocks.md#text), [column-table-row](#column-table-row)
- **Defined in:** `recipes/column-table/blocks/column-table.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `columns` | list of { key: string, label: string, kind?: any, actions?: list of object } |  | yes | The columns, in order. Each has a key, the words of its head and its kind: text (the default), link, tags or actions. A link goes to the route the row holds under to: a field the page names could be a secret, and the check refuses one in an address (IR661). An actions column lists its buttons. |
| `rows` | list of { key: string, to?: string } |  | yes | The rows, each with a key and a value under each column's key. A row that a link column draws also has to, the route it goes to. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | Says what the table shows. It names the table. |

**Events**

| Name | Carries |
|---|---|
| `act` | `row`: string, `action`: string |

### column-table-cell

One cell of a column table, drawn by its column's kind: words, a link, tags, or buttons that act on the row. The column table draws it.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [text](blocks.md#text), [link](blocks.md#link), [badge](blocks.md#badge), [button](blocks.md#button)
- **Defined in:** `recipes/column-table/blocks/column-table-cell.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `kind` | any | `text`, `link`, `tags`, `actions` | no | How the column draws its cells. Text when left out. |
| `words` | string |  | no | The words of a text or a link cell. |
| `to` | string |  | no | The route of the page a link cell goes to. |
| `tags` | list of string |  | no | The words of each tag. |
| `actions` | list of { key: string, label: string } |  | no | The buttons of an actions cell, each with a key and its words. |

**Events**

| Name | Carries |
|---|---|
| `act` | `action`: string |

### column-table-row

The cells of one row of a column table, one for each column the page gave. The column table draws it.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [column-table-cell](#column-table-cell)
- **Defined in:** `recipes/column-table/blocks/column-table-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `columns` | list of { key: string, kind?: any, actions?: list of object } |  | yes | The columns, in order. |
| `row` | { key: string, to?: string } |  | yes | One row, with a value under each column's key. |

**Events**

| Name | Carries |
|---|---|
| `act` | `action`: string |

### combobox

A field you type in, with a list of choices that narrows as you type. The person may type something that is not in the list. Its list is drawn by the block, so it can be long and every browser shows it the same way. For a short list with nothing to style, use suggestions: the browser draws that one. To pick one option from a fixed list, use select. Focus stays in the field: the Down and Up keys open the list and move through it, Enter takes the active choice, Escape closes the list and a second Escape clears the field. The words typed so far are drawn heavier in each choice, the chosen one has a tick, and a screen reader is told how many choices fit. With empty, a search that nothing fits says so, in the site's own words, under the field. Page Up and Page Down move by a listful, and the list opens at its chosen choice. With multiple, several choices may be taken: the list stays open, each has a tick, chosen holds the values the page gives, and picks says every chosen value. With tabtakes, Tab takes the active choice. With openonfocus, the list opens as the field takes focus. What is in start and end stands inside the field's edge, such as a button that clears it and a busy mark. It is made of a text field and a stack with the options look, with the live-value, filter, active-descendant and anchor-position behaviours, and an announce for the count.

- **Level:** block
- **Other names:** `typeahead`, `autocomplete-field`, `searchable-select`, `no-results`, `multi-combobox`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text-field](blocks.md#text-field), [card](blocks.md#card), [text](blocks.md#text), [announce](blocks.md#announce)
- **Parts a use can set:** `field` ([text-field](blocks.md#text-field)), `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `field.labeltone`
- **Defined in:** `recipes/combobox/blocks/combobox.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the typed words are sent under. |
| `field` | string |  | no | The name of the field on the page. A field-hint or field-error with the same "for" is tied to it. |
| `value` | string |  | no | The words in the field to start with. New words given later go in the field when they change. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `autoselect` | boolean |  | no | With true the first choice that fits is active while the person types, so Enter takes it without an arrow key, and a screen reader says it. Left out, Enter takes only a choice the arrow keys reached. |
| `multiple` | boolean |  | no | Any number of choices may be taken. The list stays open and the field keeps what was typed. |
| `chosen` | list of string |  | no |  |
| `tabtakes` | boolean |  | no | Tab takes the active choice and goes on. Only with one choice. |
| `openonfocus` | boolean |  | no | The list opens when the field takes focus. Leave it out unless the list is what a person comes to the field for. |
| `tap` | any | `compact`, `roomy` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `disabled` | boolean |  | no | The field cannot be used, and says why in its reason. |
| `descriptions` | boolean |  | no | What is typed is looked for in each option's second line too. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `chosen` needs `multiple`. A list of chosen values is kept only where several may be chosen.
- `tabtakes` cannot go with `multiple`. Tab leaves a list of several choices as it stands.
- `reason` needs `disabled`. A reason is said only for a disabled field.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `placeholder` | plain | no | Shown in the empty field, such as "Search countries". |
| `reason` | plain | no | Why the field cannot be used. Needed with disabled. |
| `label` | plain | yes | Names the field. Required, so a field can never be unlabelled. |
| `result` | plain | yes | Said after the number when one choice fits what was typed, such as "choice". Required, so a screen reader hears how many choices fit. |
| `results` | plain | yes | Said after the number when any other number of choices fits, such as "choices". Required, so a screen reader hears how many choices fit. |
| `empty` | plain | no | Shown under the field, and read out, when nothing in the list fits what was typed, such as "No language found". Left out, the list is just put away and the count is read out. |

**Slots:** `options`, `start`, `end`

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |
| `picks` | `values`: list of string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the list is asked to be shown. It is shown only while some choice fits. |
| `typed` | string | `""` | The words in the field, as they are typed. |
| `count` | number | `0` | How many choices fit what was typed. |

### compare-picture

Two pictures laid on each other, with a slider that uncovers one over the other, as before and after are compared. Both stay whole. The slider moves with the arrow keys, a press on its track or a drag. It is made of a layer, two images, a slider and the reveal behaviour. With onpicture the handle is on the divider, over the pictures.

- **Level:** block
- **Other names:** `before-and-after`, `picture-compare`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [layer](blocks.md#layer), [image](blocks.md#image), [slider](blocks.md#slider), [field-label](blocks.md#field-label)
- **Parts a use can set:** `upper` ([stack](blocks.md#stack)), `over` ([slider](blocks.md#slider)), `position` ([slider](blocks.md#slider)). Write `<handle>.<setting>` on the use, such as `upper.react`
- **Defined in:** `recipes/compare-picture/blocks/compare-picture.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `before` | { src: string, alt: string, width?: number, height?: number } |  | yes | The picture uncovered from the start. |
| `after` | { src: string, alt: string, width?: number, height?: number } |  | yes | The picture under it. |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `onpicture` | boolean |  | no | The handle is on the divider, over the pictures, in place of a slider under them. Give ratio, or two pictures of one size. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the slider is called, such as "Show more of the old picture". |

### confirm-overlay

A small modal window that asks one thing, made of atoms and behaviours. It is on the overlay stack: place it with a handle, and open it with { "open": "<handle>" }. It may open on top of another overlay, such as an edit dialog. Escape or a press outside puts it away, the keyboard stays inside while it is open, and the stack gives focus back to where it was when it closes. Its button raises done, which the page answers, such as by closing it.

- **Level:** block
- **Other names:** `confirm-window`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)). Write `<handle>.<setting>` on the use, such as `window.place`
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

### context-menu

A thing with a menu of its own, such as a file in a list. A second press on it, a finger held on it, the menu key or Shift with F10 opens the menu, and so does the button beside it, which is always there. Put the thing in body and the menu's buttons in items. The arrow keys, letters and Escape work as they do in a menu.

- **Level:** block
- **Other names:** `right-click-menu`, `long-press-menu`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button), [card](blocks.md#card)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)), `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `trigger.chips`
- **Defined in:** `recipes/context-menu/blocks/context-menu.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tap` | any | `compact`, `roomy` | no |  |
| `atpointer` | boolean |  | no | With true the menu opens where a second press or a held finger asked for it. The button and the keys open it beside the button, as ever. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button that opens the menu says, such as "Actions for report.pdf". |

**Slots:** `body`, `items`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the menu is shown. |

**Not a copy of**

- [menu](#menu): The menu opens from the thing itself as well as from its button, so both must share one state, which a menu keeps to itself.

### counted-text-area

A field of several lines that says how many more characters fit. A person may type on past the end, sees how many are too many, and cuts them. A screen reader is told once when few are left and once when there are too many, not at every letter. What a form sends must be checked again by the backend.

- **Level:** block
- **Other names:** `character-count`, `textarea-counter`, `message-field`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [field-label](blocks.md#field-label), [text-area](blocks.md#text-area), [text](blocks.md#text), [field-error](blocks.md#field-error), [announce](blocks.md#announce)
- **Defined in:** `recipes/counted-text-area/blocks/counted-text-area.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. |
| `name` | string |  | yes | The name the words are sent under. |
| `most` | number |  | yes | How many characters fit. |
| `value` | string |  | no | The words it starts with. |
| `required` | boolean |  | no | It must be filled in before the form is sent. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field, such as "Message". |
| `leftword` | plain | yes | Said after the number left, such as "characters left". |
| `overword` | plain | yes | Said after the number too many, such as "characters too many". |
| `nearsaid` | plain | yes | Read out once when few are left, such as "Few characters left". |
| `oversaid` | plain | yes | Read out once when there are too many, such as "Too many characters". |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `left` | number | `0` | How many more characters fit. |
| `extra` | number | `0` | How many are too many. |
| `near` | boolean | `false` | Whether few are left. |
| `over` | boolean | `false` | Whether there are too many. |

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
| `select` | `count`: number, `keys`: list of string |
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
- **Parts a use can set:** `start` ([date-field](blocks.md#date-field)), `end` ([date-field](blocks.md#date-field)), `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)), `days` ([calendar](#calendar)). Write `<handle>.<setting>` on the use, such as `start.labeltone`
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
| `months` | any | `1`, `2` | no | How many months the calendar shows. Two stand side by side in a panel wide enough for both, so give panelwidth with it, such as wide. On a narrow screen they stack. |
| `panelwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |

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

A window over the page that must be dealt with before going on. It has a title, words that describe it, a close button, a body and a footer for its actions. It may be an alert, for a question that must be answered, may leave out its close button, and may put first focus in its body, in its footer or on itself. It is on the overlay stack: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }, and read whether it is open as @open.<handle>. A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). It has no open setting and no close event: the stack alone says whether it is open (0056). Escape, its close button or a press outside closes it (with modal false a press outside does not, unless outside is true), the keyboard stays inside while it is open, and focus goes back to where it was. Its width is a step of the panel scale, its height a step of the panel height scale, and its words a step of the size scale. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, and its size and line height may change at each screen size. The page behind it is dimmed, and may be blurred by a step of the blur scale. The title and the footer stay in view while the body scrolls between them, and a fade at the end of the scrolling part shows there is more, as tall as the brand's --dialog-fade. A head or footer with nothing in it takes no room. Its padding is a step of the space scale, its corners a step of the radius scale, and its edge one of a few named edges. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. It is made of an overlay holding a heading, a close button and the page's blocks, with the dismiss and trap-focus behaviours.

- **Level:** block
- **Other names:** `modal`, `modal-dialog`, `popup`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)), `description` ([text](blocks.md#text)), `close` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `window.place`
- **Defined in:** `recipes/dialog/blocks/dialog.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `place` | any | `center`, `top`, `beside` | no | Where it stands: the middle of the screen, near its top, or beside what opened it, as the overlay's place. The default is center. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `height` | any | `fit`, `half`, `tall`, `full` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `backdrop` | any | `dim`, `solid`, `none`, `scrim`, `faint`, `deep` | no | What covers the page behind it, as the overlay's backdrop. None leaves the page as it is seen. The default is dim. |
| `titlesize` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `titleleading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `titleweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `titleface` | any | `body`, `heading`, `code`, `display` | no |  |
| `titleunseen` | boolean |  | no | With true the title is read by a screen reader and not drawn. It is still the name of the dialog. |
| `titlecase` | any | `none`, `upper`, `lower`, `title` | no | How the letters of the title are drawn. Without it the title takes the brand's heading case. The words stay as written for a screen reader. |
| `titletracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `titletone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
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
| `outside` | boolean |  | no | Whether a press outside closes it. The default is true, and false with modal false: a window used along with the page stays open while the page is used. Escape and its own buttons always close it. |
| `modal` | boolean |  | no | With false the page behind stays usable, and Escape anywhere closes it. Give backdrop none. |
| `bare` | boolean |  | no | With true it has no surface of its own, on the scrim backdrop. |
| `giveway` | boolean |  | no | With true it moves aside while another window is open over it. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `backdrop: none` cannot go with `edge: none`. With nothing behind it dimmed, a window with no edge cannot be told from the page.
- `width: full` cannot go with `height`. A dialog at the full width already fills the whole screen, so a height step has nothing to set.
- `width: full` cannot go with `round`. A dialog at the full width fills the whole screen edge to edge, so rounded corners would only cut its corners off the screen.
- `closebutton: none` cannot go with `closetap`. With no close button drawn, a tap size for it has nothing to size.
- `modal: false` needs `backdrop: none`. A window that leaves the page usable covers nothing behind it.
- `bare` needs `backdrop: scrim`. With no surface of its own, only the scrim keeps what it holds readable.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The dialog's heading. It is also the name a screen reader gives the dialog. |
| `description` | plain | no | Words under the title that say more, such as what an answer will do. A screen reader says them as the dialog opens. Left out, nothing is drawn. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`, `footer`, `head`

### drawer

A panel that slides in from one edge of the screen and must be dealt with before going on. It is the side version of the dialog, on the overlay stack the same way: place it with a handle, open it with { "open": "<handle>" } and close it with { "close": "<handle>" }; it has no open setting and no close event (0056). A site's code does the same by the handle: overlayStack().open('<handle>') and .close('<handle>'). A link inside it goes where it says and closes it, so write navigation once. A button in a composition placed inside raises an event of that composition, and the use closes on it: "on chosen": { "close": "menu" }. The page behind it cannot be reached, and Escape, its close button, a press outside or pulling it back the way it came in closes it (with modal false a press outside does not, unless outside is true), and focus goes back to where it was. The slide is skipped for a person who has asked for less motion. A side drawer is as wide as its width step, the brand's drawer width when none is named. At the full step it fills the whole screen from any side. Its surface is a step of the surface scale, the overlay surface when none is named, so a light panel can sit on a dark page. On the inverse surface the brand's inverse accent, cards and edges keep their colour, each held readable on the panel. Its title may be read and not seen (titleunseen). It may take its own size, line height, weight, face, case, letter spacing and tone, with an icon beside it in the same tone, and its size and line height may change at each screen size, and the page behind it may be blurred by a step of the blur scale. Its padding is a step of the space scale, and the corners that face the page a step of the radius scale. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. A use may say print: show to print what it holds as page content. It may describe itself in words under its title, hold a footer for its actions that stays in view, leave out its close button, and put first focus in its body, in its footer or on itself. It is made of an overlay on a side holding a heading, a close button and the page's blocks, with the dismiss, trap-focus and swipe-dismiss behaviours.

- **Level:** block
- **Other names:** `side-sheet`, `sheet`, `slide-over`, `offcanvas`, `navigation-drawer`, `mobile-navigation`, `close-drawer`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)), `description` ([text](blocks.md#text)), `close` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `window.place`
- **Defined in:** `recipes/drawer/blocks/drawer.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `outside` | boolean |  | no | Whether a press outside closes it. The default is true, and false with modal false: a window used along with the page stays open while the page is used. Escape and its own buttons always close it. |
| `modal` | boolean |  | no | With false the page behind stays usable, and Escape anywhere closes it. Give backdrop none. |
| `backdrop` | any | `dim`, `solid`, `none`, `scrim`, `faint`, `deep` | no | What covers the page behind it. The default is dim. |
| `bare` | boolean |  | no | With true it has no surface of its own, on the scrim backdrop. |
| `giveway` | boolean |  | no | With true it moves aside while another window is open over it. |
| `drawback` | boolean |  | no | With giveway, it also draws back a little, smaller, as a sheet under another does. |
| `side` | any | `end`, `start`, `bottom`, `top` | no | Which edge it slides in from. End and start follow the reading direction: end is the right in English and the left in Arabic. Bottom is a sheet that rises from the bottom, and top comes down from the top. They may grow as tall as the brand's --sheet-max. The default is end. |
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `height` | any | `fit`, `half`, `tall`, `full` | no |  |
| `motion` | any | `slide`, `spring`, `fade`, `none` | no | How it comes and goes. Slide moves it in from its edge. Spring does the same at the brand's spring pace, going a little past and settling back. Fade lets it appear where it stands. None shows and hides it at once. The times and paces are the brand's motion settings, and nothing moves for a person who asked for less motion. The default is slide. |
| `surface` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `titlesize` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `titleleading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `titleweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `titleface` | any | `body`, `heading`, `code`, `display` | no |  |
| `titleunseen` | boolean |  | no | With true the title is read by a screen reader and not drawn. It is still the name of the drawer. |
| `titlecase` | any | `none`, `upper`, `lower`, `title` | no | How the letters of the title are drawn. Without it the title takes the brand's heading case. The words stay as written for a screen reader. |
| `titletracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `titletone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `titleicon` | string (icon) |  | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `footerbar` | boolean |  | no | With true the footer is a bar of its own: the brand's --footer-surface under a thin line, with the room all round it. Without it the footer has the surface of the window. |
| `closetap` | any | `compact`, `roomy` | no |  |
| `closebutton` | any | `show`, `none` | no | Whether it draws its close button. With none, Escape, a press outside, pulling it back and the buttons the page puts in it still close it. The default is show. |
| `firstfocus` | any | `start`, `body`, `footer`, `window` | no | Where focus goes as it opens. Start is the first thing in it, the browser's own way. Body and footer are the first thing to press in that part, such as the first field, or the answer a person is most likely to give. Window is the window itself, so a screen reader starts at its title. The default is start. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `drawback` needs `giveway`. It draws back as it gives way, so it must give way.
- `modal: false` needs `backdrop: none`. A window that leaves the page usable covers nothing behind it.
- `bare` needs `backdrop: scrim`. With no surface of its own, only the scrim keeps what it holds readable.
- `side: end` or `side: start` cannot go with `height: half` or `height: tall` or `height: full`. A drawer at the start or the end fills the height.
- `width: full` cannot go with `round`. A drawer at the full width fills the whole screen edge to edge, so it has no corner that faces the page to round.
- `closebutton: none` cannot go with `closetap`. With no close button drawn, a tap size for it has nothing to size.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The drawer's heading. It is also the name a screen reader gives the drawer. |
| `description` | plain | no | Words under the title that say more. A screen reader says them as the drawer opens. Left out, nothing is drawn. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`, `footer`

### drop-zone

A place to give a file: choose it with the browser's own chooser, let it go anywhere on the card, or paste it. It is one file field, so the file is sent under one name however it came. The card is marked while a file is carried over it, and says so when a file is not of a kind it takes. It raises change with the file's name. The backend must check the file again.

- **Level:** block
- **Other names:** `dropzone`, `file-drop`, `upload-area`
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [field-label](blocks.md#field-label), [file-field](blocks.md#file-field), [text](blocks.md#text), [announce](blocks.md#announce)
- **Parts a use can set:** `file` ([file-field](blocks.md#file-field)). Write `<handle>.<setting>` on the use, such as `file.name`
- **Defined in:** `recipes/drop-zone/blocks/drop-zone.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the file is sent under. |
| `accept` | string |  | no | The kinds it takes, such as "image/*,.pdf". |
| `required` | boolean |  | no | A file must be given before the form is sent. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field, such as "Photo of the receipt". |
| `hint` | plain | yes | The other ways, such as "Or drop it here, or paste it". |
| `refused` | plain | yes | Shown and read out when a file is not taken, such as "Only one picture or PDF". |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `over` | boolean | `false` | Whether a file is being carried over the card. |
| `refused` | boolean | `false` | Whether the last file was not taken. |

### edit-form

A form that is not lost by a slip. Once a person has changed something and not sent it, a line says so, closing the tab has the browser ask, and a press on a link that would leave the page opens a window that asks whether to stay. Put the fields in body and tie an action to save. When the save works the form is clean again.

- **Level:** block
- **Other names:** `unsaved-changes-form`, `guarded-form`
- **Drawn by:** web
- **Made from:** [form](blocks.md#form), [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button), [text](blocks.md#text), [overlay](blocks.md#overlay), [heading](blocks.md#heading), [link](blocks.md#link)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)), `words` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `window.place`
- **Defined in:** `recipes/edit-form/blocks/edit-form.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `savelabel` | plain | yes | What the button that sends the form says, such as "Save". |
| `unsaved` | plain | yes | Shown while there is something not saved, such as "Not saved yet". |
| `asktitle` | plain | yes | The title of the window that asks, such as "Leave without saving?". |
| `askwords` | plain | yes | What is lost, such as "Your changes are not saved.". |
| `leavelabel` | plain | yes | What the link that leaves says, such as "Leave". |
| `staylabel` | plain | yes | What the button that stays says, such as "Keep editing". |

**Slots:** `body`

**Events**

| Name | Carries |
|---|---|
| `save` | `values`: map of string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `unsaved` | boolean | `false` | Whether something is changed and not saved. |
| `to` | string | `"/"` | The address of the link that was held. |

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

### event-editor

A window to change one event, beside the event that was pressed, with the page left as it is seen: its title, a switch for a whole day, when it starts and ends, and buttons to save and to remove it. With all day on, only the two days are asked. Place it with a handle and open it from the schedule's open, with { "open": "<handle>" }. It keeps nothing: the page holds the event's values, and takes each change as it is made. Save and remove close the window.

- **Level:** block
- **Other names:** `event-dialog`, `event-popover`, `booking-editor`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [heading](blocks.md#heading), [button](blocks.md#button), [stack](blocks.md#stack), [text-field](blocks.md#text-field), [switch](blocks.md#switch), [date-field](blocks.md#date-field), [time-field](blocks.md#time-field)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)). Write `<handle>.<setting>` on the use, such as `window.place`
- **Defined in:** `recipes/event-editor/blocks/event-editor.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `title` | string |  | no | What the event is called now. |
| `start` | string |  | no | When it starts, such as 2026-06-01T09:30, or its day alone. |
| `end` | string |  | no | When it ends, or for a whole day its last day. |
| `allday` | boolean |  | no | The event is a whole day or days, so no times are asked. |
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `removable` | boolean |  | no | With true it has a button that removes the event, which raises remove. Give removelabel with it. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `removable` needs `removelabel`. The button must say what it does.
- `removelabel` needs `removable`. The words are on a button that is only drawn when asked for.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `heading` | plain | yes | The window's heading, such as "Edit booking". |
| `titlelabel` | plain | yes | The label of the field for what the event is called. |
| `alldaylabel` | plain | yes | What the switch says, such as "All day". |
| `startlabel` | plain | yes | The label of the first day's field, such as "Starts". |
| `endlabel` | plain | yes | The label of the last day's field, such as "Ends". |
| `starttimelabel` | plain | yes | The label of the start time, such as "Start time". |
| `endtimelabel` | plain | yes | The label of the end time, such as "End time". |
| `savelabel` | plain | yes | What the button that saves says. |
| `removelabel` | plain | no | What the button that removes the event says. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Events**

| Name | Carries |
|---|---|
| `title` | `value`: string |
| `allday` | `value`: boolean |
| `start` | `value`: string |
| `end` | `value`: string |
| `save` | nothing |
| `remove` | nothing |

### expandable-row

One row of a table that opens for detail: a button, a name, a value and the detail. Place it in the cells of a table with detail set, one for each record. The button says whether the row is open.

- **Level:** block
- **Other names:** `detail-row`, `row-detail`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [text](blocks.md#text), [stack](blocks.md#stack)
- **Parts a use can set:** `more` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `more.react`
- **Defined in:** `recipes/expandable-table/blocks/expandable-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes |  |
| `value` | string |  | yes |  |
| `more` | string |  | yes | What shows when the row is opened. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `showlabel` | plain | yes | What the button says before the row's name, such as "Details of". |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the detail shows. |

### expandable-table

A table whose rows open for detail. Each record has a button that shows and hides what else is known about it, under its row. Made of the table atom with detail set and the expandable-row recipe.

- **Level:** block
- **Other names:** `expandable-rows`, `master-detail-table`
- **Drawn by:** web
- **Made from:** [table](blocks.md#table), [text](blocks.md#text), [expandable-row](#expandable-row)
- **Defined in:** `recipes/expandable-table/blocks/expandable-table.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `records` | list of { key: string, name: string, value: string, more: string } |  | yes | The rows, each with a key, a name, a value and its detail. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | What the table shows. |
| `togglehead` | plain | yes | The head of the column of buttons, read and not drawn, such as "Details". |
| `namehead` | plain | yes | The head of the names. |
| `valuehead` | plain | yes | The head of the values. |
| `showlabel` | plain | yes | What each button says before the row's name. |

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

### floating-window

A small window that stands over the page and can be moved anywhere in it while the page is still used. Open it with { "open": "<handle>" }. Its handle is dragged, moved with the arrow keys and Home, or pressed to take it to each corner in turn. Escape and its close button close it.

- **Level:** block
- **Other names:** `draggable-window`, `floating-panel`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [button](blocks.md#button), [heading](blocks.md#heading), [stack](blocks.md#stack)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)). Write `<handle>.<setting>` on the use, such as `window.place`
- **Defined in:** `recipes/floating-window/blocks/floating-window.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `place` | any | `center`, `top`, `top-start`, `top-end`, `start`, `end`, `bottom-start`, `bottom`, `bottom-end` | no | Where it stands as it opens. Start and end follow the reading direction. The default is center. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The window's heading, which is also its name. |
| `movelabel` | plain | yes | What a screen reader calls the handle, such as "Move the window". |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`

### focus-spot

A part the keyboard can rest on and jump to with keys, such as the corner notes stand in, reached with F8.

- **Level:** block
- **Other names:** `jump-target`, `notification-hotkey`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack)
- **Defined in:** `recipes/focus-spot/blocks/focus-spot.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `keys` | string |  | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the part, such as 'Notifications'. |

**Slots:** `body`

### fold-links

A row of links that folds behind a menu button on a narrow screen, made of atoms and the fold-when-narrow behaviour. The page owns whether the folded links are shown.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [row](blocks.md#row), [link](blocks.md#link)
- **Parts a use can set:** `toggle` ([button](blocks.md#button)), `links` ([row](blocks.md#row)). Write `<handle>.<setting>` on the use, such as `toggle.chips`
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

### inline-edit

Words a person can change where they stand, such as a title. A press on the button puts a field in their place with the words chosen. Enter or the save button saves, Escape or the other button gives up, and focus goes back to the button. The page owns the words: it hears save and gives the new ones.

- **Level:** block
- **Other names:** `click-to-edit`, `editable-text`, `rename-in-place`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [text-field](blocks.md#text-field), [button](blocks.md#button), [text](blocks.md#text)
- **Defined in:** `recipes/inline-edit/blocks/inline-edit.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name of the field. |
| `value` | string |  | yes | The words shown now. The page gives the new ones after save. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field, such as "Title". |
| `editlabel` | plain | yes | What the button that starts says, such as "Change". The words themselves are added after it. |
| `savelabel` | plain | yes | What the button that saves says, such as "Save". |
| `cancellabel` | plain | yes | What the button that gives up says, such as "Cancel". |

**Events**

| Name | Carries |
|---|---|
| `save` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `editing` | boolean | `false` | Whether the field is shown. |
| `typed` | string | `""` | The words in the field, as they are typed. |

### lightbox

A picture that opens full size over the page when pressed. It is drawn like the image block, with a small button on its corner that opens the full view, and pressing the picture does the same. The full view is an overlay on the overlay stack: focus goes into it, Escape or its close button closes it, pressing outside the picture closes it, and focus goes back to where it was. It is named by the picture's alt text, and its picture does not load until it first opens. The page behind it is dimmed, and may be blurred by a step of the blur scale. Its open and close buttons may take a tap size, a step of the tap scale. It is made of a layer, an image and an icon button, and an overlay holding a close button and the image, with the dismiss and trap-focus behaviours.

- **Level:** block
- **Other names:** `zoomable-image`, `image-viewer`, `picture-viewer`, `enlarge-image`
- **Drawn by:** web
- **Made from:** [layer](blocks.md#layer), [image](blocks.md#image), [button](blocks.md#button), [overlay](blocks.md#overlay), [stack](blocks.md#stack), [row](blocks.md#row)
- **Parts a use can set:** `opener` ([button](blocks.md#button)), `view` ([overlay](blocks.md#overlay)), `close` ([button](blocks.md#button)), `full` ([image](blocks.md#image)). Write `<handle>.<setting>` on the use, such as `opener.chips`
- **Defined in:** `recipes/lightbox/blocks/lightbox.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string (image) |  | no |  |
| `picture` | { src: string, alt: string, width?: number, height?: number } |  | no | A picture from content or from a call's answer, bound with $bind and never typed in (0031, 0048), as the image block takes it. Give either name or picture, not both. |
| `fit` | any | `cover`, `contain` | no |  |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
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
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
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

Pick one option, or with multiple several, from a short fixed list, drawn by the page in the brand's look instead of by the browser: a labelled button that shows the chosen words, or the placeholder, and opens a list of options, the chosen one with a tick. The button is heard as the field with its label and the chosen words. Enter, Space, Down or a press opens the list at the chosen option; the arrow keys, Home, End and typing a letter move; Enter, Space or a press picks and closes; Escape or a press outside closes, and focus goes back to the button. It raises change with the value. Use select when the browser's own list is enough or the form must be sent without script, and combobox when a person types to narrow a long list. It is made of a text naming it, a button, a card and a stack with the options look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, pick-option, roving-focus and type-ahead behaviours. Options may stand in named groups: an option-group holds them under a name a screen reader says, and a text placed first in it draws that name as a title. While it is open the page behind does not scroll, as a shadcn/ui or MUI select does, unless the brand sets --select-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. With multiple the list stays open as options are ticked, chosen holds the values the page gives, picks says every chosen value, and the button shows their words. With tabtakes, Tab on an option chooses it. Give it option blocks, or option-group blocks holding them.

- **Level:** block
- **Other names:** `custom-select`, `styled-select`, `select-menu`, `dropdown-select`, `listbox`, `multi-select`, `multiple-select`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text), [row](blocks.md#row), [button](blocks.md#button), [card](blocks.md#card)
- **Parts a use can set:** `name` ([text](blocks.md#text)), `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)), `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `name.motion`
- **Defined in:** `recipes/listbox-select/blocks/listbox-select.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string (field) |  | no | The name of the field on the page. A field-hint or a field-error with the same "for" is tied to it: read with the button, and an error marks it as not valid. It draws its own label, so it takes no field-label. |
| `name` | string |  | no | The name the chosen value is sent under, with the form the list sits in. |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `shadow` | any | `none`, `low`, `raised`, `floating`, `top` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters on the button are drawn. Without it the button takes the brand's button case. The words stay as written for a screen reader. |
| `value` | string |  | no | The value of the option chosen. A person's pick is kept until the page gives a new value. |
| `multiple` | boolean |  | no | Any number of options may be chosen. A press ticks or unticks one and the list stays open. |
| `chosen` | list of string |  | no |  |
| `required` | boolean |  | no | A choice must be made before the form is sent. |
| `tabtakes` | boolean |  | no | Tab on an option chooses it and goes on. Only with one choice. |
| `lettertakes` | boolean |  | no | A letter typed on the closed button picks the next option that starts with it, as a browser's own select does, and the list stays closed. Left out, a letter opens the list at the match. Only with one choice. |
| `tap` | any | `compact`, `roomy` | no |  |
| `disabled` | boolean |  | no | The list cannot be opened, and the button says why in its reason. |
| `labelunseen` | boolean |  | no | The label is read aloud and not drawn, so the button stands alone, as a shadcn/ui select does. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `itempadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `listwidth` | any | `place`, `words` | no | How wide the list is. Place, the default, makes it as wide as the button's place, which is the button itself with a maxwidth or a boxwidth. Words makes it as wide as its longest option. |
| `labeltone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `look` | any | `outlined`, `filled`, `underlined` | no | The look of the button, in the brand's field settings: a line all round, the filled surface with a line under it, or only the line under it. Left out, the button's own. |
| `chips` | boolean |  | no | With multiple, each chosen option is drawn as a chip in the button, in place of the words joined by commas. A screen reader hears the words as before. |
| `framed` | boolean |  | no | Draws one field's edge round the button and what is in end, such as a button that clears the choice and a busy mark. |
| `labelplace` | any | `above`, `inside`, `raised` | no | Where the label sits. Above is the default. Inside draws it on the button, as a text field's labelplace inside does: resting while nothing is chosen, in place of the placeholder, and raised onto the edge once there is a choice. Raised keeps it on the edge with nothing chosen too, beside the placeholder. |
| `arrowicon` | string (icon) |  | no | The icon drawn as the arrow on the button, by name from the brand's icon set, in place of the brand's down symbol. |
| `placeholdertone` | any | `muted` | no | The tone of the button's words and arrow while nothing is chosen. Left out, the placeholder is drawn as a choice is. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `boxwidth` cannot go with `maxwidth`. Both say how wide it is.
- `labelunseen` cannot go with `labelplace: inside` or `labelplace: raised`. A label inside is a drawn label, so one that is not drawn has no place to sit.
- `chips` needs `multiple`. One choice is the button's own words.
- `look` cannot go with `tone`. A field's own words colour is what is held readable on its fill.
- `look` cannot go with `placeholdertone`. A field's own words colour is what is held readable on its fill.
- `framed` cannot go with `look`. The frame draws the field's edge, so the button has none of its own.
- `chosen` needs `multiple`. A list of chosen values is kept only where several may be chosen.
- `multiple` cannot go with `value`. With several choices, give them in chosen.
- `tabtakes` cannot go with `multiple`. Tab leaves a list of several choices as it stands.
- `lettertakes` cannot go with `multiple`. With several choices a letter would tick options nobody sees.
- `reason` needs `disabled`. A reason is said only for a disabled control.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the list cannot be used. Needed with disabled. |
| `invalid` | plain | no | What is said when a required list has no choice. Left out, the browser's own words. |
| `label` | plain | yes | The name of the field, shown above it and said with it. Required, so the field always has a name. |
| `placeholder` | plain | yes | What the button says while nothing is chosen, such as "Pick a fruit". Required, so the button is never empty. |

**Slots:** `options`, `end`

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |
| `picks` | `values`: list of string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the list is shown. |
| `words` | string | `""` | The words of the chosen option, shown on the button. |
| `list` | list of string | `[]` | The words of each chosen option, for the chips. |

### load-more-list

A list that shows more when a person asks, with a button at its end and never by itself as they scroll. Focus goes to the first of the new ones, so nobody loses their place. The page owns the entries: it hears more, fetches the next ones and gives the longer list. Set more to false when there are no others, and the button goes.

- **Level:** block
- **Other names:** `load-more`, `incremental-list`, `append-list`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text), [list](blocks.md#list), [link](blocks.md#link), [button](blocks.md#button), [announce](blocks.md#announce)
- **Parts a use can set:** `name` ([text](blocks.md#text)), `more` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `name.motion`
- **Defined in:** `recipes/load-more-list/blocks/load-more-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `entries` | list of { key: string, label: string, to?: string } |  | yes | What is shown so far, each with a key, its words and, when it leads somewhere, its address. |
| `more` | boolean |  | yes | Whether there are more to ask for. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the list, such as "Orders". |
| `morelabel` | plain | yes | What the button says, such as "Show more orders". |
| `shownword` | plain | yes | Said after the number shown when it changes, such as "orders shown". |

**Events**

| Name | Carries |
|---|---|
| `more` | nothing |

### marked-code

A QR code with a picture in its middle, such as a mark. The code is drawn at the highest error correction, so it still reads with the picture over it. Put a link to the same address beside it. It is made of a layer, a qr-code and an image.

- **Level:** block
- **Other names:** `qr-code-with-logo`, `branded-qr-code`
- **Drawn by:** web
- **Made from:** [layer](blocks.md#layer), [qr-code](blocks.md#qr-code), [image](blocks.md#image)
- **Defined in:** `recipes/marked-code/blocks/marked-code.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | yes | What the code holds, such as an address. |
| `picture` | string (image) |  | yes | The registered picture in the middle. |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `picturewidth` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `ground` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the code is for. A screen reader hears it. |

### marquee-row

Short notices or names that go by in one line, round and round, once a person presses play. Still, they wrap and can all be read. It waits under the pointer and stops while focus is inside it. It is made of stacks, a row, texts, a button and the marquee behaviour.

- **Level:** block
- **Other names:** `ticker-row`, `news-ticker`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [stack](blocks.md#stack), [button](blocks.md#button), [row](blocks.md#row), [text](blocks.md#text)
- **Parts a use can set:** `play` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `play.chips`
- **Defined in:** `recipes/marquee-row/blocks/marquee-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `items` | list of { key: string, label: string } |  | yes | The items in order, each with a key and its words. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the section, such as "Latest". |
| `playlabel` | plain | yes | What the button says while they are still. |
| `pauselabel` | plain | yes | What it says while they move. |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `playing` | boolean | `false` | Whether they move. It starts off (WCAG 2.2.2). |

### media-strip

A row of pictures that scrolls sideways, several in view, with previous and next buttons that hide at each end. It rests at the start of a picture, a finger or a mouse can drag it, and a side fades while there is more that way. It is made of a scroll box, a row, buttons and the scroll-strip behaviour.

- **Level:** block
- **Other names:** `picture-strip`, `attachment-strip`, `multi-item-carousel`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [scroll-box](blocks.md#scroll-box), [row](blocks.md#row), [image](blocks.md#image), [button](blocks.md#button)
- **Parts a use can set:** `previous` ([button](blocks.md#button)), `next` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `previous.chips`
- **Defined in:** `recipes/media-strip/blocks/media-strip.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `pictures` | list of { key: string, picture: object } |  | yes | The pictures in order, each with a key. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the strip, such as "Attachments". |
| `previouslabel` | plain | yes | What the button back says. |
| `nextlabel` | plain | yes | What the button on says. |

### menu

A button that opens a list of actions, such as "Edit", "Duplicate" and "Delete". Each item is a button with its own action, the same as any button, drawn as a row of the list. It is for actions, not for going to pages (use links in a navigation) and not for picking a value (use a select). The Down arrow on the button opens it at the first item and the Up arrow at the last. Inside, the arrow keys, Home, End and typing a letter move between items, Escape closes it and puts focus back on the button, and Tab closes it and carries on. Pressing an item does its action and closes the menu. An item may be a checkbox, which ticks and keeps the menu open so several can be ticked, or radios with one name, such as a choice of language: picking one closes the menu, as any choice does, unless keepopen is true. Enter takes either, as Space does. A divider between items is a separator, and an option-group holds items under a name. A menu placed among the items is a submenu: give it side end, and the Right arrow on its button opens it beside the item, and the Left arrow or Escape puts it away and goes back. Words placed among its items, such as a group's label, are not items: the keyboard passes over them. It is made of a button, a card and a stack with the menu look, with the disclose, open-at-last, anchor-position, dismiss, hold-page, focus-restore, roving-focus, type-ahead and menu-role behaviours. To open it from a picture, such as an avatar that opens an account menu or a flag that opens a language menu, put the picture and this in a card and set trigger.cover: a press anywhere on the card opens it (the blocks guide has the card). Its button may take its own tap size, a step of the tap scale. Any setting of its button is set on the use as trigger.<setting> (in the long form, under reach): an icon alone is trigger.icon with trigger.iconalone, its words kept as its name, and another look is trigger.emphasis, trigger.size or trigger.outline. So two that differ only in the button's look are one composition, never a copy. While it is open the page behind does not scroll, as a shadcn/ui or MUI menu does, unless the brand sets --menu-hold-page to free: the list fits the window and scrolls inside itself when it is taller, and the page's scrollbar keeps its room so nothing shifts. The list may line up with the start, the middle or the end of its button, and stands the brand's --panel-offset from it.

- **Level:** block
- **Other names:** `action-menu`, `dropdown-menu`, `kebab-menu`, `avatar-menu`, `account-menu`, `user-menu`, `profile-menu`, `language-menu-with-flag`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [card](blocks.md#card), [stack](blocks.md#stack)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)), `list` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `trigger.chips`
- **Defined in:** `recipes/menu/blocks/menu.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `focuslist` | boolean |  | no | With true focus goes to the menu itself as it opens, and the arrows go to an item from there. |
| `field` | string |  | no | The name of the menu's button on the page, when it shows only a value, such as "Newest". A field-label with the same "for" must stand with it: a screen reader says the label and then the value. |
| `tap` | any | `compact`, `roomy` | no |  |
| `itempadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `panelwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `keepopen` | boolean |  | no | With true picking a radio keeps the menu open, so several choices can be made in a row, such as a sort and a view. Left out, a pick closes it. A checkbox always keeps it open. |
| `align` | any | `start`, `center`, `end` | no | Where the list lines up along its button: with its start, its middle or its end. The default is start. |
| `side` | any | `below`, `above`, `end` | no | Where the list opens. Below, under its button, as a menu does. Above, over it. End, beside its button, as a submenu placed among another menu's items does: the arrow toward the end opens it and the arrow toward the start puts it away. The default is below. |
| `badgecount` | number |  | no | A count shown on the button that opens it, as a button's badgecount. Give badgelabel with it. For a bell with a number on its corner, give trigger.icon and trigger.iconframe too. |
| `badgetone` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `hover` | boolean |  | no | With true a mouse that rests on the row of a submenu opens it. Press and the arrow keys work as before. |
| `openonfocus` | boolean |  | no | With true the list shows as soon as its button has keyboard focus. Focus stays on the button until an arrow key moves it in. |
| `ticks` | any | `box`, `bare` | no | How a checkbox or a radio among the items is drawn. Box is as anywhere else. Bare draws only the mark when it is ticked. The default is box. |
| `alignoffset` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `edgepadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `openonhover` | boolean |  | no | With true a mouse that rests on the menu's button also opens it. A press and the keyboard work as before. |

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
| `hover` | boolean |  | no | With true, and one menu open, a mouse over another menu's button carries the open menu to it. |
| `look` | any | `plain`, `bar` | no | How the bar is drawn. Plain is a row of menus. Bar holds them in one edge, as an editor's menu bar does. The default is plain. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the bar, such as "Editor". Required, because a page can hold more than one bar. |

**Slots:** `menus`

### moment-clock

The time left to a moment, or the time gone since one, written as a clock does and changed each second. Give until to count down, or since to count up. It says done when the moment comes. It is made of a stack, texts and the time-left behaviour.

- **Level:** block
- **Other names:** `count-up`, `deadline-clock`, `time-to-go`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text)
- **Defined in:** `recipes/moment-clock/blocks/moment-clock.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `until` | string |  | no | The moment to count down to, such as 2026-12-31T23:59:00Z. |
| `since` | string |  | no | The moment to count up from. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `since` cannot go with `until`. It counts one way.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the time is, such as "Sale ends in". |

**Events**

| Name | Carries |
|---|---|
| `done` | nothing |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `left` | number | `0` | How many seconds are left. |
| `passed` | number | `0` | How many seconds have gone. |

### nav-disclosure

A button in a site's navigation that shows a panel of links under it, such as "Getting started" opening its pages. It is for going to pages, not for actions: the button says whether its panel is open and the links stay links in a list, with no menu roles, so a screen reader reads them as the navigation they are. Enter or Space opens and closes it; Tab moves through the links, and the Up and Down arrows, Home and End move between them too; Escape, or a press outside, closes it and puts focus back on the button. Give it link blocks, and place it among a navigation's links. Use menu for a list of actions. It is made of a button, a card and a list, with the disclose, anchor-position, dismiss, focus-restore and roving-focus behaviours. To draw a line under the open button, put slide-mark with look line on the row that holds these. Where the row holds the current page's link too, give it marks open, so the line goes to the open button and not to that link.

- **Level:** block
- **Other names:** `navigation-menu`, `nav-dropdown`, `mega-menu`, `link-panel`, `flyout-links`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [card](blocks.md#card), [list](blocks.md#list)
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.chips`
- **Defined in:** `recipes/nav-disclosure/blocks/nav-disclosure.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tap` | any | `compact`, `roomy` | no |  |
| `group` | string |  | no | A name the buttons of one navigation share, such as site-menu. A panel then stays open while keyboard focus is on another button of the navigation, so Shift with Tab goes back into it, and one panel is open at a time. |
| `openonhover` | boolean |  | no | With true a mouse that rests on its button also opens the panel, and resting on the next button moves to that one. A press and the keyboard work as before. |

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

### option-list

A list of options that stands on the page, under its name, to pick one or, with multiple, several. It opens scrolled to the chosen one. The arrow keys, Home, End, Page Up, Page Down and typing a letter move, Enter, Space or a press picks, and Tab goes to the chosen one. A screen reader hears a list box, its name and whether it takes several. It raises change with the option pressed and picks with every chosen value. Give it option blocks, or option-group blocks holding them, with a text first in a group as its title. It is made of a text and a stack with the options look, with the pick-option, roving-focus and type-ahead behaviours. Use listbox-select for a list behind a button.

- **Level:** block
- **Other names:** `standing-list`, `list-box`, `multi-select-list`, `time-column`, `column-of-hours`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text)
- **Parts a use can set:** `name` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `name.motion`
- **Defined in:** `recipes/option-list/blocks/option-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | no | The value of the chosen option. |
| `multiple` | boolean |  | no | Any number of options may be chosen. |
| `chosen` | list of string |  | no |  |
| `chosenat` | string | `top`, `middle` | no | Where the chosen option stands as the list opens, where it scrolls. In the middle, unless said. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `chosen` needs `multiple`. A list of chosen values is kept only where several may be chosen.
- `multiple` cannot go with `value`. With several choices, give them in chosen.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The name of the list, shown above it and said with it. |

**Slots:** `options`

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |
| `picks` | `values`: list of string |

### page-contents

The parts of a long page as a list of links, such as beside an article or a guide. The link of the part being read is marked as the page scrolls. Give each entry the anchor of its region, written as "#name", and its words.

- **Level:** block
- **Other names:** `table-of-contents`, `on-this-page`, `scroll-spy`, `toc`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [stack](blocks.md#stack), [link](blocks.md#link)
- **Defined in:** `recipes/page-contents/blocks/page-contents.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `entries` | list of { to: string, label: string } |  | yes | The parts, in page order: the anchor of each region as "#name", and its words. |
| `line` | any | `top`, `third`, `middle` | no | How far down the window a part's start must come to be marked as the one being read. The default is third. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the list, such as "On this page". |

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
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `pageframe` | boolean |  | no | Gives every page an edge in the line colour, as a row of outlined pages. |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `itempadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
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
| `siblings` | integer |  | no | How many pages are drawn each side of the one shown, from 0 to 10. Given this or boundaries, run is not used. |
| `boundaries` | integer |  | no | How many pages are drawn at each end, from 0 to 10. Left out with siblings given, 1. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `pageframe` | boolean |  | no | Gives every page an edge in the line colour, as a row of outlined pages. |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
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

### pagination-every

Every page number written out, with previous and next, for a list with few enough pages that none need leaving out (up to 500). It wraps onto more lines as the row fills. It is pagination-pages with no gaps.

- **Level:** block
- **Other names:** `every-page-number`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [list](blocks.md#list), [link](blocks.md#link)
- **Defined in:** `recipes/pagination/blocks/pagination-every.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `count` | number |  | yes | How many pages there are. |
| `current` | number |  | yes | The page being shown, counted from 1. That link is marked as the current page. |
| `to` | string (path) |  | yes | The path of a page on this site with its number put after it, such as /list?page=. It must start with one /; anything else (a script, another site) is refused by the check and draws no links. |
| `arrows` | any | `words`, `icon-only`, `icon-only-narrow` | no | What previous and next show. With icon-only only their symbols are seen, and with icon-only-narrow only below the small screen size; their words are still required and a screen reader still reads them. Words is the default. |
| `settled` | boolean |  | no | False while count may still answer an older question, as while the next page of a list loads. Left out, true. A current past the count raises past only while it is true. |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Pages". Required, because a page can hold more than one navigation. |
| `previous` | plain | yes | What the link to the page before says, such as "Previous". |
| `next` | plain | yes | What the link to the page after says, such as "Next". |

**Events**

| Name | Carries |
|---|---|
| `past` | `page`: integer |

### pagination-every-button

Every page number written out, with previous and next, for a list with few enough pages that none need leaving out (up to 500). It wraps onto more lines as the row fills. It is pagination-buttons with no gaps.

- **Level:** block
- **Other names:** `every-page-number-buttons`
- **Drawn by:** web
- **Made from:** [region](blocks.md#region), [list](blocks.md#list), [button](blocks.md#button)
- **Defined in:** `recipes/pagination/blocks/pagination-every-button.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `count` | number |  | yes | How many pages there are. |
| `current` | number |  | yes | The page being shown, counted from 1. That button is marked as the current page. |
| `arrows` | any | `words`, `icon-only`, `icon-only-narrow` | no | What previous and next show. With icon-only only their symbols are seen, and with icon-only-narrow only below the small screen size; their words are still required and a screen reader still reads them. Words is the default. |
| `settled` | boolean |  | no | False while count may still answer an older question, as while the next page of a list loads. Left out, true. A current past the count raises past only while it is true. |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Pages". Required, because a page can hold more than one navigation. |
| `previous` | plain | yes | What the link to the page before says, such as "Previous". |
| `next` | plain | yes | What the link to the page after says, such as "Next". |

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
| `siblings` | integer |  | no | How many pages are drawn each side of the one shown, from 0 to 10. Given this or boundaries, run is not used. |
| `boundaries` | integer |  | no | How many pages are drawn at each end, from 0 to 10. Left out with siblings given, 1. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `pageframe` | boolean |  | no | Gives every page an edge in the line colour, as a row of outlined pages. |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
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

### part-export

A part with buttons that print it, save its drawing as a picture and save its rows as a CSV file. It is made of stacks, buttons and the print-part and save-file behaviours.

- **Level:** block
- **Other names:** `export-toolbar`, `print-and-export`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button)
- **Parts a use can set:** `part` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `part.react`
- **Defined in:** `recipes/part-export/blocks/part-export.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rows` | list of object |  | no | The rows written to the CSV file. |
| `filename` | string |  | yes | The name of each file, without its ending. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `printlabel` | plain | yes | What the print button says. |
| `picturelabel` | plain | yes | What the button that saves a picture says. |
| `rowslabel` | plain | yes | What the button that saves the rows says. |

**Slots:** `body`

**Events**

| Name | Carries |
|---|---|
| `saved` | nothing |
| `failed` | nothing |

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

### pivot-row

The cells of one row of a pivot table: its name, as a button that opens and closes the rows under it where there are some, and one number for each column. The pivot table draws it.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [text](blocks.md#text)
- **Defined in:** `recipes/pivot-table/blocks/pivot-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `row` | { label: string, branch: boolean, cells: list of object } |  | yes | One row as the pivot helper gives it. |

### pivot-table

Records added up in a table: a row for each group of the row fields, as a tree that opens and closes, and a column for each group of the column fields and each value, under heads worked out from the records. The row fields, column fields and values can be a page's choice, such as from a board of fields.

- **Level:** block
- **Other names:** `pivot`, `cross-tab`, `data-pivot`
- **Drawn by:** web
- **Made from:** [table](blocks.md#table), [text](blocks.md#text), [pivot-row](#pivot-row)
- **Defined in:** `recipes/pivot-table/blocks/pivot-table.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `records` | list of object |  | yes | The records, one for each thing counted, such as a sale. |
| `rows` | list of string |  | yes | The fields the rows are grouped by, up to six, the outermost first. |
| `across` | list of string |  | no | The fields whose values are the columns, up to two, the top one first. |
| `values` | list of { field: string, is?: string, label: string } |  | yes | The numbers worked out, up to four: the field, how it is put together (sum, count, average, least or most) and the words over its column. |
| `total` | boolean |  | no | Adds a column for each value across every column group. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | Says what the table shows. It names the table. |
| `rowlabel` | plain | yes | The head of the column of row names. |
| `totallabel` | plain | no | What goes before the words of a total column, such as "All". |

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
- **Parts a use can set:** `trigger` ([button](blocks.md#button)), `panel` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.chips`
- **Defined in:** `recipes/popover/blocks/popover.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `buttontap` | any | `compact`, `roomy` | no |  |
| `shown` | boolean |  | no | Whether the panel is shown, when the page holds it: set it again on openchange. Left out, the popover holds it. |
| `panelwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `pointed` | boolean |  | no | With true it draws a small arrow that points at what it is about. |
| `atpointer` | boolean |  | no | With true it opens beside where the mouse or finger was. Opened by a key it sits beside its button. |
| `align` | any | `start`, `center`, `end` | no | Where the panel lines up along its button: with its start, its middle or its end. The default is start. |
| `arrow` | any | `show`, `none` | no | Whether the button draws the small arrow after its words. Show is the default. |
| `badgecount` | number |  | no | A count shown on the button that opens it, as a button's badgecount. Give badgelabel with it. For a bell with a number on its corner, give trigger.icon and trigger.iconframe too. |
| `badgetone` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `alignoffset` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `edgepadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `side` | any | `below`, `above`, `start`, `end` | no | The side of its button the panel opens on first. The default is below. |
| `openonhover` | boolean |  | no | With true a mouse that rests on its button also opens it. A press and the keyboard work as before. |
| `openonfocus` | boolean |  | no | With true keyboard focus on its button also opens it, and focus stays on the button. |
| `group` | string |  | no | A name the popovers of one set share, such as tools. A panel then stays open while keyboard focus is on another button of the set, so Shift with Tab goes back into it, and one panel of the set is open at a time. |
| `closeonpick` | boolean |  | no | With true picking a radio or an option in the panel closes it, by a press, Enter or Space. |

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

**Events**

| Name | Carries |
|---|---|
| `openchange` | `open`: boolean |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the panel is shown. |

### popup-offer

A window that opens by itself, once: after a time, once the page is scrolled a way, or when the mouse leaves the page, such as an offer or a sign-up. It has a title, a close button and a body. Escape, its close button and a press outside close it, and focus goes back where it was. It is shown once to a reader, then not again for days, never while a person types in a field and never over something already open. Say when: after, scrolled or leaving. Use a dialog for a window a person opens. It is made of an overlay with the open-by-itself, dismiss and trap-focus behaviours.

- **Level:** block
- **Other names:** `exit-popup`, `newsletter-popup`, `promo-window`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [heading](blocks.md#heading), [button](blocks.md#button), [stack](blocks.md#stack)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)). Write `<handle>.<setting>` on the use, such as `window.place`
- **Defined in:** `recipes/popup-offer/blocks/popup-offer.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `after` | any | `short`, `long` | no | Opens after a time on the page: the brand's short or long wait. |
| `scrolled` | any | `quarter`, `half`, `most` | no | Opens once the page is scrolled this far down. |
| `leaving` | boolean |  | no | Opens when the mouse leaves the page at its top. |
| `days` | number |  | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The heading, which is also the name a screen reader gives the window. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`

**Not a copy of**

- [dialog](#dialog): A dialog opens when a person asks for it. This one opens by itself, so it keeps the rules for that.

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

### range-slider

Two sliders for the two ends of a range, such as a lowest and a highest price. Neither can pass the other. Each has its own label and is moved by a drag, a press on its line or the arrow keys, and the two numbers are shown as they move. It raises change with both.

- **Level:** block
- **Other names:** `price-range`, `min-max-slider`, `two-thumb-slider`
- **Drawn by:** web
- **Made from:** [field-group](blocks.md#field-group), [stack](blocks.md#stack), [text](blocks.md#text), [field-label](blocks.md#field-label), [slider](blocks.md#slider)
- **Parts a use can set:** `from` ([slider](blocks.md#slider)), `to` ([slider](blocks.md#slider)). Write `<handle>.<setting>` on the use, such as `from.tone`
- **Defined in:** `recipes/range-slider/blocks/range-slider.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `lowname` | string |  | yes | The name the lower number is sent under. |
| `highname` | string |  | yes | The name the higher number is sent under. |
| `low` | number |  | yes | The lower number it starts with. |
| `high` | number |  | yes | The higher number it starts with. |
| `min` | number |  | yes | The smallest number. |
| `max` | number |  | yes | The largest number. |
| `step` | number |  | no | How far one press of an arrow key moves. Left out, 1. |
| `apart` | number |  | no | How far apart the two stay. Left out, 0. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the pair, such as "Price". |
| `lowlabel` | plain | yes | Names the lower end, such as "Lowest". |
| `highlabel` | plain | yes | Names the higher end, such as "Highest". |
| `toword` | plain | yes | The word between the two numbers, such as "to". |
| `unit` | plain | no | What the numbers count, such as "euros". Left out, the numbers stand alone. |

**Events**

| Name | Carries |
|---|---|
| `change` | `low`: number, `high`: number |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `lowest` | number | `0` | The lower number now. |
| `highest` | number | `0` | The higher number now. |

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
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |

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

### resizable-head

The head of a table column a person can size: its words, a button that makes it narrower, a handle that is dragged or moved with the arrow keys, a button that makes it wider, and one that gives it back the table's own width. Place it in a table's headers. It raises resize with the column's share of the table, out of 100, and 0 for the table's own.

- **Level:** block
- **Other names:** `resizable-column`, `column-resizer`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [text](blocks.md#text), [button](blocks.md#button)
- **Defined in:** `recipes/resizable-head/blocks/resizable-head.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The words at the head of the column. |
| `handlelabel` | plain | yes | What a screen reader calls the handle, such as "Width of Name". |
| `narrowerlabel` | plain | yes | Such as "Narrower Name". |
| `widerlabel` | plain | yes | Such as "Wider Name". |
| `resetlabel` | plain | yes | Such as "Reset the width of Name". |

**Events**

| Name | Carries |
|---|---|
| `resize` | `size`: number |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `size` | number | `0` | The column's share of the table, or 0 for the table's own width. |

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

### screen-colour

A button that picks any colour on the screen with the browser's own eye dropper, and raises it as pick. A browser with no eye dropper shows no button, so keep a typed field or a colour area beside it.

- **Level:** block
- **Other names:** `eye-dropper-button`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button)
- **Defined in:** `recipes/screen-colour/blocks/screen-colour.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button says, such as "Pick from screen". |

**Events**

| Name | Carries |
|---|---|
| `pick` | `value`: string |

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
| `itempadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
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
- **Parts a use can set:** `choice` ([select](blocks.md#select)). Write `<handle>.<setting>` on the use, such as `choice.labeltone`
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

### share-bar

A link a person can copy or share. It shows the address, a button that copies it, and a button that opens the device's own way to share. What came of it is shown and read out.

- **Level:** block
- **Other names:** `copy-link`, `share-link-row`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [text-field](blocks.md#text-field), [button](blocks.md#button), [text](blocks.md#text), [announce](blocks.md#announce)
- **Parts a use can set:** `said` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `said.motion`
- **Defined in:** `recipes/share-bar/blocks/share-bar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name of the field that shows the address. |
| `to` | string |  | yes | The whole address, starting https://. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the address, such as "Link to this list". |
| `title` | plain | yes | What the link is called where it is shared. |
| `copylabel` | plain | yes | What the copy button says, such as "Copy". |
| `sharelabel` | plain | yes | What the share button says, such as "Share". |
| `copied` | plain | yes | Said once it is copied, such as "Link copied". |
| `failed` | plain | yes | Said when it is not, such as "Not copied. Select the link and copy it.". |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `said` | string | `""` | What came of the last press: copied, failed or nothing yet. |

### show-more

A button that shows and hides a few more words beside it, made of atoms and the disclose behaviour. The page owns whether they are shown.

- **Level:** block
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button), [text](blocks.md#text)
- **Parts a use can set:** `more` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `more.motion`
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

### show-password

A field for a password with a button that shows and hides what is typed. It starts hidden. Say whether it is a new password or the current one, so a password manager helps. The field takes another kind and keeps what is typed, and with hold-focus a press on the button by pointer leaves the caret where it was. It hides again when the form it stands in is sent or reset.

- **Level:** block
- **Other names:** `password-input`, `reveal-password`, `password-toggle`
- **Drawn by:** web
- **Made from:** [text-field](blocks.md#text-field), [toggle-button](blocks.md#toggle-button)
- **Parts a use can set:** `field` ([text-field](blocks.md#text-field)). Write `<handle>.<setting>` on the use, such as `field.labeltone`
- **Defined in:** `recipes/show-password/blocks/show-password.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the password is sent under. |
| `field` | string |  | no | The name of the field on the page, for a field-hint or a field-error. |
| `autocomplete` | any | `new-password`, `current-password` | yes | Which password it is. |
| `minlength` | number |  | no | The fewest characters it takes. |
| `required` | boolean |  | no | It must be filled in before the form is sent. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field, such as "Password". |
| `showlabel` | plain | yes | What the button says, such as "Show password". It is pressed while the password is shown. |
| `invalid` | plain | no | What is said when it is not right, such as "At least 12 characters". |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `shown` | boolean | `false` | Whether the password can be read. |

### sidebar

A navigation down the side of a page, with its links in groups that have headings, and the page being shown marked. A button folds it away. Give it sidebar-group blocks, each with its heading and its links. It starts open on a wide screen and folded on a narrow one, or as collapsed says, then follows the person; Escape in it folds it and puts focus back on the button. Its fold button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links the page puts in it. With narrow sheet, below the foldbelow step it is not in the page: its button opens the same groups over the page as a sheet with a scrim, which holds the keyboard and which Escape, a press outside or its close button closes. Its side, width and surface may be set for one use.

- **Level:** block
- **Other names:** `side-nav`, `side-navigation`, `nav-rail`, `left-nav`
- **Drawn by:** web
- **Made from:** [button](blocks.md#button), [stack](blocks.md#stack), [region](blocks.md#region)
- **Parts a use can set:** `opener` ([button](blocks.md#button)), `column` ([stack](blocks.md#stack)), `toggle` ([button](blocks.md#button)), `nav` ([region](blocks.md#region)). Write `<handle>.<setting>` on the use, such as `opener.chips`
- **Defined in:** `recipes/sidebar/blocks/sidebar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `collapse` | any | `hide`, `rail` | no | What is left when it is folded. With hide, only the button. With rail, a narrow strip with a line beside it. The default is hide. |
| `collapsed` | boolean |  | no | Whether it starts folded. Left out, it starts open on a wide screen and folded on a narrow one. After that, the person decides. |
| `toggletap` | any | `compact`, `roomy` | no |  |
| `foldbelow` | any | `sm`, `md`, `lg`, `xl`, `2xl` | no | The screen step under which it starts folded, when collapsed is left out. The default is md. |
| `narrow` | any | `fold`, `sheet` | no | What it does below the foldbelow step. With fold it starts folded where it stands. With sheet it leaves the page and opens over it as a sheet. The default is fold. |
| `side` | any | `start`, `end` | no | Which side of the page it is on. At the end its line is on its start edge and its sheet comes from that side. The default is start. |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `surface` | any | `page`, `raised`, `overlay`, `inverse` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Section". Required, because a page can hold more than one navigation. |
| `togglelabel` | plain | yes | What a screen reader says for the button that folds and opens the sidebar, such as "Menu". |
| `closelabel` | plain | no | What a screen reader says for the sheet's close button, such as "Close menu". Left out, the togglelabel. |

**Slots:** `groups`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `true` | Whether the navigation shows. The sidebar's own: it starts by collapsed or the screen, then the person's button changes it. |
| `narrowed` | boolean | `false` | Whether the screen is under the foldbelow step, so that with narrow sheet the groups are drawn in the sheet and not in the column. |
| `sheet` | boolean | `false` | Whether the sheet is over the page. |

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

### snap-sheet

A sheet from the bottom of the screen that rests at three heights: a third, more than half and nearly all of it. Its handle is dragged or moved with the Up and Down keys, and a button on each side does the same with a press. Open it with { "open": "<handle>" }.

- **Level:** block
- **Other names:** `snap-points`, `bottom-sheet`
- **Drawn by:** web
- **Made from:** [overlay](blocks.md#overlay), [row](blocks.md#row), [heading](blocks.md#heading), [button](blocks.md#button), [stack](blocks.md#stack)
- **Parts a use can set:** `window` ([overlay](blocks.md#overlay)), `title` ([heading](blocks.md#heading)). Write `<handle>.<setting>` on the use, such as `window.place`
- **Defined in:** `recipes/snap-sheet/blocks/snap-sheet.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The sheet's heading, which is also its name. |
| `sizelabel` | plain | yes | What a screen reader calls the handle, such as "Height of the sheet". |
| `lesslabel` | plain | yes | What the button that makes it shorter says. |
| `morelabel` | plain | yes | What the button that makes it taller says. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `size` | number | `60` | How tall it is, out of 100 of the screen. |

### sortable-list

A list a person can put in order. Give it its entries, each with a key and its words. Every item has move up and move down buttons, Alt with the Up and Down keys moves the item that has focus, and dragging an item is a third way, never the only one. A move button at an end stays in its place but is out of reach, and focus stays on the button used after its item moves. A spoken update says where the item went, such as "Position 2 of 5", from the page's own words. It raises reorder with the item's key, where it came from and went to, counted from 1, and the keys in the new order. A page that gives order owns the order and sets it from reorder; left out, the list keeps its own. Its move buttons are drawn at the compact tap size, or at movetap, a step of the tap scale. A list made of atoms and the reorder behaviour.

- **Level:** block
- **Other names:** `reorderable-list`, `drag-list`, `sortable`, `drag-and-drop-list`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text), [list](blocks.md#list), [row](blocks.md#row), [button](blocks.md#button), [announce](blocks.md#announce)
- **Parts a use can set:** `name` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `name.motion`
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

### split-view

Two parts side by side with a handle between them that shares the width, such as a list and the thing picked in it. The handle is dragged, or moved with the arrow keys, Home and End, and a button on each side of it does the same with a press. On a narrow place the two stand one under the other and the handle is gone. It raises resize with the share of the first part, out of 100.

- **Level:** block
- **Other names:** `splitter`, `resizable-panels`, `split-pane`, `two-panes`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [stack](blocks.md#stack), [button](blocks.md#button)
- **Parts a use can set:** `start` ([stack](blocks.md#stack)), `bar` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `start.react`
- **Defined in:** `recipes/split-view/blocks/split-view.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `collapsible` | boolean |  | no | With true a part can be folded away: by Enter on its handle where no reset size is given, or by a drag past half its smallest size. |
| `start` | number |  | no | The starting size, out of 100. Left out, 50. |
| `least` | number |  | no | The smallest a sized part may be, out of 100. Left out, 20. |
| `most` | number |  | no | The largest a sized part may be, out of 100. Left out, 80. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the handle, such as "Width of the list". |
| `narrowerlabel` | plain | yes | What the button that makes the first part narrower says, such as "Narrower list". |
| `widerlabel` | plain | yes | What the button that makes the first part wider says, such as "Wider list". |

**Slots:** `start`, `end`

**Events**

| Name | Carries |
|---|---|
| `resize` | `size`: number |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `size` | number | `0` | The share of the width the first part takes, out of 100. 0 until a person sizes it, and then what the use gives is used. |

### stacked-panes

Three parts one above another with a handle between each pair, such as a preview over a log. Each handle sets the height of the part above it, as a share of the window, by drag or by the Up and Down keys, between limits, and a button on each side does the same. One button, or Enter on a handle, gives the parts their starting heights.

- **Level:** block
- **Other names:** `vertical-splitter`, `stacked-splitter`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button)
- **Parts a use can set:** `first` ([stack](blocks.md#stack)), `firstbar` ([row](blocks.md#row)), `second` ([stack](blocks.md#stack)), `secondbar` ([row](blocks.md#row)). Write `<handle>.<setting>` on the use, such as `first.react`
- **Defined in:** `recipes/stacked-panes/blocks/stacked-panes.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `firststart` | number |  | no | The starting size of the first part, out of 100. Left out, 30. |
| `secondstart` | number |  | no | The starting size of the second part, out of 100. Left out, 30. |
| `least` | number |  | no | The smallest a sized part may be, out of 100. Left out, 15. |
| `most` | number |  | no | The largest a sized part may be, out of 100. Left out, 70. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `firstlabel` | plain | yes | What a screen reader calls the handle after the first part, such as "Size of the list". |
| `firstlesslabel` | plain | yes | What the button that makes the first part smaller says. |
| `firstmorelabel` | plain | yes | What the button that makes the first part larger says. |
| `secondlabel` | plain | yes | What a screen reader calls the handle after the second part, such as "Size of the list". |
| `secondlesslabel` | plain | yes | What the button that makes the second part smaller says. |
| `secondmorelabel` | plain | yes | What the button that makes the second part larger says. |
| `resetlabel` | plain | yes | What the button that gives every part its starting size says, such as "Reset sizes". |

**Slots:** `first`, `second`, `third`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `first` | number | `0` | The first part's size, out of 100. 0 until a person sizes it, and then what the use gives is used. |
| `second` | number | `0` | The second part's size, out of 100. 0 until a person sizes it, and then what the use gives is used. |

**Not a copy of**

- [resizable-head](#resizable-head): It stacks parts of a page and sizes their heights. The other is the head of one table column.

### stage

A part a person can show over the whole screen and keep lit, such as a recipe followed while cooking, a talk or a ticket shown at a door. One button shows it over the whole screen and puts it back, and one keeps the screen from going dark. Where the device cannot show it larger, that button is not there, and where it will not stay lit, that button turns itself off again.

- **Level:** block
- **Other names:** `fullscreen-panel`, `presentation`, `cook-mode`, `keep-screen-on`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button), [toggle-button](blocks.md#toggle-button)
- **Parts a use can set:** `stage` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `stage.react`
- **Defined in:** `recipes/stage/blocks/stage.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `fulllabel` | plain | yes | What the button says before, such as "Full screen". |
| `smalllabel` | plain | yes | What it says while the part is over the whole screen, such as "Leave full screen". |
| `awakelabel` | plain | yes | What the button that keeps the screen lit says, such as "Keep screen on". |

**Slots:** `body`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `full` | boolean | `false` | Whether the part is over the whole screen. |
| `lit` | boolean | `false` | Whether the screen is kept on. |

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
| `stepmarker` | any | `number`, `dot` | no | What stands before each step's words: its number in a ring, the default, or a small dot, as steps in a line of text. |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `labelplace` | any | `beside`, `below` | no | Where each step's words sit. Below puts the number above its words. The default is beside. |
| `equal` | boolean |  | no | The steps share the width of their place, and the line between two takes what their words leave, as a linear stepper has it. |
| `overflow` | any | `wrap`, `scroll` | no | What happens when the steps do not fit on one line. The default is wrap. |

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
| `upright` | boolean |  | no | Stands the tabs one under another. The up and down arrows then move between them, and a screen reader is told the set is vertical. |
| `look` | any | `tabs`, `pills`, `track`, `cards`, `outline` | no | How the tabs are drawn, a look of the row. Left out, the tabs are quiet buttons. |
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
- **Parts a use can set:** `name` ([text](blocks.md#text)), `panel` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `name.motion`
- **Defined in:** `recipes/tabs/blocks/tabs.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `pressonly` | boolean |  | no | With true the arrow keys only move focus, and a tab is chosen with a press, Enter or Space, for panels that are slow to show. Left out, moving to a tab chooses it. |
| `tabs` | list of { key: string, label: string, disabled?: boolean, done?: boolean } |  | yes | The tabs, in order, each with a key and the words on it, and where wanted disabled to switch it off, with the reason text saying why, and done to show the check. The blocks placed in panels with a tab's key are its panel. |
| `selected` | string |  | no | The key of the chosen tab. Given, the page owns it and sets it from change. Left out, the tabs keep their own choice, starting at the first. |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `tabweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `chosenweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `barthickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `railthickness` | any | `none`, `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `look` | any | `underline`, `pill`, `track`, `cards`, `steps` | no | How the row of tabs is drawn. Underline sits the tabs on a thin rule and marks the chosen one with a bar in the action colour; a brand that fills its chosen tab keeps this look unfilled with --tab-underline-surface and --tab-underline-text. Pill fills the chosen one with the brand's highlight surface. Track sits all the tabs in one muted rounded track and lifts the chosen one onto the surface. Cards stands each tab as a card on a rule across the whole width, the chosen one edged and open below; a brand edges and fills the others with --tab-frame-line and --tab-frame-surface. Steps draws each tab as a step of a task, its number in a ring over its words and a line to the next, a done one showing the check. In each the chosen tab never rests on colour alone. The default is underline. |
| `labels` | any | `plain`, `numbered` | no | With numbered, each tab shows its place, 01, 02, 03, before its words, in the muted colour or the numbertone step. The number is part of the tab's name, so a screen reader says what is shown. The default is plain. |
| `numbertone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `numbergap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters on the tabs are drawn. Without it the tabs take the brand's button case. The words stay as written for a screen reader. |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `tabpadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `overflow` | any | `wrap`, `scroll` | no | What the row does when the tabs do not fit on one line, as on a phone. Wrap puts them on a second line. Scroll keeps them on one line that scrolls sideways; the chosen tab is always brought into view, and the keys still move between them. The default is wrap. |
| `tap` | any | `compact`, `roomy` | no |  |
| `itempadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `barside` | any | `start`, `end` | no | With the underline look, the side of the chosen tab its bar and the rail stand on. Start stands them above a row of tabs, an inverted row. |
| `panelgap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `barside` cannot go with `look: pill` or `look: track` or `look: cards` or `look: steps`. Only the underline look has a bar and a rail to move.
- `barthickness` cannot go with `look: pill` or `look: track` or `look: cards` or `look: steps`. Only the underline look has a bar under the chosen tab.
- `railthickness` cannot go with `look: pill` or `look: track` or `look: cards` or `look: steps`. Only the underline look has a rail under the tabs.
- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `numbertone` needs `labels: numbered`. The number tone colours the numbers before the tabs' words, and only numbered tabs show numbers.
- `numbergap` needs `labels: numbered`. The number gap is the room after each tab's number, and only numbered tabs show numbers.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the row of tabs, such as "Plan details". Required, because a page can hold more than one set of tabs. |
| `reason` | plain | no | Why a disabled tab cannot be chosen yet, such as "Finish the step before it first". |
| `done` | plain | no | What a screen reader says after the words of a done tab, such as "Done". |

**Slots:** `panels`

**Events**

| Name | Carries |
|---|---|
| `change` | `selected`: number, `key`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `chosen` | string | `""` | The tab a person chose, read only while the page gives no selected (0057). |

### tag-field

A field that gathers several short entries, such as tags, names or addresses. Enter or a comma adds what is typed, and a paste of several adds each. Each entry is a tag with a button that takes it away, and Delete or Backspace on that button does the same. Backspace in the empty field goes to the last entry. An entry already there is not added twice. It raises change with every entry. A page that gives tags owns the list and sets it from add and drop; left out, the field keeps its own.

- **Level:** block
- **Other names:** `tags-input`, `chips-input`, `token-field`, `multi-value-field`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text-field](blocks.md#text-field), [field-hint](blocks.md#field-hint), [row](blocks.md#row), [tag](blocks.md#tag), [button](blocks.md#button), [announce](blocks.md#announce)
- **Parts a use can set:** `tags` ([row](blocks.md#row)). Write `<handle>.<setting>` on the use, such as `tags.react`
- **Defined in:** `recipes/tag-field/blocks/tag-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. |
| `name` | string |  | yes | The name of the box the next entry is typed in. |
| `tags` | list of string |  | no | Every entry, in the order shown. Given, the page owns them and sets them from add and drop. Left out, the field keeps its own, starting with none. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field, such as "Tags". |
| `hint` | plain | yes | How to add an entry, such as "Press Enter after each one". |
| `placeholder` | plain | no | An example, shown while the field is empty. |
| `removelabel` | plain | yes | What the button of an entry says before the entry's words, such as "Remove". |
| `removed` | plain | yes | Said when an entry is taken away, before its words, such as "Removed". |

**Events**

| Name | Carries |
|---|---|
| `add` | `entries`: list of string |
| `drop` | `tag`: string |
| `change` | `tags`: list of string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `own` | list of string | `[]` | The entries, read only while the page gives no tags. |
| `said` | string | `""` | The spoken words after an entry is taken away. |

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

### three-panes

Three parts side by side with a handle between each pair, such as folders, a list and the thing picked. Each handle sizes the part before it, by drag or by keys, between limits, and a button on each side does the same. One button, or Enter on a handle, gives the parts their starting sizes. On a narrow place they stand one under the other.

- **Level:** block
- **Other names:** `three-column-splitter`, `multi-pane`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [stack](blocks.md#stack), [button](blocks.md#button)
- **Parts a use can set:** `first` ([stack](blocks.md#stack)), `firstbar` ([stack](blocks.md#stack)), `second` ([stack](blocks.md#stack)), `secondbar` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `first.react`
- **Defined in:** `recipes/three-panes/blocks/three-panes.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `collapsible` | boolean |  | no | With true a part can be folded away: by Enter on its handle where no reset size is given, or by a drag past half its smallest size. |
| `firststart` | number |  | no | The starting size of the first part, out of 100. Left out, 30. |
| `secondstart` | number |  | no | The starting size of the second part, out of 100. Left out, 30. |
| `least` | number |  | no | The smallest a sized part may be, out of 100. Left out, 15. |
| `most` | number |  | no | The largest a sized part may be, out of 100. Left out, 40. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `firstlabel` | plain | yes | What a screen reader calls the handle after the first part, such as "Size of the list". |
| `firstlesslabel` | plain | yes | What the button that makes the first part smaller says. |
| `firstmorelabel` | plain | yes | What the button that makes the first part larger says. |
| `secondlabel` | plain | yes | What a screen reader calls the handle after the second part, such as "Size of the list". |
| `secondlesslabel` | plain | yes | What the button that makes the second part smaller says. |
| `secondmorelabel` | plain | yes | What the button that makes the second part larger says. |
| `resetlabel` | plain | yes | What the button that gives every part its starting size says, such as "Reset sizes". |

**Slots:** `first`, `second`, `third`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `first` | number | `0` | The first part's size, out of 100. 0 until a person sizes it, and then what the use gives is used. |
| `second` | number | `0` | The second part's size, out of 100. 0 until a person sizes it, and then what the use gives is used. |

### time-limit

A time that runs out, such as a seat held while a person pays. Nothing is shown until a little before the end. Then a card says how long is left and offers more time with one press. A screen reader hears it once, not each second. It raises more when time is asked for, and done when it has run out, for the page to act on. The backend keeps the real time.

- **Level:** block
- **Other names:** `session-timeout`, `countdown`, `held-seat-timer`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [card](blocks.md#card), [row](blocks.md#row), [text](blocks.md#text), [button](blocks.md#button), [announce](blocks.md#announce)
- **Defined in:** `recipes/time-limit/blocks/time-limit.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `active` | boolean |  | yes | Whether the time runs. |
| `seconds` | number |  | yes | How many seconds there are, from now or from the last press for more. |
| `warn` | number |  | no | How many seconds before the end the card is shown. Never under 20, so there is time to press. Left out, 60. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | What is about to end, such as "Your seats are held a little longer". |
| `leftword` | plain | yes | Said after the number of seconds, such as "seconds left". |
| `morelabel` | plain | yes | What the button says, such as "I need more time". |

**Events**

| Name | Carries |
|---|---|
| `more` | nothing |
| `done` | nothing |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `left` | number | `0` | How many seconds are left. |
| `warned` | boolean | `false` | Whether the card is shown. |
| `round` | number | `0` | Goes up by one each time more time is asked for. |

### timed-notice

A notice that goes by itself after a time, with a bar that runs down and a button that pauses it. The time is the brand's --notice-time, and stay gives it longer or keeps it until it is closed. It waits while the pointer is over it or focus is in it. Pause holds the time until Resume, so nobody is rushed (WCAG 2.2.1). A screen reader says the message once, not the bar each second. What it says must also be on the page or where the person goes next; for a message they must not miss, set stay to until-closed, and then no bar or Pause is drawn. The page owns whether it shows: set shown, and hear dismiss, with the reason time or close, to set it back.

- **Level:** block
- **Other names:** `countdown-notice`, `pausable-toast`, `notice-with-timer`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [card](blocks.md#card), [row](blocks.md#row), [text](blocks.md#text), [button](blocks.md#button), [progress](blocks.md#progress)
- **Defined in:** `recipes/timed-notice/blocks/timed-notice.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `shown` | boolean |  | no | Whether the notice shows. The page owns it: it sets it to true to show it, and back to false when it hears dismiss. |
| `stay` | any | `regular`, `long`, `longer`, `until-closed` | no | How long it stays: the brand's time, twice it, three times it, or until it is closed. Left out, regular. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `message` | plain | yes | What happened, in a few words. A screen reader says it as it shows. |
| `timelabel` | plain | yes | What the bar is, such as "Time before this closes". |
| `pauselabel` | plain | yes | What the button says while the time runs, such as "Pause". |
| `resumelabel` | plain | yes | What the button says while the time is held, such as "Resume". |
| `closelabel` | plain | yes | What a screen reader says for the close button, such as "Dismiss". |

**Events**

| Name | Carries |
|---|---|
| `dismiss` | `reason`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `left` | number | `1` | How many seconds are left. |
| `all` | number | `1` | How many seconds there are. |
| `hold` | boolean | `false` | Whether Pause holds the time. |

### timeline

What happened, in order, down a line: each item a marker with a line to the next, its words, and a time and a note where it has them. The line runs between two markers and never after the last. A marker is the brand's symbol for the item's tone, and a screen reader hears the tone as a word before the item's own words, so it never rests on colour. With sides alternate the items stand on the two sides of the line in turn. With newest last in the list and reverse true, it is drawn from the last to the first. An item that is pending has a dashed line leading to it, and no item needs to say which side it is on. It is made of a bare list, a row for each item, and a divider that runs down. For a marker of your own, such as an avatar, or other parts, such as a card, copy its row into a list of your own.

- **Level:** block
- **Other names:** `activity-feed`, `history`, `event-list`, `timeline-connector`, `audit-trail`, `vertical-steps`
- **Drawn by:** web
- **Made from:** [list](blocks.md#list), [row](blocks.md#row), [stack](blocks.md#stack), [icon](blocks.md#icon), [divider](blocks.md#divider), [text](blocks.md#text), [date-time](blocks.md#date-time), [columns](blocks.md#columns)
- **Defined in:** `recipes/timeline/blocks/timeline.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `entries` | list of { key: string, tone: any, toneword: string, title: string, date?: string, note?: string, pending?: boolean } |  | yes | What happened, in the order it is drawn, each with a key, a tone, the tone in a word and its words. The tone picks the marker: the brand's symbol for it, in its colour. Toneword is what a screen reader hears for the marker, such as Failed, from content in the page's language. Date is the moment in the standard form, such as 2026-12-07T09:30:00Z, written as the page's language writes it. Note is a longer line under the words. Pending says it has not happened yet, so the line to it is dashed. |
| `show` | any | `date`, `time`, `both` | no | What is written of each date. The default is date. |
| `sides` | any | `one`, `alternate` | no | With alternate, the first item's words stand after the line and the next one's before it, in turn. The default is one. |
| `reverse` | boolean |  | no | With true the items are drawn from the last to the first, in reading order too. |

### toast

A short note that a thing is done, such as "Saved", shown in a corner of the screen over the page, with an action such as "Undo" beside it. It goes by itself after the brand's --notice-time, which no brand may set under the product's least, and waits while the pointer is over it or focus is in it, so a person reading it or about to press its action is never cut off. Its close button puts it away at once. A screen reader says it politely, without moving focus, from a live region that is on the page before it shows. It is for news a person can miss: what it says must also be on the page or where its action leads, and a message that needs an answer is an alert or a dialog. The page owns whether it shows: set shown, and hear dismiss, with the reason time or close, to set it back. It is made of a stack with the notices look and the live-region behaviour, holding a card with the timed-dismiss behaviour, its words, the page's action and a close button.

- **Level:** block
- **Other names:** `snackbar`, `notification-toast`, `sonner`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [card](blocks.md#card), [row](blocks.md#row), [text](blocks.md#text), [button](blocks.md#button)
- **Parts a use can set:** `region` ([stack](blocks.md#stack)), `note` ([card](blocks.md#card)), `close` ([button](blocks.md#button)). Write `<handle>.<setting>` on the use, such as `region.react`
- **Defined in:** `recipes/toast/blocks/toast.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `shown` | boolean |  | no | Whether the note shows. The page owns it: it sets it to true to show the note, and back to false when it hears dismiss. |
| `jumpkeys` | string |  | no | Keys that move focus to the corner the note stands in, such as "F8" or "F6". It needs cornerlabel. |
| `closebutton` | any | `show`, `none` | no | Whether it draws its close button. With none, the note still goes by itself after a time. The default is show. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `message` | plain | yes | What happened, in a few words, such as "Saved". A screen reader says it as it shows. |
| `description` | plain | no | A second line under the message, such as when it happened, in a quieter tone. |
| `closelabel` | plain | yes | What a screen reader says for the close button, such as "Dismiss". |
| `cornerlabel` | plain | no | Names the corner, such as "Notifications". With it the corner is a place focus can rest, one Tab stop, reached by jumpkeys too. |
| `notelabel` | plain | no | Names the note as a place focus can rest, such as "Notification". Left out, Tab stops only on its buttons. |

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

### toolbar

A named row of controls, such as the tools of an editor. It is one stop for the Tab key: the arrow keys move between the controls, and Home and End go to the first and the last. Put buttons, toggle buttons and menus in tools. A row placed among them is a group, and a divider with direction down is a separator. It is made of a row with the toolbar-role behaviour.

- **Level:** block
- **Other names:** `tool-bar`, `editor-toolbar`, `action-toolbar`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row)
- **Defined in:** `recipes/toolbar/blocks/toolbar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the toolbar, such as "Text style". |

**Slots:** `tools`

**Not a copy of**

- [menubar](#menubar): A menu bar holds menus only. A toolbar holds any controls.

### tooltip

A short note that shows while the thing it describes is pointed at or has keyboard focus, such as what an icon button does. It holds words only, never something to press: use a popover for that. Focus shows it at once, and a resting pointer after the brand's --tip-wait. It stays while the pointer moves onto it, and Escape puts it away. A screen reader reads it after the control's own name. It is drawn on the brand's --tip-surface with --tip-text, in the browser's top layer above what it describes, in the middle of it and the brand's --tip-offset away, or below when there is no room. It is as wide as its words up to the brand's --tip-width-max, then they wrap. It is made of a row holding what it describes and a card with the tip look, with the hover-tip and anchor-position behaviours.

- **Level:** block
- **Other names:** `tip`, `hover-text`, `hint-bubble`
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [card](blocks.md#card), [stack](blocks.md#stack), [text](blocks.md#text), [key](blocks.md#key)
- **Parts a use can set:** `trigger` ([row](blocks.md#row)), `note` ([card](blocks.md#card)). Write `<handle>.<setting>` on the use, such as `trigger.react`
- **Defined in:** `recipes/tooltip/blocks/tooltip.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `pointed` | boolean |  | no | With true it draws a larger arrow that points at what it is about. With false it draws no point at all. Left out, the note keeps its small point. |
| `atpointer` | boolean |  | no | With true it opens beside where the pointer rested, and stays there so the pointer can reach it. Shown by focus, it sits beside what it is about. |
| `alignoffset` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `edgepadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `focusonly` | boolean |  | no | With true only focus shows the note, such as a note on a field while a person types in it. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The note. Keep it short. A screen reader reads it after the control's own name. |
| `keylabel` | plain | no | A keyboard key after the words, such as "K". It takes the note's own colours. |

**Slots:** `trigger`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether the note is shown. |

### tree

A tree of things inside things, such as folders and files or the pages of a guide. Put tree-branch and tree-leaf in it. It is one stop for the Tab key: the arrow keys go through what is shown, open a branch and fold it, and a letter goes to the next one that starts with it. With select it keeps which rows are selected, one or many, and with tick which are ticked, a branch ticking all that is in it; picks and ticked say every value. A row with a link, a button or a field beside its button is made of a row holding them, and only the button names the tree item. The page nests branches to any depth; a block cannot draw itself from data of any depth, so for rows that come as data use the data-tree atom. A tree made of atoms and the tree-keys behaviour.

- **Level:** block
- **Other names:** `tree-view`, `file-tree`, `nested-list`, `folder-tree`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [text](blocks.md#text)
- **Parts a use can set:** `name` ([text](blocks.md#text)). Write `<handle>.<setting>` on the use, such as `name.motion`
- **Defined in:** `recipes/tree/blocks/tree.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `select` | any | `one`, `many` | no | Whether rows can be selected, and how many. |
| `selected` | list of string |  | no |  |
| `tick` | boolean |  | no | Each row has a box to tick. |
| `ticked` | list of string |  | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `selected` needs `select`. Selected values are kept only where rows can be selected.
- `ticked` needs `tick`. Ticked values are kept only where rows can be ticked.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the tree, such as "Files". |

**Slots:** `items`

**Events**

| Name | Carries |
|---|---|
| `picks` | `values`: list of string |
| `ticked` | `values`: list of string |

### tree-branch

A branch of a tree: a row that shows and folds what is in it. Put more tree-branch and tree-leaf blocks in it. It starts folded unless startopen is true.

- **Level:** block
- **Other names:** `tree-folder`, `tree-parent`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button)
- **Parts a use can set:** `inside` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `inside.react`
- **Defined in:** `recipes/tree/blocks/tree-branch.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `icon` | string (icon) |  | no |  |
| `startopen` | boolean |  | no | Whether it is open when the page is first drawn. |
| `value` | string |  | no | What the tree says for this branch when it is selected or ticked. Left out, its words. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The words of the branch, such as a folder's name. |

**Slots:** `items`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether what is in it is shown. |

### tree-leaf

One thing at the end of a tree, with nothing in it. A press raises pick with its value. With current it is marked as the one being shown.

- **Level:** block
- **Other names:** `tree-item`, `tree-file`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [button](blocks.md#button)
- **Defined in:** `recipes/tree/blocks/tree-leaf.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | yes | What pick says was picked, such as a file's path. |
| `icon` | string (icon) |  | no |  |
| `current` | boolean |  | no | Whether this is the one being shown now. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The words of the leaf, such as a file's name. |

**Events**

| Name | Carries |
|---|---|
| `pick` | `value`: string |

### tree-link-branch

A branch of a tree that is also a link, such as a section with a page of its own and pages under it. The link names the row: Enter follows it, and Space, the arrows and the button beside it show and fold what is under it. Put it in a tree, with tree-branch, tree-leaf or more tree-link-branch blocks in it.

- **Level:** block
- **Other names:** `tree-section-link`, `navigation-tree-branch`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [row](blocks.md#row), [button](blocks.md#button), [link](blocks.md#link)
- **Parts a use can set:** `inside` ([stack](blocks.md#stack)). Write `<handle>.<setting>` on the use, such as `inside.react`
- **Defined in:** `recipes/tree/blocks/tree-link-branch.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `to` | string (route) |  | yes |  |
| `startopen` | boolean |  | no | Whether it is open when the page is first drawn. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The words of the link. |
| `fold` | plain | yes | What the button that shows and folds the branch is called, such as "Show the pages under this one". |

**Slots:** `items`

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `open` | boolean | `false` | Whether what is in it is shown. |

### upload-list

Several files to send, each listed with a preview of a picture, how much is sent, and a button that takes it out. It is one file field and the list-files behaviour: the chooser is the browser's own, and the files go with the call under one name. It raises change with the names chosen. The backend must check every file again.

- **Level:** block
- **Other names:** `file-list`, `multi-file-upload`, `attachments`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [field-label](blocks.md#field-label), [file-field](blocks.md#file-field), [text](blocks.md#text), [announce](blocks.md#announce), [row](blocks.md#row), [file-preview](blocks.md#file-preview), [button](blocks.md#button), [progress](blocks.md#progress)
- **Parts a use can set:** `file` ([file-field](blocks.md#file-field)). Write `<handle>.<setting>` on the use, such as `file.name`
- **Defined in:** `recipes/upload-list/blocks/upload-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the files are sent under. |
| `accept` | string |  | no | The kinds it takes, such as "image/*,.pdf". |
| `maxsize` | number |  | no | The largest each file may be, in megabytes. |
| `sent` | number |  | no | How much of the send has gone, out of 100, when the site's own code uploads. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field, such as "Attachments". |
| `remove` | plain | yes | What a button that takes a file out says before the file's name, such as "Remove". |
| `refused` | plain | yes | Shown and read out when a file is too large, such as "Each file is at most 5 MB". |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `files` | list of { key: string, at: number, name: string, bytes: number, size: string, sending: boolean, sent: number } | `[]` | What is chosen: names, never the files. |
| `refused` | boolean | `false` | Whether the last choice held a file that is too large. |

### zoom-picture

A picture a person can look at closely, such as a floor plan or a map drawn as an image. Buttons make it larger and smaller and put it back, and so do two fingers, the wheel with Control held, and the plus, minus and 0 keys. While it is larger, a drag or the arrow keys move it, and a press brings that point to the middle. It is never larger than four times.

- **Level:** block
- **Other names:** `pinch-zoom-image`, `magnifier`, `floor-plan-viewer`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [ratio-box](blocks.md#ratio-box), [image](blocks.md#image), [row](blocks.md#row), [button](blocks.md#button)
- **Defined in:** `recipes/zoom-picture/blocks/zoom-picture.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string (image) |  | no | The registered picture. |
| `picture` | { src: string, alt: string, width?: number, height?: number } |  | no | A picture from content or a call's answer, in place of name. |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `turn` | any | `none`, `quarter`, `half`, `three-quarters` | no | Draws the picture turned, such as by a button of the page's own. A quarter turn needs ratio. |
| `flip` | any | `across`, `down`, `both` | no | Mirrors the picture. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `turn: quarter` or `turn: three-quarters` needs `ratio`. A quarter turn swaps the picture's sides, so it needs a shape that holds it.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the frame, such as "Floor plan, zoom and move". |
| `inlabel` | plain | yes | What the button that makes it larger says, such as "Zoom in". |
| `outlabel` | plain | yes | What the button that makes it smaller says, such as "Zoom out". |
| `resetlabel` | plain | yes | What the button that puts it back says, such as "Whole picture". |

**Local values** (its own, one per drawn copy, not in the state registry)

| Name | Type | Starts at | What it is for |
|---|---|---|---|
| `zoom` | number | `1` | How large the picture is drawn, from 1. |

## Pages in detail

### atoms-more-page

Shows the settings and looks of atoms that the atoms page has no room for.

- **Level:** page
- **Route:** `/atoms-more`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row), [link](blocks.md#link), [outside-link](blocks.md#outside-link), [columns](blocks.md#columns), [card](blocks.md#card), [code-sample](blocks.md#code-sample), [inline-code](blocks.md#inline-code), [highlight](blocks.md#highlight), [quote](blocks.md#quote), [key](blocks.md#key), [list](blocks.md#list), [button](blocks.md#button), [term-list](blocks.md#term-list), [divider](blocks.md#divider), [amount](blocks.md#amount), [rich-text-editor](blocks.md#rich-text-editor), [rich-text](blocks.md#rich-text), [toggle-button](blocks.md#toggle-button), [checkbox](blocks.md#checkbox), [field-group](blocks.md#field-group), [radio](blocks.md#radio), [switch](blocks.md#switch), [text-field](blocks.md#text-field), [icon](blocks.md#icon), [tag](blocks.md#tag), [number-field](blocks.md#number-field), [text-area](blocks.md#text-area), [select](blocks.md#select), [option](blocks.md#option), [field-label](blocks.md#field-label), [slider](blocks.md#slider), [day-grid](blocks.md#day-grid), [dial](blocks.md#dial), [colour-area](blocks.md#colour-area), [date-field](blocks.md#date-field), [time-field](blocks.md#time-field), [segment-field](blocks.md#segment-field), [file-field](blocks.md#file-field), [colour-field](blocks.md#colour-field), [field-hint](blocks.md#field-hint), [field-error](blocks.md#field-error), [gradient-field](blocks.md#gradient-field), [badge](blocks.md#badge), [status-dot](blocks.md#status-dot), [progress](blocks.md#progress), [meter](blocks.md#meter), [busy](blocks.md#busy), [placeholder](blocks.md#placeholder), [qr-code](blocks.md#qr-code), [avatar](blocks.md#avatar), [image](blocks.md#image), [file-preview](blocks.md#file-preview), [embed](blocks.md#embed), [masonry](blocks.md#masonry), [layer](blocks.md#layer), [region](blocks.md#region), [scroll-box](blocks.md#scroll-box), [disclosure](blocks.md#disclosure), [overlay](blocks.md#overlay), [table](blocks.md#table), [schedule](blocks.md#schedule), [data-tree](blocks.md#data-tree), [plot](blocks.md#plot), [pivot-table](#pivot-table), [column-table](#column-table)
- **Defined in:** `definition/pages/atoms-more.json`

- **Content key:** `atoms-more`

### atoms-page

Shows every atom, group by group, each with a live example.

- **Level:** page
- **Route:** `/atoms`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row), [link](blocks.md#link), [outside-link](blocks.md#outside-link), [columns](blocks.md#columns), [atom-example](#atom-example), [rich-text](blocks.md#rich-text), [rich-text-editor](blocks.md#rich-text-editor), [code-sample](blocks.md#code-sample), [inline-code](blocks.md#inline-code), [quote](blocks.md#quote), [list](blocks.md#list), [term-list](blocks.md#term-list), [amount](blocks.md#amount), [date-time](blocks.md#date-time), [table](blocks.md#table), [badge](blocks.md#badge), [data-grid](#data-grid), [button](blocks.md#button), [popover](#popover), [disclosure](blocks.md#disclosure), [divider](blocks.md#divider), [key](blocks.md#key), [highlight](blocks.md#highlight), [toggle-button](blocks.md#toggle-button), [icon](blocks.md#icon), [skip-link](blocks.md#skip-link), [text-field](blocks.md#text-field), [field-label](blocks.md#field-label), [number-field](blocks.md#number-field), [text-area](blocks.md#text-area), [select-field](#select-field), [option](blocks.md#option), [checkbox](blocks.md#checkbox), [radio](blocks.md#radio), [switch](blocks.md#switch), [slider](blocks.md#slider), [date-field](blocks.md#date-field), [day-grid](blocks.md#day-grid), [dial](blocks.md#dial), [segment-field](blocks.md#segment-field), [time-field](blocks.md#time-field), [file-field](blocks.md#file-field), [file-preview](blocks.md#file-preview), [colour-field](blocks.md#colour-field), [colour-area](blocks.md#colour-area), [gradient-field](blocks.md#gradient-field), [select](blocks.md#select), [field-hint](blocks.md#field-hint), [field-error](blocks.md#field-error), [field-group](blocks.md#field-group), [option-group](blocks.md#option-group), [form](blocks.md#form), [suggestions](blocks.md#suggestions), [removable-tag](#removable-tag), [tag](blocks.md#tag), [progress](blocks.md#progress), [meter](blocks.md#meter), [plot](blocks.md#plot), [schedule](blocks.md#schedule), [data-tree](blocks.md#data-tree), [embed](blocks.md#embed), [busy](blocks.md#busy), [placeholder](blocks.md#placeholder), [qr-code](blocks.md#qr-code), [watermark](blocks.md#watermark), [status-dot](blocks.md#status-dot), [announce](blocks.md#announce), [image](blocks.md#image), [linked-image](#linked-image), [avatar](blocks.md#avatar), [figure](blocks.md#figure), [video](blocks.md#video), [audio](blocks.md#audio), [layer](blocks.md#layer), [overlay](blocks.md#overlay), [bar](blocks.md#bar), [masonry](blocks.md#masonry), [card](blocks.md#card), [brand-section](blocks.md#brand-section), [region](blocks.md#region), [scroll-box](blocks.md#scroll-box), [ratio-box](blocks.md#ratio-box), [spacer](blocks.md#spacer), [dialog](#dialog), [tooltip](#tooltip), [saved-toast](#saved-toast), [accordion](#accordion), [breadcrumb](#breadcrumb), [pagination](#pagination), [alert](#alert), [empty-state](#empty-state), [calendar](#calendar), [date-range](#date-range), [menu](#menu), [listbox-select](#listbox-select), [menubar](#menubar), [toggle-group](#toggle-group), [nav-disclosure](#nav-disclosure), [drawer](#drawer), [lightbox](#lightbox), [sortable-list](#sortable-list), [step-marker](#step-marker), [carousel](#carousel), [tabs](#tabs), [combobox](#combobox), [confirm-overlay](#confirm-overlay), [show-more](#show-more), [section-panel](#section-panel), [anchored-note](#anchored-note), [step-list](#step-list), [tab-set](#tab-set), [fold-links](#fold-links), [reorder-list](#reorder-list), [navbar](#navbar), [sidebar](#sidebar), [sidebar-group](#sidebar-group)
- **Defined in:** `definition/pages/atoms.json`

- **Content key:** `atoms`

### atoms-screen-page

Shows fixed bars and a waiting state over the whole screen, which would cover any other page.

- **Level:** page
- **Route:** `/atoms-screen`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [bar](blocks.md#bar), [text](blocks.md#text), [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [link](blocks.md#link), [atoms-cover](#atoms-cover)
- **Defined in:** `definition/pages/atoms-screen.json`

- **Content key:** `atoms-screen`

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
