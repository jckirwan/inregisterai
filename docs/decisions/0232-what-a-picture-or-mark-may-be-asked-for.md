# 0232. What a picture or a mark may be asked for

**Status:** Proposed, 2027-01-02. Box: atoms.
**Waits for:** the maintainer to accept or refuse it at the merge.

## Context

People needed more of pictures and marks: a code in a brand's colour with a picture on it, a watermark set another way, a handle on a comparison, a strip of slides that follows a finger. Each could be met by a typed colour or size, or by a new atom. Neither is wanted.

## Decision

1. Each need is a setting on the atom or behaviour that already draws the thing, with named steps. A colour is one of the brand's tones.
2. A code's colours are mixed toward the ink and the paper, so any tone stays dark on light enough to be read.
3. A picture in the middle of a code is a recipe over two atoms. It asks for the highest error level.
4. A picture turned on its side keeps its room, when it has a ratio.
5. Cutting a heading to a number of lines stays refused ([0024](0024-per-use-looks-are-named-steps.md)).

## Consequences

- No new atom.
- A turned picture with no ratio still turns about its middle and may draw over what is beside it.
