// Builds dist/ and the published pages. No dependencies. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
//   node build.mjs          (run `cargo build --release --target wasm32-unknown-unknown` in wasm/ first to refresh the module)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const VERSION = '0.1.0';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const out = (p, t) => { mkdirSync(new URL(p.replace(/[^/]+$/, ''), import.meta.url), { recursive: true }); writeFileSync(new URL(p, import.meta.url), t); console.log(p, (Buffer.byteLength(t) / 1024).toFixed(0) + ' kB'); };

const built = new URL('wasm/target/wasm32-unknown-unknown/release/topoyaki_engine.wasm', import.meta.url);
if (existsSync(built)) copyFileSync(built, new URL('dist/topoyaki-engine.wasm', import.meta.url));
const wasm = readFileSync(new URL('dist/topoyaki-engine.wasm', import.meta.url));

const banner = `/*! topoyaki ${VERSION} | Copyright (c) 2026 Mehmet Yilmaz | PolyForm Noncommercial License 1.0.0 | https://github.com/cablepull/topoyaki */\n`;
const start = `
/* One call: Topoyaki.start(element, { datasets: [{ title, data }] }). Uses the embedded WebAssembly engine, or JavaScript if it will not load. */
(function (root) {
  var B64 = '${wasm.toString('base64')}';
  root.Topoyaki.wasmBytes = function () { var s = atob(B64), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  root.Topoyaki.start = function (element, options) {
    options = options || {};
    if (!options.wasmBytes && options.engine !== 'javascript') { try { options.wasmBytes = root.Topoyaki.wasmBytes(); } catch (e) { /* JavaScript engine */ } }
    return root.Topoyaki.mount(element, options).ready;
  };
  root.Topoyaki.engineJS = root.TopoyakiEngineJS; root.Topoyaki.text = root.TopoyakiText;
})(typeof self !== 'undefined' ? self : this);
`;
const bundle = banner + ['src/engine.js', 'src/wasm-engine.js', 'src/text.js', 'src/shell.js'].map(read).join('\n') + start;
out('dist/topoyaki.js', bundle);

const examples = readdirSync(new URL('examples/data/', import.meta.url)).sort().map((f) => JSON.parse(read('examples/data/' + f)));
const order = ['dashi-labs', 'miso-mutual', 'umami-assist', 'tamago-water'];
examples.sort((a, b) => order.indexOf(a.meta.id) - order.indexOf(b.meta.id));
const safe = (t) => t.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const page = (script, data) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>topoyaki</title>
<meta name="description" content="Topoyaki: system mapping and visualization for security data. Runs from this one file.">
<style>html,body{margin:0;height:100%;background:#12100e}#app{height:100vh;height:100dvh}</style>
</head>
<body>
<div id="app"></div>
<noscript>Topoyaki needs JavaScript.</noscript>
${script}
<script>
(function () {
  var params = {}; (location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) params[p[0]] = decodeURIComponent(p[1] || ''); });
  function go(datasets) {
    Topoyaki.start(document.getElementById('app'), { datasets: datasets, dataset: params.example, view: params.view, mode: params.mode, engine: params.engine,
      onState: function (s) { try { history.replaceState(null, '', '#example=' + encodeURIComponent(s.dataset || '') + '&view=' + s.view); } catch (e) { /* file pages may refuse */ } } })
      .then(function (app) { window.topoyakiApp = app; if (params.select) app.select(params.select); });
  }
  ${data}
})();
</script>
</body>
</html>
`;
// 1. the single file: everything inside, runs from disk
const single = page('<script>\n' + safe(bundle) + '\n</script>', 'go(' + safe(JSON.stringify(examples.map((d) => ({ title: d.meta.title, data: d })))) + ');');
out('dist/topoyaki.html', single);
out('docs/app/index.html', single);
// 2. the CDN page: loads the pinned release, fetches the example data beside it
for (const d of examples) out('docs/examples/data/' + d.meta.id + '.json', JSON.stringify(d) + '\n');
out('docs/examples/cdn.html', page(`<script src="https://cdn.jsdelivr.net/gh/cablepull/topoyaki@v${VERSION}/dist/topoyaki.js"></script>`,
  `Promise.all(${JSON.stringify(examples.map((d) => 'data/' + d.meta.id + '.json'))}.map(function (u) { return fetch(u).then(function (r) { return r.json(); }); })).then(function (list) { go(list.map(function (d) { return { title: d.meta.title, data: d }; })); });`));
// 3. the vocabulary, for people and models
const E = require('./src/engine.js');
out('docs/ontology.json', JSON.stringify({ topoyaki: VERSION, engine: E.version, contract: '1', vocabulary: E.vocabulary }, null, 1) + '\n');
