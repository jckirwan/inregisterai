# Blocks

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A block is coded for a target: it is a small piece of code that draws one thing. This page lists all 87 of them in this definition, by level. Pieces described as data are in [compositions](compositions.md).

Read [concepts](../concepts.md) for what the levels mean, and [the blocks guide](../blocks-guide.md) to add one.

## Atoms

| Name | Level | Purpose |
|---|---|---|
| [amount](#amount) | atom | A number or a sum of money, written the way the page's language writes it. |
| [announce](#announce) | atom | Tells a screen reader about a change it cannot see. |
| [audio](#audio) | atom | A sound recording. |
| [avatar](#avatar) | atom | A person's picture, or their initials. It takes no press of its own. For an avatar that is a button, or one that opens a menu such as an account menu, or a popover, put it in a card with emphasis bare, in a row beside a button with cover, emphasis text and iconalone, or a menu with trigger.cover: a press on the picture presses it. The button keeps a symbol beside the picture, and its label is its name. Do not use overlap, which draws the picture over the button. |
| [badge](#badge) | atom | A short label that marks a status or a role. |
| [band](#band) | atom | The sample company's own block, not in a release (use a stack with wash or surface there). A section that runs the full width of the page in one of the brand's tones: plain, strong (the brand's solid wash) or inverse (the brand's inverse panel). Everything inside reads the brand's settings as usual and comes out right on the tone. |
| [bar](#bar) | atom | A bar that stays fixed to the top or the bottom of the page while the rest scrolls, such as a header or a row of actions. It is on the page's surface with a line, unless surface names another and edge is none. It sits above the page and below badges, drawers, dialogs and toasts. It tells the page how much room it takes, so a focused control is never hidden under it. A page may have one bar on each edge, or two hugging bars with at start and at end. With hug it is only as wide as what it holds, at the reading end, with no line: a help or source link, or one button, that stays at a corner of the screen while the page scrolls. Write stick bottom and hug, and put it last on the page, where it is also last to be read and tabbed to. On a page that may be shorter than the screen, put a spacer with size fill before it, so it is at the foot of the screen there too. It takes the bottom edge, so a page has one corner and no other bottom bar beside it. A window over the page covers it, and it is not printed. |
| [brand-section](#brand-section) | atom | Puts everything inside it in a named brand, so one page can show or switch more than one whole brand. It is never a way to restyle one part: a look for one use is a step on the block's own settings. |
| [busy](#busy) | atom | Shows that something is loading. |
| [button](#button) | atom | Starts an action when pressed. A search button with a key hint is a card with maxwidth holding a row of an icon, this button with cover, and a key, the card in a row with grow first when it is in a bar. A grey second button, or one filled in any colour but the action colour, is emphasis secondary with the brand's --button-secondary-surface, whose edge must be seen at 3 to 1, or emphasis quiet with --button-quiet-surface, which has no edge. A bell with a number is icon with iconframe, badgecount and badgelabel: the count sits over the corner of the icon. With an image or a colour-area chip or an avatar in its picture slot the picture is the whole button, named by its label, such as the last circle of a group of avatars that opens the rest. |
| [card](#card) | atom | A framed surface that holds other blocks, named as a group when it has a label. A row of a list pressed as a whole, such as a chat with an avatar, two lines and a time, is a card holding those blocks and a link or a button set to cover. It is the group its parts react to: a link or an icon in it set with cardhover reacts when the card is hovered or something in it has focus. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline. round gives one card a corner of its own, in place of the one the brand gives every card. |
| [change-story](#change-story) | atom | One change told line by line: an agent asks three times and the registry answers each time, with a dot that follows the change along the path it takes and turns back when it is refused. It plays once, when scrolled into view. |
| [checkbox](#checkbox) | atom | One yes or no. With tone its ticked box is filled in that colour. |
| [code-sample](#code-sample) | atom | Shows a piece of code or a file's contents exactly as written, coloured by its language, numbered, with lines marked, added or removed, or compared with what it was. |
| [colour-area](#colour-area) | atom | One way of picking part of a colour: a square of shades, a ring of hues, a strip for one channel such as opacity, or a chip that shows a colour. The arrow keys move it and one press sets it, so nothing needs a drag. With name, xname or yname it is sent with a form. The colour-panel recipe joins several with a typed field and ready swatches. For the browser's own control use colour-field. |
| [colour-field](#colour-field) | atom | Pick a colour. It uses the browser's own colour control. For an area, sliders, typed values or ready colours use colour-panel. |
| [columns](#columns) | atom | Lays blocks out in columns: equal ones, a set number at each of Tailwind's breakpoints or as many as the space allows, or two side by side in a set proportion, or a side column of a set width beside the rest, from a screen size it names, one of which may stay in view while the other scrolls. Its widest and its space may be steps that change with the screen. |
| [container](#container) | atom | Holds what is inside to a set width, centred: stepping up at Tailwind's breakpoints like Tailwind's container, or to a step of the brand's frame scale, the width a design measures. Its padding may change with the screen. |
| [data-tree](#data-tree) | atom | A tree of any depth drawn from nested data or a data value, as rows or as columns, on the page or opened from a field as one combobox. Rows can be chosen, ticked, looked up, moved to a new parent, loaded as they are opened and marked unavailable. It is one stop of the Tab key: the arrows go through the rows, open and fold them, Enter chooses and Space ticks. Any blocks can stand at the end of a row: put them in the slot ends, one for each value listed in endrows, in that order. Tab goes from the row in hand into its block. |
| [date-field](#date-field) | atom | A field for one date. It is the first choice for a date in a form: the browser's own control, where a person types the day, the month and the year each in its own part, or opens the picker their device shows. For a start and an end, use the date-range recipe. To pick from days where some are closed, use the calendar recipe. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535). |
| [date-time](#date-time) | atom | A date or time, written the way the page's language writes it, with the month in full. For a short form, such as "25 Dec 2026", "Dec 25" or "3:40 PM", show words with the date, day-month or time formatter; for "2 hours ago" the relative-time formatter. For a month and its year as words, such as a heading, use the month formatter. |
| [day-grid](#day-grid) | atom | The days of one month, or two, to pick one day, a week, a first and a last, or several. With unit it is a grid of months, quarters, years or decades instead. It is a part, not a whole control: it has no buttons to change the month, so use the calendar recipe, or date-range for a start and an end in a form. For one date in a form, use date-field. |
| [dial](#dial) | atom | A value picked round a circle: an angle, or an hour or minute on a clock face. The arrow keys, Home, End, Page Up and Page Down move it, a press on the face sets it, and the thumb can be dragged round. change is raised as the value moves, and done once a press or drag on the face is let go, or Enter or Space is pressed on a clock face, so a page can move from hours to minutes there and not at the first arrow key. Use slider for a value on a straight line, colour-area with shape ring for a hue, and time-field for a time in a form, which a phone shows its own picker for. |
| [disclosure](#disclosure) | atom | Words that open to show more. The browser's own details and summary, so it works with the keyboard and a screen reader and needs no script. How it looks (its words, its room, its arrow and which way it points, and whether a stack of them is raised) is the brand's, in the --disclosure-* settings. For an arrow that points right while closed and down while open, the brand sets --disclosure-arrow-turn to -90deg and --disclosure-arrow-open-turn to 0deg. |
| [divider](#divider) | atom | A line between two sections. It runs the full width unless given a length. Inside a row set to grow it, it fills the rest of the row, such as the space after a title. A solid or dashed line is the brand's line colour, or a step of the brand's tones when given one, such as a coloured rule under a title. For words in the middle of a line, such as "or continue with", place a divider, a text and a divider in a row with grow ends and narrow keep. With direction down it runs from top to bottom, such as the line between two markers of a timeline or between two parts of a row. |
| [drift-picture](#drift-picture) | atom | A picture of one kind of drift going from out of line to in register, as it is scrolled into view: one section rebuilt three ways (architecture), twelve different buttons (design), or a field the backend renamed (contract). |
| [embed](#embed) | atom | Another site's content in a frame, such as a map or a video player. Its address is https: on a host listed in frameHosts in inregister.json, and never the page's own site: anything else is not drawn. It is sandboxed: with nothing else said, no script runs in it, it cannot send a form, open a window or fill the screen. runs, fullscreen, popups and forms each give one of those, and it can never move the page it is in. It loads when it is near the screen. Its label names it. |
| [field-error](#field-error) | atom | Says what is wrong with a field. It is read out with the field, and marks the field as not valid. It has a live role, so an error that appears after the page has loaded is spoken. Where a constraint refuses its field, it shows that constraint's words, so it needs no text of its own. |
| [field-group](#field-group) | atom | A set of fields that belong together, with a title. |
| [field-hint](#field-hint) | atom | A line of help under a field. It is read out with the field. |
| [field-label](#field-label) | atom | Names a field. Read aloud by screen readers. |
| [figure](#figure) | atom | A picture or chart with its caption. |
| [file-field](#file-field) | atom | Choose a file to send. It uses the browser's own file control. With drawn set to button it is a button with your words in place of the browser's field, such as Upload a picture, the chosen file's name after it. It can also be drawn as a text field with a placeholder, or as a large area that takes a press anywhere. |
| [file-preview](#file-preview) | atom | A small picture of a file a person has chosen in a file field, before it is sent. It reads the file from the field on the page, so no file and no address is kept in state. A file that is not a picture draws nothing. The upload-list recipe shows one beside each name. |
| [form](#form) | atom | Gathers fields and sends them. Pressing Enter in a field sends it. It checks its fields first: a required field left empty, or an email that is not one, holds the send and the browser says why, so submit is raised only for a form that passes. A rule across fields or one the backend shares is a constraint: the action names it in "must" (find "validate a field"). One button with submits is enough to save, and on submit may also set a value or close a window. Never two Save buttons swapped by when, and never a button disabled until the form is valid: it stays on, and a press says what is missing. |
| [gradient-field](#gradient-field) | atom | The colour stops of a gradient on one track that shows it. Each stop is moved with the arrow keys or one press on the track, added with Insert and taken away with Delete. It raises change with the stops, the stop in hand and the stop an add would make, so buttons and a colour picker beside it can act on them: the gradient-editor recipe joins them. It sends nothing with a form. |
| [heading](#heading) | atom | A heading. Rank 1 is the page's own title, and a page has exactly one. The other ranks are for sections. The rank is where it sits in the outline; size, leading and the other looks are how it is drawn, so any rank can wear any step. With an icon, the icon is drawn before its words, in the same tone, and hidden from a screen reader. A pressable heading holds its words in a button. A heading whose words are a link holds a link or an outside-link in its link slot and no text: it is heard as one heading holding one link, in the heading's own type, and with cover on that link a press anywhere on the card follows it. |
| [highlight](#highlight) | atom | Marks words as found or important. With find or terms it draws a whole text and marks only what is found in it, as one paragraph that wraps. |
| [icon](#icon) | atom | A small symbol, drawn in one colour. For a symbol in several colours, such as a flag or a logo in its own colours, use the image atom at width icon. |
| [image](#image) | atom | A registered picture or logo, drawn by its name, or a picture whose address and alt text come from content or from a call's answer: a path on this site such as /assets/product-1.webp, or an https: address on a host the definition lists. The registry holds a registered picture's file, size, alt text and a picture for each brand that has its own. It keeps the file's own colours, so a symbol in several colours, such as a flag or a company's logo, is a registered image drawn at width icon, in place of an icon, which takes one colour. A real colour that comes from data, such as a product's, is a small round picture of it (round full, width icon or avatar) with the colour's name as its alt text. A picture may sit on a backing, one of the brand's surfaces, with room round it, so a dark logo can be read on a dark card. It may be cut to a height and placed in its box. It draws no link of its own: a picture that opens its full size is the linked-image recipe, an outside-link holding an image. |
| [inline-code](#inline-code) | atom | A word or two of code inside a sentence. |
| [key](#key) | atom | A keyboard key, such as Enter. |
| [layer](#layer) | atom | Draws blocks on top of each other in one place, such as a Sale badge on the corner of a product photo (the image in fill, a badge in top-start, with hug and inset), a status dot on an avatar (bottom-end) or an edit button on a cover photo. Each slot puts what is in it at one spot: fill, top-start, top, top-end, start, center, end, bottom-start, bottom or bottom-end. Start and end follow the reading direction. Later slots are drawn on top of earlier ones. It may be as wide as what it holds or as a step of the media scale, never wider than its place, so what sits at a corner sits on the corner of a picture, and what sits at a spot other than fill may stand back from the edge by a step of the space scale. A picture in fill with fit cover, and no ratio or maxheight, is as tall as the layer when something else in it is taller, such as a screen-high stack. For words over a picture, such as a hero image or a picture card, put the picture first and over it a stack with wash scrim, push last-down and padding, holding the words: the scrim keeps them readable over any picture. For a caption bar the width of the picture, put that stack in bottom and give stretch. |
| [layers-picture](#layers-picture) | atom | A picture of how the system fits together: four layers each register into one state registry through the check, and a web socket sends every change back out to everyone who subscribed, the layers themselves included. On a loop, a change travels in and fans out. A dashed box is partly built. |
| [link](#link) | atom | Goes to another page. |
| [list](#list) | atom | A list of items: bulleted, numbered, bare, or inline, where the items run on in one line with a separator between them and none after the last. The separator is in the muted colour, or a step of the brand's tones. With the trail look it is a trail of links back up from a page, and with the pages look the links to the pages of a long list. With a tap step, everything a person presses in it is at least that size. For the steps of a task a person presses, use the step-marker recipe, and for a long list an API pages, the paged-list recipe. |
| [masonry](#masonry) | atom | Lays out blocks of different heights in columns, each column packed close with no gaps, like a wall of bricks. |
| [meter](#meter) | atom | A reading within a known range, such as storage used. |
| [mosaic](#mosaic) | atom | A picture: a mosaic of square tiles that start a little out of line and settle into exact alignment, once, when it is first drawn. It is filled with the brand's settings, so it takes any brand. |
| [number-field](#number-field) | atom | A field for a number. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535). |
| [option](#option) | atom | One choice inside a select, a list of suggestions, a listbox or a combobox. In a select or a list of suggestions it is not shown: the block that holds it draws the choice. In a listbox or a combobox it is a row: the words typed so far are drawn heavier, and a chosen one has a tick. A row may hold an icon and a second line. With blocks in content, a row a site draws itself, such as a picture beside two lines: they are only looked at, and the label and description are still what a screen reader says, what is typed is matched against and what a field is given, so say in them what the row shows. Nothing in content can be pressed. A disabled one is still reached and read, cannot be chosen, and says why in the row. A title over a group of them is a text placed first in an option-group: it is not counted as a choice. |
| [option-group](#option-group) | atom | A named group of options, such as buttons or ticks, that a listbox, a menu or a pick-one behaviour can sit on. It lays its options out one under another or side by side, and a screen reader says its name when focus enters it. It is a group until a behaviour tells it otherwise: the behaviour sets its role, and the group never takes it back. It holds no choice of its own and moves no focus. |
| [outside-link](#outside-link) | atom | Goes to an address on another site, or to one this site serves that has no page in the definition, such as a terms page or a sign-out route, or gets a file. It can look like a link or like a button, or be a picture: with an image in its picture slot the picture is the link, named by the picture's alt text, such as a photo that opens its full-size file. For an icon as the whole link, such as a source code mark, write icon and show icon-only, with no picture: the label still names it. A round one is look button with iconframe square, and round set to round where the brand's buttons are not. |
| [overlay](#overlay) | atom | The browser's own modal window, drawn once and kept, with three parts for what it holds: a top, a body and a footer. It does only what the browser does: while open, the page behind it is out of reach, unless modal is false, and Escape closes it. It holds no open state of its own: the overlay stack does. Give it a handle, and it registers into the stack by that handle; the page opens it with { "open": "<handle>" }, and it asks the stack to close itself when the browser closes it, when it is dismissed, or on { "close": "<handle>" }. A second overlay opens on top of it only when marked stacking, such as a confirm. It has no title or close button of its own: put them in its top, or a close button in its corner slot, which stands in the top corner of the screen at the reading end, outside the window, on the scrim so it is always readable, still inside the window for the keyboard, and name it with a label, or with labelledby pointing at the handle of a heading inside it, and describe it with describedby pointing at the words that say more. It may be an alert window, for a question that must be answered, and may put first focus in its body, in its footer or on itself. When it holds more than fits, either the whole window scrolls with its top and footer stuck to its edges, or only its body scrolls, as a region the keyboard reaches; a fade at the end of what scrolls shows there is more, until it is scrolled to the end. A top or footer with nothing in it takes no room. Each part takes the padding step all round, and less where two parts meet. It may send every set of tabs inside back to its first tab each time it opens. It may stand against one side of the screen, come in by a named motion, and be drawn on a step of the surface scale. Its width is a step of the panel scale, its height a step of the panel height scale, its words a step of the size scale, its padding a step of the space scale, its corners a step of the radius scale, its edge one of a few named edges, and the page behind it may be blurred by a step of the blur scale. It moves in and out with the brand's motion, and stays still for a person who asked for less. A site's code opens and closes it by the same handle: overlayStack().open('<handle>') and .close('<handle>'). |
| [placeholder](#placeholder) | atom | A shape that stands in for content still loading. |
| [plot](#plot) | atom | A chart: figures drawn as bars, lines, areas and points on one or two axes, as the slices of a whole, round a centre, as a funnel, a pyramid or tiles, as a grid of cells, as shapes on a map or as flows between places. The figures come from the page's content or an answer as rows, and each series names the field it draws. A screen reader gets a table of the same figures. The arrow keys and a pointer give each row's figures. Series differ by pattern, dashes and shape as well as by colour. |
| [progress](#progress) | atom | How far along a task is, as a bar, a ring or an arc. How thick its line is comes from a thickness step, or the brand setting --meter-height. |
| [qr-code](#qr-code) | atom | A QR code drawn from a value, such as an address for a phone to open. Put a link to the same address beside it, for a person who cannot scan it. Its dark and light are the brand settings --qr-ink and --qr-paper, or a tone for each. For a picture in its middle, use the marked-code recipe. |
| [quote](#quote) | atom | A quotation, with its source. |
| [radio](#radio) | atom | One choice out of a few. Radios with the same name work as a set. With look card it is a card to pick, such as a theme with a small picture of it above its name. With tone its chosen circle is in that colour (a card draws no circle). With look chip it is a round filled chip, with look swatch a bare swatch, and with markicon a symbol such as a star. |
| [ratio-box](#ratio-box) | atom | Keeps a fixed shape, such as 16 by 9. |
| [region](#region) | atom | A named part of a page: header, navigation, main, side, footer, search, or a section of its own, such as a panel of filters. With look bar, its links are a header's, the current one with a line under it in the action colour. With look side, its links are rows of a side navigation, the current one with a fill, its words and a mark down its start side, each a brand setting (--nav-current-surface, -text, -mark; in a dark side bar --inverse-nav-current-surface and -mark). A link with no tone takes --side-link-text at rest, and --inverse-side-link-text in a dark side bar. The room inside a row is --side-item-room at its sides and --side-item-room-block above and below, and between its icon and words --side-item-gap. A side bar or a drawer of links uses it. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline. |
| [rich-text](#rich-text) | atom | Paragraphs, headings, lists, quotations, code, rules, tables and pictures, with bold, emphasis, links, marks and line breaks, drawn from structured content, never from markup. It is also how a link sits among words, such as a line agreeing to terms: one paragraph whose parts carry the links, so each language puts them in its own order, and in a stack with align center it is centred. Its pictures may share one look: a backing, room round them, a corner and an edge. With tone every word takes one step of the brand's tones, such as muted for a note, and a link in it keeps its line, so it still reads as a link. |
| [rich-text-editor](#rich-text-editor) | atom | A box for formatted text: paragraphs, headings, lists, quotations and code, with bold, emphasis, links and other marks. Its value is the structured value rich-text draws, never markup, and pasted or dropped content is taken as plain text. Put buttons with the format-text behaviour in a toolbar above it. |
| [row](#row) | atom | Places blocks side by side when there is room, and stacks them when there is not. A row on a wide screen that is a stack on a phone is narrow stack: below 24rem of its own width each item takes a full line. With overlap small pictures sit partly over each other, such as the people on a task. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline. |
| [schedule](#schedule) | atom | Events on a grid of time, by their start and end, over one to seven days or over several resources on one day, or with view as a timeline, a span of days or a month. Events that overlap stand side by side. The grid is one stop of the Tab key, the arrows go from event to event, and End goes to a free time. With edit, an event is moved and made longer or shorter by dragging, by Alt with the arrows or by the buttons in its slots, and empty time makes a new one. For one month of days to pick from, use the calendar recipe. view timeline puts a row for each resource, or each day, with the hours across; view days puts a row for each resource with the days across, span of them, and each event a bar as long as it runs; view month puts a week in each row. In those the arrows are turned: left and right go along time, up and down between rows. An event with allday stands in a row over the time grid, and end names its last day. An event that lists others in after has a line from each in a timeline or days view, and moves when they are moved. A resource may stand under another by parent, and in a timeline or days view the resources are then a tree that opens and closes. A timeline takes days with resources, each day with its hours. In a month, firstday starts the weeks and daypress makes each day's number a thing to press. weekends tints the days of the weekend. |
| [scroll-box](#scroll-box) | atom | An area that scrolls inside itself. With follow it starts at its end and stays there as rows are added, unless the person has scrolled up, as a chat or a log does. It may fade its words out above its end, in the colour of the surface it sits on, until it is scrolled to the end. With fade, a box that scrolls sideways also fades at each side that has more, while it does not hold the focus. With look bare it has no frame and no padding. How tall it may grow is --scroll-max, set in brands/shared.css or in every brand; it may follow the height of the screen, such as min(60dvh, 32rem). A group of rows in a card that would squeeze on a phone goes in one with look bare, height all and a contentwidth: it scrolls sideways, by touch or with the arrow keys once it has focus, and the page does not. |
| [segment-field](#segment-field) | atom | A date, a time, or both, typed part by part in the brand's own look, with one edge round them, or a start and an end in one edge. Use date-field or time-field first: they are the browser's own, with a phone's own picker. Use this one where the parts must be in the page's language and region whatever the browser is set to, where seconds or a range are typed, or where the brand must draw the parts. It sends the value as date-field does, so required, min and max work in a form. |
| [select](#select) | atom | Pick one from a list. To start with nothing chosen and no words, give value "" and no placeholder. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535). |
| [skip-link](#skip-link) | atom | Lets a keyboard user jump past the navigation. |
| [slider](#slider) | atom | A value picked along a line. |
| [spacer](#spacer) | atom | Pushes blocks apart. With size fill, or no size, it takes the room left over in a row or a stack. Placed straight in the list of a page with the full frame, it takes the room left of the screen's height: one puts what follows at the foot, two put what is between them in the middle. The size may change by screen, such as "8 lg:0" for room on a phone only. |
| [stack](#stack) | atom | Places blocks one under another. With surface it is drawn on a surface of its own, such as a dark side bar with inverse: words, links, lines, icons and buttons inside read on it, as in a drawer with the same surface. With wash set to action it is a section filled with the brand's action colour, such as a call to sign up, and what is in it takes the colour that reads on the fill. A brand with --wash-action-end runs that fill to a second colour, a gradient, as on a hero panel or the side of a sign-in page. With wash set to scrim it is a see-through layer over a picture, placed over it in a layer, and what is in it takes the scrim's words colour. A main part inset beside a side bar is a stack with surface, round, padding and push last-down in a column with height screen and padding, as the blocks guide shows. Its shadow and its corner may be there only from a screen size up, such as shadow "none lg:low". A chat bubble is this stack with round and padding, placed in a row so it is only as wide as its words: a row with spread end puts it at the end. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline. |
| [status-dot](#status-dot) | atom | A small mark for online, away or offline. The marks differ in shape, never in colour alone. |
| [suggestions](#suggestions) | atom | A list of suggestions a text-field can offer as you type. The browser draws the list, so it is the simple choice for a short list with nothing to style. For a long list, or one that needs a look of its own, use combobox. |
| [switch](#switch) | atom | Something that is on or off, and takes effect at once. Space and Enter both flip it. Enter never submits a form from a switch, as on a switch drawn as a button, and a held or composing Enter does nothing. With tone its track is that colour while on. |
| [table](#table) | atom | Facts in rows and columns. It has a caption and a header for every column. It scrolls sideways inside its own box on a narrow screen. Where the columns would squeeze there, such as names that wrap, give minwidth a step of the frame scale: the table is at least that wide, so it scrolls sideways in its box and the page does not. paddingblock is the room of every cell and head; to give only the cells room and leave the head as the brand draws it, set the brand's --table-cell-padding-block; the sides of every cell and head are --table-cell-padding-inline. One table takes its own room with padding, paddinginline or paddingblock, so no second brand is needed; headfit keeps a head that holds a tick box as tall as a head of words. A column of tick boxes is fit in widths, so it is no wider than a box. A column of long names has a step in widths and is listed in cut, so its words end in an ellipsis. |
| [tag](#tag) | atom | A label. Without anything inside it is a plain filled chip. With a fill it takes a data colour and the words that go with it. With a tone and no fill, its words and edge take a step of the brand's tones on the surface behind it, such as accent for skill chips. What the page puts in its end slot is drawn inside it after the words, such as the remove button of the removable-tag recipe. |
| [term-list](#term-list) | atom | Pairs of a name and its value. |
| [text](#text) | atom | A line or paragraph of text. |
| [text-area](#text-area) | atom | Several lines of typed input. It grows with what is typed. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535). |
| [text-field](#text-field) | atom | One line of typed input, such as a name or a search box. It is drawn filled, or with only a line under it, by brand settings: --field-surface is its fill, --field-border-width "0 0 1px 0" leaves only the line below, and --field-line is that line, which the check holds at 3 to 1. Its label is read aloud by screen readers. It validates what is typed with no code: required, an email or web address by its kind, at least or at most so many characters (minlength, maxlength) and digits only, and it says the invalid words. A rule the field cannot say itself, such as a second password that must match the first, is a constraint: the action names it in "must" (find "validate a field"). It raises change only when a person leaves the field or presses Enter. To filter or search as a person types, add the live-value behaviour and answer its value event. What goes in start and end stands inside the field's box: an icon, a unit such as a currency symbol as a text, or a button. For a password a person can show, keep the choice in local state, set kind with the match helper, and put a button in end that changes it. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535). |
| [time-field](#time-field) | atom | A field for a time. It uses the browser's own time control. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535). |
| [toggle-button](#toggle-button) | atom | A button that stays pressed or not pressed. It is also a star, favourite or bookmark that stays on. |
| [video](#video) | atom | A video, with captions. |
| [watermark](#watermark) | atom | Words tilted and repeated over all the room it is given, behind what they mark. It is decoration that a screen reader passes over, so say what it means in text too. |
| [wordmark](#wordmark) | atom | The product's name drawn as a mark: a small register mark, the name in the heading typeface with its last part set apart in the brand's highlight colour, and the tagline under it in small capitals. It names the product. It is not a heading. |

## Atoms in detail

### amount

A number or a sum of money, written the way the page's language writes it.

- **Level:** atom
- **Web element:** `<ir-amount>`, exported as `IrAmount`
- **Other names:** `money`, `price`, `currency`
- **Drawn by:** web
- **Control:** `<data>`, made once and kept
- **Defined in:** `definition/atoms/amount.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `motion` | any | `none`, `roll` | no | With roll, the digits that change roll into place. Still for a person who asked for less motion. The default is none. |
| `value` | number |  | yes |  |
| `kind` | any | `number`, `money`, `percent` | no |  |
| `currency` | string |  | no | The three-letter code of the currency, such as EUR. Needed for money. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `align` | any | `start`, `center`, `end` | no |  |
| `numbers` | any | `tabular`, `proportional` | no |  |
| `decimals` | any | `0`, `1`, `2`, `3`, `4` | no | Writes exactly this many digits after the point, such as 9.30. Left out, up to three, or the currency's own for money. |
| `signed` | boolean |  | no | Writes a plus sign before a number above nothing, for a change such as +4. |
| `marks` | any | `comma-point`, `point-comma`, `space-comma`, `space-point`, `apostrophe-point` | no | The marks between thousands and before the decimals, in place of the page language's own, where a figure must read one way everywhere. |

### announce

Tells a screen reader about a change it cannot see.

- **Level:** atom
- **Web element:** `<ir-announce>`, exported as `IrAnnounce`
- **Other names:** `live-region`, `status-message`
- **Drawn by:** web
- **Control:** `<output>`, made once and kept
- **Defined in:** `definition/atoms/announce.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `urgency` | any | `polite`, `now` | no | With polite, it waits for the screen reader to finish. With now, it cuts in. |
| `says` | string |  | no | A part whose words it reads aloud in place of text, as @handle.name: a moment after it arrives, and again whenever they change. Give text or says, never both (IR170). |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | no | The words to read aloud. They are read each time they change. Give text or says, never both (IR170). |

### audio

A sound recording.

- **Level:** atom
- **Web element:** `<ir-audio>`, exported as `IrAudio`
- **Other names:** `audio-player`
- **Drawn by:** web
- **Control:** `<audio>`, made once and kept
- **Defined in:** `definition/atoms/audio.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `src` | string (address) |  | yes | The address of the recording. A path on this site, or an https: address on a host in pictureHosts in inregister.json. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

### avatar

A person's picture, or their initials. It takes no press of its own. For an avatar that is a button, or one that opens a menu such as an account menu, or a popover, put it in a card with emphasis bare, in a row beside a button with cover, emphasis text and iconalone, or a menu with trigger.cover: a press on the picture presses it. The button keeps a symbol beside the picture, and its label is its name. Do not use overlap, which draws the picture over the button.

- **Level:** atom
- **Web element:** `<ir-avatar>`, exported as `IrAvatar`
- **Other names:** `profile-picture`, `avatar-button`, `picture-button`, `avatar-popover-trigger`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/atoms/avatar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `image` | string (image) |  | no | A registered picture drawn in it, such as a team's mark. The person is still named once, by name. |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `src` | string (address) |  | no | The address of the picture. A path on this site, or an https: address on a host in pictureHosts in inregister.json. Without it the initials are shown. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `ring` | any | `none`, `thin`, `thick` | no |  |
| `icon` | string (icon) |  | no | The symbol shown when there is no picture and there are no initials, in place of the person symbol, such as a group or a shop. |
| `fromname` | boolean |  | no | With true and no initials given, they are the first letters of the first and last words of the name. |
| `late` | boolean |  | no | With true the initials or symbol are held back while the picture loads, for the brand's --motion-wait, so a quick connection shows the picture alone. A picture that fails shows them at once. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `image` cannot go with `src`. Both say which picture it shows, so only one of them can.
- `boxwidth` cannot go with `width`. Both say how big the avatar is, so only one of them can.
- `fromname` cannot go with `initials`. Both say what letters it shows, so only one of them can.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `name` | plain | yes | The person's name. Read aloud by screen readers. Required. |
| `initials` | plain | no | One or two letters to show when there is no picture. |

**Events**

| Name | Carries |
|---|---|
| `loading` | nothing |
| `load` | nothing |
| `error` | nothing |

### badge

A short label that marks a status or a role.

- **Level:** atom
- **Web element:** `<ir-badge>`, exported as `IrBadge`
- **Other names:** `pill`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/atoms/badge.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `case` | any | `none`, `upper`, `lower`, `title` | no | The letter case of the label, as on a heading. The words stay as written for a screen reader. |
| `washedge` | boolean |  | no | With wash, draws a thin edge in the colour that matches it (--wash-<step>-edge), or in the line colour for a wash with none. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `dashed` | boolean |  | no | Draws the badge's edge dashed, such as for a draft. It is drawn at least as thick as the brand's rule, so a brand with no badge edge still shows the dashes. |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `iconplace` | any | `start`, `end` | no | Which side of the letters the symbol is drawn on. Start is the default. |
| `icon` | string (icon) |  | no | A symbol drawn before the words, at the brand's badge icon size, by name from the brand's icon set. It is hidden from a screen reader. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `ring` | any | `none`, `thin`, `thick` | no |  |
| `motion` | any | `none`, `pulse` | no | With pulse, a ring spreads from the badge while something is going on. The words stay as they are. Still for a person who asked for less motion. |
| `variant` | any | `shadcn.secondary`, `shadcn.destructive`, `shadcn.outline` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `iconplace` needs `icon`. It places the symbol, so there must be one.
- `washedge` needs `wash`. The edge matches the wash, so it does nothing without one.
- `tone` cannot go with `wash`. A tone colours the words and a wash brings its own words colour, so only one of them can.
- `tone` cannot go with `fill`. A fill brings its own words colour, so only one of them can.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the badge says. |
| `spokenlabel` | plain | no | What a screen reader says in place of the badge's letters, such as 'Sam starred this' for a round S. Needed for a badge of one letter (IR225). |

### band

The sample company's own block, not in a release (use a stack with wash or surface there). A section that runs the full width of the page in one of the brand's tones: plain, strong (the brand's solid wash) or inverse (the brand's inverse panel). Everything inside reads the brand's settings as usual and comes out right on the tone.

- **Level:** atom
- **Web element:** `<ir-band>`, exported as `IrBand`
- **Other names:** `section-band`, `stripe`, `full-bleed`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `registered/band.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tone` | any | `plain`, `strong`, `inverse` | no |  |
| `anchor` | string |  | no | A name a link on the same page can jump to, such as start for #start. |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### bar

A bar that stays fixed to the top or the bottom of the page while the rest scrolls, such as a header or a row of actions. It is on the page's surface with a line, unless surface names another and edge is none. It sits above the page and below badges, drawers, dialogs and toasts. It tells the page how much room it takes, so a focused control is never hidden under it. A page may have one bar on each edge, or two hugging bars with at start and at end. With hug it is only as wide as what it holds, at the reading end, with no line: a help or source link, or one button, that stays at a corner of the screen while the page scrolls. Write stick bottom and hug, and put it last on the page, where it is also last to be read and tabbed to. On a page that may be shorter than the screen, put a spacer with size fill before it, so it is at the foot of the screen there too. It takes the bottom edge, so a page has one corner and no other bottom bar beside it. A window over the page covers it, and it is not printed.

- **Level:** atom
- **Web element:** `<ir-bar>`, exported as `IrBar`
- **Other names:** `sticky-header`, `sticky-bar`, `action-bar`, `corner-button`, `floating-action-button`, `fab`, `floating-link`, `help-link-at-corner`, `fixed-corner`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/bar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `layer` | any | `bar`, `badge` | no | Where the bar stands over the page. bar, the default, is above the page and below badges. badge puts it level with badges, so one written after them covers them. Drawers, dialogs and toasts stay above it either way. |
| `at` | any | `end`, `center`, `start` | no | Where a bar with hug stands along its edge: with stick it names a corner or the middle of the top or the bottom. Start and end follow the reading direction. The default is end. |
| `offset` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `washedge` | boolean |  | no | With wash, draws a thin edge in the colour that matches it (--wash-<step>-edge), or in the line colour for a wash with none. |
| `stick` | any | `top`, `bottom` | no |  |
| `fixed` | boolean |  | no | With true it stays on the screen wherever the page is scrolled to. Without hug it goes across the whole edge, such as a header or a bottom navigation, and takes its own room in the page, so it covers nothing; write it directly on the page, not inside another block (IR196). With hug it is a small box at a corner that may be written anywhere; it makes no room, so it can stand over the end of the page. It scrolls inside itself past most of the screen's height. |
| `pinpast` | boolean |  | no | With true it stands where it is written, inside whatever holds it, and once the page scrolls past that place it is held to its edge of the screen: the top, or with stick bottom the bottom, while its place is still below. Its place is kept, so nothing jumps. The page hears pin, with pinned true or false. |
| `hug` | boolean |  | no |  |
| `bare` | boolean |  | no | Nothing is drawn behind what the bar holds, so the page shows round it. Only with hug, and only for filled buttons: each brings its own surface, so it stays readable over anything that scrolls under it. |
| `edge` | any | `line`, `none` | no | Whether a rule divides the bar from the page. The default is line. |
| `surface` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `pinpast` cannot go with `fixed`. Fixed is held from the start, and pinpast only once its place is passed.
- `at` needs `hug`. A bar across the whole edge has no place along it.
- `offset` needs `hug`. A bar across the whole edge sits on that edge. Only a bar that hugs stands off it.
- `washedge` needs `wash`. The edge matches the wash, so it does nothing without one.
- `wash` cannot go with `surface`. Both fill the bar.
- `bare` cannot go with `wash`. Bare leaves out the box that a wash would fill.
- `bare` needs `hug`. A bar across the page needs its own surface, or the page shows through behind its words.
- `bare` cannot go with `surface`. Bare leaves out the box that surface would colour.
- `bare` cannot go with `edge`. Bare leaves out the box that edge would draw a line on.

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `pin` | `pinned`: boolean |

### brand-section

Puts everything inside it in a named brand, so one page can show or switch more than one whole brand. It is never a way to restyle one part: a look for one use is a step on the block's own settings.

- **Level:** atom
- **Web element:** `<ir-brand-section>`, exported as `IrBrandSection`
- **Other names:** `theme-section`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/brand-section.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `brand` | string (brand) |  | yes | The id of the brand, as listed in inregister.json. |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### busy

Shows that something is loading.

- **Level:** atom
- **Web element:** `<ir-busy>`, exported as `IrBusy`
- **Other names:** `spinner`, `loader`, `loading`
- **Drawn by:** web
- **Control:** `<div>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/busy.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `fill` | string | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The data colour it is drawn in. |
| `size` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `look` | any | `ring`, `dots`, `bars`, `square` | no | A turning ring, the default, three dots or three bars that take turns, or four dots in a square that turns. They stand still for a person who asked for less motion. |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `track` | any | `pale`, `none` | no | What a ring turns over: a pale whole ring, the default, or nothing, so three quarters of a ring turn. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `fill` cannot go with `tone`. A ring has one colour.
- `thickness` cannot go with `look: dots` or `look: bars` or `look: square`. Only a ring is a line with a thickness.
- `track` cannot go with `look: dots` or `look: bars` or `look: square`. Only a ring turns over a track.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

### button

Starts an action when pressed. A search button with a key hint is a card with maxwidth holding a row of an icon, this button with cover, and a key, the card in a row with grow first when it is in a bar. A grey second button, or one filled in any colour but the action colour, is emphasis secondary with the brand's --button-secondary-surface, whose edge must be seen at 3 to 1, or emphasis quiet with --button-quiet-surface, which has no edge. A bell with a number is icon with iconframe, badgecount and badgelabel: the count sits over the corner of the icon. With an image or a colour-area chip or an avatar in its picture slot the picture is the whole button, named by its label, such as the last circle of a group of avatars that opens the rest.

- **Level:** atom
- **Web element:** `<ir-button>`, exported as `IrButton`
- **Other names:** `btn`, `large-button`, `call-to-action-button`, `cta-button`, `set-width-button`, `red-count`, `notification-count`, `fixed-width-search-button`, `search-button-with-key-hint`, `grey-button`, `secondary-button`, `bell-with-a-count`, `icon-button-with-a-badge`, `round-icon-button`
- **Drawn by:** web
- **Control:** `<button>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/button.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `chips` | list of string |  | no | Words drawn as chips inside the button, such as the choices picked from a list of several. The label is then read and not drawn, so give it the same words. With none, the label shows. |
| `leastwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `waiting` | boolean |  | no | Puts it into the waiting state from outside, as while a file is being made or another part saves: a spinner, its width kept, and presses do nothing. A press that runs an action of its own waits by itself, with no setting. |
| `name` | string |  | no | What its value is sent under. With submits, the pair is sent when this button sends the form. Without, the value is sent with the form the button sits in, such as the choice picked from the list it opens. |
| `resets` | boolean |  | no | Makes this the button that puts every field of its form back to how it started. |
| `field` | string |  | no | The name of the button on the page, for a button that shows only a value, such as the button of a sort menu. A field-label with the same "for" must stand with it: a screen reader says the label and then the button's words. |
| `submits` | boolean |  | no | Makes this the button that sends the form it sits in. |
| `value` | string |  | no | What the button stands for. It is sent with its form under name, when it has one, and a tree that keeps which rows are chosen says it. Left out, a tree says the button's words. |
| `cover` | boolean |  | no | Lets a press anywhere on the card it sits in press it, as a link's cover does, such as a row of a list of chats with an avatar, two lines and a time. It also makes an avatar or a picture a button: put both in a card, the button after the picture in a row, not under it with overlap. The card's other controls are still pressed on their own. Draw it with emphasis text. |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. Without it the button takes the brand's button case. The words stay as written for a screen reader. |
| `icon` | string (icon) |  | no | An icon drawn beside the label, by name from the brand's icon set. It is hidden from a screen reader, which reads the label. |
| `iconplace` | any | `start`, `end`, `top` | no | Which side of the label the icon is drawn on, or above it with top, as in a bar of icons with their names. Start is the default. An arrow at the end turns round in a language read right to left. |
| `done` | boolean |  | no | Marks a step or task that is done: the brand's check symbol takes the place of an icon, and donelabel is said after the words. In a list with the steps look the check stands in place of the step's number. |
| `iconalone` | boolean |  | no | With true and an icon, only the icon shows. The label stays as the name a screen reader says, so it is still required, and a button that opens something draws no arrow. Use it for a trigger, such as a popover's or a menu's, that shows only its icon. For a button on its own, give it an iconframe. |
| `iconframe` | any | `square`, `padded` | no | Shows only the icon, in a frame of its own; the label stays as the name a screen reader says, and with no label nothing is drawn. square is at least the tap size each way with the second space step all round, as a close button is; with the text emphasis it is the bare symbol, with no fill and no edge, and under a pointer a wash of its own colour as strong as the brand's --symbol-hover-wash. padded is the tap height with room to the sides, as an icon button in a toolbar is, and less room at the compact density. Disabled, its reason is not drawn beside it: it is heard with the button, and shown in a box on focus, under a resting pointer or on a touch press. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `move` | any | `up`, `down` | no | Draws the product's own symbol for moving an item one place up or down a list, from the brand's set, so a block that moves items types no icon name. The reorder behaviour listens for it. Give icon or move, not both. |
| `look` | any | `outlined`, `filled`, `underlined` | no | With fieldheight, the button that opens a field's list is drawn as a text field with that look is: a line all round, the brand's filled field surface with a line under it, or a line under it alone. |
| `fieldheight` | boolean |  | no | Draws the button at the brand's field height instead of its button height, so a button drawn as a field, such as the trigger of a select, stands at the height of the text fields beside it. Not for the text emphasis. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `cardhover` | any | `none`, `nudge` | no | What the button's icon does when the card it sits in is hovered or something in it has focus. With nudge the icon slides a little toward the reading end, by the brand's nudge, and the words stay still. The move does not run for a person who asked for less motion. The default is none. |
| `reach` | any | `tap`, `words` | no | How tall a text button is. Tap keeps the tap height. Words makes it only as tall as its words, and where its line is under 24px, unseen room above and below keeps other targets out of reach, as WCAG 2.2 asks (2.5.8). Only for the text emphasis, with no density and no tap. Tap is the default. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason: beside it, or for a button drawn as its icon alone, such as a pager's end arrow, in a box shown on focus, under a pointer or on a touch press. Not for a save under way: while the action a press runs is running, the button waits by itself. For a pager's arrows on the first and last page, use the pagination recipe with keepends, which needs no reason. |
| `dashed` | boolean |  | no | Draws a second button's edge dashed, in its edge colour, such as a button that adds another item. Only for the secondary emphasis. |
| `padded` | boolean |  | no | Gives a text button the room round its words that the brand's buttons have, so a button drawn as a link lines up with the buttons beside it. Only for the text emphasis. |
| `inheritink` | boolean |  | no | Gives a text button, or its icon alone, the colour of the words round it in place of the brand's own, such as on a filled bar or an area washed in a colour. It has no box; under a pointer its words are underlined, and an icon alone is edged. Only for the text emphasis. |
| `badgecount` | number |  | no | A count shown in a badge after the words, such as how many columns are hidden. Give badgelabel with it: the button is heard as its words, the count and those words, such as "Columns, 2 hidden". With 0 nothing is shown. With iconframe it sits over the corner of the icon and covers a quarter of it at most. It looks as a badge does; badgetone gives the count alone a step of the washes, such as danger for a red count, so a status badge keeps the brand's look. |
| `badgetone` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `controlsize` | any | `small`, `large` | no |  |
| `controls` | string |  | no | The part this button works on, as @handle.name, such as the field a show-password button reveals. A screen reader can tell which it is. Not needed beside disclose, which says it. |
| `expands` | boolean |  | no | Marks a button that opens a box beside it, such as the panel of a popover. It is only as wide as its words, with a small arrow after them that turns over while the box is open. With maxwidth it is that wide, such as a search button of a set width in a bar, and the brand sets the width of each step. |
| `arrow` | any | `show`, `none`, `still` | no | Whether a button that opens a box beside it draws the small arrow after its words. Show is the default. It turns over while the box is open; with still it does not, such as an arrow that points to the side a submenu opens. With none the button is as wide as its words only, and a screen reader still hears that it opens something and whether it is open. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `boxwidth` | string | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no | How wide it is, as a step of the extent scale. |
| `shadow` | any | `none`, `low`, `raised`, `floating`, `top` | no |  |
| `nowrap` | boolean |  | no | Keeps the label on one line and keeps the button its own width, so a button beside a block that grows is not squeezed until its words break. Without it the words wrap when the room is short. |
| `align` | any | `center`, `start` | no | Where the words sit across the button. Center is the default. Start sets them at the start, as the row of a list does. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `hintlook` | any | `words`, `key` | no | How the hint is drawn. Words is quiet words, and key is a keyboard key. The default is words. |
| `arrowplace` | any | `words`, `end` | no | Where the arrow of a button that opens a box stands: after its words, or at the far end, as a submenu's row in a menu. The default is after its words. |
| `arrowicon` | string (icon) |  | no | The icon drawn as the arrow of a button that opens a box, by name from the brand's icon set, in place of the brand's down symbol. Only with expands. Use it where a library draws its own arrow, such as a filled triangle. |
| `waitingplace` | any | `over`, `beside` | no | Where the spinner stands while the button waits. Over, the default, takes the place of the words. Beside keeps the words and puts the spinner after them. |
| `current` | boolean |  | no | Says this button is the current or chosen one, to a screen reader too (aria-current), and marks it with currentmark, a bar unless told. |
| `currentmark` | any | `bar`, `line`, `fill`, `solid` | no | How the current one (aria-current) is marked: bar, a bar down its start edge; line, a line under it; fill, a fill and heavier words; solid, the action colour filled behind the words. Each takes the colours of a navigation's current item. |
| `fullwidth` | boolean |  | no | Makes the button as wide as its place, such as a row of a list whose fill runs right across. |
| `motion` | any | `none`, `swap`, `burger` | no | With burger, the icon is drawn as three lines that turn into a cross while the button says what it opens is open, or that it is pressed, such as the button of a menu. With swap, the icon turns in when it changes, such as menu lines that become a cross. Still for a person who asked for less motion. |
| `showlabel` | boolean |  | no | With a picture, such as a swatch, the label is drawn beside it in one button. |
| `ownlook` | boolean |  | no | Keeps the brand's own button colours on a washed, dark or picture ground, such as a black button on a red card, where the button would otherwise take the ground's words and fill. It draws no ring of the ground's words round itself. The check refuses it where its words cannot be read there (IR528). |
| `variant` | any | `mui.text`, `mui.outlined`, `mui.contained` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `boxwidth` cannot go with `maxwidth`. Both say how wide it is.
- `inheritink` needs `emphasis: text`. Only a button with no box can take the colour round it. A filled button has a fill and words of its own.
- `inheritink` cannot go with `tone`. Both set the colour of the words.
- `inheritink` cannot go with `icontone`. Both set the colour of the icon.
- `inheritink` cannot go with `wash`. A wash is a fill with words of its own.
- `inheritink` cannot go with `ownlook`. Both say whose colour the words take: the words round them, or the brand's own button.
- `resets` cannot go with `submits`. One sends the form and the other empties it.
- `description` cannot go with `iconalone`. A button drawn as its icon alone, or named by a field, has no second line.
- `description` cannot go with `iconframe`. A button drawn as its icon alone, or named by a field, has no second line.
- `description` cannot go with `field`. A button drawn as its icon alone, or named by a field, has no second line.
- `controlsize` cannot go with `tap`. Both set how large the control is.
- `controlsize` cannot go with `density`. Both set how tall the control is.
- `badgecount` needs `badgelabel`. A number alone does not say what it counts.
- `badgetone` needs `badgecount`. It colours a count, so there must be one.
- `badgelabel` needs `badgecount`. The words are heard after a count, so there must be one.
- `iconplace` needs `icon`. It places an icon, so it needs one.
- `iconalone` needs `icon`. With only the icon shown, there must be an icon to show.
- `move` needs `iconframe`. The move symbol is drawn alone, so it needs a frame to sit in.
- `move` cannot go with `icon`. Both say which symbol the button shows. Use move for the product's own up or down symbol, or icon for a symbol named from the brand's set.
- `iconframe` cannot go with `iconalone`. The frame already shows the icon alone.
- `cardhover: nudge` needs `icon`. Only the icon moves, so with no icon nothing would.
- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `look` needs `fieldheight`. It is a look of a button drawn as a field.
- `look` cannot go with `wash`. Both fill the button.
- `look` cannot go with `tone`. The field's own words colour is what is held readable on its fill.
- `fieldheight` cannot go with `density`. Both set how tall the button is.
- `fieldheight` cannot go with `emphasis: text`. A button drawn as words alone has no height of its own to give.
- `arrow` needs `expands`. The arrow is the cue that a button opens a box, so there is nothing to show or hide without expands.
- `dashed` needs `emphasis: secondary`. Only a second button has an edge of its own to dash. A filled button's edge is lost in its fill, and a quiet or text button has none.
- `dashed` cannot go with `iconframe`. A button drawn as its icon alone has no dashed look.
- `padded` needs `emphasis: text`. Other buttons already have the brand's room round their words.
- `padded` cannot go with `paddinginline`. Both set the room to the sides.
- `padded` cannot go with `paddingblock`. Both set the room above and below.
- `padded` cannot go with `reach: words`. One gives the button room and the other takes all of it away.
- `iconsize` needs `icon`. It sizes an icon, so it needs one.
- `icontone` needs `icon` or `expands`. It colours an icon, or the arrow of a button that opens a box, so it needs one of them.
- `wash` cannot go with `tone`. Both set the colour of the words, and a wash brings its own words colour, held readable on the wash.
- `tone` needs `emphasis: secondary` or `emphasis: quiet` or `emphasis: text`. A tone is held readable on the page's surfaces, not on a fill, so a filled button keeps its own words.
- `icontone` needs `emphasis: secondary` or `emphasis: quiet` or `emphasis: text`. A tone is held on the page's surfaces, not on a fill.
- `reach: words` needs `emphasis: text`. Only a text button may be that short.
- `reach: words` cannot go with `density`. Both set how tall the button is.
- `reach: words` cannot go with `tap`. Both set how large the target is.
- `done` needs `donelabel`. The check is only a picture, so a done button needs the words a screen reader says for it.
- `donelabel` needs `done`. The words are said only for a done button.
- `done` cannot go with `icon`. A done button draws the check as its icon.
- `done` cannot go with `iconframe`. A done button draws the check as its icon.
- `done` cannot go with `move`. A done button draws the check as its icon.
- `hintlook` needs `hint`. It says how the hint is drawn, so there must be one.
- `hint` cannot go with `iconalone`. A button drawn as its icon alone shows no words.
- `hint` cannot go with `iconframe`. A button drawn as its icon alone shows no words.
- `arrowplace` needs `expands`. Only a button that opens a box draws an arrow.
- `arrowicon` needs `expands`. The arrow is the cue that a button opens a box, so there is no arrow to change without expands.
- `expands` cannot go with `iconplace: end`. A button that opens a box draws its own arrow after its words, so an icon at its end would draw a second. Use arrowicon to change that arrow.
- `waitingplace` cannot go with `iconframe`. A button drawn as its icon alone has no words to stand beside.
- `motion` needs `icon`. It moves the icon, so it needs one.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `spokenlabel` | plain | no | A fuller name a screen reader says in place of the words shown, such as "Read more about pricing" on a button that shows "Read more". It must hold those words, so a person who speaks to their computer can say what they see. |
| `description` | plain | no | A second line under the words, such as what a plan holds. It is read after the name, as the control's description. |
| `label` | plain | yes | What the button says. |
| `donelabel` | plain | no | What a screen reader says after the words of a done button, such as "Done". |
| `badgelabel` | plain | no | What a screen reader hears after the count, such as 'hidden'. |
| `hint` | plain | no | Words at the far end of the button, such as a shortcut or what a menu row leads to. They are part of its name. |
| `reason` | plain | no | Why the control is disabled. Read out with it, and shown beside it, or on focus, hover or a touch press when only its icon is drawn. |

**Slots:** `picture`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `press` | nothing |

### card

A framed surface that holds other blocks, named as a group when it has a label. A row of a list pressed as a whole, such as a chat with an avatar, two lines and a time, is a card holding those blocks and a link or a button set to cover. It is the group its parts react to: a link or an icon in it set with cardhover reacts when the card is hovered or something in it has focus. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline. round gives one card a corner of its own, in place of the one the brand gives every card.

- **Level:** atom
- **Web element:** `<ir-card>`, exported as `IrCard`
- **Other names:** `panel`, `surface`, `tile`, `clickable-row`, `pressable-row`, `list-item`, `chat-list-item`, `clickable-card`, `card-corner`, `card-radius`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/card.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `leastwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `washedge` | boolean |  | no | With wash, draws a thin edge in the colour that matches it (--wash-<step>-edge), or in the line colour for a wash with none. |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `emphasis` | any | `normal`, `picked`, `plain`, `dashed`, `overlay`, `menu`, `tip`, `bare`, `raised` | no | How the card is framed. Normal is the brand's card. Picked marks the one chosen. Plain and dashed sit on the page's surface. Overlay is the overlay's edge and surface, as wide as the brand's --popover-width and no wider than its --overlay-width-max, for a panel that opens over the page. Menu is the same edge and surface for a menu's list: as wide as its longest row, never under the brand's --menu-width-min. Tip is a tooltip's note: the brand's --tip-surface, with --tip-text as the colour of the words inside, little room round them, and no edge. A tip wraps at the brand's --tip-width-max. Bare has no frame, surface or room of its own, for a card that only names what it holds, such as rows that are loading. Raised is the raised surface with no edge, shadow or corners, such as a bar across the top of a page. With padding 0 a card clips what it holds to its corners, except a bare one with no shadow and no react. The default is normal. |
| `picked` | boolean |  | no | Marks the card as the one the person chose. |
| `react` | any | `none`, `lift`, `ring` | no | How the card answers a pointer and the keyboard. With lift, hovered or with focus inside it, its edge and shadow change and it rises, and pressed it settles, all from the brand's card hover settings. It does not move for a person who asked for less motion. Use it on a card that holds a link set to cover, so the whole card is one press target. With ring, the focus ring is drawn round the card while something in it has focus. The default is none. |
| `tone` | any | `none`, `info`, `success`, `warning`, `danger`, `action` | no | Makes the card a message in the page: a thin edge, and a wider one down its start side in the tone's colour, a brand setting, in place of its emphasis. Put something in it that says the tone too, such as an icon with the same tone and the tone in words, so it never rests on colour alone. With action the edge is in the action colour, for a quote or a card set apart rather than a message. The default is none. |
| `labelledby` | string |  | no | A part inside the card that names it, as @handle.name, such as its headline. The card is then a named group, which a screen reader finds as one thing. |
| `kind` | any | `article`, `status`, `alert`, `log` | no | What a screen reader takes the card as, named as a card is, by label or labelledby. Article: one record in a list a person can step through. Status: a named area that says how something stands, such as one holding placeholder rows, with a label such as "Loading books"; it needs a name. Alert: a message said at once as it arrives, for what cannot wait. Log: a named run of entries with new ones added at the end, such as the messages of a chat, said as they arrive; it needs a name. Left out, a named card is a group. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingstart` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingend` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `shadow` | any | `none`, `low`, `raised`, `floating`, `top`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round`, or one per screen such as `"5 lg:6"` | no |  |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `joinedabove` | boolean |  | no | Leaves out the top edge and squares the top corners, because what is above draws that line, such as a panel under a row of tabs that has its own rule. |
| `toneedge` | any | `start`, `around`, `dashed` | no | Where a card with a tone draws the tone's colour: a wide edge down its start side, a thin edge all round, such as a file that failed, or that edge dashed, such as a place to drop into. The default is start. Words or an icon inside still say the tone. |
| `motion` | any | `none`, `beam` | no | With beam, a light goes twice round the card's edge as it is first drawn, then stops. Not for a person who asked for less motion. The default is none. |
| `variant` | any | `shadcn.panel` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `leastwidth` cannot go with `boxwidth`. A box width is one width and a least width lets the card grow, so only one of them can.
- `washedge` needs `wash`. The edge matches the wash, so it does nothing without one.
- `wash` cannot go with `picked`. A picked card is drawn with the pick colours, which a wash would hide.
- `wash` cannot go with `emphasis: picked` or `emphasis: tip`. The pick and tip looks bring their own fill and words, which a wash would take over.
- `boxwidth` cannot go with `maxwidth`. Both say how wide the card is, so only one of them can.
- `kind: status` needs `label` or `labelledby`. A status with no name does not say what it is about.
- `tone: info` or `tone: success` or `tone: warning` or `tone: danger` cannot go with `emphasis`. A tone draws the card as a message, in place of its emphasis, so only one of them can say how it is framed.
- `tone: info` or `tone: success` or `tone: warning` or `tone: danger` cannot go with `picked`. A message in the page is not something a person picks, and the pick look would hide the tone's edge.
- `labelledby` cannot go with `label`. A group has one name: the words of a part inside it, or a label of its own, not both.
- `toneedge` needs `tone: info` or `tone: success` or `tone: warning` or `tone: danger`. It places the tone's edge, so there must be a tone.
- `fill` cannot go with `wash`. Both fill the card.
- `fill` cannot go with `tone`. A tone draws the card as a message on the page's surface, which a full data fill would cover.
- `fill` cannot go with `picked`. A picked card is drawn with the pick colours, which a fill would hide.
- `fill` cannot go with `emphasis: picked` or `emphasis: tip`. The pick and tip looks bring their own fill and words.
- `kind: log` needs `label` or `labelledby`. A log with no name does not say what it records.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Names the card as a group a screen reader says, such as the panel a popover opens. Leave it out for a card that is only a framed surface. |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### change-story

One change told line by line: an agent asks three times and the registry answers each time, with a dot that follows the change along the path it takes and turns back when it is refused. It plays once, when scrolled into view.

- **Level:** atom
- **Web element:** `<ir-change-story>`, exported as `IrChangeStory`
- **Other names:** `change-transcript`, `refusal-story`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `registered/change-story.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What this is, for a screen reader. |
| `path` | plain | yes | The six stops on the path a change takes, separated by upright bars. |
| `agent` | plain | yes | What the one asking is called. |
| `registry` | plain | yes | What the one answering is called. |
| `askone` | plain | yes | The first thing the agent asks. |
| `replyone` | plain | yes | The registry's answer. It may open with its verdict and an upright bar. |
| `asktwo` | plain | yes | The second thing the agent asks. |
| `replytwo` | plain | yes | The registry's answer. It may open with its verdict and an upright bar. |
| `askthree` | plain | yes | The third thing the agent asks. |
| `replythree` | plain | yes | The registry's answer. It may open with its verdict and an upright bar. |

### checkbox

One yes or no. With tone its ticked box is filled in that colour.

- **Level:** atom
- **Web element:** `<ir-checkbox>`, exported as `IrCheckbox`
- **Other names:** `tickbox`, `settings-row-tick`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/checkbox.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `readonly` | boolean |  | no | It cannot be changed, and says so. It is drawn as usual, stays in the Tab order and is sent with its form. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | What is sent when it is ticked. |
| `checked` | boolean |  | no | Whether it starts ticked. |
| `mixed` | boolean |  | no | Shows the in-between state, such as a select-all box when only some of its boxes are ticked. It is the input's own indeterminate state, so a screen reader says "mixed". The first press settles it. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `field` | string |  | no | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |
| `controlsize` | any | `small`, `large` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `drawn` | boolean |  | no | Draws the box from the brand's settings (its line, surface, action colour and corner radius) instead of the browser's own box. The default is the browser's. |
| `controlplace` | any | `start`, `end`, `top`, `bottom` | no | Where the box sits: before the words, at the end of the line, above them or below them. On a card, saying it draws the box there. The default is start. |
| `icon` | string (icon) |  | no | An icon before the words of the label, by name from the brand's icon set, such as a phone beside "Text message". It is hidden from a screen reader, which reads the words. |
| `labelunseen` | boolean |  | no | The label is read aloud and not drawn, so only the box shows, as the box that picks a row of a data grid. It still names the box for a screen reader, and the box keeps its tap size. |
| `look` | any | `none`, `card`, `chip`, `swatch` | no | With card the whole card presses the box: what is in content sits above the label, the box is not drawn unless controlplace says where it goes, and a ticked card has a thicker edge and heavier words. With chip it is a round chip, filled and ticked when chosen. With swatch only what is in content shows, such as a colour-area chip, or with nothing there a disc in its tone, and a ticked one has a ring and a tick; its label is read and not drawn. The default is none. |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `chosenfill` | boolean |  | no | With look card, the chosen card is filled in the brand's chosen surface, with its words in the chosen words colour, on top of the thicker edge. |
| `markicon` | string (icon) |  | no | A symbol drawn in place of the box, by name from the brand's icon set: empty while off and its filled form, the name with -filled, while on, so the set must hold both. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `mixedmark` | any | `dash`, `square` | no | How the in-between state looks: a filled box with a dash, which is the default, or a clear box with a small square in the action colour, drawn from the brand's settings. |
| `byenter` | any | `sends`, `nothing` | no | What Enter does on it in a form. Sends is the browser's own way and the default. With nothing, Enter is ignored, and Space still ticks it. |
| `wordstone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `chosenlook` | any | `fill`, `outline` | no | With look chip and a chosentone, how a chosen chip is drawn: filled in the tone, the default, or outlined, its edge and words in the tone and no fill. |
| `chosenwash` | string | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no | The fill it takes while chosen. |
| `variant` | any | `shadcn.labelled` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `chosenlook` needs `chosentone`. It says how the tone is drawn.
- `chosenlook` needs `look: chip`. Only a chip is outlined.
- `chosenwash` needs `look: chip`. It fills a chosen chip.
- `chosenwash` cannot go with `chosentone`. Both fill the chosen chip.
- `description` cannot go with `labelunseen`. Words that are not drawn have no second line.
- `controlsize` cannot go with `tap`. Both set how large the control is.
- `controlsize` cannot go with `size`. Both set the size of the words.
- `padding` needs `look: card`. The padding is the room inside a card.
- `chosenfill` needs `look: card`. It fills the ticked card.
- `iconsize` needs `markicon`. It sizes the symbol in place of the box.
- `markicon` cannot go with `drawn`. The symbol stands where the box would.
- `mixedmark` needs `mixed`. It draws the in-between state.
- `chosentone` needs `look`. It colours the chosen chip or the filled card.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `spokenlabel` | plain | no | A fuller name a screen reader says in place of the words shown, such as "Read more about pricing" on a button that shows "Read more". It must hold those words, so a person who speaks to their computer can say what they see. |
| `description` | plain | no | A second line under the words, such as what a plan holds. It is read after the name, as the control's description. |
| `label` | plain | yes | Names the checkbox. Pressing the words ticks it too. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Slots:** `content`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: boolean |

### code-sample

Shows a piece of code or a file's contents exactly as written, coloured by its language, numbered, with lines marked, added or removed, or compared with what it was.

- **Level:** atom
- **Web element:** `<ir-code-sample>`, exported as `IrCodeSample`
- **Other names:** `code-block`, `pre`, `code-highlight`, `syntax-highlight`, `code-diff`, `line-numbers`
- **Drawn by:** web
- **Control:** `<pre>`, made once and kept
- **Defined in:** `definition/atoms/code-sample.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `language` | any | `javascript`, `typescript`, `json`, `css`, `html`, `shell`, `python`, `sql` | no | Colours the code by the brand's --code- settings. Left out, it is one colour. |
| `linenumbers` | boolean |  | no | Numbers each line. Selecting the code leaves the numbers. |
| `firstline` | number |  | no | The number of the first line, such as 40 for a piece out of a file. |
| `wraplines` | boolean |  | no | Long lines wrap in place of scrolling sideways. Spaces are kept. |
| `marked` | string |  | no | Lines to mark with a bar. Line numbers from 1, with commas and ranges, such as "2,4-6". |
| `added` | string |  | no | Lines that were added, drawn with a plus sign and a bar. Line numbers from 1, with commas and ranges, such as "2,4-6". |
| `removed` | string |  | no | Lines that were taken out, drawn with a minus sign and a bar. Line numbers from 1, with commas and ranges, such as "2,4-6". |
| `was` | string |  | no | The code as it was. The two are compared, and the lines taken out and put in are drawn, with the words that differ underlined. |
| `look` | any | `framed`, `bare` | no | Framed, the default, has a surface, an edge and room. Bare has none, and words at body size. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `firstline` needs `linenumbers`. It says where the numbers start.
- `marked` needs `markedlabel`. A bar says nothing to a screen reader, so words say what it means.
- `added` needs `addedlabel`. A screen reader is told which lines were added.
- `removed` needs `removedlabel`. A screen reader is told which lines were removed.
- `was` needs `addedlabel`. A screen reader is told which lines were added.
- `was` needs `removedlabel`. A screen reader is told which lines were removed.
- `was` cannot go with `marked`. The comparison says which lines differ.
- `was` cannot go with `added`. The comparison says which lines differ.
- `was` cannot go with `removed`. The comparison says which lines differ.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `code` | plain | yes | The code to show. Line breaks and spaces are kept. |
| `markedlabel` | plain | no | What a screen reader hears before a marked line. |
| `addedlabel` | plain | no | What a screen reader hears before an added line, such as 'Added'. |
| `removedlabel` | plain | no | What a screen reader hears before a removed line, such as 'Removed'. |

### colour-area

One way of picking part of a colour: a square of shades, a ring of hues, a strip for one channel such as opacity, or a chip that shows a colour. The arrow keys move it and one press sets it, so nothing needs a drag. With name, xname or yname it is sent with a form. The colour-panel recipe joins several with a typed field and ready swatches. For the browser's own control use colour-field.

- **Level:** atom
- **Web element:** `<ir-colour-area>`, exported as `IrColourArea`
- **Other names:** `color-area`, `colour-square`, `hue-ring`, `hue-wheel`, `colour-wheel`, `hue-slider`, `alpha-slider`, `color-slider`, `colour-chip`
- **Drawn by:** web
- **Can be dragged to:** move the handle; one press sets the colour where it lands. Without dragging: `change`
- **Control:** `<span>`, made once and kept; made again when `shape` changes
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/colour-area.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | no | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `value` | string |  | no | A colour, as #336699, rgb(), hsl() or hsb(), with or without its opacity. |
| `format` | any | `hex`, `hexa`, `rgb`, `rgba`, `hsl`, `hsla`, `hsb`, `hsba` | no | How the value is written. A form ending in a holds the opacity. The default is hex. |
| `disabled` | boolean |  | no | It cannot be used and sends nothing. It stays in the Tab order and says why, in its reason. |
| `readonly` | boolean |  | no | It cannot be changed. It is drawn as usual and sent with its form. |
| `name` | string |  | no | The name the whole colour is sent under with a form, written as format says. Left out, it is not sent. |
| `xname` | string |  | no | The name the number across is sent under: the saturation of a square, 0 to 100, or the channel of a strip or a ring. |
| `yname` | string |  | no | The name the brightness of a square is sent under, 0 to 100. |
| `showvalue` | boolean |  | no | On a strip or a ring, writes the channel's number with its unit beside it, such as 200° or 100%, in the page's way of writing numbers. |
| `upright` | boolean |  | no | The strip stands upright, with more upwards, at the brand's --slider-length. |
| `shape` | any | `square`, `ring`, `strip`, `chip` | no | A square of saturation across and brightness up, the default, a ring of hues, a strip for one channel, or a chip that only shows the colour. |
| `stops` | list of { at: number, colour: string } |  | no | On a chip, two or more colours it shows as one gradient, each with how far along it is from 0 to 100, as gradient-field raises them. They are drawn left to right, and take the place of value on the chip. |
| `controlsize` | string | `small`, `large` | no | The size of a chip, as a step of the control size scale. |
| `boxwidth` | string | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no | How wide it is, as a step of the extent scale. |
| `ratio` | string | `square`, `wide`, `classic`, `tall`, `portrait` | no | The shape of the square, as its width to its height. |
| `valueplace` | any | `below`, `beside` | no | Where the number of showvalue stands: under the strip or the ring, the default, or at its side. |
| `round` | string | `none`, `small`, `medium`, `control`, `card`, `round` | no | How round the corners are. |
| `channel` | any | `hue`, `saturation`, `brightness`, `lightness`, `red`, `green`, `blue`, `alpha` | no | What a strip picks. Left out, hue. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `channel` needs `shape: strip`. Only a strip picks one channel.
- `reason` needs `disabled`. A reason is said only for a disabled control.
- `badwords` needs `shape: chip`. Only the chip says it.
- `controlsize` needs `shape: chip`. It sizes the chip.
- `stops` needs `shape: chip`. Only a chip shows a gradient.
- `round` needs `shape: chip`. It rounds the chip.
- `shape: ring` or `shape: strip` or `shape: chip` cannot go with `yname`. Only a square has a second number.
- `yname` cannot go with `channel`. Only a square has a second number.
- `shape: chip` cannot go with `xname`. A chip has no number of its own. Give it name to send its colour.
- `showvalue` needs `shape: strip` or `shape: ring`. Only a strip and a ring are one number.
- `ratio` cannot go with `shape: ring` or `shape: strip` or `shape: chip`. Only the square has a shape to choose.
- `valueplace` needs `showvalue`. It places the number.
- `upright` needs `shape: strip`. Only a strip stands one way or the other.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says for it, such as "Hue" or "Shade". For a chip, the name of the colour, or empty where words beside it say it. |
| `saturationlabel` | plain | no | Said for the square across. |
| `brightnesslabel` | plain | no | Said for the square up. |
| `reason` | plain | no | Why it is disabled. Shown under it and read out with it. |
| `badwords` | plain | no | On a chip, what is said when its value is words that are no colour. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### colour-field

Pick a colour. It uses the browser's own colour control. For an area, sliders, typed values or ready colours use colour-panel.

- **Level:** atom
- **Web element:** `<ir-colour-field>`, exported as `IrColourField`
- **Other names:** `color-field`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/colour-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | A colour such as #336699. |
| `tap` | any | `compact`, `roomy` | no |  |
| `controlsize` | any | `small`, `large` | no |  |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `controlsize` cannot go with `tap`. Both set how large the control is.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### columns

Lays blocks out in columns: equal ones, a set number at each of Tailwind's breakpoints or as many as the space allows, or two side by side in a set proportion, or a side column of a set width beside the rest, from a screen size it names, one of which may stay in view while the other scrolls. Its widest and its space may be steps that change with the screen.

- **Level:** atom
- **Web element:** `<ir-columns>`, exported as `IrColumns`
- **Other names:** `grid`, `col-span`, `twelve-column-grid`, `column-span`, `main-and-side`, `side-column`, `settings-layout`, `fixed-width-column`, `aside-column`, `one-fifth`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/columns.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `leastcolumn` | any | `narrow`, `regular`, `wide` | no |  |
| `min` | any | `regular`, `wide`, `full` | no | How wide a column must be before another fits beside it. With full, every block takes the whole width. |
| `columns` | string (columns) |  | no | How many columns, written the Tailwind way. Follows the screen ("1 md:2 xl:3"), the nearest container ("1 @md:2"), or a container named in the page or a composite ("1 @3xl/page:2"). Without it, as many as fit. |
| `proportions` | any | `1:1`, `1:2`, `1:3`, `1:4`, `2:1`, `3:1`, `4:1`, `3:9`, `4:8`, `5:7`, `6:6`, `7:5`, `8:4`, `9:3`, `3:4`, `4:3`, `side:rest`, `rest:side` | no | Two columns side by side in this proportion, from the screen size split names (md when it is left out), and one column below it. 1:3 is a quarter beside three quarters, and 1:4 a fifth beside four fifths. 2:1 is a wide part beside a narrow one, and with split it says from which width. 3:9, 4:8, 5:7, 6:6, 7:5, 8:4 and 9:3 are true spans of a twelve column grid: a span holds the gaps inside it, so 8:4 is 8 and 4 of 12 columns at any gap. Its wide part is a third of the gap wider than in 2:1, which shares the room less the one gap. 3:4 and 4:3 are of seven. side:rest is a side column of a set width, the brand's --side-column-width, such as 20rem (its side bar's width unless it says), beside one that takes the rest, such as a settings menu beside a form. rest:side puts the side column at the end. sidewidth, a step of the maxwidth scale but full, is how wide the side column is in place of --side-column-width. With proportions, min and columns are not used. |
| `sidewidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `split` | any | `sm`, `md`, `lg`, `xl`, `2xl` | no | With proportions, the screen size from which the two columns sit side by side, one of Tailwind's breakpoints. Below it they are one column. The default is md. |
| `frame` | any | `narrow`, `regular`, `wide`, `wider` | no |  |
| `stick` | any | `none`, `first`, `last` | no | With proportions, the column that stays in view while the other scrolls past it, below any sticky bar at the top. Only while the columns sit side by side. The default is none. |
| `list` | boolean |  | no | With true a screen reader hears it as a list, each block one of its items, such as a wall of pictures. Give it blocks that have no role of their own, such as pictures, cards or stacks. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `gapinline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `gapblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `spans` | string |  | no | How many of twelve columns each block takes, one for each in order, starting again after the last, such as "8 4 4 8". "2+6" is six columns after two empty ones. One block may change by screen size, its parts joined by commas, such as "12,md:8 12,md:4". The blocks keep their written order. In place of a number a block may be auto, as wide as what it holds, or grow, which takes the room the others leave, such as "3 auto grow"; the blocks then stand in wrapping lines. The gap, padding and frame settings work with it. |
| `rowspans` | string |  | no | With spans, how many rows each block takes, one for each in order, starting again after the last, such as "2 1 1" for a quilt of pictures. Not with an offset in spans. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `leastcolumn` cannot go with `min`. Each says how the columns are laid out, so only one of them can.
- `leastcolumn` cannot go with `columns`. Each says how the columns are laid out, so only one of them can.
- `leastcolumn` cannot go with `proportions`. Each says how the columns are laid out, so only one of them can.
- `sidewidth` needs `proportions: side:rest` or `proportions: rest:side`. Only those two have a side column of a set width, so it does nothing without one of them.
- `sidewidth: full` cannot go with `proportions`. A side column as wide as all the room leaves none for the rest.
- `split` needs `proportions`. It says from which screen size the two proportioned columns sit side by side, so it does nothing without proportions.
- `stick` needs `proportions`. Only one of two proportioned columns can stay in view, so it does nothing without proportions.
- `proportions` cannot go with `min`. With proportions there are two columns in that proportion, so a least width is not used.
- `proportions` cannot go with `columns`. With proportions there are two columns in that proportion, so a count of columns is not used.
- `rowspans` needs `spans`. Rows are spanned in the columns spans makes.
- `spans` cannot go with `proportions`. Both say how wide each block is.
- `spans` cannot go with `columns`. With spans there are twelve columns.
- `spans` cannot go with `min`. With spans there are twelve columns.

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### container

Holds what is inside to a set width, centred: stepping up at Tailwind's breakpoints like Tailwind's container, or to a step of the brand's frame scale, the width a design measures. Its padding may change with the screen.

- **Level:** atom
- **Web element:** `<ir-container>`, exported as `IrContainer`
- **Other names:** `wrapper`, `page-width`, `max-width`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/container.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `max` | any | `sm`, `md`, `lg`, `xl`, `2xl`, `full` | no | The widest it grows: the width of one of Tailwind's breakpoints, or the full width. |
| `widen` | any | `step`, `fill` | no | How it grows toward max. With step it jumps to the width of each of Tailwind's breakpoints as the screen passes it, like Tailwind's container. With fill it takes the whole width it is given, up to max, such as a page capped at 2xl. The default is step. |
| `frame` | any | `narrow`, `regular`, `wide`, `wider` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `breakout` | boolean |  | no | The container takes the whole width it is given and holds each block to max itself, so a stack with look breakout placed straight in it reaches the whole width, such as a picture band between columns of words. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `frame` cannot go with `max`. Both say how wide the container grows, so only one of them can.
- `frame` cannot go with `widen: step`. A frame takes the whole width it is given up to its step, so it cannot also jump from breakpoint to breakpoint.
- `breakout` cannot go with `frame`. A block breaks out of a width said with max.
- `breakout` cannot go with `max: full`. A full width container has nothing to break out of.

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### data-tree

A tree of any depth drawn from nested data or a data value, as rows or as columns, on the page or opened from a field as one combobox. Rows can be chosen, ticked, looked up, moved to a new parent, loaded as they are opened and marked unavailable. It is one stop of the Tab key: the arrows go through the rows, open and fold them, Enter chooses and Space ticks. Any blocks can stand at the end of a row: put them in the slot ends, one for each value listed in endrows, in that order. Tab goes from the row in hand into its block.

- **Level:** atom
- **Web element:** `<ir-data-tree>`, exported as `IrDataTree`
- **Other names:** `tree-select`, `cascader`, `column-browser`, `rich-tree-view`, `tree-rename`, `json-viewer`, `tree-grid`, `nested-data`, `miller-columns`, `checkbox-tree`
- **Drawn by:** web
- **Can be dragged to:** move rows. Without dragging: `move`
- **Control:** `<div>`, made once and kept
- **Defined in:** `definition/atoms/data-tree.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `items` | list of { label: string, value?: string, detail?: string, tone?: string, href?: string, disabled?: boolean, reason?: string, at?: string, more?: boolean, items?: list of map of any } |  | no | The rows, nested. Bind it to the page's content or an answer. |
| `data` | map of any |  | no | A JSON object, shown as a tree of its keys and values. It may be bound to text of JSON too. |
| `longrows` | boolean |  | no | Only the rows near what is seen are on the page, for a tree of thousands. Keys and typing still reach every row. Find in page finds only the rows on the page. Rows layout only. Give the tree a boxheight or let the page scroll. |
| `layout` | any | `tree`, `columns` | no | Rows one under another, or a column for each level. Tree, unless said. |
| `select` | any | `one`, `many` | no | Whether rows stay marked as chosen, and how many. |
| `selected` | list of string |  | no |  |
| `tick` | boolean |  | no | Each row has a box to tick. A branch ticks all in it that can be ticked. |
| `ticked` | list of string |  | no |  |
| `open` | list of string |  | no |  |
| `foldby` | any | `row`, `arrow` | no | What folds a branch. Row, unless said. With arrow a press on its words chooses it and folds nothing. With tick and select too, the words of any row choose it, its box ticks it and its arrow folds it; Enter chooses and Space ticks. |
| `openon` | any | `press`, `hover` | no | With hover a pointer over a branch opens it too. A press and the arrows always do. |
| `choosebranch` | boolean |  | no | A press or Enter on a branch chooses it as well as opening it, so any level can be the answer. With tick a branch is ticked by its box. |
| `depth` | integer |  | no | How many levels are shown, so in columns how many columns. A row at the last level has nothing to open. Left out, all of them. |
| `rename` | boolean |  | no | A row's words can be changed in place: The button under the tree renames the row last pressed, and so do F2 and a double press. Enter keeps the words, Escape leaves them. It raises rename. |
| `endrows` | list of string |  | no |  |
| `move` | boolean |  | no | Rows can be moved to another place or parent: by Alt with the arrows, by dragging, or by pressing the grip and then where it goes. |
| `lines` | boolean |  | no | Guide lines with an elbow to each row. |
| `find` | string |  | no | Only rows holding these words are shown, with the way to them. Bind it to a search field's value. |
| `first` | string |  | no | Rows whose at is before this cannot be used. |
| `last` | string |  | no | Rows whose at is after this cannot be used. |
| `drop` | boolean |  | no | The tree opens from a field, which is heard as a combobox. |
| `search` | boolean |  | no | The field can be typed in to look rows up. |
| `shows` | any | `last`, `path` | no | The words of a chosen row in the field: its own, or the whole way down to it. |
| `name` | string |  | no | The name the chosen or ticked values are sent under, and the field's name on the page. |
| `required` | boolean |  | no |  |
| `readonly` | boolean |  | no | Rows can be opened and read, and nothing changed. |
| `disabled` | boolean |  | no | It cannot be used. It stays in the Tab order and says why, in its reason. |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `tracking` | string | `tight`, `normal`, `wide`, `wider` | no | The room between the letters, as a step of the tracking scale. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `fullwidth` | boolean |  | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `arrow` | any | `show`, `none` | no | Whether a branch has an arrow before it. Show is the default. With none no arrow is drawn. Its two symbols, branchicon and openicon, say whether it is open, so both are needed. |
| `endplace` | any | `end`, `words` | no | Where the block at a row's end stands: at the far end, the default, or right after the row's words. |
| `labelunseen` | boolean |  | no | The label is read and not shown. |
| `iconsize` | string | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no | How large the symbol is, as a step of the icon scale. |
| `branchicon` | string (icon) |  | no |  |
| `openicon` | string (icon) |  | no |  |
| `expandicon` | string (icon) |  | no | The arrow of a branch while it is folded, by name from the brand's icon set. |
| `collapseicon` | string (icon) |  | no | The arrow of a branch while it is open, by name from the brand's icon set. |
| `leaficon` | string (icon) |  | no |  |
| `aftericon` | string (icon) |  | no |  |
| `arrowicon` | string (icon) |  | no |  |
| `look` | any | `outlined`, `filled`, `underlined`, `bare` | no | The field's own look, in place of the brand's, as a select takes it. |
| `size` | string | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no | The size of the words of the rows. |
| `labelsize` | string | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no | The size of the tree's own label. |
| `indent` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | How wide the step in for each level is, beside the row's own gap. |
| `tap` | string | `compact`, `roomy` | no | The least height of a row, never under 24px. Left out, the brand's row height. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `arrow: none` needs `branchicon`. A closed branch must still look like one.
- `arrow: none` needs `openicon`. An open branch must look open.
- `arrow: none` cannot go with `foldby`. There is no arrow to fold by.
- `endplace` needs `endrows`. It places the block at a row's end.
- `endrows` cannot go with `drop`. In a field the keys stay on the field, so a control in a row could not be reached.
- `data` cannot go with `items`. The rows come from one of the two.
- `tick` cannot go with `select`, unless `foldby: arrow`. A press on a row does one thing. With foldby arrow the words choose, the box ticks and the arrow folds, so a tree on the page may have both.
- `selected` needs `select`. Selected values are kept only where rows can be selected.
- `ticked` needs `tick`. Ticked values are kept only where rows can be ticked.
- `move` needs `hint`. A person must be told what the keys do.
- `move` needs `moved`. A move is said aloud.
- `rename` needs `renamelabel`. The box the new words are typed in needs a name.
- `rename` needs `renamebutton`. A phone has no F2, so a button starts it.
- `renamebutton` needs `rename`. Only a tree that renames has the button.
- `rename` needs `hint`. A person must be told what the keys do.
- `rename` cannot go with `drop`. A field chooses; it does not rename.
- `rename` cannot go with `data`. The keys of an object are not a person's words.
- `removelabel` needs `drop`. Only a field shows tags.
- `removelabel` needs `removed`. A tag taken away is said aloud.
- `choosebranch` cannot go with `tick`. A branch is ticked by its box.
- `move` cannot go with `drop`. A field chooses; it does not rearrange.
- `search` needs `drop`. The box to type in is the field. A tree on the page takes find.
- `search` needs `none`. A search that finds nothing must say so.
- `first` needs `outside`. An unavailable row says why.
- `last` needs `outside`. An unavailable row says why.
- `disabled` needs `reason`. A disabled control says why.
- `placeholder` needs `drop`. Only a field shows it.
- `clear` needs `drop`. Only a field is cleared.
- `shows` needs `drop`. Only a field shows the chosen words.
- `look` needs `drop`. It is the look of the field.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the tree or its field is called, such as "Files". Required. |
| `placeholder` | plain | no | Shown in the field while nothing is chosen. |
| `clear` | plain | no | Names a button that empties the field, such as "Clear". |
| `hint` | plain | no | What a screen reader says after a row that can be moved or renamed, such as "Alt and the arrows move it. F2 renames it." Needed with move and with rename. |
| `moved` | plain | no | Said after a row's words when it has moved, such as "moved". Needed with move. |
| `renamelabel` | plain | no | Names the box a row's new words are typed in, such as "Name". Needed with rename. |
| `renamebutton` | plain | no | The words of the button under the tree that renames the row last pressed, such as "Rename". Needed with rename. |
| `removelabel` | plain | no | What the button of a tag in the field says before the tag's words, such as "Remove". Given, each ticked or chosen row is a tag that can be taken away there. |
| `removed` | plain | no | Said when a tag is taken away, before its words, such as "Removed". Needed with removelabel. |
| `loading` | plain | no | Shown in a branch while its rows are on their way. |
| `none` | plain | no | Shown when there are no rows to show, such as "Nothing matches". |
| `outside` | plain | no | Why a row outside first and last cannot be used. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Slots:** `ends`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `select` | `value`: string, `values`: list of string, `path`: list of string, `paths`: list of list of string |
| `tick` | `value`: string, `values`: list of string, `picked`: list of { key: string, label: string }, `path`: list of string, `paths`: list of list of string |
| `rename` | `value`: string, `label`: string, `items`: list of map of any |
| `open` | `value`: string, `open`: boolean |
| `move` | `value`: string, `parent`: string, `place`: number, `items`: list of map of any |

### date-field

A field for one date. It is the first choice for a date in a form: the browser's own control, where a person types the day, the month and the year each in its own part, or opens the picker their device shows. For a start and an end, use the date-range recipe. To pick from days where some are closed, use the calendar recipe. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535).

- **Level:** atom
- **Web element:** `<ir-date-field>`, exported as `IrDateField`
- **Other names:** `date-picker`, `datepicker`, `date-input`, `date-of-birth`, `birthday`, `segmented-date`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/date-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `labeltone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the field's own label. |
| `labelplace` | any | `above`, `beside`, `inside`, `raised`, `within` | no | Where the field's own label sits. Above is the default. Beside puts it at the field's side, as wide as the brand's --field-label-width so the fields of a form line up, and above it by itself where there is no room for both. Inside draws it as a floating label in the field's box, which lifts onto the border while the field has focus or something in it. Raised keeps it on the border. It needs the label words. Within is inside with the label lifted over the typed words, in the box and not on its border, as a filled or underlined field wants it. |
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | A date such as 2026-12-07. |
| `min` | string |  | no |  |
| `max` | string |  | no |  |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |
| `fieldpadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the two sides inside the field, as a step of the space scale. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `fullwidth` | boolean |  | no | The field takes its whole maxwidth step in a row too, such as a 250px filter beside a button. Without it a field in a row is only as wide as what it holds, and maxwidth is only the most it may be. It still gets narrower where the row does. |
| `look` | any | `outlined`, `filled`, `underlined` | no | This field's own look, in place of the brand's. Outlined has a line all round, filled has the brand's --field-filled-surface and a line under it, underlined has only the line under it. |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `endlook` | any | `ruled`, `column` | no | What stands at the ends of the box is parted from what is typed by a line, as words joined before a field are. Column also stacks what is at the end with lines between, such as two step buttons. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `labeltone` needs `label`. It colours the field's own label, so there must be one.
- `labelplace` needs `label`. There must be words to place.
- `fullwidth` needs `maxwidth`. It says the field takes its whole step, so with no step there is nothing to take. A field with no step already fills a stack.
- `description` cannot go with `labelplace: beside` or `labelplace: inside` or `labelplace: raised` or `labelplace: within`. The description stands between the label and the field, which a label in the box or beside it leaves no room for. Use a field-hint.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Names the field, drawn by the field itself, where labelplace says. Left out, name it with a field-label. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `description` | plain | no | A line of help between the field's own label and its box, read with the field. Where the label is a field-label, use a field-hint. |

**Slots:** `start`, `end`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### date-time

A date or time, written the way the page's language writes it, with the month in full. For a short form, such as "25 Dec 2026", "Dec 25" or "3:40 PM", show words with the date, day-month or time formatter; for "2 hours ago" the relative-time formatter. For a month and its year as words, such as a heading, use the month formatter.

- **Level:** atom
- **Web element:** `<ir-date-time>`, exported as `IrDateTime`
- **Other names:** `timestamp`, `time`, `short-date`, `date-format`
- **Drawn by:** web
- **Control:** `<time>`, made once and kept
- **Defined in:** `definition/atoms/date-time.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | yes | The moment in the standard form, such as 2026-12-07 or 2026-12-07T09:30:00Z. |
| `show` | any | `date`, `time`, `both`, `month` | no | What is written: the date, the time or both, or the month and its year, as over a calendar. The default is date. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `align` | any | `start`, `center`, `end` | no |  |
| `clamp` | any | `1`, `2`, `3`, `4`, `5`, `6` | no |  |
| `truncate` | boolean |  | no | Cuts the words at one line, with an ellipsis. The same as clamp 1. |
| `numbers` | any | `tabular`, `proportional` | no |  |

### day-grid

The days of one month, or two, to pick one day, a week, a first and a last, or several. With unit it is a grid of months, quarters, years or decades instead. It is a part, not a whole control: it has no buttons to change the month, so use the calendar recipe, or date-range for a start and an end in a form. For one date in a form, use date-field.

- **Level:** atom
- **Web element:** `<ir-day-grid>`, exported as `IrDayGrid`
- **Other names:** `month-grid`, `month-view`
- **Drawn by:** web
- **Control:** `<table>`, made once and kept; made again when `months` or `weeknumbers` changes
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/day-grid.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `month` | string (changing) |  | yes | The month shown, such as 2026-12. Bind it to a value that the buttons beside the grid change, since the grid has none. Empty, it shows the month of the picked day, or of today. |
| `pick` | any | `one`, `range`, `several`, `week`, `weeks`, `weekrange` | no | What a person picks: one day, the default, a first and a last day, several separate days, a whole week in one press, several whole weeks (weeks), or a first and a last week (weekrange). With weeks, days holds the first day of each. With weekrange, start and end are the first day of the first week and the last day of the last. |
| `days` | list of string |  | no | The days picked with pick: several, such as ["2026-12-07", "2026-12-09"]. With pick: weeks, a day of each week picked. |
| `start` | string |  | no | The day picked, or the first day of a range, such as 2026-12-07. |
| `end` | string |  | no | The last day of a range, such as 2026-12-14. |
| `min` | string |  | no | The first day that can be picked. The days before it cannot be reached. |
| `max` | string |  | no | The last day that can be picked. The days after it cannot be reached. |
| `unavailable` | list of { date: string, to?: string, reason: string } |  | no | Days that cannot be picked, each with why. A person can move to one and is told the reason. A range never passes over one. |
| `firstday` | any | `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday` | no | The day a week starts on. Left out, the page's language and region decide. |
| `weekdaynames` | any | `short`, `narrow`, `two` | no | How the days of the week head the columns: short, the default, one letter, or two letters where the language's script can be cut so. A screen reader hears the whole name. |
| `outside` | boolean |  | no | The empty places show the days of the months either side, drawn quieter. They can be picked, and the grid moves to their month. |
| `weekends` | boolean |  | no | The days of the weekend, as the page's language and region have it, take the brand's --day-weekend-surface. |
| `headweight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy the names of the weekdays are. |
| `headtone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the names of the weekdays. The default is the muted colour. |
| `weekrows` | any | `six`, `month` | no | How many weeks are drawn. Six, the default, whatever the month, so what stands under the grid does not move as the month changes. Month draws only the weeks that hold a day of the month, four to six of them. |
| `weeknumbers` | boolean |  | no | A first column gives each week's ISO 8601 number. |
| `months` | any | `1`, `2` | no | How many months are shown side by side, 1 by default. They stack where there is no room. |
| `disabled` | boolean |  | no | No day can be picked. The grid stays in the Tab order and says why, in its reason. |
| `readonly` | boolean |  | no | The days picked are shown and read, and cannot be changed. The keys still move. |
| `perrow` | any | `2`, `3`, `4`, `5` | no | How many months, quarters, years or decades stand in a row. Left out, three months, four quarters, five years or two decades. |
| `unit` | any | `day`, `month`, `quarter`, `year`, `decade` | no | What a cell is and what is picked, day by default. A month is written 2026-12, a quarter 2026-Q4, a year 2026 and a decade by its first year, such as 2020. |
| `view` | string |  | no | A level above unit, shown to move about by: a press goes down a level, picks nothing and raises view. One of day, month, quarter, year and decade. Bind it to a value the heading button sets, from the view event. Empty or equal to unit, the grid picks. |
| `notes` | list of { date: string, label: string } |  | no | Words drawn in a day under its number, and read out with it. Two for one day are both written. |
| `promptunseen` | boolean |  | no | The words under a range that say what to do next are read out and not drawn. |
| `fullwidth` | boolean |  | no | The grid takes the whole width it is given, and its cells share it. |
| `readypick` | string |  | no | A ready pick, such as 2026-12 or, for a range, 2026-12-07/2026-12-13. Each time it is given anew it is picked and shown. Bind it to a value a button such as This month sets, and empty that value on change, so the same button picks again. The page gives only what can be picked. |
| `unpick` | boolean |  | no | A second press on the picked day, week or period takes the pick away, and change is raised with an empty start. |
| `contentdates` | list of string |  | no | The day of each block in the slot content, in the same order, such as ["2026-12-07", "2026-12-09"]. A day may be named more than once, and holds each of its blocks. |
| `tap` | any | `compact`, `roomy` | no |  |
| `size` | string | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no | The size of the days' numbers, and of the months, quarters and years where those are picked. |
| `headsize` | string | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no | The size of the names of the weekdays. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `end` needs `pick: range` or `pick: week` or `pick: weekrange`. Only a range or a week has a last day.
- `pick: week` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days make a week.
- `pick: weeks` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days make a week.
- `pick: weekrange` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days make a week.
- `unpick` cannot go with `pick: range` or `pick: weekrange` or `pick: several` or `pick: weeks`. A range starts again on a press, and several are already let go by one.
- `perrow` needs `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. A week of days has seven.
- `contentdates` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Blocks are put in days.
- `outside` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days have months either side.
- `weekends` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days have a weekend.
- `weeknumbers` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days are in numbered weeks.
- `weekdaynames` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days have weekday heads.
- `months` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Only days are laid out by month.
- `notes` cannot go with `unit: month` or `unit: quarter` or `unit: year` or `unit: decade`. Notes are written in days.
- `promptunseen` needs `pick: range` or `pick: weekrange`. Only a range has words under it.
- `days` needs `pick: several` or `pick: weeks`. Only several days or weeks are a list.
- `start` cannot go with `pick: several` or `pick: weeks`. Several days or weeks are given in days.
- `weeknumbers` needs `weekheading`. The column of week numbers must be named for a screen reader.
- `pick: range` needs `startprompt`. A person must be told that the first press is one end of the range.
- `pick: weekrange` needs `startprompt`. A person must be told that the first press is one end of the range.
- `pick: range` needs `endprompt`. A person must be told that the first day was taken and the other is wanted.
- `pick: weekrange` needs `endprompt`. A person must be told that the first day was taken and the other is wanted.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `error` | plain | no | Why what is picked is wrong, such as "Choose a day after today". While it has words they are shown under the grid, read out, and the grid is marked invalid. Give none when the pick is right. |
| `firstquarter` | plain | no | What the first quarter's cell says, such as "Q1". Left out, its months are written. |
| `secondquarter` | plain | no | The same for the second quarter. |
| `thirdquarter` | plain | no | The same for the third quarter. |
| `fourthquarter` | plain | no | The same for the fourth quarter. |
| `weekheading` | plain | no | What a screen reader says for the column of week numbers, such as "Week". Needed with weeknumbers. |
| `reason` | plain | no | Why the grid is disabled. Shown under it and read out with it. |
| `startprompt` | plain | no | What to do first in a range, such as "Pick the first day". Shown under the days. Needed with pick: range. |
| `endprompt` | plain | no | What to do next in a range, such as "Pick the last day". Shown under the days and read out after the first press. Needed with pick: range. |

**Slots:** `content`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `start`: string, `end`: string, `days`: list of string |
| `month` | `month`: string, `previous`: string, `next`: string, `year`: string, `monthofyear`: string, `title`: string, `above`: string |
| `view` | `view`: string, `month`: string |

### dial

A value picked round a circle: an angle, or an hour or minute on a clock face. The arrow keys, Home, End, Page Up and Page Down move it, a press on the face sets it, and the thumb can be dragged round. change is raised as the value moves, and done once a press or drag on the face is let go, or Enter or Space is pressed on a clock face, so a page can move from hours to minutes there and not at the first arrow key. Use slider for a value on a straight line, colour-area with shape ring for a hue, and time-field for a time in a form, which a phone shows its own picker for.

- **Level:** atom
- **Web element:** `<ir-dial>`, exported as `IrDial`
- **Other names:** `angle-slider`, `clock-face`, `time-clock`, `circular-slider`, `knob`
- **Drawn by:** web
- **Can be dragged to:** turn the thumb round; one press on the face sets it too. Without dragging: `change`
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/dial.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | number |  | no |  |
| `min` | number |  | no |  |
| `max` | number |  | no |  |
| `step` | number |  | no |  |
| `bigstep` | number |  | no | How far Page Up and Page Down move. Left out, a tenth of the circle. |
| `wrap` | boolean |  | no | Past the greatest comes back to the least, as an angle or a clock does. A clock face always does. |
| `look` | any | `ring`, `clock` | no | A plain ring, the default, or a clock face with numbers and a hand. |
| `every` | number |  | no | On a clock face, a number is written at every so many values, such as 5 for minutes. Left out, twelve numbers or as many as there are. |
| `showvalue` | boolean |  | no | Writes the value in the middle of a ring, in the page's way of writing numbers. |
| `disabled` | boolean |  | no | The dial cannot be moved. It stays in the Tab order and says why, in its reason. |
| `readonly` | boolean |  | no | The value is shown and read, and cannot be changed. |
| `marks` | list of { value: number, label?: string } |  | no | On a ring, words or numbers written inside it at their own values. A screen reader hears a mark's words after the number. |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `every` needs `look: clock`. Only a clock face has numbers round it.
- `showvalue` cannot go with `look: clock`. The hand of a clock crosses the middle.
- `marks` cannot go with `look: clock`. A clock face writes its own numbers.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says for the dial, such as "Hour" or "Angle". |
| `valuewords` | plain | no | The value with its unit or its words, with {value} where the number goes, such as "{value} degrees". It is said by a screen reader, and written in the middle with showvalue. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: number |
| `done` | `value`: number |

### disclosure

Words that open to show more. The browser's own details and summary, so it works with the keyboard and a screen reader and needs no script. How it looks (its words, its room, its arrow and which way it points, and whether a stack of them is raised) is the brand's, in the --disclosure-* settings. For an arrow that points right while closed and down while open, the brand sets --disclosure-arrow-turn to -90deg and --disclosure-arrow-open-turn to 0deg.

- **Level:** atom
- **Web element:** `<ir-disclosure>`, exported as `IrDisclosure`
- **Other names:** `details`, `collapse`, `collapsible`, `spoiler`, `disclosure-icon`, `arrow-right-when-closed`
- **Drawn by:** web
- **Control:** `<details>`, made once and kept; made again when `rank` changes
- **Defined in:** `definition/atoms/disclosure.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no | Whether it is open. The page can change it at any time, and the person opening or closing it sets it too; that is raised as change. |
| `group` | string |  | no | Disclosures with the same group open one at a time. It is the browser's own name for a details element. |
| `icon` | string (icon) |  | no | An icon drawn before the words, by name from the brand's icon set, such as the symbol of a section in a side bar. It is hidden from a screen reader, which reads the words. The arrow stays at the end. |
| `disabled` | boolean |  | no | It cannot be opened or closed. It stays in the Tab order and says why, in its reason. |
| `rank` | any | `2`, `3`, `4` | no | Puts the words in a heading of this rank, so a person moving by headings finds each part. It is then a button that says whether it is open, as the accordion pattern does. Choose the rank that fits the page's outline. |
| `arrowplace` | any | `start`, `end` | no | Which side of the words the arrow is on. The default is the end. |
| `look` | any | `plain`, `filled`, `nested`, `filled-summary` | no | Filled fills the open part with the brand's --disclosure-filled-surface. Nested draws the open words in --disclosure-nested-tone and what opens on --disclosure-nested-surface, as a section of a side menu does. Filled-summary fills the summary alone while open, in --disclosure-filled-surface, and leaves what opens as it is. The default is plain. |
| `arrowturn` | any | `flip`, `side`, `none` | no | How this one's arrow turns, in place of the brand's turns: flip points down while closed and up while open, side points to the reading end while closed and down while open, and none does not turn. |
| `expandicon` | string (icon) |  | no | An icon in place of the arrow while it is closed, by name from the brand's icon set, such as add. Give collapseicon with it. Neither turns. |
| `collapseicon` | string (icon) |  | no | The icon in place of the arrow while it is open, such as remove. |
| `arrowgap` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room between the words and the arrow, as a step of the space scale. |
| `region` | boolean |  | no | With true what opens is a region named by the button, so a screen reader can move to it. It needs a rank. Use it for a few parts, since many regions make moving by them slow. |
| `keepopen` | boolean |  | no | With true a press does not close it while it is open, as in a group where one part is always open. Its button says it is unavailable and reads the reason. Another of its group still takes its place. It needs a rank and a reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `expandicon` needs `collapseicon`. One icon says closed and the other open, so a person sees which it is.
- `collapseicon` needs `expandicon`. One icon says closed and the other open, so a person sees which it is.
- `arrowturn` cannot go with `expandicon`. The two icons take the place of the arrow, and do not turn.
- `region` needs `rank`. Only a part with a heading is a button that can name a region.
- `keepopen` needs `rank`. Only a button can say it is unavailable while it stays in place.
- `keepopen` needs `reason`. A control that cannot be pressed says why.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `summary` | plain | yes | What is pressed to open or close it. Required, because nothing else names the control. |
| `description` | plain | no | A second line under the words, small and muted, such as what is inside. It is part of the control's name. |
| `reason` | plain | no | Why the control is disabled, shown beside it and read out with it. With keepopen, why the open part cannot be closed, read out only. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `change` | `open`: boolean |

### divider

A line between two sections. It runs the full width unless given a length. Inside a row set to grow it, it fills the rest of the row, such as the space after a title. A solid or dashed line is the brand's line colour, or a step of the brand's tones when given one, such as a coloured rule under a title. For words in the middle of a line, such as "or continue with", place a divider, a text and a divider in a row with grow ends and narrow keep. With direction down it runs from top to bottom, such as the line between two markers of a timeline or between two parts of a row.

- **Level:** atom
- **Web element:** `<ir-divider>`, exported as `IrDivider`
- **Other names:** `separator`, `rule`, `hr`, `dashed-line`, `vertical-divider`, `vertical-line`, `timeline-line`, `connector`
- **Drawn by:** web
- **Control:** `<hr>`, made once and kept
- **Defined in:** `definition/atoms/divider.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `length` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `line` | any | `solid`, `dashed`, `gradient`, `dotted` | no | How the line is drawn. Dashed is a solid line cut into dashes. Solid is the brand's line colour, or the tone when one is given. Gradient blends from the brand's rule gradient start colour to its end colour, and turns round in a language that reads the other way, and takes no tone. The default is solid. |
| `direction` | any | `across`, `down` | no | Which way the line runs. Across is the default. Down runs from top to bottom: in a row with align stretch it is as tall as the row, and in a stack it takes the height left, in the middle. With length it is that long and stands in the middle, such as a short line beside words. A screen reader skips a line that runs down, since what is beside it says what it parts, unless decorative says false. |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `align` | any | `start`, `center`, `end` | no | With label, where the words sit in the line. With length, the line at that side is that long. The default is center. |
| `decorative` | boolean |  | no | True: a screen reader passes over the line, such as rules drawn beside a title. False: it meets it as a separator, a line down too. Left out, a line across is met and a line down is passed over. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `direction: down` cannot go with `line: gradient`. The gradient is drawn along a line that runs across.
- `align` needs `label`. It places the words.
- `direction: down` cannot go with `label`. Words are drawn in a line that runs across.
- `label` cannot go with `line: gradient`. The gradient is one line, not one each side of words.
- `label` cannot go with `decorative`. Words in the line are read as its name, so it cannot be passed over.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Words in the middle of the line, such as a day or "New". A screen reader says them once, as the name of the break. |

### drift-picture

A picture of one kind of drift going from out of line to in register, as it is scrolled into view: one section rebuilt three ways (architecture), twelve different buttons (design), or a field the backend renamed (contract).

- **Level:** atom
- **Web element:** `<ir-drift-picture>`, exported as `IrDriftPicture`
- **Other names:** `drift-graphic`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `registered/drift-picture.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `kind` | any | `architecture`, `design`, `contract` | yes |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the picture shows, for a screen reader. |
| `was` | plain | yes | The caption while the picture is out of line. |
| `now` | plain | yes | The caption once the picture is in register. |
| `words` | plain | no | The words inside the picture, separated by upright bars. For design: what each of the twelve buttons says, the shared one first. For contract: three field names, the name one was changed to, and the doorway's name. |

### embed

Another site's content in a frame, such as a map or a video player. Its address is https: on a host listed in frameHosts in inregister.json, and never the page's own site: anything else is not drawn. It is sandboxed: with nothing else said, no script runs in it, it cannot send a form, open a window or fill the screen. runs, fullscreen, popups and forms each give one of those, and it can never move the page it is in. It loads when it is near the screen. Its label names it.

- **Level:** atom
- **Web element:** `<ir-embed>`, exported as `IrEmbed`
- **Other names:** `iframe`, `frame-another-site`, `map-embed`, `video-embed`, `third-party-content`
- **Drawn by:** web
- **Control:** `<iframe>`, made once and kept; made again when `runs` or `popups` or `forms` or `fullscreen` changes
- **Defined in:** `definition/atoms/embed.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `src` | string (address) |  | yes | The address framed: https: on a host in frameHosts in inregister.json. |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `runs` | boolean |  | no | Its scripts run, with its own site's storage. Most maps and players need this. |
| `fullscreen` | boolean |  | no | It may fill the screen, as a video player's button does. |
| `popups` | boolean |  | no | A link in it may open a new window, which is held to the same sandbox. |
| `forms` | boolean |  | no | A form in it may be sent. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `boxheight` cannot go with `ratio`. A ratio gives the frame its height from its width, so a height of its own would fight it.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the frame, such as "Map of the shop". Required, because nothing else names it. |

### field-error

Says what is wrong with a field. It is read out with the field, and marks the field as not valid. It has a live role, so an error that appears after the page has loaded is spoken. Where a constraint refuses its field, it shows that constraint's words, so it needs no text of its own.

- **Level:** atom
- **Web element:** `<ir-field-error>`, exported as `IrFieldError`
- **Other names:** `error-message`, `validation-message`
- **Drawn by:** web
- **Control:** `<p>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/field-error.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `for` | string (field) |  | yes | The "field" setting of the field this belongs to. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `iconunseen` | boolean |  | no | No symbol before the words. The words must then say what is wrong, since they are the sign beside the colour. |
| `atsend` | boolean |  | no | Says nothing until the form is sent and the browser finds the field wrong, then shows these words, or the browser's own when there are none, in place of the browser's bubble. The first field that is wrong takes focus. For errors under their fields with no list above them. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | no | What is wrong. Left out, it shows only what a constraint on its field says. |

### field-group

A set of fields that belong together, with a title.

- **Level:** atom
- **Web element:** `<ir-field-group>`, exported as `IrFieldGroup`
- **Other names:** `fieldset`
- **Drawn by:** web
- **Control:** `<fieldset>`, made once and kept
- **Defined in:** `definition/atoms/field-group.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `labelsize` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `labelweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `labeltone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `field` | string |  | no | The name of the set on the page. A field-hint or field-error with the same "for" is the whole set's, and an error marks every field in it as not valid. |
| `required` | boolean |  | no | The set's title takes the brand's required mark, and one of its radios must be chosen. A checkbox says its own required. |
| `look` | any | `framed`, `bare` | no | How the set is drawn. Framed, the default, has a frame and room inside it. Bare has neither, and its title is small and muted, the first space step over its fields, as a group in a filter panel. The words are still the legend of a fieldset. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `disabled` | boolean |  | no | Every control in the set is off: each stays in the Tab order and is read with the set's one reason, so none needs a reason of its own. A set of buttons that go off together is held this way too. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `invalid` needs `required`. It says what a required set asks for.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `legend` | plain | yes | The title of the set. Read aloud before each field in it. |
| `invalid` | plain | no | What the person is told when a required set of checkboxes or switches is sent with none ticked, such as "Tick at least one.". |
| `reason` | plain | no | Why the set is disabled. Shown once under it and read out with each control in it. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### field-hint

A line of help under a field. It is read out with the field.

- **Level:** atom
- **Web element:** `<ir-field-hint>`, exported as `IrFieldHint`
- **Other names:** `help-text`, `helper-text`
- **Drawn by:** web
- **Control:** `<p>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/field-hint.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `for` | string (field) |  | yes | The "field" setting of the field this belongs to. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the hint's words. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The help. |

### field-label

Names a field. Read aloud by screen readers.

- **Level:** atom
- **Web element:** `<ir-field-label>`, exported as `IrFieldLabel`
- **Other names:** `label`
- **Drawn by:** web
- **Control:** `<label>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/field-label.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `for` | string (field) |  | yes | The "field" setting of the field this belongs to. |
| `required` | boolean |  | no | The field it names must be filled in, so the brand's required mark is drawn after the words (--required-mark). Set it with required on the field: the field is what a screen reader hears it from. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `leading` | string | `tight`, `snug`, `normal`, `loose` | no | How far apart the lines of words are. |
| `align` | any | `start`, `center`, `end` | no |  |
| `unseen` | boolean |  | no | The words are read aloud by a screen reader and not drawn, for a control that a person knows by its look, such as an icon or a slider with nothing beside it. The words are still required. |
| `markplace` | any | `start`, `end` | no | Where the required mark stands: after the words, the default, or before them. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `markplace` needs `required`. With no mark there is nothing to place.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The name of the field. |

### figure

A picture or chart with its caption.

- **Level:** atom
- **Web element:** `<ir-figure>`, exported as `IrFigure`
- **Other names:** none
- **Drawn by:** web
- **Control:** `<figure>`, made once and kept
- **Defined in:** `definition/atoms/figure.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | The caption. |
| `captiontail` | plain | no | Words in a heavier weight after the caption, such as the name in "Photo by" and a name. |
| `captionlead` | plain | no | Words in a heavier weight before the caption, such as who made the picture. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### file-field

Choose a file to send. It uses the browser's own file control. With drawn set to button it is a button with your words in place of the browser's field, such as Upload a picture, the chosen file's name after it. It can also be drawn as a text field with a placeholder, or as a large area that takes a press anywhere.

- **Level:** atom
- **Web element:** `<ir-file-field>`, exported as `IrFileField`
- **Other names:** `file-upload`, `upload`, `file-button`, `upload-button`, `choose-file`, `file-chooser`, `attach-file`, `attachment-button`, `upload-icon-button`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/file-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `accept` | string |  | no | The kinds of file allowed, such as image/* or .pdf. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `multiple` | boolean |  | no | Several files may be chosen at once. A call takes them all where it takes a list of files. The upload-list recipe shows each one, with a button that takes it out. |
| `folder` | boolean |  | no | A whole folder is chosen, and every file in it is sent. The browser asks the person first. Not every phone can. |
| `capture` | any | `front`, `back` | no | Where a device has a camera, it is opened to take the picture or the video: the camera that faces the person, or the one that faces away. Elsewhere the usual chooser opens. Say what kind in accept, such as image/*. |
| `disabled` | boolean |  | no | No file can be chosen. It stays in the Tab order and says why, in its reason. |
| `drawn` | any | `field`, `plain`, `button`, `box`, `area` | no | How it is drawn. Field, the default, is the browser's own file control. Plain is the same with its button drawn as plain words. Button draws a button with the button words in its place. Box draws a text field with the placeholder words until a file is chosen. Area draws a large dashed area with the button words and the hint, and a press anywhere in it opens the chooser. It still is the file control in each, so a press, Enter and Space open the chooser. |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `icon` | string (icon) |  | no | An icon before the words, by name from the brand's icon set. It is hidden from a screen reader. Only with drawn set to button, box or area. |
| `iconsize` | string | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no | How large the symbol is, as a step of the icon scale. |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `iconalone` | boolean |  | no | With an icon, only the icon shows, such as a paperclip to attach a file. The button words stay required: they are the control's name. |
| `tap` | any | `compact`, `roomy` | no |  |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `iconsize` needs `icon`. It sizes the symbol.
- `drawn: button` needs `button`. A button with no words says nothing, to the eye or to a screen reader.
- `drawn: area` needs `button`. An area with no words says nothing, to the eye or to a screen reader.
- `drawn: box` needs `placeholder`. A box with no words looks like an empty field, and has no words for its name.
- `emphasis` needs `drawn: button`. Only the button look has an emphasis.
- `size` needs `drawn: area`. Only the area has words of a size to choose.
- `hint` needs `drawn: area`. Only the area has a place for a second line.
- `placeholder` needs `drawn: box`. Only the box has a place for a placeholder.
- `icon` needs `drawn`. The browser's own field has no place for an icon.
- `icontone` needs `icon`. A tone for an icon needs an icon.
- `iconalone` needs `icon`. With only the icon shown, there must be an icon to show.
- `capture` needs `accept`. A camera takes a picture or a video, so say which.
- `disabled` needs `reason`. A control that cannot be used says why.
- `reason` needs `disabled`. A reason is why it cannot be used, so it does nothing without disabled.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `button` | plain | no | What the button says, with drawn set to button. It names the control, after a field label when there is one. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `placeholder` | plain | no | What the box shows until a file is chosen, such as Pick a file. |
| `hint` | plain | no | A second line in the area, such as the kinds and sizes it takes. Read out with the field. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### file-preview

A small picture of a file a person has chosen in a file field, before it is sent. It reads the file from the field on the page, so no file and no address is kept in state. A file that is not a picture draws nothing. The upload-list recipe shows one beside each name.

- **Level:** atom
- **Web element:** `<ir-file-preview>`, exported as `IrFilePreview`
- **Other names:** `upload-thumbnail`, `file-thumbnail`, `attachment-preview`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/file-preview.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `from` | string |  | yes | The name of the file field on the page, as its own "field" says. |
| `at` | number |  | yes | The place of the file among those chosen, counted from 0. |
| `of` | string |  | no | A key for that file, so the picture is drawn again when another file takes its place. |
| `fullwidth` | boolean |  | no | The picture is a square as wide as what holds it, such as a card in a grid, in place of a small one. |

### form

Gathers fields and sends them. Pressing Enter in a field sends it. It checks its fields first: a required field left empty, or an email that is not one, holds the send and the browser says why, so submit is raised only for a form that passes. A rule across fields or one the backend shares is a constraint: the action names it in "must" (find "validate a field"). One button with submits is enough to save, and on submit may also set a value or close a window. Never two Save buttons swapped by when, and never a button disabled until the form is valid: it stays on, and a press says what is missing.

- **Level:** atom
- **Web element:** `<ir-form>`, exported as `IrForm`
- **Other names:** `form-validation`, `validated-form`, `save-form`, `disabled-submit-button`, `submit-until-valid`
- **Drawn by:** web
- **Control:** `<form>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/form.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | no | The name of this form, its own on the page, so that controls elsewhere can belong to it with the join-form behaviour. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Names the form, so a screen reader finds it as a landmark. Only for a form a person would want to jump to. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `submit` | `values`: map of string |
| `reset` | nothing |

### gradient-field

The colour stops of a gradient on one track that shows it. Each stop is moved with the arrow keys or one press on the track, added with Insert and taken away with Delete. It raises change with the stops, the stop in hand and the stop an add would make, so buttons and a colour picker beside it can act on them: the gradient-editor recipe joins them. It sends nothing with a form.

- **Level:** atom
- **Web element:** `<ir-gradient-field>`, exported as `IrGradientField`
- **Other names:** `gradient-picker`, `colour-stops`, `color-stops`
- **Drawn by:** web
- **Can be dragged to:** move a stop; one press on the track moves the stop in hand there. Without dragging: `change`
- **Control:** `<div>`, made once and kept
- **Defined in:** `definition/atoms/gradient-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | no | The name of the field on the page. A field-hint or field-error with the same "for" is tied to it. |
| `value` | list of { at: number, colour: string, key?: string } |  | no | The stops. Left out, or fewer than two, black to white. |
| `colour` | string |  | no | A colour for the stop in hand. Bind it to what a colour picker holds. |
| `disabled` | boolean |  | no | It cannot be used and sends nothing. It stays in the Tab order and says why, in its reason. |
| `readonly` | boolean |  | no | The stops are read and cannot be changed. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `reason` needs `disabled`. A reason is said only for a disabled control.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the set, such as "Gradient". |
| `stoplabel` | plain | yes | What each stop is called before its number, such as "Stop". |
| `reason` | plain | no | Why it cannot be used. Needed with disabled. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string, `stops`: list of { at: number, colour: string, key: string }, `key`: string, `colour`: string, `more`: list of { at: number, colour: string, key: string } |
| `pick` | `value`: string, `stops`: list of { at: number, colour: string, key: string }, `key`: string, `colour`: string, `more`: list of { at: number, colour: string, key: string } |

### heading

A heading. Rank 1 is the page's own title, and a page has exactly one. The other ranks are for sections. The rank is where it sits in the outline; size, leading and the other looks are how it is drawn, so any rank can wear any step. With an icon, the icon is drawn before its words, in the same tone, and hidden from a screen reader. A pressable heading holds its words in a button. A heading whose words are a link holds a link or an outside-link in its link slot and no text: it is heard as one heading holding one link, in the heading's own type, and with cover on that link a press anywhere on the card follows it.

- **Level:** atom
- **Web element:** `<ir-heading>`, exported as `IrHeading`
- **Other names:** `title`, `header`
- **Drawn by:** web
- **Control:** `<h2>`, made once and kept; made again when `rank` changes
- **Defined in:** `definition/atoms/heading.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rank` | any | `1`, `2`, `3`, `4`, `5`, `6` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. Without it the heading takes its rank's case from the brand. The words stay as written for a screen reader. |
| `align` | any | `start`, `center`, `end`, or one per screen such as `"center lg:start"` | no |  |
| `icon` | string (icon) |  | no |  |
| `unseen` | boolean |  | no | The heading is read aloud by a screen reader and not drawn, such as the title of a navigation drawer that a person knows by its look. It keeps its place in the outline, and its words are still required. |
| `wrap` | any | `wrap`, `balance`, `pretty` | no | How the lines break. Balance makes them about as long as each other, pretty avoids a last line of one word, and wrap fills each line before the next. |
| `gradient` | boolean |  | no | Fills the letters with the brand's --words-fill gradient, with --words-fill-ink over it. With no gradient in the brand they keep their colour. |
| `pressable` | boolean |  | no | The words are a button inside the heading, which raises press. The heading keeps its place in the outline. |
| `cover` | boolean |  | no | The button covers the card it sits in, so a press anywhere on the card presses it. Other controls in the card can still be pressed on their own. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `cover` needs `pressable`. It is the button that covers the card, so there must be one.
- `pressable` cannot go with `unseen`. A button that is not drawn cannot be seen when it has focus.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | no | The words of the heading. Left out only where the link slot holds a link, whose label is then the heading's words. |

**Slots:** `link`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `press` | nothing |

### highlight

Marks words as found or important. With find or terms it draws a whole text and marks only what is found in it, as one paragraph that wraps.

- **Level:** atom
- **Web element:** `<ir-highlight>`, exported as `IrHighlight`
- **Other names:** `mark`
- **Drawn by:** web
- **Control:** `<mark>`, made once and kept; made again when `find` or `terms` changes
- **Defined in:** `definition/atoms/highlight.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `washes` | list of any |  | no | A colour of its own for each of terms, in the same order. A term with none takes wash. |
| `noaccents` | boolean |  | no | Finds a word whether it is written with its accents or without, so cafe finds the word with an accent too. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `leading` | string | `tight`, `snug`, `normal`, `loose` | no | How far apart the lines of words are. |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `find` | string |  | no | A phrase to find in the text, without regard to capitals. The whole text is drawn and each place it stands is marked. |
| `terms` | list of string |  | no | Words or phrases to find in the text and mark, as find does for one. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The words to mark. |

### icon

A small symbol, drawn in one colour. For a symbol in several colours, such as a flag or a logo in its own colours, use the image atom at width icon.

- **Level:** atom
- **Web element:** `<ir-icon>`, exported as `IrIcon`
- **Other names:** `glyph`, `svg`, `icon-circle`, `icon-in-a-circle`, `filled-icon`, `stat-icon`, `solid-icon-tile`, `icon-tile`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/atoms/icon.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `washedge` | boolean |  | no | With wash, draws a thin edge in the colour that matches it (--wash-<step>-edge), or in the line colour for a wash with none. |
| `name` | string (icon) |  | no |  |
| `tone` | any | `none`, `info`, `success`, `warning`, `danger` | no | Draws the symbol in the colour of a message's tone, a brand setting. With no name it draws the tone's own symbol, so a tone never rests on colour alone. Left out, or none, the symbol is in the colour of the words around it, and a name is needed (IR173). |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `framed` | boolean |  | no | Draws the symbol in a soft square or circle, in the brand's avatar shape. For a symbol that leads a message, a figure or an empty page. wash fills it with a tint or, with solid, one flat fill of the action colour (action follows the brand's action wash, which may run to a second colour), fill with a full data colour, and the frame's size is the brand's --icon-frame-size. |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `cardhover` | any | `none`, `nudge`, `action` | no | What the icon does when the card it sits in is hovered or something in it has focus. With nudge it slides a little toward the reading end, by the brand's nudge, as an arrow does. With action it takes the action colour. The move does not run for a person who asked for less motion. The default is none. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `turn` | any | `none`, `quarter`, `half`, `three-quarters` | no | Draws the symbol turned by that much. The default is none. |
| `motion` | any | `none`, `spin`, `pulse`, `swap` | no | What the symbol does: turns, or grows and shrinks, while work goes on, or with swap turns in when its name changes. Still for a person who asked for less motion. The default is none. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `boxwidth` needs `framed: true`. It sizes the frame, and an unframed symbol has none. Use iconsize for the symbol.
- `washedge` needs `wash`. The edge matches the wash, so it does nothing without one.
- `wash` needs `framed: true`. The fill is the frame's, and an unframed symbol has none.
- `fill` needs `framed: true`. The fill is the frame's, and an unframed symbol has none.
- `fill` cannot go with `wash`. Both fill the frame.
- `fill` cannot go with `icontone`. A data fill brings its own colour for the symbol, held readable on it.
- `icontone` cannot go with `tone`. Both set the colour of the symbol, so the order of the CSS would decide which one shows. Use tone for a message's colour, or icontone for a step of the tone scale.
- `round` needs `framed: true`. It shapes the frame, and an unframed symbol has none.
- `turn` cannot go with `motion: spin`. A spinning symbol has no one way up.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | What a screen reader says. Give it when the icon carries meaning. Without it the icon is hidden from screen readers. |

### image

A registered picture or logo, drawn by its name, or a picture whose address and alt text come from content or from a call's answer: a path on this site such as /assets/product-1.webp, or an https: address on a host the definition lists. The registry holds a registered picture's file, size, alt text and a picture for each brand that has its own. It keeps the file's own colours, so a symbol in several colours, such as a flag or a company's logo, is a registered image drawn at width icon, in place of an icon, which takes one colour. A real colour that comes from data, such as a product's, is a small round picture of it (round full, width icon or avatar) with the colour's name as its alt text. A picture may sit on a backing, one of the brand's surfaces, with room round it, so a dark logo can be read on a dark card. It may be cut to a height and placed in its box. It draws no link of its own: a picture that opens its full size is the linked-image recipe, an outside-link holding an image.

- **Level:** atom
- **Web element:** `<ir-image>`, exported as `IrImage`
- **Other names:** `img`, `picture`, `photo`, `product-photo`, `flag`, `brand-logo`, `multicolour-icon`, `coloured-icon`, `swatch`, `colour-swatch`, `color-swatch`
- **Drawn by:** web
- **Control:** `<img>`, made once and kept
- **Defined in:** `definition/atoms/image.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `name` | string (image) |  | no |  |
| `picture` | { src: string (address), alt: string, width?: number, height?: number } |  | no | A picture from content or from a call's answer, bound whole with $bind and never typed in (0031, 0048): a composition takes it as one setting, "photo": "picture", and writes "@props.photo", never its src and alt one by one. Its address is a path on this site that starts with one /, or https: on a host in pictureHosts in inregister.json. Its alt text is required. Give either name or picture, not both. |
| `fit` | any | `cover`, `contain` | no |  |
| `stretch` | boolean |  | no | With true the picture is as tall as what is beside it or over it, and gives no height of its own: the picture side of a card beside its words, or the back of a layer whose words set the height. It is cut or fitted by fit. Where nothing else gives a height, such as on a narrow screen where the parts stack, give boxheight as its least height. |
| `faded` | boolean |  | no | With true the picture is drawn half seen, such as a file still being sent. Say the same in words beside it, since a faded look alone is not heard. |
| `turn` | any | `none`, `quarter`, `half`, `three-quarters` | no | Draws the picture turned a quarter to the right, half way round or three quarters round, such as by a button in a full view. The room it keeps does not turn, so a quarter turn needs a ratio: the turned picture stays inside that shape, with fit contain for a picture that stays whole. |
| `flip` | any | `across`, `down`, `both` | no | Mirrors what is drawn, side to side, top to bottom or both. |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `iconsize` | string | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no | Draws the picture as a square at a step of the icon scale, such as a small flag. |
| `maxheight` | any | `short`, `regular`, `tall` | no |  |
| `place` | any | `center`, `top`, `bottom`, `start`, `end`, `top-start`, `top-end`, `bottom-start`, `bottom-end` | no | Where the picture sits in its box. A picture with a ratio, a width or a height cap is placed inside its frame, such as top for a screenshot cut from the top. A picture that keeps its own shape moves to the start, middle or end of its line, such as end for a logo in a corner. Start and end follow the reading direction. |
| `ring` | any | `none`, `thin`, `thick` | no |  |
| `glow` | any | `none`, `soft`, `strong` | no |  |
| `backing` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `presses` | boolean |  | no | With true a press on the picture raises press, and the pointer shows it enlarges, as a picture that opens a full view does. A pointer alone can press it: put a button beside it that does the same, for the keyboard and a screen reader. |
| `loads` | boolean |  | no | Whether the picture's file may load yet. Left out, it loads at once. False holds the file back, so a picture in a window that is shut neither loads nor keeps the page waiting; once true it loads, and stays loaded. Bind it to whether its part is shown, such as "@open.view". |
| `fitscreen` | boolean |  | no | With true the whole picture is drawn at its own size, never cropped, and never wider than its place, and never taller than the screen less the room a window leaves round it and one row of buttons above it, such as a picture in a full view. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `stretch` cannot go with `ratio`. A stretched picture takes its height from what is beside it, so a shape of its own would fight it.
- `stretch` cannot go with `maxheight`. A stretched picture takes its height from what is beside it, so a cap of its own would fight it.
- `stretch` cannot go with `fitscreen`. One fills its line and the other fits the screen, so only one of them can.
- `turn: quarter` or `turn: three-quarters` needs `ratio`. A quarter turn swaps the picture's sides, so it needs a shape that holds it.
- `iconsize` cannot go with `width`. It draws a square at a size of the icon scale, so it takes no other size.
- `iconsize` cannot go with `boxwidth`. It draws a square at a size of the icon scale, so it takes no other size.
- `iconsize` cannot go with `boxheight`. It draws a square at a size of the icon scale, so it takes no other size.
- `iconsize` cannot go with `ratio`. It draws a square at a size of the icon scale, so it takes no other size.
- `iconsize` cannot go with `stretch`. It draws a square at a size of the icon scale, so it takes no other size.
- `iconsize` cannot go with `fitscreen`. It draws a square at a size of the icon scale, so it takes no other size.
- `boxwidth` cannot go with `width`. Both say how wide the picture is, so only one of them can.
- `boxheight` cannot go with `maxheight`. Both say how tall the picture is, so only one of them can.
- `boxheight` cannot go with `ratio`. A ratio gives the picture its height from its width, so a height of its own would fight it.

**Events**

| Name | Carries |
|---|---|
| `press` | nothing |
| `load` | nothing |
| `error` | nothing |

### inline-code

A word or two of code inside a sentence.

- **Level:** atom
- **Web element:** `<ir-inline-code>`, exported as `IrInlineCode`
- **Other names:** `code`
- **Drawn by:** web
- **Control:** `<code>`, made once and kept
- **Defined in:** `definition/atoms/inline-code.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `code` | plain | yes | The code to show. |

### key

A keyboard key, such as Enter.

- **Level:** atom
- **Web element:** `<ir-key>`, exported as `IrKey`
- **Other names:** `kbd`, `keyboard-key`
- **Drawn by:** web
- **Control:** `<kbd>`, made once and kept
- **Defined in:** `definition/atoms/key.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `washedge` | boolean |  | no | With wash, draws a thin edge in the colour that matches it (--wash-<step>-edge), or in the line colour for a wash with none. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `edge` | any | `line`, `none` | no | Whether the key has its raised edge. None, for a flat chip, needs a wash. Line is the default. |
| `icon` | string (icon) |  | no | A symbol drawn before the words, by name from the brand's icon set. |
| `iconalone` | boolean |  | no | With true and an icon, only the symbol shows. The words are what a screen reader says. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `tone` cannot go with `wash`. A tone colours the words and a wash brings its own words colour, so only one of them can.
- `washedge` needs `wash`. The edge matches the wash, so it does nothing without one.
- `edge: none` needs `wash`. With no edge and no fill, nothing would mark the key.
- `iconalone` needs `icon`. With only the icon shown, there must be an icon to show.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What is written on the key. |

### layer

Draws blocks on top of each other in one place, such as a Sale badge on the corner of a product photo (the image in fill, a badge in top-start, with hug and inset), a status dot on an avatar (bottom-end) or an edit button on a cover photo. Each slot puts what is in it at one spot: fill, top-start, top, top-end, start, center, end, bottom-start, bottom or bottom-end. Start and end follow the reading direction. Later slots are drawn on top of earlier ones. It may be as wide as what it holds or as a step of the media scale, never wider than its place, so what sits at a corner sits on the corner of a picture, and what sits at a spot other than fill may stand back from the edge by a step of the space scale. A picture in fill with fit cover, and no ratio or maxheight, is as tall as the layer when something else in it is taller, such as a screen-high stack. For words over a picture, such as a hero image or a picture card, put the picture first and over it a stack with wash scrim, push last-down and padding, holding the words: the scrim keeps them readable over any picture. For a caption bar the width of the picture, put that stack in bottom and give stretch.

- **Level:** atom
- **Web element:** `<ir-layer>`, exported as `IrLayer`
- **Other names:** `zstack`, `picture-fills-layer`, `full-screen-picture`, `stack-on-top`, `stack-over`, `badge-on-photo`, `sale-badge`, `corner-badge`, `status-dot-on-avatar`, `caption-bar`, `full-width-caption`, `button-on-cover`, `scrim`, `overlay-on-image`, `text-over-image`, `hero-image`, `loading-overlay`, `fullscreen-loader`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/layer.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `hug` | boolean |  | no | With true it is as wide as what it holds, not the whole width of its place, so what sits at a corner sits on the corner of what it holds, such as a button on a picture. A width step, when one is given, wins over it, so a composition may hand on a width that is sometimes left out. |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `inset` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `stretch` | boolean |  | no | With true what is in the top or the bottom slot takes the whole width, such as a caption bar along the foot of a picture or a bar along its head, standing back by inset. Left out, it is as wide as its words. It does nothing for the other slots. |
| `waiting` | boolean |  | no | With true the first block in fill is busy and out of reach of a pointer, the keyboard and a screen reader. Put what covers it second in fill, shown by the same value, such as a stack with wash scrim holding a busy that says why. |
| `wholescreen` | boolean |  | no | With waiting, what covers it covers the whole screen. Put the whole page in fill, or what lies outside stays in reach. |
| `overhang` | boolean |  | no | A block at a corner or the middle of a side (top, bottom, start, end) is moved so its middle sits on that corner or edge, as a count sits on the corner of an icon, instead of sitting inside it. With inset too, it stands that step in from there, as a mark on the edge of a round picture does. |
| `circlemarks` | boolean |  | no | With overhang, a block at a corner has its middle on the edge of a circle that fills the place, as a status mark sits on a round picture, whatever their sizes. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `circlemarks` needs `overhang`. It places the middle of an overhanging mark.
- `circlemarks` cannot go with `inset`. Both say how far in the mark stands.
- `wholescreen` needs `waiting`. Only a cover over what waits covers the screen.

**Slots:** `fill`, `top-start`, `top`, `top-end`, `start`, `center`, `end`, `bottom-start`, `bottom`, `bottom-end`

**Children:** `free`: the page may do anything to the children

### layers-picture

A picture of how the system fits together: four layers each register into one state registry through the check, and a web socket sends every change back out to everyone who subscribed, the layers themselves included. On a loop, a change travels in and fans out. A dashed box is partly built.

- **Level:** atom
- **Web element:** `<ir-layers-picture>`, exported as `IrLayersPicture`
- **Other names:** `architecture-picture`, `layers-diagram`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `registered/layers-picture.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the picture shows, for a screen reader. |
| `words` | plain | yes | The forty-four names in the picture, separated by upright bars, in this order. State layer: its name, what it answers, UI only, API, local state, the overlay stack, derivations, effects and timing, constraints, what it listens for. UI config and brand layer: its name, what it answers, its base settings, conditions, the brand registry, the assets registry, what it listens for. Components layer: its name, what it answers, atoms, behaviours, the block registry, the page registry, the behaviour registry, what it listens for. Content, language and region layer: its name, what it answers, words and languages, formatters, messages, the content registry, what it listens for. Then the check and its note, the state registry and its note, the web socket and its note, and the six subscribers: a React app, any other framework, a plain page, an AI agent, the site's build, a micro-frontend in a shadow root. |

### link

Goes to another page.

- **Level:** atom
- **Web element:** `<ir-link>`, exported as `IrLink`
- **Other names:** `anchor`, `hyperlink`, `icon-link`, `nav-item-count`, `link-with-badge`, `count-after-words`, `nav-badge-colour`, `filled-icon-when-current`, `active-nav-icon`
- **Drawn by:** web
- **Control:** `<a>`, made once and kept
- **Defined in:** `definition/atoms/link.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `to` | string (route) |  | yes | The route of the page to go to. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `cover` | boolean |  | no | The link covers the card it sits in, so a press anywhere on the card follows it. Other controls in the card can still be pressed on their own. Give a card one link set to cover at most. With cardhover set to nudge the link still moves, and the whole card stays pressable. |
| `cardhover` | any | `none`, `nudge`, `action` | no | What the link does when the card it sits in is hovered or something in it has focus. With nudge it slides a little toward the reading end, by the brand's nudge. With action its words take the action colour. The move does not run for a person who asked for less motion. The default is none. |
| `opens` | any | `here`, `new` | no | Where the link opens. Here, the default, is this window. New is a new window or tab: the link carries rel noopener noreferrer, a screen reader hears the newwindowlabel words after its name, and a block that shows icons draws the brand's new window symbol after its words. It needs newwindowlabel. |
| `gradient` | boolean |  | no | Fills the words with the brand's --words-fill gradient, with --words-fill-ink over it. The line under the link stays. |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. The words stay as written for a screen reader. |
| `icon` | string (icon) |  | no | An icon drawn beside the label, by name from the brand's icon set. It is hidden from a screen reader, which reads the label. |
| `iconplace` | any | `start`, `end`, `top` | no | Which side of the label the icon is drawn on, or above it with top, as in a bar of icons with their names. Start is the default. An arrow at the end turns round in a language read right to left. |
| `iconalone` | boolean |  | no | With true and an icon, only the icon shows, such as in a narrow side bar. The label stays as the name a screen reader says, so it is still required. |
| `currenticon` | string (icon) |  | no | The icon drawn in place of icon while the link is the current one (aria-current), by name from the brand's icon set, such as the filled form of the same symbol. Give it with icon. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `badgecount` | number |  | no | A count shown in a badge at the end of the link, or right after its words as badgeplace says, such as unread messages beside an item of a side navigation. Give badgelabel with it: the link is heard as its words, the count and those words, such as "Inbox 3 unread". With 0 nothing is shown. |
| `badgeplace` | any | `end`, `words`, `start` | no | Where the count sits: at the end of the line, as in a side navigation, right after the words, or before them. The default is end. |
| `badgetone` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `reach` | any | `tap`, `words` | no | How tall the link is. Tap keeps the tap height. Words makes it only as tall as its words, such as a name in a long table whose rows should not grow. Where its line is under 24px, unseen room above and below keeps other targets out of reach, as WCAG 2.2 asks (2.5.8). Tap is the default. |
| `disabled` | boolean |  | no | The link cannot be followed. It is still said as a link, stays in the Tab order and says why, in its reason. |
| `underline` | any | `line`, `hover`, `none` | no | Whether a line stands under the words: always (line, the default), only under a pointer and the keyboard (hover), or never (none). A link that stands alone, such as a card's title or a link of a navigation, may drop its line. Among words on one line, such as beside a text in a row, it keeps it unless its weight is bold or heavy (WCAG 1.4.1, IR197). |
| `currentmark` | any | `bar`, `line`, `fill`, `solid`, `underline`, `beside` | no | How the current one (aria-current) is marked: bar, a bar down its start edge; line, a line under it, at the foot of the link; underline, a line under the words themselves; beside, a bar before the link, outside it; fill, a fill and heavier words; solid, the action colour filled behind the words. The brand's --current-mark-width says how thick a line or bar is, and --current-mark-offset how far underline and beside stand from the words. Each takes the colours of a navigation's current item. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `description` cannot go with `iconalone`. A link drawn as its icon alone has no second line.
- `iconplace` needs `icon`. It places an icon, so it needs one.
- `iconalone` needs `icon`. With only the icon shown, there must be an icon to show.
- `iconsize` needs `icon`. It sizes an icon, so it needs one.
- `icontone` needs `icon`. It colours an icon, so it needs one.
- `currenticon` needs `icon`. It takes the place of an icon, so there must be one.
- `badgecount` needs `badgelabel`. A number alone does not say what it counts.
- `badgelabel` needs `badgecount`. The words are heard after a count, so there must be one.
- `badgeplace` needs `badgecount`. It places a count, so there must be one.
- `badgetone` needs `badgecount`. It colours a count, so there must be one.
- `reach: words` cannot go with `tap`. Both set how large the target is.
- `opens: new` needs `newwindowlabel`. A person who cannot see a new window open must be told first, so a link that opens one always has its words.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `spokenlabel` | plain | no | A fuller name a screen reader says in place of the words shown, such as "Read more about pricing" on a button that shows "Read more". It must hold those words, so a person who speaks to their computer can say what they see. |
| `description` | plain | no | A second line under the words, such as what a plan holds. It is read after the name, as the control's description. |
| `label` | plain | yes | What the link says. |
| `badgelabel` | plain | no | What a screen reader hears after the count, such as 'unread'. |
| `newwindowlabel` | plain | no | Read out when it opens a new window. |
| `reason` | plain | no | Why the link is disabled. Read out with it, and shown beside it. |

**Events**

| Name | Carries |
|---|---|
| `navigate` | `to`: string |

### list

A list of items: bulleted, numbered, bare, or inline, where the items run on in one line with a separator between them and none after the last. The separator is in the muted colour, or a step of the brand's tones. With the trail look it is a trail of links back up from a page, and with the pages look the links to the pages of a long list. With a tap step, everything a person presses in it is at least that size. For the steps of a task a person presses, use the step-marker recipe, and for a long list an API pages, the paged-list recipe.

- **Level:** atom
- **Web element:** `<ir-list>`, exported as `IrList`
- **Other names:** `bullet-list`, `stepper-list`, `step-marker-list`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `controlsize` | any | `small`, `large` | no |  |
| `kind` | any | `bullets`, `numbered`, `bare`, `inline`, `inline-numbered` | no | How the items are drawn: one under another with a bullet, with a number or with nothing, or inline, in one line that wraps, with the separator between them. With inline-numbered the items run on in one line that wraps, each with its number before it. The default is bullets. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `markertone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `separatortone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `weight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy the words are. |
| `look` | any | `none`, `trail`, `pages`, `steps` | no | A look for the blocks placed in it, from a closed list (0055). With trail it is the way back up from a page: the items run on in one line, small and muted, the page being shown darker, with the brand's next symbol between two items, or the words of separator when the use gives them, which a screen reader skips. With pages it is links to the pages of a long list: square ghost links in one line that wraps, the page being shown with an edge in the text colour and semibold, a first link that is not a number with the brand's back symbol before its words and a last one with the next symbol after them. With steps it is the steps of a task, and every item is a button: one line that wraps with a short line between two steps, each button saying its number in a ring before its words, the ring of the current step filled, and a button told it is done showing the check in place of its number. Every value is a brand setting. The default is none. |
| `edges` | any | `words`, `icon-only`, `icon-only-narrow` | no | With the pages look, what a link to the page before or after shows. With icon-only only its symbol is seen, and with icon-only-narrow only below the small screen size. Its words are still required and a screen reader still reads them, so the link keeps its name. Words is the default. |
| `tap` | any | `compact`, `roomy` | no |  |
| `labelledby` | string |  | no | A part that names the list, as @handle.name, such as the heading over a group of links. A screen reader says that name with the list. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `itempadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room above and below each part, as a step of the space scale. |
| `marker` | any | `disc`, `circle`, `square` | no | The shape of a bullet. The default is disc. |
| `start` | number |  | no | With kind numbered, the number of the first item. |
| `reversed` | boolean |  | no | With kind numbered, the numbers count down, from start or else from the number of items. The items keep their order. |
| `markersize` | any | `small`, `regular`, `large` | no | With look steps, how large the ring round each number is. The default is small, the badge's height. |
| `stepmarker` | any | `number`, `dot` | no | With look steps, what stands before each step's words: its number in a ring, the default, or a small dot, filled for the current step. A done step still shows the check. |
| `labelplace` | any | `beside`, `below` | no | With look steps, where each step's words sit. The default is beside its number. |
| `fullwidth` | boolean |  | no | With look steps, the list takes the whole width and the lines between the steps fill the room. |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `overflow` | any | `wrap`, `scroll` | no | With look steps, what happens when the steps do not fit on one line. Wrap, the default, puts them on a second line. Scroll keeps them on one line that scrolls sideways. |
| `round` | string | `none`, `small`, `medium`, `control`, `card`, `round` | no | How round the page links and buttons are, with the pages look. |
| `pageframe` | boolean |  | no | With the pages look, every page link or button has an edge in the line colour, such as a row of outlined pages. The brand's --pages-edge is drawn where it sets one. The current page keeps its own edge. |
| `equal` | boolean |  | no | With look steps, the steps share the width of the list, and the line between two takes what their words leave. |
| `columns` | any | `2`, `3`, `4`, `5`, `6` | no | With kind bare, the items stand in a grid this many across, such as a grid of pictures. A screen reader still hears one list and how many items it has. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `itempadding` needs `look: pages` or `look: trail`. It is the room above and below each part those looks draw.
- `stepmarker` needs `look: steps`. Only steps have a marker before their words.
- `stepmarker` cannot go with `markersize`. A dot has one size.
- `round` needs `look: pages`. It rounds the page links and buttons, and only the pages look draws them.
- `pageframe` needs `look: pages`. It edges the page links and buttons, and only the pages look draws them.
- `chosentone` needs `look: steps` or `look: pages`. It fills the ring of the current step, or the current page, and only steps and pages have one.
- `chosentone` cannot go with `chosentone: disabled`. The disabled grey is not held readable under the number on the current step.
- `thickness` needs `look: steps`. It is the weight of the line between two steps, and only steps have one.
- `overflow` needs `look: steps`. Only steps are kept on one line or wrapped by it.
- `controlsize` needs `look: pages`. It sizes the squares of the pages look. Other lists take size for their words.
- `markertone` cannot go with `kind: bare` or `kind: inline`. A bare or inline list draws no bullet or number to colour.
- `markertone` cannot go with `look: trail` or `look: pages` or `look: steps`. The trail, pages and steps looks draw no list marker to colour.
- `look: pages` cannot go with `separator`. The pages look draws its links apart, each with its own edge, so a separator of words between them would be noise.
- `separator` needs `kind: inline` or `look: trail`. The separator is drawn between items that run on in one line, so it does nothing in a list drawn one item under another. It is drawn in an inline list and in a trail.
- `edges` needs `look: pages`. Previous and next are only drawn by the pages look, so there is nothing to hide the words of in any other list.
- `separatortone` needs `separator`. The separator tone colours the separator between the items, so it does nothing in a list with no separator.
- `marker` needs `kind: bullets`. Only a bulleted list draws a bullet.
- `start` needs `kind: numbered` or `kind: inline-numbered`. Only a numbered list has numbers.
- `reversed` needs `kind: numbered` or `kind: inline-numbered`. Only a numbered list has numbers.
- `markersize` needs `look: steps`. Only steps have a ring, words under it and lines between.
- `labelplace` needs `look: steps`. Only steps have a ring, words under it and lines between.
- `fullwidth` needs `look: steps`. Only steps have a ring, words under it and lines between.
- `equal` needs `look: steps`. Only steps have a line between them to stretch.
- `columns` needs `kind: bare`. Only a bare list is laid out as a grid: a bullet, a number or a line of items would not stand in one.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `separator` | plain | no | With kind inline or the trail look, what is shown between two items, such as a middle dot or a slash. With the trail look it takes the place of the brand's next symbol. It is never shown after the last item, and a screen reader does not say it: the list says how many items it has. |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### masonry

Lays out blocks of different heights in columns, each column packed close with no gaps, like a wall of bricks.

- **Level:** atom
- **Web element:** `<ir-masonry>`, exported as `IrMasonry`
- **Other names:** `masonry-grid`, `pinterest-grid`, `brick-layout`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/masonry.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `columns` | string (columns) |  | yes | How many columns, written the Tailwind way. Follows the screen ("1 md:2 xl:3"), the nearest container ("1 @md:2"), or a container named in the page or a composite ("1 @3xl/page:2"). |
| `list` | boolean |  | no | With true a screen reader hears it as a list, each block one of its items, such as a wall of pictures. Give it blocks that have no role of their own, such as pictures, cards or stacks. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `fill` | any | `shortest`, `in-turn`, `down` | no | Where the next block goes: in the column that ends highest, or in the next column along. Down fills the first column, then the next, so the order reads down each column. |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `gapinline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `gapblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `pins` | string |  | no | Holds a block to a column: one number for each block in order, the column counted from 1, or 0 to leave it free, such as "0 0 3". |
| `motion` | any | `none`, `move` | no | With move, a block that changes place slides there over the brand's quick motion. It appears at once for a person who asked for less motion. The default is none. |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `arrange` | `columns`: number |

**Not a copy of**

- [columns](#columns): columns lines blocks up in rows, so a short block leaves a gap under it. masonry packs each column, so blocks of different heights fit together.

### meter

A reading within a known range, such as storage used.

- **Level:** atom
- **Web element:** `<ir-meter>`, exported as `IrMeter`
- **Other names:** `gauge`, `ring-meter`, `semi-circle-meter`, `radial-bar`, `nested-rings`, `section-gauge`
- **Drawn by:** web
- **Control:** `<meter>`, made once and kept
- **Defined in:** `definition/atoms/meter.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | number |  | no |  |
| `min` | number |  | no |  |
| `max` | number |  | no |  |
| `low` | number |  | no | Below this the reading counts as low. |
| `high` | number |  | no | Above this the reading counts as high. |
| `optimum` | number |  | no | The best reading. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `look` | any | `bar`, `ring`, `arc` | no | A straight bar, the default, a whole ring, or an arc over the top. The line's thickness is a thickness step, or the brand setting --meter-height. |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `track` | any | `line`, `pale`, `none` | no | What is under the value. The brand's line colour, the default, a pale share of the value's own colour, or, on a ring or an arc, nothing. |
| `finish` | any | `flat`, `stripes`, `gloss` | no | How a bar's fill is drawn. Flat, the default, diagonal stripes, or a still gloss. A meter is a reading, so nothing on it moves. |
| `upright` | boolean |  | no | The bar stands upright and fills from the bottom. It is as tall as the boxheight step, or the thumbnail's width. |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `sections` | list of { value: number, fill?: any, ring?: number, name?: string } |  | no | Parts of a ring or an arc, each in its own colour, on up to four rings, one inside another. The value, when there is one, is a mark across the outer ring. Say in words beside it which colour is which, such as a list, since a colour alone says nothing. |
| `sweep` | any | `half`, `wide`, `three-quarters` | no | How far round an arc goes, the same each side of the top: a half circle, the default, 220 degrees or 270. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `numbertone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `wordsplace` | any | `foot`, `middle` | no | Where the words sit in an arc: at its foot, the default, or in its middle. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `label` needs `value` or `sections`. A meter shows a reading, or the parts of one.
- `width` needs `look: ring` or `look: arc`. A straight bar takes the room it is given. Only a ring or an arc has a width of its own.
- `words` needs `look: ring` or `look: arc`. Only a ring or an arc has a middle to put words in.
- `tone` cannot go with `fill`. Both colour the value. Pick one.
- `track: none` needs `look: ring` or `look: arc`. A bar with no track does not show how much is left.
- `finish` cannot go with `look: ring` or `look: arc`. A finish is drawn on a straight bar.
- `upright` cannot go with `look: ring` or `look: arc`. Only a straight bar stands upright. A ring has no direction.
- `boxheight` needs `upright`. A bar that lies flat is as tall as its thickness.
- `sections` needs `look: ring` or `look: arc`. Parts are drawn round a ring or an arc.
- `sweep` needs `look: arc`. Only an arc stops short of the whole way round.
- `wordsplace` needs `look: arc`. The words of a ring are in its middle.
- `size` needs `look: ring` or `look: arc`. It sizes the words in a ring or an arc. A bar holds none.
- `weight` needs `look: ring` or `look: arc`. It draws the words in a ring or an arc. A bar holds none.
- `numbertone` needs `look: ring` or `look: arc`. It colours the words in a ring or an arc. A bar holds none.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |
| `words` | plain | no | Shown in the middle of a ring or an arc, such as the value written out. It is also what a screen reader says for the value. |

### mosaic

A picture: a mosaic of square tiles that start a little out of line and settle into exact alignment, once, when it is first drawn. It is filled with the brand's settings, so it takes any brand.

- **Level:** atom
- **Web element:** `<ir-mosaic>`, exported as `IrMosaic`
- **Other names:** `block-mosaic`, `tile-picture`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `registered/mosaic.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the picture shows, for a screen reader. |

### number-field

A field for a number. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535).

- **Level:** atom
- **Web element:** `<ir-number-field>`, exported as `IrNumberField`
- **Other names:** `number-input`, `numeric-stepper-input`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/number-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `labeltone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the field's own label. |
| `labelplace` | any | `above`, `beside`, `inside`, `raised`, `within` | no | Where the field's own label sits. Above is the default. Beside puts it at the field's side, as wide as the brand's --field-label-width so the fields of a form line up, and above it by itself where there is no room for both. Inside draws it as a floating label in the field's box, which lifts onto the border while the field has focus or something in it. Raised keeps it on the border. It needs the label words. Within is inside with the label lifted over the typed words, in the box and not on its border, as a filled or underlined field wants it. |
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | number |  | no |  |
| `min` | number |  | no |  |
| `max` | number |  | no |  |
| `step` | number |  | no |  |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `fieldpadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the two sides inside the field, as a step of the space scale. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `fullwidth` | boolean |  | no | The field takes its whole maxwidth step in a row too, such as a 250px filter beside a button. Without it a field in a row is only as wide as what it holds, and maxwidth is only the most it may be. It still gets narrower where the row does. |
| `look` | any | `outlined`, `filled`, `underlined` | no | This field's own look, in place of the brand's. Outlined has a line all round, filled has the brand's --field-filled-surface and a line under it, underlined has only the line under it. |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `endlook` | any | `ruled`, `column` | no | What stands at the ends of the box is parted from what is typed by a line, as words joined before a field are. Column also stacks what is at the end with lines between, such as two step buttons. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `labeltone` needs `label`. It colours the field's own label, so there must be one.
- `labelplace` needs `label`. There must be words to place.
- `fullwidth` needs `maxwidth`. It says the field takes its whole step, so with no step there is nothing to take. A field with no step already fills a stack.
- `description` cannot go with `labelplace: beside` or `labelplace: inside` or `labelplace: raised` or `labelplace: within`. The description stands between the label and the field, which a label in the box or beside it leaves no room for. Use a field-hint.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Names the field, drawn by the field itself, where labelplace says. Left out, name it with a field-label. |
| `placeholder` | plain | no | A short example of what to type, shown in the empty field in a quieter colour. It is never the field's name: a field-label is. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `description` | plain | no | A line of help between the field's own label and its box, read with the field. Where the label is a field-label, use a field-hint. |

**Slots:** `start`, `end`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: number |

### option

One choice inside a select, a list of suggestions, a listbox or a combobox. In a select or a list of suggestions it is not shown: the block that holds it draws the choice. In a listbox or a combobox it is a row: the words typed so far are drawn heavier, and a chosen one has a tick. A row may hold an icon and a second line. With blocks in content, a row a site draws itself, such as a picture beside two lines: they are only looked at, and the label and description are still what a screen reader says, what is typed is matched against and what a field is given, so say in them what the row shows. Nothing in content can be pressed. A disabled one is still reached and read, cannot be chosen, and says why in the row. A title over a group of them is a text placed first in an option-group: it is not counted as a choice.

- **Level:** atom
- **Web element:** `<ir-option>`, exported as `IrOption`
- **Other names:** `list-option`, `disabled-option`, `two-line-option`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/option.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | yes | What is sent when this choice is picked. |
| `icon` | string (icon) |  | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `hintlook` | any | `words`, `key` | no | How the hint is drawn. Words is quiet words, and key is a keyboard key. The default is words. |
| `ruled` | boolean |  | no | A hairline is drawn above this row when another row comes before it, in a list with the options look. Give it to every row for rules between them. |
| `tracking` | string | `tight`, `normal`, `wide`, `wider` | no | The room between the letters, as a step of the tracking scale. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy the words are. |
| `disabled` | boolean |  | no | The choice cannot be picked. It is still reached with the arrow keys and read, and says why in its reason. In a select, the browser's list shows the reason after the words. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `reason` needs `disabled`. A reason is said only for a disabled choice.
- `icontone` needs `icon`. It colours the icon, so there must be one.
- `hintlook` needs `hint`. It says how the hint is drawn, so there must be one.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the choice says. |
| `description` | plain | no | A second, quieter line under the words. |
| `hint` | plain | no | Short words or a key at the far end of the row, such as a command's shortcut. A browser's own list does not draw it. |
| `reason` | plain | no | Why the choice cannot be picked. Needed with disabled. |

**Slots:** `content`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### option-group

A named group of options, such as buttons or ticks, that a listbox, a menu or a pick-one behaviour can sit on. It lays its options out one under another or side by side, and a screen reader says its name when focus enters it. It is a group until a behaviour tells it otherwise: the behaviour sets its role, and the group never takes it back. It holds no choice of its own and moves no focus.

- **Level:** atom
- **Web element:** `<ir-option-group>`, exported as `IrOptionGroup`
- **Other names:** `choice-group`, `options`, `listbox-base`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/option-group.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `direction` | any | `column`, `row` | no | Whether the options stand one under another (column) or side by side, wrapping when there is no room (row). The default is column. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `ruleabove` | boolean |  | no | A line over the group, in the brand's rule width and line colour, with a little room under it. It parts one group from the one before, so leave it off the first. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The name of the group. A screen reader says it when focus first enters the group. |

**Slots:** `options`

**Children:** `free`: the page may do anything to the children

### outside-link

Goes to an address on another site, or to one this site serves that has no page in the definition, such as a terms page or a sign-out route, or gets a file. It can look like a link or like a button, or be a picture: with an image in its picture slot the picture is the link, named by the picture's alt text, such as a photo that opens its full-size file. For an icon as the whole link, such as a source code mark, write icon and show icon-only, with no picture: the label still names it. A round one is look button with iconframe square, and round set to round where the brand's buttons are not.

- **Level:** atom
- **Web element:** `<ir-outside-link>`, exported as `IrOutsideLink`
- **Other names:** `external-link`, `server-route-link`, `download-link`, `link-button`, `iconalone`, `icon-only-outside-link`, `round-icon-link`, `social-link`
- **Drawn by:** web
- **Control:** `<a>`, made once and kept
- **Defined in:** `definition/atoms/outside-link.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `waiting` | boolean |  | no | Puts it into the waiting state from outside, as while a file is being made or another part saves: a spinner, its width kept, and presses do nothing. A press that runs an action of its own waits by itself, with no setting. |
| `href` | string (address) |  | yes | The address. It must start with https:, http:, mailto:, tel:, / or #. |
| `look` | any | `link`, `button` | no | Drawn as words with a line under them, or like a button. |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `success`, `warning`, `text` | no |  |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `align` | any | `center`, `start` | no | Where words that wrap sit. Start sets them at the start, with the icon beside their first line. Center is the default and draws the link as it always was. |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `outline` | string | `none`, `faint`, `strong`, `tone` | no | The edge drawn round it. |
| `ownlook` | boolean |  | no | Keeps the brand's own button colours on a washed, dark or picture ground, such as a black button on a red card, where the button would otherwise take the ground's words and fill. It draws no ring of the ground's words round itself. The check refuses it where its words cannot be read there (IR528). With the button look. |
| `download` | boolean |  | no | Asks the browser to save the file rather than show it. Browsers only do this for files on the same site. |
| `newwindowmark` | any | `show`, `none` | no | Whether a link that opens a new window draws the brand's new window symbol after its words. A screen reader hears the newwindowlabel words either way. With none, a person who can see is not told, so say it in the words or around the link where that matters. The default is show. |
| `opens` | any | `here`, `new` | no | Where the link opens. Here, the default, is this window. New is a new window or tab: the link carries rel noopener noreferrer, a screen reader hears the newwindowlabel words after its name, and a block that shows icons draws the brand's new window symbol after its words. It needs newwindowlabel. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `tracking` | string | `tight`, `normal`, `wide`, `wider` | no | The room between the letters, as a step of the tracking scale. |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. The words stay as written for a screen reader. |
| `underline` | any | `line`, `hover`, `none` | no | Whether a line stands under the words: always (line, the default), only under a pointer and the keyboard (hover), or never (none). A link that stands alone, such as a card's title or a link of a navigation, may drop its line. Among words on one line, such as beside a text in a row, it keeps it unless its weight is bold or heavy (WCAG 1.4.1, IR197). The button look has no line. |
| `icon` | string (icon) |  | no | An icon drawn beside the label, by name from the brand's icon set. It is hidden from a screen reader, which reads the label. |
| `iconplace` | any | `start`, `end` | no | Which side of the label the icon is drawn on. Start is the default. An arrow at the end turns round in a language read right to left. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `show` | any | `words`, `icon-only` | no | With icon-only only the icon is seen. The words are still required, and a screen reader still reads them, so the link keeps its name. The link stays the brand's tap size. Words is the default. |
| `iconframe` | any | `square`, `padded` | no | With the button look, shows only the icon, in the frame a button's iconframe draws; the label stays as the name a screen reader says. square is at least the tap size each way, so it is a circle where its corners are round. padded is the tap height with room to the sides. Use it for a button that is a shape round an icon, such as a round one in a corner. For an icon with no frame of its own, use show icon-only. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `cover` | boolean |  | no | The link covers the card it sits in, so a press anywhere on the card follows it. Other controls in the card can still be pressed on their own. Give a card one link set to cover at most. |
| `cardhover` | any | `none`, `nudge`, `action` | no | What the link does when the card it sits in is hovered or something in it has focus. With nudge it slides a little toward the reading end, by the brand's nudge. With action its words take the action colour. The move does not run for a person who asked for less motion. The default is none. |
| `current` | boolean |  | no | This link is where the person is, such as a page this site serves that has no page in the definition. It is said as the current page (aria-current) and marked as currentmark says. |
| `currentmark` | any | `bar`, `line`, `fill`, `solid`, `underline`, `beside` | no | How the current link is marked, as on link. Line is the default where current is true. |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `reach` | any | `tap`, `words` | no | How tall the link is. Tap keeps the tap height. Words makes it only as tall as its words, such as a name in a long table whose rows should not grow. Where its line is under 24px, unseen room above and below keeps other targets out of reach, as WCAG 2.2 asks (2.5.8). Tap is the default. |
| `tap` | any | `compact`, `roomy` | no |  |
| `disabled` | boolean |  | no | The link cannot be followed. It is still said as a link, stays in the Tab order and says why, in its reason. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `emphasis` needs `look: button`. Emphasis is how loud a button is, so it is drawn only on the button look.
- `iconplace` needs `icon`. It places an icon, so it needs one.
- `density` needs `look: button`. Density is how tall a control is drawn, so only the button look takes it.
- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall it is drawn.
- `gap` needs `icon` or `opens`. It is the room between the words and the symbol after them, so it needs one.
- `show: icon-only` needs `icon`. With the words hidden and no icon, nothing would be seen.
- `cardhover: action` cannot go with `look: button`. The action colour would paint over the button's own colours.
- `iconframe` needs `icon`. It frames an icon, so it needs one.
- `iconframe` needs `look: button`. The frame is a button's, so only the button look has it.
- `iconframe` cannot go with `show`. The frame already shows the icon alone.
- `iconframe` cannot go with `density`. The frame has a height of its own.
- `round` needs `look: button`. It shapes a button's corners.
- `newwindowmark` needs `opens`. Only a link that opens a new window has the mark.
- `opens: new` needs `newwindowlabel`. A person who cannot see a new window open must be told first, so a link that opens one always has its words.
- `underline: hover` or `underline: none` cannot go with `look: button`. The button look has no line to take off.
- `reach: words` cannot go with `tap`. Both set how large the target is.
- `reach: words` cannot go with `look: button`. A button look keeps its height. Use density to change it.
- `reach: words` cannot go with `show: icon-only`. A symbol alone needs the whole tap size.
- `iconsize` needs `icon`. It sizes an icon, so it needs one.
- `icontone` needs `icon`. It colours an icon, so it needs one.
- `icontone` cannot go with `emphasis: primary` or `emphasis: danger`. A tone is held on the page's surfaces, not on a fill.
- `look: button` cannot go with `tone`, unless `emphasis`. A button takes a tone only with an emphasis that holds it, as on button: secondary, quiet or text.
- `tone` cannot go with `emphasis: primary` or `emphasis: danger` or `emphasis: success` or `emphasis: warning`. A tone is held readable on the page's surfaces, not on a fill, so a filled button keeps its own words.
- `outline` needs `look: button`. Only a button has an edge.
- `ownlook` needs `look: button`. Only a button has colours of its own to keep.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | What the link says. It should say where it goes or what it gets. With show set to icon-only it is not seen, but it is still read out, so it names the link. It may be left out only when the link holds a picture with alt text, which then names it; the check refuses a link with neither (IR223). |
| `newwindowlabel` | plain | no | Read out when it opens a new window. |
| `reason` | plain | no | Why the link is disabled. Read out with it, and shown beside it. |
| `spokenlabel` | plain | no | A fuller name a screen reader says in place of the words shown, such as "Read more about pricing" on a button that shows "Read more". It must hold those words, so a person who speaks to their computer can say what they see. |

**Slots:** `picture`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `press` | nothing |

**Not a copy of**

- [link](#link): link goes to a page of this site, and the check proves the page exists. outside-link goes to an address the check cannot know, so it is kept apart.
- [button](#button): A button starts an action on this page. outside-link goes somewhere, even when it looks like a button.

### overlay

The browser's own modal window, drawn once and kept, with three parts for what it holds: a top, a body and a footer. It does only what the browser does: while open, the page behind it is out of reach, unless modal is false, and Escape closes it. It holds no open state of its own: the overlay stack does. Give it a handle, and it registers into the stack by that handle; the page opens it with { "open": "<handle>" }, and it asks the stack to close itself when the browser closes it, when it is dismissed, or on { "close": "<handle>" }. A second overlay opens on top of it only when marked stacking, such as a confirm. It has no title or close button of its own: put them in its top, or a close button in its corner slot, which stands in the top corner of the screen at the reading end, outside the window, on the scrim so it is always readable, still inside the window for the keyboard, and name it with a label, or with labelledby pointing at the handle of a heading inside it, and describe it with describedby pointing at the words that say more. It may be an alert window, for a question that must be answered, and may put first focus in its body, in its footer or on itself. When it holds more than fits, either the whole window scrolls with its top and footer stuck to its edges, or only its body scrolls, as a region the keyboard reaches; a fade at the end of what scrolls shows there is more, until it is scrolled to the end. A top or footer with nothing in it takes no room. Each part takes the padding step all round, and less where two parts meet. It may send every set of tabs inside back to its first tab each time it opens. It may stand against one side of the screen, come in by a named motion, and be drawn on a step of the surface scale. Its width is a step of the panel scale, its height a step of the panel height scale, its words a step of the size scale, its padding a step of the space scale, its corners a step of the radius scale, its edge one of a few named edges, and the page behind it may be blurred by a step of the blur scale. It moves in and out with the brand's motion, and stays still for a person who asked for less. A site's code opens and closes it by the same handle: overlayStack().open('<handle>') and .close('<handle>').

- **Level:** atom
- **Web element:** `<ir-overlay>`, exported as `IrOverlay`
- **Other names:** `modal-surface`, `top-layer`, `dialog-element`, `overlay-stack`, `non-modal-window`, `sheet-pushes-page-back`
- **Drawn by:** web
- **Control:** `<dialog>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/overlay.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `place` | any | `center`, `top`, `top-start`, `top-end`, `start`, `end`, `bottom-start`, `bottom`, `bottom-end`, `beside` | no | Where a window with no side stands: the middle of the screen, or near its top, the brand's panel margin below the edge, at its own width. An edge or a corner, such as bottom-end, stands it there, the panel margin off each edge it names, start and end following the reading direction. Beside stands beside what opened it, such as a pressed event, and in the middle where there is no room. The default is center. |
| `float` | boolean |  | no | With true an overlay on a side stands off the edge by the brand's panel margin, with every corner rounded. |
| `backdrop` | any | `dim`, `solid`, `none`, `scrim`, `faint`, `deep` | no | What covers the page behind it. Dim is the brand's backdrop, solid its backdrop colour with nothing through it, none leaves the page as it is, and scrim covers it with the brand's scrim wash, whose words read on it whatever is behind. Faint and deep are the dimming at the strength of --dialog-backdrop-cover-faint or --dialog-backdrop-cover-deep, such as a deeper one behind a search window. The page is out of reach unless modal is false. The default is dim. |
| `modal` | boolean |  | no | With false the page behind stays usable: a person reaches it with a pointer, the keyboard and a screen reader, it scrolls, and another window may open. Escape anywhere closes the window, so what it covers can always be seen, and it takes focus back only when it still holds it. Give backdrop none. The default is true. |
| `bare` | boolean |  | no | With true it has no surface, edge or shadow of its own, so only what it holds shows, such as a spinner or a picture with its tools. It needs the scrim backdrop, and what it holds takes the scrim's words colour. |
| `giveway` | boolean |  | no | With true it moves aside while another window is open over it: a side by the brand's --drawer-push, and a centred one by drawing back a little. |
| `drawback` | boolean |  | no | With true, a window on a side that gives way also draws back a little, smaller, as a sheet under another sheet does. A centred one draws back without it. |
| `open` | boolean |  | no | Whether it is shown. The overlay stack sets it, and a page never does (IR147). Changing it to true opens it as the browser's modal window, and changing it to false closes it. |
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `height` | any | `fit`, `half`, `tall`, `full` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `shadow` | any | `none`, `low`, `raised`, `floating`, `top` | no |  |
| `edge` | any | `card`, `line`, `strong`, `none` | no | The edge round it. Card is the brand's card edge and shadow. Line is a thin edge in the brand's line colour. Strong is the card's edge in the brand's strong line colour, with the card's shadow. None draws no edge. The default is card. |
| `edgeside` | any | `all`, `page` | no | Where the edge of an overlay on a side is drawn. All is every side. Page is only the side that faces the page, across from the one it stands on, as a drawer that touches the edge of the screen often has. The default is all. |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `toppaddingend` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room below the window's top, as a step of the space scale. |
| `toppaddinginlineend` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the end of the lines of the window's top, as a step of the space scale. |
| `labelledby` | string |  | no | The id of the heading inside that names it, by that heading's handle: "@handle.title". Give this or a label (IR149). |
| `describedby` | string |  | no | The id of the words inside that describe it, by their handle: "@handle.description". A screen reader says them after its name. Words that are not drawn leave it undescribed. |
| `alert` | boolean |  | no | With true it is an alert window (role alertdialog): a question the person must answer before going on, such as whether to delete something. A screen reader says so as it opens. |
| `firstfocus` | any | `start`, `body`, `footer`, `window` | no | Where focus goes as it opens. Start is the first thing in it, the browser's own way. Body and footer are the first thing to press in that part, such as the first field, or the answer a person is most likely to give. Window is the window itself, so a screen reader starts at its title. The default is start. |
| `selectfirst` | boolean |  | no | With true, when focus goes to a field as it opens, the words already in the field are picked out, so typing takes their place, such as the name in a rename window. The default is false: the words are kept and typing adds to them. |
| `hug` | boolean |  | no | With true it is as wide as what it holds, such as a picture shown full size, and never wider or taller than the screen less the brand's fifth space on each side. |
| `footerbar` | boolean |  | no | With true the footer is a bar of its own: the brand's --footer-surface under a thin line, with the room all round it, as a row of answers at the foot of a window. Without it the footer has the surface of the window. |
| `stacking` | boolean |  | no | Whether it may open on top of another open overlay, such as a confirm on top of an edit dialog. Left out, the overlay stack refuses it while another is open. |
| `scrolling` | any | `dialog`, `body` | no | What scrolls when it holds more than fits. With dialog the whole window scrolls, and its top and footer stick to its top and bottom. With body only the body scrolls: the top and the footer stay where they are, and the body is a region, named as the window is, that a person reaches with the Tab key and scrolls with the arrow keys. Either way a fade at the end of what scrolls, as tall as the brand's --dialog-fade, shows there is more, and goes once it is scrolled to the end. The default is dialog. |
| `resettabs` | boolean |  | no | With true, each time it opens, before it shows, it sends ir-first (a plain event that does not bubble) to every element inside whose role is tablist, so every set of tabs inside goes back to its first tab. Without it, tabs inside keep the tab chosen last. |
| `side` | any | `end`, `start`, `bottom`, `top` | no | Which edge of the screen it stands against, as a drawer or a sheet does. End and start follow the reading direction. On a side it fills the height, as wide as its width step (the brand's --drawer-width when none is named); at the top or the bottom it fills the width and grows as tall as the brand's --sheet-max. Its round step then rounds only the corners that face the page. Left out, it is centred. |
| `motion` | any | `slide`, `spring`, `fade`, `none` | no | How an overlay on a side comes and goes. Slide moves it in from its edge. Spring does the same at the brand's spring pace, going a little past and settling back. Fade lets it appear where it stands. None shows and hides it at once. The times and paces are the brand's motion settings, and nothing moves for a person who asked for less motion. The default is slide. |
| `surface` | any | `page`, `raised`, `overlay`, `inverse` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `place` cannot go with `side`. A side already says where it stands.
- `width: full` cannot go with `place`. An overlay at the full width fills the screen, so it has no place to move to.
- `drawback` needs `giveway`. It draws back as it gives way, so it must give way.
- `drawback` needs `side`. A centred window draws back as it gives way already.
- `selectfirst` cannot go with `firstfocus: window`. Focus on the window itself is in no field.
- `edgeside` needs `side`. Only an overlay on a side has one side that faces the page.
- `edgeside: page` cannot go with `float`. One that floats shows the page all round it.
- `edgeside: page` cannot go with `bare`. A bare window has no edge.
- `edgeside: page` cannot go with `edge: none`. With no edge there is none to place.
- `edgeside: page` cannot go with `width: full`. An overlay at the full width fills the screen, so no side of it faces the page.
- `float` needs `side`. Only an overlay on a side stands against an edge to float off.
- `width: full` cannot go with `float`. An overlay at the full width fills the screen edge to edge.
- `backdrop: none` cannot go with `edge: none`. With nothing behind it dimmed, a window with no edge cannot be told from the page.
- `hug` cannot go with `width`. An overlay as wide as what it holds takes no width step, so the two would fight.
- `width: full` cannot go with `round`. An overlay at the full width fills the whole screen edge to edge, so rounded corners would only cut its corners off the screen.
- `motion` needs `side`. Motion says how an overlay on a side comes in from its edge. A centred overlay comes in with the brand's own dialog motion.
- `side` cannot go with `hug`. An overlay on a side fills that side of the screen, so it cannot also be as wide as what it holds.
- `side: end` or `side: start` cannot go with `height: half` or `height: tall` or `height: full`. An overlay at the start or the end fills the height. Only fit, as tall as what is in it, changes that.
- `width: full` cannot go with `height`, unless `height: fit` with `side: start` or `side: end` or `side: top` or `side: bottom`. An overlay at the full width already fills the whole screen, so a height step has nothing to set. Only fit on a side does: it is as tall as what is in it.
- `modal: false` needs `backdrop: none`. A window that leaves the page usable covers nothing behind it, so it has no backdrop.
- `modal: false` cannot go with `alert`. An alert window must be answered before going on, so it cannot leave the page usable.
- `modal: false` cannot go with `width: full`. A window over the whole screen leaves nothing of the page to use.
- `bare` needs `backdrop: scrim`. With no surface of its own, only the scrim keeps what it holds readable.
- `bare` cannot go with `surface`. A bare window has no surface.
- `bare` cannot go with `edge`. A bare window has no edge.
- `bare` cannot go with `footerbar`. A bare window draws no bar.
- `bare` cannot go with `shadow`. A shadow is round a surface, and a bare window has none.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | The name a screen reader gives the overlay. Leave it out only when labelledby points at a heading inside it. |

**Slots:** `top`, `body`, `footer`, `corner`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `close` | nothing |

### placeholder

A shape that stands in for content still loading.

- **Level:** atom
- **Web element:** `<ir-placeholder>`, exported as `IrPlaceholder`
- **Other names:** `skeleton`, `shimmer`
- **Drawn by:** web
- **Control:** `<div>`, made once and kept
- **Defined in:** `definition/atoms/placeholder.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `shape` | any | `line`, `block`, `circle`, `row`, `cover` | no | The shape: a line of words, a block, a circle, a row as tall as the brand's placeholder height, so a page does not move when its rows arrive, or cover, as large as what it lies over in a layer. The default is line. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `motion` | any | `pulse`, `sweep`, `still` | no | How it shows that something is coming: it fades in and out, the default, a shine sweeps over it, or it stands still. It always stands still for a person who asked for less motion. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `boxheight` cannot go with `shape: circle`. A circle is as tall as it is wide. Name its size with boxwidth.
- `round` cannot go with `shape: circle`. A circle is round.
- `boxheight` cannot go with `shape: cover`. A cover is as tall as what it lies over.

### plot

A chart: figures drawn as bars, lines, areas and points on one or two axes, as the slices of a whole, round a centre, as a funnel, a pyramid or tiles, as a grid of cells, as shapes on a map or as flows between places. The figures come from the page's content or an answer as rows, and each series names the field it draws. A screen reader gets a table of the same figures. The arrow keys and a pointer give each row's figures. Series differ by pattern, dashes and shape as well as by colour.

- **Level:** atom
- **Web element:** `<ir-plot>`, exported as `IrPlot`
- **Other names:** `chart`, `graph`, `bar-chart`, `line-chart`, `area-chart`, `scatter-chart`, `bubble-chart`, `pie-chart`, `donut-chart`, `sparkline`, `heatmap`, `candlestick-chart`, `range-bar`, `bullet-chart`, `reference-line`, `radar-chart`, `treemap`, `heat-map`, `radial-bar-chart`, `funnel-chart`, `pyramid-chart`, `waffle-chart`, `map`, `geo-chart`, `sankey-chart`, `matrix-chart`, `sunburst-chart`, `bar-list`
- **Drawn by:** web
- **Can be dragged to:** move along the rows of a zoomed plot. Without dragging: `zoom`
- **Control:** `<div>`, made once and kept
- **Defined in:** `definition/atoms/plot.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `rows` | list of map of any |  | yes | The figures, one object for each place along the plot, such as a month. Bind it to the page's content or an answer. |
| `x` | string |  | no | The field in each row that names it, such as month. |
| `series` | list of { value: string, kind?: any, fill?: any, stack?: string, axis?: any, from?: string, size?: string, curve?: any, dots?: boolean, gradient?: boolean, dash?: any, thin?: boolean, fall?: any, fallfill?: any, narrow?: boolean } |  | yes | What is drawn, at most eight. The words for series 1 are nameone, and so on. |
| `lines` | list of { at: number, axis?: any, tone?: any, dash?: any, strong?: boolean, place?: any } |  | no | Reference lines, at most four, such as a target. The words for the first are lineone. |
| `look` | any | `axes`, `pie`, `donut`, `cells`, `radar`, `radial`, `funnel`, `pyramid`, `tree`, `waffle`, `map`, `flows`, `sunburst` | no | Marks on axes, the default. A pie or a donut shows each row's share of the first series. Cells are a grid with a line for each series. Radar draws a polygon for each series round a centre, and radial bars round a centre, or rings with across. A funnel, a pyramid, a tree of tiles and a waffle of a hundred squares show the rows of the first series. A map fills each row's shape by its figure. Flows draw a band from each row's source to its target. A sunburst draws a ring for each level of nested rows. |
| `across` | boolean |  | no | The rows run down the plot and the figures across it, for long names. |
| `bare` | boolean |  | no | No axes, labels or key: a small line of figures beside words, such as a trend. |
| `xkind` | any | `words`, `number`, `date`, `month` | no | What the field x holds: words, the default, a number placed where it falls, a day or a month. |
| `kind` | any | `number`, `money`, `percent` | no |  |
| `currency` | string |  | no | The three-letter code of the currency, such as EUR, for money. |
| `endkind` | any | `number`, `money`, `percent` | no |  |
| `endcurrency` | string |  | no | The currency of the end axis. |
| `min` | number |  | no | The lowest the axes go. Left out, it follows the figures. |
| `max` | number |  | no | The highest the axes go. |
| `minheight` | any | `short`, `regular`, `tall` | no |  |
| `xmin` | number |  | no | The lowest figure of a number axis along the rows. |
| `xmax` | number |  | no | The highest figure of a number axis along the rows. |
| `scale` | any | `even`, `log` | no | How the start axis is divided. A log axis goes by tens and holds only figures above nought. |
| `endscale` | any | `even`, `log` | no | How the end axis is divided. |
| `barwidth` | any | `thin`, `regular`, `wide` | no | How much of a row's room its bars take. |
| `barfill` | any | `solid`, `soft` | no | With soft, plain bars that lie across are a light tint with a line round them. Each row's name is written where it starts and its figure where it ends, as in a list. |
| `rowheight` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | How tall each row of a plot drawn in rows is, as a step of the space scale. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `grid` | any | `value`, `rows`, `both`, `none` | no | The lines behind the marks: at the figures, the default, at the rows, both or none. |
| `axes` | any | `both`, `x`, `y`, `none` | no | Which axes are written: along the bottom, up the side, both or neither. |
| `turnlabels` | boolean |  | no | Turns the labels along the bottom on their side. |
| `values` | any | `figure`, `name`, `both` | no | Writes each figure, its name or both on the marks, where there is room. |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `columntop` | string |  | no | The field in each row that says what is written over its column of cells: words, or true for the row's own name, such as the first day of each month. The names under the columns are then left out. |
| `valueplace` | any | `inside`, `outside` | no | A pie or donut writes on its slices, or outside them with a line to each. On plain bars, inside writes each row's name and figure in its bar. On upright bars they are written only where they fit, level or on their side, and a bar too small keeps them outside. |
| `shown` | list of string |  | no | The value fields of the series to draw, such as the ones a person chose. Left out, all of them. Each keeps its name, colour and pattern. |
| `keyplace` | any | `below`, `above` | no | Where the key stands. Below, unless said. |
| `keyalign` | any | `start`, `center`, `end` | no | Which side the key stands to. |
| `nokey` | boolean |  | no | Leaves out the key of a grid of cells, whose lines are named beside them, or of a plot on axes with one series. With more series there the key stays. |
| `note` | any | `line`, `list` | no | The note says a row in one line, or with a line for each series. |
| `follow` | boolean |  | no | The note also follows the pointer within a row: up and down, or along when the plot lies across. |
| `zoom` | boolean |  | no | A person can narrow and move what is shown, by the buttons in the slots, the keys, a pinch or a drag. |
| `cellsize` | any | `fit`, `small`, `regular`, `large` | no | How large a cell is. Fit, the default, fills the room. With a set size and no minheight, the plot is only as tall as its grid. |
| `cellgap` | any | `none`, `small`, `regular` | no | The room between cells. |
| `shade` | any | `size`, `tint`, `bands` | no | A larger figure is a larger and fuller cell. With tint, a fuller cell of the same size with its figure written in it. With bands, a cell of the same size with the pattern and strength of its band, which the key says. Every line of the grid then takes the first series' colour. |
| `shape` | string |  | no | The field in each row that holds its GeoJSON geometry or feature, for a map. |
| `projection` | any | `flat`, `mercator` | no | How a map lays the round earth flat. |
| `source` | string |  | no | The field in each row that names where its flow starts. |
| `target` | string |  | no | The field in each row that names where its flow ends. |
| `tracking` | string | `tight`, `normal`, `wide`, `wider` | no | The room between the letters, as a step of the tracking scale. |
| `iconsize` | string | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no | How large each mark in the key is. The default is the size of the key's words. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `within` | string |  | no | The field in each row that holds the rows under it, for a sunburst. A row stands for their sum, or for its own figure when that is more. |
| `axisline` | boolean |  | no | A line up the side and along the bottom, with a tick at each figure and each label. |
| `griddash` | boolean |  | no | The lines behind the marks are dashed. |
| `flush` | boolean |  | no | The first and the last row stand on the ends of the axis, as a line over time does. A plot with bars keeps a place for each row. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `barfill` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `rowheight` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `lines` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `endkind` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `xmin` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `xmax` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `grid` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `axes` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `scale` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `endscale` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `barwidth` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `xtitle` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `ytitle` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `bare` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `zoom` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: flows` or `look: sunburst`. Only rows along an axis, and a map, can be zoomed.
- `across` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `min` cannot go with `look: pie` or `look: donut` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `max` cannot go with `look: pie` or `look: donut` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `zoom` cannot go with `bare`. A bare plot has no room for buttons or a note of what is shown.
- `xmin` needs `xkind: number`. Only a number axis has ends to set.
- `xmax` needs `xkind: number`. Only a number axis has ends to set.
- `nokey` cannot go with `look: pie` or `look: donut` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. Only a grid and a plot on axes can do without their key.
- `barfill: soft` needs `across`. Only bars that lie across are read as a list.
- `barfill: soft` needs `valueplace: inside`. A light bar is read by the words written in it.
- `rowheight` needs `across`. Only a plot that lies across has rows one under the other.
- `rowheight` cannot go with `minheight`. Each says how tall the plot is.
- `cellsize` needs `look: cells`. Only a grid has cells.
- `cellgap` needs `look: cells`. Only a grid has cells.
- `shade` needs `look: cells`. Only a grid has cells.
- `shade: tint` needs `values`. A tint alone is colour alone, so each figure is written in its cell.
- `shade: tint` cannot go with `cellsize: small`. A small cell has no room for its figure.
- `valueplace` needs `values`. It places what is written.
- `thickness` needs `look: donut` or `look: radial`. Only a ring has a thickness. Radial bars are rings with across.
- `columntop` needs `look: cells`. Only a grid has columns to write over.
- `look: map` needs `shape`. A map draws the shapes of its rows.
- `shape` needs `look: map`. Only a map draws shapes.
- `projection` needs `look: map`. Only a map is projected.
- `look: flows` needs `source`. A flow goes from a source to a target.
- `look: flows` needs `target`. A flow goes from a source to a target.
- `source` needs `look: flows`. Only flows have places.
- `target` needs `look: flows`. Only flows have places.
- `look: sunburst` needs `within`. A sunburst draws the rows under each row.
- `within` needs `look: sunburst`. Only a sunburst draws nested rows.
- `middle` needs `look: donut`. Only a donut has a hole to put words in.
- `currency` needs `kind: money`. A currency is only written for money.
- `endcurrency` needs `endkind: money`. A currency is only written for money.
- `axisline` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `griddash` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.
- `flush` cannot go with `look: pie` or `look: donut` or `look: cells` or `look: radar` or `look: radial` or `look: funnel` or `look: pyramid` or `look: tree` or `look: waffle` or `look: map` or `look: flows` or `look: sunburst`. It is about axes, and this look has none.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the chart shows, such as "Sales by month". It names the drawing and the table. Required. |
| `nameone` | plain | no | What series 1 is called, in the key, the note and the table. |
| `nametwo` | plain | no | What series 2 is called, in the key, the note and the table. |
| `namethree` | plain | no | What series 3 is called, in the key, the note and the table. |
| `namefour` | plain | no | What series 4 is called, in the key, the note and the table. |
| `namefive` | plain | no | What series 5 is called, in the key, the note and the table. |
| `namesix` | plain | no | What series 6 is called, in the key, the note and the table. |
| `nameseven` | plain | no | What series 7 is called, in the key, the note and the table. |
| `nameeight` | plain | no | What series 8 is called, in the key, the note and the table. |
| `lineone` | plain | no | What reference line 1 is called. |
| `linetwo` | plain | no | What reference line 2 is called. |
| `linethree` | plain | no | What reference line 3 is called. |
| `linefour` | plain | no | What reference line 4 is called. |
| `xname` | plain | no | Heads the column of the rows' names in the table, such as "Month". Left out, the label does. |
| `middle` | plain | no | Shown in the hole of a donut, such as the total. |
| `xtitle` | plain | no | Names the axis along the bottom, on the drawing. |
| `ytitle` | plain | no | Names the axis up the side, above it. |

**Slots:** `zoomin`, `zoomout`, `earlier`, `later`

**Children:** `free`: the page may do anything to the children

### progress

How far along a task is, as a bar, a ring or an arc. How thick its line is comes from a thickness step, or the brand setting --meter-height.

- **Level:** atom
- **Web element:** `<ir-progress>`, exported as `IrProgress`
- **Other names:** `progress-bar`, `progress-height`, `thin-progress-bar`, `linear-progress`, `progress-ring`, `circular-progress`
- **Drawn by:** web
- **Control:** `<progress>`, made once and kept
- **Defined in:** `definition/atoms/progress.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `shownames` | boolean |  | no | On a bar with sections, writes each part's name inside it. A name too long for its part is cut, and a screen reader still hears it whole. |
| `value` | number |  | no | How far it has got. Leave it out when that is not known. |
| `max` | number |  | no | The value that means finished. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `look` | any | `bar`, `ring`, `arc` | no | A straight bar, the default, a whole ring, or an arc over the top. The line's thickness is a thickness step, or the brand setting --meter-height. |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `thickness` | any | `hairline`, `thin`, `regular`, `thick`, `heavy` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `track` | any | `line`, `pale`, `none` | no | What is under the value. The brand's line colour, the default, a pale share of the value's own colour, or nothing. |
| `finish` | any | `flat`, `stripes`, `flowing`, `gloss`, `shine` | no | How a bar's fill is drawn. Flat, the default, diagonal stripes, stripes that move, a still gloss, or a shine that sweeps along it. Nothing moves for a person who asked for less motion, or once the bar is full. |
| `upright` | boolean |  | no | The bar stands upright and fills from the bottom. It is as tall as the boxheight step, or the thumbnail's width. |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `sections` | list of { value: number, fill?: any, ring?: number, name?: string } |  | no | Parts of a ring, an arc or a bar, each in its own colour. A ring and an arc take up to four rings, one inside another, and the value, when there is one, is a mark across the outer ring. A bar draws its parts in a row. Say in words beside it which colour is which, such as a list, since a colour alone says nothing. |
| `sweep` | any | `half`, `wide`, `three-quarters` | no | How far round an arc goes, the same each side of the top: a half circle, the default, 220 degrees or 270. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `numbertone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `wordsplace` | any | `foot`, `middle` | no | Where the words sit in an arc: at its foot, the default, or in its middle. |
| `turning` | boolean |  | no | The ring or arc turns while the work goes on, with its value and its words still shown. It stops when the value is full, and stands still for a person who asked for less motion. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `width` cannot go with `upright`. An upright bar is as tall as "boxheight" says and as wide as its line, so a width step would set nothing.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |
| `valuewords` | plain | no | What a screen reader says for the value, with {value} and {max} where the figures go, such as "{value} of {max} files". |
| `words` | plain | no | Shown in the middle of a ring or an arc, such as the value written out. It is also what a screen reader says for the value. |

### qr-code

A QR code drawn from a value, such as an address for a phone to open. Put a link to the same address beside it, for a person who cannot scan it. Its dark and light are the brand settings --qr-ink and --qr-paper, or a tone for each. For a picture in its middle, use the marked-code recipe.

- **Level:** atom
- **Web element:** `<ir-qr-code>`, exported as `IrQrCode`
- **Other names:** `qr`, `qrcode`, `matrix-code`, `scan-code`
- **Drawn by:** web
- **Control:** `<svg>`, made once and kept
- **Defined in:** `definition/atoms/qr-code.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | yes | What the code holds, such as an address. Up to about 2,300 bytes. |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `correction` | any | `low`, `medium`, `quarter`, `high` | no | How much of the code may be covered or lost and still read: about 7, 15, 25 or 30 in 100. Medium is the default. A picture in the middle needs high. |
| `tone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the squares. The check holds it readable on the ground. |
| `ground` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour behind the squares. |
| `faded` | boolean |  | no | Drawn faint and passed over by a screen reader, to stand behind words that say the code is loading, used or out of date. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the code is for, such as "Code that opens the ticket". A screen reader hears it. |

### quote

A quotation, with its source.

- **Level:** atom
- **Web element:** `<ir-quote>`, exported as `IrQuote`
- **Other names:** `blockquote`
- **Drawn by:** web
- **Control:** `<figure>`, made once and kept
- **Defined in:** `definition/atoms/quote.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `edge` | any | `action`, `line`, `none` | no | The rule down the start side. Action, the default, is in the action colour. Line is in the brand's quiet line colour. None takes it off, such as in a panel that marks the quotation itself. |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `align` | any | `start`, `center`, `end` | no |  |
| `clamp` | any | `1`, `2`, `3`, `4`, `5`, `6` | no |  |
| `truncate` | boolean |  | no | Cuts the words at one line, with an ellipsis. The same as clamp 1. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The words quoted. |
| `source` | plain | no | Who said it, or where it is from. |

### radio

One choice out of a few. Radios with the same name work as a set. With look card it is a card to pick, such as a theme with a small picture of it above its name. With tone its chosen circle is in that colour (a card draws no circle). With look chip it is a round filled chip, with look swatch a bare swatch, and with markicon a symbol such as a star.

- **Level:** atom
- **Web element:** `<ir-radio>`, exported as `IrRadio`
- **Other names:** `radio-button`, `radio-card`, `choice-card`, `picture-radio`, `theme-picker`, `rating`, `stars`, `swatch-picker`, `segmented-choice`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/radio.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `required` | boolean |  | no | One radio of its set must be chosen before the form is sent. For a whole set, say it once on a field-group around them. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | yes | What is sent when this one is chosen. |
| `checked` | boolean |  | no | Whether it starts chosen. |
| `field` | string |  | no | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |
| `controlsize` | any | `small`, `large` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `icon` | string (icon) |  | no | An icon before the words of the label, by name from the brand's icon set, such as a phone beside "Text message". It is hidden from a screen reader, which reads the words. |
| `look` | any | `none`, `card`, `chip`, `swatch`, `outline` | no | With card the radio is a card: what is in content sits above the label, the dot is not drawn unless controlplace says where it goes, and the chosen card has a thicker edge in the picking colour and heavier words, so it does not rest on colour. With chip it is a round chip, filled and ticked when chosen. With swatch only what is in content shows, or with nothing there a disc in its tone, and the chosen one has a ring and a tick; its label is read and not drawn. With outline it is a clear circle with a ringed dot, drawn from the brand's settings. It is still a radio, read out and moved with the arrow keys. padding is the room inside a card, never less than its chosen edge takes; left out, step 3. The default is none. |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `drawn` | boolean |  | no | Draws the box from the brand's settings (its line, surface, action colour and corner radius) instead of the browser's own box. The default is the browser's. |
| `controlplace` | any | `start`, `end`, `top`, `bottom` | no | Where the circle sits: before the words, at the end of the line, above them or below them. On a card, saying it draws the circle there and the whole card still presses it. The default is start. |
| `labelunseen` | boolean |  | no | The label is read aloud and not drawn. It still names the radio, and the radio keeps its tap size. |
| `chosenfill` | boolean |  | no | With look card, the chosen card is filled in the brand's chosen surface, with its words in the chosen words colour, on top of the thicker edge. |
| `markicon` | string (icon) |  | no | A symbol drawn in place of the box, by name from the brand's icon set: empty while off and its filled form, the name with -filled, while on, so the set must hold both. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `upto` | boolean |  | no | With markicon, in a set side by side in one row: every symbol up to the chosen one is filled, as a star rating is, and under a mouse every symbol up to the one pointed at. Each is still one radio of the set, with its own words. |
| `clears` | boolean |  | no | With upto, a press or Space on the chosen symbol lets it go, so a rating can go back to none. change then says an empty value. Left out, as in any set of radios, one that is chosen stays chosen until another is. |
| `emptytone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the ring of a radio that is not chosen. |
| `markpart` | any | `first`, `second` | no | With markicon, draws only that half of the symbol, so two radios side by side with no gap make one symbol with half steps. Each half is at least 24px wide. |
| `wordstone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `chosenlook` | any | `fill`, `outline` | no | With look chip and a chosentone, how a chosen chip is drawn: filled in the tone, the default, or outlined, its edge and words in the tone and no fill. |
| `chosenwash` | string | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no | The fill it takes while chosen. |
| `variant` | any | `shadcn.labelled` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `chosenlook` needs `chosentone`. It says how the tone is drawn.
- `chosenlook` needs `look: chip`. Only a chip is outlined.
- `chosenwash` needs `look: chip`. It fills a chosen chip.
- `chosenwash` cannot go with `chosentone`. Both fill the chosen chip.
- `controlsize` cannot go with `tap`. Both set how large the control is.
- `controlsize` cannot go with `size`. Both set the size of the words.
- `look: card` cannot go with `drawn`. A card draws its own dot or none, so there is no box to draw.
- `padding` needs `look: card`. The padding is the room inside a card, and only a radio drawn as a card has one.
- `chosenfill` needs `look: card`. It fills the chosen card.
- `upto` needs `markicon`. It fills symbols.
- `clears` needs `upto`. None is a value of a rating. In any other set a choice is let go by choosing another.
- `clears` cannot go with `required`. A rating that must be given cannot be taken back.
- `emptytone` needs `markicon`. It colours the empty symbol, as tone does the filled one.
- `markpart` needs `markicon`. It draws half of a symbol.
- `iconsize` needs `markicon`. It sizes the symbol in place of the box.
- `markicon` cannot go with `drawn`. The symbol stands where the box would.
- `description` cannot go with `labelunseen`. Words that are not drawn have no second line.
- `chosentone` needs `look`. It colours the chosen chip or the filled card.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `spokenlabel` | plain | no | A fuller name a screen reader says in place of the words shown, such as "Read more about pricing" on a button that shows "Read more". It must hold those words, so a person who speaks to their computer can say what they see. |
| `description` | plain | no | A second line under the words, such as what a plan holds. It is read after the name, as the control's description. |
| `label` | plain | yes | Names the choice. Pressing the words chooses it too. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Slots:** `content`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### ratio-box

Keeps a fixed shape, such as 16 by 9.

- **Level:** atom
- **Web element:** `<ir-ratio-box>`, exported as `IrRatioBox`
- **Other names:** `aspect-ratio`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/ratio-box.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `cap` | any | `none`, `screen` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### region

A named part of a page: header, navigation, main, side, footer, search, or a section of its own, such as a panel of filters. With look bar, its links are a header's, the current one with a line under it in the action colour. With look side, its links are rows of a side navigation, the current one with a fill, its words and a mark down its start side, each a brand setting (--nav-current-surface, -text, -mark; in a dark side bar --inverse-nav-current-surface and -mark). A link with no tone takes --side-link-text at rest, and --inverse-side-link-text in a dark side bar. The room inside a row is --side-item-room at its sides and --side-item-room-block above and below, and between its icon and words --side-item-gap. A side bar or a drawer of links uses it. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline.

- **Level:** atom
- **Web element:** `<ir-region>`, exported as `IrRegion`
- **Other names:** `sidebar-nav-links`, `current-nav-item`, `active-link`, `header-links`, `line-under-current-page`, `landmark`, `section`
- **Drawn by:** web
- **Control:** `<main>`, made once and kept; made again when `kind` changes
- **Defined in:** `definition/atoms/region.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `kind` | any | `header`, `navigation`, `main`, `side`, `footer`, `search`, `section` | yes |  |
| `anchor` | string |  | no | A name a skip-link can jump to. |
| `look` | any | `none`, `bar`, `side` | no | A look for the blocks placed in it, from a closed list (0055). With bar, links are quiet pills in one line that grows to fill the line, the page being shown marked by a bar under it, and a divider among them splits them into groups. Narrower than the 2xl container size, the region takes a line of its own and its links are full rows, the page being shown marked down the start edge. With side, as a navigation down the side of a page draws them: headings small and quiet, links full rows, the page being shown filled with the highlight surface, semibold and marked down its start edge. Every value is a brand setting. The default is none. |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingstart` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingend` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `currentmark` | any | `bar` | no | With bar, the current link of the side look is marked by a straight bar standing beside its row, apart from it, in place of the mark down the row's own edge. It takes --nav-current-mark. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `kind: section` needs `label`. A section with no name is no landmark, so a screen reader cannot list it or jump to it.
- `currentmark` needs `look: side`. Only the side look marks the current link down its start side.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | What a screen reader calls the region. Give it when a page has two of the same kind. A section needs it. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### rich-text

Paragraphs, headings, lists, quotations, code, rules, tables and pictures, with bold, emphasis, links, marks and line breaks, drawn from structured content, never from markup. It is also how a link sits among words, such as a line agreeing to terms: one paragraph whose parts carry the links, so each language puts them in its own order, and in a stack with align center it is centred. Its pictures may share one look: a backing, room round them, a corner and an edge. With tone every word takes one step of the brand's tones, such as muted for a note, and a link in it keeps its line, so it still reads as a link.

- **Level:** atom
- **Web element:** `<ir-rich-text>`, exported as `IrRichText`
- **Other names:** `rich-text-field`, `formatted-text`, `prose`, `link-among-words`, `inline-link`, `terms-and-privacy`, `muted-rich-text`, `note-with-link`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/rich-text.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `value` | list of { parts?: list of object, heading?: any, item?: any, depth?: any, image?: string, quote?: boolean, align?: any, code?: string, language?: any, rule?: boolean, table?: object, leftOut?: string } |  | yes | The blocks. A block with only parts is a paragraph. `heading` (2 to 6) makes it a heading. `item` makes it an item of a bulleted or numbered list, and `depth` (1 to 3) puts it in a list inside the item before. A part with a `link` may take `opens`: `new` opens it in a new window, and needs the `newwindowlabel` words. `image` names a registered image. `leftOut` says, in plain words, what the source had that rich-text does not draw. A part may also be underline, strike (needs the strucklabel words), code, key, sub, sup or mark (with a wash step), and take a tone step. A block with `align` is set to `center`, `end` or `justify`. `quote` makes a paragraph of a quotation, `code` holds lines of code with their `language`, `rule` is a line, and `table` has a `caption`, a `head` and `rows` of cells, each a list of parts. |
| `picturebacking` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `picturepadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `pictureround` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `pictureedge` | boolean |  | no | Draws the brand's thin rule round each picture, so a picture reads as a panel of its own. Off when left out. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `newwindowlabel` | plain | no | Read out after a link that opens a new window. A link with opens set to new and no words opens here. |
| `strucklabel` | plain | no | What a screen reader hears before struck words, such as 'Removed'. |

**Not a copy of**

- [text](#text): text is one line or paragraph of plain words from a text slot. rich-text is many paragraphs whose words carry their own bold, emphasis and links, and comes from content.

### rich-text-editor

A box for formatted text: paragraphs, headings, lists, quotations and code, with bold, emphasis, links and other marks. Its value is the structured value rich-text draws, never markup, and pasted or dropped content is taken as plain text. Put buttons with the format-text behaviour in a toolbar above it.

- **Level:** atom
- **Web element:** `<ir-rich-text-editor>`, exported as `IrRichTextEditor`
- **Other names:** `wysiwyg`, `text-editor`, `formatted-text-input`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/rich-text-editor.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | list of { parts?: list of object, heading?: any, item?: any, depth?: any, image?: string, quote?: boolean, align?: any, code?: string, language?: any, rule?: boolean, table?: object, leftOut?: string } |  | no | The document, in the shape rich-text takes. The page sets it from change. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `readonly` | boolean |  | no | The words are read and selected, not changed. |
| `disabled` | boolean |  | no | The box cannot be used. It stays in the Tab order and says why, in its reason. |
| `required` | boolean |  | no | Says to a screen reader that something must be written. |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `labelunseen` | boolean |  | no | The label is read by a screen reader and not drawn. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `disabled` needs `reason`. A box that cannot be used says why.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the box. |
| `placeholder` | plain | no | A short example shown in the empty box. It is not its name. |
| `reason` | plain | no | Why the box is disabled. |
| `invalid` | plain | no | What is wrong. With words the box is drawn as wrong and they show under it; empty or left out, it is not. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: list of { parts?: list of object, heading?: any, item?: any, depth?: any, image?: string, picture?: object, quote?: boolean, align?: any, code?: string, language?: any, rule?: boolean, table?: object, leftOut?: string } |

**Not a copy of**

- [text-area](#text-area): text-area holds plain words. This holds words with structure and marks.
- [rich-text](#rich-text): rich-text draws a document. This is where a person writes one.

### row

Places blocks side by side when there is room, and stacks them when there is not. A row on a wide screen that is a stack on a phone is narrow stack: below 24rem of its own width each item takes a full line. With overlap small pictures sit partly over each other, such as the people on a task. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline.

- **Level:** atom
- **Web element:** `<ir-row>`, exported as `IrRow`
- **Other names:** `hstack`, `truncate-beside-icon`, `one-line-ellipsis-row`, `inline`, `avatar-group`, `avatar-stack`, `overlapping-pictures`, `facepile`, `divider-with-words`, `labelled-divider`, `or-divider`, `or-continue-with`, `stack-on-phone`, `stack-when-narrow`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `react` | any | `none`, `ring` | no | With ring, a focus ring is drawn round the whole box while something in it has focus, such as a field made of several parts. Each control keeps its own ring. The default is none. |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `upright` | boolean |  | no | With a tabs look or segments, the items stand one under another, the chosen one marked at its start side, and a screen reader is told the set is vertical. With look joined, what is in the row is joined in a column, such as square buttons fixed to a corner of the screen. With tabs, the up and down arrows then move between them. |
| `equal` | boolean |  | no | Gives every item the same width, whatever its words, such as tabs, segments or steps that share a row. |
| `raised` | boolean |  | no | With look segments, the segments sit on a muted track and the chosen one is raised off it. |
| `direction` | any | `along`, `down`, or one per screen such as `"down lg:along"` | no | Which way the items run: along the line, or down it, one under another. It may change by screen size, such as "down md:along". The written order is kept, so it is read and tabbed through as it is seen. Left out, along. |
| `spread` | any | `start`, `center`, `end`, `apart`, `around`, `evenly`, or one per screen such as `"center lg:start"` | no | Where the items sit along the row and how the room left over is shared: at the start, in the centre or at the end, or spread apart (the first and last at the edges), around (equal room round each item) or evenly (equal room between each item and the edges). The default is start. It fights grow, because a growing item takes the room spread would share out. |
| `align` | any | `start`, `center`, `end`, `baseline`, `stretch`, or one per screen such as `"center lg:start"` | no | How the items line up across the row: by their tops, their middles, their bottoms, the first line of their words, or stretched to the tallest. Left out, a row with grow set to first lines up by the bottoms (a field beside its button) and any other row by the middles. |
| `grow` | any | `none`, `first`, `second`, `third`, `last`, `ends`, `all` | no | Which one item takes the room the others leave, such as a field beside its button (first) or a divider after a title (second or last). With ends the first and the last item share it, so a few words sit between two dividers, as "or continue with" does; give that row narrow keep. With all, every item keeps its own width and takes an equal share of the room left over, such as buttons that fill a row without being made equal. The default is none. |
| `narrow` | any | `stack`, `wrap`, `keep` | no | What the row does when it is narrow. With stack every item takes a full line. With wrap items keep their own width and share lines. With keep they stay on one line however narrow, and the growing item shrinks to fit, so a text with truncate in it is cut on that line, as the words beside a message's symbol do. Left out, a row with grow set to first stacks and any other row wraps. |
| `push` | any | `none`, `last-end` | no | With last-end the last item sits at the end of the line it is on, such as a close button after a few words. No empty block is needed to push it, so nothing takes a line of its own when the row wraps. The default is none. |
| `shown` | any | `always`, `hover` | no | With hover it is unseen until a mouse is over what holds it, or focus is in it, such as the actions in the corner of a block of code. It is still read and still in the tab order, and where there is no pointer to hover with it is always seen. Left out, always. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `itempadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room above and below each part, as a step of the space scale. |
| `overlap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `fit` | boolean |  | no | Makes the row as wide as what it holds, for a group inside another row, such as a bar's actions. It is then no size container, so nothing inside it measures it. Left out, the row takes the width its parent gives it and is a size container, except in a box as wide as what it holds, such as a card in a row or a bar, or a box in a centred stack, where it is not one, so its words are not squeezed. |
| `look` | any | `none`, `brand`, `segments`, `tabs`, `pills`, `track`, `cards`, `outline`, `bar`, `joined`, `field`, `steps` | no | A look for the blocks placed in it, from a closed list (0055). With brand it holds a site's name and mark: the words in the heading face, semibold, and a link in it not underlined. With segments it holds radios drawn as joined segments, one line as wide as what it holds, the picked one with a thick inside edge and heavier words so it does not rest on colour; a button placed in it is joined as a toggle button is, anything else is not shown, and the row's own layout settings do nothing. With tabs, pills, cards or outline it is the row of a set of tabs (with select-one): its buttons are quiet tabs, muted until hovered, and the chosen one is darker and semibold, so it never rests on colour; tabs sits them on a thin rule and marks the chosen one with a bar in the action colour, pills fills the chosen one with the highlight surface; track sits all the tabs in one muted rounded track and lifts the chosen one onto the surface; cards stands each tab as a card on a thin rule, the chosen one edged on three sides and open below; outline gives each tab an edge of its own, the chosen one thicker and in the action colour. With steps its buttons are drawn as the steps of a task, a number in a ring over each one's words and a line to the next, the chosen one's ring filled and a done one's a check, so tabs that may be switched off until reached keep that picture. With bar it is a bar of menus side by side, as an editor's File and Edit, held in one edge in the line colour, the button of each menu drawn at the bar's own height, room and corners. With a tabs look, overflow, numbers, tabpadding, numbergap and numbertone shape the row, and its other layout settings do nothing. With joined, what is in it is one line with no room between, the edges shared and the corners square where two meet, such as a field and its button, words before a field, or a group of buttons; the outer corners are each part's own. Every value is a brand setting. With field it is one field's box: a field's edge and surface round its parts, such as a button that opens a list beside a clear button and a busy mark. The first part takes the room, the buttons inside have no edge of their own, and the edge turns to the danger colour while a part inside is not valid. The default is none. |
| `tabweight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy the words of a tab are. |
| `chosenweight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy the words of the chosen tab are. |
| `barthickness` | string | `hairline`, `thin`, `regular`, `thick`, `heavy` | no | How thick the bar under the chosen tab is. |
| `railthickness` | string | `none`, `hairline`, `thin`, `regular`, `thick`, `heavy` | no | How thick the rule the tabs sit on is. None draws no rule. |
| `overflow` | any | `wrap`, `scroll` | no | With a tabs look, what the row does when its tabs do not fit on one line, as on a phone. Wrap puts them on a second line. Scroll keeps them on one line that scrolls sideways, and select-one brings the chosen tab into view. The default is wrap. |
| `numbers` | boolean |  | no | With a tabs look, each tab shows its place, 01, 02, 03, before its words, in the muted colour or the numbertone step. The number is part of the tab's name, so a screen reader says what is shown. |
| `tabpadding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `numbergap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `numbertone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `gapinline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `gapblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingstart` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingend` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `dividers` | any | `solid`, `dashed`, `dotted` | no | Draws a short line between every two items, such as between links. A screen reader skips the lines. Only with look none or joined. |
| `markerfill` | any | `chosen`, `surface` | no | With look segments, what fills the chosen segment: the brand's chosen surface, which is the default, or the page's surface, as a marker lifted off a raised track. |
| `bartone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `barside` | any | `start`, `end` | no | With look tabs, the side of the chosen tab its bar and the rail stand on. Above or below a row of tabs, where end, below, is the default. At the reading start or end of an upright set, where start is the default. |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `disabled` | boolean |  | no | Every control in the row cannot be used, such as a whole toggle group. Each stays in the Tab order and the row says why once, in its reason. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `itempadding` needs `look: segments` or `look: tabs` or `look: pills` or `look: track` or `look: cards`. It is the room above and below each part those looks draw.
- `tabweight` needs `look: tabs` or `look: pills` or `look: track` or `look: cards` or `look: outline`. Only a row of tabs has tabs to weigh.
- `chosenweight` needs `look: tabs` or `look: pills` or `look: track` or `look: cards` or `look: outline`. Only a row of tabs has a chosen tab.
- `barthickness` needs `look: tabs`. Only an underlined row of tabs has a bar under the chosen one.
- `railthickness` needs `look: tabs`. Only an underlined row of tabs has a rail under it.
- `upright` needs `look: joined` or `look: segments` or `look: tabs` or `look: pills` or `look: track` or `look: cards` or `look: outline`. Only a set of tabs or segments has a direction of its own. A list of anything else is a stack.
- `raised` needs `look: segments`. Only segments sit on a track to be raised from. A row of tabs has the track look.
- `equal` cannot go with `grow`. Both say how the room is shared.
- `equal` cannot go with `spread`. Items of equal width leave no room to spread.
- `equal` cannot go with `overlap`. Overlapping items keep their own width.
- `overlap` cannot go with `gap`. Each item sits over the one before, so there is no room between them to set.
- `overlap` cannot go with `grow`. Overlapping items keep their own width.
- `overlap` cannot go with `narrow`. Overlapping items always stay on one line.
- `overlap` cannot go with `look`. A look lays the row out its own way, and would not overlap anything.
- `density` cannot go with `tap`. Both set the least height of the same controls, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall a control is drawn.
- `spread` cannot go with `grow: first` or `grow: second` or `grow: third` or `grow: last` or `grow: ends`. A growing item takes the room that spread would share out, so only one of them can say where the items sit.
- `push: last-end` cannot go with `spread: center` or `spread: end` or `spread: apart` or `spread: around` or `spread: evenly`. Pushing the last item takes the room that spread would share out, so only one of them can say where the items sit.
- `push: last-end` cannot go with `grow: first` or `grow: second` or `grow: third` or `grow: last` or `grow: ends`. A growing item takes all the room left, so there is none to push the last item with.
- `overflow` needs `look: tabs` or `look: pills` or `look: track` or `look: cards` or `look: outline`. Only a row of tabs scrolls sideways; any other row wraps or stacks by its narrow setting.
- `numbers` needs `look: tabs` or `look: pills` or `look: track` or `look: cards` or `look: outline`. Numbers are drawn before the words of tabs, and only a row of tabs holds tabs.
- `tabpadding` needs `look: tabs` or `look: pills` or `look: track` or `look: cards` or `look: outline`. The tab padding is the room to each side of a tab's words, and only a row of tabs holds tabs.
- `numbertone` needs `numbers: true`. The number tone colours the numbers before the tabs' words, and only numbered tabs show numbers.
- `numbergap` needs `numbers: true`. The number gap is the room after each tab's number, and only numbered tabs show numbers.
- `dividers` cannot go with `look: brand` or `look: segments` or `look: tabs` or `look: pills` or `look: track` or `look: cards` or `look: outline` or `look: bar` or `look: steps`. Those looks draw their own edges between items.
- `dividers` cannot go with `overlap`. Overlapping items have nothing between them.
- `dividers` cannot go with `equal`. A line between equal items would take a share of the room.
- `dividers` cannot go with `grow: second` or `grow: third`. The lines are children of the row too, so the second and third would not be the items meant.
- `look: joined` cannot go with `narrow`. Joined parts stay on one line.
- `look: joined` cannot go with `gap`. Joined parts have no room between them.
- `grow: all` cannot go with `spread`. Items that all grow leave no room to spread.
- `markerfill: surface` needs `raised`. On the page's surface only a raised segment stands off its track.
- `bartone` needs `look: tabs`. It colours the bar of the chosen tab.
- `barside` needs `look: tabs`. It moves the bar of the chosen tab.
- `chosentone` needs `look: segments` or `look: tabs`. It colours the chosen segment, or the chosen tab of an underlined row.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the controls in the row are disabled. Shown once and read out with each. |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### schedule

Events on a grid of time, by their start and end, over one to seven days or over several resources on one day, or with view as a timeline, a span of days or a month. Events that overlap stand side by side. The grid is one stop of the Tab key, the arrows go from event to event, and End goes to a free time. With edit, an event is moved and made longer or shorter by dragging, by Alt with the arrows or by the buttons in its slots, and empty time makes a new one. For one month of days to pick from, use the calendar recipe. view timeline puts a row for each resource, or each day, with the hours across; view days puts a row for each resource with the days across, span of them, and each event a bar as long as it runs; view month puts a week in each row. In those the arrows are turned: left and right go along time, up and down between rows. An event with allday stands in a row over the time grid, and end names its last day. An event that lists others in after has a line from each in a timeline or days view, and moves when they are moved. A resource may stand under another by parent, and in a timeline or days view the resources are then a tree that opens and closes. A timeline takes days with resources, each day with its hours. In a month, firstday starts the weeks and daypress makes each day's number a thing to press. weekends tints the days of the weekend.

- **Level:** atom
- **Web element:** `<ir-schedule>`, exported as `IrSchedule`
- **Other names:** `scheduler`, `event-calendar`, `day-view`, `week-view`, `resource-view`, `time-grid`, `agenda`, `gantt`, `all-day-row`, `current-time-line`, `resource-timeline`, `resource-tree`, `weekends`, `staff-planner`, `room-planner`, `shift-planner`
- **Drawn by:** web
- **Can be dragged to:** move, lengthen and make events. Without dragging: `edit`
- **Control:** `<div>`, made once and kept
- **Defined in:** `definition/atoms/schedule.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `events` | list of { id?: string, title?: string, start: string, end?: string, fill?: any, resource?: string, allday?: boolean, after?: list of string } |  | yes | The events. Bind it to the page's content or an answer. |
| `start` | string |  | no | The first day shown, such as 2026-06-01, or the day of the resources. Left out, today. Bind it to a value the page's buttons change. |
| `days` | any | `1`, `2`, `3`, `4`, `5`, `6`, `7` | no | How many days stand side by side. One, unless said. |
| `resources` | list of { id: string, name?: string, parent?: string, closed?: boolean } |  | no | Rooms, people or other things, a column for each on the day start. |
| `from` | number |  | no | The first hour shown, 0 to 23. 8, unless said. |
| `to` | number |  | no | The hour the grid ends at, 1 to 24. 18, unless said. |
| `firstday` | any | `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday` | no | The day the weeks of a month start on. Left out, the page's language and region decide. |
| `weekends` | boolean |  | no | The days of the weekend, as the page's language and region have it, take the brand's --day-weekend-surface. |
| `daypress` | boolean |  | no | In a month, each day's number is a thing to press and an item of the grid, which raises day with its date, such as to show that day. |
| `step` | any | `quarter`, `half`, `hour` | no | The step a drag, a key or a button moves by. Half an hour, unless said. |
| `tint` | boolean |  | no | Events are drawn as a pale tint of their data colour, with its own words and an edge in that colour, in place of the full colour. |
| `edit` | boolean |  | no | Events can be moved, made longer or shorter and made. Without it they can only be opened. |
| `view` | any | `time`, `timeline`, `days`, `month` | no | How it is laid out. Time, the default, has columns of days or resources with the hours down. Timeline has the hours across. Days has the days across. Month has the month of start, a week in each row. |
| `span` | any | `week`, `fortnight`, `month` | no | How many days the days view shows: seven from start, the default, fourteen from start, or the whole month of start. |
| `now` | boolean |  | no | A line at the present time, by the clock of the person's machine. |
| `hourcycle` | any | `12`, `24` | no | A 12 hour clock with a part for before and after noon, or 24 hours. Left out, the page's region decides. |
| `headlook` | any | `plain`, `number`, `line` | no | How the column heads of the time view are drawn. Number sets the day's number large under its weekday, filled in a circle on today. Line sets the weekday and the number on one line, such as Mon 15. |
| `weeknumbers` | boolean |  | no | The number of the week, counted from Monday as ISO 8601 does, at the corner of the time view. |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `cut` | boolean |  | no | Each event's title and time are one line each, cut where they do not fit. The whole of both is shown under the pointer and in focus, and a screen reader always has it. |
| `hourheight` | any | `regular`, `large`, `xlarge` | no | How tall an hour is, and a row of a timeline. Large gives a one hour event room for its two lines. |
| `columngap` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room between the columns of the time view. Step 0 joins them, with one line between two. |
| `headsize` | string | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no | The size of the words that head the columns of the time view and of a month. |
| `headweight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy the words that head the columns of the time view and of a month are. |
| `eventsize` | string | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no | The size of the words of an event. |
| `eventweight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy an event's title is. |
| `eventround` | string | `none`, `small`, `medium`, `control`, `card`, `round` | no | How round the corners of an event are. |
| `eventpadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room inside an event. |
| `notime` | boolean |  | no | Events show their title only. A screen reader still hears the time. |
| `headtone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the words that head the columns of the time view and of a month. |
| `headrule` | boolean |  | no | A line under the names of the days of a month. |
| `weekrows` | any | `six`, `month` | no | How many weeks a month draws. Month, the default, draws the weeks that hold a day of the month. Six draws six, so what stands under it does not move as the month changes. |
| `dayalign` | any | `start`, `center`, `end` | no | Where a day's number stands in its cell of a month. Center, unless said. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `resources` cannot go with `days`, unless `view: timeline`. Only a timeline has room for each resource over several days.
- `firstday` needs `view: month`. Only a month is drawn in weeks.
- `daypress` needs `view: month`. Only a month numbers its days in the grid.
- `edit` needs `hint`. A person must be told what the keys do.
- `boxheight` needs `view: month`. Only the weeks of a month share a height. An hour takes its height from size.
- `span` needs `view: days`. Only the days view has a span of days.
- `headlook` cannot go with `view: timeline` or `view: days` or `view: month`. Only the time view has column heads.
- `weeknumbers` cannot go with `view: timeline` or `view: days` or `view: month`. Only the time view has a corner for it.
- `columngap` cannot go with `view: timeline` or `view: days` or `view: month`. Only the time view has columns side by side.
- `headsize` cannot go with `view: timeline` or `view: days`. Only the time view and a month have these column heads.
- `headweight` cannot go with `view: timeline` or `view: days`. Only the time view and a month have these column heads.
- `headtone` cannot go with `view: timeline` or `view: days`. Only the time view and a month have these column heads.
- `headrule` needs `view: month`. Only a month has weeks, day numbers and a row of day names.
- `weekrows` needs `view: month`. Only a month has weeks, day numbers and a row of day names.
- `dayalign` needs `view: month`. Only a month has weeks, day numbers and a row of day names.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the schedule shows, such as "Room bookings". It names the grid. Required. |
| `hint` | plain | no | What a screen reader says after an event or a free time that can be changed, such as "Alt and arrows move it. Alt, Shift and up or down change its end. End goes to a free time." Needed with edit. |
| `allday` | plain | no | What the row of whole days is called, such as "All day". It is drawn at the start of the row. |
| `resourcehead` | plain | no | Heads the column of resource names in a timeline or days view, such as "Team". |
| `follows` | plain | no | What a screen reader says before the names of the events one follows, such as "Follows". Give it where events have after. |

**Slots:** `earlier`, `later`, `back`, `forward`, `shorter`, `longer`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `move` | `id`: string, `start`: string, `end`: string, `resource`: string |
| `make` | `start`: string, `end`: string, `resource`: string |
| `open` | `id`: string |
| `day` | `date`: string |

### scroll-box

An area that scrolls inside itself. With follow it starts at its end and stays there as rows are added, unless the person has scrolled up, as a chat or a log does. It may fade its words out above its end, in the colour of the surface it sits on, until it is scrolled to the end. With fade, a box that scrolls sideways also fades at each side that has more, while it does not hold the focus. With look bare it has no frame and no padding. How tall it may grow is --scroll-max, set in brands/shared.css or in every brand; it may follow the height of the screen, such as min(60dvh, 32rem). A group of rows in a card that would squeeze on a phone goes in one with look bare, height all and a contentwidth: it scrolls sideways, by touch or with the arrow keys once it has focus, and the page does not.

- **Level:** atom
- **Web element:** `<ir-scroll-box>`, exported as `IrScrollBox`
- **Other names:** `scroll-area`, `chat-scroll`, `stick-to-bottom`, `scroll-to-bottom`, `message-list`, `scroll-box-without-border`, `scroll-box-height`, `chat-window`, `fill-remaining-height`, `horizontal-scroll`, `scroll-sideways`, `rows-that-scroll-sideways`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/scroll-box.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `look` | any | `framed`, `bare` | no | How the box is drawn. Framed, the default, has an edge and room inside it. Bare has neither, so a list in it is flush with what is round it, such as a list of chats in a side column; its focus ring, and the rings of what is in it, are drawn inside. |
| `height` | any | `max`, `rest`, `all` | no | How tall the box is. Max, the default, is as tall as what is in it up to the brand's --scroll-max. Rest is what the others in its stack leave, whatever it holds: the messages of a chat between its head and its composer. Put it straight in a stack with height stays or screen; anywhere else it is as tall as max. All is as tall as what is in it, with no greatest height, for a box that scrolls sideways only. |
| `contentwidth` | any | `narrow`, `regular`, `wide`, `wider` | no |  |
| `fade` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `fadestart` | boolean |  | no | With fade, the words also fade below the start of the box, until it is scrolled back to the start. |
| `scrollbar` | any | `thin`, `auto`, `hover` | no | The browser's own scroll bar. Thin, the default. Auto is the browser's usual width. Hover is thin and seen only under a pointer or with focus inside; the box still scrolls by keyboard and touch. |
| `scrollbarstays` | any | `short`, `long` | no | How long a scroll bar shown on hover stays after the pointer or focus has gone: the brand's --scrollbar-stay-short or --scrollbar-stay-long. Left out, it goes at once. |
| `tabstop` | any | `always`, `needed` | no | Whether the box is a Tab stop. Always, the default. Needed: only while what it holds overflows it and nothing in it can be reached with the keyboard, such as a box of options or links. |
| `follow` | boolean |  | no | Starts scrolled to its end and stays there as rows are added or words grow, unless the person has scrolled up; scrolling back to the end follows again. For a chat or a log. To have new rows read out too, add the live-region behaviour. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `fadestart` needs `fade`. It fades to the same surface, so the surface must be named.
- `scrollbarstays` needs `scrollbar: hover`. Only a scroll bar shown on hover goes away again.
- `boxheight` cannot go with `height: rest` or `height: all`. Rest and all take the box's height from what is round it or in it, so a height of its own would fight it.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the area. Required, because the area can be reached with the keyboard. |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### segment-field

A date, a time, or both, typed part by part in the brand's own look, with one edge round them, or a start and an end in one edge. Use date-field or time-field first: they are the browser's own, with a phone's own picker. Use this one where the parts must be in the page's language and region whatever the browser is set to, where seconds or a range are typed, or where the brand must draw the parts. It sends the value as date-field does, so required, min and max work in a form.

- **Level:** atom
- **Web element:** `<ir-segment-field>`, exported as `IrSegmentField`
- **Other names:** `segmented-input`, `date-input-group`, `date-segments`, `time-segments`, `date-time-field`, `datetime-input`, `date-range-field`, `time-range-field`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/segment-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | A date such as 2026-12-07, a time such as 09:30, or both as 2026-12-07T09:30. |
| `holds` | any | `date`, `time`, `date-time` | no | What is typed: a date, the default, a time, or a date with a time. |
| `range` | boolean |  | no | A start and an end in one edge. |
| `endvalue` | string |  | no | The end of a range, written as value is. The slot "end" is the part after the box. |
| `endname` | string |  | no | The name the end of a range is sent under. |
| `order` | any | `dmy`, `mdy`, `ymd` | no | The order of a date's parts. Left out, as the page's language and region write it. |
| `separator` | any | `slash`, `dot`, `hyphen`, `space` | no | The mark between the parts of a date. Left out, as the page's language and region write it. |
| `hourcycle` | any | `12`, `24` | no | A 12 hour clock with a part for before and after noon, or 24 hours. Left out, the page's region decides. |
| `leadingzero` | any | `keep`, `drop` | no | Whether a month, a day or an hour under ten has a zero before it. Drop writes 6, not 06. Minutes and seconds always keep theirs, and the value that is sent does not change. Keep is the default. |
| `seconds` | boolean |  | no | The time has a part for seconds. |
| `step` | any | `1`, `5`, `10`, `15`, `30` | no | How far Up and Down move the minutes. Any minute can still be typed. |
| `min` | string |  | no | The least value, written as value is. |
| `max` | string |  | no | The greatest value, written as value is. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `readonly` | boolean |  | no | The value is shown and read, and cannot be changed. |
| `tap` | any | `compact`, `roomy` | no |  |
| `tracking` | string | `tight`, `normal`, `wide`, `wider` | no | The room between the letters, as a step of the tracking scale. |
| `labeltone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the field's own label. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `fullwidth` | boolean |  | no | The field takes its whole maxwidth step in a row too, such as a 250px filter beside a button. Without it a field in a row is only as wide as what it holds, and maxwidth is only the most it may be. It still gets narrower where the row does. |
| `look` | any | `outlined`, `filled`, `underlined` | no | This field's own look, in place of the brand's. Outlined has a line all round, filled has the brand's --field-filled-surface and a line under it, underlined has only the line under it. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `labelplace` | any | `above`, `beside`, `inside`, `raised`, `within` | no | Where the field's own label sits. Above is the default. Beside puts it at the field's side, as wide as the brand's --field-label-width so the fields of a form line up, and above it by itself where there is no room for both. Inside rests it in the box while nothing is filled in, and lifts it onto the border with focus or a filled part. Raised keeps it on the border. Within lifts it inside the box, over the parts. It needs the label words. |
| `endlook` | any | `ruled`, `column` | no | What stands at the ends of the box is parted from what is typed by a line, as words joined before a field are. Column also stacks what is at the end with lines between, such as two step buttons. |
| `endsnamed` | boolean |  | no | Each end of a range shows its startlabel or endlabel before its parts. |
| `divider` | any | `dash`, `arrow` | no | The mark between the two ends of a range. A dash is the default. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `fullwidth` needs `maxwidth`. It says the field takes its whole step, so with no step there is nothing to take. A field with no step already fills a stack.
- `endvalue` needs `range`. Only a range has an end.
- `endname` needs `range`. Only a range has an end.
- `range` needs `startlabel`. A screen reader must hear which end a part is in.
- `range` needs `endlabel`. A screen reader must hear which end a part is in.
- `order` cannot go with `holds: time`. A time has no date to order.
- `separator` cannot go with `holds: time`. A time has no date to separate.
- `seconds` needs `holds: time` or `holds: date-time`. Only a time has seconds.
- `hourcycle` needs `holds: time` or `holds: date-time`. Only a time has a clock.
- `step` needs `holds: time` or `holds: date-time`. It moves the minutes of a time.
- `labelplace` needs `label`. There must be words to place.
- `labeltone` needs `label`. It is the colour of the field's own label.
- `endsnamed` needs `range`. Only a range has two ends.
- `divider` needs `range`. Only a range has two ends.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `yearplaceholder` | plain | no | Shown in an empty year part, such as "YYYY". Left out, dashes. |
| `monthplaceholder` | plain | no | Shown in an empty month part, such as "MM". Left out, dashes. |
| `dayplaceholder` | plain | no | Shown in an empty day part, such as "DD". Left out, dashes. |
| `hourplaceholder` | plain | no | Shown in an empty hour part, such as "hh". Left out, dashes. |
| `minuteplaceholder` | plain | no | Shown in an empty minute part, such as "mm". Left out, dashes. |
| `secondplaceholder` | plain | no | Shown in an empty second part, such as "ss". Left out, dashes. |
| `periodplaceholder` | plain | no | Shown in an empty part for before or after noon, such as "am". Left out, dashes. |
| `emptylabel` | plain | yes | What a screen reader says for a part with nothing in it, such as "Empty". |
| `startlabel` | plain | no | The name of the first end of a range, such as "Start". Needed with range. |
| `endlabel` | plain | no | The name of the last end of a range, such as "End". Needed with range. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `label` | plain | no | Names the field, drawn by the field itself, where labelplace says. Left out, name it with a field-label. |

**Slots:** `start`, `end`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string, `end`: string |

### select

Pick one from a list. To start with nothing chosen and no words, give value "" and no placeholder. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535).

- **Level:** atom
- **Web element:** `<ir-select>`, exported as `IrSelect`
- **Other names:** `dropdown`, `picker`, `empty-select`, `blank-select`, `nothing-selected`, `borderless-select`
- **Drawn by:** web
- **Control:** `<select>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/select.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `labeltone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the field's own label. |
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | The value of the option picked to start with. With "", or any value no option has, and no placeholder, nothing is chosen and no words show, while the field-label still names it for a screen reader. Do not write a blank placeholder. |
| `multiple` | boolean |  | no | Several choices may be picked, in the browser's own standing list. The change event gives them all in values, and a form sends them all. Say in a field-hint how to pick more than one, such as holding Control or Command. |
| `chosen` | list of string |  | no | With multiple, the values of the choices picked to start with. |
| `rows` | number |  | no | With multiple, how many choices show at once. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `paddingblock` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room above and below inside it, as a step of the space scale. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |
| `fieldpadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the two sides inside the field, as a step of the space scale. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `boxwidth` | string | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no | How wide it is, as a step of the extent scale. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `fullwidth` | boolean |  | no | The field takes its whole maxwidth step in a row too, such as a 250px filter beside a button. Without it a field in a row is only as wide as what it holds, and maxwidth is only the most it may be. It still gets narrower where the row does. |
| `look` | any | `outlined`, `filled`, `underlined`, `bare` | no | This field's own look, in place of the brand's. Outlined has a line all round, filled has the brand's --field-filled-surface and a line under it, underlined has only the line under it. Bare has no edge and no fill at rest, for a composer inside a panel or a small list of choices in a line of words. The edge comes back under a pointer, in use and for an error. |
| `arrowicon` | string (icon) |  | no | The icon drawn as the arrow at the end, by name from the brand's icon set, such as a filled triangle, in place of the brand's down symbol. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `labelplace` | any | `above`, `beside`, `inside`, `raised`, `within` | no | Where the select's own label sits. Above is the default. Beside puts it at the field's side, as wide as the brand's --field-label-width so the fields of a form line up, and above it by itself where there is no room for both. Inside draws it in the select's box, resting while the placeholder is picked and lifting onto the border once there is a choice. Raised keeps it on the border. It is then the select's name, so use no field-label for it. Within is inside with the label lifted over the typed words, in the box and not on its border, as a filled or underlined field wants it. |
| `controlsize` | any | `small`, `large` | no |  |
| `endlook` | any | `ruled`, `column` | no | What stands at the ends of the box is parted from what is typed by a line, as words joined before a field are. Column also stacks what is at the end with lines between, such as two step buttons. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `boxwidth` cannot go with `maxwidth`. Both say how wide it is.
- `labeltone` needs `label`. It colours the field's own label, so there must be one.
- `chosen` needs `multiple`. One choice is given as value.
- `rows` needs `multiple`. A list that drops down shows as many as fit.
- `multiple` cannot go with `value`. Several choices are given as chosen.
- `multiple` cannot go with `placeholder`. A standing list shows its choices, with nothing to stand in their place.
- `multiple` cannot go with `labelplace: inside` or `labelplace: raised` or `labelplace: within`. A label inside would lie over the choices.
- `multiple` cannot go with `arrowicon`. A standing list has no arrow.
- `fullwidth` needs `maxwidth`. It says the field takes its whole step, so with no step there is nothing to take. A field with no step already fills a stack.
- `labelplace` needs `label`. There must be words to place.
- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `controlsize` cannot go with `tap`. A control size sets the height and the words together.
- `controlsize` cannot go with `density`. A control size sets the height and the words together.
- `controlsize` cannot go with `size`. A control size sets the height and the words together.
- `description` cannot go with `labelplace: beside` or `labelplace: inside` or `labelplace: raised` or `labelplace: within`. The description stands between the label and the field, which a label in the box or beside it leaves no room for. Use a field-hint.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Names the select, drawn by the select itself, where labelplace says. Left out, name it with a field-label. |
| `placeholder` | plain | no | Shown as a first choice that cannot be picked, until a person picks one, such as Choose a size. With required set, the form is not sent while it is shown. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `description` | plain | no | A line of help between the field's own label and its box, read with the field. Where the label is a field-label, use a field-hint. |

**Slots:** `options`, `start`, `end`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string, `values`: list of string |

### skip-link

Lets a keyboard user jump past the navigation.

- **Level:** atom
- **Web element:** `<ir-skip-link>`, exported as `IrSkipLink`
- **Other names:** `skip-to-content`
- **Drawn by:** web
- **Control:** `<a>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/skip-link.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `to` | string (address) |  | yes | The "anchor" setting of the region to jump to. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the link says. It shows only when it is reached with the keyboard. |

### slider

A value picked along a line.

- **Level:** atom
- **Web element:** `<ir-slider>`, exported as `IrSlider`
- **Other names:** `range`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/slider.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `controlsize` | any | `small`, `large` | no |  |
| `bigstep` | number |  | no | How far Page Up, Page Down and an arrow with Shift move. Left out, the browser moves a tenth of the line for the page keys, and an arrow with Shift moves ten steps. |
| `upright` | boolean |  | no | The line stands upright, with more upwards, at the brand's --slider-length. |
| `marks` | list of { value: number, label?: string } |  | no | Ticks drawn at their own values, each with its number or its words. On a mark with words, a screen reader hears them after the number. |
| `showvalue` | boolean |  | no | Writes the value over the thumb, in the page's way of writing numbers. It is always shown, not only under a pointer. |
| `readonly` | boolean |  | no | It cannot be changed, and says so. It is drawn as usual, stays in the Tab order and is sent with its form. |
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | number |  | no |  |
| `min` | number |  | no |  |
| `max` | number |  | no |  |
| `step` | number |  | no |  |
| `disabled` | boolean |  | no | The slider cannot be moved. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `valuewhen` | any | `always`, `used` | no | With showvalue, when the value shows: always, which is the default, or only while the slider is pointed at, has focus or is dragged. A screen reader hears the value either way. |
| `reversed` | boolean |  | no | The line runs the other way: more is at the start, or at the bottom of an upright one. The arrow keys follow it. |
| `nofill` | boolean |  | no | No part of the track is filled, so only the thumb says where it stands. |
| `fillfrom` | number |  | no | The filled part runs from this value to the thumb, such as from 0 on a line from -100 to 100. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `controlsize` cannot go with `tap`. Both set how large the control is.
- `valuewhen` needs `showvalue`. It says when the value shows.
- `nofill` cannot go with `fillfrom`. There is no filled part to start anywhere.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `valuewords` | plain | no | What a screen reader hears as the value, with {value} where the number goes, such as "{value} degrees". |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: number |
| `slide` | `value`: number |

### spacer

Pushes blocks apart. With size fill, or no size, it takes the room left over in a row or a stack. Placed straight in the list of a page with the full frame, it takes the room left of the screen's height: one puts what follows at the foot, two put what is between them in the middle. The size may change by screen, such as "8 lg:0" for room on a phone only.

- **Level:** atom
- **Web element:** `<ir-spacer>`, exported as `IrSpacer`
- **Other names:** `gap`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/spacer.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `fill`, `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |

### stack

Places blocks one under another. With surface it is drawn on a surface of its own, such as a dark side bar with inverse: words, links, lines, icons and buttons inside read on it, as in a drawer with the same surface. With wash set to action it is a section filled with the brand's action colour, such as a call to sign up, and what is in it takes the colour that reads on the fill. A brand with --wash-action-end runs that fill to a second colour, a gradient, as on a hero panel or the side of a sign-in page. With wash set to scrim it is a see-through layer over a picture, placed over it in a layer, and what is in it takes the scrim's words colour. A main part inset beside a side bar is a stack with surface, round, padding and push last-down in a column with height screen and padding, as the blocks guide shows. Its shadow and its corner may be there only from a screen size up, such as shadow "none lg:low". A chat bubble is this stack with round and padding, placed in a row so it is only as wide as its words: a row with spread end puts it at the end. paddingstart is room above what is inside and paddingend room below it; the sides are paddinginline.

- **Level:** atom
- **Web element:** `<ir-stack>`, exported as `IrStack`
- **Other names:** `vstack`, `column`, `filled-section`, `call-to-action`, `chat-bubble`, `bubble`, `chat-message`, `side-bar`, `dark-sidebar`, `sidebar-surface`, `sticky-sidebar`, `full-height-side`, `side-bar-without-line`, `gradient-panel`, `gradient`, `inset-panel`, `sidebar-inset`, `panel-shadow`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/stack.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `react` | any | `none`, `ring` | no | With ring, a focus ring is drawn round the whole box while something in it has focus, such as a field made of several parts. Each control keeps its own ring. The default is none. |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `boxheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `pin` | any | `bottom-end`, `bottom`, `bottom-start`, `end`, `start`, `top-end`, `top`, `top-start` | no | Where notices stand: a corner of the screen or the middle of an edge. Start and end follow the reading direction. Only with look notices. The default is bottom-end. |
| `offset` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `washedge` | boolean |  | no | With wash, draws a thin edge in the colour that matches it (--wash-<step>-edge), or in the line colour for a wash with none. |
| `shown` | any | `always`, `hover` | no | With hover it is unseen until a mouse is over what holds it, or focus is in it, such as the actions in the corner of a block of code. It is still read and still in the tab order, and where there is no pointer to hover with it is always seen. Left out, always. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `itempadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room above and below each part, as a step of the space scale. |
| `push` | any | `none`, `last-down` | no |  |
| `align` | any | `start`, `center`, `end`, `fit`, or one per screen such as `"center lg:start"` | no | Where each block sits across the stack. Start, the default, gives each block the whole width. Center and end draw each at its own width there, its words with it. Fit draws each at its own width at the start. |
| `look` | any | `none`, `quiet`, `side`, `rail`, `menu`, `menu-ticks`, `options`, `notices`, `sections`, `label-resting`, `label-raised`, `tree`, `breakout` | no | A look for the blocks placed in it, from a closed list (0055). With quiet, the words in it are in the muted colour, at normal line height, as the longer words of a message are. With side, it is a strip down the side of a page as wide as the brand's sidebar width, with a line down its end edge, however it is nested, so a side bar needs no spacer to hold its width; while a part placed in it is hidden it is only as wide as what still shows, and has no line. Rail is the same, but keeps the line while a part is hidden, and is also only as wide as what it holds while every link in it has iconalone. For a narrow bar of icons write look rail and, on each link, icon and iconalone true; to fold one by state, bind the look and each iconalone to the same value. A rail whose links show words is the sidebar width. The page being shown is filled and marked in a rail as in the open side bar, an icon alone too. Every value is a brand setting. With menu, each button in it is drawn as a row of a list, as a menu's items are: full width, words at the start, a soft fill when hovered or focused, and the stack scrolls when the list is long. With menu-ticks it is the menu look with the ticks of its checkboxes and radios drawn bare: no box, only the mark when ticked. With options, it is a list of choices that opens over the page, as a combobox's does: the overlay's edge and surface, scrolling when long, and each option placed in it a full-width row, filled when hovered or when it is the active choice. With notices, it holds short notes such as a toast's, fixed in the bottom corner at the reading end of the screen, above the page and its bars, the newest last, each as wide as the brand's overlay width and never wider than the screen less room on each side; it takes no presses of its own, so the page under it stays reachable. With sections, it is a run of the sections of a page: the room between them is the brand's section gap, and the room after a heading placed in it is the brand's section heading gap, so pages keep one rhythm and need no spacers. It takes no gap of its own. With label-resting and label-raised, the first thing in it is a name drawn on the box of the control after it, as a text field's label inside is: resting where the control's words would be, which are then not drawn, or raised onto its edge. Choose between the two by whether the control has a value. With tree, the items of a tree are drawn: a selected one filled with heavier words, and one that can be ticked with a box before its words. With breakout, placed straight in a container that says breakout, it takes the container's whole width. The default is none. |
| `edge` | any | `line`, `none`, `start` | no | Whether a side or a rail has its line down its end edge, such as none for a side bar told apart by its surface alone. With look options, none draws the list with no panel of its own. With start the line is down the start edge instead, for a strip on the end side of a page. The default is line. |
| `height` | any | `auto`, `screen`, `stays` | no | With screen, the stack is at least as tall as the screen, for a column on a plain page or one of two halves side by side. A spacer that fills then shares the room left: one above and one below put what is between them in the middle. A full page already takes the screen's height, so there a spacer is enough. The default is auto, as tall as what it holds. With stays it is a side bar: as tall as the screen, it stays at the top while the page scrolls and scrolls its own list; where the columns stack on a narrow screen, give it "screens": "lg" and put a drawer there. A bar in a column after it in the same row does not push it down. |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginlinestart` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the start of the lines only, as a step of the space scale. |
| `paddinginlineend` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the end of the lines only, as a step of the space scale. |
| `paddingstart` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingend` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `washwords` | boolean |  | no | With wash, words and everything else inside take the wash's words colour (--wash-warning-text for warning, and so on), as they do in a stack filled with the action wash, and what has a surface of its own, such as a field, a card or a main button, takes the fill and the words. A tone written inside is not drawn. Without it they keep the page's colours. The action, solid and scrim washes always do this. |
| `scrim` | any | `light` | no | With wash scrim, the light scrim in place of the dark one, by the brand's --wash-scrim-light settings. Its words are dark. |
| `scrimstrength` | any | `soft`, `strong` | no | With wash scrim, how much this one scrim lays over its picture: soft is the brand's --wash-scrim-soft-strength and strong its --wash-scrim-strong-strength. Left out, --wash-scrim-strength. The words keep their contrast over any picture at every step. |
| `joinedabove` | boolean |  | no | With washedge, leaves out the top edge and squares the top corners, because what is above draws that line, such as a panel under a row of tabs that has its own rule. |
| `scrimfade` | any | `up`, `down` | no | With wash scrim, the scrim runs to its solid colour toward the top or the bottom. |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `surface` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round`, or one per screen such as `"5 lg:6"` | no |  |
| `shadow` | any | `none`, `low`, `raised`, `floating`, `top`, or one per screen such as `"5 lg:6"` | no |  |
| `spread` | any | `start`, `center`, `end`, `apart`, `around`, `evenly`, or one per screen such as `"center lg:start"` | no | Where the blocks sit down the stack and how the room left over is shared, when the stack is taller than what it holds, such as with boxheight or height screen. |
| `dividers` | any | `solid`, `dashed`, `dotted` | no | Draws a line between every two blocks. A screen reader skips the lines. |
| `foldheight` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `unseen` | boolean |  | no | With true what it holds is not drawn but is still read by a screen reader. While something in it has keyboard focus it is drawn, so focus is always seen. |
| `hoverwash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `foldcorner` | any | `start`, `end` | no | Draws the folded corner of a ribbon under this side of a filled stack that overhangs what it lies on. Only a look. |
| `chosenfill` | boolean |  | no | With look options, the chosen option is filled, in the words colour or in chosentone, with the surface colour as its words. |
| `chosentone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `itempadding` needs `look: menu` or `look: menu-ticks` or `look: options`. It is the room above and below each part those looks draw.
- `scrim` needs `wash: scrim`. It picks which scrim, so the stack must be one.
- `scrimstrength` needs `wash: scrim`. It is the strength of the scrim, so the stack must be one.
- `scrimstrength` cannot go with `scrim`. The light scrim has one strength of its own.
- `joinedabove` needs `washedge`. It leaves out the top of the wash's edge, so there must be one.
- `scrimfade` needs `wash: scrim`. It runs the scrim to solid, so the stack must be one.
- `backdropblur` needs `wash`. A blur shows only through a fill that is see-through.
- `boxwidth` cannot go with `look: rail` or `look: notices`. A rail narrows to its symbols and notices keep to the screen, so a width of its own would fight them.
- `boxheight` cannot go with `height: auto` or `height: screen`. Both say how tall the stack is, so only one of them can.
- `pin` needs `look: notices`. Only notices are fixed to the screen, so only they have a place on it.
- `offset` needs `look: notices`. Only notices are fixed to the screen, so only they stand off its edge.
- `fill` cannot go with `wash`. Both fill the stack.
- `fill` cannot go with `surface`. Both fill the stack.
- `washedge` needs `wash`. The edge matches the wash, so it does nothing without one.
- `washwords` needs `wash`. It takes its colour from the wash, so it does nothing without one.
- `washwords` cannot go with `wash: clear`. A clear wash has no fill, so nothing inside has a fill of its own to be read on.
- `chosenfill` needs `look: options`. Only a list of options has a chosen one to fill.
- `chosentone` needs `chosenfill`. It is the colour of that fill.
- `chosentone` cannot go with `chosentone: disabled`. The disabled grey is not held readable under the chosen words.
- `foldcorner` needs `wash: success-solid` or `wash: warning-solid` or `wash: danger-solid` or `wash: info-solid` or `wash: secondary-solid` or `wash: action` or `wash: solid` or `fill`. The corner is a darker shade of the fill, so there must be a strong one.
- `edge` needs `look: side` or `look: rail` or `look: options`. Only a side or a rail has a line at its end, and only a list of options a frame, so it does nothing without one.
- `look: sections` cannot go with `gap`. The sections look takes its room from the brand's section rhythm, so a gap on the use would fight it.
- `dividers` cannot go with `look: menu` or `look: menu-ticks` or `look: options` or `look: notices` or `look: label-resting` or `look: label-raised` or `look: tree`. Those looks count the blocks placed in them, and a line would be counted too.

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### status-dot

A small mark for online, away or offline. The marks differ in shape, never in colour alone.

- **Level:** atom
- **Web element:** `<ir-status-dot>`, exported as `IrStatusDot`
- **Other names:** `presence`, `status-indicator`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/atoms/status-dot.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `decorative` | boolean |  | no | The words beside the mark already say what it means, so a screen reader passes over it. The label still says what it stands for. |
| `state` | any | `online`, `away`, `offline` | yes |  |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `ring` | any | `none`, `thin`, `thick` | no |  |
| `motion` | any | `none`, `pulse` | no | With pulse, a ring spreads from the mark while something is going on. Still for a person who asked for less motion. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `tone` cannot go with `fill`. Both colour the mark, so only one of them can.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

### suggestions

A list of suggestions a text-field can offer as you type. The browser draws the list, so it is the simple choice for a short list with nothing to style. For a long list, or one that needs a look of its own, use combobox.

- **Level:** atom
- **Web element:** `<ir-suggestions>`, exported as `IrSuggestions`
- **Other names:** `autocomplete`, `datalist`
- **Drawn by:** web
- **Control:** `<datalist>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/suggestions.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name a text-field gives as its "suggestions" setting. |

**Slots:** `options`

**Children:** `free`: the page may do anything to the children

### switch

Something that is on or off, and takes effect at once. Space and Enter both flip it. Enter never submits a form from a switch, as on a switch drawn as a button, and a held or composing Enter does nothing. With tone its track is that colour while on.

- **Level:** atom
- **Web element:** `<ir-switch>`, exported as `IrSwitch`
- **Other names:** `toggle`, `settings-row`, `setting-switch`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/switch.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | no | What is sent when it is on. The default is "on". |
| `waiting` | boolean |  | no | Puts it into the waiting state from outside, as while a file is being made or another part saves: a spinner, its width kept, and presses do nothing. A press that runs an action of its own waits by itself, with no setting. |
| `readonly` | boolean |  | no | It cannot be changed, and says so. It is drawn as usual, stays in the Tab order and is sent with its form. |
| `name` | string |  | yes | The name the value is sent under. |
| `checked` | boolean |  | no | Whether it starts on. |
| `field` | string |  | no | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |
| `controlsize` | any | `small`, `large` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `track` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `controlplace` | any | `start`, `end` | no | Where the control sits. With end the label comes first and the control is at the end of the whole line, as in a list of settings. A field-hint with the same "for", placed after it, is the line of help under the label. The default is start. |
| `icon` | string (icon) |  | no | An icon before the words of the label, by name from the brand's icon set, such as a phone beside "Text message". It is hidden from a screen reader, which reads the words. |
| `labelunseen` | boolean |  | no | The label is read aloud and not drawn, so only the switch shows, as the switch in a row of a table. It still names the switch for a screen reader, and the switch keeps its tap size. |
| `required` | boolean |  | no | It must be on before the form is sent. |
| `knob` | any | `plain`, `ring`, `tone` | no | How the knob is drawn. Plain is the brand's. With ring the knob that is off is a light disc with a ring in the box line colour. With tone the knob that is on takes the tick's colour and its track a half share of it. The knob's place still says on or off. |
| `knobicon` | string (icon) |  | no | A symbol on the knob, by name from the brand's icon set: its plain form while off and the name with -filled while on. It is a picture, not read out. |
| `byenter` | any | `flips`, `sends` | no | What Enter does. Flips is the default. With sends, Enter sends the form round it, as from a text field, and leaves the switch as it is. |
| `variant` | any | `shadcn.labelled` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `description` cannot go with `labelunseen`. Words that are not drawn have no second line.
- `controlsize` cannot go with `tap`. Both set how large the control is.
- `controlsize` cannot go with `size`. Both set the size of the words.
- `knob: tone` cannot go with `checkedwords`. Words cannot be held readable on a half share of a colour.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `spokenlabel` | plain | no | A fuller name a screen reader says in place of the words shown, such as "Read more about pricing" on a button that shows "Read more". It must hold those words, so a person who speaks to their computer can say what they see. |
| `description` | plain | no | A second line under the words, such as what a plan holds. It is read after the name, as the control's description. |
| `label` | plain | yes | Names the switch. Pressing the words flips it too. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `checkedwords` | plain | no | A short word inside the track while on, such as On. It is a picture: the switch itself says on. |
| `uncheckedwords` | plain | no | A short word inside the track while off, such as Off. It is a picture: the switch itself says off. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: boolean |

### table

Facts in rows and columns. It has a caption and a header for every column. It scrolls sideways inside its own box on a narrow screen. Where the columns would squeeze there, such as names that wrap, give minwidth a step of the frame scale: the table is at least that wide, so it scrolls sideways in its box and the page does not. paddingblock is the room of every cell and head; to give only the cells room and leave the head as the brand draws it, set the brand's --table-cell-padding-block; the sides of every cell and head are --table-cell-padding-inline. One table takes its own room with padding, paddinginline or paddingblock, so no second brand is needed; headfit keeps a head that holds a tick box as tall as a head of words. A column of tick boxes is fit in widths, so it is no wider than a box. A column of long names has a step in widths and is listed in cut, so its words end in an ellipsis.

- **Level:** atom
- **Web element:** `<ir-table>`, exported as `IrTable`
- **Other names:** `table-density`, `compact-table`, `cell-padding`, `select-all-rows`, `data-table`, `grid-table`, `sticky-column`, `frozen-column`, `pinned-column`, `fixed-column-width`, `button-fills-its-cell`, `events-that-fill-their-cell`, `every-name-a-row-header`, `truncated-cell`, `ellipsis-cell`, `checkbox-column`, `table-head-size`, `table-min-width`, `wide-table-on-a-phone`
- **Drawn by:** web
- **Control:** `<table>`, made once and kept
- **Defined in:** `definition/atoms/table.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tabstop` | any | `always`, `needed` | no | Whether the box that scrolls the table is a Tab stop. Always, the default. Needed: only while the table overflows it and nothing in it can be reached with the keyboard, so the first Tab lands on a sort button. |
| `numeric` | string |  | no | The columns that hold numbers, counted from 1 and written with spaces, such as "2 3". Their words sit at the end of the cell. |
| `captionunseen` | boolean |  | no | The caption is read aloud and not drawn, for a table whose place already says what it shows. It still names the scrolling box for a screen reader. |
| `captionplace` | any | `above`, `below` | no | Where a drawn caption sits. Above is the default. Below puts it under the rows, in the middle, in the muted colour, as a note about the whole table. |
| `headunseen` | boolean |  | no | The column heads are read aloud and not drawn, for a grid of periods, or a list of names and facts whose row headers say it all. Every column still has a head. Put no control in a head that is not drawn. |
| `headrule` | any | `brand`, `none` | no | The rule under the column heads: the brand's, the default, or none. |
| `headmarks` | boolean |  | no | A short mark between one column head and the next. |
| `edge` | boolean |  | no | A rule round the outside of the table. With lines both, every cell is boxed. |
| `stretch` | string |  | no | The columns whose blocks take the whole width of their cell, counted from 1 and written with spaces, such as "2 3". A button or link in one fills it too. |
| `tintticked` | boolean |  | no | Tints a row as chosen while a checkbox in one of its cells is ticked. The tick says it too, so colour is not the only cue. |
| `groupkeys` | list of any |  | no | The group of each column, in order, as a word or a record whose group is read, so data says the row of groups: columns side by side with the same group are under one block of the groups slot. A group, or a key, may be a list of up to four names, the top one first: that draws a row of groups for each, with the blocks of the groups slot filling the top row first, and every cell lists the heads that name it in headers. The column-groups helper makes both from two or more fields of each column. Used where groupspans is not given. |
| `levels` | list of any |  | no | One item for each row, in order: its depth, from 1, or a record whose level and open are read. A row with deeper rows after it opens and closes them from the button in its tree column, which says which by aria-expanded. Put a button there, named for what it opens. |
| `treecolumn` | number |  | no | The column, counted from 1, that stands in by depth. The first, unless said. |
| `padding` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `rowtones` | list of any |  | no | One item for each row, in the order the rows are drawn: muted, warning, danger, chosen or none, or the row's own record, whose tone is read, so the list the cells are made from can be given here too. Colour is never the only cue: words or a mark in a cell must say what the tint means (WCAG 1.4.1). Inside a strong band no row is tinted. |
| `rowheadercolumn` | number |  | no | The column, counted from 1, whose cell is each row's header, so a screen reader names the row by it. It is rowheader for a column other than the first: with rowheader for the first column, this for any other. Give one of the two; the check refuses both. |
| `sortcolumn` | number |  | no | The column, counted from 1, that the rows are sorted by. Its head says which way, in aria-sort, and the table stays a table with the usual Tab order. Put a button in the head to sort by; the page sorts the rows. 0 is none. In a table with the grid-cells behaviour, give the behaviour its sortcolumn instead. |
| `direction` | any | `ascending`, `descending`, `none` | no | Which way the sorted column runs. None, and left out, say nothing. |
| `pagescroll` | boolean |  | no | With stickyheads, the page scrolls both ways for a table wider than its room, and the heads stop at the top of the window, below a sticky bar, moving sideways with their columns. For a page that is mainly its table. Under 48rem of width the table scrolls in its own box instead, so the page still reflows (WCAG 1.4.10). Nothing round the table may clip or scroll, such as a box with its own overflow. |
| `rowhover` | boolean |  | no | Tints the row under a pointer, to follow it across a wide table. A tinted row keeps its own tint. |
| `stickycolumns` | any | `1`, `2` | no | Keeps the first column, or the first two such as a tick box and a name, in view while the table scrolls sideways. The row's tint stays on them, the column heads stay with them, and a focused control is scrolled clear of them. On a screen too narrow for them, only as many stay as leave a third of the table to scroll in. |
| `stickyheads` | boolean |  | no | Keeps the column heads in view while the rows scroll. While the table fits its room they stop at the top of the page, below a sticky bar. While it is wider than its room, the table scrolls both ways in its own box, no taller than the screen, and the heads stop at the top of that box. |
| `headlook` | any | `plain`, `muted` | no | How the column heads are drawn. Plain, the default, is the head weight in the text colour. Muted draws them small, muted and in the regular weight, and text or rich text in a head takes that look, so bold words and links still show. |
| `headfit` | boolean |  | no | A checkbox with labelunseen in a column head, such as the box that picks every row, takes no more height than a line of words, so the head is as tall as one of words. The box keeps its tap size, which reaches into the room above and below. |
| `rowheadercolumns` | string |  | no | The columns whose cells are each row's headers, counted from 1 and written with spaces, such as "1 3", for a bordered list of names and values with two names in a row. Give it in place of rowheader and rowheadercolumn. |
| `columncount` | number |  | no | The number of columns of a table with no column heads at all, such as a list of names and values whose names are its row headers. No head is drawn or read. Give no headers, and say which columns head the rows with rowheadercolumns. With headers given, this says nothing. |
| `rowheader` | boolean |  | no | Makes the first cell of every row its header, so a screen reader names the row. For a column other than the first, give rowheadercolumn, the column's number, in its place; the check refuses both. |
| `look` | any | `plain`, `grid` | no | How the table is drawn. Plain is the default. Grid draws a data grid: a frame with the corners of a control, a header and rows of the brand's grid heights, the room at the sides of a cell the brand's grid room, a thin mark at the end of each header cell, and a rule under every row. |
| `minheight` | any | `short`, `regular`, `tall` | no |  |
| `firstweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `widths` | string (column-steps) |  | no | The width of each column from the first, written with spaces as steps of the column scale, such as "narrow wide wide regular". Columns written share, share-2 and so on to share-6 divide the width by their parts, so share-3 is three times share. Two more words are allowed: fit, a column no wider than what is in it, such as one of tick boxes, and rest, a column with no width of its own, which takes what the others leave. A column is never narrower than its longest word, unless it is listed in cut. A grid with columns is drawn in fixed columns, takes no fit, and leaves the rest of the width empty. |
| `cut` | string |  | no | The columns whose text and links are one line cut with an ellipsis, counted from 1 and written with spaces, such as "2 4". Give each a step in widths, or rest. The full words show in a note over the page, so no row moves: when a mouse rests on the cell, when the keyboard is on it or on a link in it, and when a finger touches the words. Escape puts the note away. A table with cut words and no control in their cells has one more Tab stop, and Up and Down go between them. On a touch screen a link is not cut, since a touch follows it. A screen reader always reads the full words, and paper shows them. |
| `nowrap` | boolean |  | no | Keeps the words of every cell on one line. The table then scrolls sideways inside its box on a narrow screen, as it does when it is wider than its room. |
| `minwidth` | any | `narrow`, `regular`, `wide`, `wider` | no |  |
| `lines` | any | `rows`, `columns`, `both`, `none` | no | Which rules are drawn round the cells: under each row, between columns, both, or none. Rows is the default. The rule under the column heads is the brand's and stays. |
| `spans` | list of { row: number, column: number, across?: number, down?: number } |  | no | The cells of the body that run across columns or down rows, each with the row and column it starts at, counted from 1. The cells after it flow round it, so give one block fewer for each place it covers. |
| `groupspans` | string |  | no | A row over the column heads that names groups of them, written with spaces from the first column: a number is that many columns under one block of the groups slot, and "-" is one column with no group, such as "- 2 3". The numbers add up to the number of columns. |
| `footspans` | string |  | no | How many columns each cell of the foot slot takes, in order, written with spaces, such as "3 1" for a total under four columns. A cell not listed takes one. |
| `detail` | boolean |  | no | Each row takes one block more, after its cells, drawn across a row of its own under it and shown only while the block is not hidden. Open it from a button in a cell with the disclose behaviour, pointing its panel at the block, as the expandable-table recipe does. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `pagescroll` needs `stickyheads`. It says where the heads that stay stop, so the heads must stay.
- `headunseen` cannot go with `stickyheads`. A head that is not drawn has nothing to keep in view.
- `headunseen` cannot go with `headfit`. A head that is not drawn has no height to keep.
- `headunseen` cannot go with `headmarks`. A head that is not drawn has no marks.
- `headunseen` cannot go with `look: grid`. The grid look is built round its head.
- `headrule` cannot go with `look: grid`. The grid look draws its own rules.
- `headmarks` cannot go with `look: grid`. The grid look has its marks already.
- `edge` cannot go with `look: grid`. The grid look has its frame already.
- `treecolumn` needs `levels`. Only a tree has a column that stands in.
- `levels` cannot go with `detail`. A detail row would not close with the row it is under.
- `levels` cannot go with `spans`. A cell that runs down would cross rows that close.
- `rowheadercolumns` cannot go with `rowheader`. Both say which columns head each row, so give one.
- `rowheadercolumns` cannot go with `rowheadercolumn`. Both say which columns head each row, so give one.
- `columncount` needs `rowheadercolumns`. With no column heads, the row headers are all that names a cell, so say which columns they are.
- `columncount` cannot go with `stickyheads`. There is no head to keep in view.
- `columncount` cannot go with `stickycolumns`. The columns that stay are measured by their heads.
- `columncount` cannot go with `sortcolumn`. A sorted column is said on its head.
- `columncount` cannot go with `groupkeys`. A group is over column heads.
- `columncount` cannot go with `groupspans`. A group is over column heads.
- `columncount` cannot go with `look: grid`. The grid look is built round its head.
- `groupkeys` cannot go with `groupspans`. Both say the row of groups, so give one.
- `groupkeys` cannot go with `stickyheads`. Two rows of heads would stop at the same place and cover each other.
- `groupkeys` cannot go with `stickycolumns`. The row of groups does not travel with a column that stays.
- `direction` needs `sortcolumn`. A direction is a column's, so say which column.
- `rowheadercolumn` cannot go with `rowheader`. Both say which column heads each row, so give one.
- `stickycolumns` cannot go with `look: grid`. The grid look draws its rules on the rows, which do not travel with a column that stays.
- `stickyheads` cannot go with `look: grid`. The grid look draws its rules on the rows and under the whole header, which do not travel with a head that stays.
- `paddinginline` cannot go with `look: grid`. The grid look takes its room from the brand's grid settings.
- `paddingblock` cannot go with `look: grid`. The grid look takes its row height from the brand's grid settings.
- `spans` cannot go with `stickycolumns`. A column that stays in view is found by its place, which a cell that spans moves.
- `spans` cannot go with `detail`. A cell that runs down would be cut in two by the detail row.
- `groupspans` cannot go with `stickyheads`. Two rows of heads would stop at the same place and cover each other.
- `groupspans` cannot go with `stickycolumns`. The row of groups does not travel with a column that stays.
- `lines` cannot go with `look: grid`. The grid look draws its own rules.
- `cut` needs `widths`. The words are cut at the width of their column, so say how wide the columns are.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | Says what the table shows. Required, because it also names the scrolling box for a screen reader. |

**Slots:** `headers`, `cells`, `groups`, `foot`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `expand` | `row`: number, `open`: boolean |

### tag

A label. Without anything inside it is a plain filled chip. With a fill it takes a data colour and the words that go with it. With a tone and no fill, its words and edge take a step of the brand's tones on the surface behind it, such as accent for skill chips. What the page puts in its end slot is drawn inside it after the words, such as the remove button of the removable-tag recipe.

- **Level:** atom
- **Web element:** `<ir-tag>`, exported as `IrTag`
- **Other names:** `chip`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/atoms/tag.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `washedge` | boolean |  | no | With wash, draws a thin edge in the colour that matches it (--wash-<step>-edge), or in the line colour for a wash with none. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `edge` | any | `line`, `none` | no | Whether a filled tag has an edge. None takes it off, and is allowed only with a fill: a data fill is held at 3:1 against the page, so the fill still marks the tag. Line is the default. |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose` | no |  |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. The words stay as written for a screen reader. |
| `disabled` | boolean |  | no | The tag is off: dashed, in the disabled colour, with its reason beside it. A control placed in its end slot is disabled on its own. |
| `variant` | any | `mui.filled`, `mui.outlined` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `washedge` needs `wash`. The edge matches the wash, so it does nothing without one.
- `edge: none` needs `fill`. With no edge only the fill marks the tag, and only a data fill is held at 3:1 against the page.
- `tone` cannot go with `wash`. A tone colours the words and a wash brings its own words colour, so only one of them can. Leave out wash, or leave out tone for a tinted label.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the tag says. |
| `reason` | plain | no | Why the tag is off. |

**Slots:** `end`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### term-list

Pairs of a name and its value.

- **Level:** atom
- **Web element:** `<ir-term-list>`, exported as `IrTermList`
- **Other names:** `description-list`, `definition-list`, `name-value-pairs`, `lines-between-items`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/term-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `nameplace` | any | `beside`, `above`, `inline`, `fit` | no | Where each name sits. Beside is the default: a column of names on a wide block, and the value under its name on a narrow one. Above puts each name over its value at every width, as for a card on a narrow screen. It is still a list of names and values to a screen reader. Inline keeps each name beside its value however narrow the block is, in a column of names. Fit puts each value straight after its name, each name only as wide as its own words, at every width. |
| `emphasis` | any | `names`, `values` | no | Which leads. Names, the default, are heavier and in the ink colour. With values the names are muted and regular and the values are in the ink colour. |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |

**Slots:** `names`, `values`

**Children:** `free`: the page may do anything to the children

### text

A line or paragraph of text.

- **Level:** atom
- **Web element:** `<ir-text>`, exported as `IrText`
- **Other names:** `paragraph`, `body-text`, `keep-two-lines`, `equal-height-summaries`
- **Drawn by:** web
- **Control:** `<p>`, made once and kept
- **Defined in:** `definition/atoms/text.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `motion` | any | `none`, `shimmer` | no | With shimmer, a brighter band crosses the words while something runs, both shades readable. Still for a person who asked for less motion. The default is none. |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn: as written, in capitals, in small letters, or with a capital to start each word. The words stay as written for a screen reader. |
| `align` | any | `start`, `center`, `end`, or one per screen such as `"center lg:start"` | no |  |
| `clamp` | any | `1`, `2`, `3`, `4`, `5`, `6` | no |  |
| `truncate` | boolean |  | no | Cuts the words at one line, with an ellipsis. The same as clamp 1. |
| `numbers` | any | `tabular`, `proportional` | no |  |
| `struck` | boolean |  | no | Draws the words struck through, for words that no longer hold, such as an old price. Give strucklabel with it: a screen reader hears those words first. |
| `measure` | any | `narrow`, `regular`, `wide`, `none` | no |  |
| `unseen` | boolean |  | no | The words are read aloud by a screen reader and not drawn, and are no paragraph, for a control that a person knows by its look, such as an icon or a slider with nothing beside it. The words are still required. |
| `keeplines` | boolean |  | no | With clamp, keeps room for that many lines when the words fill fewer, so titles or summaries in a row of cards line up. |
| `reserve` | boolean |  | no | Keeps one line of the text's own line height when its words are empty, such as a change a card has not got, so a row of cards stays even. While it is empty it is hidden from a screen reader. Use it in place of a word of only spaces, which the check refuses (IR218). |
| `wrap` | any | `wrap`, `balance`, `pretty` | no | How the lines break. Balance makes them about as long as each other, pretty avoids a last line of one word, and wrap fills each line before the next. |
| `cut` | any | `end`, `start`, `middle` | no | Where a truncated line loses its words. End is the default. Middle keeps the end of the words, such as a file name's type. A screen reader hears them all. |
| `gradient` | boolean |  | no | Fills the letters with the brand's --words-fill gradient, with --words-fill-ink over it. With no gradient in the brand they keep their colour. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `motion: shimmer` cannot go with `struck`. Struck words are no longer running.
- `keeplines` needs `clamp`. It keeps room for the lines of a clamp, so it does nothing without one.
- `struck` needs `strucklabel`. A line through words says nothing to a screen reader, so words say what it means.
- `strucklabel` needs `struck`. The words are read out only before struck words.
- `cut` needs `truncate`. It says where one cut line loses its words, so there must be one.
- `struck` cannot go with `cut: start` or `cut: middle`. Struck words are read with words before them, so they are cut at the end only.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | with blanks | yes | The words. May have blanks filled from data. |
| `strucklabel` | plain | no | What a screen reader hears before struck words, to say what striking them means, such as 'No longer'. |

### text-area

Several lines of typed input. It grows with what is typed. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535).

- **Level:** atom
- **Web element:** `<ir-text-area>`, exported as `IrTextArea`
- **Other names:** `textarea`, `multiline-field`, `composer-field`
- **Drawn by:** web
- **Control:** `<textarea>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/text-area.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `labeltone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the field's own label. |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `labelplace` | any | `above`, `beside`, `inside`, `raised`, `within` | no | Where the field's own label sits. Above is the default. Beside puts it at the field's side, as wide as the brand's --field-label-width so the fields of a form line up, and above it by itself where there is no room for both. Inside draws it as a floating label in the field's box, which lifts onto the border while the field has focus or something in it. Raised keeps it on the border. It needs the label words. Within is inside with the label lifted over the typed words, in the box and not on its border, as a filled or underlined field wants it. |
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no |  |
| `rows` | number |  | no | How many lines tall it starts, and never gets lower than. With 1 it starts as one line and grows as words are typed. Left out, its least height is the brand's --text-area-min. |
| `maxrows` | number |  | no | The most lines tall it gets, as words are typed or as it is dragged. Past them it scrolls. |
| `resize` | any | `none`, `vertical` | no | Whether it has a handle to drag it taller. Vertical always shows it, none never does. Left out, it has one only where the browser cannot grow it itself. |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `readonly` | boolean |  | no | The words can be read, selected and copied, and not changed, and are still sent. Disabled is for a control that cannot be used at all. |
| `minlength` | number |  | no | The fewest characters that may be typed. The browser refuses fewer when the form is sent, and says the invalid words. It needs them. |
| `maxlength` | number |  | no | The most characters that may be typed. The browser stops typing there. |
| `format` | any | `json` | no | What the words are. Json must read as JSON: the field refuses other words with the invalid words, and on leaving sets good ones out on lines, changing only the space between them. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |
| `fieldpadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the two sides inside the field, as a step of the space scale. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `fullwidth` | boolean |  | no | The field takes its whole maxwidth step in a row too, such as a 250px filter beside a button. Without it a field in a row is only as wide as what it holds, and maxwidth is only the most it may be. It still gets narrower where the row does. |
| `look` | any | `outlined`, `filled`, `underlined`, `bare` | no | This field's own look, in place of the brand's. Outlined has a line all round, filled has the brand's --field-filled-surface and a line under it, underlined has only the line under it. Bare has no edge and no fill while it is empty, and a line under it once it has words, for a composer inside a panel or a small list of choices in a line of words. The edge comes back under a pointer, in use and for an error. It needs a placeholder, so an empty field can still be seen. |
| `signs` | string |  | no | Words that start with one of these characters are underlined as they are typed, such as "@#" for names and tags. The field stays plain text. Pair it with the mentions behaviour. |
| `signlook` | any | `tokens` | no | With tokens, each word that starts with one of the signs is filled and is one piece: once it has been left, Backspace and Delete take all of it, the arrows pass over it whole, and a press on it selects it. The word being typed is still deleted a letter at a time. |
| `slotplace` | any | `beside`, `around` | no | Where start and end stand in the frame. Beside, the default, is at the two sides of what is typed. Around puts start over it and end under it, such as a count of characters or a row of buttons. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `labeltone` needs `label`. It colours the field's own label, so there must be one.
- `minlength` needs `invalid`. A rule needs words that say it.
- `format` needs `invalid`. A rule needs words that say it.
- `signlook` needs `signs`. The signs say which words are pieces.
- `labelplace` needs `label`. There must be words to place.
- `fullwidth` needs `maxwidth`. It says the field takes its whole step, so with no step there is nothing to take. A field with no step already fills a stack.
- `look: bare` needs `placeholder`. A field with no edge is found by the words in it, so an empty one needs words that show (WCAG 1.4.11).
- `description` cannot go with `labelplace: beside` or `labelplace: inside` or `labelplace: raised` or `labelplace: within`. The description stands between the label and the field, which a label in the box or beside it leaves no room for. Use a field-hint.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Names the field, drawn by the field itself, where labelplace says. Left out, name it with a field-label. |
| `placeholder` | plain | no | A short example shown in the empty box. It is not the name of the field: a field-label names it. |
| `invalid` | plain | no | What the person is told when what they typed does not fit the field: too short, or not JSON. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `description` | plain | no | A line of help between the field's own label and its box, read with the field. Where the label is a field-label, use a field-hint. |

**Slots:** `start`, `end`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### text-field

One line of typed input, such as a name or a search box. It is drawn filled, or with only a line under it, by brand settings: --field-surface is its fill, --field-border-width "0 0 1px 0" leaves only the line below, and --field-line is that line, which the check holds at 3 to 1. Its label is read aloud by screen readers. It validates what is typed with no code: required, an email or web address by its kind, at least or at most so many characters (minlength, maxlength) and digits only, and it says the invalid words. A rule the field cannot say itself, such as a second password that must match the first, is a constraint: the action names it in "must" (find "validate a field"). It raises change only when a person leaves the field or presses Enter. To filter or search as a person types, add the live-value behaviour and answer its value event. What goes in start and end stands inside the field's box: an icon, a unit such as a currency symbol as a text, or a button. For a password a person can show, keep the choice in local state, set kind with the match helper, and put a button in end that changes it. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535).

- **Level:** atom
- **Web element:** `<ir-text-field>`, exported as `IrTextField`
- **Other names:** `input`, `text-input`, `textbox`, `search-box`, `search-field`, `filter-field`, `input-group`, `input-adornment`, `password-field`, `field-validation`, `read-only-field`, `one-time-code`, `otp`, `verification-code`, `filled-field`, `underline-input`, `underlined-field`, `standard-field`, `pin-input`, `code-boxes`, `borderless-input`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/text-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `labeltone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour of the field's own label. |
| `controlsize` | any | `small`, `large` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `name` | string |  | yes |  |
| `value` | string |  | no | What the field holds to start with. What a person types is kept until the page gives a new value. |
| `kind` | any | `text`, `email`, `search`, `tel`, `url`, `password` | no |  |
| `autocomplete` | any | `name`, `given-name`, `family-name`, `organization`, `organization-title`, `email`, `tel`, `url`, `username`, `new-password`, `current-password`, `one-time-code`, `street-address`, `postal-code`, `country-name`, `off` | no | What the field asks for, so the browser can fill it in (WCAG 1.3.5). Use it for any field that asks about the person: their name, company, email or phone. Use one-time-code for a code sent to them: a phone then offers it from the message. A kind of email, tel, url or password already sets one. |
| `field` | string |  | no | The name of the field on the page. A field-hint or field-error with the same "for" is tied to it. |
| `minlength` | number |  | no | The fewest characters that may be typed, such as 7 for a password. The browser refuses fewer when the form is sent, and says the invalid words. It needs them. |
| `maxlength` | number |  | no | The most characters that may be typed. The browser stops typing there. |
| `digits` | boolean |  | no | Only the digits 0 to 9 may be typed, and a phone shows its number keys. For a code or a number that is not counted with, such as six digits with minlength and maxlength both 6. With kind password a PIN is hidden. It needs the invalid words. |
| `letters` | boolean |  | no | For a code in boxes: letters and the digits 0 to 9 may be typed, and nothing else. It needs the invalid words. |
| `maskletters` | string |  | no | With a mask, the only letters its A and * places take, in either case, such as abcdef. Digits are not held back. |
| `boxes` | boolean |  | no | Draws a code in one box for each character, with digits or letters, such as six for maxlength 6, up to 12. It is still one field: a paste lands whole, a phone offers the code from the message, the arrows and Backspace move as in any field, and a screen reader hears one field with one name. Give it autocomplete one-time-code. A placeholder is drawn a character in each empty box, or its first one in all of them. Kind password hides what is typed. Typing on a filled box replaces it, a paste replaces the code, and Control or Command with Backspace clears every box. For the code as each character is typed, add the live-value behaviour. |
| `boxgroup` | number |  | no | How many boxes stand together, such as 3 for a code read as two threes. A short line parts the groups. |
| `joined` | boolean |  | no | The boxes of a code touch, as one strip with a line between each. |
| `boxgap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `boxwidth` | any | `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `full` | no |  |
| `invalidtone` | any | `danger` | no | What is typed in a field that is not valid is drawn in the brand's danger colour too, such as the dots of a password. The field-error still says what is wrong. |
| `wraps` | boolean |  | no | What stands in the start slot, such as tags or a row of them, shares lines with the typing and wraps inside the field. The field grows as they do. |
| `restore` | boolean |  | no | An unfinished masked value goes back to the last finished one as the person leaves, and the invalid words are read out. |
| `decimals` | number |  | no | With a number format, how many decimals a number has. No more are typed, and they are filled in as the person leaves. |
| `step` | number |  | no | With a number format, the Up and Down keys move the number by this much, and it says it is a spin button. |
| `min` | number |  | no | The least the keys step to. |
| `max` | number |  | no | The most the keys step to. |
| `mask` | string |  | no | The shape of what is typed, such as "(###) ###-####" or "AA ## ##": # is a digit, A a letter, * either, and anything else is a mark the field puts in as a person types, as is #, A or * between apostrophes, so "'#'******" with maskletters abcdef is a hex colour. What does not fit is left out, a paste lands in place, and the value sent is what was typed, with no marks. An unfinished one is refused with the invalid words. Say the shape in a field-hint or a placeholder. |
| `format` | any | `thousands`, `money`, `percent`, `date` | no | A named way of writing what is typed. Thousands groups a number as the page's language does, such as 1,234,567.5, and sends it plain, as 1234567.5. Money writes it in the currency, with the sign where the language puts it and the currency's decimals, and percent writes the percent sign the same way; both send the number alone, so 45 percent is sent as 45. Date reads a day typed as words, in the order or the month names of the page's language with a four digit year, writes it as that language's medium date on leaving, or as dateshows says, and sends it as 2027-01-31. It needs the invalid words. |
| `currency` | string |  | no | With format money, the three letter code of the currency, such as NZD or EUR. |
| `dateshows` | any | `date`, `numeric` | no | How a day is written once the field is left, as the date formatter names it: date with the month in letters, or numeric, such as 31/01/2027. Left out, the language's medium date. The value sent stays 2027-01-31. |
| `datedisplay` | any | `short`, `long` | no | The month's name with dateshows date: short, the default, or long. |
| `suggestions` | string |  | no | The "name" setting of a suggestions block whose choices the field offers as you type. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. A brand may mark its label (--required-mark). |
| `expands` | boolean |  | no | The field opens a list of choices, as a combobox's does: the brand's down symbol is drawn at its end, hidden from a screen reader, with room so typed words never run under it. |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `readonly` | boolean |  | no | The words can be read, selected and copied, and not changed. Use it for a value a person may not edit, such as a key to copy. Disabled is for a control that cannot be used at all. |
| `tap` | any | `compact`, `roomy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `fieldpadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the two sides inside the field, as a step of the space scale. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `fullwidth` | boolean |  | no | The field takes its whole maxwidth step in a row too, such as a 250px filter beside a button. Without it a field in a row is only as wide as what it holds, and maxwidth is only the most it may be. It still gets narrower where the row does. |
| `look` | any | `outlined`, `filled`, `underlined`, `bare` | no | This field's own look, in place of the brand's. Outlined has a line all round, filled has the brand's --field-filled-surface and a line under it, underlined has only the line under it. Bare has no edge and no fill while it is empty, and a line under it once it has words, for a composer inside a panel or a small list of choices in a line of words. The edge comes back under a pointer, in use and for an error. It needs a placeholder, so an empty field can still be seen. |
| `labelunseen` | boolean |  | no | The label is read aloud and not drawn, so only the field shows, such as the two ends of a range under one title. The label is still required, and still names the field. A placeholder shows what goes in it. Where a field-label for its field stands on the page, that names it and this label stands down, so the name is said once. Use that for a label beside the field, in a tone, or above a line of help. |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `labelsize` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `labelweight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `labelleading` | any | `tight`, `snug`, `normal`, `loose` | no |  |
| `gap` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `labelplace` | any | `above`, `beside`, `inside`, `raised`, `within` | no | Where the label sits. Above is the default. Beside puts it at the field's side, as wide as the brand's --field-label-width so the fields of a form line up, and above it by itself where there is no room for both. Inside draws it as a floating label in the field's own box, which lifts onto the border while the field has focus or words, so the field is as tall as the brand draws it and the label is still a real label tied to it. Raised is inside with the label kept on the border, over an empty field too, so its placeholder shows. Within is inside with the label lifted over the typed words, in the box and not on its border, as a filled or underlined field wants it. |
| `endlook` | any | `ruled`, `column` | no | What stands at the ends of the box is parted from what is typed by a line, as words joined before a field are. Column also stacks what is at the end with lines between, such as two step buttons. |
| `characters` | any | `2`, `3`, `4`, `5`, `6`, `8`, `10`, `12`, `16`, `20` | no | The field is as wide as this many characters, for a value of a known length such as a year or one part of a code. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `variant` | any | `shadcn.tight` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `labeltone` cannot go with `labelunseen`. A label that is not drawn has no colour.
- `controlsize` cannot go with `tap`. A control size sets the height and the words together.
- `controlsize` cannot go with `density`. A control size sets the height and the words together.
- `controlsize` cannot go with `size`. A control size sets the height and the words together.
- `mask` needs `invalid`. An unfinished one is refused, and needs words that say it.
- `dateshows` needs `format: date`. It says how a day is written.
- `datedisplay` needs `dateshows: date`. Only a date with a month in letters has a short and a long name.
- `mask` cannot go with `format`. Each says how the words are shaped.
- `mask` cannot go with `digits`. It counts or changes the shown words, and the marks are not the value.
- `mask` cannot go with `boxes`. It counts or changes the shown words, and the marks are not the value.
- `mask` cannot go with `minlength`. It counts or changes the shown words, and the marks are not the value.
- `mask` cannot go with `maxlength`. It counts or changes the shown words, and the marks are not the value.
- `mask` cannot go with `suggestions`. It counts or changes the shown words, and the marks are not the value.
- `mask` cannot go with `kind: email` or `kind: url` or `kind: password`. An address or a password is not shaped.
- `format: date` needs `invalid`. Words that are not a day are refused, and need words that say it.
- `format` cannot go with `digits`. It counts or changes the shown words, and the marks are not the value.
- `format` cannot go with `boxes`. It counts or changes the shown words, and the marks are not the value.
- `format` cannot go with `minlength`. It counts or changes the shown words, and the marks are not the value.
- `format` cannot go with `maxlength`. It counts or changes the shown words, and the marks are not the value.
- `format` cannot go with `suggestions`. It counts or changes the shown words, and the marks are not the value.
- `format` cannot go with `kind: email` or `kind: url` or `kind: password`. An address or a password is not shaped.
- `fullwidth` needs `maxwidth`. It says the field takes its whole step, so with no step there is nothing to take. A field with no step already fills a stack.
- `look: bare` needs `placeholder`. A field with no edge is found by the words in it, so an empty one needs words that show (WCAG 1.4.11).
- `boxes` needs `digits` or `letters`. It says what goes in a box.
- `letters` needs `boxes`. It says what goes in the boxes of a code.
- `letters` cannot go with `digits`. Each says what may be typed.
- `boxgroup` needs `boxes`. Only a code has boxes to group.
- `joined` needs `boxes`. Only a code has boxes to join.
- `joined` cannot go with `boxgap`. Joined boxes have no room between them.
- `boxgap` needs `boxes`. Only a code has room between boxes.
- `boxwidth` needs `boxes`. It is how wide the row of a code is. A field takes maxwidth.
- `boxes` needs `maxlength: 1` or `maxlength: 2` or `maxlength: 3` or `maxlength: 4` or `maxlength: 5` or `maxlength: 6` or `maxlength: 7` or `maxlength: 8` or `maxlength: 9` or `maxlength: 10` or `maxlength: 11` or `maxlength: 12`. It is how many boxes there are, and more than 12 do not fit a phone.
- `look: bare` cannot go with `labelunseen`. Once words are typed the placeholder has gone, so nothing on the screen would say what the field is.
- `boxes` cannot go with `tracking`. The digits are set one in each box, and this would move them out.
- `boxes` cannot go with `density`. The boxes are as tall as the brand's fields, so this would do nothing.
- `boxes` cannot go with `paddingblock`. The boxes are as tall as the brand's fields, so this would do nothing.
- `boxes` cannot go with `expands`. A code opens no list of choices.
- `boxes` cannot go with `labelplace: inside` or `labelplace: raised`. A label inside would lie over the boxes.
- `minlength` needs `invalid`. A rule needs words that say it.
- `digits` needs `invalid`. A rule needs words that say it.
- `letters` needs `invalid`. A rule needs words that say it.
- `digits` cannot go with `kind: email` or `kind: url`. An address is not digits alone.
- `labelunseen` cannot go with `labelplace: beside` or `labelplace: inside` or `labelplace: raised`. A label that is not drawn has no place to sit.
- `maskletters` needs `mask`. Letters are limited in the places of a mask.
- `restore` needs `mask`. Only a mask says when a value is unfinished.
- `restore` needs `invalid`. A value put back is said, in your words, so nothing changes unheard.
- `decimals` needs `format: thousands` or `format: money` or `format: percent`. Only a number has decimals.
- `step` needs `format: thousands` or `format: money` or `format: percent`. Only a number steps.
- `format: money` needs `currency`. Money is in a currency.
- `currency` needs `format: money`. Only money has a currency.
- `min` needs `step`. The ends hold what the Up and Down keys reach.
- `max` needs `step`. The ends hold what the Up and Down keys reach.
- `labelunseen` cannot go with `labelsize`. A label that is not drawn has no size.
- `labelunseen` cannot go with `labelweight`. A label that is not drawn has no weight.
- `labelunseen` cannot go with `labelleading`. A label that is not drawn has no line height.
- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `description` cannot go with `labelplace: beside` or `labelplace: inside` or `labelplace: raised` or `labelplace: within`. The description stands between the label and the field, which a label in the box or beside it leaves no room for. Use a field-hint.
- `characters` cannot go with `fullwidth`. Each says how wide the field is.
- `characters` cannot go with `maxwidth`. Each says how wide the field is.
- `characters` cannot go with `boxes`. The boxes say how wide the field is.
- `characters` cannot go with `expands`. A field that opens a list is laid out in the width of its row.
- `expands` cannot go with `labelplace: beside`. A field that opens a list lays its arrow over its words, in a grid with the label above.
- `description` cannot go with `expands`. A field that opens a list has no row for the line.
- `iconsize` needs `expands`. It sizes the arrow, so it needs one.
- `icontone` needs `expands`. It colours the arrow, so it needs one.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field. Required, so a field can never be unlabelled. |
| `placeholder` | plain | no | A short example of what to type, shown in the empty field in a quieter colour. It is never the field's name: the label is. |
| `invalid` | plain | no | What the person is told when what they typed does not fit the field: too short, not digits, or not an email or web address. The browser shows it on the field. Left out, the browser uses its own words. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `description` | plain | no | A line of help between the field's own label and its box, read with the field. Where the label is a field-label, use a field-hint. |

**Slots:** `start`, `end`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### time-field

A field for a time. It uses the browser's own time control. An iPhone zooms the page in when a person enters a field whose words are under 16px, so where size is smaller on a wide screen keep 16px on a phone, such as "lede md:small"; the check warns (IR535).

- **Level:** atom
- **Web element:** `<ir-time-field>`, exported as `IrTimeField`
- **Other names:** `time-picker`, `timepicker`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/time-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `labelplace` | any | `above`, `beside`, `inside`, `raised`, `within` | no | Where the field's own label sits. Above is the default. Beside puts it at the field's side, as wide as the brand's --field-label-width so the fields of a form line up, and above it by itself where there is no room for both. Inside draws it as a floating label in the field's box, which lifts onto the border while the field has focus or something in it. Raised keeps it on the border. It needs the label words. Within is inside with the label lifted over the typed words, in the box and not on its border, as a filled or underlined field wants it. |
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | A time such as 09:30. |
| `min` | string |  | no |  |
| `max` | string |  | no |  |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |
| `fieldpadding` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room at the two sides inside the field, as a step of the space scale. |
| `maxwidth` | any | `tiny`, `short`, `narrow`, `regular`, `wide`, `full` | no |  |
| `fullwidth` | boolean |  | no | The field takes its whole maxwidth step in a row too, such as a 250px filter beside a button. Without it a field in a row is only as wide as what it holds, and maxwidth is only the most it may be. It still gets narrower where the row does. |
| `look` | any | `outlined`, `filled`, `underlined` | no | This field's own look, in place of the brand's. Outlined has a line all round, filled has the brand's --field-filled-surface and a line under it, underlined has only the line under it. |
| `paddingblock` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `size` | any | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `endlook` | any | `ruled`, `column` | no | What stands at the ends of the box is parted from what is typed by a line, as words joined before a field are. Column also stacks what is at the end with lines between, such as two step buttons. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `labelplace` needs `label`. There must be words to place.
- `fullwidth` needs `maxwidth`. It says the field takes its whole step, so with no step there is nothing to take. A field with no step already fills a stack.
- `description` cannot go with `labelplace: beside` or `labelplace: inside` or `labelplace: raised` or `labelplace: within`. The description stands between the label and the field, which a label in the box or beside it leaves no room for. Use a field-hint.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | Names the field, drawn by the field itself, where labelplace says. Left out, name it with a field-label. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |
| `description` | plain | no | A line of help between the field's own label and its box, read with the field. Where the label is a field-label, use a field-hint. |

**Slots:** `start`, `end`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### toggle-button

A button that stays pressed or not pressed. It is also a star, favourite or bookmark that stays on.

- **Level:** atom
- **Web element:** `<ir-toggle-button>`, exported as `IrToggleButton`
- **Other names:** `star`, `favourite`, `favorite`, `bookmark`, `stays-pressed`
- **Drawn by:** web
- **Control:** `<button>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/atoms/toggle-button.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `pressed` | boolean |  | no | Whether it starts pressed. |
| `mark` | any | `tick`, `none`, `filled` | no | Whether a pressed button shows a tick before its words. Tick is the default, so the state never rests on colour. Filled draws the filled form of icon in place of it while pressed, such as a filled star, with no tick: the icon set must have it as the name with -filled. With filled, wash and outline none hold pressed or not; with wash clear the filled symbol takes pressedtone, or the brand's --chosen-line or --pick-line. A star, amber when pressed with nothing behind it: icon star, mark filled, wash clear, outline none, icontone muted, pressedtone data-3, iconsize small, tap compact, iconalone. A thumbs-down, on a soft square when pressed: icon thumbs-down, mark filled, wash clear, outline none, icontone muted, pressedwash muted, iconsize tiny, tap compact, iconalone. Use none where the pressed state shows another way that is not colour alone, such as the heavier edge a segmented row draws round the pressed segment. |
| `icon` | string (icon) |  | no | A symbol drawn before the label, by name from the brand's icon set. It is hidden from a screen reader, which reads the label. |
| `iconsize` | any | `tiny`, `small`, `small-5`, `small-75`, `regular`, `regular-5`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `pressedtone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `pressedwash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `chosentone` | string | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no | The colour it is filled with while pressed. |
| `density` | any | `compact`, `regular`, `roomy` | no |  |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason: beside it, or with iconalone in a box shown on focus, under a pointer or on a touch press. Not for a save under way: while the action a press runs is running, the button waits by itself. |
| `tap` | any | `compact`, `roomy` | no |  |
| `controlsize` | any | `small`, `large` | no |  |
| `wash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `weight` | any | `regular`, `medium`, `semibold`, `bold`, `heavy` | no |  |
| `outline` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `iconalone` | boolean |  | no | With true and an icon, given by name or placed in it, only the icon shows. The label stays as the name a screen reader says, so it is still required. At the compact density, or with a tap step, the button is then a square of that height with no room round the icon, for a mark in a long list: never under 24px in any brand. |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |
| `paddinginline` | any | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | string | `0`, `1`, `1-5`, `2`, `2-5`, `3`, `3-5`, `4`, `4-5`, `5`, `6`, `7`, `8` | no | The room above and below inside it, as a step of the space scale. |
| `withform` | boolean |  | no | Goes back to how it started when the form round it is sent or reset, and says it changed, so a shown password hides again. |
| `restwash` | any | `muted`, `danger`, `clear`, `action`, `success`, `warning`, `scrim`, `solid`, `info`, `pale`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8`, `faint`, `success-solid`, `warning-solid`, `danger-solid`, `info-solid`, `secondary-solid` | no |  |
| `pressededge` | any | `none`, `faint`, `strong`, `tone` | no |  |
| `variant` | any | `shadcn.ghost` | no | A named look for this block, from a variant set (0063): a bundle of its own settings. Settings a use gives itself win over the variant's. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `description` cannot go with `iconalone`. A button drawn as its icon alone has no second line.
- `controlsize` cannot go with `tap`. Both set how large the control is.
- `controlsize` cannot go with `density`. Both set how tall the control is.
- `mark: filled` needs `icon`. It draws the filled form of the icon, so there must be one.
- `mark: none` cannot go with `pressedwash`. With no mark, a pressed fill would be all that changes, so the states would differ by colour alone (WCAG 1.4.1). Keep the tick, or give an icon with mark filled.
- `iconsize` needs `icon`. It sizes the symbol, so there must be one.
- `icontone` needs `icon`. It colours the symbol, so there must be one.
- `icontone` needs `wash: clear`. A tone is held readable on the page, not on a fill. Set wash to clear. A fill for the pressed state alone is pressedwash.
- `mark: none` cannot go with `pressedtone`. It colours the tick or the filled symbol, so there must be one: pressed is never told by colour alone (WCAG 1.4.1).
- `pressedtone` needs `wash: clear`. A tone is held readable on the page, not on a fill. Set wash to clear.
- `pressedtone` cannot go with `pressedwash`. A tone is held readable on the page, not on a fill. Leave pressedtone out: the symbol takes the words colour of the wash.
- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `mark: none` cannot go with `pressededge`. With no mark, the heavy pressed edge is what says pressed.
- `restwash` cannot go with `wash`. One fills both states and the other the resting one.
- `mark: none` cannot go with `chosentone`. With no mark, a pressed fill would be all that changes, so the states would differ by colour alone (WCAG 1.4.1). In a row of segments, give the row chosentone instead.
- `mark: filled` cannot go with `chosentone`. It fills the pressed button. A filled symbol takes pressedtone.
- `chosentone` cannot go with `pressedwash`. Both fill the pressed button.
- `chosentone` cannot go with `pressedtone`. The fill takes the tone, and what is on it the surface colour.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `spokenlabel` | plain | no | A fuller name a screen reader says in place of the words shown, such as "Read more about pricing" on a button that shows "Read more". It must hold those words, so a person who speaks to their computer can say what they see. |
| `description` | plain | no | A second line under the words, such as what a plan holds. It is read after the name, as the control's description. |
| `label` | plain | yes | What the button says. |
| `reason` | plain | no | Why the control is disabled. Read out with it, and shown beside it, or on focus, hover or a touch press when only its icon is drawn. |

**Slots:** `content`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: boolean |

### video

A video, with captions.

- **Level:** atom
- **Web element:** `<ir-video>`, exported as `IrVideo`
- **Other names:** `video-player`
- **Drawn by:** web
- **Control:** `<video>`, made once and kept
- **Defined in:** `definition/atoms/video.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `src` | string (address) |  | yes | The address of the video. A path on this site, or an https: address on a host in pictureHosts in inregister.json. |
| `poster` | string (address) |  | no | The address of a picture to show before it plays, by the same rule. |
| `captions` | string (address) |  | no | The address of a captions file, by the same rule. |
| `cap` | any | `none`, `screen` | no |  |
| `fit` | any | `cover`, `contain` | no |  |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `small`, `medium`, `control`, `card`, `round` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |
| `captionslabel` | plain | no | The name of the captions in the player. |

### watermark

Words tilted and repeated over all the room it is given, behind what they mark. It is decoration that a screen reader passes over, so say what it means in text too.

- **Level:** atom
- **Web element:** `<ir-watermark>`, exported as `IrWatermark`
- **Other names:** `water-mark`, `tiled-mark`, `draft-stamp`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/atoms/watermark.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `angle` | any | `rising`, `steep`, `level`, `falling` | no | How the mark leans. Rising, the default, is a gentle slope up. |
| `spacing` | any | `close`, `normal`, `wide` | no | How much room is left round each mark. |
| `size` | string | `tiny`, `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no | The size of the words of the mark. |
| `weight` | string | `regular`, `medium`, `semibold`, `bold`, `heavy` | no | How heavy the words of the mark are. |
| `face` | string | `body`, `heading`, `code`, `display` | no | The typeface of the words of the mark. |
| `picture` | string (image) |  | no | A registered picture drawn above the words in each mark, faint, such as a logo. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `more` | plain | no | A second line under the words, such as a name or a date. |
| `words` | plain | yes | The mark, such as "Draft". Keep it short. |

### wordmark

The product's name drawn as a mark: a small register mark, the name in the heading typeface with its last part set apart in the brand's highlight colour, and the tagline under it in small capitals. It names the product. It is not a heading.

- **Level:** atom
- **Web element:** `<ir-wordmark>`, exported as `IrWordmark`
- **Other names:** `logo`, `brand-mark`, `logotype`, `masthead`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `registered/wordmark.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `name` | plain | yes | The first part of the name, such as InRegister. |
| `stress` | plain | no | The last part of the name, drawn straight after the first in the highlight colour, such as Ai. |
| `line` | plain | no | The tagline, set small under the name. |
