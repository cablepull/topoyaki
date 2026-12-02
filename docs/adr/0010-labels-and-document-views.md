# ADR 0010: Labels on a 2D canvas; matrix and lists in the DOM

- **Status:** Accepted; release 0.1.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

ADR 0003 left text in WebGL open. It also said the matrix and tables stay 2D.

## Decision

1. **Labels are drawn on a 2D canvas laid over the WebGL canvas,** projected with the same
   matrix. No glyph atlas.
2. **Labels are culled, not shrunk.** A node label is drawn when the node is large enough on
   screen, selected, or on the attack path; a boundary label when its box is wide enough to hold
   it. Colliding node labels are dropped.
3. **Picking is on the CPU:** the nearest projected node within 22 pixels.
4. **The matrix, the discrepancy list, the step strip, the details panel and the text view are
   DOM.** They are text; the browser lays text out and makes it selectable and accessible.
5. **Nodes are point sprites** with a ring for the most serious discrepancy and a hollow centre
   for ephemeral or unobserved entities. Highlighted links are ribbons, since line width is not
   portable in WebGL.
6. **No depth test.** Fills are translucent and drawn first; lines and nodes are drawn over them.

## Consequences

- Text is always sharp, in any language the system fonts cover.
- A node behind a plane still shows through it. That is accepted for now.
- On a phone the graph takes a fixed share of the screen and the rest of the page scrolls.
