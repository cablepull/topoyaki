# ADR 0009: The engine boundary is JSON, and what 0.1 measured

- **Status:** Accepted; release 0.1.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

ADR 0004 said the WebAssembly engine "exists for speed on large datasets". Release 0.1 built both
engines and measured them.

## Decision

1. **One entry point, both engines:** a request object in, a result object out.
   `{ op: "analyze" | "layout" | "flow" | "path", dataset, ... }`. The WebAssembly module takes
   the request as UTF-8 JSON and returns UTF-8 JSON. It keeps no state between calls.
2. **No dependencies in the Rust engine.** It has its own small JSON reader and writer, and a
   hand-written ABI (`topoyaki_alloc`, `topoyaki_run`, `topoyaki_free`). There is no generated
   glue code and no third-party notice to ship.
3. **Strings are ordered by UTF-16 code unit in both engines,** so sorted output matches for any
   text.
4. **Layout uses only addition, multiplication, comparison and square root.** Coordinates match
   exactly; the suite still allows a tolerance of 1e-9.
5. **Record what was measured.** In 0.1 the WebAssembly engine is *slower* than the JavaScript
   engine: about 0.2 s against 0.1 s to analyse a synthetic dataset of 3,120 entities and 15,400
   claims, on the build machine under Node 22. The cost is the JSON crossing in both directions
   and an engine written for parity first.
6. **The WebAssembly engine is still the default in the page,** so that it is exercised, with
   the JavaScript engine one click away and automatic on failure.

## Consequences

- ADR 0004's reason for the WebAssembly build is not yet true. Its other reasons stand: one API,
  a conformance suite, a fallback.
- Making it true means keeping the dataset inside the module between calls and returning typed
  arrays for layout. That is recorded in [../NEXT.md](../NEXT.md).
- 472 conformance checks pass across eight fixtures, including malformed input.
