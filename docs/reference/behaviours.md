# Behaviours

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A behaviour draws nothing and does one thing (record 0053). A composition attaches it to an atom with a `behaviours` list on the node, and two on one atom run in the order written. It writes only the ARIA its card names, onto the atom's control, its items, or a part a read points at. One key and one ARIA attribute have one owner on an atom (IR152). This definition has 98 behaviours.

```json
{ "overlay": { "open": "@props.open", "behaviours": [{ "dismiss": { "active": "@props.open" } }, { "trap-focus": { "active": "@props.open" } }], "on dismiss": "dialog.close" } }
```

| Name | Purpose |
|---|---|
| [active-descendant](#active-descendant) | Makes the atom the list of choices of a field you type in, as the combobox pattern says. Focus stays in the field the whole time: the Down and Up keys open the list and move the active choice, which the field names, and the ends wrap round. Page Up and Page Down move by the choices the list shows at once. The list opens at its chosen choice. Home and End go back to the words in the field. Enter takes the active choice, and only then, so Enter with nothing active still sends the form. Escape closes the list, and a second Escape clears the field. Tab, or focus leaving, closes it and keeps what was typed. Typing, or a press on an empty field, asks to open it. Pressing a choice takes it. Taking a choice puts its words in the field, which then says it changed. It raises open with the open value it asks for; the composition sets open. The list is shown only while open and some choice is shown. With stays, for a command menu or a command palette, the list is a standing part of the window: the first choice shown is ready, so Enter takes it at once, and Escape inside a dialog closes the dialog at once. With autoselect, the first choice shown is active while the person types, so Enter takes it. Taking a choice also raises take with its value and its words, so the page acts on the value. Choices held in an option-group are reached like any other. With multiple, taking a choice ticks or unticks it, the list stays open and the field keeps what was typed, and take says every chosen value. With tabtakes, Tab takes the active choice on its way out. With openonfocus, the list is asked to open when the field takes focus. A disabled choice is reached and read and cannot be taken. The field may be a button, as the select-only combobox has it: give labelledby to name it; Enter or Space takes the active choice, Home and End go to the ends and a letter moves to the choice that starts with it; put disclose on the button to open the list by a press. Options that no filter lists are listed by this behaviour, and the list opens at the chosen one: the value in chosen, or the one whose words are in the field. With homeend, Home and End go to the first and last choice while one is active. With escapekeeps, Escape never empties the field. With showfirst, a list that stays marks its first choice before the field has focus. |
| [advance-value](#advance-value) | A value that moves on by itself while something of unknown length goes on, such as a page loading. It raises advance with a value that nears 90 in smaller and smaller steps, then, when active turns false, with 100, and a moment later done. |
| [anchor-position](#anchor-position) | Places the atom beside another part of the page, such as a list of choices under the button that opened it. It keeps the atom on the screen: when there is no room on the side asked for, it goes on the other side, and it never runs off an edge. It can be as wide as the part. It follows the part as the page scrolls or the screen changes size. While placed it sits in the browser's top layer, so nothing on the page clips it or draws over it. When it opens beside a button that opens it, such as a menu button, and any of that button is out of sight, the page scrolls by the least that brings it in, without animation; a button in view does not move. A part that is not on the page, such as one left out by when, leaves the atom undrawn until the part comes. |
| [check-on-leave](#check-on-leave) | Says what is wrong with a field as soon as a person leaves it, such as a wrong address or too short a text, and not only when the form is sent. The words are the field's own invalid words, or the browser's, drawn by a field-error. They go once the field is right. A field left empty is not told off until the form is sent. |
| [colour-entry](#colour-entry) | Makes a typed field hold a colour, or one channel of it, such as the red of three number fields or the opacity. The field shows the colour written as format says. What is typed is rewritten that way and raised as colour, and what is no colour is put back. Up and Down step a whole colour by one, and by sixteen with Shift. A field with a name sends what it shows. Give every field the same colour, such as a local value that each colour event sets. |
| [colour-scheme](#colour-scheme) | Holds the whole page to light or dark as choice says, or with auto to the reader's own setting, and leaves the choice on the device for a script in the page's head to read before first paint. Attach it to the control that makes the choice. |
| [copy-text](#copy-text) | A press on the button puts words on the clipboard, such as a code or an address. It raises copied once they are there and failed when they are not, so the page can say which in a live region. Use share-link for a link to a page. |
| [count-left](#count-left) | Says how many more characters fit in a field. It raises count when the page is first drawn and each time the words change, with how many are used and left, whether few are left, and how many are too many. It stops nobody from typing on, so a person can paste, see how much is too much, and cut it down. |
| [dialog-role](#dialog-role) | Makes the atom a dialog that does not hold the page, such as the panel a popover opens, so a screen reader says what it is and what names it. It is named by the button that opens it, and focus may rest on it when it holds nothing to press. It moves no focus itself: put focus-restore with into beside it. With alert it is an alert dialog, a question that waits for its answer, such as a note in a corner of the screen: name it with title and give focus-restore with into, so focus goes to it. |
| [dictate](#dictate) | Makes a button write what a person says into a field. A press starts the browser's own speech recognition, which asks for the microphone, and another press or Escape stops it. Words go in at the caret. It raises listening, heard with each run of words, and failed when the browser could not listen. Where the browser has no speech recognition the button is not shown. Nothing is heard before a press. Some browsers send the sound to their maker to turn it into words, so say so where that matters. |
| [disclose](#disclose) | Makes a button show and hide one part of the page. A press raises expand with the open value it asks for; the page sets open. It keeps the button's expanded state and its tie to the part true, and hides the part while it is closed. The part fades in with the brand's motion, and appears at once for a person who asked for less. It can ask once, when first drawn, to start folded or open, by a setting or by the screen's width, and then follows the person. With escape, Escape folds the open part and puts focus back on the button. It may also open under a resting pointer or on keyboard focus, and from a field beside it, never instead of the press. On a link the press follows the link, and a resting pointer and keyboard focus open the part, so the part may hold links and buttons of its own: put it straight after the link, with dismiss on it (the link as its besides) and focus-restore. On a text-field with no button, such as a typed date with a calendar, the field itself opens the part: a press in it, or the Down arrow, which goes into the part, or Alt with the Down arrow, which keeps focus in the field. The field is then heard as a combobox that opens a dialog. A read-only field opens nothing, unless picker says the part is how its value is chosen. Give the part dismiss with the field in besides, and escape. |
| [dismiss](#dismiss) | Lets a person put away what the atom shows, with Escape or a press outside it. A panel opened by a button, named in besides, is also put away when focus leaves both. It closes nothing itself: it raises dismiss, and the page sets the value that shows the atom back to false. On the browser's own modal window it holds the browser's own close, so the page stays the one owner of whether it is open. A part that sits beside what opened it, as a submenu does, is put away by the arrow toward the start too. |
| [double-press](#double-press) | A second, quicker way to what a button beside the words does, such as a double press on a table cell that starts editing it. A double press on the atom presses the button it reads, so there is one action and one state. A double press on a button, a link or a field inside the atom is left to that control. The button is always there, so the keyboard and a person who presses once reach the same thing. |
| [drop-files](#drop-files) | Files let go over the atom, or pasted while focus is in it, are given to the file field "field" points at, which tells the page as if they had been chosen there. The field takes as many as it would by itself and only the kinds it accepts, and refused says how many were left out. It raises over as a file is carried over the atom and as it leaves, and fits says whether the field takes what is carried, judged by its kind alone. With words, text let go over the atom or pasted on it raises words. With kinds, an item that is neither a file nor words, such as a card of the page's own, raises item with its kind and what it holds. A file let go beside it does not open in place of the page. |
| [edit-keys](#edit-keys) | For a field that takes the place of the words it changes. It takes focus as it comes, with its words chosen. Enter raises save with the words, or Control with Enter in a field of several lines, and Escape raises giveup. It also sits on a select or a date field, so Escape gives up that editor too. When the field goes, focus goes back to the button that began it. |
| [field-helper](#field-helper) | For a button that helps a field, such as one that clears it, opens its list or steps its number. The button is taken out of the Tab order because a key does the same from the field, and a press leaves focus in the field. With repeat it presses again and again while held. |
| [filter](#filter) | Shows only the items of the atom whose words contain what was typed, whatever the letter case, and hides the rest. It tells each item it shows what was typed, so a choice draws those words heavier, and tells the one whose words are exactly what was typed that it is the chosen one, so it draws a tick. With description, an option is also shown when its second line holds the words, and they are drawn heavier there. A divider among the items is shown while nothing is typed and hidden while words narrow the list. It raises filtered with how many items are shown, each time that number changes. |
| [focus-place](#focus-place) | Makes the atom a place the keyboard's focus can rest, one stop in the Tab order, such as a note or the corner the notes stand in, named for a screen reader. With keys, such as F8, they move focus to it from anywhere on the page. |
| [focus-restore](#focus-restore) | Puts focus back where it was. When active turns true it notes the control that had focus; when active turns false it moves focus back to that control, if it is still on the page and focus has not moved on to something else outside the atom. A person who closes a window or a menu carries on from where they were. With into, it also moves focus into the atom when active turns true: onto the atom itself when it can take focus, such as a popover's panel that is a dialog, else to the first thing inside to press. |
| [fold-overflow](#fold-overflow) | Keeps the items of a row that wraps on one line. Those that do not fit are hidden, and fold is raised with their keys, so the page lists the same ones in a menu. The part "more" points at, which holds that menu, is shown only while something is folded. It looks again when the row's width or its items change. |
| [fold-when-narrow](#fold-when-narrow) | Folds the atom away behind a button when the screen, or the container around it, is narrow, as a row of links becomes a menu on a phone. While folded, the button shows it and hides it, and Escape hides it again. When wide, the atom is always shown and the button is hidden. Folding by a container is drawn by CSS, so a page a server drew is folded before any script runs. |
| [format-text](#format-text) | Makes a button do one thing to the selection of a rich text editor, such as bold, highlight, a heading, a list, a link, a rule, which side the words are set on, clear formatting or undo. The first heading of a page is the page's own title, so headings here start at heading-2. On a toggle button it also says whether that is on where the selection is. The selection is kept while focus is on the button. |
| [full-screen](#full-screen) | A press on the button shows the part "part" points at over the whole screen, and a press again puts it back, as Escape does. It raises full with the state each time it changes, however it changed, so the page can change the button's words. A browser that cannot do it does not show the button. |
| [gather-errors](#gather-errors) | When a form is sent and the browser finds fields that are not right, says all of them in one place. It raises refused with a list, in page order: a key, the field's name and what is wrong, in the words the page or the browser gives. The part "summary" points at then takes focus, and a press on one of the parts "links" points at goes to its field. Each field stays marked as not valid until it is right. A send that goes through raises refused with an empty list. |
| [grid-cells](#grid-cells) | Makes a table a grid a person moves round cell by cell, as a data grid is. The table is one stop for the Tab key. Where its rows have a depth, from the table's levels, it is a tree grid, and each row says its level and whether it is open. The arrow keys move to the cell beside, Home and End to the first and last cell of the row, and Control with Home or End to the first and last cell of the grid. Left and Right turn round in a language read right to left. A cell that holds a control, such as a header's sort button or a row's box to tick, hands focus to that control. A second control in a column head that opens something or has reveal, such as a column menu, is no Tab stop of its own: Control with Enter on the head presses it. A menu or a dialog open over a cell keeps every key. The arrows on a button that opens something move the grid and do not open it: Enter or Space opens it. It says which column the rows are sorted by, and which way, on that column's header. |
| [grid-list](#grid-list) | Makes the atom a grid of rows, such as a list of files with buttons, or a set of tags that can be chosen and removed. The whole grid is one stop for the Tab key. Up and Down move between rows, Home and End go to the first and last, the arrow toward the end goes into the row's controls one by one and the arrow toward the start comes back. With orientation horizontal, for rows that stand side by side, the two sideways arrows run through every row and its controls. Enter on a row presses its first link or button, and Space ticks its box. Each item says it is a row, and a row with a box to tick or a pressed button says whether it is selected. With typeahead, typing goes to the next row whose words start with the letters. For a long list an API pages, use the paged-list recipe. |
| [hold-focus](#hold-focus) | A press with a mouse, pen or finger on the button leaves focus in the part it points at, with the caret where it was, such as a button that shows a password inside its field. A press by key leaves focus on the button. With move, any press, by key too, takes focus to the part, such as a button that goes to a list further down. |
| [hold-page](#hold-page) | While active, the page behind the atom does not scroll, as when a modal window is open. The page keeps its place, and the room its scrollbar took stays reserved, so nothing on it shifts when the bar goes. The atom is not made modal: the rest of the page is not put out of reach of the keyboard or a screen reader. Every atom that holds the page names its own brand setting with setting: menu reads --menu-hold-page, select reads --select-hold-page and popover reads --popover-hold-page, and the brand turns the hold off for that kind with free. A new kind of box that holds the page adds its word here and its own setting, so a brand can free one kind and keep another. The atom must fit the window and scroll inside itself when it is taller, as anchor-position makes the atom it places do, so nothing is out of reach. Several open atoms hold the page once, and it is freed when the last one closes or goes. |
| [hold-place](#hold-place) | Keeps the atom where it is in the window, once a person has used it, while what is above it changes height, such as page links under a table whose rows change. It lets go when the person scrolls or uses something else. |
| [hold-together](#hold-together) | Holds every button inside the atom while the press of one of them is saving, such as a star and a pass on one row that change the same record. The others ignore presses, keep focus and look as they were, and each is free once the save ends, worked or failed. Put it on the row or stack round the buttons of one item, inside what a list repeats, so the rest of the list stays free. It holds buttons and toggle buttons, at any depth of composition, and no other control. |
| [hold-unsaved](#hold-unsaved) | Keeps a form a person has changed and not sent from being lost by a slip. It raises unsaved with true at the first change, and with false once a send has worked. In between, closing the tab has the browser ask, in its own words, and a press on a link that would leave the page is held: leave is raised with the link's address, so the page asks in its own window. A press on a link inside the part "asking" points at goes through. |
| [hover-tip](#hover-tip) | Makes the atom a short note about another part, shown while that part is pointed at or has keyboard focus. Focus shows it at once; a resting pointer shows it after the brand's --tip-wait, so a pointer passing over does not flash it. Leaving waits as long before it goes, and the pointer may move onto the note meanwhile and keep it. Escape puts it away without moving focus or the pointer. It raises show with the open value it asks for, and the composition sets open. It is not named toggle, because the browser fires its own toggle event on a panel in the top layer. The note is tied to the part's first control, so a screen reader reads it after the control's own name. |
| [join-form](#join-form) | Puts every control inside the atom into the form of this name, wherever that form is on the page, such as a filter in a side bar or a Save button in a window's footer. Each value is sent with that form, Enter in a field sends it, and a button with submits or resets acts on it. Give the form atom the same name. It also tells the atom when the form its controls are in is sent or reset, with formsent and formreset. With no name it only tells, about the form the atom stands in, such as one the site wrote itself: a password field can then hide again. |
| [keep-apart](#keep-apart) | Two number controls inside the atom never pass each other, such as the two ends of a range. The one a person moves stops at the other, or "gap" short of it. The other never moves by itself. It raises pair with both numbers when the page is first drawn and as either moves. |
| [keep-awake](#keep-awake) | While active, the device does not dim or lock its screen for want of a touch, as when a person follows a recipe or shows a ticket at a door. It asks again when the page comes back from the background. It raises awake with true once the screen is held, and with false when the browser cannot, will not, or lets go of it by itself, so a button never says what is not so. |
| [list-files](#list-files) | Tells the page what files a file field holds, each time that changes: each one's name, its size and how much of it is sent. It raises list, and the page draws the list from blocks of its own, with a file-preview for a picture. A file larger than maxsize is taken out, and the event says how many were. No file is kept in state. |
| [live-region](#live-region) | Makes the atom a live region, so a screen reader says what arrives in it without moving focus. Polite, the default, is said when the reader is free; assertive is said at once and is for what cannot wait. Put it on an atom that is on the page before anything arrives in it, such as the stack a toast appears in. |
| [live-value](#live-value) | Keeps a field's words and the composition in step. It raises value with the words in the field each time they change, as a person types or picks, so the composition can hold them while they are typed. When the page gives the field new words, they go in the field once, and typing is never overwritten by a value that did not change. |
| [mark-busy](#mark-busy) | Marks what the atom holds as busy while newer contents are on their way, such as the rows of a list while its next page loads. What is there stays, and a screen reader is told it is about to change. |
| [mark-current](#mark-current) | Marks which item of a set is the current one, such as the page a person is on in a list of links, or the step they are at. A screen reader says it. Only the one item is marked. It owns the mark on every item it works over, so a link that would mark itself leaves it to the behaviour. |
| [mark-in-view](#mark-in-view) | In a list of links to parts of the same page, marks the link to the part being read, as the page scrolls. That is the last part whose start has come near the top of the window, or the first when none has. It moves neither the page nor focus, and says nothing aloud. change is raised with the id of the part when another comes to be the one read. |
| [marquee](#marquee) | Makes the items of a row go by in one line, round and round, while playing is true, as a strip of logos or short notices does. Still, the row wraps as it is, so everything can be read. It waits under the pointer and stops while focus is inside it. Nothing moves until playing is true, and a person who asked for less motion gets no movement and no play button. Give it items that together are wider than the row. |
| [mentions](#mentions) | Makes the atom a list of names for a field you type in. Typing a sign, such as @, at the start of a word opens the list beside the caret, narrowed by what follows. The first name is ready: the Down and Up keys move, Enter or Tab puts it in as the sign, its value and a space, and Escape puts the list away. Backspace just after a mention, or Delete just before it, takes the whole of it. It raises search with what is typed after the sign, so a page can fetch names, and mention with the one put in. A value with a space in it is put in but is not taken away as one piece. |
| [menu-role](#menu-role) | Makes the atom a menu of actions and each control in it a menu item, so a screen reader says what they are: a checkbox is an item that ticks, a radio an item picked from several, and the button of a menu placed among the items opens it as a submenu. Words, a divider and a named group are not items: the divider stays a separator and the group stays a group whose blocks are items. The atom is named by the button that opens it. Pressing an action, after its own action is asked for, or Tab, raises done, and the composition puts the menu away; picking a radio raises done too, the one already picked as well, unless keepopen is true; ticking a box keeps it open. Enter takes either, as Space does. Tab then goes on to wherever it was going. |
| [menubar-role](#menubar-role) | Makes the atom a bar of menus, as an editor's File, Edit and View. The buttons that open the menus are the bar's items and one stop for the Tab key. Left and Right move between them and wrap round, turning round in a language read right to left; Home and End go to the ends. With a menu open, Left and Right close it and open the next, so the open menu is carried across the bar. Each menu still opens, closes and moves inside itself as a menu does. |
| [move-between](#move-between) | Sends the items of several lists beside each other, as the columns of a board, from one list to another. It sits on each list, told its own name and where every list is. Alt with the Left or Right key sends the item that has focus to the list on that side. An item that raises send, from a button of its own, goes one list back (by -1) or on (by 1). A drag lets it go over any of them, and the one it is held over raises over, so it can show where to let go. A list may be empty but for a line of words, as a place to drop things is. Each raises move with the item's key, the list it was in and the one it goes to, and the page keeps which list holds what. Focus follows the item to its new list. |
| [move-panel](#move-panel) | Makes a button move a panel anywhere over the page, kept inside the window. A drag follows the pointer, the arrow keys move it by a step, Home puts it back, and a press without a drag takes it to each corner in turn and then back. At an overlay it moves the window, which should leave the page usable (modal false). |
| [one-track](#one-track) | Lays the sliders inside the atom on one track with a thumb each, such as a lowest and a highest price or the three edges of a budget, filled from the first to the last. No thumb passes its neighbour, or comes nearer than gap. A press on the track moves the nearest thumb. Each is still its own slider with its own field-label, so give each a name. Put only sliders inside, all with the same min and max, lowest first. |
| [open-at-last](#open-at-last) | The button that opens a list, as a menu button is. The Down arrow on it opens the list, and the Up arrow opens it at its last item. When the list opens, by a press or an arrow, focus goes to its first item, or to its last after the Up arrow, or to the chosen option of a list that has one, as a select does. It says what the button opens. A button that opens a menu beside it, as a submenu's does, opens it with the arrow toward the end instead, and leaves Down and Up to the list it sits in. On a disabled button the arrows open nothing. On the button of a list box, a letter opens the list at the choice that starts with it. |
| [open-by-itself](#open-by-itself) | Asks for an overlay to be opened when nobody pressed for it: after a time, once the page is scrolled a way, or when the mouse leaves the page at its top. It raises due, and the composition answers with { "open": "<the overlay's handle>" }. It asks once for one reader, then not again for days. It waits while a person types in a field and while anything else is open over the page. The overlay closes by Escape and by its own button, and focus goes back. |
| [open-context](#open-context) | The ways a person asks for the menu of a thing itself: the second button of a mouse, the menu key, Shift with F10, and a finger held on it. Each raises openmenu, which the page answers as it answers a press on the menu's own button, so there is one menu. The browser's own menu stays on a link, in a field and on words the person has chosen. |
| [pan-zoom](#pan-zoom) | Draws the first block in a frame larger and moves it about in it, as a map or a close look at a picture is. The page holds the size: two fingers, the wheel with Control held, and the plus, minus and 0 keys raise zoom with the size asked for. While it is larger, a drag or an arrow key moves it, and a press with no drag brings that point to the middle. It never moves past its own edges. At its own size it holds nothing back, so a finger still scrolls the page. |
| [pick-one](#pick-one) | Makes the atom a named group of radios a person picks one of, such as month or year. The atom is the radio group, named by its label. The radios keep their real inputs, so the browser keeps one picked, the arrow keys move between them, and the Tab key stops once on the group. Use select-one for tabs that show a panel. |
| [pick-option](#pick-option) | Makes the atom a list of options a person picks from, as a listbox the page draws itself: opened by a button, as a select, or standing on the page. Options may stand in named groups, each an option-group, and words or dividers among them are not options. The list is a listbox and each option an option, the chosen ones marked and drawn with a tick. With by, the button is heard as the field, named by the same label, with the chosen words as its value. A standing list opens at its chosen option, in a panel too, and where it stands in a scroll-box, such as a column of hours, the box scrolls to it. With multiple, any number may be chosen, a press ticks or unticks one, and the list says it takes several. Enter, Space or a press on an option raises choose with the option's value and every chosen one; the composition keeps them and closes the list. A disabled option is reached and read and cannot be chosen. Moving between options is roving-focus's, and typing a letter type-ahead's. |
| [pick-screen-colour](#pick-screen-colour) | A press on the button lets a person pick any colour on their screen with the browser's own eye dropper, and raises it as colour, written as #336699. A browser with no eye dropper shows no button, so keep a typed field or a colour area beside it. |
| [press-one](#press-one) | Makes the atom a named group of toggle buttons of which at most one is pressed, as a text editor's alignment buttons. Each stays a real button that says whether it is pressed, with its own stop for the Tab key. Pressing one tells the others they are not pressed and raises choose; pressing the pressed one again leaves none pressed, unless keep is set. Use pick-one over radios when the arrow keys should move the choice and the set is one stop for the Tab key. |
| [print-part](#print-part) | A press on the button prints one part of the page, such as a table, a chart or a receipt, and nothing else. It opens the browser's own print window, where the part can also be saved as a PDF. |
| [print-when-asked](#print-when-asked) | Prints one part of the page and nothing else each time a number goes up. It is for a print button that is not in the same composition as what it prints, such as an export menu in a toolbar above a table: the toolbar raises an event, what holds both adds one to a local value or to shared state, and this sits on the part with that value. A button in the same composition as the part uses print-part. |
| [reading-direction](#reading-direction) | Sets which way one part is read, apart from the page's language: left to right, right to left, or as the browser tells from its words. |
| [remove-item](#remove-item) | Delete or Backspace on an item of the atom raises dropitem with its key and its place, and the page takes it from its list. Focus goes to the next item, or the one before. In a field the two keys take away a letter, as always. |
| [reorder](#reorder) | Lets a person move the items of the atom into another order. Alt with an arrow key moves the item that has focus one place; a press on a move button in an item (an icon-button with move set to up or down) moves it one place; a drag moves it with the pointer. It raises reorder with where the item came from and where it goes, and the keys in the new order; the page or the composition changes the list. A move button that would move its item off an end goes inert in its place, so nothing shifts. Focus stays on the control that was used, or the other move button of the same item when that one is now at an end, and the item slides into place with the brand's motion, at once for a person who asked for less. |
| [resize-parts](#resize-parts) | Makes a button between two parts of a row share the width between them, or between stacked parts share the window's height, or in a column head of a table size the column. A drag follows the pointer, the arrow keys move it by a step, Home and End go to the ends, and Enter asks for the reset size. Each raises resize with the size asked for, out of 100, and the page keeps it. A row may hold more than two parts. In a place too narrow for parts side by side they stand one under the other, and the part "controls" points at is hidden. With part at an overlay it sizes a sheet or a drawer from its free edge. With points it rests only at those sizes, and with collapsible a part can be folded away. A double press asks for the reset size, beside Enter. |
| [reveal](#reveal) | Makes a slider show as much of a part as its value says, from the start of the line. Lay two pictures on each other in a layer and point it at the upper one to compare them: before and after, or old and new. Both stay whole and in place, and the upper one is uncovered or covered. With onpicture, lay the slider over the pictures: it is drawn as a line where they meet, with a knob on it. With onpicture, lay the slider over the pictures: it is drawn as a line where they meet, with a knob on it. |
| [revert-after](#revert-after) | A button's passing state, such as Copied. While active, it raises done after a named moment, and the page sets active back to false. It takes back only what the button says, so nothing to read or press goes with it. |
| [roving-focus](#roving-focus) | Makes the items of the atom one stop for the Tab key. The arrow keys move between them, Home and End go to the first and the last, and the ends wrap round. In a list or a menu, Page Up and Page Down move by the rows it shows at once, and stop at the ends. When focus leaves a list of options, the stop goes back to the chosen one. Left and Right turn round in a language read right to left. When the item holding the stop goes from the list, the one beside it takes it. A disabled item is not skipped: it takes focus as any other does, is read as disabled with its reason, and cannot be pressed; moving onto it raises no move, so a set that chooses on the move never chooses it. In a list of cards or list items with no control of their own, such as the messages of a chat, the cards take the stop. With eachstop, for the headers of an accordion or the links of a navigation, every item keeps its own Tab stop and the arrows, Home and End move between them, passing over disabled ones. With pageends, Page Up and Page Down go to the first and last item. |
| [save-file](#save-file) | A press on the button saves a file the browser makes: words as a text file, rows as CSV, data as JSON, or the drawing in a part, such as a chart, as a picture. It raises saved once the file is handed to the browser and failed when there is nothing to save, so the page can say which in a live region. For a file that is already on the site, use a link with download. |
| [scroll-strip](#scroll-strip) | Makes a scroll box a strip that scrolls sideways, as a row of pictures or cards does. A press on previous or next scrolls by most of a view or by one block, and each is hidden at its end. With snap it rests at the start of a block, with drag a mouse may drag it as a finger does, and with fade a side fades while there is more that way. Put a row of blocks in the box, or the blocks themselves. Where what scrolls is another part, such as a row of tabs or a scroll box, name it as box: previous, next, snap, drag and fade then work it. A row named there that wraps is laid in one line, so there is something to scroll. |
| [scroll-to](#scroll-to) | Brings one part, or one item of a list, into view when the page names another: a saved place when first drawn, a new turn near the top, or a message a person asked to go to. A box that scrolls is all that moves; any other atom moves the page. Focus stays where it is. With keeps, what is being read stays put when items are added above it. With peek, a new turn stands near the top with the end of the one above showing. |
| [scroll-to-top](#scroll-to-top) | A press on the button goes to the top of the page, and the keyboard's place goes there too. The button is out of sight and out of the Tab order while the page is at its top, or within half a screen of it, and it keeps its room, so nothing moves as it comes and goes. Put it on one button in a bar with hug and stick bottom, last on the page. The back-to-top recipe is that button, ready made. box names a box that scrolls, edge end goes to the end in place of the top, after start shows the button from the first movement, and motion slide slides it in. |
| [select-one](#select-one) | Makes the items of the atom a set of tabs: one is chosen, and its panel is the one shown. A press on an item raises choose; the page sets selected. It keeps the roles, the chosen mark and the ties between each tab and its panel true. When the chosen tab goes from the list, it chooses the one beside it and says so to a screen reader. A window that resets its tabs each time it opens asks the tab list with an ir-first event, and the first tab is chosen and raised as choose (0057). A lazy picture in a hidden panel waits until its panel is shown. A click in the gap between two items goes to the nearer one, up to 24px from it (0145). |
| [send-on-enter](#send-on-enter) | For a field of several lines that writes a message. Enter sends its form and Shift with Enter makes a new line. An empty field sends nothing. Keep a button that submits beside it, for a keyboard with no Shift and for a person who does not know the keys. |
| [send-when-full](#send-when-full) | Sends the form as soon as one field holds every character it takes, such as a six digit one-time code, with no press. The words that say it will are required and read with the field, so nobody is taken by surprise. Keep a button that submits beside it. |
| [share-box](#share-box) | Panels of one group look like one box that moves and changes size: as one opens while another is open or has just closed, it starts where that one was and slides to its own place. |
| [share-link](#share-link) | A press on the button opens the device's own way to share a link, this page's unless another is given. It raises shared once the person has shared it. Where the browser has no such way, it copies the link and raises copied. It raises failed when neither worked, and nothing when the person closes the share window. |
| [shortcut](#shortcut) | Gives a button a keyboard shortcut, such as Ctrl or Command K to open a search. The keys press the button from anywhere on the page, so the shortcut does what the button does and nothing more. It holds Mod, Control, Alt or Meta, or is a function key from F1 to F12, so a character typed on its own does nothing, unless within names a part: then one character, an arrow, Home, End, Page Up or Page Down works while focus is inside it. With Mod, Control or Meta it also works while a person types in a field, but for the keys a field uses itself (A, C, V, X, Y, Z, B, I, U, the arrows, Backspace, Delete and Enter) and a key the field has taken; with Alt alone it leaves a field be. The same keys close the dialog or drawer the button opened. Behind any other dialog or drawer it does nothing. It tells assistive tools the keys. |
| [show-added](#show-added) | After a press on the button that asks for more of a list, moves focus to the first of the new items once they are there, to its first link or button or to the item itself, so a person goes on where the list went on. A person who has moved on to something else meanwhile stays there. |
| [skip-offscreen](#skip-offscreen) | Skips drawing a card while it is off screen, so a long list of cards sorts and filters quickly. The card is drawn once as usual, then keeps the height it had while skipped, so the page's height does not move. Find in page, the Tab key and a screen reader still reach everything in it, and print draws every card. Put it on the cards of a long list, in a column or a grid that gives them their width. Leave it off a short list, and off a card whose contents draw outside its box, such as a badge hung over a corner, which would be cut. With rows it goes on a list instead and skips the atom's items while they are off screen, such as the options of a list box or the rows of a tree in a stack. It does not work on the rows of a table, which the browser always draws. |
| [slide-mark](#slide-mark) | One plate or line behind the chosen item of the atom, which slides to the next one chosen, over any layout. It follows what the items already say, and each item keeps its own look. |
| [slides](#slides) | Shows one item of the atom at a time, or perview at a time, as the slides of a carousel. A press on previous or next, or a swipe across the items, raises move; the page sets current. While a pointer drags, the slides follow it as a strip. The slide that comes in slides from that side, up and down with down, or fades in. While playing, it moves on after the brand's --notice-time, and waits while the pointer is over the atom or the controls or focus is in them. Nothing moves unless playing is true and a play button is named. There is a swipe only when previous and next are both named. A person who asked for less motion gets no timed move and no slide, and the play button is hidden; the buttons and a swipe still change the slide. With several in view, put it on a columns atom with that many columns. |
| [swipe-dismiss](#swipe-dismiss) | Lets a person put away a panel by pulling it back toward the edge it came in from, as a drawer or a sheet is. Once it has gone more than a third of its own size that way, it raises dismiss; letting go sooner puts it back. It follows the pointer while it is pulled. It closes nothing itself: an overlay on the stack is closed by the stack. It is only a second way, so a close button and Escape must do the same. |
| [tag-entry](#tag-entry) | Makes a one-line field gather several short entries, such as tags or addresses. Enter or a comma takes what is typed, and a paste of several takes each: add is raised with a list of them, and with each as an item with a key of its own, and the field is emptied. Enter in an empty field still sends the form. Backspace in an empty field, or the arrow toward the start with the caret at the start, goes to the last entry in the part "before" points at, and takes nothing away by itself. The arrows then move among the entries and back to the field. With split other characters end an entry, with leaving the words are taken as focus leaves the field, and with closed nothing typed is taken. |
| [tell-arrival](#tell-arrival) | Tells the page as what the atom shows comes and goes: arriving and arrived around the node's enter, leaving and left around its leave. With no step, or for less motion, each pair is raised at once. |
| [tell-pointed](#tell-pointed) | Raises point with the value of the choice under the pointer or in keyboard focus, such as one star of a rating, so the composition can show a note for it. Hover and focus are told alike. With neither, the value is empty. It sits on a part that holds the choices. |
| [tick-all](#tick-all) | Makes a checkbox stand for every box in a part of the page, such as ticks placed by a grid or in several cards. It is ticked when all of them are, mixed when some are, and a press gives every one its answer. Each raises its own change, as if the person had pressed it. A box that is off or read only is left as it is. |
| [tick-range](#tick-range) | Shift with a press on a box, or with Space on it, gives every box between it and the last one pressed the same answer, in the rows of a table or a list. Each box in between raises its own change, as if the person had pressed it, so the page keeps one way of knowing what is ticked. The box in a table's header that ticks every row is left out. Without Shift nothing changes. |
| [tilt](#tilt) | The atom turns a little toward a mouse or pen over it and lies flat again as it leaves, with a soft light if asked. Decoration only. With device it turns as the phone is turned too. |
| [time-left](#time-left) | Runs a clock down while active: for a number of seconds, or to a moment. Or it counts up from a moment. It raises tick each second with the seconds left and passed, warn once when few are left, and done when none are. It holds while "paused". It begins again from the top when "round" changes, which is how a person is given more time. A tab in the background, or a computer that slept, comes back to the time that is really left. |
| [timed-dismiss](#timed-dismiss) | Asks to put the atom away after the brand's --notice-time, by raising dismiss with the reason time, while active. The clock stops while the pointer is over the atom, focus is inside it or the window is not the one in use, and goes on with the time that was left after, so a person reading it, or about to press something in it, is never cut off. It closes nothing itself: the page sets active back to false. The time is a time to read, not motion, so it is the same for a person who asked for less motion. It needs a way to put the atom away by hand beside it, such as a close button. stay gives it longer, by a named step, or until it is closed; of, when it changes, begins the time again. paused holds the clock. With counted it raises tick with the seconds left and in all, so a bar or a ring can run down. |
| [toolbar-role](#toolbar-role) | Makes the atom a named toolbar. Every control in it, those in a row or a stack placed inside it too, is one stop for the Tab key: the arrows move between them, Home and End go to the ends, and the ends wrap round. A row or stack inside is a group, and each divider a separator a screen reader meets. A field that takes typing keeps its own arrows and its own stop, and a menu's list keeps its own keys. To name a group of controls, put them in an option-group with direction row and a label. Space presses a link in it, as it presses a button. |
| [trap-focus](#trap-focus) | While active, keeps the keyboard inside the atom and puts the rest of the page out of reach. On the browser's own modal window the browser does most of it; Tab and Shift+Tab then go round inside instead of leaving for the browser's own controls. Elsewhere it marks the rest of the page inert and the atom modal. It needs a way out beside it. |
| [tree-keys](#tree-keys) | Makes the buttons and links inside the atom one tree, with one stop for the Tab key. A button that folds a part, as disclose makes one, is a branch, and what is in its part is one level down. Up and Down go through what is shown, Home and End to the ends, a letter to the next one that starts with it. The arrow toward the end opens a folded branch or goes into an open one, and the arrow toward the start folds an open branch or goes to the branch it is in. A key folds by pressing the branch's button, so the page answers it as it answers a press. A row that holds more than one control, such as a button with a link, another button or a field, is itself the tree item: its first button names it, and the others are not items. In a row of a link and a button that folds, drawn as its icon alone, the link names the item and Enter follows it, and Space and the arrows fold. With select the tree keeps which items are selected, one or many. With tick it keeps which are ticked, and ticking a branch ticks all that is in it that is not disabled; a branch is ticked when all that can be ticked in it is. An item's value is its button's value, or its words. |
| [type-ahead](#type-ahead) | Typing a letter while on one of the atom's items moves to the next item whose words start with what has been typed. Letters typed close together add up, so typing "ed" finds "Edit"; the same letter again goes on to the next item that starts with it. Rows that take focus have it as a setting, typeahead: on grid-list for a list, and on grid-cells with rows for a table. |
| [unfold-cut](#unfold-cut) | Makes a button unfold a part that cuts its words or content, such as a text clamped to a few lines or a stack folded at a height (foldheight), and draws the button only while something is cut. A press raises expand with the open value it asks for; the page sets open. It keeps the button's expanded state and its tie to the part true. Focus that reaches what is folded away asks to open it. With inline, the button stands in the last line of clamped words, after the ellipsis, while they are cut. |
| [unpick-file](#unpick-file) | A press on a button takes one chosen file out of a file field, and the field tells the page as if the others had been chosen. Focus goes to the field, since the button goes with its file. |
| [watch-in-view](#watch-in-view) | Tells the page when the atom comes into view, as enter, and goes out of it, as leave, such as the end of a list or the mark before the unread messages. With pinned it also tells when a bar that holds to an edge is held there, as pin. It draws and moves nothing. Keep a button for what it starts, so nothing depends on scrolling. |
| [watch-value](#watch-value) | Raises seen, with the value, each time a value is another than before, so a composition sets a value of its own from one the page hands it, such as a preset. With start it is raised once too when the atom wakes in the browser, and never in a page drawn on a server, so a part can be left out of the server's HTML and drawn after. |
| [watch-width](#watch-width) | Tells the page whether the screen is narrower than a screen step, when first drawn and each time that changes, as change with narrow, so the page can draw a sheet in place of a side bar. The steps are the product's, not a typed width. |
| [within-count](#within-count) | Raises past with the last page when the page being shown is past it, such as an old link to page 9 of a list that now has 5, so the composition can go to the last one. |

## active-descendant

Makes the atom the list of choices of a field you type in, as the combobox pattern says. Focus stays in the field the whole time: the Down and Up keys open the list and move the active choice, which the field names, and the ends wrap round. Page Up and Page Down move by the choices the list shows at once. The list opens at its chosen choice. Home and End go back to the words in the field. Enter takes the active choice, and only then, so Enter with nothing active still sends the form. Escape closes the list, and a second Escape clears the field. Tab, or focus leaving, closes it and keeps what was typed. Typing, or a press on an empty field, asks to open it. Pressing a choice takes it. Taking a choice puts its words in the field, which then says it changed. It raises open with the open value it asks for; the composition sets open. The list is shown only while open and some choice is shown. With stays, for a command menu or a command palette, the list is a standing part of the window: the first choice shown is ready, so Enter takes it at once, and Escape inside a dialog closes the dialog at once. With autoselect, the first choice shown is active while the person types, so Enter takes it. Taking a choice also raises take with its value and its words, so the page acts on the value. Choices held in an option-group are reached like any other. With multiple, taking a choice ticks or unticks it, the list stays open and the field keeps what was typed, and take says every chosen value. With tabtakes, Tab takes the active choice on its way out. With openonfocus, the list is asked to open when the field takes focus. A disabled choice is reached and read and cannot be taken. The field may be a button, as the select-only combobox has it: give labelledby to name it; Enter or Space takes the active choice, Home and End go to the ends and a letter moves to the choice that starts with it; put disclose on the button to open the list by a press. Options that no filter lists are listed by this behaviour, and the list opens at the chosen one: the value in chosen, or the one whose words are in the field. With homeend, Home and End go to the first and last choice while one is active. With escapekeeps, Escape never empties the field. With showfirst, a list that stays marks its first choice before the field has focus.

- **Other names:** `combobox-pattern`, `aria-activedescendant`, `listbox-popup`, `virtual-focus`, `command-menu`, `command-palette`
- **Defined in:** `definition/behaviours/active-descendant.json`
- **Sits on:** an atom whose control is `self`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `ArrowDown`, `ArrowUp`, `PageDown`, `PageUp`, `Home`, `End`, `Enter`, `Space`, `Escape`, `Tab`, `letters`
- **Focus:** Stays in the field. The active choice is named by the field, never focused itself.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `field` | handle | yes | The field you type in, as @handle.name. Its control keeps focus, and names the active choice. |
| `open` | boolean | yes | Whether the list is asked to be shown. |
| `stays` | boolean | no | With true the list is a standing part of the window, as in a command menu: the first choice shown is ready, and Escape is left to a dialog round it. |
| `autoselect` | boolean | no | With true the first choice shown is active while the person types, so Enter takes it at once. The arrow keys, Home, End and Escape end that until they type again. With no choice shown, Enter still sends the form. Left out, nothing is active until an arrow key. |
| `multiple` | boolean | no | With true any number of choices may be taken, and the list stays open. Left out, one, and its words go in the field. |
| `chosen` | list | no | The values of the chosen choices. With multiple, any number, and a person's takes are kept until the page gives a new list. With one choice, at most one, where the words in the field do not say it, as with a button. |
| `tabtakes` | boolean | no | With true, Tab takes the active choice and goes on. Left out, Tab keeps what was typed. Only with one choice. |
| `openonfocus` | boolean | no | With true the list opens when the field takes focus, not only as a person types or presses. It can surprise a person who only meant to pass the field, so leave it out unless the list is what they came for. |
| `value` | string | no | The value of the choice the field starts with: its words go in the field while the field is empty, and the list opens at it. With one choice. |
| `picked` | string | no | The value of the choice already picked, for a list whose field only searches: it is marked, the list opens at it, and the field stays empty. It raises named with the choice's words, for a button that shows them. With one choice. |
| `sends` | string | no | With multiple, the name every chosen value is sent under with the field's form, one entry for each. |
| `labelledby` | handle | no | The part that names a field that is a button, such as its label, as @handle.name. A press on it puts focus on the button, as on a select's label. |
| `lettertakes` | boolean | no | With true, a letter on the closed button picks the next choice that starts with it, as a browser's own select does: the list stays closed and a screen reader hears the choice. Left out, a letter opens the list at the match. Only with one choice. |
| `homeend` | boolean | no | With true, Home and End go to the first and last choice while a choice is active. With none active they move the caret, as in any field. |
| `escapekeeps` | boolean | no | With true, Escape closes the list and never empties the field. With no fitting choice and so no list shown, it still raises open with false, as Tab does, so the chosen words can be put back. |
| `showfirst` | boolean | no | With true, and stays, the first choice is marked before the field has focus. |

**Raises**

| Event | Carries |
|---|---|
| `named` | { value: string, words: string } |
| `open` | { open: boolean } |
| `take` | { value: string, words: string, values: list of string } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `hidden`, `aria-multiselectable` |
| items | `role`, `id`, `aria-selected` |
| field | `role`, `aria-labelledby`, `aria-autocomplete`, `aria-controls`, `aria-expanded`, `aria-activedescendant` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every choice is reached with the arrow keys and taken with Enter, from the field. |  |
| 2.1.2 No Keyboard Trap | Escape and Tab close the list, and Tab goes on from the field. |  |
| 4.1.2 Name, Role, Value | The field says it is a combobox, whether its list is open and which choice is active; each choice says it is an option and whether it is the active one. |  |

## advance-value

A value that moves on by itself while something of unknown length goes on, such as a page loading. It raises advance with a value that nears 90 in smaller and smaller steps, then, when active turns false, with 100, and a moment later done.

- **Other names:** `nprogress`, `auto-advance`, `trickle`
- **Defined in:** `definition/behaviours/advance-value.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether the work is going on. |

**Raises**

| Event | Carries |
|---|---|
| `advance` | { value: number } |
| `done` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.2.2 Pause, Stop, Hide | It moves only while work goes on, and stops by itself before the end. |  |
| 4.1.3 Status Messages | A value that changes often is not read aloud. The bar's name says what is loading. |  |

## anchor-position

Places the atom beside another part of the page, such as a list of choices under the button that opened it. It keeps the atom on the screen: when there is no room on the side asked for, it goes on the other side, and it never runs off an edge. It can be as wide as the part. It follows the part as the page scrolls or the screen changes size. While placed it sits in the browser's top layer, so nothing on the page clips it or draws over it. When it opens beside a button that opens it, such as a menu button, and any of that button is out of sight, the page scrolls by the least that brings it in, without animation; a button in view does not move. A part that is not on the page, such as one left out by when, leaves the atom undrawn until the part comes.

- **Other names:** `floating`, `popper`, `position-beside`, `tether`
- **Defined in:** `definition/behaviours/anchor-position.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `anchor` | handle | yes | The part it sits beside, as @handle.name. |
| `active` | boolean | no | Whether it is placed now. Left out, always. |
| `side` | `below`, `above`, `start`, `end` | no | The side of the part it sits on first. Left out, below. Start and end turn round in a language read right to left. |
| `align` | `start`, `center`, `end` | no | Where it lines up along the part: with its reading start, its middle or its reading end. Left out, start. A tooltip lines up in the middle. |
| `gap` | `tip`, `panel` | no | Which brand distance sits between it and the part: the brand's --tip-offset for a tooltip, or its --panel-offset for a popover or a menu. Left out, the second space step. |
| `space` | string | no | The gap as a step of the space scale, such as "4". It takes the place of gap. |
| `alignoffset` | string | no | A step of the space scale it slides along the part, toward the reading end, or downward beside the part. |
| `edgepadding` | string | no | A step of the space scale it keeps between itself and the edges of the screen. |
| `arrow` | boolean | no | Whether it draws a small arrow that points at the part, on the side they meet. Its width is the brand's --tip-arrow-size, else the third space step. False takes off the small point a tooltip's note draws of its own. |
| `spotlight` | boolean | no | Whether the page round the part is dimmed, with a clear hole round the part, as a step of a tour does. The atom must also carry trap-focus, so the dimmed page is out of reach. |
| `atpointer` | boolean | no | Whether it opens beside where the mouse or finger was, not beside the part, such as a menu at a right click. Opened by a key it sits beside the part. It does not follow the pointer: it stays put so the pointer can reach it. |
| `samewidth` | boolean | no | Whether it is as wide as the part it sits beside, such as a list of choices under its field. Left out, it is as wide as what it holds. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.10 Reflow | It stays inside the screen at 320 pixels wide, going to the other side or along an edge instead of off it. |  |

## check-on-leave

Says what is wrong with a field as soon as a person leaves it, such as a wrong address or too short a text, and not only when the form is sent. The words are the field's own invalid words, or the browser's, drawn by a field-error. They go once the field is right. A field left empty is not told off until the form is sent.

- **Other names:** `validate-on-blur`, `validate-when-left`, `check-on-blur`
- **Defined in:** `definition/behaviours/check-on-leave.json`
- **Sits on:** an atom whose control is `input` or `textarea`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `error` | handle | yes | The field-error of this field, as @handle.name. Give its "for" the field's name. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.3.1 Error Identification | The words name what is wrong, are tied to the field, and are announced as they appear. |  |
| 3.2.1 On Focus | Leaving a field moves focus nowhere and sends nothing. |  |

## colour-entry

Makes a typed field hold a colour, or one channel of it, such as the red of three number fields or the opacity. The field shows the colour written as format says. What is typed is rewritten that way and raised as colour, and what is no colour is put back. Up and Down step a whole colour by one, and by sixteen with Shift. A field with a name sends what it shows. Give every field the same colour, such as a local value that each colour event sets.

- **Other names:** `colour-field-typed`, `color-field`, `channel-field`, `colour-channel`, `colour-notation`
- **Defined in:** `definition/behaviours/colour-entry.json`
- **Sits on:** an atom whose control is `input`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `colour` | string | yes | The colour, as #336699, rgb(), hsl() or hsb(). |
| `format` | `hex`, `hexa`, `rgb`, `rgba`, `hsl`, `hsla`, `hsb`, `hsba` | no | How the colour is written. A form ending in a holds the opacity. The default is hex. |
| `channel` | `hue`, `saturation`, `brightness`, `lightness`, `red`, `green`, `blue`, `alpha` | no | The one channel the field holds, as a number: hue to 360, red, green and blue to 255, the rest to 100. Put it on a number-field with those ends. Left out, the field holds the whole colour. |

**Raises**

| Event | Carries |
|---|---|
| `colour` | { value: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is typed, and Up and Down step it. Nothing needs a pointer. |  |
| 3.3.2 Labels or Instructions | The field keeps its own label, which says what to type. |  |

## colour-scheme

Holds the whole page to light or dark as choice says, or with auto to the reader's own setting, and leaves the choice on the device for a script in the page's head to read before first paint. Attach it to the control that makes the choice.

- **Other names:** `color-scheme`, `dark-mode`, `theme-toggle`, `color-mode`, `appearance`
- **Defined in:** `definition/behaviours/colour-scheme.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `choice` | `light`, `dark`, `auto` | yes | The side the page is held to, or auto. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.3 Contrast (Minimum) | Both sides of a brand are held to the same contrast floors by the check. |  |

## copy-text

A press on the button puts words on the clipboard, such as a code or an address. It raises copied once they are there and failed when they are not, so the page can say which in a live region. Use share-link for a link to a page.

- **Other names:** `copy-to-clipboard`, `clipboard`, `copy-button`
- **Defined in:** `definition/behaviours/copy-text.json`
- **Sits on:** an atom whose control is `button`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `text` | string | yes | The words to copy. |

**Raises**

| Event | Carries |
|---|---|
| `copied` | any |
| `failed` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a button, so Enter and Space press it. |  |
| 4.1.3 Status Messages | It moves no focus and says itself whether it worked, by copied and failed. | Words in a live-region that say it was copied, or that it was not. |

## count-left

Says how many more characters fit in a field. It raises count when the page is first drawn and each time the words change, with how many are used and left, whether few are left, and how many are too many. It stops nobody from typing on, so a person can paste, see how much is too much, and cut it down.

- **Other names:** `character-count`, `characters-left`, `counter`
- **Defined in:** `definition/behaviours/count-left.json`
- **Sits on:** an atom whose control is `input` or `textarea`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `most` | number | yes | How many characters fit. |
| `warn` | number | no | How many left counts as few. Left out, a fifth of the most, and never above 20. |

**Raises**

| Event | Carries |
|---|---|
| `count` | { used: number, left: number, extra: number, near: boolean, over: boolean } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.3.2 Labels or Instructions | A person sees how much fits before the form refuses it. |  |
| 4.1.3 Status Messages | The number changes with each letter, which nobody wants read aloud. | An announce whose words change only when few are left and when there are too many. |

## dialog-role

Makes the atom a dialog that does not hold the page, such as the panel a popover opens, so a screen reader says what it is and what names it. It is named by the button that opens it, and focus may rest on it when it holds nothing to press. It moves no focus itself: put focus-restore with into beside it. With alert it is an alert dialog, a question that waits for its answer, such as a note in a corner of the screen: name it with title and give focus-restore with into, so focus goes to it.

- **Other names:** `non-modal-dialog`, `popover-dialog`, `panel-role`, `alert-dialog-role`
- **Defined in:** `definition/behaviours/dialog-role.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | no | Whether it is a dialog now. Left out, it always is. |
| `by` | handle | no | The part that names the dialog, as @handle.name: the button that opens it. |
| `alert` | boolean | no | It is an alertdialog: a question the person is asked to answer. Give it a way to answer that is a button. |
| `title` | handle | no | The words that name it, as @handle.name, in place of by, such as the question itself. |
| `describedby` | handle | no | The words that say more, as @handle.name, read after the name. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-labelledby`, `tabindex`, `aria-describedby` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | The panel says it is a dialog, named by its button. |  |
| 2.4.3 Focus Order | Focus can rest on the panel itself, so opening it can move focus into it in order. |  |

## dictate

Makes a button write what a person says into a field. A press starts the browser's own speech recognition, which asks for the microphone, and another press or Escape stops it. Words go in at the caret. It raises listening, heard with each run of words, and failed when the browser could not listen. Where the browser has no speech recognition the button is not shown. Nothing is heard before a press. Some browsers send the sound to their maker to turn it into words, so say so where that matters.

- **Other names:** `speech-to-text`, `voice-input`, `microphone-button`
- **Defined in:** `definition/behaviours/dictate.json`
- **Sits on:** an atom whose control is `button`
- **Keys:** `Escape`
- **Focus:** Stays on the button.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `field` | handle | yes | The text-area or text-field the words go into, as @handle.name. |

**Raises**

| Event | Carries |
|---|---|
| `listening` | { listening: boolean } |
| `heard` | { words: string } |
| `failed` | any |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `aria-pressed`, `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The button starts and stops it with Enter or Space, and Escape stops it. | The field itself, typed in. |
| 4.1.2 Name, Role, Value | The button says whether it is pressed while it listens, and keeps one name. |  |

## disclose

Makes a button show and hide one part of the page. A press raises expand with the open value it asks for; the page sets open. It keeps the button's expanded state and its tie to the part true, and hides the part while it is closed. The part fades in with the brand's motion, and appears at once for a person who asked for less. It can ask once, when first drawn, to start folded or open, by a setting or by the screen's width, and then follows the person. With escape, Escape folds the open part and puts focus back on the button. It may also open under a resting pointer or on keyboard focus, and from a field beside it, never instead of the press. On a link the press follows the link, and a resting pointer and keyboard focus open the part, so the part may hold links and buttons of its own: put it straight after the link, with dismiss on it (the link as its besides) and focus-restore. On a text-field with no button, such as a typed date with a calendar, the field itself opens the part: a press in it, or the Down arrow, which goes into the part, or Alt with the Down arrow, which keeps focus in the field. The field is then heard as a combobox that opens a dialog. A read-only field opens nothing, unless picker says the part is how its value is chosen. Give the part dismiss with the field in besides, and escape.

- **Other names:** `expand-collapse`, `show-hide`, `toggle-section`, `read-only-date-field`
- **Defined in:** `definition/behaviours/disclose.json`
- **Sits on:** an atom whose control is `button` or `a` or `text-field`
- **Keys:** `Escape`
- **Gestures:** hover
- **Focus:** Back to the button when Escape folds the part.
- **Motion:** `motion-quick`, `motion-steady`, none for a person who asked for less

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `open` | boolean | yes | Whether the part is shown. |
| `panel` | handle | yes | The part it shows and hides, as @handle.name. |
| `wide` | `sm`, `md`, `lg`, `xl`, `2xl` | no | A screen step. When first drawn, it asks to be open at or above it and folded under it, then follows open. Where the screen cannot be measured, as on a server, it starts open. |
| `startfolded` | boolean | no | When given, how it starts instead of by the screen: when first drawn, it asks to be folded or open, then follows open. |
| `motion` | `fade`, `rise`, `slide`, `scale`, `unfold`, `unfold-across`, `drop` | no | How the part comes, and goes again before it is hidden: rise from below, drop from above, slide from the start side, unfold from the top, unfold-across from the start side, such as a panel beside its button. settled is raised as the motion ends. Left out, it fades in and goes at once. |
| `pace` | `quick`, `steady`, `slow` | no | How long that takes: the brand's quick or steady motion time, or twice the steady one. Left out, steady. |
| `escape` | boolean | no | Escape in the open part, or on the button, asks to fold it and puts focus back on the button. |
| `hover` | boolean | no | With true a mouse that rests on the button for the brand's --tip-wait also opens the part, and it goes again once the mouse has left both and focus is not in them. A press and the keyboard work as before. |
| `wait` | `none`, `short`, `regular`, `long` | no | With hover, or on a link, how long a mouse rests before the part opens: not at all, a short time, the brand's --tip-wait, or a long time. Left out, regular. |
| `linger` | `short`, `regular`, `long` | no | With hover, or on a link, how long the part stays once the mouse has left both, so it can be moved onto. There is no none, since a part must be able to be pointed at. Left out, regular, the brand's --tip-wait. |
| `onfocus` | boolean | no | With true keyboard focus on the button also opens the part, and focus stays on the button. |
| `picker` | boolean | no | With true, on a text field or the from part, a read-only field opens the part too, because choosing there is how its value is set: a press, the Down arrow, Enter or Space. Left out, a read-only field opens nothing. |
| `from` | handle | no | A second part that opens it, such as a text or date field beside the button, as @handle.name: a press in its field, or Alt with the Down arrow there. The button stays the control a screen reader hears. Give dismiss a besides that holds both. |
| `fromfocus` | boolean | no | With true, focus coming into the from part opens it too, such as a panel of a field a person tabs to. |

**Raises**

| Event | Carries |
|---|---|
| `expand` | { open: boolean } |
| `settled` | { open: boolean } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `aria-expanded`, `aria-controls` |
| typed | `role`, `aria-haspopup` |
| panel | `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | The button says whether its part is open, and which part it opens. |  |
| 2.1.1 Keyboard | It works from the button, so Enter and Space open and close the part. |  |
| 1.4.13 Content on Hover or Focus | What a resting pointer opened stays while the pointer is on the button or the part, and Escape puts it away without moving the pointer or focus. |  |

## dismiss

Lets a person put away what the atom shows, with Escape or a press outside it. A panel opened by a button, named in besides, is also put away when focus leaves both. It closes nothing itself: it raises dismiss, and the page sets the value that shows the atom back to false. On the browser's own modal window it holds the browser's own close, so the page stays the one owner of whether it is open. A part that sits beside what opened it, as a submenu does, is put away by the arrow toward the start too.

- **Other names:** `light-dismiss`, `escape-to-close`, `close-on-outside`
- **Defined in:** `definition/behaviours/dismiss.json`
- **Keys:** `Escape`, `ArrowLeft`, `ArrowRight`
- **Gestures:** press outside

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `stays` | boolean | no | A panel opened by a button stays open when focus moves on, unless what takes focus is wholly under it. Escape and a press outside still put it away. |
| `active` | boolean | yes | Whether there is anything to put away. |
| `outside` | boolean | no | Whether a press outside the atom puts it away. Left out, it does. |
| `besides` | handle | no | A part that counts as inside too, as @handle.name, such as the button that opened it: a press on it is not a press outside, and Escape on it puts the atom away. |
| `side` | `below`, `end` | no | Where the atom sits beside what opened it. With end, as a submenu, the arrow toward the start (Left, or Right in a language read right to left) puts it away too, and goes no further. Left out, below, and only Escape does. |
| `onpick` | boolean | no | With true, picking a radio or an option inside puts it away too, by a press, Enter or Space. The arrow keys, which move between radios, close nothing. |
| `group` | string | no | A name the panels of one set of buttons share, such as site-menu. The panel then stays open while focus is on another button of the group, so Shift with Tab from there goes back into it. It is put away when focus leaves the group, when another panel of the group opens, and by Escape on any of the buttons. A button the panel would hide puts it away. |

**Raises**

| Event | Carries |
|---|---|
| `dismiss` | { reason: any } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Escape puts it away, so a person who cannot press outside it can still close it. |  |
| 2.4.11 Focus Not Obscured (Minimum) | A panel opened by a button is put away when focus leaves it, so it never lies over what has focus. |  |
| 1.4.13 Content on Hover or Focus | What it shows can be put away without moving the pointer or focus. |  |
| 2.4.3 Focus Order | With a group, a panel a person has just left is still there when they go back to it with Shift and Tab. |  |

## double-press

A second, quicker way to what a button beside the words does, such as a double press on a table cell that starts editing it. A double press on the atom presses the button it reads, so there is one action and one state. A double press on a button, a link or a field inside the atom is left to that control. The button is always there, so the keyboard and a person who presses once reach the same thing.

- **Other names:** `double-click`, `dblclick`, `double-click-to-edit`
- **Defined in:** `definition/behaviours/double-press.json`
- **Gestures:** double-press

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `button` | handle | yes | The button that does the same with one press, which is always there. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The button it reads does the same from the keyboard. | The button it reads, reached with Tab and pressed with Enter or Space. |
| 2.5.1 Pointer Gestures | A double press is never the only way. | The button it reads, which does the same with one press. |

## drop-files

Files let go over the atom, or pasted while focus is in it, are given to the file field "field" points at, which tells the page as if they had been chosen there. The field takes as many as it would by itself and only the kinds it accepts, and refused says how many were left out. It raises over as a file is carried over the atom and as it leaves, and fits says whether the field takes what is carried, judged by its kind alone. With words, text let go over the atom or pasted on it raises words. With kinds, an item that is neither a file nor words, such as a card of the page's own, raises item with its kind and what it holds. A file let go beside it does not open in place of the page.

- **Other names:** `dropzone`, `file-drop`, `drag-and-drop-upload`, `paste-image`
- **Defined in:** `definition/behaviours/drop-files.json`
- **Gestures:** drag

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `field` | handle | no | The file-field that takes the files. Left out, files are refused, for a place that takes only words or kinds. |
| `words` | boolean | no | With true, text let go over the atom, or pasted while focus is in it outside a field, raises words with it. |
| `kinds` | list | no | The kinds of item taken besides files and words, the one wanted most first, as a browser names them, such as "application/x-card" or "text/uri-list". Each is taken when it is pasted too. Say beside it how to do the same with a button. |

**Raises**

| Event | Carries |
|---|---|
| `over` | { over: boolean, fits: boolean } |
| `refused` | { count: number } |
| `words` | { value: string } |
| `item` | { kind: string, value: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The file field opens the browser's own chooser with Enter or Space, and files, words and items can be pasted. |  |
| 2.5.7 Dragging Movements | A drag is never the only way. | The file-field it reads, seen inside the atom. |

## edit-keys

For a field that takes the place of the words it changes. It takes focus as it comes, with its words chosen. Enter raises save with the words, or Control with Enter in a field of several lines, and Escape raises giveup. It also sits on a select or a date field, so Escape gives up that editor too. When the field goes, focus goes back to the button that began it.

- **Other names:** `inline-edit`, `click-to-edit`, `editable-text`
- **Defined in:** `definition/behaviours/edit-keys.json`
- **Sits on:** an atom whose control is `input` or `textarea` or `select`
- **Keys:** `Enter`, `Escape`
- **Focus:** In the field as it comes, and on the button that began it as it goes, which the page does.

**Raises**

| Event | Carries |
|---|---|
| `save` | { value: string } |
| `giveup` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Enter saves and Escape gives up. | A button that saves beside the field, for a person who does not know the keys. |
| 2.4.3 Focus Order | Focus goes into the field as it comes and back to what began it as it goes. |  |
| 3.2.2 On Input | Typing changes nothing until the person saves. |  |

## field-helper

For a button that helps a field, such as one that clears it, opens its list or steps its number. The button is taken out of the Tab order because a key does the same from the field, and a press leaves focus in the field. With repeat it presses again and again while held.

- **Other names:** `clear-button`, `step-button`, `repeat-button`, `press-and-hold`
- **Defined in:** `definition/behaviours/field-helper.json`
- **Sits on:** an atom whose control is `button`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `field` | handle | yes | The field it helps, as @handle.name. |
| `key` | `escape`, `up`, `down` | yes | The key that presses it from the field: escape for a clear button, up or down for a step button or one that opens a list. A field that opens its own list with the arrows keeps them, and nothing is added. |
| `repeat` | boolean | no | Held down, by a pointer or by its key, it presses again and again, as a step button does. |
| `quiet` | boolean | no | It shows only while the pointer or focus is on the field. A touch screen always shows it. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Its key does from the field what a press does, so leaving the Tab order takes nothing from a keyboard. |  |
| 2.5.2 Pointer Cancellation | One press acts as the pointer is lifted. Only a held press repeats, and it stops as the pointer leaves or is lifted. |  |
| 1.4.13 Content on Hover or Focus | A quiet one stays while the pointer or focus is on the field, and touch screens show it always. |  |

## filter

Shows only the items of the atom whose words contain what was typed, whatever the letter case, and hides the rest. It tells each item it shows what was typed, so a choice draws those words heavier, and tells the one whose words are exactly what was typed that it is the chosen one, so it draws a tick. With description, an option is also shown when its second line holds the words, and they are drawn heavier there. A divider among the items is shown while nothing is typed and hidden while words narrow the list. It raises filtered with how many items are shown, each time that number changes.

- **Other names:** `narrow`, `search-list`, `type-to-filter`
- **Defined in:** `definition/behaviours/filter.json`
- **Works over:** the blocks in its atom's slots, each known by its key

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `typed` | string | no | What was typed. Left empty, every item with words is shown. |
| `description` | boolean | no | With true an option's second line is searched too. |

**Raises**

| Event | Carries |
|---|---|
| `filtered` | { count: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| items | `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.3.1 Info and Relationships | An item that does not fit is hidden from everyone, so a screen reader counts only the items that are shown. |  |
| 1.4.1 Use of Color | The typed words are drawn heavier and the chosen item has a tick, so neither is shown by colour alone. |  |

## focus-place

Makes the atom a place the keyboard's focus can rest, one stop in the Tab order, such as a note or the corner the notes stand in, named for a screen reader. With keys, such as F8, they move focus to it from anywhere on the page.

- **Other names:** `focus-target`, `landmark-hotkey`, `jump-to-notifications`
- **Defined in:** `definition/behaviours/focus-place.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `keys` | string | no | Keys that move focus here: a function key such as F8, or one of Mod, Control, Alt or Meta, then + and a key. |
| `label` | string | yes | What a screen reader calls the place. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `tabindex`, `role`, `aria-label`, `aria-keyshortcuts` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The place is reached with Tab as well as with its keys. |  |
| 2.1.4 Character Key Shortcuts | The keys are a function key or hold Mod, Control, Alt or Meta. |  |
| 2.4.7 Focus Visible | The product's focus ring is drawn on it. |  |

## focus-restore

Puts focus back where it was. When active turns true it notes the control that had focus; when active turns false it moves focus back to that control, if it is still on the page and focus has not moved on to something else outside the atom. A person who closes a window or a menu carries on from where they were. With into, it also moves focus into the atom when active turns true: onto the atom itself when it can take focus, such as a popover's panel that is a dialog, else to the first thing inside to press.

- **Other names:** `return-focus`, `restore-focus`
- **Defined in:** `definition/behaviours/focus-restore.json`
- **Focus:** Into the atom when active turns true and into is set; back to the control that had it before, when active turns false.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether the atom has taken a person somewhere else. |
| `into` | boolean | no | With true, focus moves into the atom when active turns true, so Tab and Escape start from inside it. Left out, focus stays where it was. |
| `to` | handle | no | With into, the part inside that takes focus, as @handle.name: the one stop of a grid or a list in it, such as the picked day of a calendar, or the first thing in it to press. Left out, a node inside marked focusfirst, else the atom itself or the first thing inside to press. |
| `back` | handle | no | The part focus goes to when active turns false, as @handle.name, in place of the control that had it before. |
| `giveback` | boolean | no | With false focus is never put back: with into, a part takes focus as it opens and that is all. Left out, focus goes back. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.4.3 Focus Order | Focus returns to the control that opened the atom, so the order a person moves in stays the order of the page. |  |

## fold-overflow

Keeps the items of a row that wraps on one line. Those that do not fit are hidden, and fold is raised with their keys, so the page lists the same ones in a menu. The part "more" points at, which holds that menu, is shown only while something is folded. It looks again when the row's width or its items change.

- **Other names:** `priority-nav`, `overflow-menu`, `responsive-toolbar`
- **Defined in:** `definition/behaviours/fold-overflow.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Focus:** When the item with focus is folded, the menu's button.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `more` | handle | yes | The part that holds the menu of what does not fit. It is hidden while everything fits. |
| `rows` | `1`, `2`, `3` | no | How many lines are kept before folding. Left out, 1. |
| `from` | `end`, `start` | no | Which items fold first. Left out, the end. |

**Raises**

| Event | Carries |
|---|---|
| `fold` | { keys: list of string, count: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| items | `hidden` |
| more | `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.10 Reflow | In a narrow place, or with the page zoomed in, the row stays one line and nothing scrolls sideways. |  |
| 2.4.3 Focus Order | What is folded is out of reach in the row and in reach in the menu, never both. | A menu in the part "more" points at that lists each item whose key is folded. |

## fold-when-narrow

Folds the atom away behind a button when the screen, or the container around it, is narrow, as a row of links becomes a menu on a phone. While folded, the button shows it and hides it, and Escape hides it again. When wide, the atom is always shown and the button is hidden. Folding by a container is drawn by CSS, so a page a server drew is folded before any script runs.

- **Other names:** `collapse-on-mobile`, `responsive-menu`, `hamburger`
- **Defined in:** `definition/behaviours/fold-when-narrow.json`
- **Keys:** `Escape`
- **Focus:** Back to the button when Escape hides the folded atom.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `toggle` | handle | yes | The button that shows the atom while it is folded, as @handle.name. |
| `open` | boolean | yes | Whether the folded atom is shown. |
| `over` | `start`, `end` | no | With it, the open folded atom is laid over the page as a sheet from that side, with the backdrop behind it, while what is measured is the screen. A press beside it or Escape puts it away. Give it dialog-role and trap-focus, and a button in it that closes it, so it is a dialog a person can leave. |
| `within` | `screen`, `container` | no | What is measured: the screen's width, or the width of the nearest size container around the atom (0055). With container the fold is drawn by CSS from marks the behaviour writes, it holds on a page a server drew before any script runs, and fold is not raised. A node around the atom in the same composition must be marked as a container (IR172). Left out, screen. |
| `below` | `sm`, `md`, `lg`, `xl`, `2xl` | no | The size under which it folds: a screen size, or with within container a container size. Left out, md for the screen and 2xl for a container. |

**Raises**

| Event | Carries |
|---|---|
| `expand` | { open: boolean } |
| `fold` | { folded: boolean } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `hidden` |
| toggle | `aria-expanded`, `aria-controls`, `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.10 Reflow | On a narrow screen or in a narrow place, what would not fit is folded behind one button, so nothing scrolls sideways. |  |
| 4.1.2 Name, Role, Value | The button says whether the folded atom is shown, and which part it shows. |  |

## format-text

Makes a button do one thing to the selection of a rich text editor, such as bold, highlight, a heading, a list, a link, a rule, which side the words are set on, clear formatting or undo. The first heading of a page is the page's own title, so headings here start at heading-2. On a toggle button it also says whether that is on where the selection is. The selection is kept while focus is on the button.

- **Other names:** `editor-toolbar`, `format-selection`, `text-formatting`
- **Defined in:** `definition/behaviours/format-text.json`
- **Sits on:** an atom whose control is `button`
- **Focus:** Stays on the button.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `editor` | handle | yes | The editor, as @handle.name. |
| `command` | `bold`, `emphasis`, `underline`, `strike`, `code`, `link`, `paragraph`, `heading-2`, `heading-3`, `heading-4`, `quote`, `bullets`, `numbered`, `code-block`, `indent`, `outdent`, `undo`, `redo`, `highlight`, `subscript`, `superscript`, `clear`, `rule`, `align-start`, `align-center`, `align-end`, `align-justify` | yes | What the button does. |
| `address` | string | no | For link: the address the selected words link to, such as from a field. With none, the selected words lose their link. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `aria-pressed` |
| control | `aria-controls` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a button, so Enter and Space press it, and the selection it acts on is kept. |  |
| 4.1.2 Name, Role, Value | A toggle button says whether its mark or kind is on, and every button says which box it acts on. |  |

## full-screen

A press on the button shows the part "part" points at over the whole screen, and a press again puts it back, as Escape does. It raises full with the state each time it changes, however it changed, so the page can change the button's words. A browser that cannot do it does not show the button.

- **Other names:** `fullscreen`, `expand-to-screen`, `theatre`
- **Defined in:** `definition/behaviours/full-screen.json`
- **Sits on:** an atom whose control is `button`
- **Focus:** Stays on the button, which is inside the part.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `part` | handle | yes | The part shown over the whole screen. The button must be inside it, so it can be put back. |

**Raises**

| Event | Carries |
|---|---|
| `full` | { full: boolean } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a button, so Enter and Space press it, and Escape puts the part back, which is the browser's own. |  |
| 2.1.2 No Keyboard Trap | Escape always leaves, and the button is inside the part. |  |

## gather-errors

When a form is sent and the browser finds fields that are not right, says all of them in one place. It raises refused with a list, in page order: a key, the field's name and what is wrong, in the words the page or the browser gives. The part "summary" points at then takes focus, and a press on one of the parts "links" points at goes to its field. Each field stays marked as not valid until it is right. A send that goes through raises refused with an empty list.

- **Other names:** `error-summary`, `form-errors`, `validation-summary`
- **Defined in:** `definition/behaviours/gather-errors.json`
- **Sits on:** an atom whose control is `form`
- **Focus:** On the list once it is shown, and on the field whose button in it is pressed.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `summary` | handle | yes | The part that shows the list. It takes focus once it is shown. |
| `links` | parts | yes | The buttons of the list, one for each field, in the list's order. |

**Raises**

| Event | Carries |
|---|---|
| `refused` | { list: list of object, count: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| summary | `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.3.1 Error Identification | Every field that is not right is named, with what is wrong in words. |  |
| 3.3.3 Error Suggestion | The words are the ones the page gave the field, else the browser's. |  |
| 2.4.3 Focus Order | Focus goes to the list, and from there to the field a person picks. |  |
| 4.1.2 Name, Role, Value | Each field listed says it is not valid until it is. |  |

## grid-cells

Makes a table a grid a person moves round cell by cell, as a data grid is. The table is one stop for the Tab key. Where its rows have a depth, from the table's levels, it is a tree grid, and each row says its level and whether it is open. The arrow keys move to the cell beside, Home and End to the first and last cell of the row, and Control with Home or End to the first and last cell of the grid. Left and Right turn round in a language read right to left. A cell that holds a control, such as a header's sort button or a row's box to tick, hands focus to that control. A second control in a column head that opens something or has reveal, such as a column menu, is no Tab stop of its own: Control with Enter on the head presses it. A menu or a dialog open over a cell keeps every key. The arrows on a button that opens something move the grid and do not open it: Enter or Space opens it. It says which column the rows are sorted by, and which way, on that column's header.

- **Other names:** `data-grid-keys`, `grid-navigation`, `cell-focus`
- **Defined in:** `definition/behaviours/grid-cells.json`
- **Sits on:** an atom whose control is `table`
- **Keys:** `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`
- **Focus:** To the cell, or the control in it, the arrow key, Home or End points at.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `sortcolumn` | number | no | The place, counted from 1, of the column the rows are sorted by. Left out or 0, no column is sorted. |
| `direction` | `ascending`, `descending`, `none` | no | Which way the sorted column runs. Left out, none. |
| `startrow` | number | no | The row, counted from 1 with the header row first, whose cell holds the Tab stop until a person moves, such as 2 to start on the first row of days. Left out, the first. |
| `startcolumn` | number | no | The place in that row, counted from 1, of the cell that holds the stop at first. Left out, the first. |
| `sortable` | boolean | no | Whether the columns can be sorted, so every header that is not the sorted one says none. Left out, they cannot, and only the sorted one says its way. |
| `rows` | boolean | no | Whether a whole body row takes focus. Up and Down go between rows, Right goes into the row's cells and Left from the first comes back, Space ticks the row's box and Enter presses its link or button. In a tree, Right opens a closed row, Left closes an open one or goes to the row above it in the tree. |
| `typeahead` | boolean | no | Whether typing goes to the next row whose row header, or first cell with words, starts with what was typed. |

**Raises**

| Event | Carries |
|---|---|
| `move` | { row: number, column: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role` |
| cells | `role`, `tabindex`, `aria-sort` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every cell, and the control in it, is reached with the arrow keys, Home and End, and a column head's second control with Control and Enter. |  |
| 2.4.3 Focus Order | The grid is one stop in the Tab key's path, so a person passes it with one press. |  |
| 4.1.2 Name, Role, Value | The table says it is a grid, each cell what it is, and the sorted column's header which way it runs. |  |

## grid-list

Makes the atom a grid of rows, such as a list of files with buttons, or a set of tags that can be chosen and removed. The whole grid is one stop for the Tab key. Up and Down move between rows, Home and End go to the first and last, the arrow toward the end goes into the row's controls one by one and the arrow toward the start comes back. With orientation horizontal, for rows that stand side by side, the two sideways arrows run through every row and its controls. Enter on a row presses its first link or button, and Space ticks its box. Each item says it is a row, and a row with a box to tick or a pressed button says whether it is selected. With typeahead, typing goes to the next row whose words start with the letters. For a long list an API pages, use the paged-list recipe.

- **Other names:** `row-list`, `tag-group`, `data-list`, `rich-list`
- **Defined in:** `definition/behaviours/grid-list.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`, `Enter`, `Space`
- **Focus:** To the row, or the control in it, the arrow key, Home or End points at.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `label` | string | no | What a screen reader calls the grid. Give label or labelledby. |
| `labelledby` | handle | no | The part that names the grid, as @handle.name. Give label or labelledby. |
| `orientation` | `vertical`, `horizontal` | no | Which way the rows stand. Left out, vertical: one under another. |
| `current` | string | no | The key of the row that holds the Tab stop until a person moves. Left out, the first. |
| `typeahead` | boolean | no | Whether typing goes to the next row whose words start with what was typed. Put the row's name first in it. A field in a row keeps its letters. |

**Raises**

| Event | Carries |
|---|---|
| `move` | { key: string, index: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-label`, `aria-labelledby`, `aria-multiselectable` |
| items | `role`, `tabindex`, `aria-selected` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every row, and every control in one, is reached with the arrow keys, Home and End. |  |
| 2.4.3 Focus Order | The grid is one stop in the Tab key's path, so a person passes it with one press. |  |
| 4.1.2 Name, Role, Value | It says it is a grid, with its name, each row and cell what it is, and whether a row is selected. |  |

## hold-focus

A press with a mouse, pen or finger on the button leaves focus in the part it points at, with the caret where it was, such as a button that shows a password inside its field. A press by key leaves focus on the button. With move, any press, by key too, takes focus to the part, such as a button that goes to a list further down.

- **Other names:** `keep-focus-on-press`, `no-focus-steal`
- **Defined in:** `definition/behaviours/hold-focus.json`
- **Sits on:** an atom whose control is `button`
- **Focus:** Stays in the part, or goes to it, on a press by pointer.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `to` | handle | yes | The part that keeps or takes focus, as @handle.name. |
| `move` | boolean | no | With true every press, by key too, takes focus to the first thing to press in the part, or to the part when it holds nothing to press. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.4.3 Focus Order | The button stays a stop for the Tab key, and a press by key moves focus nowhere. |  |
| 3.2.2 On Input | It moves focus only to the part it was given, on a press the person made. |  |

## hold-page

While active, the page behind the atom does not scroll, as when a modal window is open. The page keeps its place, and the room its scrollbar took stays reserved, so nothing on it shifts when the bar goes. The atom is not made modal: the rest of the page is not put out of reach of the keyboard or a screen reader. Every atom that holds the page names its own brand setting with setting: menu reads --menu-hold-page, select reads --select-hold-page and popover reads --popover-hold-page, and the brand turns the hold off for that kind with free. A new kind of box that holds the page adds its word here and its own setting, so a brand can free one kind and keep another. The atom must fit the window and scroll inside itself when it is taller, as anchor-position makes the atom it places do, so nothing is out of reach. Several open atoms hold the page once, and it is freed when the last one closes or goes.

- **Other names:** `scroll-lock`, `lock-scroll`, `freeze-page`
- **Defined in:** `definition/behaviours/hold-page.json`
- **Focus:** None: it moves no focus, and focus return stays with focus-restore.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether the atom is open and holds the page. |
| `setting` | `menu`, `select`, `popover` | yes | Which brand setting can free the hold: menu for --menu-hold-page, select for --select-hold-page, popover for --popover-hold-page. Each holds unless the brand sets it to free. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.10 Reflow | The atom fits the window and scrolls inside itself when it is taller, at 400% zoom or 320 pixels wide, so what the held page hides is never needed. | A brand that turns the hold off with --menu-hold-page or --select-hold-page free leaves the page scrollable. |
| 2.1.1 Keyboard | Escape closes the atom beside it and frees the page; the page was never put out of reach of the keyboard. |  |

## hold-place

Keeps the atom where it is in the window, once a person has used it, while what is above it changes height, such as page links under a table whose rows change. It lets go when the person scrolls or uses something else.

- **Other names:** `scroll-anchor`, `stable-pagination`, `no-layout-jump`
- **Defined in:** `definition/behaviours/hold-place.json`

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.2.3 Consistent Navigation | The links a person is pressing stay where they were, so the next press lands where the last one did. |  |

## hold-together

Holds every button inside the atom while the press of one of them is saving, such as a star and a pass on one row that change the same record. The others ignore presses, keep focus and look as they were, and each is free once the save ends, worked or failed. Put it on the row or stack round the buttons of one item, inside what a list repeats, so the rest of the list stays free. It holds buttons and toggle buttons, at any depth of composition, and no other control.

- **Other names:** `shared-save`, `disable-while-saving`, `button-group-pending`, `one-at-a-time`, `mutex`
- **Defined in:** `definition/behaviours/hold-together.json`
- **Focus:** None: it moves no focus, and a held button keeps the focus it has.

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | After the brand's short wait each held button says aria-busy and aria-disabled, as the pressed one does, and stops saying so when the save ends. |  |
| 2.4.3 Focus Order | A held button stays in the Tab order, so focus is never lost while a save is out. |  |

## hold-unsaved

Keeps a form a person has changed and not sent from being lost by a slip. It raises unsaved with true at the first change, and with false once a send has worked. In between, closing the tab has the browser ask, in its own words, and a press on a link that would leave the page is held: leave is raised with the link's address, so the page asks in its own window. A press on a link inside the part "asking" points at goes through.

- **Other names:** `unsaved-changes`, `leave-guard`, `dirty-form`
- **Defined in:** `definition/behaviours/hold-unsaved.json`
- **Sits on:** an atom whose control is `form`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `asking` | handle | yes | The window that asks whether to leave. A link in it is let through. |

**Raises**

| Event | Carries |
|---|---|
| `unsaved` | { unsaved: boolean } |
| `leave` | { to: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.3.4 Error Prevention (Legal, Financial, Data) | A slip does not lose what a person has written: they are asked first. |  |
| 3.2.5 Change on Request | The page is left only when the person says so. |  |

## hover-tip

Makes the atom a short note about another part, shown while that part is pointed at or has keyboard focus. Focus shows it at once; a resting pointer shows it after the brand's --tip-wait, so a pointer passing over does not flash it. Leaving waits as long before it goes, and the pointer may move onto the note meanwhile and keep it. Escape puts it away without moving focus or the pointer. It raises show with the open value it asks for, and the composition sets open. It is not named toggle, because the browser fires its own toggle event on a panel in the top layer. The note is tied to the part's first control, so a screen reader reads it after the control's own name.

- **Other names:** `tooltip-behaviour`, `describe-on-hover`, `hint-on-focus`
- **Defined in:** `definition/behaviours/hover-tip.json`
- **Keys:** `Escape`
- **Gestures:** hover

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `open` | boolean | yes | Whether the note is shown. |
| `trigger` | handle | yes | The part the note is about, as @handle.name: pointing at it or giving it focus shows the note. |
| `focusonly` | boolean | no | With true only focus shows the note, such as a note on a field while a person types in it. A resting pointer does nothing. There is no way to show it by the pointer alone, which a keyboard could not reach. |
| `wait` | `none`, `short`, `regular`, `long` | no | How long a resting pointer waits before the note shows: not at all, a short time, the brand's --tip-wait, or a long time. Left out, regular. |
| `linger` | `short`, `regular`, `long` | no | How long the note stays once the pointer leaves, so it can be moved onto. There is no none, since a note must be able to be pointed at. Left out, regular, the brand's --tip-wait. |
| `warm` | boolean | no | Shows at once while another note is shown or has just gone, so a row of notes is read without waiting at each. |

**Raises**

| Event | Carries |
|---|---|
| `show` | { open: boolean } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `hidden` |
| trigger | `aria-describedby` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.13 Content on Hover or Focus | Escape puts it away without moving the pointer or focus, the pointer can move onto it without it going, and it stays until the pointer or focus leaves. |  |
| 2.1.1 Keyboard | Focus shows it as a pointer does, so a keyboard reaches every word in it. |  |
| 4.1.2 Name, Role, Value | It is a tooltip, and describes the control it is about. |  |

## join-form

Puts every control inside the atom into the form of this name, wherever that form is on the page, such as a filter in a side bar or a Save button in a window's footer. Each value is sent with that form, Enter in a field sends it, and a button with submits or resets acts on it. Give the form atom the same name. It also tells the atom when the form its controls are in is sent or reset, with formsent and formreset. With no name it only tells, about the form the atom stands in, such as one the site wrote itself: a password field can then hide again.

- **Other names:** `form-attribute`, `form-elsewhere`, `external-submit-button`
- **Defined in:** `definition/behaviours/join-form.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `form` | string | no | The name of the form, as the form atom's name. Left out, the atom joins none. |

**Raises**

| Event | Carries |
|---|---|
| `formsent` | any |
| `formreset` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.3.1 Info and Relationships | The browser ties each control to its form, so it is checked and sent with it. |  |
| 2.1.1 Keyboard | Enter in a field sends the form, and the buttons are pressed with Enter or Space. |  |

## keep-apart

Two number controls inside the atom never pass each other, such as the two ends of a range. The one a person moves stops at the other, or "gap" short of it. The other never moves by itself. It raises pair with both numbers when the page is first drawn and as either moves.

- **Other names:** `range-slider`, `min-max`, `two-thumbs`
- **Defined in:** `definition/behaviours/keep-apart.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `low` | handle | yes | The control of the lower number, such as a slider or a number-field. |
| `high` | handle | yes | The control of the higher number. |
| `gap` | number | no | How far apart they stay. Left out, 0. |

**Raises**

| Event | Carries |
|---|---|
| `pair` | { low: number, high: number } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Each is the browser's own control, moved with its own keys, and held the same way. |  |
| 3.3.1 Error Identification | A range that ends before it begins cannot be given, so there is no error to explain. |  |
| 4.1.2 Name, Role, Value | Each control says its own value. The value a screen reader reads is the one held. |  |

## keep-awake

While active, the device does not dim or lock its screen for want of a touch, as when a person follows a recipe or shows a ticket at a door. It asks again when the page comes back from the background. It raises awake with true once the screen is held, and with false when the browser cannot, will not, or lets go of it by itself, so a button never says what is not so.

- **Other names:** `wake-lock`, `screen-on`, `no-sleep`
- **Defined in:** `definition/behaviours/keep-awake.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether to hold the screen on. Start it from a press: it uses the battery. |

**Raises**

| Event | Carries |
|---|---|
| `awake` | { awake: boolean } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.2.1 Timing Adjustable | The time before the screen goes dark is set aside when the person asks. | A button that turns it on and off, off at the start. |

## list-files

Tells the page what files a file field holds, each time that changes: each one's name, its size and how much of it is sent. It raises list, and the page draws the list from blocks of its own, with a file-preview for a picture. A file larger than maxsize is taken out, and the event says how many were. No file is kept in state.

- **Other names:** `chosen-files`, `upload-queue`, `max-file-size`
- **Defined in:** `definition/behaviours/list-files.json`
- **Sits on:** an atom whose control is `input`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `maxsize` | number | no | The largest each file may be, in megabytes of a million bytes. Left out, any size. The backend must check it again. |
| `sent` | number | no | How much of the whole send has gone, out of 100, when the site's own code uploads and knows. Each file is given its part of it by size, in turn. Left out, no file is said to be sending. |

**Raises**

| Event | Carries |
|---|---|
| `list` | { files: list of object, refused: number } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.3.1 Error Identification | The event says how many files were too large, so the page can say so in words. |  |

## live-region

Makes the atom a live region, so a screen reader says what arrives in it without moving focus. Polite, the default, is said when the reader is free; assertive is said at once and is for what cannot wait. Put it on an atom that is on the page before anything arrives in it, such as the stack a toast appears in.

- **Other names:** `aria-live`, `status-region`, `announcer`
- **Defined in:** `definition/behaviours/live-region.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `urgency` | `polite`, `assertive` | no | How soon a screen reader says what arrives. Polite waits until it is free; assertive says it at once. Left out, polite. |
| `newonly` | boolean | no | Says only what arrives, not the whole region again, such as the newest of several messages. |
| `kind` | `status`, `alert`, `log` | no | What the region is. A log is a run of entries with new ones added at the end, such as messages, and is said politely. An alert is said at once. Left out, a status, or an alert when urgency is assertive. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-live`, `aria-atomic`, `aria-relevant` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.3 Status Messages | What arrives in it is said by a screen reader without taking focus. |  |

## live-value

Keeps a field's words and the composition in step. It raises value with the words in the field each time they change, as a person types or picks, so the composition can hold them while they are typed. When the page gives the field new words, they go in the field once, and typing is never overwritten by a value that did not change.

- **Other names:** `typed-value`, `input-value`, `as-you-type`
- **Defined in:** `definition/behaviours/live-value.json`
- **Sits on:** an atom whose control is `input` or `textarea`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `value` | string | no | Words the page gives the field. They go in the field when they change, and only then. |

**Raises**

| Event | Carries |
|---|---|
| `value` | { value: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | The words in the field are the field's own value, which a screen reader reads, never a copy drawn beside it. |  |
| 3.2.2 On Input | Typing only tells the composition what is typed. Nothing moves focus or changes the page around the field. |  |

## mark-busy

Marks what the atom holds as busy while newer contents are on their way, such as the rows of a list while its next page loads. What is there stays, and a screen reader is told it is about to change.

- **Other names:** `aria-busy`, `loading-rows`, `stale-while-loading`
- **Defined in:** `definition/behaviours/mark-busy.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `busy` | boolean | no | Whether newer contents are on their way. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `aria-busy` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | That the contents are about to change is in the control's state, not shown by its look alone. |  |

## mark-current

Marks which item of a set is the current one, such as the page a person is on in a list of links, or the step they are at. A screen reader says it. Only the one item is marked. It owns the mark on every item it works over, so a link that would mark itself leaves it to the behaviour.

- **Other names:** `aria-current`, `active-link`, `current-page`, `current-step`
- **Defined in:** `definition/behaviours/mark-current.json`
- **Works over:** the blocks in its atom's slots, each known by its key

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `current` | string | no | The key of the current item, as its list gives it. Give current or last, never both (IR171). |
| `last` | boolean | no | The last item is the current one, as the page being shown ends a trail back up from it. Give current or last, never both (IR171). |
| `kind` | `page`, `step`, `location`, `true` | no | What current means here. Left out, page. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| items | `aria-current` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.3.1 Info and Relationships | Which item is current is in the page's structure, not shown by its look alone. |  |
| 4.1.2 Name, Role, Value | The current item says so to a screen reader. |  |

## mark-in-view

In a list of links to parts of the same page, marks the link to the part being read, as the page scrolls. That is the last part whose start has come near the top of the window, or the first when none has. It moves neither the page nor focus, and says nothing aloud. change is raised with the id of the part when another comes to be the one read.

- **Other names:** `scroll-spy`, `table-of-contents`, `current-section`
- **Defined in:** `definition/behaviours/mark-in-view.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `line` | `top`, `third`, `middle` | no | How far down the window, or the box, a part's start must come to be the one being read: near the top, a third of the way down or the middle. Left out, third. |
| `box` | handle | no | A box that scrolls with the parts in it, as @handle.name. Left out, the page. |

**Raises**

| Event | Carries |
|---|---|
| `change` | { part: string } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| items | `aria-current` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | The link of the part being read has aria-current set to location, and no other link here has it. |  |
| 2.4.5 Multiple Ways | A person sees where they are in a long page, and goes to any part of it with one press. |  |

## marquee

Makes the items of a row go by in one line, round and round, while playing is true, as a strip of logos or short notices does. Still, the row wraps as it is, so everything can be read. It waits under the pointer and stops while focus is inside it. Nothing moves until playing is true, and a person who asked for less motion gets no movement and no play button. Give it items that together are wider than the row.

- **Other names:** `ticker`, `scrolling-logos`, `auto-scroll`
- **Defined in:** `definition/behaviours/marquee.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Gestures:** hover

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `playing` | boolean | yes | Whether the items move. Start it false. |
| `play` | handle | yes | The button that starts and pauses the movement, as @handle.name. |
| `pace` | `quick`, `steady`, `slow` | no | How fast: each item takes a quarter of the brand's --notice-time to pass, half of it or all of it. Left out, steady. |
| `fade` | boolean | no | Whether the items fade out at both sides while they move. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| play | `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.2.2 Pause, Stop, Hide | Nothing moves until playing is true, the play button pauses it, and it waits under the pointer and stops under focus. |  |
| 1.4.10 Reflow | While still the row wraps as it would without this. |  |

**Needs beside it**

- a way to set `playing` back to false (IR153): Movement a person did not stop must be one they can pause: give playing a value the composition or page can set back to false.

## mentions

Makes the atom a list of names for a field you type in. Typing a sign, such as @, at the start of a word opens the list beside the caret, narrowed by what follows. The first name is ready: the Down and Up keys move, Enter or Tab puts it in as the sign, its value and a space, and Escape puts the list away. Backspace just after a mention, or Delete just before it, takes the whole of it. It raises search with what is typed after the sign, so a page can fetch names, and mention with the one put in. A value with a space in it is put in but is not taken away as one piece.

- **Other names:** `at-mention`, `trigger-suggestions`, `tag-people`
- **Defined in:** `definition/behaviours/mentions.json`
- **Sits on:** an atom whose control is `self`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `ArrowDown`, `ArrowUp`, `Enter`, `Tab`, `Escape`, `Backspace`, `Delete`
- **Focus:** Stays in the field. The active name is named by the field and read out, never focused itself.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `field` | handle | yes | The text-area or text-field typed in, as @handle.name. |
| `signs` | string | no | The characters that start a mention, such as "@#". Left out, @. |

**Raises**

| Event | Carries |
|---|---|
| `search` | { sign: string, query: string, open: boolean } |
| `mention` | { sign: string, value: string, words: string } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `hidden`, `aria-label` |
| items | `role`, `id`, `aria-selected`, `hidden` |
| field | `aria-autocomplete`, `aria-controls`, `aria-activedescendant` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every name is reached with the arrow keys and taken with Enter or Tab, from the field. |  |
| 2.1.2 No Keyboard Trap | Escape puts the list away, and Tab then goes on from the field. |  |
| 4.1.3 Status Messages | Each name is read out as it becomes the active one. |  |

## menu-role

Makes the atom a menu of actions and each control in it a menu item, so a screen reader says what they are: a checkbox is an item that ticks, a radio an item picked from several, and the button of a menu placed among the items opens it as a submenu. Words, a divider and a named group are not items: the divider stays a separator and the group stays a group whose blocks are items. The atom is named by the button that opens it. Pressing an action, after its own action is asked for, or Tab, raises done, and the composition puts the menu away; picking a radio raises done too, the one already picked as well, unless keepopen is true; ticking a box keeps it open. Enter takes either, as Space does. Tab then goes on to wherever it was going.

- **Other names:** `menu-semantics`, `action-list-role`, `menuitemcheckbox`, `menuitemradio`, `submenu`
- **Defined in:** `definition/behaviours/menu-role.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `Tab`, `Enter`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `by` | handle | no | The part that names the menu, as @handle.name: the button that opens it. |
| `hover` | boolean | no | With true a mouse that rests on the row of a submenu, for the brand's --tip-wait, opens it, and one that rests on another row puts it away. Press and the arrow keys work as before. |
| `keepopen` | boolean | no | With true picking a radio keeps the menu open, so several choices can be made in a row. Left out, a pick closes it. A box always keeps it open. |

**Raises**

| Event | Carries |
|---|---|
| `done` | { reason: any } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-labelledby` |
| items | `role` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | The list says it is a menu, named by its button, and each item says it is a menu item, one that ticks and whether it is ticked, or one picked from several and whether it is picked. |  |
| 1.3.1 Info and Relationships | A named group of items stays a group, and a divider stays a separator, so the menu's parts are told apart without sight. |  |
| 2.1.1 Keyboard | An item that ticks takes Enter as well as Space. |  |
| 2.1.2 No Keyboard Trap | Tab leaves the menu and puts it away. |  |

## menubar-role

Makes the atom a bar of menus, as an editor's File, Edit and View. The buttons that open the menus are the bar's items and one stop for the Tab key. Left and Right move between them and wrap round, turning round in a language read right to left; Home and End go to the ends. With a menu open, Left and Right close it and open the next, so the open menu is carried across the bar. Each menu still opens, closes and moves inside itself as a menu does.

- **Other names:** `menubar-keys`, `menubar-semantics`
- **Defined in:** `definition/behaviours/menubar-role.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `ArrowLeft`, `ArrowRight`, `Home`, `End`
- **Focus:** To the button the arrow key, Home or End points at, or into the next menu when one is carried across.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `hover` | boolean | no | With true, and one menu of the bar open, a mouse over another button carries the open menu to it. Press and the arrow keys work as before. |
| `label` | string | no | What a screen reader calls the bar, such as "Editor". Give label or labelledby. |
| `labelledby` | handle | no | The part that names the bar, as @handle.name. Give label or labelledby. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-label`, `aria-labelledby` |
| items | `role`, `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every menu of the bar is reached with Left and Right, Home and End, and opened with Enter, Space or Down. |  |
| 2.4.3 Focus Order | The bar is one stop in the Tab key's path, so a person passes it with one press. |  |
| 4.1.2 Name, Role, Value | The bar says it is a menu bar, with its name, and each button says it is a menu item that opens a menu, and whether it is open. |  |

## move-between

Sends the items of several lists beside each other, as the columns of a board, from one list to another. It sits on each list, told its own name and where every list is. Alt with the Left or Right key sends the item that has focus to the list on that side. An item that raises send, from a button of its own, goes one list back (by -1) or on (by 1). A drag lets it go over any of them, and the one it is held over raises over, so it can show where to let go. A list may be empty but for a line of words, as a place to drop things is. Each raises move with the item's key, the list it was in and the one it goes to, and the page keeps which list holds what. Focus follows the item to its new list.

- **Other names:** `kanban`, `board`, `transfer-items`, `drag-between-lists`, `drop-items`, `drop-zone-for-items`
- **Defined in:** `definition/behaviours/move-between.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `Alt+ArrowLeft`, `Alt+ArrowRight`
- **Gestures:** drag
- **Focus:** On a button of the moved item, in its new list: the first after a move back, the last after a move on.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `lane` | string | yes | The key of the list it sits on. |
| `lanes` | parts | yes | Every list of the board, in page order. |

**Raises**

| Event | Carries |
|---|---|
| `move` | { key: string, from: string, to: string, moved: list of object } |
| `over` | { over: boolean } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Alt with an arrow key sends the item that has focus, and so does a button in it. |  |
| 2.5.7 Dragging Movements | A drag is never the only way. | A button in each item for each way it can go, which raises send with by set to -1 or 1. |
| 2.4.3 Focus Order | Focus goes with the item to its new list, to a button in it. |  |

## move-panel

Makes a button move a panel anywhere over the page, kept inside the window. A drag follows the pointer, the arrow keys move it by a step, Home puts it back, and a press without a drag takes it to each corner in turn and then back. At an overlay it moves the window, which should leave the page usable (modal false).

- **Other names:** `floating-window`, `draggable-panel`, `drag-anywhere`
- **Defined in:** `definition/behaviours/move-panel.json`
- **Sits on:** an atom whose control is `button`
- **Keys:** `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `Enter`
- **Gestures:** drag

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `part` | handle | yes | The panel it moves, or an overlay, whose window it moves. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The arrow keys move it, Home puts it back, and Enter and Space take it to each corner in turn. |  |
| 2.5.7 Dragging Movements | A press without a drag takes it to each corner in turn, so a drag is never the only way. |  |
| 2.4.11 Focus Not Obscured (Minimum) | It can be moved off what has focus, and the window it moves is closed by Escape. |  |

## one-track

Lays the sliders inside the atom on one track with a thumb each, such as a lowest and a highest price or the three edges of a budget, filled from the first to the last. No thumb passes its neighbour, or comes nearer than gap. A press on the track moves the nearest thumb. Each is still its own slider with its own field-label, so give each a name. Put only sliders inside, all with the same min and max, lowest first.

- **Other names:** `range-slider`, `two-thumbs`, `multi-thumb`, `dual-range`
- **Defined in:** `definition/behaviours/one-track.json`
- **Works over:** the blocks in its atom's slots, each known by its key

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `gap` | number | no | How far apart neighbours stay. Left out, 0. |
| `pass` | boolean | no | With true, a thumb may go past its neighbour, the fill runs from the lowest to the highest, and gap is not held. |

**Raises**

| Event | Carries |
|---|---|
| `pair` | { low: number, high: number } |
| `moved` | { index: number, value: number } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Each thumb is the browser's own slider, its own stop for the Tab key, moved with its own keys. |  |
| 2.5.7 Dragging Movements | A press on the track moves the nearest thumb, and the keys move each, with no drag. |  |
| 4.1.2 Name, Role, Value | Each slider says its own name and value. |  |
| 3.3.1 Error Identification | A range that ends before it begins cannot be given, so there is no error to explain. |  |

## open-at-last

The button that opens a list, as a menu button is. The Down arrow on it opens the list, and the Up arrow opens it at its last item. When the list opens, by a press or an arrow, focus goes to its first item, or to its last after the Up arrow, or to the chosen option of a list that has one, as a select does. It says what the button opens. A button that opens a menu beside it, as a submenu's does, opens it with the arrow toward the end instead, and leaves Down and Up to the list it sits in. On a disabled button the arrows open nothing. On the button of a list box, a letter opens the list at the choice that starts with it.

- **Other names:** `menu-button`, `open-at-end`, `arrow-to-open`
- **Defined in:** `definition/behaviours/open-at-last.json`
- **Sits on:** an atom whose control is `button`
- **Keys:** `ArrowDown`, `ArrowUp`, `ArrowRight`, `ArrowLeft`, `Home`, `End`, `letters`
- **Focus:** To the first item of the list when it opens, to its last after the Up arrow, or to the chosen option of a list that has one.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `open` | boolean | yes | Whether the list is open. |
| `panel` | handle | yes | The part that holds the list, as @handle.name. |
| `onfocus` | boolean | no | With true the list shows as soon as the button has keyboard focus, and focus stays on the button until an arrow key moves it in. A press by a mouse does not count as focus. |
| `itself` | boolean | no | With true focus goes to the list itself as it opens, and the arrows, Home and End go to an item from there. The Up arrow on the button still goes to the last item. |
| `popup` | `menu`, `listbox`, `tree`, `grid`, `dialog`, `none` | no | What the button opens, said to a screen reader. Left out, a menu. None is for a panel of links or other content that is none of these: the arrows still move into it. |
| `side` | `below`, `end` | no | Where the list opens. With end, beside the button, as a submenu: the arrow toward the end (Right, or Left in a language read right to left) opens it, and Down and Up are left alone. Left out, below. |

**Raises**

| Event | Carries |
|---|---|
| `expand` | { open: boolean } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `aria-haspopup` |
| panel | `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The arrow keys open the list at either end, as Enter and Space open it at the start. |  |
| 4.1.2 Name, Role, Value | The button says what it opens. |  |

**Needs beside it**

- the behaviour `disclose` on the same atom: The arrows only open the list; a press must open and close it too, and the button must say whether it is open.

## open-by-itself

Asks for an overlay to be opened when nobody pressed for it: after a time, once the page is scrolled a way, or when the mouse leaves the page at its top. It raises due, and the composition answers with { "open": "<the overlay's handle>" }. It asks once for one reader, then not again for days. It waits while a person types in a field and while anything else is open over the page. The overlay closes by Escape and by its own button, and focus goes back.

- **Other names:** `popup-trigger`, `exit-intent`, `timed-popup`, `scroll-popup`
- **Defined in:** `definition/behaviours/open-by-itself.json`
- **Sits on:** an atom whose control is `dialog`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `after` | `short`, `long` | no | Opens after a time on the page: the brand's --popup-wait-short or --popup-wait-long. |
| `scrolled` | `quarter`, `half`, `most` | no | Opens once the page is scrolled this far down. |
| `leaving` | boolean | no | Opens when the mouse leaves the page at its top. A finger and a keyboard never do. |
| `days` | number | no | How many days before it is shown to the same reader again. Left out, 30. |
| `name` | string | no | What it is remembered by on every page of the site, such as its title. Left out, all windows with no name are remembered as one. |

**Raises**

| Event | Carries |
|---|---|
| `due` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.2 No Keyboard Trap | Escape closes it, and so does its own close button. |  |
| 2.4.3 Focus Order | Focus goes into it as it opens and back where it was when it closes. It never opens while a person types in a field. |  |
| 2.2.4 Interruptions | It interrupts once for a reader, then not again for days, and never over something already open. |  |

## open-context

The ways a person asks for the menu of a thing itself: the second button of a mouse, the menu key, Shift with F10, and a finger held on it. Each raises openmenu, which the page answers as it answers a press on the menu's own button, so there is one menu. The browser's own menu stays on a link, in a field and on words the person has chosen.

- **Other names:** `context-menu`, `right-click`, `long-press`
- **Defined in:** `definition/behaviours/open-context.json`
- **Keys:** `ContextMenu`, `Shift+F10`
- **Gestures:** hold

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `button` | handle | yes | The button that opens the same menu, which is always there. |

**Raises**

| Event | Carries |
|---|---|
| `openmenu` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The menu key and Shift with F10 open it, and so does the button. |  |
| 2.5.1 Pointer Gestures | A hold and a second press are never the only way. | The button it reads, seen beside the thing, which opens the same menu with one press. |

## pan-zoom

Draws the first block in a frame larger and moves it about in it, as a map or a close look at a picture is. The page holds the size: two fingers, the wheel with Control held, and the plus, minus and 0 keys raise zoom with the size asked for. While it is larger, a drag or an arrow key moves it, and a press with no drag brings that point to the middle. It never moves past its own edges. At its own size it holds nothing back, so a finger still scrolls the page.

- **Other names:** `zoomable`, `pinch-zoom`, `magnify`
- **Defined in:** `definition/behaviours/pan-zoom.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `+`, `-`, `0`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`
- **Gestures:** drag, pinch
- **Focus:** The frame is one stop, since the arrow keys move what is in it.
- **Motion:** `motion-quick`, none for a person who asked for less

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `zoom` | number | yes | How large it is drawn: 1 as it comes, 2 twice as large. |
| `most` | number | no | The largest it may be. Left out, 4. |
| `label` | string | yes | What a screen reader calls the frame, such as "Floor plan, zoom and move". |

**Raises**

| Event | Carries |
|---|---|
| `zoom` | { zoom: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `role`, `tabindex`, `aria-label` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The plus, minus and 0 keys change the size and the arrow keys move it. |  |
| 2.5.1 Pointer Gestures | Two fingers are never the only way to change the size. | Buttons that set the same size with one press each. |
| 2.5.7 Dragging Movements | A drag is never the only way to move it: a press brings the point pressed to the middle. |  |
| 4.1.2 Name, Role, Value | The frame takes focus, so it is a named group. |  |

## pick-one

Makes the atom a named group of radios a person picks one of, such as month or year. The atom is the radio group, named by its label. The radios keep their real inputs, so the browser keeps one picked, the arrow keys move between them, and the Tab key stops once on the group. Use select-one for tabs that show a panel.

- **Other names:** `radiogroup`, `radio-group`, `single-choice`
- **Defined in:** `definition/behaviours/pick-one.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `label` | string | no | What a screen reader calls the group, such as "Billing". Give label or labelledby. |
| `labelledby` | handle | no | The part that names the group, such as a heading, as @handle.name. Give label or labelledby. |
| `orientation` | `horizontal`, `vertical` | no | Says which way the radios run, and only those arrows move between them. Left out, all four arrows move, as the browser does. |
| `holdenter` | boolean | no | With true Enter on a radio does nothing, where the browser would send the form. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `role`, `aria-label`, `aria-labelledby`, `aria-orientation` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.3.1 Info and Relationships | The radios are one group in the page's structure, with one name. |  |
| 4.1.2 Name, Role, Value | The group says it is a radio group and its name; each radio says whether it is picked. |  |
| 2.1.1 Keyboard | The radios' own inputs move with the arrow keys and keep one picked. |  |

## pick-option

Makes the atom a list of options a person picks from, as a listbox the page draws itself: opened by a button, as a select, or standing on the page. Options may stand in named groups, each an option-group, and words or dividers among them are not options. The list is a listbox and each option an option, the chosen ones marked and drawn with a tick. With by, the button is heard as the field, named by the same label, with the chosen words as its value. A standing list opens at its chosen option, in a panel too, and where it stands in a scroll-box, such as a column of hours, the box scrolls to it. With multiple, any number may be chosen, a press ticks or unticks one, and the list says it takes several. Enter, Space or a press on an option raises choose with the option's value and every chosen one; the composition keeps them and closes the list. A disabled option is reached and read and cannot be chosen. Moving between options is roving-focus's, and typing a letter type-ahead's.

- **Other names:** `listbox`, `listbox-role`, `select-only-combobox`, `custom-select-list`
- **Defined in:** `definition/behaviours/pick-option.json`
- **Sits on:** an atom whose control is `self`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `Enter`, `Space`, `Tab`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `value` | string | no | The value of the chosen option. Left out or not found, none is chosen. |
| `field` | string | no | The name of the field on the page. The button takes it, so a field-hint or a field-error with the same "for" is read with it, and an error marks it as not valid. |
| `by` | handle | no | The button that opens the list, as @handle.name. It is heard as the field. Left out, the list stands on the page. |
| `labelledby` | handle | yes | The part that names the field, such as its label, as @handle.name. It names the list and the button. |
| `multiple` | boolean | no | With true any number of options may be chosen. Left out, one. |
| `chosen` | list | no | With multiple, the values of the chosen options. A person's picks are kept until the page gives a new list. |
| `tabtakes` | boolean | no | With true, Tab on an option chooses it and goes on, as some listboxes do. Only with one choice. |
| `lettertakes` | boolean | no | With true, a letter on the closed button picks the next choice that starts with it, as a browser's own select does: the list stays closed and a screen reader hears the choice. Left out, a letter opens the list at the match. Only with one choice. |
| `required` | boolean | no | A choice must be made: the form the list sits in is not sent without one, and says why under it, or in a field-error for the same field with atsend. The label takes the brand's required mark. |
| `invalid` | string | no | The words said when a required list has no choice. Left out, the browser's own. |
| `chosenat` | `top`, `middle` | no | Where the chosen option of a standing list that scrolls stands as it opens: in the middle, the default, or at the top. |
| `disabled` | boolean | no | The list stands but nothing in it can be chosen. It is still reached and read, with its reason. For a list behind a button, disable the button. |
| `reason` | string | no | Why the list cannot be used, shown under it and read with it. |

**Raises**

| Event | Carries |
|---|---|
| `choose` | { value: string, words: string, list: list of string, values: list of string } |
| `named` | { words: string, list: list of string } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-labelledby`, `aria-multiselectable`, `aria-orientation`, `aria-disabled`, `aria-describedby`, `aria-invalid`, `aria-required` |
| items | `role`, `aria-selected`, `hidden` |
| by | `role`, `aria-controls`, `aria-labelledby`, `aria-describedby`, `aria-invalid`, `aria-required`, `id` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | An option is picked with Enter or Space, as well as by a press. |  |
| 1.3.1 Info and Relationships | The list and its button carry the field's own label. |  |
| 4.1.2 Name, Role, Value | The button says it is a field that opens a list, with its name and the chosen words; the list says it is a list of options, and each option whether it is the chosen one. |  |

**Needs beside it**

- the behaviour `roving-focus` on the same atom: A person must move between the options with the arrow keys, and only roving-focus does that.

## pick-screen-colour

A press on the button lets a person pick any colour on their screen with the browser's own eye dropper, and raises it as colour, written as #336699. A browser with no eye dropper shows no button, so keep a typed field or a colour area beside it.

- **Other names:** `eye-dropper`, `eyedropper`, `screen-colour-picker`
- **Defined in:** `definition/behaviours/pick-screen-colour.json`
- **Sits on:** an atom whose control is `button`

**Raises**

| Event | Carries |
|---|---|
| `colour` | { value: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a button, so Enter and Space open the picker, and Escape leaves it. |  |

## press-one

Makes the atom a named group of toggle buttons of which at most one is pressed, as a text editor's alignment buttons. Each stays a real button that says whether it is pressed, with its own stop for the Tab key. Pressing one tells the others they are not pressed and raises choose; pressing the pressed one again leaves none pressed, unless keep is set. Use pick-one over radios when the arrow keys should move the choice and the set is one stop for the Tab key.

- **Other names:** `exclusive-toggle`, `toggle-button-group`, `pressed-group`
- **Defined in:** `definition/behaviours/press-one.json`
- **Works over:** the blocks in its atom's slots, each known by its key

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `label` | string | no | What a screen reader calls the group, such as "Alignment". Give label or labelledby. |
| `labelledby` | handle | no | The part that names the group, as @handle.name. Give label or labelledby. |
| `keep` | boolean | no | Whether one stays pressed: pressing the pressed one changes nothing. Left out, it can be unpressed, leaving none. |

**Raises**

| Event | Carries |
|---|---|
| `choose` | { key: string, index: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-label`, `aria-labelledby` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.3.1 Info and Relationships | The buttons are one group in the page's structure, with one name. |  |
| 4.1.2 Name, Role, Value | The group says it is a group and its name; each button says whether it is pressed, and only one is. |  |
| 2.1.1 Keyboard | Each button is its own stop for the Tab key and is pressed with Enter or Space, as any button is, so the behaviour takes no key of its own. |  |

## print-part

A press on the button prints one part of the page, such as a table, a chart or a receipt, and nothing else. It opens the browser's own print window, where the part can also be saved as a PDF.

- **Other names:** `print`, `print-section`, `save-as-pdf`
- **Defined in:** `definition/behaviours/print-part.json`
- **Sits on:** an atom whose control is `button`
- **Focus:** Stays on the button.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `part` | handle | yes | The part printed, as @handle.name. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a button, so Enter and Space press it. |  |

## print-when-asked

Prints one part of the page and nothing else each time a number goes up. It is for a print button that is not in the same composition as what it prints, such as an export menu in a toolbar above a table: the toolbar raises an event, what holds both adds one to a local value or to shared state, and this sits on the part with that value. A button in the same composition as the part uses print-part.

- **Other names:** `print-on-event`, `print-from-toolbar`, `print-from-outside`
- **Defined in:** `definition/behaviours/print-when-asked.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `asked` | number | yes | How many times printing was asked for. A print is made when it goes up, and none for the number it starts with. |
| `part` | handle | no | The part printed, as @handle.name. Left out, the atom it sits on. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It takes no gesture of its own. What asks for the print is a button or a menu item, which keys press. |  |

## reading-direction

Sets which way one part is read, apart from the page's language: left to right, right to left, or as the browser tells from its words.

- **Other names:** `direction`, `dir`, `rtl`, `bidi`
- **Defined in:** `definition/behaviours/reading-direction.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `way` | `ltr`, `rtl`, `auto` | yes | The direction of this part. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.3.2 Meaningful Sequence | The order of the words and controls follows the direction the part is written in. |  |

## remove-item

Delete or Backspace on an item of the atom raises dropitem with its key and its place, and the page takes it from its list. Focus goes to the next item, or the one before. In a field the two keys take away a letter, as always.

- **Other names:** `delete-key`, `removable-items`, `backspace-remove`
- **Defined in:** `definition/behaviours/remove-item.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `Delete`, `Backspace`
- **Focus:** On the next item once one is gone, else on the one before, which the page does for anything with focus that goes.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `mark` | boolean | no | With true the icon at the end of each item is its close mark: a press on it raises dropitem in place of the item's own press, and each item says Delete is its key. Give each item an icon at its end. |

**Raises**

| Event | Carries |
|---|---|
| `dropitem` | { key: string, index: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| items | `aria-keyshortcuts` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The keys do what the item's own button does. | A button in each item that takes it away, so nobody has to know of the keys. |
| 2.4.3 Focus Order | Focus goes to the next item, never back to the top of the page. |  |

## reorder

Lets a person move the items of the atom into another order. Alt with an arrow key moves the item that has focus one place; a press on a move button in an item (an icon-button with move set to up or down) moves it one place; a drag moves it with the pointer. It raises reorder with where the item came from and where it goes, and the keys in the new order; the page or the composition changes the list. A move button that would move its item off an end goes inert in its place, so nothing shifts. Focus stays on the control that was used, or the other move button of the same item when that one is now at an end, and the item slides into place with the brand's motion, at once for a person who asked for less.

- **Other names:** `sortable`, `drag-and-drop`, `rearrange`
- **Defined in:** `definition/behaviours/reorder.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `Alt+ArrowUp`, `Alt+ArrowDown`, `Alt+ArrowLeft`, `Alt+ArrowRight`
- **Gestures:** drag
- **Focus:** Stays on the control that was used: the item, or the move button pressed. When that button is now at an end, the other move button of the same item.
- **Motion:** `motion-quick`, none for a person who asked for less

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `orientation` | `vertical`, `horizontal` | no | Which way the items run. Left out, vertical. |

**Raises**

| Event | Carries |
|---|---|
| `reorder` | { key: string, from: number, to: number, order: list of string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Alt with an arrow key moves the item that has focus, and each move button moves it with one press. |  |
| 2.5.7 Dragging Movements | A drag is never the only way: the keys move an item, and a single press can too. | A control in each item that moves it with one press, such as an icon-button with move, whose press raises the same change. |
| 2.4.3 Focus Order | Focus stays on the control used after its item moves, and a move button at an end is out of reach, never focused. |  |

## resize-parts

Makes a button between two parts of a row share the width between them, or between stacked parts share the window's height, or in a column head of a table size the column. A drag follows the pointer, the arrow keys move it by a step, Home and End go to the ends, and Enter asks for the reset size. Each raises resize with the size asked for, out of 100, and the page keeps it. A row may hold more than two parts. In a place too narrow for parts side by side they stand one under the other, and the part "controls" points at is hidden. With part at an overlay it sizes a sheet or a drawer from its free edge. With points it rests only at those sizes, and with collapsible a part can be folded away. A double press asks for the reset size, beside Enter.

- **Other names:** `splitter`, `resizable-panels`, `split-pane`, `resizable-columns`, `column-resize`
- **Defined in:** `definition/behaviours/resize-parts.json`
- **Sits on:** an atom whose control is `button`
- **Keys:** `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`, `Enter`
- **Gestures:** drag

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `part` | handle | no | The part before the button, whose size this sets, or an overlay, whose window it sizes from its free edge. Left out, the button stands in a column head of a table and sizes its column. |
| `size` | number | yes | The share that part takes, out of 100: of the row's width, of the window's height with down, or of the table's width for a column, where 0 leaves the column as the table draws it. |
| `least` | number | no | The smallest share. Left out, 20. |
| `most` | number | no | The largest share. Left out, 80. |
| `step` | number | no | How much an arrow key changes it. Left out, 5. |
| `controls` | handle | no | The part that holds this button and any others that resize, hidden while the two parts stand one under the other. |
| `down` | boolean | no | The parts are stacked, one above the other. The button sizes the one above it, as a share of the window's height, and that part scrolls what does not fit. |
| `reset` | number | no | The size Enter asks for, such as the size the part started at. Give a button beside it that sets the same. |
| `onrelease` | boolean | no | A drag moves only the button, and the parts take the size when it is let go. Keys still size at once. |
| `ofgroup` | boolean | no | With down, the size is a share of the height of what holds the parts, which must have a height of its own, not of the window's. |
| `collapsible` | boolean | no | A size of 0 folds the part away, out of reach of the keyboard too. Enter folds it and brings it back, unless a reset size is given, and a drag past half the least folds it. |
| `points` | list | no | The sizes it rests at, out of 100, such as "30", "60" and "90". An arrow key goes to the next one, a drag settles on the nearest, and they take the place of least, most and step. |

**Raises**

| Event | Carries |
|---|---|
| `resizestart` | { size: number } |
| `resizeend` | { size: number } |
| `resize` | { size: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-orientation`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-controls` |
| controls | `hidden` |
| part | `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The arrow keys, Home and End size the parts, and Enter resets them. |  |
| 2.5.7 Dragging Movements | A drag is never the only way. | A button for narrower and a button for wider beside it, which set the same size with one press each. |
| 4.1.2 Name, Role, Value | It is a separator that says its size, its least and its most, and which part it sizes. The button's own words name it. |  |
| 1.4.10 Reflow | In a narrow place the parts stand one under the other, each as wide as the row. |  |

## reveal

Makes a slider show as much of a part as its value says, from the start of the line. Lay two pictures on each other in a layer and point it at the upper one to compare them: before and after, or old and new. Both stay whole and in place, and the upper one is uncovered or covered. With onpicture, lay the slider over the pictures: it is drawn as a line where they meet, with a knob on it. With onpicture, lay the slider over the pictures: it is drawn as a line where they meet, with a knob on it.

- **Other names:** `before-after`, `image-comparison`, `compare-slider`
- **Defined in:** `definition/behaviours/reveal.json`
- **Sits on:** an atom whose control is `input`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `part` | handle | yes | The part shown more or less of, as @handle.name. |
| `onpicture` | boolean | no | The slider lies over the pictures, as the last thing in the layer's fill, and its line and knob are drawn on the divider. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The slider is the browser's own, so the arrow keys, Home and End move it. |  |
| 2.5.7 Dragging Movements | A press on the slider's track moves it there, with no drag. |  |
| 1.1.1 Non-text Content | Both pictures keep their alt text whatever part of them shows. |  |

## revert-after

A button's passing state, such as Copied. While active, it raises done after a named moment, and the page sets active back to false. It takes back only what the button says, so nothing to read or press goes with it.

- **Other names:** `reset-after`, `copied-time`, `temporary-state`
- **Defined in:** `definition/behaviours/revert-after.json`
- **Sits on:** an atom whose control is `button`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether the button is in its passing state. |
| `after` | `brief`, `short`, `medium` | no | How long it lasts: one, two or four seconds. Left out, short. |

**Raises**

| Event | Carries |
|---|---|
| `done` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.2.1 Timing Adjustable | No content goes and nothing is asked of a person in that time: the button is the same control throughout and can be pressed again. | What happened is said by a live region, and what it did stays done. |

## roving-focus

Makes the items of the atom one stop for the Tab key. The arrow keys move between them, Home and End go to the first and the last, and the ends wrap round. In a list or a menu, Page Up and Page Down move by the rows it shows at once, and stop at the ends. When focus leaves a list of options, the stop goes back to the chosen one. Left and Right turn round in a language read right to left. When the item holding the stop goes from the list, the one beside it takes it. A disabled item is not skipped: it takes focus as any other does, is read as disabled with its reason, and cannot be pressed; moving onto it raises no move, so a set that chooses on the move never chooses it. In a list of cards or list items with no control of their own, such as the messages of a chat, the cards take the stop. With eachstop, for the headers of an accordion or the links of a navigation, every item keeps its own Tab stop and the arrows, Home and End move between them, passing over disabled ones. With pageends, Page Up and Page Down go to the first and last item.

- **Other names:** `arrow-keys`, `roving-tabindex`, `keyboard-navigation`
- **Defined in:** `definition/behaviours/roving-focus.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`, `PageUp`, `PageDown`
- **Focus:** To the item the arrow key, Home, End, Page Up or Page Down points at.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `from` | handle | no | A field over the items, such as a search over a menu, as @handle.name. Its down arrow goes to the first item shown, its up arrow to the last, and a character typed on an item goes back to it. |
| `current` | string | no | The key of the item that holds the stop. Left out or not found, the chosen option of a list, else the first. |
| `orientation` | `horizontal`, `vertical`, `both` | no | Which arrow keys move. Left out, horizontal. |
| `silent` | boolean | no | With true moving raises nothing, so a set of tabs that would choose on the move chooses only on a press, Enter or Space. |
| `wrap` | boolean | no | Whether moving past an end goes round to the other. Left out, it does. |
| `eachstop` | boolean | no | With true every item keeps its own Tab stop, and the arrows only move between them. |
| `pageends` | boolean | no | With true Page Up and Page Down go to the first and the last item, as in a set of tabs that does so. |

**Raises**

| Event | Carries |
|---|---|
| `move` | { key: string, index: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| items | `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every item is reached with the arrow keys, Home and End. |  |
| 2.4.3 Focus Order | The set is one stop in the Tab key's path, so a person passes it with one press. |  |

## save-file

A press on the button saves a file the browser makes: words as a text file, rows as CSV, data as JSON, or the drawing in a part, such as a chart, as a picture. It raises saved once the file is handed to the browser and failed when there is nothing to save, so the page can say which in a live region. For a file that is already on the site, use a link with download.

- **Other names:** `export`, `download-text`, `export-csv`, `save-as-picture`
- **Defined in:** `definition/behaviours/save-file.json`
- **Sits on:** an atom whose control is `button`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `kind` | `text`, `csv`, `json`, `picture` | yes | What file is made. A picture is the largest drawing in the part, saved as SVG, or its canvas saved as PNG. Words of the page drawn beside a drawing are not in it. |
| `name` | string | no | The file's name, without its ending. Left out, download. |
| `text` | string | no | The words, for text, or for JSON with no rows. |
| `rows` | list | no | The rows, for CSV and JSON. |
| `columns` | list | no | With CSV, the fields of a row to write, in order. Left out, those of the first row. |
| `headings` | list | no | With CSV, the words at the head of each column, in the same order. Left out, the fields' names. |
| `part` | handle | no | With picture, the part whose drawing is saved, as @handle.name. |

**Raises**

| Event | Carries |
|---|---|
| `saved` | any |
| `failed` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a button, so Enter and Space press it. |  |
| 4.1.3 Status Messages | It moves no focus and says whether it worked, by saved and failed. | Words in a live-region that say the file was saved, or that it was not. |

## scroll-strip

Makes a scroll box a strip that scrolls sideways, as a row of pictures or cards does. A press on previous or next scrolls by most of a view or by one block, and each is hidden at its end. With snap it rests at the start of a block, with drag a mouse may drag it as a finger does, and with fade a side fades while there is more that way. Put a row of blocks in the box, or the blocks themselves. Where what scrolls is another part, such as a row of tabs or a scroll box, name it as box: previous, next, snap, drag and fade then work it. A row named there that wraps is laid in one line, so there is something to scroll.

- **Other names:** `scroller`, `scroll-buttons`, `scroll-arrows`, `tab-scroll`, `snap-scroll`, `drag-to-scroll`
- **Defined in:** `definition/behaviours/scroll-strip.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Gestures:** drag
- **Focus:** Stays on the button pressed. When a button goes at an end, focus moves to the other one, or to the box.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `box` | handle | no | The part that scrolls, or one that holds it, as @handle.name. Left out, the atom itself is the strip. |
| `previous` | handle | no | The button back, as @handle.name. Hidden at the start. |
| `next` | handle | no | The button on, as @handle.name. Hidden at the end. |
| `by` | `view`, `item` | no | How far a press goes: most of a view, or one block. Left out, view. |
| `snap` | boolean | no | Whether it rests at the start of a block. |
| `drag` | boolean | no | Whether a mouse may drag it. Only where previous and next are both named. |
| `fade` | boolean | no | Whether a side fades while there is more that way. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| previous | `hidden` |
| next | `hidden` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | The buttons are buttons, and the box takes focus and scrolls with the arrow keys. |  |
| 2.5.7 Dragging Movements | A drag works only where previous and next are both named, and each scrolls with one press. |  |

## scroll-to

Brings one part, or one item of a list, into view when the page names another: a saved place when first drawn, a new turn near the top, or a message a person asked to go to. A box that scrolls is all that moves; any other atom moves the page. Focus stays where it is. With keeps, what is being read stays put when items are added above it. With peek, a new turn stands near the top with the end of the one above showing.

- **Other names:** `scroll-into-view`, `jump-to-message`, `scroll-anchoring`, `restore-scroll`, `load-older-messages`, `keep-scroll-position`
- **Defined in:** `definition/behaviours/scroll-to.json`
- **Works over:** the blocks in its atom's slots, each known by its key

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `to` | handle | no | The part to bring into view, as @handle.name. |
| `key` | string | no | The key of the item to bring into view, in place of to. |
| `place` | `start`, `center`, `end` | no | Where it lands. Left out, the start. |
| `keeps` | boolean | no | Keeps what is in view still when items are added above it. |
| `peek` | number | no | With place start, a step of the space scale left showing above what is brought there, so the end of the turn before it shows. A short last turn gets room under it to reach the start. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.3.3 Animation from Interactions | A person who asked for less motion is taken there at once. |  |
| 3.2.2 On Input | Only the view moves; focus stays, so the context does not change. |  |

## scroll-to-top

A press on the button goes to the top of the page, and the keyboard's place goes there too. The button is out of sight and out of the Tab order while the page is at its top, or within half a screen of it, and it keeps its room, so nothing moves as it comes and goes. Put it on one button in a bar with hug and stick bottom, last on the page. The back-to-top recipe is that button, ready made. box names a box that scrolls, edge end goes to the end in place of the top, after start shows the button from the first movement, and motion slide slides it in.

- **Other names:** `back-to-top`, `jump-to-top`, `return-to-top`, `scroll-up`
- **Defined in:** `definition/behaviours/scroll-to-top.json`
- **Sits on:** an atom whose control is `button`
- **Focus:** To the page itself, so the next Tab goes to the first thing on it.
- **Motion:** `motion-quick`, none for a person who asked for less

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `box` | handle | no | A scroll box that scrolls in place of the page, as @handle.name. |
| `edge` | `top`, `end` | no | Where a press goes. Left out, the top. |
| `after` | `half`, `start` | no | When the button shows: past half a screen, or from the first movement. Left out, half. |
| `motion` | `none`, `slide` | no | With slide the button slides in, and appears at once for a person who asked for less motion. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.4.3 Focus Order | Focus goes to the top with the page, and is not left on a button that has gone out of sight. |  |
| 2.1.1 Keyboard | It is a button, so Enter and Space press it. |  |

## select-one

Makes the items of the atom a set of tabs: one is chosen, and its panel is the one shown. A press on an item raises choose; the page sets selected. It keeps the roles, the chosen mark and the ties between each tab and its panel true. When the chosen tab goes from the list, it chooses the one beside it and says so to a screen reader. A window that resets its tabs each time it opens asks the tab list with an ir-first event, and the first tab is chosen and raised as choose (0057). A lazy picture in a hidden panel waits until its panel is shown. A click in the gap between two items goes to the nearer one, up to 24px from it (0145).

- **Other names:** `tabs`, `tablist`, `single-select`
- **Defined in:** `definition/behaviours/select-one.json`
- **Works over:** the blocks in its atom's slots, each known by its key

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `selected` | string | yes | The key of the chosen item, as its list gives it. Left empty, the first. |
| `panels` | parts | yes | One panel per item, in the same order, as @handle.name of a part repeated over the same list. |
| `labelledby` | handle | no | The part that names the set, such as a heading, as @handle.name. |

**Raises**

| Event | Carries |
|---|---|
| `choose` | { key: string, index: number } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `role`, `aria-labelledby`, `aria-orientation` |
| items | `role`, `aria-selected`, `aria-controls`, `id` |
| panels | `role`, `aria-labelledby`, `hidden`, `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | Each tab says it is a tab, whether it is chosen, and which panel it shows. |  |
| 1.3.1 Info and Relationships | Each panel is named by its tab. |  |

**Needs beside it**

- one `panels` part per item (IR156): A tab with no panel would choose nothing, and a screen reader would point at a part that is not there.
- the behaviour `roving-focus` on the same atom: Tabs are one stop for the Tab key, and the arrow keys move between them.

## send-on-enter

For a field of several lines that writes a message. Enter sends its form and Shift with Enter makes a new line. An empty field sends nothing. Keep a button that submits beside it, for a keyboard with no Shift and for a person who does not know the keys.

- **Other names:** `enter-to-send`, `chat-composer`, `composer-keys`
- **Defined in:** `definition/behaviours/send-on-enter.json`
- **Sits on:** an atom whose control is `textarea`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `notice` | handle | no | Words that say how the keys work, such as a field-hint, as @handle.name. They are read with the field. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Enter sends and Shift with Enter makes a line. | A button that submits beside the field. |
| 3.2.2 On Input | Typing sends nothing. Enter is the person asking for the send. |  |
| 3.3.1 Error Identification | The form checks its fields before it sends, and says what does not fit. |  |

## send-when-full

Sends the form as soon as one field holds every character it takes, such as a six digit one-time code, with no press. The words that say it will are required and read with the field, so nobody is taken by surprise. Keep a button that submits beside it.

- **Other names:** `auto-submit`, `submit-when-complete`, `one-time-code`
- **Defined in:** `definition/behaviours/send-when-full.json`
- **Sits on:** an atom whose control is `form`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `field` | handle | yes | The field, as @handle.name. It needs a maxlength, the number of characters that completes it. |
| `notice` | handle | yes | The words that say the form is sent when the field is full, such as a field-hint, as @handle.name. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.2.2 On Input | The form sends by itself only where the words read with the field say beforehand that it will. |  |
| 2.1.1 Keyboard | Typing or pasting the last character sends it, and a button sends it too. |  |
| 3.3.1 Error Identification | The form checks its fields before it sends, and says what does not fit. |  |

## share-box

Panels of one group look like one box that moves and changes size: as one opens while another is open or has just closed, it starts where that one was and slides to its own place.

- **Other names:** `shared-viewport`, `morph-panel`
- **Defined in:** `definition/behaviours/share-box.json`
- **Motion:** `motion-steady`, none for a person who asked for less

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether this panel is shown. |
| `group` | string | yes | The name the panels that share a box have in common. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.3.3 Animation from Interactions | It is simply there for a person who asked for less motion. |  |

## share-link

A press on the button opens the device's own way to share a link, this page's unless another is given. It raises shared once the person has shared it. Where the browser has no such way, it copies the link and raises copied. It raises failed when neither worked, and nothing when the person closes the share window.

- **Other names:** `share-button`, `web-share`, `share-page`
- **Defined in:** `definition/behaviours/share-link.json`
- **Sits on:** an atom whose control is `button`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `to` | string | no | The address to share: a path on this site, or an https: or http: address. Left out, the page the person is on. |
| `title` | string | no | What the link is called, for the app it is shared to. |

**Raises**

| Event | Carries |
|---|---|
| `shared` | any |
| `copied` | any |
| `failed` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a button, so Enter and Space press it. |  |
| 4.1.3 Status Messages | It says itself what came of the press, by shared, copied and failed. The share window is the device's own. | Words in a live-region that say the link was copied, or that it was not. |

## shortcut

Gives a button a keyboard shortcut, such as Ctrl or Command K to open a search. The keys press the button from anywhere on the page, so the shortcut does what the button does and nothing more. It holds Mod, Control, Alt or Meta, or is a function key from F1 to F12, so a character typed on its own does nothing, unless within names a part: then one character, an arrow, Home, End, Page Up or Page Down works while focus is inside it. With Mod, Control or Meta it also works while a person types in a field, but for the keys a field uses itself (A, C, V, X, Y, Z, B, I, U, the arrows, Backspace, Delete and Enter) and a key the field has taken; with Alt alone it leaves a field be. The same keys close the dialog or drawer the button opened. Behind any other dialog or drawer it does nothing. It tells assistive tools the keys.

- **Other names:** `keyboard-shortcut`, `hotkey`, `keybinding`, `command-k`, `accelerator`, `aria-keyshortcuts`, `answer-keys`, `letter-keys`
- **Defined in:** `definition/behaviours/shortcut.json`
- **Sits on:** an atom whose control is `button` or `input`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `keys` | string | yes | The keys, joined by "+", such as "Mod+K" or "Mod+Shift+P". Mod is Control, or Command on a Mac. One of Mod, Control, Alt or Meta is needed, but for a function key, such as F8, and where within is given. |
| `within` | handle | no | A part, as @handle.name. With it, one key alone, such as "a", "1" or "ArrowRight", presses the control while focus is inside that part, and nowhere else. Left and Right turn round in a language read right to left. An arrow is left to a field, a radio or a slider that has focus. Draw the key with the key atom. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `aria-keyshortcuts` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.4 Character Key Shortcuts | A shortcut holds Mod, Control, Alt or Meta, or is a function key, which types no character, or, with within, is one character that works only while focus is inside that part. |  |
| 2.1.1 Keyboard | The keys do only what the button does, and the button is still reached with Tab. |  |
| 4.1.2 Name, Role, Value | The button says its keys in aria-keyshortcuts. |  |

## show-added

After a press on the button that asks for more of a list, moves focus to the first of the new items once they are there, to its first link or button or to the item itself, so a person goes on where the list went on. A person who has moved on to something else meanwhile stays there.

- **Other names:** `load-more`, `focus-new-items`, `append-focus`
- **Defined in:** `definition/behaviours/show-added.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Focus:** On the first new item, once, after a press on the button that asked for more.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `more` | handle | yes | The button that asks for more. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.4.3 Focus Order | Focus goes to where the new items begin, not to the end of the list or the top of the page. |  |
| 3.2.1 On Focus | Focus moves only after a press that asked for more. |  |

## skip-offscreen

Skips drawing a card while it is off screen, so a long list of cards sorts and filters quickly. The card is drawn once as usual, then keeps the height it had while skipped, so the page's height does not move. Find in page, the Tab key and a screen reader still reach everything in it, and print draws every card. Put it on the cards of a long list, in a column or a grid that gives them their width. Leave it off a short list, and off a card whose contents draw outside its box, such as a badge hung over a corner, which would be cut. With rows it goes on a list instead and skips the atom's items while they are off screen, such as the options of a list box or the rows of a tree in a stack. It does not work on the rows of a table, which the browser always draws.

- **Other names:** `content-visibility`, `lazy-render`, `virtual-list`, `virtualise`, `off-screen`, `windowed-list`, `virtual-rows`, `virtualizer`, `long-list`
- **Defined in:** `definition/behaviours/skip-offscreen.json`
- **Focus:** None: it moves no focus. A card that holds focus is always drawn.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `rows` | boolean | no | Skips each of the atom's items rather than the atom, for the rows of a long list. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | A skipped card stays in the page, so the Tab key reaches what is in it, and it is drawn as focus arrives. |  |
| 1.3.1 Info and Relationships | A skipped card stays in what a screen reader reads, and find in page finds its words. |  |
| 2.4.7 Focus Visible | It goes only on a framed card, whose own room keeps the focus ring of what it holds inside its box. |  |

## slide-mark

One plate or line behind the chosen item of the atom, which slides to the next one chosen, over any layout. It follows what the items already say, and each item keeps its own look.

- **Other names:** `floating-indicator`, `sliding-indicator`, `moving-highlight`
- **Defined in:** `definition/behaviours/slide-mark.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Motion:** `motion-steady`, none for a person who asked for less

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `look` | `plate`, `line` | no | A plate behind the item, the default, or a line under it. |
| `marks` | `chosen`, `open` | no | Which item it stands behind. Chosen, the default, is the current, chosen, pressed or open one, in that order. Open is only the one that is open, such as a button of a navigation whose panel is shown, where the current page's link stands in the same row. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.1 Use of Color | The chosen item says so itself and keeps its own look, so the mark is never the only sign. |  |
| 2.3.3 Animation from Interactions | It jumps for a person who asked for less motion. |  |

## slides

Shows one item of the atom at a time, or perview at a time, as the slides of a carousel. A press on previous or next, or a swipe across the items, raises move; the page sets current. While a pointer drags, the slides follow it as a strip. The slide that comes in slides from that side, up and down with down, or fades in. While playing, it moves on after the brand's --notice-time, and waits while the pointer is over the atom or the controls or focus is in them. Nothing moves unless playing is true and a play button is named. There is a swipe only when previous and next are both named. A person who asked for less motion gets no timed move and no slide, and the play button is hidden; the buttons and a swipe still change the slide. With several in view, put it on a columns atom with that many columns.

- **Other names:** `slide-rotation`, `auto-advance`
- **Defined in:** `definition/behaviours/slides.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`
- **Gestures:** hover, drag
- **Motion:** `motion-quick`, `motion-steady`, none for a person who asked for less

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `current` | string | no | The key of the slide shown, as its list gives it. Left empty, the first. |
| `playing` | boolean | yes | Whether the slides move on by themselves. Start it false. |
| `previous` | handle | no | The button back a slide, as @handle.name. Name it with next for a swipe to work, since it is the way without one. |
| `next` | handle | no | The button on a slide, as @handle.name. |
| `play` | handle | no | The button that starts and pauses the timed move, as @handle.name. Without it nothing moves by itself. |
| `controls` | handle | no | The part that holds previous and next, as @handle.name. The timed move waits while the pointer or focus is there. |
| `tabs` | handle | no | A part holding one button for each slide, in their order, as @handle.name: the dots. They are a tab list, the arrow keys, Home and End move between them, and each slide is its tab panel. Only with one slide in view. |
| `perview` | number | no | How many slides are in view. Previous and next still move by one. Left out, one. |
| `loop` | boolean | no | Whether it goes round at either end, by a press, a swipe or time. Left out, it does. |
| `down` | boolean | no | The slides move up and down, and a swipe up brings the next. |
| `effect` | `slide`, `fade` | no | How a new slide comes in. Left out, it slides. |
| `pace` | `quick`, `steady` | no | How fast it comes in: the brand's --motion-quick or --motion-steady. Left out, steady. |
| `arrowkeys` | boolean | no | The arrow keys of the reading direction, or up and down with down, do what previous and next do, from the slides, or from anywhere in the window they are in. Name previous and next. |
| `stay` | `regular`, `long`, `longer` | no | How long a slide stays while playing: the brand's --notice-time, twice it or three times it. Left out, regular. |

**Raises**

| Event | Carries |
|---|---|
| `move` | { key: string, index: number, reason: string } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `aria-live` |
| items | `hidden`, `role`, `id`, `aria-labelledby` |
| play | `hidden` |
| tabs | `role`, `id`, `aria-selected`, `aria-controls`, `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.2.2 Pause, Stop, Hide | Nothing moves until playing is true, the play button pauses it, and it waits under the pointer and focus. |  |
| 2.5.1 Pointer Gestures | A swipe only does what the previous and next buttons do, which a use must name. |  |
| 2.5.7 Dragging Movements | A drag across the slides only does what the previous and next buttons do. |  |
| 4.1.3 Status Messages | While the slides are still, a new slide is read out politely; while they move by themselves, it is not. |  |

**Needs beside it**

- a way to set `playing` back to false (IR153): A timed move must be one a person can pause: give playing a value the composition or page can set back to false, never true typed in.

## swipe-dismiss

Lets a person put away a panel by pulling it back toward the edge it came in from, as a drawer or a sheet is. Once it has gone more than a third of its own size that way, it raises dismiss; letting go sooner puts it back. It follows the pointer while it is pulled. It closes nothing itself: an overlay on the stack is closed by the stack. It is only a second way, so a close button and Escape must do the same.

- **Other names:** `swipe-to-close`, `pull-to-close`, `drag-to-dismiss`
- **Defined in:** `definition/behaviours/swipe-dismiss.json`
- **Gestures:** drag

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether there is anything to put away. |
| `toward` | `end`, `start`, `bottom`, `top` | no | The edge the panel came in from, which it is pulled back toward. End and start follow the reading direction. Left out, end. |

**Raises**

| Event | Carries |
|---|---|
| `dismiss` | { reason: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.5.7 Dragging Movements | A pull only does what Escape and a close button already do. | A close button in the panel, and the dismiss behaviour beside it for Escape. |

**Needs beside it**

- the behaviour `dismiss` on the same atom: A pull is never the only way to put a panel away: Escape must do the same, for a person who cannot drag.

## tag-entry

Makes a one-line field gather several short entries, such as tags or addresses. Enter or a comma takes what is typed, and a paste of several takes each: add is raised with a list of them, and with each as an item with a key of its own, and the field is emptied. Enter in an empty field still sends the form. Backspace in an empty field, or the arrow toward the start with the caret at the start, goes to the last entry in the part "before" points at, and takes nothing away by itself. The arrows then move among the entries and back to the field. With split other characters end an entry, with leaving the words are taken as focus leaves the field, and with closed nothing typed is taken.

- **Other names:** `tags-input`, `chips-input`, `token-field`
- **Defined in:** `definition/behaviours/tag-entry.json`
- **Sits on:** an atom whose control is `input`
- **Keys:** `Enter`, `,`, `Backspace`, `ArrowLeft`, `ArrowRight`
- **Focus:** Stays in the field as entries are added. Backspace in an empty field goes to the last entry.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `before` | handle | no | The part that holds the entries taken so far, which Backspace in an empty field goes to. Entries that can be both chosen and taken away are the recipe choice-tags. |
| `split` | string | no | The characters that end an entry, in place of the comma and the semicolon, such as " " for a space. A new line and a tab always end one in a paste. |
| `leaving` | boolean | no | With true, what the person typed is taken as they leave the field too, so it is not lost. |
| `closed` | boolean | no | With true nothing typed is taken, by a key, a paste or on leaving. The entries come from a list of choices. The keys that go to the entries still work. |

**Raises**

| Event | Carries |
|---|---|
| `add` | { entries: list of string, items: list of object } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | An entry is added with Enter, and the entries are reached with Backspace, the arrows or Shift with Tab. |  |
| 3.2.2 On Input | Typing changes nothing. An entry is taken only at Enter, a comma or a paste of several. |  |
| 3.3.2 Labels or Instructions | The field says nothing of its keys itself. | A field-hint that says how to add an entry, such as "Press Enter after each one". |

## tell-arrival

Tells the page as what the atom shows comes and goes: arriving and arrived around the node's enter, leaving and left around its leave. With no step, or for less motion, each pair is raised at once.

- **Other names:** `on-enter`, `on-exit`, `transition-events`
- **Defined in:** `definition/behaviours/tell-arrival.json`

**Raises**

| Event | Carries |
|---|---|
| `arriving` | any |
| `arrived` | any |
| `leaving` | any |
| `left` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.3.3 Animation from Interactions | It moves nothing itself, and the events come at once for a person who asked for less motion. |  |

## tell-pointed

Raises point with the value of the choice under the pointer or in keyboard focus, such as one star of a rating, so the composition can show a note for it. Hover and focus are told alike. With neither, the value is empty. It sits on a part that holds the choices.

- **Other names:** `hover-value`, `on-hover-value`, `preview-value`
- **Defined in:** `definition/behaviours/tell-pointed.json`

**Raises**

| Event | Carries |
|---|---|
| `point` | { value: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Focus tells what a pointer tells, so nothing is shown on hover alone. |  |
| 3.2.1 On Focus | It only says which choice is in focus. It chooses nothing and moves nothing. |  |

## tick-all

Makes a checkbox stand for every box in a part of the page, such as ticks placed by a grid or in several cards. It is ticked when all of them are, mixed when some are, and a press gives every one its answer. Each raises its own change, as if the person had pressed it. A box that is off or read only is left as it is.

- **Other names:** `check-all`, `select-all-boxes`, `parent-checkbox`
- **Defined in:** `definition/behaviours/tick-all.json`
- **Sits on:** an atom whose control is `input`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `over` | handle | yes | The part of the page that holds the boxes, as @handle.name, such as a columns or a stack. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It is a checkbox, so Space presses it. |  |
| 4.1.2 Name, Role, Value | It says ticked, not ticked or mixed, as the boxes it stands for are. |  |
| 3.2.2 On Input | Only the boxes in the part it names change, and each says its own state. | Each box can be ticked by itself. |

## tick-range

Shift with a press on a box, or with Space on it, gives every box between it and the last one pressed the same answer, in the rows of a table or a list. Each box in between raises its own change, as if the person had pressed it, so the page keeps one way of knowing what is ticked. The box in a table's header that ticks every row is left out. Without Shift nothing changes.

- **Other names:** `shift-select`, `select-range`, `range-selection`
- **Defined in:** `definition/behaviours/tick-range.json`
- **Keys:** `Shift+Space`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | no | Whether a range may be ticked. Left out, it may. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Shift with Space does what Shift with a press does. |  |
| 3.2.2 On Input | Only the boxes the person named by its two ends change, and each says its own state. | Each box can be ticked by itself, so nobody has to know of the Shift key. |

## tilt

The atom turns a little toward a mouse or pen over it and lies flat again as it leaves, with a soft light if asked. Decoration only. With device it turns as the phone is turned too.

- **Other names:** `parallax-tilt`, `hover-tilt`
- **Defined in:** `definition/behaviours/tilt.json`
- **Gestures:** hover

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `amount` | `slight`, `regular` | no | How far it turns. Left out, regular. |
| `glare` | boolean | no | A soft light follows the pointer. |
| `device` | boolean | no | With true it turns as the phone or tablet is turned, from where it was first held. Decoration only: put nothing on it that a person must turn the device to see. Where a browser wants leave to read the motion, it is asked at a press on the atom. A person who asked for less motion sees it flat; bind this to a switch to let them turn it off on the page. |
| `depth` | boolean | no | What the atom holds stands out from it, each part further than the one before, so they shift as it turns. No glare is drawn with it. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.5.4 Motion Actuation | Turning the device only moves the decoration. Nothing is done or shown by it. |  |
| 2.3.3 Animation from Interactions | It does not move for a person who asked for less motion, and nothing depends on it. |  |
| 2.1.1 Keyboard | Nothing is shown, said or done by it, so a keyboard misses nothing. |  |

## time-left

Runs a clock down while active: for a number of seconds, or to a moment. Or it counts up from a moment. It raises tick each second with the seconds left and passed, warn once when few are left, and done when none are. It holds while "paused". It begins again from the top when "round" changes, which is how a person is given more time. A tab in the background, or a computer that slept, comes back to the time that is really left.

- **Other names:** `countdown`, `session-timer`, `time-limit-clock`
- **Defined in:** `definition/behaviours/time-left.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether the clock runs. |
| `seconds` | number | no | How many seconds it runs for. Give one of seconds, until and since. |
| `until` | string | no | The moment it runs down to, such as 2026-12-31T23:59:00Z, in place of seconds. It cannot be paused: the moment does not wait. |
| `since` | string | no | The moment it counts up from, in place of seconds. tick says how many seconds have passed. |
| `warn` | number | no | How many seconds before the end warn is raised. Left out, 60. |
| `paused` | boolean | no | Holds the clock, such as from a Pause button. It goes on with the time that was left. |
| `round` | number | no | Changed to begin again, such as a number that goes up by one each time more time is asked for. |

**Raises**

| Event | Carries |
|---|---|
| `tick` | { left: number, passed: number } |
| `warn` | { left: number } |
| `done` | any |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.2.1 Timing Adjustable | The page is told in time to ask. | A button shown at warn, at least 20 seconds before the end, that gives more time with one press by changing "round". |
| 4.1.3 Status Messages | A number that changes each second is not read aloud. | An announce whose words are set once, at warn. |

## timed-dismiss

Asks to put the atom away after the brand's --notice-time, by raising dismiss with the reason time, while active. The clock stops while the pointer is over the atom, focus is inside it or the window is not the one in use, and goes on with the time that was left after, so a person reading it, or about to press something in it, is never cut off. It closes nothing itself: the page sets active back to false. The time is a time to read, not motion, so it is the same for a person who asked for less motion. It needs a way to put the atom away by hand beside it, such as a close button. stay gives it longer, by a named step, or until it is closed; of, when it changes, begins the time again. paused holds the clock. With counted it raises tick with the seconds left and in all, so a bar or a ring can run down.

- **Other names:** `auto-dismiss`, `auto-hide`, `timeout-dismiss`
- **Defined in:** `definition/behaviours/timed-dismiss.json`
- **Gestures:** hover

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether the atom is shown, and its clock running. |
| `stay` | `regular`, `long`, `longer`, `until-closed` | no | How long it stays: the brand's --notice-time, twice it, three times it, or until it is closed. Left out, regular. |
| `of` | string | no | What is being read, such as the message. When it changes, the time begins again. |
| `paused` | boolean | no | Holds the clock, such as from a Pause button. |
| `counted` | boolean | no | Raises tick as the clock begins and then each second, for a bar or a ring that runs down. |

**Raises**

| Event | Carries |
|---|---|
| `dismiss` | { reason: string } |
| `tick` | { left: number, seconds: number } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.2.1 Timing Adjustable | The time stops while the pointer is over it or focus is in it, and the brand cannot set it under the product's least (IR524). | A close button beside it, and nothing in it that is only there: what it says is also on the page, or in the place its action leads to. |
| 2.2.4 Interruptions | It does not take focus, and goes by itself without a person having to deal with it. |  |

**Needs beside it**

- a way to set `active` back to false (IR153): A person must be able to put it away before its time, and anything it holds must be reached before it goes: a close button beside it whose press sets active back to false.

## toolbar-role

Makes the atom a named toolbar. Every control in it, those in a row or a stack placed inside it too, is one stop for the Tab key: the arrows move between them, Home and End go to the ends, and the ends wrap round. A row or stack inside is a group, and each divider a separator a screen reader meets. A field that takes typing keeps its own arrows and its own stop, and a menu's list keeps its own keys. To name a group of controls, put them in an option-group with direction row and a label. Space presses a link in it, as it presses a button.

- **Other names:** `toolbar`, `tool-bar`
- **Defined in:** `definition/behaviours/toolbar-role.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Home`, `End`, `Space`
- **Focus:** To the control the arrow key, Home or End points at.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `label` | string | no | What a screen reader calls the toolbar, such as "Text style". Give label or labelledby. |
| `labelledby` | handle | no | The part that names the toolbar, as @handle.name. Give label or labelledby. |
| `orientation` | `horizontal`, `vertical`, `both` | no | Which way the controls run, and which arrows move. With both, all four arrows move. Left out, horizontal. |
| `wrap` | boolean | no | Whether moving past an end goes round to the other. Left out, it does. |
| `current` | handle | no | The part that holds the Tab stop until a person moves, as @handle.name. Left out, the first control. |
| `first` | string | no | The key of the item that holds the Tab stop until a person moves: its key from a list, else its place from 1, such as "2". For a page that fills a toolbar by a slot, which has no handle on the part. current wins over it. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `role`, `aria-label`, `aria-labelledby`, `aria-orientation` |
| items | `role`, `tabindex` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every control is reached with the arrow keys, Home and End. |  |
| 2.4.3 Focus Order | The toolbar is one stop in the Tab key's path, so a person passes it with one press. |  |
| 4.1.2 Name, Role, Value | It says it is a toolbar, with its name, and its groups and separators are said as such. |  |

## trap-focus

While active, keeps the keyboard inside the atom and puts the rest of the page out of reach. On the browser's own modal window the browser does most of it; Tab and Shift+Tab then go round inside instead of leaving for the browser's own controls. Elsewhere it marks the rest of the page inert and the atom modal. It needs a way out beside it.

- **Other names:** `focus-trap`, `modal-focus`, `keep-focus-inside`
- **Defined in:** `definition/behaviours/trap-focus.json`
- **Keys:** `Tab`, `Shift+Tab`
- **Focus:** Into the atom, to its first control, when active turns true. Tab and Shift+Tab go round inside while it holds.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `active` | boolean | yes | Whether the atom holds the keyboard. |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| control | `aria-modal` |
| outside | `inert` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.2 No Keyboard Trap | Focus is held only while active, and the check refuses a use with no way to set active back to false. | A way out beside it: dismiss on the same atom, or a control inside whose press sets active to false. |
| 2.4.3 Focus Order | Focus moves into the atom when it opens, and stays in its order while it holds. |  |

**Needs beside it**

- a way to set `active` back to false (IR153): A person held inside must be able to leave: dismiss beside it, or a press inside that sets active back to false.

## tree-keys

Makes the buttons and links inside the atom one tree, with one stop for the Tab key. A button that folds a part, as disclose makes one, is a branch, and what is in its part is one level down. Up and Down go through what is shown, Home and End to the ends, a letter to the next one that starts with it. The arrow toward the end opens a folded branch or goes into an open one, and the arrow toward the start folds an open branch or goes to the branch it is in. A key folds by pressing the branch's button, so the page answers it as it answers a press. A row that holds more than one control, such as a button with a link, another button or a field, is itself the tree item: its first button names it, and the others are not items. In a row of a link and a button that folds, drawn as its icon alone, the link names the item and Enter follows it, and Space and the arrows fold. With select the tree keeps which items are selected, one or many. With tick it keeps which are ticked, and ticking a branch ticks all that is in it that is not disabled; a branch is ticked when all that can be ticked in it is. An item's value is its button's value, or its words.

- **Other names:** `tree`, `tree-view`, `treeview-keys`
- **Defined in:** `definition/behaviours/tree-keys.json`
- **Keys:** `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `Enter`, `Space`
- **Gestures:** press
- **Focus:** One stop for the Tab key: the last button used, else the current one, else the first. A branch folded over the stop takes it.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `by` | handle | yes | The words that name the tree, such as a heading or an unseen text. |
| `select` | `one`, `many` | no | Whether items can be selected, and how many. Left out, none. |
| `selected` | list | no | With select, the values of the selected items. A person's choice is kept until the page gives a new list. |
| `tick` | boolean | no | With true each item has a box that is ticked or not. Space, or a press on the box, ticks it. |
| `ticked` | list | no | With tick, the values of the ticked items. A branch in the list ticks all that is in it. |

**Raises**

| Event | Carries |
|---|---|
| `select` | { value: string, values: list of string } |
| `tick` | { value: string, values: list of string } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `role`, `aria-labelledby`, `aria-multiselectable` |
| items | `role`, `aria-level`, `aria-posinset`, `aria-setsize`, `aria-selected`, `aria-checked`, `aria-expanded`, `aria-labelledby`, `tabindex`, `id` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Every branch and every leaf is reached, opened and folded with the arrow keys, and pressed with Enter or Space. |  |
| 1.3.1 Info and Relationships | Each button says its level and its place among its siblings, and each branch's part is a group. |  |
| 4.1.2 Name, Role, Value | The tree is named by the part it reads, each button is a tree item, and a branch says whether it is open. |  |
| 2.5.8 Target Size (Minimum) | The part of an item that ticks it is at least 24px wide and as tall as the item. |  |

## type-ahead

Typing a letter while on one of the atom's items moves to the next item whose words start with what has been typed. Letters typed close together add up, so typing "ed" finds "Edit"; the same letter again goes on to the next item that starts with it. Rows that take focus have it as a setting, typeahead: on grid-list for a list, and on grid-cells with rows for a table.

- **Other names:** `typeahead`, `first-letter-navigation`, `type-to-find`
- **Defined in:** `definition/behaviours/type-ahead.json`
- **Works over:** the blocks in its atom's slots, each known by its key
- **Keys:** `letters`
- **Focus:** To the next item whose words start with the letters typed.

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | A long list is crossed by typing the start of an item's words, as well as by the arrow keys. |  |

**Needs beside it**

- the behaviour `roving-focus` on the same atom: Typing only moves between items; the arrow keys, Home and End must reach every one too.

## unfold-cut

Makes a button unfold a part that cuts its words or content, such as a text clamped to a few lines or a stack folded at a height (foldheight), and draws the button only while something is cut. A press raises expand with the open value it asks for; the page sets open. It keeps the button's expanded state and its tie to the part true. Focus that reaches what is folded away asks to open it. With inline, the button stands in the last line of clamped words, after the ellipsis, while they are cut.

- **Other names:** `show-more`, `read-more`, `spoiler`, `expandable-text`, `see-more`
- **Defined in:** `definition/behaviours/unfold-cut.json`
- **Sits on:** an atom whose control is `button`
- **Focus:** Stays on the button.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `open` | boolean | yes | Whether the part is unfolded. |
| `panel` | handle | yes | The part that cuts, or holds what cuts, as @handle.name. |
| `inline` | boolean | no | With true the button stands at the end of the last clamped line, after the ellipsis, as a "more" in the words. Open, it stands where it was put. Use a short word and a text button, and put it straight after the words. It does nothing for a box folded at a height. |

**Raises**

| Event | Carries |
|---|---|
| `expand` | { open: boolean } |

**ARIA it keeps true**

| Where | Attributes |
|---|---|
| element | `hidden` |
| control | `aria-expanded`, `aria-controls` |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 4.1.2 Name, Role, Value | The button says whether its part is open, and which part it opens. |  |
| 2.1.1 Keyboard | It is a button, so Enter and Space open and close the part. |  |
| 2.4.11 Focus Not Obscured | Focus that reaches what is folded away opens the part. |  |

## unpick-file

A press on a button takes one chosen file out of a file field, and the field tells the page as if the others had been chosen. Focus goes to the field, since the button goes with its file.

- **Other names:** `remove-file`, `cancel-file`
- **Defined in:** `definition/behaviours/unpick-file.json`
- **Sits on:** an atom whose control is `button`
- **Focus:** To the file field.

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `field` | handle | yes | The file field the file is in. |
| `at` | number | yes | The place of the file among those chosen, counted from 0. |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | It works from the button, so Enter and Space take the file out. |  |
| 2.4.3 Focus Order | Focus goes to the field the file was chosen in, never back to the top of the page. |  |

## watch-in-view

Tells the page when the atom comes into view, as enter, and goes out of it, as leave, such as the end of a list or the mark before the unread messages. With pinned it also tells when a bar that holds to an edge is held there, as pin. It draws and moves nothing. Keep a button for what it starts, so nothing depends on scrolling.

- **Other names:** `infinite-scroll`, `in-view`, `intersection`, `affix-change`, `seen`
- **Defined in:** `definition/behaviours/watch-in-view.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `pinned` | boolean | no | Also says when the atom is held at the edge it sticks to. |
| `again` | number | no | When it changes, such as the number of items, the atom is looked at afresh, so an end still in view is told again. |

**Raises**

| Event | Carries |
|---|---|
| `enter` | any |
| `leave` | any |
| `pin` | { pinned: boolean } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 2.1.1 Keyboard | Scrolling by any means, and moving focus, bring the atom into view alike. |  |

## watch-value

Raises seen, with the value, each time a value is another than before, so a composition sets a value of its own from one the page hands it, such as a preset. With start it is raised once too when the atom wakes in the browser, and never in a page drawn on a server, so a part can be left out of the server's HTML and drawn after.

- **Other names:** `on-change`, `after-mount`, `client-only`, `no-ssr`, `sync-value`
- **Defined in:** `definition/behaviours/watch-value.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `of` | string | no | The value to watch. |
| `start` | boolean | no | Also raise seen once as the atom wakes in the browser. |

**Raises**

| Event | Carries |
|---|---|
| `seen` | { value: string } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.2.2 On Input | It changes only what the composition sets from it. Watch a value a person chose with a press, not one they are typing. |  |

## watch-width

Tells the page whether the screen is narrower than a screen step, when first drawn and each time that changes, as change with narrow, so the page can draw a sheet in place of a side bar. The steps are the product's, not a typed width.

- **Other names:** `use-media-query`, `media-query`, `breakpoint`
- **Defined in:** `definition/behaviours/watch-width.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `below` | `sm`, `md`, `lg`, `xl`, `2xl` | no | The screen step under which narrow is true. Left out, md. |

**Raises**

| Event | Carries |
|---|---|
| `change` | { narrow: boolean } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 1.4.10 Reflow | The page can lay itself out again for a narrow or zoomed screen. |  |

## within-count

Raises past with the last page when the page being shown is past it, such as an old link to page 9 of a list that now has 5, so the composition can go to the last one.

- **Other names:** `last-page`, `clamp-page`, `page-past-end`
- **Defined in:** `definition/behaviours/within-count.json`

**Reads**

| Name | Kind | Needed | What it is |
|---|---|---|---|
| `current` | number | no | The page being shown, from 1. |
| `count` | number | no | How many pages there are. |
| `settled` | boolean | no | False while the count may answer an older question, so nothing is raised. Left out, true. |

**Raises**

| Event | Carries |
|---|---|
| `past` | { page: integer } |

**WCAG 2.2**

| Criterion | How | Needs beside it |
|---|---|---|
| 3.2.2 On Input | It raises only when the page asked for does not exist, and moves no focus. |  |
