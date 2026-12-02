# Ontology

The concepts Topoyaki works in, how they relate, and the fixed vocabularies. The machine-readable
vocabulary is [ontology.json](ontology.json), generated from the engine at build time so it cannot
drift from the code. The diagrams are in [INTERACTIONS.md](INTERACTIONS.md) and beside the
[decision records](adr/README.md).

This is captured as the tool is built. A term is added here in the same change that introduces it.

## 1. Core concepts

| Concept | Definition | Identified by |
|---|---|---|
| **Dataset** | One JSON document describing an environment at one moment (`meta.asOf`). | `meta.id` |
| **Feed** | One stream of data from one tool. The unit of trust. A product may be several feeds. | `id` |
| **Source class** | What kind of witness a feed is. Fixed list, below. | name |
| **Boundary** | A named enclosure: trust boundary, account, network, zone, cell. Boundaries nest. | `id` |
| **Entity** | A thing in the picture: a system, a workload, an instance, an identity, a data store, a person. | `id` |
| **Workload** | A long-lived logical entity that short-lived instances belong to. | an entity other entities name in `workload` |
| **Instance** | An entity with a `workload`. Always ephemeral. | `id` |
| **Relationship** | A directed link between two entities, with a free type. | `id` |
| **Claim** | One feed asserting one value for one attribute of one subject at one time. | subject, attribute, feed, time |
| **Subject** | What a claim is about: an entity or a relationship. | `id` |
| **Attribute** | A named property. Its name decides which source class is believed. | name |
| **Adjudication** | A person's decision on an attribute. A claim with an author. | subject, attribute, time |
| **Discrepancy** | A recorded disagreement or absence. Five kinds, below. Never resolved silently. | `d1`, `d2`, ... |
| **Expectation** | A statement that a type of entity should be seen by a feed or class. | type, feed or class |
| **Technique, tactic** | Vocabulary from a framework the dataset brings (`reference`). | framework id |
| **Flow** | An attack path: ordered steps, each a technique at an entity. | `id` |
| **Step** | One technique, one tactic, one entity, one time, and the feeds that recorded it. | `id` |
| **Coverage** | The environment's own claim that a feed could see a technique. | technique |
| **Engine** | Pure computation over a dataset. Two builds, one behaviour. | name, version |
| **View** | One way of drawing the analysed dataset. | `id` |
| **Plane** | One level of a stacked view. In 3D, a height; in 2D, a panel. | index, name |

## 2. Relations

| From | Relation | To | Notes |
|---|---|---|---|
| Feed | has class | Source class | exactly one |
| Feed | derives from | Feed | `upstream`; the direct feeds at the end of the chain are its *roots* |
| Feed | shares mechanism with | Feed | same `mechanism` label |
| Boundary | is inside | Boundary | `parent` |
| Entity | is inside | Boundary | `boundary`; at most one |
| Instance | is an instance of | Workload | `workload` |
| Relationship | runs from, to | Entity | *crosses* when the two entities are in different boundaries |
| Claim | is about | Subject | |
| Claim | is asserted by | Feed | |
| Adjudication | overrules | Claim | the claims stay |
| Discrepancy | concerns | Subject | and, by kind, an attribute, a feed, or an expectation |
| Step | happens at | Entity | |
| Step | follows | Step | `from` |
| Step | uses | Technique | under one tactic |
| Step | is recorded by | Feed | `observedBy`; none means the step was unseen |

## 3. Source classes

| Class | What it is | Believed first for |
|---|---|---|
| `controlPlane` | The system of origin describing itself | existence, configuration, lifecycle; the default |
| `identityAndAccess` | Identity providers, access management | `mfa`, `privileged`, `memberOf`, `entitlement`, `lastAuth`, `keyAge` |
| `runtimeSensor` | Endpoint and network sensors | `osVersion`, `kernel`, `listening`, `process`, `lastLogon`, `agentVersion`, `image`, `firmware` |
| `eventStore` | Log platforms, audit trails | nothing first; time-ordered observation |
| `derivedAnalyzer` | Tools that compute findings from other feeds | nothing first; secondhand |
| `declaredRecord` | Configuration databases, registers, infrastructure as code, drawings | `owner`, `team`, `businessService`, `criticality`, `environment`, `costCenter`, `dataClassification` |
| `humanAdjudication` | Decisions made by a person | whatever was decided; always wins |
| `referenceKnowledge` | Frameworks | asserts nothing about the environment |

