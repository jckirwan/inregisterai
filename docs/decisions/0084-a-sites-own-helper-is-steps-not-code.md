# 0084. A site's own helper is a list of steps, not code

**Status:** Proposed, 2026-12-23, #335. The design only: nothing is built, and IR318 holds until it is. Would replace the last point of [0069](0069-a-small-set-of-named-operations-composed-through-args.md) (a site cannot add its own helper) and give derivations the registry [0054](0054-a-fourth-layer-content-language-and-region.md) promised. Keeps [0008](0008-pages-are-described.md), [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and [0072](0072-a-shipped-helpers-card-is-the-products-own.md) as they are
**Box:** State: derivations; the registry service: the door

## Context

A site combines the helpers the product ships and cannot add its own (IR318). #335 asks for a registry of helper code: a card with worked cases, and one version of the code per platform, each proved at the door. That code would run in visitors' browsers and on servers, so it needs a threat model first.

What is true today:

- **Only the web runs helpers.** The files for Swift, MAUI and Laravel hold brand settings and words. "One version per platform" is one version now, and more work for every site when a platform is added.
- **A helper runs while a page is being drawn, and must answer at once.** It cannot be waited for.
- **The product's helpers already compose.** An arg may be another bind with its own `via`. What is missing is a name for a combination, cases that prove it, and a worked-out value as the first operand (0069 lists that gap).
- **The need is not yet proved here.** In this repository's definition, recipes and registered folders, 61 binds use a helper and 12 nest one in another. No nested one appears, word for word, in two files. `double`, the example for IR318, is `plus` by the same number.
- **A site already has a place for code of its own:** a contract map ([0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md)). It turns a call's answer into another shape, comes from the site's own build, and its answer is held to a shape.

## Threat model

**What is protected:** a visitor's session, typed words and private answers; the page; the site's server and its secrets; the registry's store, keys and other projects.

**Who may attack:** someone holding a write key; an AI tool misled by what it read; a project on a hosted registry aiming at its neighbours; a site's own author by mistake. Data can attack too: an answer from a backend is an input nobody checked for size.

| Threat | If a helper is code | If a helper is steps |
|---|---|---|
| Reads the page, storage or a session, and sends it away | Yes, unless walled off. The site's content policy does not stop code from an address it allows | There is no step that reads or sends |
| Reads secrets on the site's server | Yes | No |
| Runs at the door, on the machine that holds every project | Yes: proving a case means running it | Only the product's own code runs |
| Never ends | Yes, and a page cannot stop its own thread | Cannot be written: no loop, and no helper that reaches itself |
| Grows until memory is gone | Yes | **Yes, if nothing stops it.** 24 `join` steps, each reading the last one twice, made 33 million letters from one |
| Passes its cases and does something else later | Yes: cases show answers, not behaviour | No other behaviour exists |
| Differs between platforms or days | Yes: a clock, chance, a locale | Only as far as the product's operations do |
| Hides a private value on its way to an address | Yes: the check cannot see inside | The check reads the steps |

## The ways weighed

### A. Code sent through the door, one version per platform

What #335 sketched. For it to be safe, "may not reach" has to be enforced, not asked for, in each place it runs:

- **In the browser.** Under `default-src 'self'` in Chromium 159, `new Function`, WebAssembly, a worker made from text and an inline sandboxed frame were all refused. What did run was a module from the site's own address, and it saw `document`, `fetch` and the clock. So the site would loosen its policy, or run the code with full reach. A worker or a sandboxed frame from an allowed address does wall it off, but answers later, and drawing cannot wait. Taking names like `fetch` away inside a page is not a wall: any object leads back to them.
- **On the site's server.** Node's `vm` is not a security boundary, by its own documentation. A real wall is another process or machine, with a wait for each value drawn.
- **At the door, and in a hosted registry.** Each project draws in a process of its own, but that process has the service's rights and environment. A draw that takes over 15 seconds is given up on, and the process is not stopped. Neither is a wall for a stranger's code. It would need a locked-down machine for each project.
- **Reading the source and refusing bad words** does not hold for JavaScript. Names can be built while it runs.

