/*! topoyaki shell: renderer and interface. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
(function (root) {
  'use strict';
  var VERSION = '0.1.0';
  var Text = root.TopoyakiText;

  var VIEWS = [
    { id: 'map', label: 'System map', graph: { kind: 'map' }, hint: 'Trust boundaries as nested boxes; in 3D, as volumes.' },
    { id: 'c4', label: 'C4 levels', graph: { kind: 'stack', axis: 'c4' }, hint: 'Context above containers above deployment.' },
    { id: 'source', label: 'Declared vs observed', graph: { kind: 'stack', axis: 'source' }, hint: 'What the records say, beside what the sources see.' },
    { id: 'layer', label: 'Layers', graph: { kind: 'stack', axis: 'layer' }, hint: 'Network, workload, data and identity on separate planes.' },
    { id: 'time', label: 'Lifetimes', graph: { kind: 'stack', axis: 'time' }, hint: 'Height is time. Short-lived instances are short.' },
    { id: 'flow', label: 'Attack flow', graph: { kind: 'stack', axis: 'layer' }, hint: 'An attack path, step by step, over the layers.' },
    { id: 'matrix', label: 'Matrix', hint: 'Techniques by tactic: used, recorded, coverable.' },
    { id: 'disc', label: 'Discrepancies', hint: 'Where the sources disagree.' },
    { id: 'text', label: 'For a model', hint: 'The same data as attributed text.' }
  ];
  var KIND_LABEL = { attributeConflict: 'Sources disagree', unregistered: 'Observed, not declared', ghost: 'Declared, not observed', coverageGap: 'Coverage gap', staleness: 'Stale source' };
  var KIND_ORDER = ['attributeConflict', 'unregistered', 'ghost', 'coverageGap', 'staleness'];
  var KIND_COLOR = { attributeConflict: [0.94, 0.35, 0.35], unregistered: [1.0, 0.62, 0.26], ghost: [0.61, 0.55, 1.0], coverageGap: [1.0, 0.44, 0.71], staleness: [0.91, 0.83, 0.3] };
  var LAYER_COLOR = { workload: [0.36, 0.61, 0.96], data: [0.9, 0.64, 0.24], identity: [0.69, 0.49, 0.94], network: [0.24, 0.78, 0.71], context: [0.62, 0.66, 0.72] };
  /* Topoyaki's own grouping of tactics into kill chain phases. There is no official mapping. */
  var PHASES = ['Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation', 'Installation', 'Command and control', 'Actions on objectives'];
  var PHASE_OF = {
    'reconnaissance': 0, 'resource-development': 1, 'ai-attack-staging': 1, 'initial-access': 2, 'ai-model-access': 2, 'execution': 3,
    'persistence': 4, 'privilege-escalation': 4, 'stealth': 4, 'defense-evasion': 4, 'defense-impairment': 4, 'evasion': 4, 'command-and-control': 5
  };
  function phaseOf(tactic) { var p = PHASE_OF[tactic]; return p === undefined ? 6 : p; }

  var CSS = [
    '.tpk{--bg:#12100e;--panel:#1b1815;--ink:#f0e8de;--dim:#a3978a;--line:#322b25;--hot:#e8743b;--ok:#6fae8a;--bad:#ef5a5a;',
    'position:relative;display:flex;flex-direction:column;height:100%;min-height:520px;background:var(--bg);color:var(--ink);',
    'font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:hidden}',
    '.tpk.light{--bg:#faf6f0;--panel:#fff;--ink:#241e19;--dim:#6d6359;--line:#e3dace;--hot:#c2531d;--ok:#2f7a55;--bad:#c93636}',
    '.tpk *{box-sizing:border-box}.tpk button,.tpk select{font:inherit;color:inherit}',
    '.tpk-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid var(--line)}',
    '.tpk-name{font-weight:700;font-size:17px;letter-spacing:-.01em;margin-right:4px}.tpk-name b{color:var(--hot)}',
    '.tpk select,.tpk-btn{background:var(--panel);border:1px solid var(--line);border-radius:7px;padding:5px 9px;cursor:pointer;max-width:100%}',
    '.tpk-btn:hover,.tpk select:hover{border-color:var(--hot)}.tpk-btn.on{border-color:var(--hot);color:var(--hot)}',
    '.tpk-grow{flex:1}.tpk-engine{font-size:12px;color:var(--dim)}.tpk-engine b{color:var(--ok);font-weight:600}.tpk-engine.fallback b{color:var(--hot)}',
    '.tpk-tabs{display:flex;gap:2px;overflow-x:auto;padding:0 6px;border-bottom:1px solid var(--line);scrollbar-width:thin}',
    '.tpk-tab{background:none;border:0;border-bottom:2px solid transparent;padding:8px 10px;white-space:nowrap;cursor:pointer;color:var(--dim)}',
    '.tpk-tab.on{color:var(--ink);border-bottom-color:var(--hot)}',
    '.tpk-body{flex:1;display:flex;min-height:0}.tpk-stage{position:relative;flex:1;min-width:0;min-height:260px;display:flex;flex-direction:column}',
    '.tpk-canvas{position:relative;flex:1;min-height:0}.tpk-canvas canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}',
    '.tpk-hint{position:absolute;left:10px;bottom:8px;font-size:12px;color:var(--dim);pointer-events:none;max-width:70%}',
    '.tpk-legend{position:absolute;right:8px;bottom:8px;font-size:11px;color:var(--dim);background:color-mix(in srgb,var(--bg) 82%,transparent);padding:6px 8px;border-radius:7px;border:1px solid var(--line)}',
    '.tpk-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:-1px}.tpk-legend div{white-space:nowrap}',
    '.tpk-side{width:340px;max-width:42%;border-left:1px solid var(--line);overflow:auto;padding:12px;background:var(--panel)}',
    '.tpk-doc{flex:1;overflow:auto;padding:14px}',
    '.tpk h3{margin:0 0 2px;font-size:16px}.tpk h4{margin:16px 0 6px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--dim);font-weight:600}',
    '.tpk-sub{color:var(--dim);font-size:12.5px}.tpk-chip{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:1px 8px;margin:2px 4px 2px 0;font-size:11.5px}',
    '.tpk-chip.warn{border-color:var(--hot);color:var(--hot)}.tpk-chip.bad{border-color:var(--bad);color:var(--bad)}.tpk-chip.ok{border-color:var(--ok);color:var(--ok)}',
    '.tpk-attr{border-top:1px solid var(--line);padding:6px 0}.tpk-attr b{font-weight:600}.tpk-attr .v{float:right;max-width:55%;text-align:right;overflow-wrap:anywhere}',
    '.tpk-claim{font-size:12px;color:var(--dim);display:flex;gap:6px;justify-content:space-between;padding:1px 0}.tpk-claim .stale{color:var(--hot)}',
    '.tpk-link{color:var(--hot);cursor:pointer;text-decoration:none;background:none;border:0;padding:0;text-align:left}.tpk-link:hover{text-decoration:underline}',
    '.tpk-row{display:block;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:7px 2px;cursor:pointer}.tpk-row:hover{background:color-mix(in srgb,var(--hot) 9%,transparent)}',
    '.tpk-mini{font-size:11.5px;padding:2px 7px;margin:3px 4px 0 0}',
    '.tpk-strip{display:flex;gap:6px;overflow-x:auto;padding:8px 10px;border-bottom:1px solid var(--line);align-items:stretch}',
    '.tpk-step{flex:0 0 150px;border:1px solid var(--line);border-radius:8px;padding:6px 8px;background:var(--panel);cursor:pointer;font-size:12px;text-align:left}',
    '.tpk-step.on{border-color:var(--hot)}.tpk-step .n{color:var(--hot);font-weight:700}.tpk-step .ph{color:var(--dim);font-size:10.5px;text-transform:uppercase;letter-spacing:.06em}',
    '.tpk-step .miss{color:var(--bad)}.tpk-step .cross{color:var(--hot)}',
    '.tpk-matrix{display:grid;gap:6px;grid-auto-flow:column;grid-auto-columns:minmax(138px,1fr);overflow-x:auto;padding-bottom:8px}',
    '.tpk-tactic{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--dim);padding:4px 2px;border-bottom:1px solid var(--line);margin-bottom:6px}',
    '.tpk-tech{border:1px solid var(--line);border-radius:7px;padding:5px 7px;margin-bottom:6px;font-size:12px;background:var(--panel)}',
    '.tpk-tech.used{border-color:var(--hot)}.tpk-tech.blind{border-color:var(--bad);background:color-mix(in srgb,var(--bad) 12%,var(--panel))}.tpk-tech small{display:block;color:var(--dim)}',
    '.tpk pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;margin:8px 0 0;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}',
    '.tpk-foot{padding:5px 10px;border-top:1px solid var(--line);font-size:11.5px;color:var(--dim)}',
    '.tpk-drop{outline:2px dashed var(--hot);outline-offset:-6px}',
    '@media (max-width:760px){.tpk-top{padding:6px 8px;gap:6px}.tpk-top select{flex:1 1 130px;min-width:0}.tpk-grow{display:none}.tpk-btn,.tpk select{padding:4px 8px}.tpk-body{flex-direction:column;overflow-y:auto}.tpk-stage{flex:none;min-height:0}.tpk-canvas{flex:none;height:54vh;min-height:300px}.tpk-doc{overflow:visible}.tpk-side{width:auto;max-width:none;border-left:0;border-top:1px solid var(--line);overflow:visible}.tpk-legend,.tpk-hint{display:none}.tpk-step{flex-basis:138px}}'
  ].join('');

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  function button(label, cls, fn) { var b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function download(name, text, type) {
    var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---- small matrix helpers (column-major, as WebGL expects) ---- */
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function perspective(fovy, aspect, near, far) { var f = 1 / Math.tan(fovy / 2), o = new Float32Array(16); o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); return o; }
  function lookAt(e, t, up) {
    var zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    var xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  }

  var VS_FLAT = '#version 300 es\nin vec3 aPos;in vec4 aColor;uniform mat4 uMVP;out vec4 vColor;void main(){vColor=aColor;gl_Position=uMVP*vec4(aPos,1.);}';
  var FS_FLAT = '#version 300 es\nprecision mediump float;in vec4 vColor;out vec4 o;void main(){o=vColor;}';
  var VS_PT = '#version 300 es\nin vec3 aPos;in vec4 aFill;in vec4 aRing;in vec2 aSize;uniform mat4 uMVP;uniform float uScale;uniform float uOrtho;out vec4 vFill;out vec4 vRing;out float vHollow;' +
    'void main(){vFill=aFill;vRing=aRing;vHollow=aSize.y;gl_Position=uMVP*vec4(aPos,1.);float s=uOrtho>.5?aSize.x*uScale:aSize.x*uScale/gl_Position.w;gl_PointSize=clamp(s,4.,128.);}';
  var FS_PT = '#version 300 es\nprecision mediump float;in vec4 vFill;in vec4 vRing;in float vHollow;out vec4 o;' +
    'void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float edge=1.-smoothstep(.9,1.,d);vec4 c=vFill;' +
    'if(vHollow>.5&&d<.5)c.a*=.12;if(vRing.a>0.&&d>.68)c=vRing;o=vec4(c.rgb,c.a*edge);}';

  function mount(container, opts) {
    opts = opts || {};
    if (!document.getElementById('tpk-css')) { var st = el('style'); st.id = 'tpk-css'; st.textContent = CSS; document.head.appendChild(st); }
    var light = opts.theme ? opts.theme === 'light' : (root.matchMedia && root.matchMedia('(prefers-color-scheme: light)').matches);
    var S = {
      datasets: opts.datasets || [], ds: null, res: null, engine: null, engines: { js: root.TopoyakiEngineJS, wasm: null }, wasmError: opts.wasmBytes ? '' : 'no WebAssembly module was supplied',
      view: 'map', mode3d: true, sel: null, selRel: null, pathTo: null, flow: '', step: -1, layouts: {}, scene: null,
      cam: { yaw: -0.6, pitch: 0.75, dist: 60, target: [0, 0, 0], zoom: 18 }, showEnded: false
    };
    var rootEl = el('div', 'tpk' + (light ? ' light' : ''));
    container.innerHTML = ''; container.appendChild(rootEl);

    /* ---------- header ---------- */
    var top = el('div', 'tpk-top'), name = el('span', 'tpk-name'); name.innerHTML = '<b>topo</b>yaki';
    var pick = el('select'); pick.setAttribute('aria-label', 'Environment');
    var flowPick = el('select'); flowPick.setAttribute('aria-label', 'Attack path');
    var file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.style.display = 'none';
    var dimBtn = button('3D', 'tpk-btn on', function () { S.mode3d = !S.mode3d; fit(); refresh(); });
    var endedBtn = button('Ended', 'tpk-btn', function () { S.showEnded = !S.showEnded; S.layouts = {}; refresh(); });
    endedBtn.title = 'Show instances that have ended';
    var engineEl = el('button', 'tpk-btn tpk-engine'); engineEl.type = 'button'; engineEl.title = 'Switch engine';
    engineEl.addEventListener('click', function () { if (S.engines.wasm) { S.engine = S.engine === S.engines.wasm ? S.engines.js : S.engines.wasm; S.layouts = {}; analyze(); refresh(); } });
    add(top, name, pick, flowPick, button('Open file', 'tpk-btn', function () { file.click(); }), file, el('span', 'tpk-grow'), endedBtn, dimBtn, engineEl);
    var tabs = el('div', 'tpk-tabs');
    VIEWS.forEach(function (v) { var b = button(v.label, 'tpk-tab', function () { setView(v.id); }); b.dataset.view = v.id; tabs.appendChild(b); });
    var body = el('div', 'tpk-body'), stage = el('div', 'tpk-stage'), strip = el('div', 'tpk-strip'), cv = el('div', 'tpk-canvas');
    var glc = el('canvas'), lab = el('canvas'), hint = el('div', 'tpk-hint'), legend = el('div', 'tpk-legend'), doc = el('div', 'tpk-doc'), side = el('div', 'tpk-side');
    add(cv, glc, lab, hint, legend); add(stage, strip, cv, doc); add(body, stage, side);
    var foot = el('div', 'tpk-foot');
    add(rootEl, top, tabs, body, foot);

    /* ---------- WebGL ---------- */
    var gl = glc.getContext('webgl2', { antialias: true, alpha: false });
    var ctx = lab.getContext('2d'), progFlat = null, progPt = null, bufFlat = null, bufPt = null;
    function compile(vs, fs) {
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      return p;
    }
    if (gl) { progFlat = compile(VS_FLAT, FS_FLAT); progPt = compile(VS_PT, FS_PT); bufFlat = gl.createBuffer(); bufPt = gl.createBuffer(); }

    function theme() {
      return light ? { bg: [0.98, 0.965, 0.94], ink: [0.14, 0.12, 0.1], line: [0.5, 0.45, 0.4], label: '#241e19', dim: '#6d6359', halo: 'rgba(250,246,240,.85)' }
        : { bg: [0.07, 0.063, 0.055], ink: [0.94, 0.91, 0.87], line: [0.62, 0.58, 0.53], label: '#f0e8de', dim: '#a3978a', halo: 'rgba(18,16,14,.8)' };
    }

    /* ---------- data ---------- */
    function analyze() { S.res = S.engine.run({ op: 'analyze', dataset: S.ds }); S.ent = Object.create(null); S.rel = Object.create(null); S.raw = Object.create(null); S.bname = Object.create(null); S.feed = Object.create(null); S.disc = Object.create(null);
      S.res.entities.forEach(function (e) { S.ent[e.id] = e; }); S.res.relationships.forEach(function (r) { S.rel[r.id] = r; });
      (S.ds.entities || []).forEach(function (e) { if (e && e.id) S.raw[e.id] = e; }); (S.ds.boundaries || []).forEach(function (b) { if (b && b.id) S.bname[b.id] = b; });
      (S.ds.feeds || []).forEach(function (f) { if (f && f.id) S.feed[f.id] = f; }); S.res.discrepancies.forEach(function (d) { S.disc[d.id] = d; }); }
    function load(ds) {
      S.ds = ds; if (!Array.isArray(ds.adjudications)) ds.adjudications = [];
      S.sel = null; S.selRel = null; S.pathTo = null; S.step = -1; S.layouts = {};
      S.flow = (ds.flows && ds.flows[0] && ds.flows[0].id) || '';
      flowPick.innerHTML = ''; add(flowPick, new Option('No attack path', ''));
      (ds.flows || []).forEach(function (f) { add(flowPick, new Option('Path: ' + (f.name || f.id), f.id)); });
      flowPick.value = S.view === 'flow' || S.view === 'matrix' ? S.flow : ''; if (S.view !== 'flow' && S.view !== 'matrix') S.flow = '';
      analyze(); fit(); refresh();
    }
    function layoutFor(view) {
      var key = view.id + (S.showEnded ? '+' : '');
      if (!S.layouts[key]) { var g = { kind: view.graph.kind, axis: view.graph.axis, includeEnded: S.showEnded }; S.layouts[key] = S.engine.run({ op: 'layout', dataset: S.ds, view: g }); }
      return S.layouts[key];
    }
    function currentView() { for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === S.view) return VIEWS[i]; return VIEWS[0]; }
    function currentFlow() { var f = null; (S.ds.flows || []).forEach(function (x) { if (x.id === S.flow) f = x; }); return f; }
    function nameOf(id) { var r = S.raw[id]; return r && r.name ? r.name : id; }
    function boundaryPath(id) { var out = [], guard = 0; while (id && S.bname[id] && guard++ < 20) { out.unshift(S.bname[id].name || id); id = S.bname[id].parent; } return out.join(' / '); }
    function topDisc(o) { if (!o) return null; for (var k = 0; k < KIND_ORDER.length; k++) for (var i = 0; i < o.discrepancies.length; i++) if (S.disc[o.discrepancies[i]].kind === KIND_ORDER[k]) return KIND_ORDER[k]; return null; }

    /* ---------- scene ---------- */
    function buildScene() {
      var view = currentView(), L = layoutFor(view), th = theme(), is3d = S.mode3d;
      var W = L.width, H = L.height, np = L.planes.length, axis = L.axis;
      var gapY = Math.max(W, H) * 0.34 + 2, timeH = Math.max(W, H) * 0.55 + 3, flatGap = 3;
      var flat = [], lines = [], pts = [], labels = [], pick = [], pos = Object.create(null), posOn = Object.create(null);
      function px(plane, x) { return x - W / 2 + (is3d ? 0 : (plane - (np - 1) / 2) * (W + flatGap)); }
      function py(plane) { return is3d && axis !== 'time' ? plane * gapY : 0; }
      function pz(y) { return y - H / 2; }
      function tri(a, b, c, col) { [a, b, c].forEach(function (p) { flat.push(p[0], p[1], p[2], col[0], col[1], col[2], col[3]); }); }
      function quad(a, b, c, d, col) { tri(a, b, c, col); tri(a, c, d, col); }
      function line(a, b, col) { lines.push(a[0], a[1], a[2], col[0], col[1], col[2], col[3], b[0], b[1], b[2], col[0], col[1], col[2], col[3]); }
      function rect(x0, z0, x1, z1, y, col) { var a = [x0, y, z0], b = [x1, y, z0], c = [x1, y, z1], d = [x0, y, z1]; line(a, b, col); line(b, c, col); line(c, d, col); line(d, a, col); return [a, b, c, d]; }
      function ribbon(a, b, col, w) { // a cross of two quads, so it reads from any angle
        var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz);
        var nx = l > 1e-6 ? -dz / l * w : w, nz = l > 1e-6 ? dx / l * w : 0;
        quad([a[0] - nx, a[1], a[2] - nz], [a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz], col);
        if (is3d) quad([a[0], a[1] - w, a[2]], [a[0], a[1] + w, a[2]], [b[0], b[1] + w, b[2]], [b[0], b[1] - w, b[2]], col);
        void dy;
      }
      /* planes */
      L.planes.forEach(function (p) {
        var y = py(p.index) - 0.02, x0 = px(p.index, -1), x1 = px(p.index, W + 1), z0 = pz(-1.4), z1 = pz(H + 1);
        if (np > 1 || (is3d && axis === 'time')) {
          var c = rect(x0, z0, x1, z1, y, [th.line[0], th.line[1], th.line[2], 0.35]);
          quad(c[0], c[1], c[2], c[3], [th.ink[0], th.ink[1], th.ink[2], 0.035]);
          labels.push({ p: [x0 + 0.3, y, z0 + 0.2], text: p.name === 'map' ? 'oldest' : p.name, kind: 'plane' });
        }
      });
      if (is3d && axis === 'time') { var cc = rect(px(0, -1), pz(-1.4), px(0, W + 1), pz(H + 1), timeH, [th.line[0], th.line[1], th.line[2], 0.25]); labels.push({ p: [cc[0][0] + 0.3, timeH, cc[0][2] + 0.2], text: 'now', kind: 'plane' }); }
      /* boundary and workload boxes */
      L.boxes.forEach(function (b) {
        var y = py(b.plane), x0 = px(b.plane, b.x), x1 = px(b.plane, b.x + b.w), z0 = pz(b.y), z1 = pz(b.y + b.h);
        var isB = b.kind === 'boundary', a = isB ? 0.75 : 0.4;
        var col = isB ? [0.91, 0.45, 0.23, a] : [th.line[0], th.line[1], th.line[2], a];
        var c = rect(x0, z0, x1, z1, y + 0.01 * b.depth, col);
        quad(c[0], c[1], c[2], c[3], isB ? [0.91, 0.45, 0.23, 0.045] : [th.ink[0], th.ink[1], th.ink[2], 0.04]);
        if (is3d && view.id === 'map' && isB) { // trust boundaries as volumes
          var hgt = Math.max(0.5, 2.6 - b.depth * 0.55), t = rect(x0, z0, x1, z1, y + hgt, [0.91, 0.45, 0.23, 0.4]);
          for (var k = 0; k < 4; k++) { line(c[k], t[k], [0.91, 0.45, 0.23, 0.4]); quad(c[k], c[(k + 1) % 4], t[(k + 1) % 4], t[k], [0.91, 0.45, 0.23, 0.05]); }
        }
        if (isB) labels.push({ p: [x0 + 0.15, y, z0 + 0.12], text: (S.bname[b.id] && S.bname[b.id].name) || b.id, kind: 'box', w: b.w });
      });
      /* nodes */
      var focus = S.sel, near = Object.create(null), fl = currentFlow(), onPath = Object.create(null);
      if (focus) { near[focus] = true; S.res.relationships.forEach(function (r) { if (r.from === focus) near[r.to] = true; if (r.to === focus) near[r.from] = true; }); }
      if (fl) fl.steps.forEach(function (s) { onPath[s.entity] = true; });
      var dimOthers = !!focus || !!fl;
      L.nodes.forEach(function (n) {
        var e = S.ent[n.id]; if (!e) return;
        var y0 = py(n.plane), y1 = y0;
        if (axis === 'time' && is3d) { y0 = n.z0 * timeH; y1 = Math.max(n.z1 * timeH, y0 + 0.05); }
        var p = [px(n.plane, n.x), y1 + 0.05, pz(n.y)];
        if (!pos[n.id]) pos[n.id] = p;
        (posOn[n.id] = posOn[n.id] || {})[n.plane] = p;
        var base = e.c4 === 'context' ? LAYER_COLOR.context : LAYER_COLOR[e.layer] || LAYER_COLOR.workload;
        var lit = !dimOthers || near[n.id] || onPath[n.id];
        var alpha = (e.state === 'ended' ? 0.4 : 1) * (lit ? 1 : 0.28);
        var dk = topDisc(e), ring = dk ? KIND_COLOR[dk].concat([lit ? 1 : 0.4]) : [0, 0, 0, 0];
        if (S.sel === n.id) ring = [th.ink[0], th.ink[1], th.ink[2], 1];
        var hollow = e.ephemeral || !e.observed ? 1 : 0, size = e.workload ? 0.5 : 0.72;
        pts.push(p[0], p[1], p[2], base[0], base[1], base[2], alpha, ring[0], ring[1], ring[2], ring[3], size, hollow);
        if (axis === 'time' && is3d) line([p[0], y0, p[2]], p, [base[0], base[1], base[2], alpha * 0.9]);
        pick.push({ id: n.id, p: p });
        labels.push({ p: p, text: nameOf(n.id), kind: 'node', id: n.id, strong: S.sel === n.id || !!onPath[n.id] });
      });
      /* an entity on two planes: a faint vertical tie */
      if (is3d && np > 1) Object.keys(posOn).forEach(function (id) { var ks = Object.keys(posOn[id]); for (var i = 1; i < ks.length; i++) line(posOn[id][ks[i - 1]], posOn[id][ks[i]], [th.line[0], th.line[1], th.line[2], 0.22]); });
      /* relationships */
      S.res.relationships.forEach(function (r) {
        var pairs = [];
        if (axis === 'source') {
          if (r.declared || !r.feeds.length) pairs.push([(posOn[r.from] || {})[0], (posOn[r.to] || {})[0]]);
          if (r.observed || !r.feeds.length) pairs.push([(posOn[r.from] || {})[1], (posOn[r.to] || {})[1]]);
        } else pairs.push([pos[r.from], pos[r.to]]);
        var dk = topDisc(r), hot = focus && (r.from === focus || r.to === focus), sel = S.selRel === r.id;
        var col = dk ? KIND_COLOR[dk].concat([0.85]) : r.crosses ? [0.91, 0.45, 0.23, 0.55] : [th.line[0], th.line[1], th.line[2], 0.42];
        if (dimOthers && !hot && !sel) col = [col[0], col[1], col[2], col[3] * 0.3];
        pairs.forEach(function (pr) { if (!pr[0] || !pr[1]) return; if (hot || sel) ribbon(pr[0], pr[1], [col[0], col[1], col[2], 0.9], 0.05); else line(pr[0], pr[1], col); });
      });
      /* attack path */
      if (fl) for (var i = 0; i < fl.steps.length; i++) {
        var a = pos[fl.steps[i].entity], b = i + 1 < fl.steps.length ? pos[fl.steps[i + 1].entity] : null;
        if (a) labels.push({ p: [a[0], a[1] + 0.02, a[2]], text: String(i + 1), kind: 'step', on: i === S.step });
        if (a && b && a !== b) ribbon([a[0], a[1] + 0.04, a[2]], [b[0], b[1] + 0.04, b[2]], [0.94, 0.3, 0.3, 0.95], 0.085);
      }
      if (S.pathResult && S.pathResult.found) for (var j = 0; j + 1 < S.pathResult.entities.length; j++) { var u = pos[S.pathResult.entities[j]], v = pos[S.pathResult.entities[j + 1]]; if (u && v) ribbon(u, v, [0.44, 0.68, 0.54, 0.95], 0.07); }
      var topY = axis === 'time' && is3d ? timeH : py(np - 1);
      var spanX = is3d ? W + 2 : np * (W + flatGap);
      S.scene = { flat: new Float32Array(flat), lines: new Float32Array(lines), pts: new Float32Array(pts), labels: labels, pick: pick, pos: pos, size: Math.max(spanX, H + 2, topY), center: [0, topY / 2, 0], spanX: spanX, spanZ: H + 3, topY: topY };
    }
    function fit() {
      if (!S.ds) return; S.scene = null;
      var view = currentView(); if (!view.graph) return;
      buildScene();
      var r = cv.getBoundingClientRect(), w = Math.max(r.width, 50), h = Math.max(r.height, 50);
      S.cam.target = S.mode3d ? S.scene.center.slice() : [0, 0, 0];
      S.cam.zoom = Math.min(w / (S.scene.spanX + 1), h / (S.scene.spanZ + 1));
      var rad = 0.5 * Math.hypot(S.scene.spanX, S.scene.spanZ, S.scene.topY);
      S.cam.dist = rad / Math.tan(0.375) / Math.min(1, w / h) * 0.92 + 2;
      S.cam.yaw = -0.55; S.cam.pitch = view.id === 'map' ? 0.95 : 0.5;
    }
    function matrices() {
      var w = glc.width, h = glc.height, c = S.cam, dpr = root.devicePixelRatio || 1;
      if (!S.mode3d) {
        var sx = 2 * c.zoom * dpr / w, sy = 2 * c.zoom * dpr / h;
        return { mvp: new Float32Array([sx, 0, 0, 0, 0, 0, -0.001, 0, 0, -sy, 0, 0, -c.target[0] * sx, c.target[2] * sy, 0, 1]), scale: c.zoom * dpr, ortho: 1 };
      }
      var cp = Math.cos(c.pitch), eye = [c.target[0] + c.dist * cp * Math.sin(c.yaw), c.target[1] + c.dist * Math.sin(c.pitch), c.target[2] + c.dist * cp * Math.cos(c.yaw)];
      var fov = 0.75, proj = perspective(fov, w / h, 0.5, c.dist * 6 + 200);
      return { mvp: mul(proj, lookAt(eye, c.target, [0, 1, 0])), scale: h / 2 / Math.tan(fov / 2), ortho: 0 };
    }
    function project(m, p) {
      var x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      if (w <= 0.01) return null;
      return [(x / w * 0.5 + 0.5) * lab.clientWidth, (1 - (y / w * 0.5 + 0.5)) * lab.clientHeight, w];
    }
    var raf = 0;
    function draw() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; paint(); }); }
    function paint() {
      var view = currentView(); if (!view.graph || !S.scene || !gl) return;
      var r = cv.getBoundingClientRect(), dpr = root.devicePixelRatio || 1, w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
      if (glc.width !== w || glc.height !== h) { glc.width = lab.width = w; glc.height = lab.height = h; }
      var th = theme(), M = matrices(), sc = S.scene;
      gl.viewport(0, 0, w, h); gl.clearColor(th.bg[0], th.bg[1], th.bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
      function flat(data, mode) {
        if (!data.length) return;
        gl.useProgram(progFlat); gl.bindBuffer(gl.ARRAY_BUFFER, bufFlat); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        var a = gl.getAttribLocation(progFlat, 'aPos'), c = gl.getAttribLocation(progFlat, 'aColor');
        gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(c); gl.vertexAttribPointer(c, 4, gl.FLOAT, false, 28, 12);
        gl.uniformMatrix4fv(gl.getUniformLocation(progFlat, 'uMVP'), false, M.mvp); gl.drawArrays(mode, 0, data.length / 7);
      }
      flat(sc.flat, gl.TRIANGLES); flat(sc.lines, gl.LINES);
      if (sc.pts.length) {
        gl.useProgram(progPt); gl.bindBuffer(gl.ARRAY_BUFFER, bufPt); gl.bufferData(gl.ARRAY_BUFFER, sc.pts, gl.DYNAMIC_DRAW);
        [['aPos', 3, 0], ['aFill', 4, 12], ['aRing', 4, 28], ['aSize', 2, 44]].forEach(function (d) { var loc = gl.getAttribLocation(progPt, d[0]); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, d[1], gl.FLOAT, false, 52, d[2]); });
        gl.uniformMatrix4fv(gl.getUniformLocation(progPt, 'uMVP'), false, M.mvp); gl.uniform1f(gl.getUniformLocation(progPt, 'uScale'), M.scale); gl.uniform1f(gl.getUniformLocation(progPt, 'uOrtho'), M.ortho);
        gl.drawArrays(gl.POINTS, 0, sc.pts.length / 13);
      }
      /* labels on a 2D canvas over the scene */
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, lab.clientWidth, lab.clientHeight); ctx.textBaseline = 'middle';
      var nodePx = M.ortho ? 0.72 * S.cam.zoom : 0, placed = [];
      S.screen = [];
      sc.pick.forEach(function (k) { var q = project(M.mvp, k.p); if (q) S.screen.push({ id: k.id, x: q[0], y: q[1] }); });
      function text(t, x, y, font, color, align) { ctx.font = font; ctx.textAlign = align || 'left'; ctx.lineWidth = 3; ctx.strokeStyle = th.halo; ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y); }
      sc.labels.forEach(function (l) {
        var q = project(M.mvp, l.p); if (!q) return;
        if (l.kind === 'plane') text(l.text.toUpperCase(), q[0] + 4, q[1] - 9, '600 11px ui-sans-serif,system-ui,sans-serif', th.dim);
        else if (l.kind === 'box') { var bw = M.ortho ? l.w * S.cam.zoom : l.w * M.scale / dpr / q[2]; ctx.font = '600 11px ui-sans-serif,system-ui,sans-serif'; if (bw > ctx.measureText(l.text).width * 0.85) text(l.text, q[0] + 3, q[1] + (M.ortho ? 8 : -7), '600 11px ui-sans-serif,system-ui,sans-serif', '#e8743b'); }
        else if (l.kind === 'step') { ctx.beginPath(); ctx.arc(q[0] + 11, q[1] - 11, 8, 0, 6.3); ctx.fillStyle = l.on ? '#fff' : '#ef4d4d'; ctx.fill(); text(l.text, q[0] + 11, q[1] - 10.5, '700 10px ui-sans-serif,system-ui,sans-serif', l.on ? '#c22' : '#fff', 'center'); }
      });
      sc.labels.forEach(function (l) {
        if (l.kind !== 'node') return;
        var px2 = M.ortho ? nodePx : 0.72 * M.scale / dpr / (project(M.mvp, l.p) || [0, 0, 1e9])[2];
        if (!l.strong && px2 < 17) return;
        var q = project(M.mvp, l.p); if (!q) return;
        var t = l.text.length > 26 ? l.text.slice(0, 25) + '…' : l.text, y = q[1] + px2 / 2 + 8;
        if (!l.strong) { for (var i = 0; i < placed.length; i++) if (Math.abs(placed[i][0] - q[0]) < 70 && Math.abs(placed[i][1] - y) < 12) return; }
        placed.push([q[0], y]); text(t, q[0], y, (l.strong ? '600 ' : '') + '11px ui-sans-serif,system-ui,sans-serif', l.strong ? th.label : th.dim, 'center');
      });
    }

    /* ---------- pointer ---------- */
    var ptrs = {}, moved = 0, last = null, pinch = 0;
    function ptrCount() { return Object.keys(ptrs).length; }
    lab.addEventListener('pointerdown', function (e) { lab.setPointerCapture(e.pointerId); ptrs[e.pointerId] = [e.clientX, e.clientY]; moved = 0; last = [e.clientX, e.clientY]; pinch = 0; });
    lab.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) return;
      ptrs[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(ptrs), c = S.cam;
      if (ids.length === 2) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) { var k = d / pinch; if (S.mode3d) c.dist = Math.max(4, c.dist / k); else c.zoom = Math.max(2, c.zoom * k); }
        pinch = d; moved = 99; draw(); return;
      }
      var dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
      if (!S.mode3d) { c.target[0] -= dx / c.zoom; c.target[2] -= dy / c.zoom; }
      else if (e.shiftKey || e.button === 2) { var s = c.dist / 700; c.target[0] -= (Math.cos(c.yaw) * dx + Math.sin(c.yaw) * dy) * s; c.target[2] -= (-Math.sin(c.yaw) * dx + Math.cos(c.yaw) * dy) * s; }
      else { c.yaw -= dx * 0.008; c.pitch = Math.min(1.5, Math.max(0.08, c.pitch + dy * 0.006)); }
      draw();
    });
    function up(e) {
      var was = ptrCount(); delete ptrs[e.pointerId]; pinch = 0;
      if (was !== 1 || moved > 6 || !S.screen) return;
      var r = lab.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = 22;
      S.screen.forEach(function (n) { var d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n.id; } });
      if (best && e.shiftKey && S.sel && best !== S.sel) { S.pathTo = best; S.pathResult = S.engine.run({ op: 'path', dataset: S.ds, from: S.sel, to: best }); }
      else { S.sel = best; S.selRel = null; S.pathTo = null; S.pathResult = null; }
      refresh(true);
    }
    lab.addEventListener('pointerup', up); lab.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; });
    lab.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    lab.addEventListener('wheel', function (e) { e.preventDefault(); var k = Math.exp(-e.deltaY * 0.0012); if (S.mode3d) S.cam.dist = Math.max(4, S.cam.dist / k); else S.cam.zoom = Math.max(2, S.cam.zoom * k); draw(); }, { passive: false });
    if (root.ResizeObserver) new ResizeObserver(function () { draw(); }).observe(cv);
    else root.addEventListener('resize', draw);

    /* ---------- panels ---------- */
    function select(id) {
      if (S.ent[id]) { S.sel = id; S.selRel = null; } else if (S.rel[id]) { S.selRel = id; S.sel = null; }
      S.pathTo = null; S.pathResult = null;
      if (!currentView().graph) setView('map'); else refresh(true);
    }
    function chips(parent, list) { list.forEach(function (c) { if (c) add(parent, el('span', 'tpk-chip' + (c[1] ? ' ' + c[1] : ''), c[0])); }); }
    function attrBlock(o, a) {
      var box = el('div', 'tpk-attr'), statusText = a.status === 'conflict' ? 'sources disagree' : a.status === 'agreed' ? 'agreed ×' + a.corroboration + ' independent' : a.status === 'adjudicated' ? 'decided by a person' : 'one source';
      add(box, el('span', 'v', String(a.value)), el('b', null, a.name), el('div', 'tpk-sub', statusText + (a.by !== 'adjudication' && a.status !== 'single' ? '; shown from ' + a.by : '')));
      a.claims.forEach(function (c) {
        var f = S.feed[c.feed] || {}, row = el('div', 'tpk-claim');
        add(row, el('span', null, (f.name || c.feed) + ': ' + String(c.value)), el('span', c.stale ? 'stale' : null, Text.age(c.age) + (c.stale ? ' stale' : '')));
        box.appendChild(row);
      });
      if (a.status === 'conflict' || a.status === 'adjudicated') {
        var seen = [];
        a.claims.forEach(function (c) {
          if (seen.indexOf(String(c.value)) >= 0) return; seen.push(String(c.value));
          box.appendChild(button('Use “' + String(c.value) + '”', 'tpk-btn tpk-mini', function () {
            S.ds.adjudications.push({ subject: o.id, attribute: a.name, value: c.value, author: 'you', decidedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), note: 'Decided in Topoyaki.' });
            S.layouts = {}; analyze(); refresh();
          }));
        });
      }
      return box;
    }
    function discList(parent, ids) {
      ids.forEach(function (id) {
        var d = S.disc[id], t = KIND_LABEL[d.kind];
        if (d.kind === 'attributeConflict') t += ': ' + d.attribute; else if (d.kind === 'staleness') t += ': ' + ((S.feed[d.feed] || {}).name || d.feed) + ', ' + Text.age(d.age) + ' since last report';
        else if (d.kind === 'coverageGap') t += ': no ' + ((S.feed[d.expected] || {}).name || d.expected);
        add(parent, el('div', 'tpk-chip ' + (d.kind === 'staleness' ? 'warn' : 'bad'), t));
      });
    }
    function sidePanel() {
      side.innerHTML = '';
      var e = S.sel && S.ent[S.sel], r = S.selRel && S.rel[S.selRel], s = S.res.summary, meta = S.ds.meta || {};
      if (e) {
        add(side, el('h3', null, nameOf(e.id)), el('div', 'tpk-sub', e.type + ' · ' + e.id), el('div', 'tpk-sub', boundaryPath(e.boundary) || 'no boundary'));
        var c = el('div'); chips(c, [[e.state, e.state === 'current' ? 'ok' : e.state === 'ended' ? '' : 'warn'], e.ephemeral ? ['ephemeral'] : null, e.workload ? ['instance of ' + nameOf(e.workload)] : null,
          [e.c4 + ' level'], [e.layer + ' layer'], e.validFrom !== null ? ['from ' + Text.iso(e.validFrom)] : null, e.validTo !== null ? ['to ' + Text.iso(e.validTo)] : null]); side.appendChild(c);
        if (e.discrepancies.length) { add(side, el('h4', null, 'Discrepancies')); discList(side, e.discrepancies); }
        add(side, el('h4', null, 'Seen by'));
        var f = el('div'); chips(f, e.feeds.map(function (id) { var fd = S.feed[id] || {}; return [(fd.name || id) + ' · ' + fd['class'] + (fd.derivation === 'derived' ? ' (derived)' : '')]; })); if (!e.feeds.length) add(f, el('span', 'tpk-sub', 'No source.')); side.appendChild(f);
        if (e.attributes.length) add(side, el('h4', null, 'What the sources say'));
        e.attributes.forEach(function (a) { side.appendChild(attrBlock(e, a)); });
        var rels = S.res.relationships.filter(function (x) { return x.from === e.id || x.to === e.id; });
        if (rels.length) add(side, el('h4', null, 'Relationships'));
        rels.forEach(function (x) { var other = x.from === e.id ? x.to : x.from; var b = button((x.from === e.id ? '→ ' : '← ') + (x.type || 'relates to') + ' ' + nameOf(other) + (x.crosses ? '  ↔ crosses a boundary' : '') + (x.discrepancies.length ? '  ⚠' : ''), 'tpk-row', function () { select(x.id); }); side.appendChild(b); });
        if (S.pathResult) add(side, el('h4', null, 'Path to ' + nameOf(S.pathTo)), el('div', 'tpk-sub', S.pathResult.found ? S.pathResult.entities.map(nameOf).join(' → ') + ' · ' + S.pathResult.crossings + ' boundary crossing(s)' : 'No path.'));
        else { var tip = el('div', 'tpk-sub', 'Shift-click another node for the shortest path between them.'); tip.style.margin = '12px 0 6px'; side.appendChild(tip); }
        add(side, button('This entity as text for a model', 'tpk-btn tpk-mini', function () { setView('text'); }));
      } else if (r) {
        add(side, el('h3', null, nameOf(r.from) + ' → ' + nameOf(r.to)), el('div', 'tpk-sub', (r.type || 'relationship') + ' · ' + r.id));
        var c2 = el('div'); chips(c2, [r.crosses ? ['crosses a boundary', 'warn'] : ['same boundary'], r.feeds.length ? [r.declared ? 'declared' : 'not declared', r.declared ? 'ok' : 'warn'] : ['structural'], r.feeds.length ? [r.observed ? 'observed' : 'not observed', r.observed ? 'ok' : 'warn'] : null]); side.appendChild(c2);
        if (r.discrepancies.length) { add(side, el('h4', null, 'Discrepancies')); discList(side, r.discrepancies); }
        add(side, el('h4', null, 'Seen by')); var f2 = el('div'); chips(f2, r.feeds.map(function (id) { return [((S.feed[id] || {}).name || id)]; })); side.appendChild(f2);
        r.attributes.forEach(function (a) { side.appendChild(attrBlock(r, a)); });
        add(side, el('h4', null, 'Ends')); side.appendChild(button(nameOf(r.from), 'tpk-row', function () { select(r.from); })); side.appendChild(button(nameOf(r.to), 'tpk-row', function () { select(r.to); }));
      } else {
        add(side, el('h3', null, meta.title || 'Environment'), el('div', 'tpk-sub', meta.description || ''));
        add(side, el('h4', null, 'Counts'));
        var c3 = el('div'); chips(c3, [[s.entities + ' entities'], [s.relationships + ' relationships'], [s.ephemeral + ' ephemeral'], [s.ended + ' ended'], [(S.ds.feeds || []).length + ' sources']]); side.appendChild(c3);
        add(side, el('h4', null, 'Discrepancies'));
        KIND_ORDER.forEach(function (k) { if (s[k]) side.appendChild(button(s[k] + '  ' + KIND_LABEL[k], 'tpk-row', function () { setView('disc'); })); });
        if (S.res.problems.length) { add(side, el('h4', null, 'Problems in this file')); S.res.problems.slice(0, 30).forEach(function (p) { add(side, el('div', 'tpk-chip ' + (p.level === 'error' ? 'bad' : 'warn'), p.path + ': ' + p.message)); }); }
        add(side, el('h4', null, 'Sources'));
        (S.ds.feeds || []).forEach(function (fd) { var row = el('div', 'tpk-claim'); add(row, el('span', null, fd.name || fd.id), el('span', null, fd['class'] + (fd.derivation === 'derived' ? ', derived' : ''))); side.appendChild(row); });
        if (meta.disclaimer) add(side, el('h4', null, 'About this example'), el('div', 'tpk-sub', meta.disclaimer));
        if (S.ds.reference && S.ds.reference.notice) { var nt = el('div', 'tpk-sub', S.ds.reference.framework + ' ' + S.ds.reference.version + '. ' + S.ds.reference.notice); nt.style.marginTop = '8px'; side.appendChild(nt); }
      }
    }
    function flowStrip() {
      strip.innerHTML = ''; var fl = currentFlow();
      if (S.view !== 'flow' || !fl) { strip.style.display = 'none'; return; }
      strip.style.display = '';
      var tech = Object.create(null); ((S.ds.reference || {}).techniques || []).forEach(function (t) { tech[t.id] = t; });
      var order = S.engine.run({ op: 'flow', dataset: S.ds, flow: fl.id }).steps, byId = Object.create(null); fl.steps.forEach(function (s, i) { byId[s.id] = [s, i]; });
      order.forEach(function (o) {
        var s = byId[o.id][0], i = byId[o.id][1], prev = i > 0 ? fl.steps[i - 1] : null, b = el('button', 'tpk-step' + (i === S.step ? ' on' : '')); b.type = 'button';
        var cross = prev && S.ent[prev.entity] && S.ent[s.entity] && S.ent[prev.entity].boundary !== S.ent[s.entity].boundary;
        add(b, el('div', 'ph', PHASES[phaseOf(s.tactic)]), el('div', null, '').appendChild(el('span', 'n', (i + 1) + '. ')).parentNode, el('div', 'tpk-sub', s.tactic + ' · ' + nameOf(s.entity)),
          cross ? el('div', 'cross', '↔ crosses into ' + (boundaryPath(S.ent[s.entity].boundary).split(' / ').pop() || 'no boundary')) : null,
          (s.observedBy || []).length ? el('div', 'tpk-sub', 'recorded by ' + s.observedBy.map(function (f) { return (S.feed[f] || {}).name || f; }).join(', ')) : el('div', 'miss', 'not recorded by any source'));
        b.children[1].appendChild(document.createTextNode(s.technique + ' ' + ((tech[s.technique] || {}).name || '')));
        b.title = s.note || '';
        b.addEventListener('click', function () { S.step = i; S.sel = s.entity; S.selRel = null; refresh(true); });
        strip.appendChild(b);
      });
    }
    function docPanel() {
      doc.innerHTML = '';
      if (S.view === 'matrix') {
        var ref = S.ds.reference;
        if (!ref) { add(doc, el('div', 'tpk-sub', 'This dataset carries no technique reference.')); return; }
        add(doc, el('h3', null, ref.framework + ' ' + ref.version), el('div', 'tpk-sub', 'Only the techniques this dataset refers to. Outlined: used by the selected attack path, with step numbers. Red: used, and no source recorded it. "Could be seen by" is this environment’s own claim about its sources.'));
        var fl = currentFlow(), used = Object.create(null), cov = Object.create(null);
        (S.ds.flows || []).forEach(function (f) { if (fl && f.id !== fl.id) return; f.steps.forEach(function (s, i) { var k = s.technique + '|' + s.tactic; (used[k] = used[k] || []).push({ n: i + 1, seen: (s.observedBy || []).length > 0, flow: f.id }); }); });
        (S.ds.coverage || []).forEach(function (c) { cov[c.technique] = c.feeds || []; });
        var grid = el('div', 'tpk-matrix'); grid.style.marginTop = '10px';
        ref.tactics.forEach(function (ta) {
          var list = ref.techniques.filter(function (t) { return t.tactics.indexOf(ta.id) >= 0; });
          if (!list.length) return;
          var col = el('div'); add(col, el('div', 'tpk-tactic', ta.name + ' · ' + PHASES[phaseOf(ta.id)]));
          list.forEach(function (t) {
            var u = used[t.id + '|' + ta.id], blind = u && u.some(function (x) { return !x.seen; }), c = el('div', 'tpk-tech' + (u ? ' used' : '') + (blind ? ' blind' : ''));
            add(c, el('b', null, t.id), document.createTextNode(' ' + t.name), u ? el('small', null, 'step ' + u.map(function (x) { return x.n; }).join(', ') + (blind ? ' · not recorded' : ' · recorded')) : null,
              el('small', null, cov[t.id] ? (cov[t.id].length ? 'could be seen by ' + cov[t.id].map(function (f) { return (S.feed[f] || {}).name || f; }).join(', ') : 'no source could see this') : ''));
            col.appendChild(c);
          });
          grid.appendChild(col);
        });
        doc.appendChild(grid); add(doc, el('div', 'tpk-sub', ref.notice || '')); add(doc, el('div', 'tpk-sub', 'Kill chain phases beside each tactic are Topoyaki’s own grouping, not part of the framework.'));
      } else if (S.view === 'disc') {
        add(doc, el('h3', null, S.res.summary.discrepancies + ' discrepancies'), el('div', 'tpk-sub', 'Nothing here is resolved silently. Choose a row to see the claims behind it.'));
        var bar = el('div'); bar.style.margin = '10px 0';
        add(bar, button('Export corrections (CSV)', 'tpk-btn tpk-mini', function () { download('topoyaki-corrections.csv', Text.correctionsCSV(S.ds, S.res, S.engine.name), 'text/csv'); }),
          button('Export corrections (JSON)', 'tpk-btn tpk-mini', function () { download('topoyaki-corrections.json', Text.correctionsJSON(S.ds, S.res, S.engine.name), 'application/json'); }));
        doc.appendChild(bar);
        KIND_ORDER.forEach(function (k) {
          var list = S.res.discrepancies.filter(function (d) { return d.kind === k; }); if (!list.length) return;
          add(doc, el('h4', null, KIND_LABEL[k] + ' (' + list.length + ')'), el('div', 'tpk-sub', Text.KIND_TEXT[k]));
          list.forEach(function (d) {
            var t = S.rel[d.subject] ? nameOf(S.rel[d.subject].from) + ' → ' + nameOf(S.rel[d.subject].to) + ' (' + S.rel[d.subject].type + ')' : nameOf(d.subject);
            if (k === 'attributeConflict') t += ' · ' + d.attribute + ': ' + d.values.map(function (v) { return String(v.value) + ' (' + v.feeds.join(', ') + ')'; }).join(' vs ') + (d.adjudicated ? ' · decided' : '');
            else if (k === 'staleness') t += ' · ' + ((S.feed[d.feed] || {}).name || d.feed) + ' silent for ' + Text.age(d.age);
            else if (k === 'coverageGap') t += ' · expected ' + ((S.feed[d.expected] || {}).name || d.expected);
            doc.appendChild(button(t, 'tpk-row', function () { select(d.subject); }));
          });
        });
      } else if (S.view === 'text') {
        var scope = S.sel || undefined, txt = Text.describe(S.ds, S.res, S.engine.name, scope);
        add(doc, el('h3', null, scope ? nameOf(scope) + ', as text' : 'The whole environment, as text'), el('div', 'tpk-sub', 'Every value carries its source, its age, and whether it is disputed, so a model cannot mistake a stale record for ground truth. ' + txt.length.toLocaleString() + ' characters.'));
        var bar2 = el('div'); bar2.style.margin = '10px 0';
        add(bar2, button('Copy', 'tpk-btn tpk-mini', function () { if (navigator.clipboard) navigator.clipboard.writeText(txt); }), button('Download', 'tpk-btn tpk-mini', function () { download('topoyaki-context.txt', txt, 'text/plain'); }),
          scope ? button('Whole environment', 'tpk-btn tpk-mini', function () { S.sel = null; refresh(); }) : null);
        doc.appendChild(bar2); doc.appendChild(el('pre', null, txt));
      }
    }
    function legendPanel() {
      legend.innerHTML = '';
      function row(col, t, hollow) { var d = el('div'), i = el('i'); var c = 'rgb(' + col.map(function (x) { return Math.round(x * 255); }).join(',') + ')'; i.style.background = hollow ? 'transparent' : c; i.style.border = '2px solid ' + c; add(d, i, document.createTextNode(t)); legend.appendChild(d); }
      row(LAYER_COLOR.workload, 'workload'); row(LAYER_COLOR.data, 'data'); row(LAYER_COLOR.identity, 'identity'); row(LAYER_COLOR.network, 'network'); row(LAYER_COLOR.context, 'context'); row(LAYER_COLOR.workload, 'ephemeral or unobserved', true);
      KIND_ORDER.forEach(function (k) { row(KIND_COLOR[k], 'ring: ' + KIND_LABEL[k].toLowerCase(), true); });
    }
    function refresh(keepCamera) {
      if (!S.ds) return;
      var view = currentView(), graph = !!view.graph;
      Array.prototype.forEach.call(tabs.children, function (b) { b.className = 'tpk-tab' + (b.dataset.view === S.view ? ' on' : ''); });
      cv.style.display = graph ? '' : 'none'; doc.style.display = graph ? 'none' : ''; side.style.display = graph ? '' : 'none';
      dimBtn.textContent = S.mode3d ? '3D' : '2D'; dimBtn.className = 'tpk-btn' + (S.mode3d ? ' on' : ''); endedBtn.className = 'tpk-btn' + (S.showEnded ? ' on' : '');
      dimBtn.style.display = endedBtn.style.display = graph ? '' : 'none';
      engineEl.className = 'tpk-btn tpk-engine' + (S.engine === S.engines.js && opts.wasmBytes ? ' fallback' : '');
      engineEl.innerHTML = ''; add(engineEl, document.createTextNode('engine: '), el('b', null, S.engine.name));
      engineEl.title = S.engines.wasm ? 'Switch engine' : 'WebAssembly engine unavailable: ' + S.wasmError;
      hint.textContent = view.hint + (graph ? (S.mode3d ? ' Drag to orbit, shift-drag to pan.' : ' Drag to pan.') : '');
      foot.textContent = 'As of ' + Text.iso(S.res.asOf) + ' · engine ' + S.engine.name + ' (' + S.res.version + ') · topoyaki ' + VERSION + ' · © 2026 Mehmet Yilmaz';
      flowStrip();
      if (graph) { if (!keepCamera) fit(); else buildScene(); sidePanel(); legendPanel(); draw(); } else docPanel();
      if (opts.onState) opts.onState({ dataset: (S.ds.meta || {}).id, view: S.view, engine: S.engine.name });
    }
    function setView(id) {
      S.view = id;
      if ((id === 'flow' || id === 'matrix') && !S.flow && S.ds.flows && S.ds.flows[0]) S.flow = S.ds.flows[0].id;
      flowPick.value = S.flow; refresh();
    }
    pick.addEventListener('change', function () { var d = S.datasets[+pick.value]; if (d) load(JSON.parse(JSON.stringify(d.data))); });
    flowPick.addEventListener('change', function () { S.flow = flowPick.value; S.step = -1; refresh(true); });
    function readFile(f) { var rd = new FileReader(); rd.onload = function () { try { var d = JSON.parse(rd.result); S.datasets.push({ title: f.name, data: d }); fillPick(); pick.value = String(S.datasets.length - 1); load(JSON.parse(JSON.stringify(d))); } catch (err) { alertBar('That file is not JSON: ' + err.message); } }; rd.readAsText(f); }
    function alertBar(t) { foot.textContent = t; }
    file.addEventListener('change', function () { if (file.files[0]) readFile(file.files[0]); file.value = ''; });
    rootEl.addEventListener('dragover', function (e) { e.preventDefault(); rootEl.classList.add('tpk-drop'); });
    rootEl.addEventListener('dragleave', function () { rootEl.classList.remove('tpk-drop'); });
    rootEl.addEventListener('drop', function (e) { e.preventDefault(); rootEl.classList.remove('tpk-drop'); if (e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]); });
    function fillPick() { pick.innerHTML = ''; S.datasets.forEach(function (d, i) { add(pick, new Option(d.title || (d.data.meta && d.data.meta.title) || 'Dataset ' + (i + 1), String(i))); }); }

    /* ---------- start: WebAssembly if it loads, JavaScript if not ---------- */
    function start() {
      fillPick();
      var first = 0; if (opts.dataset) S.datasets.forEach(function (d, i) { if (d.data.meta && d.data.meta.id === opts.dataset) first = i; });
      if (opts.view) VIEWS.forEach(function (v) { if (v.id === opts.view) S.view = v.id; });
      if (opts.mode === '2d') S.mode3d = false;
      pick.value = String(first);
      if (!gl) alertBar('This browser has no WebGL2; the graph views cannot draw.');
      if (S.datasets[first]) load(JSON.parse(JSON.stringify(S.datasets[first].data)));
      if (S.ds && (S.view === 'flow' || S.view === 'matrix')) setView(S.view);
    }
    var wantWasm = opts.engine !== 'javascript' && opts.wasmBytes && root.TopoyakiEngineWasm && typeof WebAssembly === 'object';
    S.engine = S.engines.js;
    var ready = wantWasm ? root.TopoyakiEngineWasm.create(opts.wasmBytes).then(function (w) { S.engines.wasm = w; S.engine = w; }, function (err) { S.wasmError = String(err && err.message || err); }) : Promise.resolve();
    if (opts.engine === 'javascript') S.wasmError = 'the page asked for the JavaScript engine';
    var api = { state: S, setView: setView, select: select, load: load, ready: ready.then(function () { start(); return api; }) };
    return api;
  }

  root.Topoyaki = { version: VERSION, mount: mount, views: VIEWS.map(function (v) { return v.id; }) };
})(typeof self !== 'undefined' ? self : this);
