# Files for a WordPress site

This is for someone who writes a WordPress plugin. `generate` writes what the plugin needs from your definition, so nobody writes a block type or a colour list by hand. The release has the drawer an editor's page uses to make each block's HTML. **There is no plugin yet**, and nothing on this page has been run in a real WordPress. [What was checked](#what-was-checked) says what was, and how.

The way the HTML is made is decided in [record 0170](decisions/0170-an-editor-draws-the-blocks-it-saves.md).

Name the target in `inregister.json`:

```json
{ "targets": ["web", "wordpress"] }
```

| File | What it is |
|---|---|
| `wordpress/blocks.json` | The compositions offered to editors, the ones left out with the reason, and the pictures, icons, routes and brands a form picks from |
| `wordpress/blocks/<name>/block.json` | The block type, `inregister/<name>` |
| `wordpress/blocks/<name>/form.json` | Its fields and its slots |
| `wordpress/blocks/slot/block.json` | One slot of a block that has several |
| `wordpress/themes/<brand>.json` | The brand's settings, for WordPress's own blocks |
| `wordpress/saved-html.json` | [What a block's saved HTML may have in it](#4-check-the-html) |
| `wordpress/words/<language>.json` | The words such HTML may have that are the definition's own |
| `wordpress/saved-html.tests.json`, `wordpress/values-hash.tests.json`, `wordpress/signature.tests.json` | Cases for the plugin's own tests |

## From a registry

A registry serves the same files, so a plugin can follow a design instead of copying files by hand. Reading is open, as for pages and the stylesheet. A [project](registry.md#projects) asks for its key.

```sh
curl https://registry.example/wordpress/index.json
# {"files":{"blocks.json":"3f2a...","themes/a.json":"9c01...", ...}}
curl -H 'If-None-Match: "9c01..."' https://registry.example/wordpress/themes/a.json  # 304 while it is the same
```

- Fetch the list, then each file whose hash differs from the one you hold.
- To hear of a change, follow the `wordpress` key on [`/live`](registry.md#routes). Its value is the list, and it is sent only when a file changed. A plugin in PHP with no socket asks for the list from a scheduled task.
- A file fetched while a change lands may be newer than your list. Its `ETag` says which bytes you got. Fetch the list again until every tag matches.

They need WordPress 6.6 or later, for version 3 of `theme.json`. That is a default, not a decision: which versions a plugin supports is still open.

## Check and generate in a browser

The release has the check and the generator as one file for a browser, `web/tools.js` (`@inregisterai/release/tools`). So a settings page of a plugin can check a definition and write these files with no Node on the machine ([record 0190](decisions/0190-the-check-and-the-generator-run-in-a-browser.md)).

```js
import { checkFiles, generateFiles } from '@inregister/release/tools';

// Every file of the definition and of the release's library folder, by its path: text, or bytes for a font or a picture.
const files = {
  'definition/inregister.json': manifest, // its "library" is "../library"
  'library/library.json': libraryNote,
  // ...
};
const problems = checkFiles(files, { definition: 'definition' });
const written = generateFiles(files, { definition: 'definition', out: 'generated' }); // [{ path, content }]
```

- It is the code the command line runs, so it says the same and writes the same bytes. A test compares every file in Chromium with Node's.
- `generate` does not check. Check first, and keep nothing when there is an error.
- It reads and writes nothing else and asks nothing of the network.
- Serve the file from the page's own origin. It is about 2 MB, so load it only on the page that needs it.
- A browser has no installed packages. So the release your definition names must be among the files.

The words `wordpress/words/<language>.json` has for dates and numbers come from a fixed list in the product, not from the machine, so every machine writes the same file. It has the widely used languages. For one it does not have, a block that writes a date or a number is drawn by the reader's browser.

## Which compositions are offered

Each one an editor can use by itself. It is worked out from the card, so there is no list to keep. These are left out, and `blocks.json` says why for each:

- one that a page opens, such as a dialog,
- the frame of a whole page,
- one whose events only a page can answer, and that keeps no value of its own,
- one with a required setting no form can edit, such as a list of anything.

An optional setting no form can edit is left out of the form, and named in its `skipped`. To offer editors fewer blocks, use WordPress's own list of allowed blocks.

## What a block holds

Two attributes, `props` and `text`, as [the drawing service](hosted-drawing.md#ask-it) takes them. One attribute for each setting would run into WordPress's own names, such as `align` and `style`. WordPress offers no colour, size or class on the block: its look comes from the brand.

## How each value is edited

| The card's setting | `control` | What the editor does |
|---|---|---|
| Text, a number, yes or no | `text`, `number`, `switch` | Types it or switches it |
| One of a list, or a step of a scale | `choice` | Picks from `options` |
| A registered picture, an icon, a route, a brand | `choice` | Picks from the list in `blocks.json` that `from` names. Only what can be drawn is in it |
| An address (`format: address`) | `link` | Picks a post or types an address |
| An object with `src` and `alt` | `picture` | Picks from the media library, which fills in the size where `size` is true. The site's host must be in `pictureHosts` |
| An object | `group` | Fills in its `fields` |
| A list of plain values | `list` | Adds, removes and moves an `item` |
| A list of objects | `rows` | Adds, removes and moves rows of `fields` |
| `key` in a row | `made` | Nothing. The form makes one, unique in its list, and never changes it |

A setting that is an address but says only that it is text gets a text box. Give it `"format": "address"` on its card to get a link picker. An `id` is typed, since a backend may know it.

## How slots are filled

| The block has | In WordPress |
|---|---|
| One slot | Its inner blocks are the slot |
| Several slots | One `inregister/slot` block for each, with the slot's `name` |
| A slot that goes with the items of a list, such as the panels of tabs | One `inregister/slot` block for each row, with the row's `key`. The form's `each` says which list, and which field is the key |

Ask for what is in a slot like this:

- An InRegisterAi block becomes a block in the slot.
- Anything else, such as a paragraph, becomes a place, `{ "place": "words-1" }`, with a name used once in the block. The site puts its own HTML there after the answer comes. That HTML never goes to the service.
- Where `words` is false, only InRegisterAi blocks may go in the slot, since it is drawn once for each item of a list.

## Where a block's HTML comes from

| | Draws | When |
|---|---|---|
| 1 | **The browser of someone who has `unfiltered_html`** | Each time they save a post in the editor, and for others' posts while they are in the admin pages |
| 2 | [The drawing service](hosted-drawing.md), where you run one | For what no such browser has drawn, and after a design change |
| 3 | The reader's browser | When there is no HTML that may be shown |

The third always works, and is right. The words only come later, and a reader without JavaScript or a search engine that runs none sees nothing. So wherever a step below finds something wrong, send the empty element and go on. Never mend HTML.

### 1. Register the blocks

Register each `block.json` with a `render_callback`, and give it a `save` that returns `null`. The post then holds the block's values and no HTML. It is a dynamic block, and the values are what counts. The HTML is a copy.

Give each block an id: the post's number and the block's place in it, such as `post-7-1`. Work it out in PHP, the same way for the editor and for the reader. The rules for an id are in [using it in a site](using-in-a-site.md#blocks-in-a-page-of-your-own).

### 2. Draw when a post is saved

**Only the browser of someone who may use `unfiltered_html` draws for others.** They can put any HTML on the site already, so HTML from them is no new risk. For everyone else, do not start the drawer to save anything, and refuse what they send. Their posts are drawn by the next such person: when that person saves the post, or on any admin page, where your script asks for the published blocks that have no HTML, draws them, and sends them. Nothing is shown and nobody has to press anything. The values they draw from are only data.

An administrator and an editor have the right. On a network of sites only the network's administrators do, and with `DISALLOW_UNFILTERED_HTML` nobody has. Then use the service, or let readers' browsers draw. Do not lower this to `publish_post`: [the check does not prove enough](#what-the-check-does-not-prove).

Draw **after** the save, from the values WordPress kept, not the ones on the screen. For a writer who may not use `unfiltered_html`, WordPress runs its HTML filter over every attribute of every block. `Tea & cake` is kept as `Tea &amp; cake`, and what looks like a tag is taken out. So:

1. When a save has ended, and it is not an autosave, ask a REST route of the plugin for the post's blocks as PHP reads them: `id`, `block`, `props`, `text`, `slots`, the language, the region and the post's address.
2. In PHP, turn `&amp;`, `&lt;`, `&gt;` and `&quot;` in the values back into the characters, once, in the one function that reads values for the editor, the check and the reader. This is safe because a value is never HTML: the drawer writes it as text. Never print a value yourself without `esc_html` or `esc_attr`.
3. Draw each one, and send what came back to a second route.

```js
import { createBlockDrawer } from '@inregister/release/editor';

const drawer = createBlockDrawer({ definition, worker: '/wp-content/plugins/your-plugin/draw-block-worker.js' });
const { html, hash, pieces, release } = await drawer.draw({
  id: 'post-7-1',
  block: 'plan-card',
  props: { plan: { id: 'solo', name: 'Solo', features: ['One seat'] } },
  text: { chooseLabel: 'Choose Solo' },
  language: 'en',
  pageAddress: '/blog/a-post', // the post's own path, never the editor's
});
```

- Copy `web/draw-block-worker.js` of the release into the plugin and give its address. A browser starts a worker only from the page's own origin. A content security policy on the admin pages needs `worker-src 'self'`.
- `definition` is `web/definition.json`, or the one you follow. After a change give it the new one with `drawer.use(definition)`.
- It fails for a block that does not fit its card, such as one half filled in, and for one that takes over 10 seconds. Save nothing for it.
- It refuses values that are too large: more than 5,000 values, 200 in one list, 10,000 characters in one text, 262,144 in all of them, or 100 deep. The HTML may be at most 1,048,576 bytes. A post you draw for may be written by someone who wants your browser to stand still.
- **Remember each drawing that failed**, by the hash of its values and the release (`hash` and `release`). In PHP, work out the hash as [below](#the-hash). Do not ask for that block again until one of the two changes. Otherwise one bad post costs every trusted person 10 seconds on every admin page.
- **Draw at most three blocks for each admin page**, one after another, and stop at the first that fails. Many different bad blocks cost 10 seconds each, and no hash remembers them before they are drawn. So one admin page never works for more than 30 seconds, in the worker and beside the page. The next page goes on with the next blocks.
- It asks nothing of the network and draws nothing on the page. The HTML is the one `renderBlockToHtml` gives in Node.

### 3. Keep it

Keep, for each block: `html`, `hash`, `pieces`, `release`, `sender` and `signature`.

- `sender` is `user:` and the number of the user, such as `user:3`, or `service` for the drawing service. **Take the user from the session** (`get_current_user_id()`), never from the request.
- `hash` is the one PHP works out from the saved post. Refuse the HTML when the one that was sent differs.
- `signature` says that this site kept this HTML. **Without it the sender means nothing**: an import file or another plugin can write `user:1` beside HTML of its own.

Sign these nine, with a line feed (`\n`) between them and none at the end, as UTF-8:

| | |
|---|---|
| 1 | `inregister-saved-html-2` |
| 2 | The site's number, `get_current_blog_id()` |
| 3 | The post's number |
| 4 | The block's id |
| 5 | `sender` |
| 6 | `hash` |
| 7 | `release` |
| 8 | `pieces`: each as `name=hash`, in the order of the bytes of the names, with a comma between |
| 9 | `html`, as it is |

`release` and `pieces` are in it because they say whether the HTML is old. Without them, whoever writes meta could make old HTML look new.

```php
/** The signature of what is kept for a block, or null when a part of it is not what it should be. */
function inregister_signature( $post_id, $block_id, $kept ) {
	$shapes = array(
		'sender'  => '/^(?:user:[1-9][0-9]*|service)$/D',
		'hash'    => '/^[0-9a-f]{64}$/D',
		'release' => '/^[0-9A-Za-z][0-9A-Za-z.+-]{0,63}$/D',
		'html'    => '//u',
	);
	// Look at the type first. Given a list, preg_match and hash_equals end the page with an error.
	if ( ! is_array( $kept ) || ! is_array( $kept['pieces'] ?? null ) ) {
		return null;
	}
	foreach ( $shapes as $name => $shape ) {
		if ( ! is_string( $kept[ $name ] ?? null ) || preg_match( $shape, $kept[ $name ] ) !== 1 ) {
			return null;
		}
	}
	$pieces = $kept['pieces'];
	ksort( $pieces, SORT_STRING );
	$list = array();
	foreach ( $pieces as $name => $piece ) {
		if ( ! is_string( $piece ) || preg_match( '/^[A-Za-z][A-Za-z0-9:_-]{0,127}=[0-9a-f]{0,64}$/D', "$name=$piece" ) !== 1 ) {
			return null;
		}
		$list[] = "$name=$piece";
	}
	$signed = array( 'inregister-saved-html-2', get_current_blog_id(), (int) $post_id, $block_id, $kept['sender'], $kept['hash'], $kept['release'], implode( ',', $list ), $kept['html'] );
	return hash_hmac( 'sha256', implode( "\n", $signed ), wp_salt( 'auth' ) );
}

/** Whether this site kept this, for this block. Whatever is in the meta, it answers yes or no. */
function inregister_is_signed( $post_id, $block_id, $kept ) {
	$expected = inregister_signature( $post_id, $block_id, $kept );
	return is_string( $expected ) && is_string( $kept['signature'] ?? null ) && hash_equals( $expected, $kept['signature'] );
}
```

`$block_id` is the one you worked out in step 1, never one from the request or the meta. The shapes also keep a line feed out of every part but the HTML, which is last, so no part can run into the next.

**What is in the meta may be of any type.** An import or another plugin can leave a list, a number or nothing where you kept a text. In PHP 8 `hash_equals( $expected, $x )` ends the page with an error when `$x` is a list, a number or `null`, and `preg_match` does so for a list. Then one bad row takes a public page down. So every kept part passes `is_string` before anything else looks at it, and `pieces` passes `is_array`. If one does not, show the empty element.

`signature.tests.json` has a key, the text and the signature of each case, and whether it `passes`. Its `broken` has what may be in the meta in place of a text. Each must give no, and no error.

`wp_salt` reads the secret keys in `wp-config.php`. When they change, no signature holds, and the blocks are drawn again. Where the file has none, WordPress keeps them in the database, so there a copy of the database gives them away. Never send the secret or make a signature for anything but HTML that came through your own route or from the service.

**WordPress does not filter post meta.** Its HTML filter is for a post's content, title and excerpt. Meta goes in as it is sent unless the key has a `sanitize_callback`. So nothing stands between what is sent and your readers but your own code.

- Use a key that starts with `_`, and do not set `show_in_rest`. Then only the plugin's code writes it.
- The route's `permission_callback` asks `current_user_can( 'edit_post', $id )` **and** `current_user_can( 'unfiltered_html' )`. The REST nonce keeps other sites out.
- Refuse an id or a composition the saved post does not have.
- Run the check of step 4, and keep nothing that fails.
- `update_post_meta` takes slashes out of what it is given, so pass the value through `wp_slash`.

### 4. Check the HTML

This is the second line. The first is who sent it. It stops what is broken, old or changed on the way, and what an import or another plugin put in the meta. `saved-html.json` has the list:

| Field | What it says |
|---|---|
| `atoms` | For each atom, the elements it writes. `""` is the block's own element, a `div`, `place` is a place, and `part` is an element with `data-ir-part=""` |
| `atoms[..][..].attributes` | What each attribute of that element holds |
| `.classes`, `.steps` | Its classes, and the first word of those that name a step, such as `ir-gap` for `ir-gap-4`. A step also matches `classPattern` |
| `.screens` | The first word of a class that names a step from a screen size up, such as `ir-gap` for `ir:lg:ir-gap-5`, and the setting of its atom that says it, such as `gap`. See `screenPattern` |
| `.placements` | The classes that move it or put it over others, in the whole sets they are written in |
| `.styles` | For each property of its `style`, what the value looks like |
| `.needs` | Why the element may have a `role`, a `tabindex` or a name that starts with `aria-`: sets of settings of its atom. See rule 7 |
| `.from` | For an attribute that says words, such as `aria-label`: the settings of its atom one of whose value it says |
| `blocks` | For each composition, the atoms it is made of |
| `hiding` | The compositions (`blocks`) and the atoms (`atoms`) that may write `hidden` and `inert` |
| `behaved` | For a `role`, a `tabindex` or a name that starts with `aria-`: the compositions with a behaviour that writes it |
| `screenPattern` | What a step from a screen size up looks like. It gives the size, the first word and the step |
| `screenSteps` | For each of those first words, the steps there are, your own too |
| `placementPattern` | Which classes count as a placement |
| `plainPattern` | What an attribute that holds `plain` looks like |
| `layoutPattern` | The text of the one `<style>` a block may start with. Put the block's id where `{id}` is |
| `addresses` | `schemes` a link may have, `hosts` a file may come from, the elements whose address is a file (`files`), and the definition's `own` addresses |
| `unchecked` | Compositions with an atom of your own, which this list does not know. Always send the empty element for them |

What an attribute holds is one of these, or a list of the few values it may have:

| `holds` | Accept |
|---|---|
| `classes` | Classes of that element: one of `classes`, a step, or a step from a screen size up, as below. Its placement classes, in the order of their bytes with a space between, are one of `placements`, or there are none |
| `style` | Properties of that element, each with a value that matches |
| `id` | Names that start with the block's id and `_`, or with `ir-`, or are a value of the block, or are a value with `-` and more after it |
| `address` | An address that is one of the block's values or in `own`, and of a kind that is allowed |
| `words` | A text that is known, as below, or a name the drawer made, `^ir-[a-z]+-[0-9a-z]{11}$` |
| `plain` | What matches `plainPattern` |

A class such as `ir:lg:ir-gap-5` is a step from a screen size up. Accept it only when all of this is so:

- it matches `screenPattern`, which gives `lg`, `ir-gap` and `5`,
- `ir-gap` is in the element's `screens`, which gives the setting `gap`,
- `5` is in `screenSteps` for `ir-gap`. Compare texts and not numbers: in PHP, `in_array( $step, $steps, true )`, with the step as a string,
- the atom's own tag has `gap`, and `lg:5` is one of its words after the first, as in `gap="3 lg:5"`. Split it on white space.

Read the HTML from start to end, one piece at a time. **Do not use an HTML parser that forgives. Refuse what you do not understand, and never step over it.** Do not take out what is wrong and keep the rest. Refuse the whole block unless:

1. The id matches `^[a-z][a-z0-9-]{0,63}$`. Look at this first, and quote the id (`preg_quote`) where you put it in an expression.
2. The HTML is at most 1,048,576 characters, is UTF-8, and has no control character but tab and line feed. The values are within the limits of step 2.
   **Any `false` from a `preg_` function is a refusal.** `preg_match` gives `false`, and not `0`, for text that is not UTF-8 and when it runs into a limit of its own. `if ( preg_match( $bad, $html ) ) refuse` then lets the HTML through. Compare with `=== 1` for what must match and with `=== 0` for what must not. `preg_replace`, `preg_split` and `preg_replace_callback` give `null` or `false`: refuse then too. Look at the text with `preg_match( '//u', $html ) === 1` first.
3. Each piece is one of five: `<style>…</style>` with no `<` in it, a whole `<textarea …>…</textarea>` with no `<` or `>` in its text, `<name attribute="value">`, `</name>`, or text with no `<` or `>`. Names of elements are small letters. There is one space before each attribute, and its value is in double quotes. A value may have `<` and `>` in it.
   **A browser reads no tag in a stylesheet or a text area.** It ends each at the first `</style>` or `</textarea>`, even one inside a value. A check that reads tags in there lets a script through. That has happened to this check twice.
4. The only character references are `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&nbsp;`.
5. No element is one a browser reads by rules of its own, whatever the list says: `NEVER` in the JavaScript has them.
6. No element stands where a browser would move it: `HOLDS`, `SHAPES`, `DRAWS`, `NOT_IN_ITSELF`, `LISTS` and `ENDS_P` there say where. Shapes stand in an `svg` or a `g` and nowhere else, and any shape but a `g` holds nothing, no element and no words. An `li` stands directly in a `ul` or `ol`. No element is more than 200 deep.
7. The atom of an element is the nearest element round it, itself too, whose name starts with `ir-`. That atom is one the composition, or a composition in its slots, is made of. The element and each attribute are on the list **for that atom and that element**. No attribute is there twice. Every element is closed in its turn. `br`, `col`, `hr`, `img`, `input`, `source`, `track` and `wbr` are not closed.
   Each element whose name starts with `ir-`, each place and each element with `data-ir-part=""` has a `data-ir-made`. They are whole numbers, each once, from 0 with none left out. `hidden` and `inert` stand on one of these only when the element is in `hiding.atoms`, or one of the block's compositions is in `hiding.blocks`.
   An element **in** an atom, which is not the atom's own tag, has a `role`, a `tabindex` or a name that starts with `aria-` only for a reason. Either the atom's own tag has every setting of one of the sets in `needs`, where one set to `false` counts as not there and an empty set is always met. Or one of the block's compositions, in its slots too, is in `behaved` for that name.
   Where `from` names an attribute, what it says is the value of one of those settings, or that value with a comma, a space and more after it. So a button cannot be named by another value than its own label.
8. There is one element round everything: a `div` whose `data-ir-block` is the id, whose `data-ir-page` is `block:` and the composition's name, and whose `lang` is the page's language.
9. The `<style>` is the first thing in the block's own element, is there once and matches `layoutPattern`.
10. Each `data-ir-place` is a place in the block's slots, is there once, and its element is empty.
11. Every text, and every attribute that holds `words`, is known **as a whole**, without the spaces round it. It is one of these:
    - a value of the block, or several after one another with a space or a comma and a space between,
    - one of `texts` in `words/<language>.json`, where each `{name}` in it stands for a value, a number or a date. Look for the words between the names once each, from left to right. Do not make an expression of the text: with a few names in it, one can take minutes to say no,
    - a number or a date: letters only from `platform`, and else only digits, marks and spaces (`\p{N}\p{P}\p{S}\p{Zs}`).

    So a value cannot be cut short, split over elements, or hide a character that is not seen.

The expressions need the `u` and `D` modifiers in PHP. Without `D`, `$` also matches before a last line break.

`savedHtmlProblem` in the release's `web/editor.js` does all of this in JavaScript, in about 330 lines: `packages/web/src/saved-html.ts`. Write yours beside it. Then run it over `saved-html.tests.json`: each case has HTML, the block's values and whether it `passes`, with the rules and words to use. `bytes` has HTML in base64 that is not UTF-8. All of it is refused. **A plugin whose check fails one of them must not show saved HTML.**

**Never add these elements to `wp_kses_allowed_html`.** That list is for everything a writer types. With our elements on it, anyone who may write a post could type them by hand, with any words, and no check would look.

### What the check does not prove

- **That the HTML is what the drawer makes of the values.** Parts inside an atom may be missing or doubled, and parts may be in another order.
- **That the reader's browser puts all of it right.** Waking a block draws every atom again, over what is there. [The record](decisions/0170-an-editor-draws-the-blocks-it-saves.md#7-what-the-readers-browser-puts-right) names the little that stays. Until the block wakes everybody sees the HTML as it is, and a reader without JavaScript sees nothing else.
- **That a number or a date is right.** A price can say another price.
- **That it does not mislead.** Allowed parts can be put together to look like something else.
- **Who made it.** The hash does not either.
- **That it is safe once something else has changed it.**

So it is not a reason to show HTML from someone you do not trust, and no better check would be. Only a trusted browser, or the service, makes HTML you can trust.

### 5. Send it out

In the `render_callback`, show the HTML only when all of this is so:

1. Every kept part is a text (`is_string`), `pieces` is a list, and the signature is right: `inregister_is_signed( $post_id, $block_id, $kept )` from step 3 looks at all of it. Do this **every time**, before anything else looks at what was kept.
2. The hash of the values the post has now is the hash that was kept.
3. The user in `sender` has `unfiltered_html` now (`user_can( $user, 'unfiltered_html' )`), or it is `service`.
4. The check of step 4 passes. Run it here too: an import or another plugin may have written the meta. **Keep its answer**, in the object cache or a transient, under a hash of the HTML, the values, the language and the list. Nobody has measured how long the check takes in PHP: what we know is JavaScript's time, and a page may have many blocks. Look at the types, the signature, the hash and the user each time. They are quick, and a cached answer says nothing of them.

If any of it is not so, send this, with the same id:

```html
<div data-ir-block="post-7-1"></div>
```

Then put your own content in each place, such as the paragraphs in a slot. That is WordPress's own HTML, filtered as always. It is never part of the saved HTML.

**Put the HTML in last.** After blocks are written, WordPress goes on changing the post: it turns quotes into curly ones, runs shortcodes, also inside attributes, and adds to pictures. So a value with `[gallery]` in it would run, and the HTML is no longer what you checked. Let the callback give back a random mark, new for each request, and swap it for the HTML in a `the_content` filter with a priority over 20. A block drawn outside `the_content`, such as in a template part, needs the same care where it is drawn.

On the page, call `drawBlocks` with the same values, language and region, as [using it in a site](using-in-a-site.md#blocks-in-a-page-of-your-own) shows. Write the values into the page with `wp_json_encode` and `JSON_HEX_TAG`, or a `</script>` in a word ends the script.

**Read the page's data only from `script[id="..."]`, never with `getElementById`.** A writer can give any element of a post an `id`, and one with your data's `id` that stands first in the page is the one `getElementById` gives. Then the page draws from what the writer typed.

```js
const data = JSON.parse(document.querySelector('script[id="inregister-blocks"]').textContent);
```

### Before you show any saved HTML

1. Never lower the right. It is `unfiltered_html`, not `publish_posts` or `edit_posts`.
2. Sign what you keep, its release and its pieces too. At every render look that each kept part is a text, then at the signature, the sender's right now, the hash and the check.
3. Take the sender from the session, never from the request.
4. A `preg_` function that fails is a refusal.
5. Remember drawings that failed, draw at most three blocks for each admin page, and hold values to a size before you draw or check them.
6. Put the HTML in last, after everything that changes a post's text.
7. Never add our elements to `wp_kses_allowed_html`.
8. Run every case in `saved-html.tests.json`, `values-hash.tests.json` and `signature.tests.json` in your own tests. If one fails, show no saved HTML.

### The hash

`hash` says whether HTML is old. It proves nothing about who made it.

It is SHA-256, in small hex letters, of this JSON in UTF-8, with no spaces:

```json
{"block":"plan-card","id":"post-7-1","language":"en","props":[],"region":"","slots":[],"text":{"chooseLabel":"Choose Solo"}}
```

- All seven names are always there. Left out, `props`, `text` and `slots` are empty and `region` is `""`.
- Names are in the order of their bytes, at every depth. Lists keep their order.
- An empty object is written `[]`, as PHP has one empty array for both. So is an object whose names are `0`, `1` and on in order: it is written as a list.
- `/` and letters beyond ASCII are written as they are.

In PHP that is: decode JSON to arrays, `ksort( $value, SORT_STRING )` on every array that is not a list, then `json_encode` with `JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_LINE_TERMINATORS`, then `hash( 'sha256', ... )`. `serialize_precision` must be `-1`, which is PHP's default. `values-hash.tests.json` has values with the text and the hash of each.

A number below 0.0001, or of 1,000,000,000,000,000 or more, is written another way in PHP than in JavaScript. Then the hashes differ and the reader's browser draws. Compare with `===`.

### When to ask the drawing service

Without one, a post made with no editor open goes out with empty elements until someone with `unfiltered_html` saves it or has an admin page open. With one, ask it:

- when a published post has a block with no HTML that may be shown, such as after an import, a REST request or WP-CLI,
- when a scheduled or reviewed post is published without the editor,
- after a design change, for each block whose `pieces` or `release` are old ([how to tell](hosted-drawing.md#know-what-to-draw-again)).

Ask from a scheduled task, never while a reader waits, and never with a post that is not public. Its HTML goes through the same check.

### After a design change

| What changed | What a reader sees |
|---|---|
| A brand: colours, sizes, fonts | The new look at once. It is CSS |
| A composition, an atom, a shared word, a picture | The saved HTML as it was, then the new one when the block wakes. The next save, a trusted browser in the admin pages, or the service puts the first HTML right |
| Your compositions, and the plugin still has old files | New HTML is refused, and readers' browsers draw. So put the files `generate` writes into the plugin with each change of design |

### What the editor way cannot do

- Draw a post while no trusted person is in the admin pages.
- Know the reader's time zone or the time they read at. A moment with a time is written in the writer's time zone, and "today" by the writer's clock, until the block wakes.
- Draw the atoms you coded yourself. They are in your code and not in the release.
- Keep up with a new address. When a post's address changes, a link to it is marked as the current page only once the block wakes or is drawn again.

## A brand in WordPress's own blocks

`themes/<brand>.json` has the brand's colours, fonts, text sizes and spaces as presets, and the look of the page, headings, links and buttons. Each value is the live setting with this build's value behind it, such as `var(--color-action, #2447F9)`. A font is read under the name the stylesheet writes it, such as `var(--ir-font-body, system-ui, sans-serif)`. So on a page that has the brand's stylesheet, a brand change and a dark side reach WordPress's own blocks with no new file.

Use it as a style variation in a theme's `styles/` folder, or hand it to WordPress with the `wp_theme_json_data_theme` filter.

## What was checked

| | How |
|---|---|
| The editor's HTML is the one Node makes, for every composition offered in the sample | A test in Chromium, on a page with other styles and another address |
| What the drawer writes for each of them passes the check, and every bad case is refused | Tests of this repository. One changes good HTML at random and holds what passes to the tree Chromium reads |
| The hash, and every expression in the list | Run in PHP 8.6. The check itself has not been written in PHP |
| What WordPress filters, who has `unfiltered_html`, and in which order it changes a post | Read in the source of WordPress 7.2: `kses.php`, `blocks.php`, `meta.php`, `capabilities.php`, `default-filters.php`. Not run |
| How the editor says a save has ended, `wp_slash` for meta, the REST nonce, `JSON_HEX_TAG` | From memory. Try them before you rely on them |
