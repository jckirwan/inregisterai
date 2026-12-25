# api-wordpress

Reads a standard WordPress through its built-in REST API (`/wp-json/wp/v2`), by the contract's call names. Tested against a small local server that answers as the handbook and WordPress's controllers say. No real WordPress was contacted.

| File | What it is |
|---|---|
| `connector.ts` | Sends a call. Error body to status, totals from headers, abort, nonce |
| `content.ts` | Post HTML to rich text, and the two answer maps |
| `contract.json` | Ready calls: posts, pages, post by slug, categories, tags, media, a custom post type |

## Register it

Copy the calls you need from `contract.json`. Then, when the site makes the client and the layer:

```ts
import { isSafeAddress, pictureAddressProblem } from '@inregister/release/core';

const connectors = { wp: wordpressConnector({ lists: ['wp.posts'] }) }; // createClient({ baseUrl, connectors, settings })
const mappers = wordpressMaps({ isSafeAddress, pictureAddressProblem, pictureHosts: ['blog.example'] }); // createContractLayer
```

`wp.url` is `https://blog.example/wp-json`. Without pretty permalinks it is `https://blog.example/?rest_route=`. Add your uploads host to `pictureHosts` in the definition too.

## Before and after

```js
const posts = await apiFetch({ path: '/wp/v2/posts?per_page=10', parse: false }); // your code reads headers and HTML
```

```json
"data": { "posts": { "call": "wp.posts", "input": { "page": "@state.news.page", "per_page": "@state.news.size" }, "map": "wp.postRows" } }
```

For the `paged-list` recipe, give the call `"search": "@state.news.q"`, `"orderby": "@state.news.sort"` and `"order": "@state.news.direction"`, with column keys `title` and `date`. The connector turns `ascending` into `asc`.

## What WordPress does that matters

- Totals are in the `X-WP-Total` and `X-WP-TotalPages` headers. A call named in `lists` answers `{ rows, total, pages }`. `per_page` is 1 to 100.
- Past the last page of posts, pages or a custom type is a 400 (`rest_post_invalid_page_number`). The connector asks page 1 for the totals and answers no rows, so the list goes to its last page. Categories and tags just answer an empty list.
- On another origin the two headers must be in `Access-Control-Expose-Headers`. WordPress core does this. A cache, proxy or plugin can strip it, and the list then fails rather than guess.
- A slug answers a list. `wp.article` says `found: false` unless it holds exactly one.
- `title`, `excerpt` and `content` are HTML. `content.ts` keeps headings, paragraphs, lists, links, bold, italic and pictures with alt text. Quotes, tables, embeds and the rest are left out and said. Shortcodes a plugin did not render stay as words, with a warning. A picture inside a paragraph follows it.
- A browser reads HTML with `DOMParser`. A server has none: pass `parse`, an HTML standard parser that runs no script, or the maps throw.
- Custom post types and fields need `show_in_rest`. Empty `meta` or `acf` arrives as `[]` or `false`; the connector makes it `{}`.

## Signed in and private

- **Same origin, as the WordPress user.** `wordpressConnector({ nonce: () => window.wpApiSettings?.nonce })`, with the nonce WordPress prints (`wp_create_nonce('wp_rest')`). It goes only to the page's own origin, with the cookie. A stale one is a 403: reload. These answers are not marked as the visitor's, so keep them in no kept slice, and sign out with a full page load.
- **Writes** go only with the nonce, on the same origin.
- **Application password.** Only through the gateway: `wpKeyed` in `contract.json` (`site-token`, `prefix: "Basic "`). The secret `wp.basic` is base64 of `user:application-password`, given to the gateway alone. **Anyone who reaches your gateway can make these calls.** Use a user with the fewest rights, fix `status`, and never let a call take `status`, `context` or `password`, or an `{id}` that could name a draft.
- Through the gateway only the body comes back, so there are no totals and no paged list, and it needs pretty permalinks. Its `GET` calls only.

## Moving over

1. Add one call to the contract and point one page at it. Your old fetching keeps running beside it.
2. Do the next one. The two share nothing, so go at your own pace.
3. At the end delete your `fetch` or `apiFetch` helpers, header reading, HTML cleaning and `dangerouslySetInnerHTML` for posts.

## Not this recipe

- **WPGraphQL:** use the `api-graphql` recipe.
- **WooCommerce:** its own API (`/wp-json/wc/v3`, its own keys) with its own calls. Its keys belong on a server.
- **WordPress.com:** a different address, `https://public-api.wordpress.com`, with paths such as `/wp/v2/sites/<site>/posts`.
