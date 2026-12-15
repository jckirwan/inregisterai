# 0003. Three layers, each a base plus an empty registry

**Status:** Accepted, 2026-12-08. A fourth layer is added by [0054](0054-a-fourth-layer-content-language-and-region.md). The product's own compositions leave the base and become recipes, by [0062](0062-the-product-ships-atoms-and-recipes.md): the Components base is atoms and behaviours only
**Box:** All three layers

## Context

The product has to serve companies with their own state, brands and building blocks, without each company forking it.

## Decision

The product works as one service with three layers. Each layer ships a **base** that comes with the product and an **empty registry** the customer fills:

| Layer | Base | Registry the customer fills |
|---|---|---|
| State | UI-only state, API state, the live WebSocket | The state registry: everything registers here, just in time |
| UI config and brand | Base UI config, base assets | The UI config registry, the assets registry |
| Components | Atoms, comprehensive and agnostic | The block registry, the page registry |

```mermaid
flowchart TB
    subgraph State["State layer"]
        UIOnly["UI only"]
        API["API"]
        WS["WebSocket"]
        StateReg[("State registry<br/>everything registers here, JIT")]
    end
    subgraph Brand["UI config and brand layer"]
        BrandSub["Subscription"]
        BaseConfig["Base UI config"]
        Assets["Assets: fonts, icons, images"]
        ConfigReg[("UI config registry")]
        AssetReg[("Assets registry")]
    end
    subgraph Components["Components layer"]
        CompSub["Subscription"]
        Atoms["Atoms"]
        BlockReg[("Block registry")]
        PageReg[("Page registry")]
    end
    ConfigReg --> StateReg
    AssetReg --> StateReg
    BlockReg --> StateReg
    PageReg --> StateReg
    StateReg --> WS
    WS --> BrandSub
    WS --> CompSub
```

The names in this table and diagram are the **boxes** other records and every issue refer to.

## Consequences

- A feature belongs to a box. If it fits none, that is a sign it is not the product ([0002](0002-not-a-component-library.md)).
- `docs/architecture.md` keeps a gap map: each box, what holds it today, and whether it is built, partial or missing.
