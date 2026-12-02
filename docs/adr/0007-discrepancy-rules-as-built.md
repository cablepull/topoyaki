# ADR 0007: When an absence counts as a discrepancy

- **Status:** Accepted; release 0.1.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

ADR 0002 defined the discrepancy kinds. Run literally over the four example environments, two of
them flooded the list. Every role and every pod was "unregistered" because no configuration
database lists roles or pods. Every business service was a "ghost" because no sensor can see a
business service. An advisory matcher that reads only the asset register made retired controllers
look observed.

## Decision

1. **Unregistered needs a type the records cover.** An observed, undeclared subject is
   unregistered only if some subject of the same type is declared somewhere in the dataset.
2. **Ghost needs a type the observers cover.** A declared, unobserved subject is a ghost only if
   some subject of the same type is observed somewhere in the dataset.
3. **The same two rules apply to relationships,** by relationship type.
4. **Ephemeral entities are never unregistered.**
5. **A feed observes only if it could have looked.** A derived feed whose root feeds are all
   declared records is not an observer. It still contributes claims.
6. **An expectation may name a feed, not only a class.** "Every server should have the endpoint
   sensor" is about one feed; the class is too coarse when two sensors share it.
7. **Staleness is raised per entity and feed,** from the feed's newest claim on that entity, and
   not for entities that have ended.

## Alternatives considered

- **Lists of exempt types in the dataset.** Rejected: the dataset already shows which types its
  records and observers cover.
- **Raise everything and filter in the interface.** Rejected: the text for a model and the
  corrections export would carry the noise.

## Consequences

- A discrepancy list a person can read: 19 to 51 items per example instead of 33 to 93.
- A type that is declared exactly once switches the rule on for every observed subject of that
  type. That is intended, and worth knowing when preparing a dataset.
- Both engines implement these rules and the conformance fixtures cover them.
