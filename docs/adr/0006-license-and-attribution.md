# ADR 0006: PolyForm Noncommercial 1.0.0; attribution to Mehmet Yilmaz only

- **Status:** Accepted.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The author intends to license the tool himself. Any library used must allow that. Tempora, the
author's forensic timeline library, is under the PolyForm Noncommercial License 1.0.0.

## Decision

1. **License: PolyForm Noncommercial License 1.0.0,** the same as Tempora. The author reserves
   the right to license the tool commercially.
2. **Copyright: Mehmet Yilmaz.** The required notice is in [LICENSE](../../LICENSE).
3. **Attribution is to Mehmet Yilmaz (cablepull) only.** No co-author lines, generated-by lines
   or session links in commits, files, pull requests or documentation.
4. **Dependencies must permit licensing under these terms.** The JavaScript build has no runtime
   dependencies (ADR 0003). Anything compiled into the WebAssembly build is listed, kept to a
   minimum, permissively licensed, and has its notice shipped.
5. **Copyleft dependencies are not used.**

## Alternatives considered

- **MIT.** Rejected: it does not restrict commercial use.
- **Other PolyForm variants.** Not chosen: consistency with Tempora.

## Consequences

- This is not an open source license as the Open Source Initiative defines the term, and the
  README says so.
- A third-party notices file is needed as soon as the WebAssembly build has any dependency.
- This record is a statement of intent, not legal advice.
