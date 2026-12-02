# ADR 0008: The corrections export

- **Status:** Accepted; release 0.1.
- **Date:** 2026-12-02
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

ADR 0001 and ADR 0002: Topoyaki writes to nothing, and a person carries corrections back to the
source systems. That needs a file.

## Decision

1. **Two forms of the same content:** CSV for people and spreadsheets, JSON for tools.
2. **Format name `topoyaki-corrections/1`,** stated in the file.
3. **CSV: one row per record,** `record_type` first, a fixed union of columns, blank where they
   do not apply. Types: `export` (one setting per row: format, dataset, as-of time, engine,
   count), `discrepancy`, `decision`.
4. **Columns:** `record_type, id, kind, subject, subject_name, subject_type, attribute,
   shown_value, shown_from, competing_values, source, age_seconds, expected, decided_value,
   author, decided_at, note, setting, value`. Columns are only ever added at the end within a
   version.
5. **Competing values are written with their sources:** `value <feed+feed> | value <feed>`.
6. **Cells a spreadsheet would run as a formula are neutralised:** a value beginning with `=`,
   `+`, `-`, `@`, tab or carriage return is prefixed with an apostrophe. Names and attribute
   values come from source systems and may be attacker-controlled.
7. **RFC 4180 quoting, CRLF line ends, UTF-8 with a byte-order mark.**
8. **The export names the engine that produced it.**
9. **It is produced in the page, with no network.**

## Alternatives considered

- **Per-system patch files** (one for the configuration database, one for the register).
  Rejected for now: it would put product knowledge into a tool-agnostic front end.

## Consequences

- The export is built in the shell (`src/text.js`), from engine output, so there is one
  implementation and it is not part of engine conformance.
- This departs from the sketch in ADR 0004's diagram, which listed the export as an engine call.
