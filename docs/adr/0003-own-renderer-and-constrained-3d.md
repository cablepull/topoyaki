# ADR 0003: Own WebGL2 renderer, no runtime dependencies, constrained 3D

- **Status:** Accepted. Not yet built.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The tool should not shy away from 3D where it provides value. The graph libraries considered
either draw in 2D only (Cytoscape.js) or are built around free-floating 3D force layouts. Any
library used must also allow the tool to be licensed under its own terms (ADR 0006).

## Decision

1. **Topoyaki has its own WebGL2 renderer** for both 2D and 3D. One renderer, one visual
   language.
2. **No runtime dependencies.** The graph model, queries, layout, picking, labels and camera are
   written here.
3. **Constrained 3D.** The third axis carries one meaning at a time, chosen by the view:

   | View | Third axis |
   |---|---|
   | Abstraction stack | C4 level: context, container, deployment; vertical lines show what realizes what |
   | Declared versus observed | One plane per kind of source; a discrepancy is a node with no partner, or a link on one plane only |
   | Layered relationships | One plane each for identity, network and workload; an attack path reads as a staircase |
   | Lifetimes | Time; ephemeral instances are short segments under a long-lived workload |
   | Trust boundaries | Boundaries as volumes; a path visibly pierces the wall |

4. **Each plane is laid out in 2D.** There is no free-floating 3D force layout.
5. **Every 3D view has a 2D equivalent** of the same data, for reading, export and print.
6. **The ATT&CK matrix and tables stay 2D.**
7. **Layouts are deterministic:** seeded and stable-ordered (required by ADR 0004).
8. **Tempora's code is not shared.** Topoyaki starts fresh as an independent codebase.

## Alternatives considered

- **Cytoscape.js for 2D with three.js for 3D.** Rejected: faster to a demo, but two rendering
  paths to keep consistent, and two dependencies.
- **A 3D force-graph library.** Rejected: built around the free-floating layout this decision
  avoids.
- **A shared core with Tempora.** Rejected for now: the projects stay independent.

## Consequences

- Layout is the largest piece of work taken on: nested layout for boundaries and containers,
  layered layout for attack flows, and plane assignment for the 3D views.
- Text in WebGL needs its own answer (a glyph atlas, or a 2D canvas overlay). To be decided in a
  later record.
- There are no third-party notices to carry for the JavaScript build, which keeps licensing
  simple.
