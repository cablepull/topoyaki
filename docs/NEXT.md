# Next

Notes for the next version. Nothing here is decided.

## Engine
- Keep the dataset inside the WebAssembly module between calls, and return layout as typed arrays,
  so the WebAssembly engine is faster than the reference and not slower (ADR 0009).
- Align matched entities across planes in the C4 and layer stacks.
- Boundary crossings on a path: name the boundaries crossed, not only count them.
- Staleness for relationships.

## Views
- Select a boundary: show what is inside, what crosses it, and by which relationships.
- Depth-aware drawing, so a node behind a plane is dimmed.
- A time scrubber on Lifetimes: move "now" and see what existed.
- Declared vs observed for relationships as its own filter: only the undeclared flows.
- Matrix: load a full framework file beside the dataset, to show what is *not* used.

## Data in
- Example exporters for one feed of each source class, to show the contract from the other side.
- A command-line validator (`node bin/topoyaki-check.mjs dataset.json`).

## Out
- Per-view image export.
- A dataset diff: two as-of moments, what changed between them.
