# 0016. HTML first, and agnostic of the app's stack

**Status:** Accepted, 2026-12-06
**Box:** Components: atoms; all targets

## Context

The product has to serve React, Vue, Laravel, MAUI and Swift apps, and the browser now does much of what frameworks used to.

## Decision

- HTML first: blocks are standard custom elements, pages come back as HTML5, and the product leans on what browsers do by themselves.
- Agnostic: a React app, a Vue app, a Laravel app, a MAUI app and a Swift app can each use the same definition. It is infrastructure as code for a design system.
- Responsive design works at the container level, not only the page.

## Consequences

- No block depends on a framework, and no layer's core does.
- Native targets get generated settings, words and a typed client rather than blocks.
