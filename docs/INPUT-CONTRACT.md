# The input contract (`topoyaki: "1"`)

Topoyaki is a front end. It draws one JSON document, a *dataset*, that something else produced.
This page says what goes in that document. The schema is in
[dataset.schema.json](dataset.schema.json); the vocabulary is in [ONTOLOGY.md](ONTOLOGY.md); four
complete datasets are in [../examples/data](../examples/data).

The engine reports every problem it finds in a dataset at once, with a path to each, and still
draws what it can.

## Shape

```json
{
  "topoyaki": "1",
  "meta": { "id": "my-env", "title": "My environment", "asOf": "2026-12-01T12:00:00Z" },
  "feeds": [], "boundaries": [], "entities": [], "relationships": [],
  "claims": [], "adjudications": [], "expectations": [],
  "reference": {}, "coverage": [], "flows": []
}
```

Only `topoyaki` and `meta.asOf` are required. Times are UTC in exactly this form:
`YYYY-MM-DDTHH:MM:SSZ`. Ids use letters, digits and `- . _ : /`.

## `meta`

| Field | Meaning |
|---|---|
| `asOf` | The moment the dataset describes. Ages and staleness are measured from it. |
| `id`, `title`, `description` | Shown in the page and in exports. |
| `ephemeralSeconds` | An entity that lived for less than this is ephemeral. Default 86400. |
| `disclaimer` | Shown with the dataset. The examples use it to say they are contrived. |

## `feeds`: who is speaking

A feed is one stream of data from one tool. A product that provides several kinds of data is
several feeds.

| Field | Meaning |
|---|---|
| `id`, `name` | Identity and display name. |
| `class` | One of the eight source classes (see the ontology). |
| `derivation` | `direct`, or `derived` when the feed computes its data from other feeds. |
| `upstream` | For a derived feed, the feeds it reads. |
| `mechanism` | How it collects, as a short label. Two feeds with the same label are not independent. |
| `refreshSeconds` | How often it is expected to report. Drives staleness. `0` or absent: never stale. |
| `relayedBy` | The feed that carried this data, when it arrived through another tool. Informational. |

## `boundaries`, `entities`, `relationships`: what exists

- A **boundary** has an `id`, a `name`, an optional `parent`, and a free `kind`. Boundaries nest.
  They are trust boundaries, accounts, networks, zones: whatever you draw a box around.
- An **entity** has an `id`, a `type` (free text; some types have defaults, see the ontology), an
  optional `name` and `boundary`, an optional `workload` (the id of the long-lived entity this is
  an instance of), and optional `c4` and `layer` to override the defaults.
- A **relationship** has an `id`, `from`, `to` and a free `type`.

Entities and relationships say only that something is *in the picture*. Everything known about it
comes from claims.

## `claims`: who says what, and when

```json
{ "subject": "bucket:exports", "attribute": "public", "value": true,
  "feed": "cloud-api", "observedAt": "2026-12-01T11:46:00Z" }
```

- `subject` is an entity id or a relationship id.
- `value` is a string, a number or a boolean.
- A feed that only knows a thing exists claims `"attribute": "exists", "value": true`.
- Feeds never overwrite each other. For each attribute, the latest claim from each feed counts.

Four attribute names are reserved:

| Attribute | Meaning |
|---|---|
| `exists` | Presence only. Not shown as an attribute. |
| `validFrom`, `validTo` | When the entity began and ended, as times. |
| `lifecycle` | A lifecycle signal: `scaling-group`, `pod`, `preemptible`, `serverless`, `job`, `container`, `session`. |

## `adjudications`: what a person decided

```json
{ "subject": "db:catalog", "attribute": "owner", "value": "catalog-team",
  "author": "Aiko N.", "decidedAt": "2026-11-29T12:00:00Z", "note": "Tag left over from a migration." }
```

A decision becomes the shown value. The claims it overrules stay visible. Decisions made in the
page are added here and leave with the corrections export.

## `expectations`: what should be watching

```json
{ "type": "server", "feed": "edr" }
{ "type": "bucket", "class": "derivedAnalyzer" }
```

Every observed, not-ended entity of that `type` should have a claim from that `feed`, or from
some feed of that `class`. Where it does not, that is a coverage gap.

## `authority`: who to believe (optional)

By default the engine picks the shown value by source class, per attribute (see the ontology).
To override for an attribute, give the classes in order:

```json
"authority": { "firmware": ["runtimeSensor", "controlPlane", "declaredRecord"] }
```

## `reference`, `coverage`, `flows`: the attack lenses

- `reference` names a technique framework and carries the tactics, in matrix order, and the
  techniques this dataset uses: `{ framework, version, tactics: [{id, name}], techniques: [{id, name, tactics}], notice }`.
  Topoyaki ships no framework data of its own; the dataset brings what it needs, with its notice.
- `coverage` is the environment's own claim about what its feeds could see:
  `{ "technique": "T1530", "feeds": ["audit-log"] }`.
- A `flow` is an attack path: `{ id, name, description, steps }`. Each step has an `id`, a
  `technique`, a `tactic`, the `entity` it happened at, `from` (the step ids before it), a `time`,
  a `note`, and `observedBy` (the feeds that recorded it; empty means nothing did).

## What comes back

The engine answers four requests, each `{ "op": ..., "dataset": ... }`:

| `op` | Also takes | Returns |
|---|---|---|
| `analyze` | | problems, entities and relationships with reconciled attributes, discrepancies, a summary |
| `layout` | `view: { kind: "map" or "stack", axis: "c4", "layer", "source" or "time", includeEnded }` | planes, node positions, boxes |
| `flow` | `flow: id` | the steps in layers |
| `path` | `from`, `to`, `directed` | the shortest path, and how many boundaries it crosses |

Both engines give the same answers. The conformance suite in [../test](../test) holds them to it.
