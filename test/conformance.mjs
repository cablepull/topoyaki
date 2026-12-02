// Conformance suite: both engines must give the same answers, and the answers on record.
// Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
//   node test/conformance.mjs            compare JavaScript, WebAssembly and test/expected
//   node test/conformance.mjs --update   rewrite test/expected from the JavaScript reference
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const JS = require(join(root, 'src/engine.js'));
const WasmLoader = require(join(root, 'src/wasm-engine.js'));
const update = process.argv.includes('--update');
const TOLERANCE = 1e-9; // coordinates only; everything else must match exactly

function diff(a, b, path, out) {
  if (out.length > 5) return;
  if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > TOLERANCE) out.push(`${path}: ${a} vs ${b}`); return; }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') { if (a !== b) out.push(`${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`); return; }
  if (Array.isArray(a) !== Array.isArray(b)) { out.push(`${path}: array vs object`); return; }
  if (Array.isArray(a)) { if (a.length !== b.length) { out.push(`${path}: length ${a.length} vs ${b.length}`); return; } a.forEach((x, i) => diff(x, b[i], `${path}[${i}]`, out)); return; }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) { if (!(k in a) || !(k in b)) { out.push(`${path}.${k}: missing on one side`); continue; } diff(a[k], b[k], `${path}.${k}`, out); }
}

function requests(ds) {
  const reqs = [{ op: 'analyze' }, { op: 'layout', view: { kind: 'map' } }, { op: 'layout', view: { kind: 'map', includeEnded: true } }];
  for (const axis of ['c4', 'layer', 'source', 'time']) reqs.push({ op: 'layout', view: { kind: 'stack', axis } });
  const flows = ds && Array.isArray(ds.flows) ? ds.flows : [];
  for (const f of flows) if (f && typeof f.id === 'string') reqs.push({ op: 'flow', flow: f.id });
  reqs.push({ op: 'flow', flow: 'no-such-flow' });
  const ents = ds && Array.isArray(ds.entities) ? ds.entities.filter((e) => e && typeof e.id === 'string') : [];
  if (ents.length > 1) {
    const pick = [0, Math.floor(ents.length / 3), Math.floor(ents.length / 2), ents.length - 1].map((i) => ents[i].id);
    for (let i = 0; i < pick.length; i++) for (let j = 0; j < pick.length; j++) if (i !== j) { reqs.push({ op: 'path', from: pick[i], to: pick[j] }); reqs.push({ op: 'path', from: pick[i], to: pick[j], directed: true }); }
  }
  reqs.push({ op: 'path', from: 'nope', to: 'nope' }, { op: 'nonsense' });
  return reqs;
}

const fixtures = [];
for (const f of readdirSync(join(root, 'examples/data')).sort()) fixtures.push(['example-' + f.replace('.json', ''), join(root, 'examples/data', f)]);
for (const f of readdirSync(join(root, 'test/fixtures')).sort()) fixtures.push([f.replace('.json', ''), join(root, 'test/fixtures', f)]);

const wasmPath = join(root, 'dist/topoyaki-engine.wasm');
const wasm = existsSync(wasmPath) ? await WasmLoader.create(readFileSync(wasmPath)) : null;
if (!wasm) console.log('note: dist/topoyaki-engine.wasm not built; checking the JavaScript engine only');

let failures = 0, checks = 0;
for (const [name, file] of fixtures) {
  const ds = JSON.parse(readFileSync(file, 'utf8'));
  const got = requests(ds).map((r) => ({ request: r, js: JS.run({ ...r, dataset: ds }) }));
  const expectedFile = join(root, 'test/expected', name + '.json');
  if (update) writeFileSync(expectedFile, JSON.stringify(got.map((g) => ({ request: g.request, result: g.js }))) + '\n');
  const expected = existsSync(expectedFile) ? JSON.parse(readFileSync(expectedFile, 'utf8')) : null;
  if (!expected) { console.log(`FAIL ${name}: no expected output on record`); failures++; continue; }
  if (expected.length !== got.length) { console.log(`FAIL ${name}: ${got.length} requests, ${expected.length} on record`); failures++; continue; }
  got.forEach((g, i) => {
    const label = `${name} ${JSON.stringify(g.request)}`;
    let out = []; diff(expected[i].result, g.js, 'result', out); checks++;
    if (out.length) { failures++; console.log(`FAIL javascript vs record: ${label}\n  ${out.join('\n  ')}`); }
    if (wasm) {
      out = []; diff(g.js, wasm.run({ ...g.request, dataset: ds }), 'result', out); checks++;
      if (out.length) { failures++; console.log(`FAIL webassembly vs javascript: ${label}\n  ${out.join('\n  ')}`); }
    }
  });
}
console.log(`${fixtures.length} fixtures, ${checks} checks, ${failures} failures` + (wasm ? `; engines: ${JS.name}, ${wasm.name}` : ''));
process.exit(failures ? 1 : 0);
