# Releases

Every feature, by release, keyed to the commit that shipped it.

## 0.1.0 (2026-12-02)

Tag `v0.1.0`. The first build.

**Contract and engine**
- Input contract `topoyaki: "1"`, with a JSON schema and a validator that reports every problem
  with its path.
- Claims model: per-feed claims, authority by source class per attribute, corroboration counted
  over independent feeds only.
- Five discrepancy kinds: unregistered, ghost, attribute conflict, staleness, coverage gap.
- Ephemeral entities: workloads and instances, lifecycle signals, nothing deleted.
- Deterministic layout: nested map, and stacks by C4 level, layer, kind of source, and time.
- Attack flow layering, and shortest path with boundary crossings.
- Two engines with one interface: JavaScript (reference) and Rust compiled to WebAssembly, with
  no dependencies. A conformance suite: 8 fixtures, 472 checks.

**Front end**
- Own WebGL2 renderer, 2D and 3D, no runtime dependencies.
- Nine views: system map (trust boundaries as volumes in 3D), C4 levels, declared vs observed,
  layers, lifetimes, attack flow with a kill chain step strip, technique matrix, discrepancies,
  and text for a model.
- Details for any entity or relationship: every claim, its source, its age, its status.
- Decide a disputed value in the page; the decision is recorded as a claim.
- Exports: corrections as CSV and JSON, and attributed text.
- Open or drop a dataset file. Deep links: `#example=...&view=...&select=...&mode=2d&engine=javascript`.
- Runs as one file opened from disk, and from a CDN. Automatic fallback to the JavaScript engine.
- Works at phone width.

**Examples** (all contrived)
- Dashi Labs: cloud-native SaaS. Miso Mutual: hybrid enterprise. Umami Assist: AI agent platform.
  Tamago Water: treatment plant. Technique ids, names and tactics taken from MITRE ATT&CK
  Enterprise 20.1, ATT&CK for ICS 20.1 and MITRE ATLAS 5.6.0.

**Known limits**
- The WebAssembly engine is slower than the JavaScript engine in this release (ADR 0009).
- No depth sorting: nodes show through planes.
- Boundaries cannot be selected, only the entities in them.
- Labels thin out rather than rearrange when crowded.
