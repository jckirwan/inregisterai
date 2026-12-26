# 0054. A fourth layer: content, language and region

**Status:** Accepted, 2026-12-14, by the maintainer, in discussion. Built in parts, which the [gap map](../architecture.md#the-four-layers-and-what-holds-them) lists. Adds to [0003](0003-three-layers-each-a-base-plus-an-empty-registry.md), which keeps its three layers and their shape. Partly replaced by [0069](0069-a-small-set-of-named-operations-composed-through-args.md): for derivations, a site combines the product's helpers and cannot add its own until a helper code registry (#335). Partly replaced by [0125](0125-constraints-are-named-rules-held-by-state-and-their-words-are-content.md): state holds a constraint, not a field, the rules are a closed list with no pattern, and a company adds none of its own.
**Box:** All layers: a new layer, **Content, language and region**, and new boxes in State and in UI config and brand

## Context

[0003](0003-three-layers-each-a-base-plus-an-empty-registry.md) set three layers. Each answers one question: State is what a page knows, UI config and brand is how it looks, Components is what it is. What a page *says* had no layer of its own. Words, languages and page content exist, but sit beside the definition without a box.

Work on behaviours ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) found more kinds of thing that sites write as code today and that a closed list can cover: when a look applies, how a value is shown, what a value must be, and what happens outside the page. Each needs a home in a layer before it can be built. In maintenance tests, agents hand-wrote most of these: a price per square foot, opening times, a time already gone that a form accepted, filters lost between pages, the same entry listed twice.

## Decision

### A fourth layer: Content, language and region

It answers what the page says, in which language, for which region. Like the others it has a base and a registry, registers into the state registry, and is followed live through a subscription.

| | Base | Registry the customer fills |
|---|---|---|
| Content, language and region | Words and languages (shared words, plural rules); **formatters**: money, numbers, dates, times, relative time, lists and units, shown for the reader's region; **messages**: what a person is told, for example when a value does not fit | The **content registry**: page content, a company's own words, languages and regions |

The name says *region* as well as *language* because a formatter is not only a language question: the same language shows money and dates differently from one region to another.

### Where the other new pieces live

| Piece | Layer and box | What it is |
|---|---|---|
| Conditions | UI config and brand: base UI config | When a look applies: print, dark, forced colours, reduced motion, orientation, hover or touch, container size. Settings per screen size already exist; this widens the idea, including print for one use |
| Local state | State: UI only | Values a composition owns ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) |
| Overlay stack | State: UI only | The one owner of which overlays are open ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)) |
| Derivations | State base | Shaping data before it is drawn: filter, sort, group, remove duplicates, count, paginate, search |
| Effects and timing | State base | What happens outside the page: keep a value in the address, remember it on this device, copy and share, focus after moving between pages, timers with WCAG 2.2.1 limits; and when an event acts: debounce, throttle, delay, once |
| Constraints | State base | What a value must be: required, a range, a pattern, not in the past, matches another field, a file's type and size. They wrap the browser's own constraint validation |
| Behaviours | Components: behaviours base and behaviour registry | [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) |

Validation is two things: a **constraint** in State, and a **message** in Content, language and region. A field names its constraints; the check requires a message for each.

Debounce and its kind are not a separate thing a site writes: they are options on an event, written where the event is.

### The diagram

The three layers keep their shape and order from 0003. The fourth sits below them and follows the same two paths: its registry registers into the state registry, and its subscription follows live.

```mermaid
flowchart TB
    subgraph State["State layer"]
        UIOnly["UI only<br/>local state, overlay stack"]
        API["API"]
        WS["WebSocket"]
        Deriv["Derivations"]
        Effects["Effects and timing"]
        Constraints["Constraints"]
        StateReg[("State registry<br/>everything registers here, JIT")]
    end
    subgraph Brand["UI config and brand layer"]
        BrandSub["Subscription"]
        BaseConfig["Base UI config<br/>with conditions"]
        Assets["Assets: fonts, icons, images"]
        ConfigReg[("UI config registry")]
        AssetReg[("Assets registry")]
    end
    subgraph Components["Components layer"]
        CompSub["Subscription"]
        Atoms["Atoms, the only coded blocks"]
        Behaviours["Behaviours"]
        BlockReg[("Block registry: compositions")]
        PageReg[("Page registry")]
        BehaviourReg[("Behaviour registry")]
    end
    subgraph Content["Content, language and region layer"]
        ContentSub["Subscription"]
        Words["Words and languages"]
        Formatters["Formatters"]
        Messages["Messages"]
        ContentReg[("Content registry")]
    end
    ConfigReg --> StateReg
    AssetReg --> StateReg
    BlockReg --> StateReg
    PageReg --> StateReg
    BehaviourReg --> StateReg
    ContentReg --> StateReg
    StateReg --> WS
    WS --> BrandSub
    WS --> CompSub
    WS --> ContentSub
    Behaviours -. reads motion and timing .-> BaseConfig
```

## Consequences

- Every issue can name a box for these pieces. [docs/architecture.md](../architecture.md) lists the new boxes as missing until they are built.
- Words and page content move under a box they already behaved like. Nothing about how they are written changes yet.
- Formatters build on the platform's `Intl`, so a site never formats money or dates in code. A region is a setting of the reader or the page, not of a brand.
- Each new kind follows the same pattern as atoms and behaviours: a closed list with a card, coded and tested once, used by name in the definition, held by the check, and registered through the same door so a company can add its own.
- Open, for later records: who owns the new layer among the specialists; whether routing and sign-in guards are a further kind or belong to the page registry and the contract layer; and the full lists of formatters, conditions, derivations, effects and constraints, researched the way atoms and behaviours were.
