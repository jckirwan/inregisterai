# 0330. A rule that names one of the product's own elements needs no mark

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** Components: atoms (the shared stylesheet)

Adds to point 1 of [0219](0219-a-rule-that-names-the-products-own-needs-no-mark.md). Its other points stay.

## Context

A rule that names a class of the product's own is written once. A rule that names an element of its own, such as `ir-text-field[labelplace='beside']`, was still written once for each scope, like a rule of the reset. The settings added since 0.25.0 took the stylesheet 108 bytes over its budget of 224 KiB. The budget stays.

## Decision

**An element whose name starts with `ir-`, outside `:not()`, counts as the product's own name**, as its classes and `data-ir` attributes do. A rule that names one says no mark and is written once.

## Consequences

- The release's sheet is about 5 KB smaller, and a site's own build with blocks of its own up to 17 KB. What is drawn is the same: 24 views of the sample's pages gave the same picture to the pixel.
- Such a rule also reaches an atom inside an element marked `data-ir-no-reset`, as the rules for its classes already do.
- The reset and every rule that names no name of the product's are written as before, once for each scope, so a host's page is tested against no more than it was.
