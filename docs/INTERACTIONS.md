# Interactions

How Topoyaki 0.1 works, in diagrams. This describes the tool as built. Diagrams for decisions sit
beside the [decision records](adr/README.md); the vocabulary is in [ONTOLOGY.md](ONTOLOGY.md).

## 1. Parts

```mermaid
flowchart LR
  subgraph Engine["Engine: pure computation, JSON in, JSON out"]
    EJ["src/engine.js (reference)"]
    EW["wasm/ (Rust, same answers)"]
  end
  subgraph Shell["Shell: JavaScript"]
    T["src/text.js: text for a model, corrections export"]
    S["src/shell.js: renderer, views, panels"]
  end
  D[(Dataset)]
  D --> S
  S -- "op: analyze, layout, flow, path" --> EJ
  S -- "same requests" --> EW
  EJ --> S
  EW --> S
  S --> T
  S --> GL["WebGL2 canvas: planes, boxes, links, nodes"]
  S --> L["2D canvas over it: labels"]
  S --> DOM["DOM: step strip, matrix, discrepancy list, details"]
```

## 2. Starting, and falling back

```mermaid
sequenceDiagram
  participant P as Page
  participant W as WebAssembly engine
  participant J as JavaScript engine
  participant U as Interface
  P->>W: instantiate from embedded bytes
  alt module starts and answers a probe
    W-->>P: engine
    P->>U: "engine: WebAssembly"
  else it does not
    W-->>P: error
    P->>J: use the reference engine
    P->>U: "engine: JavaScript", with the reason on hover
  end
  U->>P: click the engine button
  P->>U: switch engine, analyse again, redraw
```

## 3. From a dataset to a picture

```mermaid
sequenceDiagram
  participant U as Person
  participant S as Shell
  participant E as Engine
  U->>S: choose an environment, or open or drop a file
  S->>E: analyze(dataset)
  E-->>S: problems, entities, relationships, discrepancies, summary
  U->>S: choose a view
  S->>E: layout(dataset, view)
  E-->>S: planes, node positions, boxes
  S->>S: build the scene (3D heights, or flat panels)
  S->>U: draw
  U->>S: select a node
  S->>U: its claims, by source, with ages and status
  U->>S: "Use this value" on a disputed attribute
  S->>S: append an adjudication to the dataset
  S->>E: analyze again
  E-->>S: the attribute is now adjudicated and the conflict is marked decided
```

## 4. Reconciling one attribute

```mermaid
flowchart TD
  A[Latest claim from each feed] --> B{Adjudicated?}
  B -- yes --> C[Shown value: the decision]
  B -- no --> D[Rank feeds by source class for this attribute]
  D --> E[Shown value: best rank, newest first]
  A --> F{More than one distinct value?}
  F -- yes --> G[Record attributeConflict with every value and its feeds]
  C --> H[Count independent groups among feeds that assert the shown value]
  E --> H
  H --> I[corroboration]
```

Two feeds fall in one group when their root feeds overlap or their mechanism labels match.

## 5. Raising existence discrepancies

```mermaid
flowchart TD
  S[Subject] --> O{Observed by an observer feed?}
  S --> D{Declared by a declared-record feed?}
  O -- yes --> U{Declared?}
  U -- no --> T1{Is any subject of this type declared anywhere?}
  T1 -- yes --> E1{Ephemeral?}
  E1 -- no --> X1[unregistered]
  D -- yes --> G{Observed?}
  G -- no --> T2{Is any subject of this type observed anywhere?}
  T2 -- yes --> X2[ghost]
```

## 6. Entity state

```mermaid
stateDiagram-v2
  [*] --> DeclaredOnly : only declared records speak of it
  [*] --> Current : an observer has reported within its interval
  Current --> Stale : every timed observer is overdue
  Stale --> Current : an observer reports again
  Current --> Ended : validTo has passed
  Stale --> Ended : validTo has passed
  DeclaredOnly --> Current : an observer reports it
  Ended --> [*] : kept, drawn faded, never deleted
```

## 7. Laying out a plane

```mermaid
flowchart TD
  A[Entities on this plane] --> B[Group: boundary tree, then workloads with their instances]
  B --> C[Measure bottom-up: each container packs its children on shelves]
  C --> D[Shelf width: 1.3 times the square root of the children's area]
  D --> E[Place top-down: absolute positions, boxes with depth]
```

Only addition, multiplication, comparison and square root are used, so both engines compute the
same coordinates.

## 8. An attack path over the layers

```mermaid
sequenceDiagram
  participant U as Person
  participant S as Shell
  participant E as Engine
  U->>S: open "Attack flow", choose a path
  S->>E: flow(dataset, id)
  E-->>S: steps in layers
  S->>E: layout(dataset, stack by layer)
  E-->>S: positions on four planes
  S->>U: step strip (phase, technique, crossing, who recorded it)
  S->>U: a ribbon from each step's entity to the next: a staircase between planes
  U->>S: choose a step
  S->>U: select that entity, show its claims
```

## 9. What leaves the page

```mermaid
flowchart LR
  R[Analysed dataset] --> C1["Corrections, CSV (topoyaki-corrections/1)"]
  R --> C2[Corrections, JSON]
  R --> T["Attributed text for a model: whole environment or one entity"]
  C1 -.-> H((A person carries it to the source systems))
  C2 -.-> H
```

Nothing is sent anywhere. Each of these is a file download or a clipboard copy.
