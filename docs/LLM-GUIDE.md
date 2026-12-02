# Topoyaki for language models

Read this to use Topoyaki well and quickly: to *produce* a dataset for it, to *embed* it in a
page, or to *read* what it exports.

## What it is

A browser front end that maps systems and shows where the sources describing them disagree. It
collects nothing. You give it one JSON dataset.

## Make a page

```html
<!DOCTYPE html><meta charset="utf-8">
<style>html,body{margin:0;height:100%}#app{height:100vh}</style>
<div id="app"></div>
<script src="https://cdn.jsdelivr.net/gh/cablepull/topoyaki@v0.1.0/dist/topoyaki.js"></script>
<script>
  var dataset = { /* contract below */ };
  Topoyaki.start(document.getElementById('app'), {
    datasets: [{ title: dataset.meta.title, data: dataset }],
    view: 'source'          // map, c4, source, layer, time, flow, matrix, disc, text
  });
</script>
```

For a page that must work offline, copy `dist/topoyaki.js` inline into a `<script>` tag. It has no
other files: the WebAssembly engine is embedded, and the JavaScript engine takes over if it cannot
start. `Topoyaki.start` resolves to an app object: `app.select(id)`, `app.setView(id)`,
`app.load(dataset)`, `app.state`.

## Make a dataset

Follow [INPUT-CONTRACT.md](INPUT-CONTRACT.md). The rules that matter most:

1. **Do not merge sources yourself.** Emit one claim per feed per attribute, with the time that
   feed observed it. Topoyaki does the reconciling. If you pick a winner first, the discrepancy
   is lost.
2. **One feed per kind of data,** not per vendor. Give each its true `class`, and for derived
   feeds list `upstream`. Give feeds that share a collection path the same `mechanism`.
3. **Set `refreshSeconds` honestly.** It is what makes "stale" mean something.
4. **Times are `YYYY-MM-DDTHH:MM:SSZ`.** Nothing else parses.
5. **Short-lived things:** give instances a `workload`, and claim `validFrom`, `validTo` and
   `lifecycle` from the feed that knows.
6. **Existence without attributes:** claim `exists: true`.
7. **Do not invent technique names.** Copy ids, names and tactics from the framework's published
   data into `reference`, with its version and notice.
8. **Check your work:** run it through the engine and read `problems`.

```js
const E = require('./src/engine.js');
const res = E.analyze(dataset);       // res.problems should be empty
console.log(res.summary);
```

## Read what it exports

- **"For a model" text.** One fact per line. Every attribute line ends with a bracket naming the
  status and each source with its age. `DISPUTED` means sources disagree; `STALE` means the source
  is overdue; "one source" means uncorroborated. Never restate a disputed or stale value as fact:
  say who claims it and how old the claim is.
- **Corrections CSV** (`topoyaki-corrections/1`). `record_type` is `export` (settings),
  `discrepancy`, or `decision`. Columns are in [adr/0008-corrections-export.md](adr/0008-corrections-export.md).
- **Engine output** is plain JSON; see the table at the end of the input contract.

## Vocabulary

[ONTOLOGY.md](ONTOLOGY.md) defines every term. [ontology.json](ontology.json) lists the fixed
vocabularies exactly as the engine has them.
