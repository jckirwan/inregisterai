# 0170. An editor draws the blocks it saves

**Status:** Accepted, 2026-12-30. Issues #520, #521 and #522. Adds to [0149](0149-public-blocks-may-be-drawn-by-a-hosted-service.md), and answers again one of the ways it turned down: HTML from the editor's browser. Keeps [0085](0085-a-site-in-any-language-asks-the-one-renderer-beside-it.md)'s one renderer and [0126](0126-nothing-is-sent-that-fails-the-check.md). Uses the takeover of [0147](0147-a-served-page-wakes-a-few-atoms-at-a-time.md). [0191](0191-what-a-page-is-not-given-and-how-long-a-path-may-be.md) adds what the atoms of 0.24.0 leave to section 7.
**Waits for:** the maintainer to accept that a site may show HTML made in the browser of someone who may already put any HTML on it, and from nobody else.
**Box:** Components: block registry, the page drawer

## Context

A post on a content system written in PHP needs the HTML of its blocks before a reader comes. 0149 gives it a drawing service on another machine. Someone has to run that, and most people who write a post will not.

The writer already has a browser open, and our drawer is JavaScript. WordPress's own static blocks get their HTML the same way: the editor's page makes it, and it is saved with the post.

## The ways weighed

| | A drawer in PHP | The hosted service only | **The editor's browser, with the service behind it** |
|---|---|---|---|
| Who runs something | Nobody | Each site's owner | Nobody |
| How many drawers | Two. Every atom, behaviour, bind and formatter written again, and again at each change | One | One |
| Same HTML as the browser makes | Not for long. PHP writes numbers and dates by its own tables, where it has them at all | Yes | Yes, byte for byte, in the same version |
| A post made with no editor open | Yes | Yes | **No** |
| Drawn again after a design change | Yes | Yes | **Only when a post is saved again** |
| What a site must trust | Its own code | A service and the way to it | The browser of someone it trusts with any HTML already |

- **A drawer in PHP** was sized and turned down. It is large, and it is a second renderer that drifts, which is 0085's reason too.
- **The service alone** works, and asks too much of a small site. It stays for what the editor cannot do.
- **The editor** costs nobody anything to run. 0149 turned it down because the site would trust markup from anyone who may write a post. It was right, and that stays: section 4 says whose HTML is shown.

## Decision

### 1. The order

1. The browser of a person the site trusts with any HTML draws each block: when they save a post in the editor, or for others' posts while they work in the admin pages.
2. The hosted service, where a site has one, draws posts made without the editor, and draws again after a design change.
3. With neither, the site sends an empty element and the reader's browser draws the block.

Third is always right, only later. So everything below that finds something wrong ends there, and nothing is ever mended.

### 2. The same drawer, out of the page's reach

`createBlockDrawer` in `web/editor.js` starts a worker. In it is the drawer of `web/server.js` with the same server document. The editor's page, its styles, its width, its language and its address do not reach the worker, so the HTML is the one Node makes. The address of the page the block is **for** is an argument, so a link to that page is marked as current.

The worker asks nothing of the network. It gets the definition from the page. A block that does not fit its card is refused, as at the service.

**The person who draws may be drawing what another wrote**, so the worker holds the values to the hosted service's limits before it reads them: 5,000 values, 200 in a list, 10,000 characters in a text, 262,144 in all the texts, 100 deep. The HTML may come to 1,048,576 bytes, and one drawing may take 10 seconds. A site remembers a drawing that failed, by the hash of the values and the release, and does not try it again until one of them changes. Without that, one bad post would cost each trusted person 10 seconds on every admin page.

### 3. Values and HTML are two things

The post keeps the **values**: a composition's name, settings, words and slots. The HTML is a copy of what they draw, kept beside them. The values are the block. A site can throw every copy away and lose nothing.

- **A hash of the values is kept with the HTML.** When it is not the hash of the values the post has now, the HTML is old and is not shown. The hash is SHA-256 of the values written one way, so PHP gets the same one. It says that HTML is **old**. It says nothing of who made it: whoever can send HTML can send its hash.
- **The site shows HTML only from someone it trusts, and checks it against the values.** Sections 4 and 5.

### 4. Whose HTML is shown

**Only HTML sent by someone who may put any HTML on the site already.** In WordPress that is the right `unfiltered_html`: administrators and editors, and on a network of sites only its own administrators. Such a person gains nothing by sending us bad HTML, since they can write a script into any post.

