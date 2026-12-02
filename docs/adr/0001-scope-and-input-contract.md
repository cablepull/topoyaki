# ADR 0001: Front end only, fed by an input contract; tool-agnostic by source class

- **Status:** Accepted. Not yet built.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The starting question was how to gather data from logs, security tools and a configuration
management database, and visualize it around system mapping, for both language models and people.
Collection, entity storage and querying are large problems with existing products. The part worth
building here is the mapping and the visualization.

Naming specific products in the design would tie it to them. Products also span several kinds of
data: one vendor's platform can be a runtime sensor, a posture analyzer, an identity monitor and
a log store at once.

## Decision

1. **Topoyaki is a front end only.** It maps and visualizes data handed to it. It does not
   collect, poll, store or query source systems.
2. **Nothing is written back.** The page never changes a source system. It can export a
   corrections file that a person carries back themselves (see ADR 0002).
3. **One input contract.** A documented, versioned format carries entities, relationships,
   claims, source descriptions, timestamps and lifecycle. Anything that can be exported into the
   contract can be shown. The contract is specified in its own document, with a JSON schema.
4. **Tool-agnostic.** No product is named in the model. Sources are described by class.
5. **Source classes:**

   | Class | What it is | Authoritative for |
   |---|---|---|
   | Control plane | The system of origin describing itself | Existence, configuration, lifecycle |
   | Identity and access | Identity providers and access management | Principals, entitlements, trust relationships |
   | Runtime sensor | Endpoint and network sensors | What ran, what communicated |
   | Event store | Log platforms and audit trails | Time-ordered observations; no entity model of its own |
   | Derived analyzer | Posture and vulnerability tools | Findings computed from other classes |
   | Declared record | Configuration databases, service catalogs, infrastructure as code, architecture documents | Intent, ownership, business context |
   | Human adjudication | Decisions made in Topoyaki | Whatever the person decided, with author and date |
   | Reference knowledge | ATT&CK and similar frameworks | Vocabulary only; asserts nothing about the environment |

6. **The unit of classification is the data feed, not the vendor or product.** One product may
   contribute several feeds, each with its own class.
7. **Each feed declares:** the entity and claim types it may assert; whether it is direct or
   derived, and from which upstream class; its collection mechanism; its expected refresh
   interval; and the identity keys it supplies.
8. **Relayed data keeps its origin.** A record from one tool that arrives through another is
   attributed to the tool that observed it, with the relay recorded as transport.
9. **Analytical lenses** are views over the same data: MITRE ATT&CK, kill chain, trust
   boundaries, and C4 as a zoom projection (context, container, deployment). C4's component and
   code levels are out of scope: the source classes above do not see inside a deployable unit.
10. **Two audiences, one dataset.** The same loaded data is drawn for a person and returned as
    compact, attributed text for a language model.

## Alternatives considered

- **A full platform: collectors, a graph store and a front end.** Rejected: most of the effort
  would go to collection and entity resolution, which is not what this project is for.
- **Classify by product.** Rejected: products span classes, and the classification would go stale
  each time a vendor ships a module.
- **C4 as the underlying model.** Rejected: C4 is a hierarchy, and identity and access
  relationships cut across it. It has no notion of observed versus declared, of time, or of trust
  boundaries. It works as a projection.

## Consequences

- Someone else's exporter must produce the contract. Topoyaki ships examples and a validator, not
  collectors.
- The input contract becomes the public interface. It needs a schema, a version and a validator
  from the first release.
- The page can run with no network at all, since it has nothing to call.
