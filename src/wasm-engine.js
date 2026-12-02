/*! topoyaki WebAssembly engine loader. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* Wraps the compiled engine in the same interface as the JavaScript engine. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TopoyakiEngineWasm = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* bytes: ArrayBuffer or Uint8Array holding the .wasm module. Resolves to an engine. */
  function create(bytes) {
    return WebAssembly.instantiate(bytes, {}).then(function (res) {
      var ex = res.instance.exports, enc = new TextEncoder(), dec = new TextDecoder('utf-8');
      function run(request) {
        var input = enc.encode(JSON.stringify(request));
        var ptr = ex.topoyaki_alloc(input.length);
        new Uint8Array(ex.memory.buffer, ptr, input.length).set(input);
        var out = ex.topoyaki_run(ptr, input.length);
        ex.topoyaki_free(ptr, input.length);
        var len = new DataView(ex.memory.buffer).getUint32(out, true);
        var text = dec.decode(new Uint8Array(ex.memory.buffer, out + 4, len));
        ex.topoyaki_free(out, len + 4);
        return JSON.parse(text);
      }
      var probe = run({ op: 'none' });
      if (!probe || typeof probe.version !== 'string') throw new Error('engine did not answer');
      return {
        name: 'WebAssembly', version: probe.version, run: run,
        analyze: function (ds) { return run({ op: 'analyze', dataset: ds }); },
        layout: function (ds, view) { return run({ op: 'layout', dataset: ds, view: view }); },
        flow: function (ds, id) { return run({ op: 'flow', dataset: ds, flow: id }); },
        path: function (ds, from, to, directed) { return run({ op: 'path', dataset: ds, from: from, to: to, directed: directed === true }); }
      };
    });
  }
  return { create: create };
});