**What is stored is signed, and the signature is checked each time it is shown.** The sender's number beside the HTML is only a number: an import file, or another plugin that writes post meta, can put an administrator's number next to its own HTML and the right hash. So the site signs what it keeps with a secret only it has: HMAC with SHA-256, over the site's number, the post's number, the block's id, the sender or the word `service`, the hash of the values, the release, the pieces with their hashes, and the HTML. The release and the pieces say whether HTML is old, so unsigned they would let old HTML pass for new. The sender comes from the session, never from what was sent. The guide has the exact bytes, and `signature.tests.json` has cases. What is in the meta may be of any type, so each kept part is looked at for its type first: PHP ends the page with an error when a signature is a list. A signature says that this site stored this HTML, for this block, from this sender. It does not say the HTML is good.

HTML from anyone else is not kept. Their posts lose little. The values are saved, and values are only data. The browser of the next trusted person draws them: when that person saves the post, or in the background while they have any admin page open. A drawing service does the same where there is one. Until then readers' browsers draw.

This is the line that holds. It asks who made the HTML, not whether the HTML looks right.

### 5. The check behind it

The HTML is also held to a list, each time before it is shown. That stops what is broken, old or changed on the way, HTML that an import or another plugin put there, and a mistake of our own in how the drawer writes a value.

`generate` writes the list, `wordpress/saved-html.json`, from what the drawer wrote in more than 30,000 drawings (`bun run saved-html`). Nobody types it, and a test fails when an atom writes something new. HTML is refused unless all of this is so:

| | |
|---|---|
| Written one way | Only as the drawer writes: small letters, double quotes, four character references and a hard space, every element closed in turn. What is not understood is refused, never passed over: a comment, `<!`, CDATA |
| Read as a browser reads it | A stylesheet and a text area are read whole, since a browser sees no tag in either. No `title`, `noscript`, `template`, `math` or anything else with rules of its own. Nothing stands where a browser would move it, as in a table, a list to choose from, a drawing, a paragraph or a link in a link. In a drawing only the drawing itself and a group hold shapes, and a shape holds nothing |
| Elements, attributes, classes and styles | Each held to the atom **and** the element that wrote it. Only the atoms the composition is made of |
| Classes that move an element or put it over others | Only in the whole sets they were written in |
| Its own element | One, with the block's id, its composition and its language, and neither mark anywhere inside. The id is held to its shape first |
| Addresses | Each is one of the values, or the definition's own. `https`, `http`, `mailto`, `tel`, a path or a place on the page. A file only from this site or a host in `pictureHosts` |
| Texts, seen or only read aloud | A whole value, whole values after one another, a whole text of the definition with values in its places, or a number or a date. No character that is not seen, unless it is in the value |
| What the runtime made | Every one of our elements has a number, `data-ir-made`: each once, from 0, with none left out. So nothing extra can stand there without one, and nothing be taken away from the end |
| What tells a screen reader or the keyboard what an element is (`role`, `tabindex`, `aria-...`), inside an atom | Only for a reason, read off the drawings: a setting on the atom's own tag that the attribute goes with, or a behaviour in the composition that writes it. A name says the atom's own label, not another value |
| `hidden` and `inert` | Only where the composition has a behaviour that puts a part away, or on an atom that does it itself |
| Lists and depth | An item stands directly in a list. No element is more than 200 deep |
| Size | No more values than a worker draws, so the check itself stays quick. Its time in PHP is not measured, so the guide has a site keep the answer |
| Ids | Start with the block's own or with `ir-`, or are a value |
| Places | Only those in the block's slots, once each, and empty |

It is a filter for these blocks and no other HTML. **It is never added to the list a site keeps for its posts**, or a writer could put our elements in a post by hand.

`savedHtmlProblem` in `web/editor.js` is the pattern in JavaScript. `saved-html.tests.json` has the cases a site's own code must agree with. A test changes good HTML at random 60,000 times, and holds what passes to the tree Chromium reads.

### 6. Why the check is not enough by itself

The first version of this record trusted it alone, for anyone who may write a post. Two scripts got through in one day, by the same way: a tag hidden in a text area, then in a stylesheet. Both are closed. But the check has to be written again in PHP by each plugin, and a list of what is allowed cannot say what a thing **looks** like. **It does not prove:**

