# ADR 0005: Single-file build, CDN releases, GitHub Pages for documentation and examples

- **Status:** Accepted. Not yet built.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The tool must be totally hostable from a CDN, and every feature must be demonstrable from a
single page application running from a file. Documentation is public on GitHub Pages, including
the examples.

Browsers restrict pages opened from a file: module imports and network requests for other local
files generally fail.

## Decision

1. **A single-file build.** One HTML page with the script and styles inside it, as a classic
   script with no module imports and no requests at run time.
2. **Every feature works in the single-file build.** A feature that needs a server is not
   accepted.
3. **Data reaches the page three ways:** embedded in the page (the examples), chosen with a file
   picker, or dropped onto the page.
4. **The WebAssembly module is embedded** in the single-file build and started from bytes. The
   CDN build may load it as a separate file.
5. **No service worker.** Any background work uses workers created from inline code.
6. **Releases are tagged on GitHub and served from a CDN.** Pages pin a release.
7. **Documentation and examples are on GitHub Pages,** loading pinned releases from the CDN.
8. **Exports work offline:** anything the page can export, it exports with no network.

## Alternatives considered

- **A dev server for the demos.** Rejected: "runs from a file" is the requirement.
- **Module build only.** Rejected: fails when opened from a file.

## Consequences

- The build produces at least two artifacts: the single-file page and the CDN bundle.
- The single-file page grows with the embedded module. Its size is tracked per release.
- Examples must be checked both from the CDN and opened from a file before each release.