Default order for any other attribute: control plane, identity and access, runtime sensor, event
store, derived analyzer, declared record. A dataset can override the order per attribute.

**Observer.** A feed *observes* unless it is a declared record, an adjudication, reference
knowledge, or a derived feed whose roots are all declared records. An advisory matcher that reads
only the asset register does not observe anything.

**Independence.** Two feeds are independent only if their roots do not overlap and they do not
share a mechanism. *Corroboration* is the number of independent groups among the feeds that assert
the shown value.

## 4. Derived properties

| Property | Of | Rule |
|---|---|---|
| declared | subject | some declared-record feed has a claim on it |
| observed | subject | some observer feed has a claim on it |
| shown value | attribute | the adjudication if there is one; else the claim from the best-ranked class, newest first |
| status | attribute | `single` (one feed), `agreed`, `conflict`, `adjudicated` |
| stale | claim | older than its feed's refresh interval |
| ephemeral | entity | has a workload, or a lifecycle signal, or lived less than `ephemeralSeconds` |
| state | entity | `ended` (its `validTo` has passed); `declared-only` (not observed); `stale` (every timed observer is overdue); else `current` |
| crosses | relationship | its ends are in different boundaries |
| C4 level | entity | `c4` if given; else by type: context, deployment, otherwise container |
| layer | entity | `layer` if given; else by type: identity, network, data, otherwise workload |

## 5. Discrepancy kinds

| Kind | Raised when | Not raised when |
|---|---|---|
| `unregistered` | observed, not declared | the entity is ephemeral; or no subject of that type is declared anywhere (the records do not cover that type) |
| `ghost` | declared, not observed | no subject of that type is observed anywhere (nothing could have seen it) |
| `attributeConflict` | the feeds' latest values for one attribute differ | never suppressed; an adjudication marks it decided |
| `staleness` | a feed's newest claim on an entity is older than its refresh interval | the entity has ended |
| `coverageGap` | an expectation is not met | the entity has ended or is not observed |

## 6. Views

| View | Kind | Third axis in 3D | Flat equivalent |
|---|---|---|---|
| System map | map | boundary walls: trust boundaries as volumes | nested boxes |
| C4 levels | stack | abstraction: deployment, container, context | three panels |
| Declared vs observed | stack | kind of source: declared below, observed above | two panels |
| Layers | stack | network, workload, data, identity | four panels |
| Lifetimes | stack | time, oldest at the bottom, now at the top | the map, with state styling |
| Attack flow | stack by layer, with the step strip | as Layers; the path reads as a staircase | panels |
| Matrix | document | none | technique grid by tactic |
| Discrepancies | document | none | list by kind |
| For a model | document | none | attributed text |

## 7. Kill chain phases

Topoyaki groups a framework's tactics into seven phases for the step strip and the matrix. This
grouping is Topoyaki's own. No framework publishes it.

| Phase | Tactics |
|---|---|
| Reconnaissance | reconnaissance |
| Weaponization | resource-development, ai-attack-staging |
| Delivery | initial-access, ai-model-access |
| Exploitation | execution |
| Installation | persistence, privilege-escalation, stealth, defense-evasion, defense-impairment, evasion |
| Command and control | command-and-control |
| Actions on objectives | everything else |

## 8. Names that are free text

Entity types, relationship types, boundary kinds, attribute names outside the lists above, and
mechanism labels are not controlled. A dataset uses the words its environment uses. The types
with built-in defaults are listed in [ontology.json](ontology.json).
