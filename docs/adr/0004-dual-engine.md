# ADR 0004: JavaScript engine as reference, optional WebAssembly build, one conformance suite

- **Status:** Accepted. Not yet built.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The tool should support WebAssembly builds. It must also run as a single page opened from a file,
be easy to debug, and be easy for a language model to generate pages against.

## Decision

1. **Two parts.** The *engine* is pure computation with no DOM: the model, reconciliation
   (ADR 0002), queries and layout. The *shell* is JavaScript: the renderer, interaction, file
   loading and the interface.
2. **The JavaScript engine is the reference.** It defines correct behaviour.
3. **The WebAssembly engine is an optional build with the same API.** It exists for speed on
   large datasets.
4. **One conformance suite.** Shared fixture files give an input dataset and the expected output.
   Both engines must pass all of them. The fixtures are also the public examples.
5. **Comparison rule.** Everything matches exactly except computed coordinates, which match
   within a small stated tolerance.
6. **Features land in the JavaScript engine first.** The WebAssembly engine follows once the
   fixtures exist.
7. **Automatic fallback.** If the WebAssembly engine fails to load or to start, the page runs on
   the JavaScript engine and says which engine is in use.
8. **The engine in use is always visible** in the page and in every export.

## Alternatives considered

- **WebAssembly only, JavaScript as shell.** Rejected: one engine to maintain, but a compile step
  for every change, harder debugging, and a hard failure wherever the module cannot load.
- **JavaScript only.** Rejected: WebAssembly builds are a stated requirement.

## Consequences

- Two engines must be kept in parity. The conformance suite is what makes that tractable, so it
  is built before the second engine.
- Layout must be deterministic in both engines (ADR 0003).
- The single-file build must carry the WebAssembly module inside it (ADR 0005).