It can do anything. It cannot be kept to the rule we would write. It also ends the promise that a site never runs code it did not build ([0023](0023-state-pieces-tiers-file-and-one-api-cache.md)).

### B. The card in the registry, the code in the site's own build

As a map works. The code is as trusted as the rest of the site, so nothing new is exposed and no content policy changes. The site's build would run the cases.

It cannot prove a case at the door. It cannot follow live: a changed card waits for a build, and until then card and code disagree. A hosted registry could not draw or check a page that uses one. Each platform needs its own version. Nothing holds the code to being pure.

### C. A list of steps, each one of the product's own operations

The helper is data. Code every platform already has runs it. It is as strong as the operations the product ships, and no stronger.

It cannot:

- make a new value for each item of a list, such as a price times a quantity on every row;
- multiply, divide or round;
- group a list, or total one field of its items;
- take words apart, match a pattern, or work with dates;
- repeat until something is true.

### D. A small checked language, or WebAssembly

A module with nothing handed in can reach nothing, and one file could serve every platform. But the policy test above refused it: every site would have to add `wasm-unsafe-eval`. It can still loop for ever, and stopping it needs a counter compiled in. Lists and groups must be packed and unpacked for each call. Nobody reviewing the change can read it. A language of our own is the parser on every platform that 0008 and 0069 ruled out.

It can do any sum. It cannot be read at the door, and it costs every site a looser policy.

### E. Nothing new

Keep IR318. Nest binds, name a step with a composition's setting, use a map, or ask for an operation. It costs nothing. It cannot give a combination one name, one place to change it and cases of its own, and a tone or a rule used on ten pages is written ten times.

### Side by side

| | A | B | C | D | E |
|---|---|---|---|---|---|
| Limits enforced, not asked for | No | No | Yes | Partly | Yes |
| Works under a strict content policy | No | Yes | Yes | No | Yes |
| Safe on a hosted registry | No | Not run there | Yes | With a counter | Yes |
| Proved at the door | By running it | No | Yes | By running it | Nothing to prove |
| Follows live | Yes, as code | No | Yes, as data | Yes, as code | Not needed |
| New work for each platform | Every helper | Every helper | None | A runtime | None |
| Any sum | Yes | Yes | No | Yes | No |

## Decision

**C.** It is the least power that gives a site its own named, proved helper. It is also the way a company already adds a formatter ([0067](0067-formatters-by-name-in-the-content-layer.md)): a card that picks from what the product codes.

### The card

```json
"stock.tone": {
  "purpose": "The tone of a stock count: none, few or enough.",
  "value": "integer",
  "takes": { "few": "integer" },
  "returns": "danger | warning | success",
  "steps": {
    "low": { "@value": "compare", "is": "below", "than": "@args.few" },
    "none": { "@value": "compare", "is": "at-most", "than": 0 },
    "some": { "@steps.low": "match", "to": true, "then": "warning", "else": "success" },
    "tone": { "@steps.none": "match", "to": true, "then": "danger", "else": "@steps.some" }
  },
  "gives": "@steps.tone",
  "cases": [
    { "value": 0, "args": { "few": 5 }, "gives": "danger" },
    { "value": 3, "args": { "few": 5 }, "gives": "warning" },
    { "value": 9, "args": { "few": 5 }, "gives": "success" }
  ]
}
```

A page uses it like any other: `{ "@item.left": "stock.tone", "few": 5 }`.

- **A step is one bind through one helper.** It reads `@value`, `@args` and the steps above it, and nothing else: no state, content, call, event or local value. What a helper needs is handed to it, so its answer depends only on what it was given and the page's language.
- **A step may use a shipped helper or another of the site's own.** No helper may reach itself, by any road. `picture-file` is not allowed: it reads the image registry, so a case could change its answer with no change to the helper.
- **A site's helper has a dot in its name, and a shipped one never does.** A later release can then never take a site's name.
- **There is no field for code.** A card with `code` or `targets` is refused, whoever sends it.

