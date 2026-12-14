# Blocks

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A block is coded for a target: it is a small piece of code that draws one thing. This page lists all 93 of them in this definition, by level. Pieces described as data are in [compositions](compositions.md).

Read [concepts](../concepts.md) for what the levels mean, and [the blocks guide](../blocks-guide.md) to add one.

## Atoms

| Name | Level | Purpose |
|---|---|---|
| [amount](#amount) | atom | A number or a sum of money, written the way the page's language writes it. |
| [announce](#announce) | atom | Tells a screen reader about a change it cannot see. |
| [audio](#audio) | atom | A sound recording. |
| [avatar](#avatar) | atom | A person's picture, or their initials. |
| [badge](#badge) | atom | A short label that marks a status or a role. |
| [bar](#bar) | atom | A bar that stays fixed to the top or the bottom of the page while the rest scrolls, such as a header or a row of actions. It sits above the page and below badges, drawers, dialogs and toasts. It tells the page how much room it takes, so a focused control is never hidden under it. A page may have one bar on each edge. |
| [brand-section](#brand-section) | atom | Puts everything inside it in a named brand, so one page can show more than one brand. |
| [busy](#busy) | atom | Shows that something is loading. |
| [button](#button) | atom | Starts an action when pressed. |
| [card](#card) | atom | A framed surface that holds other blocks. It is the group its parts react to: a link or an icon in it set with cardhover reacts when the card is hovered or something in it has focus. |
| [checkbox](#checkbox) | atom | One yes or no. |
| [close-button](#close-button) | atom | Closes the dialog or panel it sits in. Its spoken label is required. It is drawn like a button with a close symbol. With the text emphasis it is the bare symbol, and its tone may be a step of the brand's tones. |
| [code-sample](#code-sample) | atom | Shows a piece of code or a file's contents exactly as written. |
| [colour-field](#colour-field) | atom | Pick a colour. It uses the browser's own colour control. |
| [columns](#columns) | atom | Lays blocks out in columns: equal ones, a set number at each of Tailwind's breakpoints or as many as the space allows, or two side by side in a set proportion from a screen size it names, one of which may stay in view while the other scrolls. Its widest and its space may be steps that change with the screen. |
| [container](#container) | atom | Holds what is inside to a set width, centred: stepping up at Tailwind's breakpoints like Tailwind's container, or to a step of the brand's frame scale, the width a design measures. Its padding may change with the screen. |
| [date-field](#date-field) | atom | A field for a date. It uses the browser's own date control. |
| [date-time](#date-time) | atom | A date or time, written the way the page's language writes it. |
| [disclosure](#disclosure) | atom | Words that open to show more. The browser's own details and summary, so it works with the keyboard and a screen reader and needs no script. |
| [divider](#divider) | atom | A line between two sections. It runs the full width unless given a length. Inside a row set to grow it, it fills the rest of the row, such as the space after a title. A solid line is the brand's line colour, or a step of the brand's tones when given one, such as a coloured rule under a title. |
| [field-error](#field-error) | atom | Says what is wrong with a field. It is read out with the field, and marks the field as not valid. It has a live role, so an error that appears after the page has loaded is spoken. |
| [field-group](#field-group) | atom | A set of fields that belong together, with a title. |
| [field-hint](#field-hint) | atom | A line of help under a field. It is read out with the field. |
| [field-label](#field-label) | atom | Names a field. Read aloud by screen readers. |
| [figure](#figure) | atom | A picture or chart with its caption. |
| [file-field](#file-field) | atom | Choose a file to send. It uses the browser's own file control. |
| [form](#form) | atom | Gathers fields and sends them. Pressing Enter in a field sends it. |
| [heading](#heading) | atom | A heading. Rank 1 is the page's own title, and a page has exactly one. The other ranks are for sections. The rank is where it sits in the outline; size, leading and the other looks are how it is drawn, so any rank can wear any step. |
| [hidden-text](#hidden-text) | atom | Words read aloud by a screen reader and not shown. |
| [highlight](#highlight) | atom | Marks words as found or important. |
| [icon](#icon) | atom | A small symbol. |
| [icon-button](#icon-button) | atom | A button that shows only an icon. Its spoken label is required. |
| [image](#image) | atom | A registered picture or logo, drawn by its name, or a picture whose address and alt text come from content or from a call's answer, from a host the definition lists. The registry holds a registered picture's file, size, alt text and a picture for each brand that has its own. A picture may sit on a backing, one of the brand's surfaces, with room round it, so a dark logo can be read on a dark card. It may be cut to a height, placed in its box, and be a link to its full size in a new tab. |
| [inline-code](#inline-code) | atom | A word or two of code inside a sentence. |
| [key](#key) | atom | A keyboard key, such as Enter. |
| [layer](#layer) | atom | Draws blocks on top of each other in one place, such as a badge over a picture. Each slot puts what is in it at one spot: fill, top-start, top, top-end, start, center, end, bottom-start, bottom or bottom-end. Start and end follow the reading direction. Later slots are drawn on top of earlier ones. |
| [link](#link) | atom | Goes to another page. |
| [list](#list) | atom | A list of items: bulleted, numbered, bare, or inline, where the items run on in one line with a separator between them and none after the last. The separator is in the muted colour, or a step of the brand's tones. |
| [masonry](#masonry) | atom | Lays out blocks of different heights in columns, each column packed close with no gaps, like a wall of bricks. |
| [meter](#meter) | atom | A reading within a known range, such as storage used. |
| [number-field](#number-field) | atom | A field for a number. |
| [option](#option) | atom | One choice inside a select or a list of suggestions. |
| [option-group](#option-group) | atom | A named group of options, such as buttons or ticks, that a listbox, a menu or a pick-one behaviour can sit on. It lays its options out one under another or side by side, and a screen reader says its name when focus enters it. It is a group until a behaviour tells it otherwise: the behaviour sets its role, and the group never takes it back. It holds no choice of its own and moves no focus. |
| [outside-link](#outside-link) | atom | Goes to an address on another site, or gets a file. It can look like a link or like a button. |
| [overlay](#overlay) | atom | The browser's own modal window, drawn once and kept, with a slot for what it holds. It does only what the browser does: while open, the page behind it is out of reach, and Escape closes it. It holds no open state of its own: the overlay stack does. Give it a handle, and it registers into the stack by that handle; the page opens it with { "open": "<handle>" }, and it asks the stack to close itself when the browser closes it, when it is dismissed, or on { "close": "<handle>" }. A second overlay opens on top of it only when marked stacking, such as a confirm. It has no title or close button of its own: put them in it, and name it with a label, or with labelledby pointing at the handle of a heading inside it. Its width is a step of the panel scale, its padding a step of the space scale, its corners a step of the radius scale, and the page behind it may be blurred by a step of the blur scale. It moves in and out with the brand's motion, and stays still for a person who asked for less. |
| [placeholder](#placeholder) | atom | A grey shape that stands in for content still loading. |
| [progress](#progress) | atom | How far along a task is. |
| [quote](#quote) | atom | A quotation, with its source. |
| [radio](#radio) | atom | One choice out of a few. Radios with the same name work as a set. |
| [ratio-box](#ratio-box) | atom | Keeps a fixed shape, such as 16 by 9. |
| [region](#region) | atom | A named part of a page: header, navigation, main, side, footer or search. |
| [rich-text](#rich-text) | atom | Paragraphs, headings, lists and pictures, with bold, emphasis, links and line breaks, drawn from structured content, never from markup. Its pictures may share one look: a backing, room round them, a corner and an edge. |
| [row](#row) | atom | Places blocks side by side when there is room, and stacks them when there is not. |
| [scroll-box](#scroll-box) | atom | An area that scrolls inside itself. It may fade its words out above its end, in the colour of the surface it sits on, until it is scrolled to the end. |
| [select](#select) | atom | Pick one from a list. |
| [skip-link](#skip-link) | atom | Lets a keyboard user jump past the navigation. |
| [slider](#slider) | atom | A value picked along a line. |
| [spacer](#spacer) | atom | Pushes blocks apart. |
| [stack](#stack) | atom | Places blocks one under another. |
| [status-dot](#status-dot) | atom | A small mark for online, away or offline. The marks differ in shape, never in colour alone. |
| [suggestions](#suggestions) | atom | A list of suggestions a text-field can offer as you type. The browser draws the list, so it is the simple choice for a short list with nothing to style. For a long list, or one that needs a look of its own, use combobox. |
| [switch](#switch) | atom | Something that is on or off, and takes effect at once. |
| [table](#table) | atom | Facts in rows and columns. It has a caption and a header for every column. It scrolls sideways inside its own box on a narrow screen. |
| [tag](#tag) | atom | A label, which may be removed. Without a remove action it is a plain filled chip. With a fill it takes a data colour and the words that go with it. With a tone and no fill, its words and edge take a step of the brand's tones on the surface behind it, such as accent for skill chips. Its remove button is at least 24px each way, or at least a step of the tap scale. |
| [term-list](#term-list) | atom | Pairs of a name and its value. |
| [text](#text) | atom | A line or paragraph of text. |
| [text-area](#text-area) | atom | Several lines of typed input. It grows with what is typed. |
| [text-field](#text-field) | atom | One line of typed input. Its label is read aloud by screen readers. |
| [time-field](#time-field) | atom | A field for a time. It uses the browser's own time control. |
| [toggle-button](#toggle-button) | atom | A button that stays pressed or not pressed. |
| [video](#video) | atom | A video, with captions. |

## Molecules

| Name | Level | Purpose |
|---|---|---|
| [accordion](#accordion) | molecule | A stack of disclosures where only one is open at a time. The browser closes the open one when another opens. |
| [alert](#alert) | molecule | A message in the page that stays until it is dealt with. The tone shows as a symbol and a bar down its start edge, and a screen reader hears it as a word, so it never rests on colour alone. It is a named group (its role) and is not spoken unless asked to be. The body slot holds the longer words. The actions slot holds what to press, such as a button or a link, and is left out of the box when it is empty. |
| [band](#band) | molecule | A section that runs the full width of the page in one of the brand's tones: plain, strong (the brand's button colour) or inverse (surface and text swapped). Everything inside reads the brand's settings as usual and comes out right on the tone. |
| [breadcrumb](#breadcrumb) | molecule | The way back up from this page to the front of the site: a navigation holding an ordered list of links. The last one is the page being shown. |
| [change-story](#change-story) | molecule | One change told line by line: an agent asks three times and the registry answers each time, with a dot that follows the change along the path it takes and turns back when it is refused. It plays once, when scrolled into view. |
| [combobox](#combobox) | molecule | A field you type in, with a list of choices that narrows as you type. The person may type something that is not in the list. Its list is drawn by the block, so it can be long and every browser shows it the same way. For a short list with nothing to style, use suggestions: the browser draws that one. To pick one option from a fixed list, use select. |
| [dialog](#dialog) | molecule | A window over the page that must be dealt with before going on. It has a title, a close button, a body and a footer for its actions. Its width is a step of the panel scale, its height a step of the panel height scale, and its words a step of the size scale. Its title may take its own size, line height, face, case and letter spacing, and its size and line height may change at each screen size. The page behind it is dimmed, and may be blurred by a step of the blur scale. The title and the footer stay in view while the body scrolls between them, and a fade at the end of the scrolling part shows there is more, as tall as the brand's --dialog-fade. Its padding is a step of the space scale, its corners a step of the radius scale, and its edge one of a few named edges. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. |
| [drawer](#drawer) | molecule | A panel that slides in from one edge of the screen and must be dealt with before going on. It is the side version of the dialog, with the same browser dialog under it, so the page behind it cannot be reached and Escape closes it. The slide is skipped for a person who has asked for less motion. A side drawer is as wide as its width step, small when none is named. At the full step it fills the whole screen from any side. Its surface is a step of the surface scale, the overlay surface when none is named, so a light panel can sit on a dark page. On the inverse surface the brand's inverse accent, cards and edges keep their colour, each held readable on the panel. Its title may take its own size, line height, face, case, letter spacing and tone, with an icon beside it, and its size and line height may change at each screen size, and the page behind it may be blurred by a step of the blur scale. Its padding is a step of the space scale, and the corners that face the page a step of the radius scale. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it. |
| [drift-picture](#drift-picture) | molecule | A picture of one kind of drift going from out of line to in register, as it is scrolled into view: one section rebuilt three ways (architecture), twelve different buttons (design), or a field the backend renamed (contract). |
| [layers-picture](#layers-picture) | molecule | A picture of how the system fits together: four layers each register into one state registry through the check, and a web socket sends every change back out to everyone who subscribed, the layers themselves included. On a loop, a change travels in and fans out. A dashed box is decided and not built yet. |
| [lightbox](#lightbox) | molecule | A picture that opens full size over the page when pressed. It is drawn like the image block, with a small button on its corner that opens the full view, and pressing the picture does the same. The full view is a dialog: focus goes into it, Escape or its close button closes it, pressing outside the picture closes it, and focus goes back to the button. The page behind it is dimmed, and may be blurred by a step of the blur scale. Its open and close buttons may take a tap size, a step of the tap scale. |
| [menu](#menu) | molecule | A button that opens a list of actions, such as "Edit", "Duplicate" and "Delete". Each item is a button with its own action, the same as any button. It is for actions, not for going to pages (use links in a navigation) and not for picking a value (use a select). The arrow keys, Home, End and typing a letter move between items, Escape closes it, and Tab carries on. |
| [mosaic](#mosaic) | molecule | A picture: a mosaic of square tiles that start a little out of line and settle into exact alignment, once, when it is first drawn. It is filled with the brand's settings, so it takes any brand. |
| [pagination](#pagination) | molecule | Links to the other pages of a long list, with the page being shown marked. Its items are links, not buttons, because each page has its own address: a link works without script, opens in a new tab, can be shared, and keeps the Back button honest. |
| [popover](#popover) | molecule | A panel tied to a button that opens beside it, and holds anything, including things to press. It is not a window: the page behind it stays reachable. Escape or a click away closes it, and focus goes back to the button. Use a tooltip for a short note, and a dialog for something that must be dealt with first. Its button may take its own tap size, a step of the tap scale, without changing what the panel holds. |
| [segmented](#segmented) | molecule | One choice out of a few, drawn as joined segments, such as month or year. Give it radio blocks with the same name. The chosen segment is marked by a heavier edge and bold words as well as by colour. |
| [sortable-list](#sortable-list) | molecule | A list a person can put in order. Give it one block for each item. Every item has move up and move down buttons, Alt with the Up and Down keys moves the item that has focus, and dragging an item is a third way. A spoken update says where the item went. Dragging is never the only way. The block never moves or wraps the blocks it is given: it draws the order it shows with CSS, keeps its own buttons in the shown order so Tab and a screen reader follow it, and raises reorder with where the item came from and went to and the new order of the children. The page keeps its own list in step and draws the children in that order. Items should hold words, not controls. Its move buttons are drawn compact, or at their own tap size, a step of the tap scale. |
| [tabs](#tabs) | molecule | A row of tabs that chooses one panel to show out of several. The room between the tabs, to each side of a tab's words and after its number are steps of the space scale, each of which may change at each screen size, so three tabs fit on one line on a phone. Give it disclosure blocks: each one's summary is the words on its tab, and what is inside it is the panel. The disclosure itself is not drawn. The Left and Right keys move to the next tab and choose it, and Home and End go to the first and last. Use an accordion when the sections may stay open together. |
| [tooltip](#tooltip) | molecule | A short note that shows while the thing it describes is pointed at or has keyboard focus. It holds words only, never something to press. |
| [wordmark](#wordmark) | molecule | The product's name drawn as a mark: a small register mark, the name in the heading typeface with its last part set apart in the brand's highlight colour, and the tagline under it in small capitals. It names the product. It is not a heading. |

## Organisms

| Name | Level | Purpose |
|---|---|---|
| [navbar](#navbar) | organism | The bar across the top of a site: a brand, the links and the actions, such as sign in. On a bar too narrow for the links they fold away behind a menu button, and the same links open under it. The bar's own width decides, not the screen's. Its menu button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links and actions the page puts in it. |
| [sidebar](#sidebar) | organism | A navigation down the side of a page, with its links in groups that have headings, and the page being shown marked. A button folds it away. Give it heading and link blocks in order: a heading starts a group and the links after it belong to that group. Its fold button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links the page puts in it. |

## Atoms in detail

### amount

A number or a sum of money, written the way the page's language writes it.

- **Level:** atom
- **Web element:** `<ir-amount>`, exported as `IrAmount`
- **Other names:** `money`, `price`, `currency`
- **Drawn by:** web
- **Control:** `<data>`, made once and kept
- **Defined in:** `definition/blocks/amount.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | number |  | yes |  |
| `kind` | any | `number`, `money`, `percent` | no |  |
| `currency` | string |  | no | The three-letter code of the currency, such as EUR. Needed for money. |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `align` | any | `start`, `center`, `end` | no |  |
| `numbers` | any | `tabular`, `proportional` | no |  |

### announce

Tells a screen reader about a change it cannot see.

- **Level:** atom
- **Web element:** `<ir-announce>`, exported as `IrAnnounce`
- **Other names:** `live-region`, `status-message`
- **Drawn by:** web
- **Control:** `<output>`, made once and kept
- **Defined in:** `definition/blocks/announce.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `urgency` | any | `polite`, `now` | no | With polite, it waits for the screen reader to finish. With now, it cuts in. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The words to read aloud. They are read each time they change. |

### audio

A sound recording.

- **Level:** atom
- **Web element:** `<ir-audio>`, exported as `IrAudio`
- **Other names:** `audio-player`
- **Drawn by:** web
- **Control:** `<audio>`, made once and kept
- **Defined in:** `definition/blocks/audio.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `src` | string |  | yes | The address of the recording. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

### avatar

A person's picture, or their initials.

- **Level:** atom
- **Web element:** `<ir-avatar>`, exported as `IrAvatar`
- **Other names:** `profile-picture`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/blocks/avatar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `src` | string |  | no | The address of the picture. Without it the initials are shown. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `name` | plain | yes | The person's name. Read aloud by screen readers. Required. |
| `initials` | plain | no | One or two letters to show when there is no picture. |

### badge

A short label that marks a status or a role.

- **Level:** atom
- **Web element:** `<ir-badge>`, exported as `IrBadge`
- **Other names:** `pill`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/blocks/badge.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the badge says. |

### bar

A bar that stays fixed to the top or the bottom of the page while the rest scrolls, such as a header or a row of actions. It sits above the page and below badges, drawers, dialogs and toasts. It tells the page how much room it takes, so a focused control is never hidden under it. A page may have one bar on each edge.

- **Level:** atom
- **Web element:** `<ir-bar>`, exported as `IrBar`
- **Other names:** `sticky-header`, `sticky-bar`, `action-bar`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/bar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `stick` | any | `top`, `bottom` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### brand-section

Puts everything inside it in a named brand, so one page can show more than one brand.

- **Level:** atom
- **Web element:** `<ir-brand-section>`, exported as `IrBrandSection`
- **Other names:** `theme-section`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/brand-section.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `brand` | string (brand) |  | yes | The id of the brand, as listed in inregister.json. |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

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
- **Defined in:** `definition/blocks/busy.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `small`, `regular`, `large`, `huge` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

### button

Starts an action when pressed.

- **Level:** atom
- **Web element:** `<ir-button>`, exported as `IrButton`
- **Other names:** `btn`
- **Drawn by:** web
- **Control:** `<button>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/button.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `submits` | boolean |  | no | Makes this the button that sends the form it sits in. |
| `density` | any | `compact`, `regular` | no |  |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `text` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. Without it the button takes the brand's button case. The words stay as written for a screen reader. |
| `icon` | string (icon) |  | no | An icon drawn beside the label, by name from the brand's icon set. It is hidden from a screen reader, which reads the label. |
| `iconplace` | any | `start`, `end` | no | Which side of the label the icon is drawn on. Start is the default. An arrow at the end turns round in a language read right to left. |
| `iconsize` | any | `small`, `regular`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `cardhover` | any | `none`, `nudge` | no | What the button's icon does when the card it sits in is hovered or something in it has focus. With nudge the icon slides a little toward the reading end, by the brand's nudge, and the words stay still. The move does not run for a person who asked for less motion. The default is none. |
| `reach` | any | `tap`, `words` | no | How tall a text button is. Tap keeps the tap height. Words makes it only as tall as its words, which may be under 24px: WCAG 2.2 allows that only when a 24px circle round it touches no other target (2.5.8), and the WCAG gate measures that on every page. Only for the text emphasis, with no density and no tap. Tap is the default. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `iconplace` needs `icon`. It places an icon, so it needs one.
- `cardhover: nudge` needs `icon`. Only the icon moves, so with no icon nothing would.
- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `iconsize` needs `icon`. It sizes an icon, so it needs one.
- `icontone` needs `icon`. It colours an icon, so it needs one.
- `icontone` needs `emphasis: secondary` or `emphasis: quiet` or `emphasis: text`. A tone is held on the page's surfaces, not on a fill.
- `reach: words` needs `emphasis: text`. Only a text button may be that short.
- `reach: words` cannot go with `density`. Both set how tall the button is.
- `reach: words` cannot go with `tap`. Both set how large the target is.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button says. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `press` | nothing |

### card

A framed surface that holds other blocks. It is the group its parts react to: a link or an icon in it set with cardhover reacts when the card is hovered or something in it has focus.

- **Level:** atom
- **Web element:** `<ir-card>`, exported as `IrCard`
- **Other names:** `panel`, `surface`, `tile`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/card.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `emphasis` | any | `normal`, `picked`, `plain`, `dashed` | no |  |
| `picked` | boolean |  | no | Marks the card as the one the person chose. |
| `react` | any | `none`, `lift` | no | How the card answers a pointer and the keyboard. With lift, hovered or with focus inside it, its edge and shadow change and it rises, and pressed it settles, all from the brand's card hover settings. It does not move for a person who asked for less motion. Use it on a card that holds a link set to cover, so the whole card is one press target. The default is none. |
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### checkbox

One yes or no.

- **Level:** atom
- **Web element:** `<ir-checkbox>`, exported as `IrCheckbox`
- **Other names:** `tickbox`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/checkbox.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | What is sent when it is ticked. |
| `checked` | boolean |  | no | Whether it starts ticked. |
| `mixed` | boolean |  | no | Shows the in-between state, such as a select-all box when only some of its boxes are ticked. It is the input's own indeterminate state, so a screen reader says "mixed". The first press settles it. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `field` | string |  | no | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the checkbox. Pressing the words ticks it too. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: boolean |

### close-button

Closes the dialog or panel it sits in. Its spoken label is required. It is drawn like a button with a close symbol. With the text emphasis it is the bare symbol, and its tone may be a step of the brand's tones.

- **Level:** atom
- **Web element:** `<ir-close-button>`, exported as `IrCloseButton`
- **Other names:** `dismiss-button`
- **Drawn by:** web
- **Control:** `<button>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/close-button.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `text` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `iconsize` | any | `small`, `regular`, `large`, `huge` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `icontone` needs `emphasis: secondary` or `emphasis: quiet` or `emphasis: text`. A tone is held on the page's surfaces, not on a fill.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

**Events**

| Name | Carries |
|---|---|
| `press` | nothing |

### code-sample

Shows a piece of code or a file's contents exactly as written.

- **Level:** atom
- **Web element:** `<ir-code-sample>`, exported as `IrCodeSample`
- **Other names:** `code-block`, `pre`
- **Drawn by:** web
- **Control:** `<pre>`, made once and kept
- **Defined in:** `definition/blocks/code-sample.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `code` | plain | yes | The code to show. Line breaks and spaces are kept. |

### colour-field

Pick a colour. It uses the browser's own colour control.

- **Level:** atom
- **Web element:** `<ir-colour-field>`, exported as `IrColourField`
- **Other names:** `color-field`, `color-picker`, `colour-picker`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/colour-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | A colour such as #336699. |
| `tap` | any | `compact`, `roomy` | no |  |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### columns

Lays blocks out in columns: equal ones, a set number at each of Tailwind's breakpoints or as many as the space allows, or two side by side in a set proportion from a screen size it names, one of which may stay in view while the other scrolls. Its widest and its space may be steps that change with the screen.

- **Level:** atom
- **Web element:** `<ir-columns>`, exported as `IrColumns`
- **Other names:** `grid`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/columns.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `min` | any | `regular`, `wide`, `full` | no | How wide a column must be before another fits beside it. With full, every block takes the whole width. |
| `columns` | string (columns) |  | no | How many columns, written the Tailwind way. Follows the screen ("1 md:2 xl:3"), the nearest container ("1 @md:2"), or a container named in the page or a composite ("1 @3xl/page:2"). Without it, as many as fit. |
| `proportions` | any | `1:1`, `1:2`, `1:3`, `2:1`, `3:1` | no | Two columns side by side in this proportion, from the screen size split names (md when it is left out), and one column below it. 1:3 is a quarter beside three quarters. With proportions, min and columns are not used. |
| `split` | any | `sm`, `md`, `lg`, `xl`, `2xl` | no | With proportions, the screen size from which the two columns sit side by side, one of Tailwind's breakpoints. Below it they are one column. The default is md. |
| `frame` | any | `narrow`, `regular`, `wide`, `wider` | no |  |
| `stick` | any | `none`, `first`, `last` | no | With proportions, the column that stays in view while the other scrolls past it, below any sticky bar at the top. Only while the columns sit side by side. The default is none. |
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `split` needs `proportions`. It says from which screen size the two proportioned columns sit side by side, so it does nothing without proportions.
- `stick` needs `proportions`. Only one of two proportioned columns can stay in view, so it does nothing without proportions.
- `proportions` cannot go with `min`. With proportions there are two columns in that proportion, so a least width is not used.
- `proportions` cannot go with `columns`. With proportions there are two columns in that proportion, so a count of columns is not used.

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### container

Holds what is inside to a set width, centred: stepping up at Tailwind's breakpoints like Tailwind's container, or to a step of the brand's frame scale, the width a design measures. Its padding may change with the screen.

- **Level:** atom
- **Web element:** `<ir-container>`, exported as `IrContainer`
- **Other names:** `wrapper`, `page-width`, `max-width`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/container.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `max` | any | `sm`, `md`, `lg`, `xl`, `2xl`, `full` | no | The widest it grows: the width of one of Tailwind's breakpoints, or the full width. |
| `widen` | any | `step`, `fill` | no | How it grows toward max. With step it jumps to the width of each of Tailwind's breakpoints as the screen passes it, like Tailwind's container. With fill it takes the whole width it is given, up to max, such as a page capped at 2xl. The default is step. |
| `frame` | any | `narrow`, `regular`, `wide`, `wider` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `frame` cannot go with `max`. Both say how wide the container grows, so only one of them can.
- `frame` cannot go with `widen: step`. A frame takes the whole width it is given up to its step, so it cannot also jump from breakpoint to breakpoint.

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### date-field

A field for a date. It uses the browser's own date control.

- **Level:** atom
- **Web element:** `<ir-date-field>`, exported as `IrDateField`
- **Other names:** `date-picker`, `datepicker`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/date-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | A date such as 2026-12-07. |
| `min` | string |  | no |  |
| `max` | string |  | no |  |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### date-time

A date or time, written the way the page's language writes it.

- **Level:** atom
- **Web element:** `<ir-date-time>`, exported as `IrDateTime`
- **Other names:** `timestamp`, `time`
- **Drawn by:** web
- **Control:** `<time>`, made once and kept
- **Defined in:** `definition/blocks/date-time.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | yes | The moment in the standard form, such as 2026-12-07 or 2026-12-07T09:30:00Z. |
| `show` | any | `date`, `time`, `both` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `align` | any | `start`, `center`, `end` | no |  |
| `clamp` | any | `1`, `2`, `3`, `4`, `5`, `6` | no |  |
| `truncate` | boolean |  | no | Cuts the words at one line, with an ellipsis. The same as clamp 1. |
| `numbers` | any | `tabular`, `proportional` | no |  |

### disclosure

Words that open to show more. The browser's own details and summary, so it works with the keyboard and a screen reader and needs no script.

- **Level:** atom
- **Web element:** `<ir-disclosure>`, exported as `IrDisclosure`
- **Other names:** `details`, `collapse`, `collapsible`, `spoiler`
- **Drawn by:** web
- **Control:** `<details>`, made once and kept
- **Defined in:** `definition/blocks/disclosure.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no | Whether it is open. The page can change it at any time, and the person opening or closing it sets it too; that is raised as change. |
| `group` | string |  | no | Disclosures with the same group open one at a time. It is the browser's own name for a details element. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `summary` | plain | yes | What is pressed to open or close it. Required, because nothing else names the control. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `change` | `open`: boolean |

### divider

A line between two sections. It runs the full width unless given a length. Inside a row set to grow it, it fills the rest of the row, such as the space after a title. A solid line is the brand's line colour, or a step of the brand's tones when given one, such as a coloured rule under a title.

- **Level:** atom
- **Web element:** `<ir-divider>`, exported as `IrDivider`
- **Other names:** `separator`, `rule`, `hr`
- **Drawn by:** web
- **Control:** `<hr>`, made once and kept
- **Defined in:** `definition/blocks/divider.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `length` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `line` | any | `solid`, `gradient` | no | How the line is filled. Solid is the brand's line colour, or the tone when one is given. Gradient blends from the brand's rule gradient start colour to its end colour, and turns round in a language that reads the other way, and takes no tone. The default is solid. |

### field-error

Says what is wrong with a field. It is read out with the field, and marks the field as not valid. It has a live role, so an error that appears after the page has loaded is spoken.

- **Level:** atom
- **Web element:** `<ir-field-error>`, exported as `IrFieldError`
- **Other names:** `error-message`, `validation-message`
- **Drawn by:** web
- **Control:** `<p>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/field-error.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `for` | string (field) |  | yes | The "field" setting of the field this belongs to. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | What is wrong. |

### field-group

A set of fields that belong together, with a title.

- **Level:** atom
- **Web element:** `<ir-field-group>`, exported as `IrFieldGroup`
- **Other names:** `fieldset`
- **Drawn by:** web
- **Control:** `<fieldset>`, made once and kept
- **Defined in:** `definition/blocks/field-group.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `legend` | plain | yes | The title of the set. Read aloud before each field in it. |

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
- **Defined in:** `definition/blocks/field-hint.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `for` | string (field) |  | yes | The "field" setting of the field this belongs to. |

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
- **Defined in:** `definition/blocks/field-label.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `for` | string (field) |  | yes | The "field" setting of the field this belongs to. |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `align` | any | `start`, `center`, `end` | no |  |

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
- **Defined in:** `definition/blocks/figure.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | The caption. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### file-field

Choose a file to send. It uses the browser's own file control.

- **Level:** atom
- **Web element:** `<ir-file-field>`, exported as `IrFileField`
- **Other names:** `file-upload`, `upload`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/file-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `accept` | string |  | no | The kinds of file allowed, such as image/* or .pdf. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `tap` | any | `compact`, `roomy` | no |  |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### form

Gathers fields and sends them. Pressing Enter in a field sends it.

- **Level:** atom
- **Web element:** `<ir-form>`, exported as `IrForm`
- **Other names:** none
- **Drawn by:** web
- **Control:** `<form>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/form.json`

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `submit` | nothing |

### heading

A heading. Rank 1 is the page's own title, and a page has exactly one. The other ranks are for sections. The rank is where it sits in the outline; size, leading and the other looks are how it is drawn, so any rank can wear any step.

- **Level:** atom
- **Web element:** `<ir-heading>`, exported as `IrHeading`
- **Other names:** `title`, `header`
- **Drawn by:** web
- **Control:** `<h2>`, made once and kept; made again when `rank` changes
- **Defined in:** `definition/blocks/heading.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rank` | any | `1`, `2`, `3`, `4` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. Without it the heading takes its rank's case from the brand. The words stay as written for a screen reader. |
| `align` | any | `start`, `center`, `end` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The words of the heading. |

### hidden-text

Words read aloud by a screen reader and not shown.

- **Level:** atom
- **Web element:** `<ir-hidden-text>`, exported as `IrHiddenText`
- **Other names:** `visually-hidden`, `sr-only`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/blocks/hidden-text.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The words to read aloud. |

### highlight

Marks words as found or important.

- **Level:** atom
- **Web element:** `<ir-highlight>`, exported as `IrHighlight`
- **Other names:** `mark`
- **Drawn by:** web
- **Control:** `<mark>`, made once and kept
- **Defined in:** `definition/blocks/highlight.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The words to mark. |

### icon

A small symbol.

- **Level:** atom
- **Web element:** `<ir-icon>`, exported as `IrIcon`
- **Other names:** `glyph`, `svg`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/blocks/icon.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string (icon) |  | yes |  |
| `framed` | boolean |  | no | Draws the symbol in a soft square or circle, in the brand's avatar shape. For a symbol that leads a message or an empty page. |
| `cardhover` | any | `none`, `nudge`, `action` | no | What the icon does when the card it sits in is hovered or something in it has focus. With nudge it slides a little toward the reading end, by the brand's nudge, as an arrow does. With action it takes the action colour. The move does not run for a person who asked for less motion. The default is none. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | What a screen reader says. Give it when the icon carries meaning. Without it the icon is hidden from screen readers. |

### icon-button

A button that shows only an icon. Its spoken label is required.

- **Level:** atom
- **Web element:** `<ir-icon-button>`, exported as `IrIconButton`
- **Other names:** none
- **Drawn by:** web
- **Control:** `<button>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/icon-button.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `icon` | string (icon) |  | yes |  |
| `density` | any | `compact`, `regular` | no |  |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `text` | no |  |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `press` | nothing |

### image

A registered picture or logo, drawn by its name, or a picture whose address and alt text come from content or from a call's answer, from a host the definition lists. The registry holds a registered picture's file, size, alt text and a picture for each brand that has its own. A picture may sit on a backing, one of the brand's surfaces, with room round it, so a dark logo can be read on a dark card. It may be cut to a height, placed in its box, and be a link to its full size in a new tab.

- **Level:** atom
- **Web element:** `<ir-image>`, exported as `IrImage`
- **Other names:** `img`, `picture`, `photo`
- **Drawn by:** web
- **Control:** `<img>`, made once and kept
- **Defined in:** `definition/blocks/image.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string (image) |  | no |  |
| `picture` | { src: string, alt: string, width?: number, height?: number } |  | no | A picture from content or from a call's answer, bound with $bind and never typed in (0031, 0048). Its address must be https: on a host in pictureHosts in inregister.json. Its alt text is required. Give either name or picture, not both. |
| `fit` | any | `cover`, `contain` | no |  |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `width` | any | `icon`, `avatar`, `thumb`, `card`, `full` | no |  |
| `maxheight` | any | `short`, `regular`, `tall` | no |  |
| `place` | any | `center`, `top`, `bottom`, `start`, `end`, `top-start`, `top-end`, `bottom-start`, `bottom-end` | no | Where the picture sits in its box. A picture with a ratio, a width or a height cap is placed inside its frame, such as top for a screenshot cut from the top. A picture that keeps its own shape moves to the start, middle or end of its line, such as end for a logo in a corner. Start and end follow the reading direction. |
| `ring` | any | `none`, `thin`, `thick` | no |  |
| `glow` | any | `none`, `soft`, `strong` | no |  |
| `backing` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `fullsize` | boolean |  | no | The picture is a link to its own file, named by its alt text. With opens set to new it opens in a new window. A decorative picture is never a link. |
| `opens` | any | `here`, `new` | no | Where the link opens. Here, the default, is this window. New is a new window or tab: the link carries rel noopener noreferrer, a screen reader hears the newwindowlabel words after its name, and a block that shows icons draws the brand's new window symbol after its words. It needs newwindowlabel. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `opens: new` needs `newwindowlabel`. A person who cannot see a new window open must be told first, so a link that opens one always has its words.
- `opens` needs `fullsize`. Only a picture that is a link to its full size opens anywhere.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `newwindowlabel` | plain | no | Read out when it opens a new window. |

**Events**

| Name | Carries |
|---|---|
| `load` | nothing |
| `error` | nothing |

### inline-code

A word or two of code inside a sentence.

- **Level:** atom
- **Web element:** `<ir-inline-code>`, exported as `IrInlineCode`
- **Other names:** `code`
- **Drawn by:** web
- **Control:** `<code>`, made once and kept
- **Defined in:** `definition/blocks/inline-code.json`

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
- **Defined in:** `definition/blocks/key.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What is written on the key. |

### layer

Draws blocks on top of each other in one place, such as a badge over a picture. Each slot puts what is in it at one spot: fill, top-start, top, top-end, start, center, end, bottom-start, bottom or bottom-end. Start and end follow the reading direction. Later slots are drawn on top of earlier ones.

- **Level:** atom
- **Web element:** `<ir-layer>`, exported as `IrLayer`
- **Other names:** `zstack`, `stack-on-top`, `stack-over`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/layer.json`

**Slots:** `fill`, `top-start`, `top`, `top-end`, `start`, `center`, `end`, `bottom-start`, `bottom`, `bottom-end`

**Children:** `free`: the page may do anything to the children

### link

Goes to another page.

- **Level:** atom
- **Web element:** `<ir-link>`, exported as `IrLink`
- **Other names:** `anchor`, `hyperlink`
- **Drawn by:** web
- **Control:** `<a>`, made once and kept
- **Defined in:** `definition/blocks/link.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `to` | string (route) |  | yes | The route of the page to go to. |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `cover` | boolean |  | no | The link covers the card it sits in, so a press anywhere on the card follows it. Other controls in the card can still be pressed on their own. Give a card one link set to cover at most. |
| `cardhover` | any | `none`, `nudge`, `action` | no | What the link does when the card it sits in is hovered or something in it has focus. With nudge it slides a little toward the reading end, by the brand's nudge. With action its words take the action colour. The move does not run for a person who asked for less motion. The default is none. |
| `opens` | any | `here`, `new` | no | Where the link opens. Here, the default, is this window. New is a new window or tab: the link carries rel noopener noreferrer, a screen reader hears the newwindowlabel words after its name, and a block that shows icons draws the brand's new window symbol after its words. It needs newwindowlabel. |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. The words stay as written for a screen reader. |
| `icon` | string (icon) |  | no | An icon drawn beside the label, by name from the brand's icon set. It is hidden from a screen reader, which reads the label. |
| `iconplace` | any | `start`, `end` | no | Which side of the label the icon is drawn on. Start is the default. An arrow at the end turns round in a language read right to left. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `iconplace` needs `icon`. It places an icon, so it needs one.
- `opens: new` needs `newwindowlabel`. A person who cannot see a new window open must be told first, so a link that opens one always has its words.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the link says. |
| `newwindowlabel` | plain | no | Read out when it opens a new window. |

**Events**

| Name | Carries |
|---|---|
| `navigate` | `to`: string |

### list

A list of items: bulleted, numbered, bare, or inline, where the items run on in one line with a separator between them and none after the last. The separator is in the muted colour, or a step of the brand's tones.

- **Level:** atom
- **Web element:** `<ir-list>`, exported as `IrList`
- **Other names:** `bullet-list`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `kind` | any | `bullets`, `numbered`, `bare`, `inline` | no | How the items are drawn: one under another with a bullet, with a number or with nothing, or inline, in one line that wraps, with the separator between them. The default is bullets. |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `separatortone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `separator` needs `kind: inline`. The separator is drawn between items that run on in one line, so it does nothing in a list drawn one item under another.
- `separatortone` needs `separator`. The separator tone colours the separator between the items, so it does nothing in a list with no separator.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `separator` | plain | no | With kind inline, what is shown between two items, such as a middle dot or a slash. It is never shown after the last item, and a screen reader does not say it: the list says how many items it has. |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### masonry

Lays out blocks of different heights in columns, each column packed close with no gaps, like a wall of bricks.

- **Level:** atom
- **Web element:** `<ir-masonry>`, exported as `IrMasonry`
- **Other names:** `masonry-grid`, `pinterest-grid`, `brick-layout`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/masonry.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `columns` | string (columns) |  | yes | How many columns, written the Tailwind way. Follows the screen ("1 md:2 xl:3"), the nearest container ("1 @md:2"), or a container named in the page or a composite ("1 @3xl/page:2"). |
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `fill` | any | `shortest`, `in-turn` | no | Where the next block goes: in the column that ends highest, or in the next column along. |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

**Not a copy of**

- [columns](#columns): columns lines blocks up in rows, so a short block leaves a gap under it. masonry packs each column, so blocks of different heights fit together.

### meter

A reading within a known range, such as storage used.

- **Level:** atom
- **Web element:** `<ir-meter>`, exported as `IrMeter`
- **Other names:** `gauge`
- **Drawn by:** web
- **Control:** `<meter>`, made once and kept
- **Defined in:** `definition/blocks/meter.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | number |  | yes |  |
| `min` | number |  | no |  |
| `max` | number |  | no |  |
| `low` | number |  | no | Below this the reading counts as low. |
| `high` | number |  | no | Above this the reading counts as high. |
| `optimum` | number |  | no | The best reading. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

### number-field

A field for a number.

- **Level:** atom
- **Web element:** `<ir-number-field>`, exported as `IrNumberField`
- **Other names:** `number-input`, `stepper`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/number-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | number |  | no |  |
| `min` | number |  | no |  |
| `max` | number |  | no |  |
| `step` | number |  | no |  |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: number |

### option

One choice inside a select or a list of suggestions.

- **Level:** atom
- **Web element:** `<ir-option>`, exported as `IrOption`
- **Other names:** none
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/option.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | string |  | yes | What is sent when this choice is picked. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the choice says. |

### option-group

A named group of options, such as buttons or ticks, that a listbox, a menu or a pick-one behaviour can sit on. It lays its options out one under another or side by side, and a screen reader says its name when focus enters it. It is a group until a behaviour tells it otherwise: the behaviour sets its role, and the group never takes it back. It holds no choice of its own and moves no focus.

- **Level:** atom
- **Web element:** `<ir-option-group>`, exported as `IrOptionGroup`
- **Other names:** `choice-group`, `options`, `listbox-base`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/option-group.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `direction` | any | `column`, `row` | no | Whether the options stand one under another (column) or side by side, wrapping when there is no room (row). The default is column. |
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The name of the group. A screen reader says it when focus first enters the group. |

**Slots:** `options`

**Children:** `free`: the page may do anything to the children

### outside-link

Goes to an address on another site, or gets a file. It can look like a link or like a button.

- **Level:** atom
- **Web element:** `<ir-outside-link>`, exported as `IrOutsideLink`
- **Other names:** `external-link`, `download-link`, `link-button`
- **Drawn by:** web
- **Control:** `<a>`, made once and kept
- **Defined in:** `definition/blocks/outside-link.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `href` | string |  | yes | The address. It must start with https:, http:, mailto:, tel:, / or #. |
| `look` | any | `link`, `button` | no | Drawn as words with a line under them, or like a button. |
| `emphasis` | any | `primary`, `secondary`, `quiet`, `danger`, `text` | no |  |
| `download` | boolean |  | no | Asks the browser to save the file rather than show it. Browsers only do this for files on the same site. |
| `opens` | any | `here`, `new` | no | Where the link opens. Here, the default, is this window. New is a new window or tab: the link carries rel noopener noreferrer, a screen reader hears the newwindowlabel words after its name, and a block that shows icons draws the brand's new window symbol after its words. It needs newwindowlabel. |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn. The words stay as written for a screen reader. |
| `underline` | any | `line`, `none` | no | Whether the link look has a line under its words. None is allowed only with a bold or heavy weight, so the link is still marked by more than colour (WCAG 1.4.1). Line is the default. The button look has no line. |
| `icon` | string (icon) |  | no | An icon drawn beside the label, by name from the brand's icon set. It is hidden from a screen reader, which reads the label. |
| `iconplace` | any | `start`, `end` | no | Which side of the label the icon is drawn on. Start is the default. An arrow at the end turns round in a language read right to left. |
| `iconsize` | any | `small`, `regular`, `large`, `huge` | no |  |
| `icontone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `show` | any | `words`, `icon-only` | no | With icon-only only the icon is seen. The words are still required, and a screen reader still reads them, so the link keeps its name. The link stays the brand's tap size. Words is the default. |
| `cover` | boolean |  | no | The link covers the card it sits in, so a press anywhere on the card follows it. Other controls in the card can still be pressed on their own. Give a card one link set to cover at most. |
| `cardhover` | any | `none`, `nudge`, `action` | no | What the link does when the card it sits in is hovered or something in it has focus. With nudge it slides a little toward the reading end, by the brand's nudge. With action its words take the action colour. The move does not run for a person who asked for less motion. The default is none. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `emphasis` needs `look: button`. Emphasis is how loud a button is, so it is drawn only on the button look.
- `iconplace` needs `icon`. It places an icon, so it needs one.
- `show: icon-only` needs `icon`. With the words hidden and no icon, nothing would be seen.
- `cardhover: action` cannot go with `look: button`. The action colour would paint over the button's own colours.
- `opens: new` needs `newwindowlabel`. A person who cannot see a new window open must be told first, so a link that opens one always has its words.
- `underline: none` needs `weight: bold` or `weight: heavy`. With no line under it, a link must still be marked by more than colour, so its words are drawn bold or heavier (WCAG 1.4.1).
- `underline: none` cannot go with `look: button`. The button look has no line to take off.
- `iconsize` needs `icon`. It sizes an icon, so it needs one.
- `icontone` needs `icon`. It colours an icon, so it needs one.
- `icontone` cannot go with `emphasis: primary` or `emphasis: danger`. A tone is held on the page's surfaces, not on a fill.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the link says. It should say where it goes or what it gets. With show set to icon-only it is not seen, but it is still read out, so it names the link. |
| `newwindowlabel` | plain | no | Read out when it opens a new window. |

**Not a copy of**

- [link](#link): link goes to a page of this site, and the check proves the page exists. outside-link goes to an address the check cannot know, so it is kept apart.
- [button](#button): A button starts an action on this page. outside-link goes somewhere, even when it looks like a button.

### overlay

The browser's own modal window, drawn once and kept, with a slot for what it holds. It does only what the browser does: while open, the page behind it is out of reach, and Escape closes it. It holds no open state of its own: the overlay stack does. Give it a handle, and it registers into the stack by that handle; the page opens it with { "open": "<handle>" }, and it asks the stack to close itself when the browser closes it, when it is dismissed, or on { "close": "<handle>" }. A second overlay opens on top of it only when marked stacking, such as a confirm. It has no title or close button of its own: put them in it, and name it with a label, or with labelledby pointing at the handle of a heading inside it. Its width is a step of the panel scale, its padding a step of the space scale, its corners a step of the radius scale, and the page behind it may be blurred by a step of the blur scale. It moves in and out with the brand's motion, and stays still for a person who asked for less.

- **Level:** atom
- **Web element:** `<ir-overlay>`, exported as `IrOverlay`
- **Other names:** `modal-surface`, `top-layer`, `dialog-element`
- **Drawn by:** web
- **Control:** `<dialog>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/overlay.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no | Whether it is shown. The overlay stack sets it, and a page never does (IR147). Changing it to true opens it as the browser's modal window, and changing it to false closes it. |
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `labelledby` | string |  | no | The id of the heading inside that names it, by that heading's handle: "@handle.title". Give this or a label (IR149). |
| `stacking` | boolean |  | no | Whether it may open on top of another open overlay, such as a confirm on top of an edit dialog. Left out, the overlay stack refuses it while another is open. |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `width: full` cannot go with `round`. An overlay at the full width fills the whole screen edge to edge, so rounded corners would only cut its corners off the screen.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | The name a screen reader gives the overlay. Leave it out only when labelledby points at a heading inside it. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `close` | nothing |

### placeholder

A grey shape that stands in for content still loading.

- **Level:** atom
- **Web element:** `<ir-placeholder>`, exported as `IrPlaceholder`
- **Other names:** `skeleton`, `shimmer`
- **Drawn by:** web
- **Control:** `<div>`, made once and kept
- **Defined in:** `definition/blocks/placeholder.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `shape` | any | `line`, `block`, `circle` | no |  |

### progress

How far along a task is.

- **Level:** atom
- **Web element:** `<ir-progress>`, exported as `IrProgress`
- **Other names:** `progress-bar`
- **Drawn by:** web
- **Control:** `<progress>`, made once and kept
- **Defined in:** `definition/blocks/progress.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `value` | number |  | no | How far it has got. Leave it out when that is not known. |
| `max` | number |  | no | The value that means finished. |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |

### quote

A quotation, with its source.

- **Level:** atom
- **Web element:** `<ir-quote>`, exported as `IrQuote`
- **Other names:** `blockquote`
- **Drawn by:** web
- **Control:** `<figure>`, made once and kept
- **Defined in:** `definition/blocks/quote.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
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

One choice out of a few. Radios with the same name work as a set.

- **Level:** atom
- **Web element:** `<ir-radio>`, exported as `IrRadio`
- **Other names:** `radio-button`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/radio.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | yes | What is sent when this one is chosen. |
| `checked` | boolean |  | no | Whether it starts chosen. |
| `field` | string |  | no | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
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
- **Defined in:** `definition/blocks/ratio-box.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `cap` | any | `none`, `screen` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### region

A named part of a page: header, navigation, main, side, footer or search.

- **Level:** atom
- **Web element:** `<ir-region>`, exported as `IrRegion`
- **Other names:** `landmark`, `section`
- **Drawn by:** web
- **Control:** `<main>`, made once and kept; made again when `kind` changes
- **Defined in:** `definition/blocks/region.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `kind` | any | `header`, `navigation`, `main`, `side`, `footer`, `search` | yes |  |
| `anchor` | string |  | no | A name a skip-link can jump to. |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | no | What a screen reader calls the region. Give it when a page has two of the same kind. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### rich-text

Paragraphs, headings, lists and pictures, with bold, emphasis, links and line breaks, drawn from structured content, never from markup. Its pictures may share one look: a backing, room round them, a corner and an edge.

- **Level:** atom
- **Web element:** `<ir-rich-text>`, exported as `IrRichText`
- **Other names:** `rich-text-field`, `formatted-text`, `prose`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/rich-text.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `value` | list of { parts?: list of object, heading?: any, item?: any, depth?: any, image?: string, leftOut?: string } |  | yes | The blocks. A block with only parts is a paragraph. `heading` (2 to 6) makes it a heading. `item` makes it an item of a bulleted or numbered list, and `depth` (1 to 3) puts it in a list inside the item before. `image` names a registered image. `leftOut` says, in plain words, what the source had that rich-text does not draw. |
| `picturebacking` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `picturepadding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `pictureround` | any | `none`, `control`, `card`, `round` | no |  |
| `pictureedge` | boolean |  | no | Draws the brand's thin rule round each picture, so a picture reads as a panel of its own. Off when left out. |

**Not a copy of**

- [text](#text): text is one line or paragraph of plain words from a text slot. rich-text is many paragraphs whose words carry their own bold, emphasis and links, and comes from content.

### row

Places blocks side by side when there is room, and stacks them when there is not.

- **Level:** atom
- **Web element:** `<ir-row>`, exported as `IrRow`
- **Other names:** `hstack`, `inline`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `spread` | any | `start`, `center`, `end`, `apart`, `around`, `evenly` | no | Where the items sit along the row and how the room left over is shared: at the start, in the centre or at the end, or spread apart (the first and last at the edges), around (equal room round each item) or evenly (equal room between each item and the edges). The default is start. It fights grow, because a growing item takes the room spread would share out. |
| `align` | any | `start`, `center`, `end`, `baseline`, `stretch` | no | How the items line up across the row: by their tops, their middles, their bottoms, the first line of their words, or stretched to the tallest. Left out, a row with grow set to first lines up by the bottoms (a field beside its button) and any other row by the middles. |
| `grow` | any | `none`, `first`, `second`, `third`, `last` | no | Which one item takes the room the others leave, such as a field beside its button (first) or a divider after a title (second or last). The default is none. |
| `narrow` | any | `stack`, `wrap` | no | What the row does when it is narrow. With stack every item takes a full line. With wrap items keep their own width and share lines. Left out, a row with grow set to first stacks and any other row wraps. |
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `spread` cannot go with `grow: first` or `grow: second` or `grow: third` or `grow: last`. A growing item takes the room that spread would share out, so only one of them can say where the items sit.

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### scroll-box

An area that scrolls inside itself. It may fade its words out above its end, in the colour of the surface it sits on, until it is scrolled to the end.

- **Level:** atom
- **Web element:** `<ir-scroll-box>`, exported as `IrScrollBox`
- **Other names:** `scroll-area`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/scroll-box.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `fade` | any | `page`, `raised`, `overlay`, `inverse` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the area. Required, because the area can be reached with the keyboard. |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### select

Pick one from a list.

- **Level:** atom
- **Web element:** `<ir-select>`, exported as `IrSelect`
- **Other names:** `dropdown`, `picker`
- **Drawn by:** web
- **Control:** `<select>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/select.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | The value of the option picked to start with. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `density` | any | `compact`, `regular` | no |  |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Slots:** `options`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### skip-link

Lets a keyboard user jump past the navigation.

- **Level:** atom
- **Web element:** `<ir-skip-link>`, exported as `IrSkipLink`
- **Other names:** `skip-to-content`
- **Drawn by:** web
- **Control:** `<a>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/skip-link.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `to` | string |  | yes | The "anchor" setting of the region to jump to. |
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
- **Defined in:** `definition/blocks/slider.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | number |  | no |  |
| `min` | number |  | no |  |
| `max` | number |  | no |  |
| `step` | number |  | no |  |
| `tap` | any | `compact`, `roomy` | no |  |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: number |

### spacer

Pushes blocks apart.

- **Level:** atom
- **Web element:** `<ir-spacer>`, exported as `IrSpacer`
- **Other names:** `gap`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/spacer.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `fill`, `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

### stack

Places blocks one under another.

- **Level:** atom
- **Web element:** `<ir-stack>`, exported as `IrStack`
- **Other names:** `vstack`, `column`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/stack.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `push` | any | `none`, `last-down` | no |  |
| `align` | any | `start`, `center` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### status-dot

A small mark for online, away or offline. The marks differ in shape, never in colour alone.

- **Level:** atom
- **Web element:** `<ir-status-dot>`, exported as `IrStatusDot`
- **Other names:** `presence`, `status-indicator`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/blocks/status-dot.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `state` | any | `online`, `away`, `offline` | yes |  |
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |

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
- **Defined in:** `definition/blocks/suggestions.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name a text-field gives as its "suggestions" setting. |

**Slots:** `options`

**Children:** `free`: the page may do anything to the children

### switch

Something that is on or off, and takes effect at once.

- **Level:** atom
- **Web element:** `<ir-switch>`, exported as `IrSwitch`
- **Other names:** `toggle`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/switch.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the value is sent under. |
| `checked` | boolean |  | no | Whether it starts on. |
| `field` | string |  | no | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the switch. Pressing the words flips it too. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: boolean |

### table

Facts in rows and columns. It has a caption and a header for every column. It scrolls sideways inside its own box on a narrow screen.

- **Level:** atom
- **Web element:** `<ir-table>`, exported as `IrTable`
- **Other names:** `data-table`, `grid-table`
- **Drawn by:** web
- **Control:** `<table>`, made once and kept
- **Defined in:** `definition/blocks/table.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `numeric` | string |  | no | The columns that hold numbers, counted from 1 and written with spaces, such as "2 3". Their words sit at the end of the cell. |
| `rowheader` | boolean |  | no | Makes the first cell of every row its header, so a screen reader names the row. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `caption` | plain | yes | Says what the table shows. Required, because it also names the scrolling box for a screen reader. |

**Slots:** `headers`, `cells`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### tag

A label, which may be removed. Without a remove action it is a plain filled chip. With a fill it takes a data colour and the words that go with it. With a tone and no fill, its words and edge take a step of the brand's tones on the surface behind it, such as accent for skill chips. Its remove button is at least 24px each way, or at least a step of the tap scale.

- **Level:** atom
- **Web element:** `<ir-tag>`, exported as `IrTag`
- **Other names:** `chip`
- **Drawn by:** web
- **Control:** `<span>`, made once and kept
- **Defined in:** `definition/blocks/tag.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `fill` | any | `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `edge` | any | `line`, `none` | no | Whether a filled tag has an edge. None takes it off, and is allowed only with a fill: a data fill is held at 3:1 against the page, so the fill still marks the tag. Line is the default. |
| `paddinginline` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `paddingblock` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `edge: none` needs `fill`. With no edge only the fill marks the tag, and only a data fill is held at 3:1 against the page.
- `tap` needs `removelabel`. The tap size is the size of the remove button, so a tag with no remove button has nothing to size.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the tag says. |
| `removelabel` | plain | when `remove` is tied to an action | What a screen reader says for the remove button. The button is drawn only with it, so it is needed when a page ties remove to an action. |

**Events**

| Name | Carries |
|---|---|
| `remove` | nothing |

### term-list

Pairs of a name and its value.

- **Level:** atom
- **Web element:** `<ir-term-list>`, exported as `IrTermList`
- **Other names:** `description-list`, `definition-list`
- **Drawn by:** web
- **Control:** the block itself, made once and kept
- **Defined in:** `definition/blocks/term-list.json`

**Slots:** `names`, `values`

**Children:** `free`: the page may do anything to the children

### text

A line or paragraph of text.

- **Level:** atom
- **Web element:** `<ir-text>`, exported as `IrText`
- **Other names:** `paragraph`, `body-text`
- **Drawn by:** web
- **Control:** `<p>`, made once and kept
- **Defined in:** `definition/blocks/text.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `weight` | any | `regular`, `medium`, `bold`, `heavy` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `tone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `leading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters are drawn: as written, in capitals, in small letters, or with a capital to start each word. The words stay as written for a screen reader. |
| `align` | any | `start`, `center`, `end` | no |  |
| `clamp` | any | `1`, `2`, `3`, `4`, `5`, `6` | no |  |
| `truncate` | boolean |  | no | Cuts the words at one line, with an ellipsis. The same as clamp 1. |
| `numbers` | any | `tabular`, `proportional` | no |  |
| `measure` | any | `narrow`, `regular`, `wide`, `none` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | with blanks | yes | The words. May have blanks filled from data. |

### text-area

Several lines of typed input. It grows with what is typed.

- **Level:** atom
- **Web element:** `<ir-text-area>`, exported as `IrTextArea`
- **Other names:** `textarea`, `multiline-field`
- **Drawn by:** web
- **Control:** `<textarea>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/text-area.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no |  |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### text-field

One line of typed input. Its label is read aloud by screen readers.

- **Level:** atom
- **Web element:** `<ir-text-field>`, exported as `IrTextField`
- **Other names:** `input`, `text-input`, `textbox`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/text-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes |  |
| `kind` | any | `text`, `email`, `search`, `tel`, `url`, `password` | no |  |
| `autocomplete` | any | `name`, `given-name`, `family-name`, `organization`, `organization-title`, `email`, `tel`, `url`, `username`, `new-password`, `current-password`, `street-address`, `postal-code`, `country-name`, `off` | no | What the field asks for, so the browser can fill it in (WCAG 1.3.5). Use it for any field that asks about the person: their name, company, email or phone. A kind of email, tel, url or password already sets one. |
| `field` | string |  | no | The name of the field on the page. A field-hint or field-error with the same "for" is tied to it. |
| `suggestions` | string |  | no | The "name" setting of a suggestions block whose choices the field offers as you type. |
| `density` | any | `compact`, `regular` | no |  |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field. Required, so a field can never be unlabelled. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### time-field

A field for a time. It uses the browser's own time control.

- **Level:** atom
- **Web element:** `<ir-time-field>`, exported as `IrTimeField`
- **Other names:** `time-picker`, `timepicker`
- **Drawn by:** web
- **Control:** `<input>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/time-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `field` | string |  | yes | The name of the field on the page. A field-label, field-hint or field-error with the same "for" is tied to it. |
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | A time such as 09:30. |
| `min` | string |  | no |  |
| `max` | string |  | no |  |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### toggle-button

A button that stays pressed or not pressed.

- **Level:** atom
- **Web element:** `<ir-toggle-button>`, exported as `IrToggleButton`
- **Other names:** none
- **Drawn by:** web
- **Control:** `<button>`, made once and kept
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/toggle-button.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `pressed` | boolean |  | no | Whether it starts pressed. |
| `density` | any | `compact`, `regular` | no |  |
| `disabled` | boolean |  | no | The control cannot be used. It stays in the Tab order and says why, in its reason. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button says. |
| `reason` | plain | no | Why the control is disabled. Shown beside it and read out with it. |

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
- **Defined in:** `definition/blocks/video.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `src` | string |  | yes | The address of the video. |
| `poster` | string |  | no | The address of a picture to show before it plays. |
| `captions` | string |  | no | The address of a captions file. |
| `cap` | any | `none`, `screen` | no |  |
| `fit` | any | `cover`, `contain` | no |  |
| `ratio` | any | `square`, `wide`, `classic`, `tall`, `portrait` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader says. Required, because nothing else names it. |
| `captionslabel` | plain | no | The name of the captions in the player. |

## Molecules in detail

### accordion

A stack of disclosures where only one is open at a time. The browser closes the open one when another opens.

- **Level:** molecule
- **Web element:** `<ir-accordion>`, exported as `IrAccordion`
- **Other names:** `accordion-group`, `stacked-disclosures`
- **Drawn by:** web
- **Made from:** [disclosure](#disclosure)
- **Defined in:** `definition/blocks/accordion.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `many` | boolean |  | no | Lets any number be open at once. |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### alert

A message in the page that stays until it is dealt with. The tone shows as a symbol and a bar down its start edge, and a screen reader hears it as a word, so it never rests on colour alone. It is a named group (its role) and is not spoken unless asked to be. The body slot holds the longer words. The actions slot holds what to press, such as a button or a link, and is left out of the box when it is empty.

- **Level:** molecule
- **Web element:** `<ir-alert>`, exported as `IrAlert`
- **Other names:** `banner`, `callout`, `inline-message`
- **Drawn by:** web
- **Made from:** [icon](#icon), [hidden-text](#hidden-text), [text](#text), [announce](#announce)
- **Defined in:** `definition/blocks/alert.json`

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

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### band

A section that runs the full width of the page in one of the brand's tones: plain, strong (the brand's button colour) or inverse (surface and text swapped). Everything inside reads the brand's settings as usual and comes out right on the tone.

- **Level:** molecule
- **Web element:** `<ir-band>`, exported as `IrBand`
- **Other names:** `section-band`, `stripe`, `full-bleed`
- **Drawn by:** web
- **Made from:** nothing
- **Defined in:** `registered/band.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tone` | any | `plain`, `strong`, `inverse` | no |  |
| `anchor` | string |  | no | A name a link on the same page can jump to, such as start for #start. |

**Slots:** `body`

**Children:** `free`: the page may do anything to the children

### breadcrumb

The way back up from this page to the front of the site: a navigation holding an ordered list of links. The last one is the page being shown.

- **Level:** molecule
- **Web element:** `<ir-breadcrumb>`, exported as `IrBreadcrumb`
- **Other names:** `breadcrumbs`, `trail`
- **Drawn by:** web
- **Made from:** [link](#link)
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/breadcrumb.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Breadcrumb". Required, because a page can hold more than one navigation. |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### change-story

One change told line by line: an agent asks three times and the registry answers each time, with a dot that follows the change along the path it takes and turns back when it is refused. It plays once, when scrolled into view.

- **Level:** molecule
- **Web element:** `<ir-change-story>`, exported as `IrChangeStory`
- **Other names:** `change-transcript`, `refusal-story`
- **Drawn by:** web
- **Made from:** nothing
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

### combobox

A field you type in, with a list of choices that narrows as you type. The person may type something that is not in the list. Its list is drawn by the block, so it can be long and every browser shows it the same way. For a short list with nothing to style, use suggestions: the browser draws that one. To pick one option from a fixed list, use select.

- **Level:** molecule
- **Web element:** `<ir-combobox>`, exported as `IrCombobox`
- **Other names:** `typeahead`, `autocomplete-field`, `searchable-select`
- **Drawn by:** web
- **Made from:** [text-field](#text-field), [option](#option)
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/combobox.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the typed words are sent under. |
| `field` | string |  | no | The name of the field on the page. A field-hint or field-error with the same "for" is tied to it. |
| `value` | string |  | no | The words in the field to start with. |
| `required` | boolean |  | no | The field must be filled in before the form is sent. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | Names the field. Required, so a field can never be unlabelled. |

**Slots:** `options`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `change` | `value`: string |

### dialog

A window over the page that must be dealt with before going on. It has a title, a close button, a body and a footer for its actions. Its width is a step of the panel scale, its height a step of the panel height scale, and its words a step of the size scale. Its title may take its own size, line height, face, case and letter spacing, and its size and line height may change at each screen size. The page behind it is dimmed, and may be blurred by a step of the blur scale. The title and the footer stay in view while the body scrolls between them, and a fade at the end of the scrolling part shows there is more, as tall as the brand's --dialog-fade. Its padding is a step of the space scale, its corners a step of the radius scale, and its edge one of a few named edges. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it.

- **Level:** molecule
- **Web element:** `<ir-dialog>`, exported as `IrDialog`
- **Other names:** `modal`, `modal-dialog`, `popup`
- **Drawn by:** web
- **Made from:** [heading](#heading), [close-button](#close-button)
- **Built on the browser's:** `<dialog>`
- **Settings it hands to the blocks it draws:** `closetap` sets `close-button.tap`. Replaced by handles ([0053](../decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)): this goes once `dialog` is a composition
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/dialog.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no |  |
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `height` | any | `fit`, `half`, `tall`, `full` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `titlesize` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `titleleading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `titleface` | any | `body`, `heading`, `code`, `display` | no |  |
| `titlecase` | any | `none`, `upper`, `lower`, `title` | no | How the letters of the title are drawn. Without it the title takes the brand's heading case. The words stay as written for a screen reader. |
| `titletracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `titletone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `edge` | any | `card`, `line`, `strong`, `none` | no | The edge round the dialog. Card is the brand's card edge and shadow. Line is a thin edge in the brand's line colour. Strong is the card's edge in the brand's strong line colour, with the card's shadow. None draws no edge. The default is card. |
| `scrolling` | any | `dialog`, `body` | no | What scrolls when the dialog holds more than fits. With dialog the whole dialog scrolls, and the title and the footer stick to its top and bottom. With body only the body scrolls: the title, what is in the head, and the footer stay where they are, and the body is a region a person can reach and scroll with the keyboard. The default is dialog. |
| `resettabs` | boolean |  | no | With true, every set of tabs inside goes back to its first tab each time the dialog opens. Without it the dialog opens on the tab that was chosen last. |
| `closetap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `width: full` cannot go with `height`. A dialog at the full width already fills the whole screen, so a height step has nothing to set.
- `width: full` cannot go with `round`. A dialog at the full width fills the whole screen edge to edge, so rounded corners would only cut its corners off the screen.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The dialog's heading. It is also the name a screen reader gives the dialog. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`, `footer`, `head`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `close` | nothing |

### drawer

A panel that slides in from one edge of the screen and must be dealt with before going on. It is the side version of the dialog, with the same browser dialog under it, so the page behind it cannot be reached and Escape closes it. The slide is skipped for a person who has asked for less motion. A side drawer is as wide as its width step, small when none is named. At the full step it fills the whole screen from any side. Its surface is a step of the surface scale, the overlay surface when none is named, so a light panel can sit on a dark page. On the inverse surface the brand's inverse accent, cards and edges keep their colour, each held readable on the panel. Its title may take its own size, line height, face, case, letter spacing and tone, with an icon beside it, and its size and line height may change at each screen size, and the page behind it may be blurred by a step of the blur scale. Its padding is a step of the space scale, and the corners that face the page a step of the radius scale. Its close button may take its own tap size, a step of the tap scale, without changing the buttons the page puts inside it.

- **Level:** molecule
- **Web element:** `<ir-drawer>`, exported as `IrDrawer`
- **Other names:** `side-sheet`, `sheet`, `slide-over`, `offcanvas`
- **Drawn by:** web
- **Made from:** [heading](#heading), [close-button](#close-button), [icon](#icon)
- **Can be dragged to:** close the sheet, by pulling it back the way it came in. Without dragging: `close-button`
- **Built on the browser's:** `<dialog>`
- **Settings it hands to the blocks it draws:** `closetap` sets `close-button.tap`. Replaced by handles ([0053](../decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)): this goes once `drawer` is a composition
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/drawer.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `open` | boolean |  | no |  |
| `side` | any | `end`, `start`, `bottom`, `top` | no | Which edge it slides in from. End and start follow the reading direction: end is the right in English and the left in Arabic. Bottom is a sheet that rises from the bottom, and top comes down from the top. They may grow as tall as the brand's --sheet-max. The default is end. |
| `width` | any | `small`, `regular`, `large`, `half`, `full` | no |  |
| `motion` | any | `slide`, `spring`, `fade`, `none` | no | How it comes and goes. Slide moves it in from its edge. Spring does the same at the brand's spring pace, going a little past and settling back. Fade lets it appear where it stands. None shows and hides it at once. The times and paces are the brand's motion settings, and nothing moves for a person who asked for less motion. The default is slide. |
| `surface` | any | `page`, `raised`, `overlay`, `inverse` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `titlesize` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure`, or one per screen such as `"5 lg:6"` | no |  |
| `titleleading` | any | `tight`, `snug`, `normal`, `loose`, or one per screen such as `"5 lg:6"` | no |  |
| `titleface` | any | `body`, `heading`, `code`, `display` | no |  |
| `titlecase` | any | `none`, `upper`, `lower`, `title` | no | How the letters of the title are drawn. Without it the title takes the brand's heading case. The words stay as written for a screen reader. |
| `titletracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `titletone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `titleicon` | string (icon) |  | no |  |
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `round` | any | `none`, `control`, `card`, `round` | no |  |
| `closetap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `width: full` cannot go with `round`. A drawer at the full width fills the whole screen edge to edge, so it has no corner that faces the page to round.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The drawer's heading. It is also the name a screen reader gives the drawer. |
| `closelabel` | plain | yes | What a screen reader says for the close button. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

**Events**

| Name | Carries |
|---|---|
| `close` | nothing |

### drift-picture

A picture of one kind of drift going from out of line to in register, as it is scrolled into view: one section rebuilt three ways (architecture), twelve different buttons (design), or a field the backend renamed (contract).

- **Level:** molecule
- **Web element:** `<ir-drift-picture>`, exported as `IrDriftPicture`
- **Other names:** `drift-graphic`
- **Drawn by:** web
- **Made from:** nothing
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

### layers-picture

A picture of how the system fits together: four layers each register into one state registry through the check, and a web socket sends every change back out to everyone who subscribed, the layers themselves included. On a loop, a change travels in and fans out. A dashed box is decided and not built yet.

- **Level:** molecule
- **Web element:** `<ir-layers-picture>`, exported as `IrLayersPicture`
- **Other names:** `architecture-picture`, `layers-diagram`
- **Drawn by:** web
- **Made from:** nothing
- **Defined in:** `registered/layers-picture.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the picture shows, for a screen reader. |
| `words` | plain | yes | The forty-four names in the picture, separated by upright bars, in this order. State layer: its name, what it answers, UI only, API, local state, the overlay stack, derivations, effects and timing, constraints, what it listens for. UI config and brand layer: its name, what it answers, its base settings, conditions, the brand registry, the assets registry, what it listens for. Components layer: its name, what it answers, atoms, behaviours, the block registry, the page registry, the behaviour registry, what it listens for. Content, language and region layer: its name, what it answers, words and languages, formatters, messages, the content registry, what it listens for. Then the check and its note, the state registry and its note, the web socket and its note, and the six subscribers: a React app, any other framework, a plain page, an AI agent, the site's build, a micro-frontend in a shadow root. |

### lightbox

A picture that opens full size over the page when pressed. It is drawn like the image block, with a small button on its corner that opens the full view, and pressing the picture does the same. The full view is a dialog: focus goes into it, Escape or its close button closes it, pressing outside the picture closes it, and focus goes back to the button. The page behind it is dimmed, and may be blurred by a step of the blur scale. Its open and close buttons may take a tap size, a step of the tap scale.

- **Level:** molecule
- **Web element:** `<ir-lightbox>`, exported as `IrLightbox`
- **Other names:** `zoomable-image`, `image-viewer`, `picture-viewer`, `enlarge-image`
- **Drawn by:** web
- **Made from:** [image](#image), [icon-button](#icon-button), [close-button](#close-button)
- **Built on the browser's:** `<dialog>`
- **Settings it hands to the blocks it draws:** `tap` sets `icon-button.tap` and `close-button.tap`. Replaced by handles ([0053](../decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)): this goes once `lightbox` is a composition
- **Defined in:** `definition/blocks/lightbox.json`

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
| `padding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8` | no |  |
| `backdropblur` | any | `none`, `soft`, `strong` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `openlabel` | plain | yes | What a screen reader says for the button that opens the full view, such as "Show the picture full size". |
| `closelabel` | plain | yes | What a screen reader says for the button that closes the full view. |

### menu

A button that opens a list of actions, such as "Edit", "Duplicate" and "Delete". Each item is a button with its own action, the same as any button. It is for actions, not for going to pages (use links in a navigation) and not for picking a value (use a select). The arrow keys, Home, End and typing a letter move between items, Escape closes it, and Tab carries on.

- **Level:** molecule
- **Web element:** `<ir-menu>`, exported as `IrMenu`
- **Other names:** `action-menu`, `dropdown-menu`, `context-menu`, `kebab-menu`
- **Drawn by:** web
- **Made from:** [button](#button)
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/menu.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button that opens the menu says, such as "Actions". Required, because the button must have a name. |

**Slots:** `items`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### mosaic

A picture: a mosaic of square tiles that start a little out of line and settle into exact alignment, once, when it is first drawn. It is filled with the brand's settings, so it takes any brand.

- **Level:** molecule
- **Web element:** `<ir-mosaic>`, exported as `IrMosaic`
- **Other names:** `block-mosaic`, `tile-picture`
- **Drawn by:** web
- **Made from:** nothing
- **Defined in:** `registered/mosaic.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the picture shows, for a screen reader. |

### pagination

Links to the other pages of a long list, with the page being shown marked. Its items are links, not buttons, because each page has its own address: a link works without script, opens in a new tab, can be shared, and keeps the Back button honest.

- **Level:** molecule
- **Web element:** `<ir-pagination>`, exported as `IrPagination`
- **Other names:** `pager`, `page-links`
- **Drawn by:** web
- **Made from:** [link](#link)
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/pagination.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `current` | number |  | no | The place of the page being shown among the links, counted from 1. That link is marked as the current page. |
| `tap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Pages". Required, because a page can hold more than one navigation. |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

### popover

A panel tied to a button that opens beside it, and holds anything, including things to press. It is not a window: the page behind it stays reachable. Escape or a click away closes it, and focus goes back to the button. Use a tooltip for a short note, and a dialog for something that must be dealt with first. Its button may take its own tap size, a step of the tap scale, without changing what the panel holds.

- **Level:** molecule
- **Web element:** `<ir-popover>`, exported as `IrPopover`
- **Other names:** `flyout`, `popout`, `disclosure-panel`
- **Drawn by:** web
- **Made from:** [button](#button)
- **Settings it hands to the blocks it draws:** `buttontap` sets `button.tap`. Replaced by handles ([0053](../decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)): this goes once `popover` is a composition
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/popover.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `buttontap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What the button says. It also names the panel to a screen reader. Required, because the button must have a name. |

**Slots:** `body`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### segmented

One choice out of a few, drawn as joined segments, such as month or year. Give it radio blocks with the same name. The chosen segment is marked by a heavier edge and bold words as well as by colour.

- **Level:** molecule
- **Web element:** `<ir-segmented>`, exported as `IrSegmented`
- **Other names:** `segmented-control`, `button-group`, `choice-bar`
- **Drawn by:** web
- **Made from:** [radio](#radio)
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/segmented.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `density` | any | `compact`, `regular` | no |  |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the set of choices, such as "Billing". Required, because a page can hold more than one set. |

**Slots:** `items`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### sortable-list

A list a person can put in order. Give it one block for each item. Every item has move up and move down buttons, Alt with the Up and Down keys moves the item that has focus, and dragging an item is a third way. A spoken update says where the item went. Dragging is never the only way. The block never moves or wraps the blocks it is given: it draws the order it shows with CSS, keeps its own buttons in the shown order so Tab and a screen reader follow it, and raises reorder with where the item came from and went to and the new order of the children. The page keeps its own list in step and draws the children in that order. Items should hold words, not controls. Its move buttons are drawn compact, or at their own tap size, a step of the tap scale.

- **Level:** molecule
- **Web element:** `<ir-sortable-list>`, exported as `IrSortableList`
- **Other names:** `reorderable-list`, `drag-list`, `sortable`, `drag-and-drop-list`
- **Drawn by:** web
- **Made from:** [icon-button](#icon-button), [announce](#announce)
- **Can be dragged to:** move an item to a new place in the list. Without dragging: `icon-button`
- **Settings it hands to the blocks it draws:** `movetap` sets `icon-button.tap`. Replaced by handles ([0053](../decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)): this goes once `sortable-list` is a composition
- **Defined in:** `definition/blocks/sortable-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `movetap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the list, such as "Steps". Required. |
| `moveuplabel` | plain | yes | What the move up button says, such as "Move up". The item's own words are added after it, so each button names its item. |
| `movedownlabel` | plain | yes | What the move down button says, such as "Move down". |
| `positionlabel` | plain | yes | The first word of the spoken update, such as "Position". The update reads like "Position 2 of 5". |
| `oflabel` | plain | yes | The word between the place and the total in the spoken update, such as "of". |

**Slots:** `items`

**Children:** `free`: the page may do anything to the children

**Events**

| Name | Carries |
|---|---|
| `reorder` | `from`: integer, `to`: integer, `order`: list of integer |

### tabs

A row of tabs that chooses one panel to show out of several. The room between the tabs, to each side of a tab's words and after its number are steps of the space scale, each of which may change at each screen size, so three tabs fit on one line on a phone. Give it disclosure blocks: each one's summary is the words on its tab, and what is inside it is the panel. The disclosure itself is not drawn. The Left and Right keys move to the next tab and choose it, and Home and End go to the first and last. Use an accordion when the sections may stay open together.

- **Level:** molecule
- **Web element:** `<ir-tabs>`, exported as `IrTabs`
- **Other names:** `tab-bar`, `tab-list`, `tabbed-panel`
- **Drawn by:** web
- **Made from:** [button](#button), [disclosure](#disclosure)
- **Defined in:** `definition/blocks/tabs.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `selected` | number |  | no | The place of the chosen tab, counted from 1. The first when left out. The page can change it at any time; a choice made by a person is raised as change. |
| `density` | any | `compact`, `regular` | no |  |
| `look` | any | `underline`, `pill` | no | How the row of tabs is drawn. Underline sits the tabs on a thin rule and marks the chosen one with a bar in the action colour. Pill fills the chosen one with the brand's highlight surface. In both the chosen tab is also semibold, so it never rests on colour alone. The default is underline. |
| `labels` | any | `plain`, `numbered` | no | With numbered, each tab shows its place, 01, 02, 03, before its words, in the muted colour or the numbertone step. The number is part of the tab's name, so a screen reader says what is shown. The default is plain. |
| `numbertone` | any | `text`, `muted`, `secondary`, `action`, `accent`, `danger`, `success`, `warning`, `disabled`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`, `data-7`, `data-8` | no |  |
| `numbergap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `face` | any | `body`, `heading`, `code`, `display` | no |  |
| `case` | any | `none`, `upper`, `lower`, `title` | no | How the letters on the tabs are drawn. Without it the tabs take the brand's button case. The words stay as written for a screen reader. |
| `tracking` | any | `tight`, `normal`, `wide`, `wider` | no |  |
| `size` | any | `small`, `body`, `lede`, `title`, `heading`, `display`, `figure` | no |  |
| `gap` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `tabpadding` | any | `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, or one per screen such as `"5 lg:6"` | no |  |
| `overflow` | any | `wrap`, `scroll` | no | What the row does when the tabs do not fit on one line, as on a phone. Wrap puts them on a second line. Scroll keeps them on one line that scrolls sideways; the chosen tab is always brought into view, and the keys still move between them. The default is wrap. |
| `tap` | any | `compact`, `roomy` | no |  |

**Settings that go together** (the check refuses a use that breaks one, IR136)

- `density` cannot go with `tap`. Both set the least height of the same control, so the order of the CSS would decide which one shows. Use tap for the least size a person can press, or density for how tall the control is drawn.
- `numbertone` needs `labels: numbered`. The number tone colours the numbers before the tabs' words, and only numbered tabs show numbers.
- `numbergap` needs `labels: numbered`. The number gap is the room after each tab's number, and only numbered tabs show numbers.

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the row of tabs, such as "Plan details". Required, because a page can hold more than one set of tabs. |

**Slots:** `items`

**Children:** `keyed`: the page may add, remove and reorder children, each with a stable key

**Events**

| Name | Carries |
|---|---|
| `change` | `selected`: number |

### tooltip

A short note that shows while the thing it describes is pointed at or has keyboard focus. It holds words only, never something to press.

- **Level:** molecule
- **Web element:** `<ir-tooltip>`, exported as `IrTooltip`
- **Other names:** `tip`, `hover-text`, `hint-bubble`
- **Drawn by:** web
- **Made from:** nothing
- **Defined in:** `registered/tooltip.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `text` | plain | yes | The note. Keep it short. A screen reader reads it after the trigger's own name. |

**Slots:** `trigger`

**Children:** `free`: the page may do anything to the children

### wordmark

The product's name drawn as a mark: a small register mark, the name in the heading typeface with its last part set apart in the brand's highlight colour, and the tagline under it in small capitals. It names the product. It is not a heading.

- **Level:** molecule
- **Web element:** `<ir-wordmark>`, exported as `IrWordmark`
- **Other names:** `logo`, `brand-mark`, `logotype`, `masthead`
- **Drawn by:** web
- **Made from:** nothing
- **Defined in:** `registered/wordmark.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `name` | plain | yes | The first part of the name, such as InRegister. |
| `stress` | plain | no | The last part of the name, drawn straight after the first in the highlight colour, such as Ai. |
| `line` | plain | no | The tagline, set small under the name. |

## Organisms in detail

### navbar

The bar across the top of a site: a brand, the links and the actions, such as sign in. On a bar too narrow for the links they fold away behind a menu button, and the same links open under it. The bar's own width decides, not the screen's. Its menu button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links and actions the page puts in it.

- **Level:** organism
- **Web element:** `<ir-navbar>`, exported as `IrNavbar`
- **Other names:** `site-header`, `top-bar`, `app-bar`, `nav-bar`
- **Drawn by:** web
- **Made from:** [region](#region), [row](#row), [icon-button](#icon-button)
- **Settings it hands to the blocks it draws:** `toggletap` sets `icon-button.tap`. Replaced by handles ([0053](../decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)): this goes once `navbar` is a composition
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/navbar.json`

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

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)

### sidebar

A navigation down the side of a page, with its links in groups that have headings, and the page being shown marked. A button folds it away. Give it heading and link blocks in order: a heading starts a group and the links after it belong to that group. Its fold button is drawn compact, or at its own tap size, a step of the tap scale, without changing the links the page puts in it.

- **Level:** organism
- **Web element:** `<ir-sidebar>`, exported as `IrSidebar`
- **Other names:** `side-nav`, `side-navigation`, `nav-rail`, `left-nav`
- **Drawn by:** web
- **Made from:** [region](#region), [list](#list), [icon-button](#icon-button), [heading](#heading), [link](#link)
- **Settings it hands to the blocks it draws:** `toggletap` sets `icon-button.tap`. Replaced by handles ([0053](../decisions/0053-only-atoms-are-coded-behaviours-and-live-compositions.md)): this goes once `sidebar` is a composition
- **On paper:** hidden in print, unless a use says `print: show` or `only`
- **Defined in:** `definition/blocks/sidebar.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `collapse` | any | `hide`, `rail` | no | What is left when it is folded. With hide, only the button. With rail, a narrow strip with a line beside it. The default is hide. |
| `collapsed` | boolean |  | no | Whether it starts folded. Left out, it starts open on a wide screen and folded on a narrow one. |
| `toggletap` | any | `compact`, `roomy` | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | What a screen reader calls the navigation, such as "Section". Required, because a page can hold more than one navigation. |
| `togglelabel` | plain | yes | What a screen reader says for the button that folds and opens the sidebar, such as "Menu". |

**Slots:** `groups`

**Children:** `stable`: the block takes its children once, so give it a fixed set (one wrapper child whose own contents change freely)