- **that the HTML is what the drawer makes of these values.** Parts inside an atom may be left out or said twice, parts may be in another order, and in a composition that can put a part away the wrong one may be put away. A number in the wrong place breaks the takeover, not the check.
- **that numbers and dates are right.** They are written in too many ways to look up. A price can say another price.
- **that nothing is misleading.** Allowed parts can be put together to look like something else, within the atoms of the composition. A link whose press area is its whole box covers more when what is round it is left out.
- **that the values are good.** An address in a value may lead anywhere.
- **that the next thing to touch the HTML leaves it alone.** WordPress changes text after a block is written.
- **who made it.** Nor does the hash.

The strongest test is another: HTML is right when it is, byte for byte, what a trusted drawer makes of the values. Whoever has such a drawer needs no other HTML to compare it with. They keep its own. So that is the design here, and the trusted drawer is a trusted person's browser or the service. HTML from anyone else is not even a hint worth keeping.

### 7. What the reader's browser puts right

Waking a block draws it from its values, over the HTML that is there. It does not put right everything that could differ, and the first version of this record said it did. What holds:

- **On an atom's own tag and beside it** the takeover writes each word and setting the values ask for. It takes off an element the drawer did not put there, and a setting, class or handler it did not write on an atom's own tag (`packages/web/src/render/as-drawn.ts`). When a numbered element is missing or is of another kind, it draws the block again from nothing.
- **Inside an atom** the takeover takes off what the atom does not write there, before the atom's behaviours write theirs. It takes out what is there twice. Each atom writes its own settings again at every draw, or makes its inside anew.
- **The check** refuses what is not on the list for that atom and element, one of our elements with no number of its own, `hidden` or `inert` where nothing could have put it there, and a name, a role or a place in the Tab order that the atom has no reason for.

A test changes every element inside every atom in each way the list allows, puts in more of each, wakes it in Chromium and holds it to one that was not changed (`packages/web/test/stays.test.ts`). **What is left:**

| Left | What it does |
|---|---|
| `open` on the `details` of a disclosure | It starts open. A reader may have opened it before it woke, so it is kept |
| `tabindex="-1"` on the window of an overlay that is already open | Nothing a person meets. Tab does not stop there with it or without it |
| A name, a role or a place in the Tab order on what a table holds, in a table that has a behaviour | Until the behaviour writes its own over it. One the behaviour never writes stays |
| A mark that starts with `data-ir-`, and a style that starts with `--ir-` | Nothing by itself. A wrong one may make a press before the block wakes do nothing |
| What a server drew in a plot with figures, a schedule with events, or a block of rich text, until the page hands over its rows, events or value | They are not in the HTML, so there is nothing to draw it again from. It stays as saved until they come |
| Whatever a site's own coded atom keeps inside itself | Not known here. The check refuses each composition that has one |
| An attribute that starts with `on`, on an element of a site's own whose code names it as a setting | Nothing, while no browser runs that name as a handler. The names they run are a closed list in the code, with every name that starts as a browser maker's own does (`onmoz`, `onms`, `onwebkit`). If a later browser runs a new one, with no property of that name on an element, it would stay until the list has it |

It costs a waking page under 1 microsecond for most atoms, about 3 for a heading with an icon and about 8 for a table, on a fast laptop: 300 of each, against the takeover without it.

Until a block wakes, more is possible. In a composition with a behaviour that writes `tabindex` or a role, the check lets one stand on any atom of that composition whose list has it. And `aria-hidden` may stand on the words of a button or on a part of a segment field, which hides them from a screen reader.

Two names inside an atom are held to the words that may be shown and not to a reason: `aria-valuetext` on a slider and `aria-label` on a part of a segment field. So until the block wakes, one of them may say another text of the same block or of the definition. Waking writes both again.

A reader with no JavaScript sees the saved HTML as it is, and so does every reader until the block wakes. So this is no reason to show HTML from someone a site does not trust.

## Someone who may write but not publish

They may send any values, any HTML and any hash.