### Limits, held at the door

| Limit | Proposed |
|---|---|
| Steps in one helper | 16 |
| Steps once every helper inside is written out | 64 |
| Times an answer may hold the value or one arg | 16 |
| Cases in one helper | 1 to 50 |
| One card, with its cases | 16 KB |
| Site helpers in one definition | 200 |

The third stops the doubling above. The check follows how often each input can land in an answer through the operations that put things together (`join`, `added`, `with-field`, and lists or groups written in args), and refuses the card. It is worked out from the card alone, so it is the same everywhere and costs a visitor nothing.

**There is no limit by clock.** A page cannot stop its own thread, and a clock would make the answer depend on the machine. The steps are bounded, and every operation ends. That bounds the number of steps, not the time: a long list still costs what the operation costs. `kept` with 10,000 keys on 10,000 items took about 0.4 seconds in one run here. That is so today with no helper of the site's own, and is worth its own fix.

### Who may register one

**Any writer**, as for a composition or a formatter. The owner rules guard code. IR903 and IR904 stay as they are, for behaviours: nothing here names a file. 0053 stands with no exception, since no new code enters.

### How the door proves it

1. The shapes: each step is held to the rules a bind is held to today (IR310, IR311, IR317, IR320), from `value` and `takes` to `returns`.
2. The limits, and that nothing reaches itself.
3. **Every case is run**, by the same runner a page uses, with the product's operations. A wrong answer refuses the whole change, naming the case, what it gave and what the card says. A helper is run again when it, or one it uses, changes.
4. The uses. The rules that follow a value look inside the steps, at the place of use: typed words (IR201), icon names, and a private value or a secret on its way to an address (IR661). Following only what goes in is not enough, because a step may read `@value.token`.

A case is proved once for the web at the door. Another platform proves its operations with the product's cases, and runs the site's cases in its own tests.

### How a release and a live site receive it

- **A release** ships the runner and the operations, never a site's helper. The site's cards are in its own `helpers.json`, and `generate` writes them into `web/definition.json` with the rest.
- **A site following live** gets them in the `definition` key it already follows. The helper and the page that uses it arrive in one value, so neither is ahead. There is no new address, no script and no policy change.
- **A site on a release older than the runner** cannot run one. A site moves to that release before its registry takes its first helper, and the changelog must say so.

### When something goes wrong

- **It throws.** The runner catches it, gives nothing (`null`, as for a value left out), and says the helper's name once on the console, never the value. The rest of the page draws. This is needed: `tone-for` throws today when handed a group with a field called `toString`.
- **It loops.** It cannot be written.
- **A platform has no version.** No helper has versions. A platform may lack an operation, and then it cannot claim that release: the test that holds the code to `SHIPPED_HELPERS` fails. A site on an older release that meets an operation it does not know is treated as a throw.

### When steps are not enough

The answer is a new operation in the product, with its card, cases and code, as 0069 set. Every site then has it. The likely first ones are to multiply and divide, total a field, and group a list. For a call's answer, a map does the work now.

A or D should be opened again only by a new record that shows a real need no small operation meets, and a wall that holds in all four places code would run.

## Consequences

- A site can name, prove and share a rule across pages, with no code and no new trust. A project on a hosted registry can too.
- Some helpers cannot be written, and the site must ask the product. That is the price of this choice.
- The runner and the operations must be somewhere the check can use. Today the code is in `packages/web`, and the check does not depend on it.
- The door must take a `helpers` part. Today `register` accepts a change that holds only `helpers`, says it was accepted, raises the version and writes nothing. A part the door does not know should be refused, whatever happens to this record.
- `IR318` would come to mean a helper with no steps, and new codes are needed for the limits, a helper that reaches itself, a name with no dot and a case that gives the wrong answer.

## Open, for the maintainer

- Whether to build it now. The evidence of need here is thin, so E until a site asks is a fair answer. The design does not get harder by waiting.
- The numbers in the limits table. They are proposals, not measurements.
- Whether an owner may lock a helper, as a composition's settings are locked.
