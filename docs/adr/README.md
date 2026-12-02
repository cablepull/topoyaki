# Architecture decision records

One file per decision that shapes the tool and would be expensive to reverse. Each records the
context, what was decided, what was rejected and why, and what follows from it. A decision is not
edited after it is accepted; a later decision supersedes it and says so.

| No. | Decision | Status | Date |
|---|---|---|---|
| [0001](0001-scope-and-input-contract.md) | Front end only, fed by an input contract; tool-agnostic by source class | Accepted; not yet built | 2026-12-02 |
| [0002](0002-claims-discrepancies-and-ephemerality.md) | Claims instead of facts, discrepancies as objects, ephemeral assets in two tiers | Accepted; not yet built | 2026-12-02 |
| [0003](0003-own-renderer-and-constrained-3d.md) | Own WebGL2 renderer, no runtime dependencies, constrained 3D | Accepted; not yet built | 2026-12-02 |
| [0004](0004-dual-engine.md) | JavaScript engine as reference, optional WebAssembly build, one conformance suite | Accepted; not yet built | 2026-12-02 |
| [0005](0005-distribution.md) | Single-file build, CDN releases, GitHub Pages for documentation and examples | Accepted; not yet built | 2026-12-02 |
| [0006](0006-license-and-attribution.md) | PolyForm Noncommercial 1.0.0; attribution to Mehmet Yilmaz only | Accepted | 2026-12-02 |

## UML

Diagrams are Mermaid, kept in the repository, and tracked with the decision they belong to.
Diagrams for a decision that has not been built yet live beside it:

- [0001-uml.md](0001-uml.md): where Topoyaki sits, and the source classes.
- [0002-uml.md](0002-uml.md): the claims model, discrepancy kinds, and asset lifecycle.
- [0003-uml.md](0003-uml.md): renderer parts, and the views.
- [0004-uml.md](0004-uml.md): engine selection and fallback, and the conformance suite.

Once the code exists, its diagrams move into `../INTERACTIONS.md`, which will describe the tool
as it is.
