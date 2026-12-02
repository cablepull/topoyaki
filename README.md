# topoyaki

A system mapping and visualization front end for security data. *Topo*, for topology; the rest is
takoyaki.

Topoyaki draws what a set of systems looks like according to the sources that describe them, and
shows where those sources disagree. It is a front end only: it does not collect, store or query
anything. It reads data that has been exported into its input contract and renders it for people
and for language models.

**Status:** design. Nothing is built yet. The decisions so far are in
[docs/adr](docs/adr/README.md).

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

## Planned shape

- Own WebGL2 renderer for 2D and 3D. No runtime dependencies.
- A JavaScript engine as the reference, and an optional WebAssembly build with the same API.
- Releases served from a CDN; documentation and examples on GitHub Pages.

## License

[PolyForm Noncommercial License 1.0.0](LICENSE). Copyright (c) 2026 Mehmet Yilmaz. This is not an
open source license as the Open Source Initiative defines the term, because it restricts
commercial use. For commercial licensing, contact the author.
