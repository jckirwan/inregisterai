# 0005. One door, guarded by the check

**Status:** Accepted, 2026-12-08
**Box:** State: state registry (its door)

## Context

AI tools and people both change the design system. A change that breaks a rule must never reach a site, whoever made it.

## Decision

- Every change enters through one door: the registry, over MCP for AI tools or HTTP with a write key for scripts and people.
- The check runs at the door on the definition as it would be after the change. A change that adds a problem is refused with each problem and its fix, and nothing is written.
- The product does not simply ship a block such as a toast. It ships the registry, and a block is registered in it.
- Who may write, and how that is proved, is part of the product.

## Consequences

- New rules about the product are written as check rules, so they hold at the door for everyone.
- Rules from other records (one owner per state key, an icon that exists, an image with alt text) belong in the check.