| They try | What happens |
|---|---|
| To send HTML of their own | It is not kept. They have no `unfiltered_html` |
| To write it into the post's meta another way | The key is protected. What is there without the site's own signature is not shown, whatever it says of its sender. The check runs too |
| To leave a list or a number in the meta where a text is kept, so that PHP ends the page with an error | Each kept part is looked at for its type first. A wrong one gives the empty element |
| To change the release or the pieces beside signed HTML, so that old HTML looks new | Both are in what was signed |
| To move signed HTML to another post, block, sender or set of values | Each is in what was signed, so the signature is wrong |
| To make a trusted person's browser work without end | Values past the limits are refused before they are drawn, a drawing ends after 10 seconds, and one that failed is not tried again. An admin page draws at most three, and stops at the first that fails |
| To send text that is not UTF-8, so that a PHP expression fails | `preg_match` gives `false`, which the guide says is a refusal |
| To put a script or markup in a value | It is drawn as text, in a worker with no network and no page, and the check looks at what came out |
| To put a bad address in a value | The atoms draw no address that is code. An ordinary one may still lead somewhere bad. Whoever reviews the post sees it |
| To have an editor's browser send their HTML | The REST nonce stops another site. A script already running in the admin pages can do anything, here as everywhere |
| To use what the site does to HTML afterwards | The guide puts the HTML in last, after shortcodes have run |

## What the editor way cannot do

- **A post made with no editor open**: an import, the REST API, WP-CLI, an app or another plugin. It waits for a trusted person's browser or the service.
- **A site where nobody has `unfiltered_html`**, as with `DISALLOW_UNFILTERED_HTML`. It needs the service, or its readers' browsers draw.
- **A design change.** Saved HTML stays as it was until the post is saved again or the service draws it. The pieces and the release kept with it say which are old (0149). A brand change is CSS and needs nothing.
- **A moment with a time** is written in the time zone of the writer's machine, and words such as "today" by its clock. The reader's browser puts them right.
- **Number and date text may differ** between the writer's browser and the reader's, where their versions of the language tables do.
- **A site's own coded atoms** are not in the release, so neither is their HTML. `unchecked` in the list names each composition that has one. They get the empty element.
- **A page whose address changes** has a wrong "current page" until its block wakes or is drawn again.
- **A strict content security policy** must allow a worker from the site itself (`worker-src 'self'`).
- **A text with two names side by side**, such as `{a}{b}`, or a value that holds the words between two names, is not known to the check. Such a block gets the empty element.
- **1.4 MB** of code is loaded, once, in the editor only. A reader never gets it.

## Inline styles

A look is a class (#530). An inverse panel and a filled wash, a field's look, a tick's tone, the room in a card to pick, the lines kept for a clamp, a column or a head that stays in view, a bar's place and a size container with no name are all classes or a mark, so a `style` that says one of them is refused. The drawer still writes a `style` for these, and the list names each:

| What | Where | Why it stays |
|---|---|---|
| How full a slider is, how long an item waits to come in, the place of a pair in a list of terms, the width of a code's boxes and of each digit | `--ir-fill`, `--ir-index`, `order`, `width`, `--ir-pitch` | A number for each use, with no end to them |
| The two columns of a proportion | `--ir-split` | Worked out from the proportion and the side's width. A class for each at each of five screen sizes would be far more rules |
| A place for a screen size, such as `center lg:start` | `--ir-items-lg` and the like | One rule for every value at a size. A class for each value would be a rule for each |
| The mark between the items of a list | `--ir-separator` | The page's words |
| A size container with a name | `container` | The page's own name |
| A part's own element | `display: contents` | It stands outside the shadow root that has the atoms' stylesheet, on a page that may have none |
| What a behaviour does with a finger, a drag or a share of a split view | `touch-action`, `overflow-x`, `flex` | It writes on whatever element it is given and takes it off again, and it changes with the press |

What a browser measures as the page runs is written on `style` too, and is no part of saved HTML: a bar's height, a table's heads and columns, a masonry's rows, the place of a panel that opens.

## Consequences

- An atom that writes a new element, attribute or class makes `bun run saved-html` stale, and the suite fails until it is run.
- A site has to put in the new files with a new design. With the old list, new HTML is refused and readers' browsers draw.
- A plugin has more to do than keep a string: who sent it, a signature, and a check in its own language with the cases to prove it. A plugin that leaves the check out still has the line of section 4, and only if it signs what it keeps.
- When a site changes its secret keys, no signature holds any more. Its blocks get the empty element until they are drawn again.
- 0149 stays as it is. Its service is asked for less.
