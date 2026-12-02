# topoyaki

A system mapping and visualization front end for security data. *Topo*, for topology; the rest is
takoyaki.

Topoyaki draws what a set of systems looks like according to the sources that describe them, and
shows where those sources disagree. It is a front end only: it does not collect, store or query
anything. It reads data that has been exported into its input contract and renders it for people
and for language models.

**Live examples: https://cablepull.github.io/topoyaki/**

**Status:** release 0.1.0. See [RELEASES.md](RELEASES.md).

## Try it

- Open [dist/topoyaki.html](dist/topoyaki.html) from disk. One file, no server, no network.
- Or from the CDN:

```html
<div id="app" style="height:100vh"></div>
<script src="https://cdn.jsdelivr.net/gh/cablepull/topoyaki@v0.1.0/dist/topoyaki.js"></script>
<script>
  Topoyaki.start(document.getElementById('app'), { datasets: [{ title: 'Mine', data: myDataset }] });
</script>
```

## What it shows

- **System map.** Trust boundaries as nested boxes; in 3D, as volumes.
- **C4 levels.** Context above containers above deployment.
- **Declared vs observed.** What the records say on one plane, what the sources see on another.
  A thing with no partner is a discrepancy.
- **Layers.** Network, workload, data and identity on separate planes. An attack path reads as a
  staircase.
- **Lifetimes.** Height is time. Short-lived instances are short, and still there.
- **Attack flow.** Steps in order with technique, tactic and kill chain phase, where the path
  crosses a boundary, and which source recorded each step, or that none did.
- **Matrix.** Techniques by tactic: used, recorded, and what could have seen them.
- **Discrepancies.** Every disagreement, with the claims behind it. Decide one in the page;
  export the lot as corrections.
- **For a model.** The same data as text in which every value names its source and its age.

## Intents

1. **Map and visualize** systems, their state, and activity on them, from data handed to the page.
2. **Stay tool-agnostic.** Sources are handled by class, so a new tool is a new export, not a
   redesign.
3. **Presume no source perfect.** Trust is graded by how directly a source observes what it
   reports.
4. **Denote discrepancies** between sources, and merge the metadata they agree on.
5. **Identify what is ephemeral,** and keep its history.
6. **Serve language models and people** from the same data.
7. **Support analytical lenses:** MITRE ATT&CK, kill chain, trust boundaries, and C4 as a zoom
   projection.
8. **Use 3D where it adds value,** and only there.
9. **Run anywhere a browser does:** from a CDN, or as a single page opened from a file.

## Documentation

| | |
|---|---|
| [docs/INPUT-CONTRACT.md](docs/INPUT-CONTRACT.md) | The dataset format, and [the schema](docs/dataset.schema.json) |
| [docs/ONTOLOGY.md](docs/ONTOLOGY.md) | Every concept and vocabulary, and [as JSON](docs/ontology.json) |
| [docs/INTERACTIONS.md](docs/INTERACTIONS.md) | How it works, in UML (Mermaid) |
| [docs/LLM-GUIDE.md](docs/LLM-GUIDE.md) | For language models: embed it, feed it, read its exports |
| [docs/adr](docs/adr/README.md) | Decision records |
| [docs/NEXT.md](docs/NEXT.md) | Notes for the next version |

## Build and test

No dependencies. Node 22 and, for the WebAssembly engine, Rust with the `wasm32-unknown-unknown`
target.

```
node examples/generate.mjs      # regenerate the example datasets
npm run wasm                    # compile the WebAssembly engine
node build.mjs                  # dist/ and the published pages
node test/conformance.mjs       # both engines against the record
```

The examples are contrived. Any similarity to real companies is coincidental. Similarities to how
real environments drift and how real intrusions unfold are intended.

## License

[PolyForm Noncommercial License 1.0.0](LICENSE). Copyright (c) 2026 Mehmet Yilmaz. This is not an
open source license as the Open Source Initiative defines the term, because it restricts
commercial use. For commercial licensing, contact the author.

The example datasets carry technique names from MITRE; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
