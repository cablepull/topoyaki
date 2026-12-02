/*! topoyaki engine (JavaScript reference). Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* Pure computation, no DOM. The WebAssembly engine in wasm/ must produce the same output. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TopoyakiEngineJS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ENGINE_VERSION = 'topoyaki-engine/1';
  var CLASSES = ['controlPlane', 'identityAndAccess', 'runtimeSensor', 'eventStore',
    'derivedAnalyzer', 'declaredRecord', 'humanAdjudication', 'referenceKnowledge'];
  var ORDER_DEFAULT = ['controlPlane', 'identityAndAccess', 'runtimeSensor', 'eventStore', 'derivedAnalyzer', 'declaredRecord'];
  var ORDER_DECLARED = ['declaredRecord', 'controlPlane', 'identityAndAccess', 'runtimeSensor', 'eventStore', 'derivedAnalyzer'];
  var ORDER_RUNTIME = ['runtimeSensor', 'controlPlane', 'identityAndAccess', 'eventStore', 'derivedAnalyzer', 'declaredRecord'];
  var ORDER_IDENTITY = ['identityAndAccess', 'controlPlane', 'runtimeSensor', 'eventStore', 'derivedAnalyzer', 'declaredRecord'];
  var ATTR_DECLARED = ['owner', 'team', 'businessService', 'criticality', 'environment', 'costCenter', 'dataClassification'];
  var ATTR_RUNTIME = ['osVersion', 'kernel', 'listening', 'process', 'lastLogon', 'agentVersion', 'image', 'firmware'];
  var ATTR_IDENTITY = ['mfa', 'privileged', 'memberOf', 'entitlement', 'lastAuth', 'keyAge'];
  var LIFECYCLES = ['scaling-group', 'pod', 'preemptible', 'serverless', 'job', 'container', 'session'];
  var C4_CONTEXT = ['businessService', 'application', 'actor', 'externalSystem'];
  var C4_DEPLOYMENT = ['host', 'vm', 'instance', 'pod', 'node', 'device', 'plc', 'hmi', 'endpoint', 'workstation', 'server'];
  var LAYER_IDENTITY = ['user', 'group', 'role', 'serviceAccount', 'identity', 'key', 'token', 'policy'];
  var LAYER_NETWORK = ['network', 'subnet', 'firewall', 'gateway', 'loadBalancer', 'vpn', 'switch', 'router', 'dns'];
  var LAYER_DATA = ['database', 'bucket', 'datastore', 'queue', 'secret', 'vectorStore', 'historian', 'fileShare'];
  var LAYERS = ['network', 'workload', 'data', 'identity'];
  var C4_LEVELS = ['deployment', 'container', 'context'];

  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function has(list, v) { return list.indexOf(v) >= 0; }
  function isStr(v) { return typeof v === 'string'; }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function str(v) { return isStr(v) ? v : ''; }

  function validId(s) {
    if (!isStr(s) || s.length === 0) return false;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      var ok = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
        c === 45 || c === 46 || c === 95 || c === 58 || c === 47;
      if (!ok) return false;
    }
    return true;
  }

  /* Strict "YYYY-MM-DDTHH:MM:SSZ" to seconds since 1970. Returns null when malformed. */
  function parseTime(s) {
    if (!isStr(s) || s.length !== 20) return null;
    function num(a, b) {
      var n = 0;
      for (var i = a; i < b; i++) {
        var c = s.charCodeAt(i);
        if (c < 48 || c > 57) return -1;
        n = n * 10 + (c - 48);
      }
      return n;
    }
    if (s[4] !== '-' || s[7] !== '-' || s[10] !== 'T' || s[13] !== ':' || s[16] !== ':' || s[19] !== 'Z') return null;
    var y = num(0, 4), mo = num(5, 7), d = num(8, 10), h = num(11, 13), mi = num(14, 16), se = num(17, 19);
    if (y < 0 || mo < 1 || mo > 12 || d < 1 || d > 31 || h < 0 || h > 23 || mi < 0 || mi > 59 || se < 0 || se > 59) return null;
    var yy = mo <= 2 ? y - 1 : y;
    var era = Math.floor(yy / 400);
    var yoe = yy - era * 400;
    var mp = mo > 2 ? mo - 3 : mo + 9;
    var doy = Math.floor((153 * mp + 2) / 5) + d - 1;
    var doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    var days = era * 146097 + doe - 719468;
    return days * 86400 + h * 3600 + mi * 60 + se;
  }

  /* A claim value is a string, a finite number or a boolean. */
  function typeRank(v) { return typeof v === 'boolean' ? 0 : typeof v === 'number' ? 1 : 2; }
  function compareValues(a, b) {
    var ta = typeRank(a), tb = typeRank(b);
    if (ta !== tb) return ta - tb;
    if (ta === 0) return (a ? 1 : 0) - (b ? 1 : 0);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function validValue(v) {
    return typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v));
  }
  function sameValue(a, b) {
    if (typeof a !== typeof b) return false;
    return a === b;
  }

  function authorityOrder(ds, attribute) {
    var o = isObj(ds.authority) ? ds.authority[attribute] : null;
    if (Array.isArray(o)) return o;
    if (has(ATTR_DECLARED, attribute)) return ORDER_DECLARED;
    if (has(ATTR_RUNTIME, attribute)) return ORDER_RUNTIME;
    if (has(ATTR_IDENTITY, attribute)) return ORDER_IDENTITY;
    return ORDER_DEFAULT;
  }
  function rankOf(order, cls) {
    var i = order.indexOf(cls);
    return i < 0 ? 99 : i;
  }

  function defaultC4(e) {
    if (has(C4_LEVELS, e.c4)) return e.c4;
    if (has(C4_CONTEXT, e.type)) return 'context';
    if (has(C4_DEPLOYMENT, e.type)) return 'deployment';
    return 'container';
  }
  function defaultLayer(e) {
    if (has(LAYERS, e.layer)) return e.layer;
    if (has(LAYER_IDENTITY, e.type)) return 'identity';
    if (has(LAYER_NETWORK, e.type)) return 'network';
    if (has(LAYER_DATA, e.type)) return 'data';
    return 'workload';
  }

  /* ------------------------------------------------------------------ analyze */

  function analyze(ds) {
    var problems = [];
    function problem(level, path, message) { problems.push({ level: level, path: path, message: message }); }
    if (!isObj(ds)) ds = Object.create(null);
    if (ds.topoyaki !== '1') problem('error', 'topoyaki', 'contract version must be "1"');
    var meta = isObj(ds.meta) ? ds.meta : Object.create(null);
    var asOf = parseTime(meta.asOf);
    if (asOf === null) { problem('error', 'meta.asOf', 'missing or malformed time'); asOf = 0; }
    var ephemeralSeconds = typeof meta.ephemeralSeconds === 'number' ? meta.ephemeralSeconds : 86400;

    var i, j, k;
    /* feeds */
    var feeds = Object.create(null), feedIds = [];
    var rawFeeds = arr(ds.feeds);
    for (i = 0; i < rawFeeds.length; i++) {
      var f = rawFeeds[i], fp = 'feeds[' + i + ']';
      if (!isObj(f) || !validId(f.id)) { problem('error', fp + '.id', 'missing or invalid id'); continue; }
      if (feeds[f.id]) { problem('error', fp + '.id', 'duplicate id ' + f.id); continue; }
      if (!has(CLASSES, f['class'])) { problem('error', fp + '.class', 'unknown source class'); continue; }
      feeds[f.id] = {
        id: f.id, cls: f['class'], derived: f.derivation === 'derived',
        upstream: arr(f.upstream).filter(isStr), mechanism: str(f.mechanism),
        refresh: typeof f.refreshSeconds === 'number' ? f.refreshSeconds : 0
      };
      feedIds.push(f.id);
    }
    for (i = 0; i < feedIds.length; i++) {
      var fu = feeds[feedIds[i]];
      for (j = 0; j < fu.upstream.length; j++) {
        if (!feeds[fu.upstream[j]]) problem('warning', 'feeds.' + fu.id + '.upstream', 'unknown feed ' + fu.upstream[j]);
      }
    }
    /* roots of a feed: the direct feeds it ultimately derives from */
    var rootCache = Object.create(null);
    function rootsOf(id, depth) {
      if (rootCache[id]) return rootCache[id];
      var fd = feeds[id], out = [];
      if (!fd || !fd.derived || fd.upstream.length === 0 || depth > 16) out = [id];
      else {
        for (var a = 0; a < fd.upstream.length; a++) {
          var r = feeds[fd.upstream[a]] ? rootsOf(fd.upstream[a], depth + 1) : [fd.upstream[a]];
          for (var b = 0; b < r.length; b++) if (!has(out, r[b])) out.push(r[b]);
        }
      }
      out.sort(cmp);
      if (depth === 0) rootCache[id] = out;
      return out;
    }
    function observerClass(cls) { return cls !== 'declaredRecord' && cls !== 'humanAdjudication' && cls !== 'referenceKnowledge'; }
    /* A feed observes the environment unless it is a declared record, or derives only from declared records. */
    var observer = Object.create(null);
    for (i = 0; i < feedIds.length; i++) {
      var fo = feeds[feedIds[i]], ob = observerClass(fo.cls);
      if (ob && fo.derived && fo.upstream.length > 0) {
        var rts = rootsOf(fo.id, 0), anyReal = false;
        for (j = 0; j < rts.length; j++) if (!feeds[rts[j]] || rts[j] === fo.id || observerClass(feeds[rts[j]].cls)) anyReal = true;
        ob = anyReal;
      }
      observer[fo.id] = ob;
    }
    function isObserver(id) { return observer[id] === true; }

    /* boundaries */
    var boundaries = Object.create(null), boundaryIds = [];
    var rawB = arr(ds.boundaries);
    for (i = 0; i < rawB.length; i++) {
      var bd = rawB[i], bp = 'boundaries[' + i + ']';
      if (!isObj(bd) || !validId(bd.id)) { problem('error', bp + '.id', 'missing or invalid id'); continue; }
      if (boundaries[bd.id]) { problem('error', bp + '.id', 'duplicate id ' + bd.id); continue; }
      boundaries[bd.id] = { id: bd.id, parent: str(bd.parent) };
      boundaryIds.push(bd.id);
    }
    for (i = 0; i < boundaryIds.length; i++) {
      var bid = boundaryIds[i];
      if (boundaries[bid].parent && !boundaries[boundaries[bid].parent]) {
        problem('error', 'boundaries.' + bid + '.parent', 'unknown boundary ' + boundaries[bid].parent);
        boundaries[bid].parent = '';
      }
    }

    /* entities */
    var ents = Object.create(null), entIds = [];
    var rawE = arr(ds.entities);
    for (i = 0; i < rawE.length; i++) {
      var e = rawE[i], ep = 'entities[' + i + ']';
      if (!isObj(e) || !validId(e.id)) { problem('error', ep + '.id', 'missing or invalid id'); continue; }
      if (ents[e.id]) { problem('error', ep + '.id', 'duplicate id ' + e.id); continue; }
      var ent = {
        id: e.id, type: str(e.type), name: str(e.name), boundary: str(e.boundary), workload: str(e.workload),
        layer: '', c4: ''
      };
      if (!ent.type) problem('warning', ep + '.type', 'missing type');
      if (ent.boundary && !boundaries[ent.boundary]) {
        problem('error', ep + '.boundary', 'unknown boundary ' + ent.boundary); ent.boundary = '';
      }
      ent.layer = defaultLayer({ layer: e.layer, type: ent.type });
      ent.c4 = defaultC4({ c4: e.c4, type: ent.type });
      ents[e.id] = ent; entIds.push(e.id);
    }
    for (i = 0; i < entIds.length; i++) {
      var ew = ents[entIds[i]];
      if (ew.workload && (!ents[ew.workload] || ew.workload === ew.id)) {
        problem('error', 'entities.' + ew.id + '.workload', 'unknown workload ' + ew.workload); ew.workload = '';
      }
    }
    entIds.sort(cmp);

    /* relationships */
    var rels = Object.create(null), relIds = [];
    var rawR = arr(ds.relationships);
    for (i = 0; i < rawR.length; i++) {
      var r0 = rawR[i], rp = 'relationships[' + i + ']';
      if (!isObj(r0) || !validId(r0.id)) { problem('error', rp + '.id', 'missing or invalid id'); continue; }
      if (rels[r0.id] || ents[r0.id]) { problem('error', rp + '.id', 'duplicate id ' + r0.id); continue; }
      if (!ents[r0.from] || !ents[r0.to]) { problem('error', rp, 'unknown endpoint'); continue; }
      rels[r0.id] = { id: r0.id, from: r0.from, to: r0.to, type: str(r0.type) };
      relIds.push(r0.id);
    }
    relIds.sort(cmp);

    /* claims, grouped by subject */
    var bySubject = Object.create(null);
    var rawC = arr(ds.claims);
    for (i = 0; i < rawC.length; i++) {
      var c = rawC[i], cp = 'claims[' + i + ']';
      if (!isObj(c)) { problem('error', cp, 'not an object'); continue; }
      if (!ents[c.subject] && !rels[c.subject]) { problem('error', cp + '.subject', 'unknown subject'); continue; }
      if (!feeds[c.feed]) { problem('error', cp + '.feed', 'unknown feed'); continue; }
      if (!isStr(c.attribute) || c.attribute.length === 0) { problem('error', cp + '.attribute', 'missing attribute'); continue; }
      if (!validValue(c.value)) { problem('error', cp + '.value', 'value must be a string, number or boolean'); continue; }
      var t = parseTime(c.observedAt);
      if (t === null) { problem('error', cp + '.observedAt', 'missing or malformed time'); continue; }
      if (!bySubject[c.subject]) bySubject[c.subject] = [];
      bySubject[c.subject].push({ attribute: c.attribute, value: c.value, feed: c.feed, at: t, seq: i });
    }
    /* adjudications: latest per subject and attribute */
    var adjud = Object.create(null);
    var rawA = arr(ds.adjudications);
    for (i = 0; i < rawA.length; i++) {
      var a0 = rawA[i], ap = 'adjudications[' + i + ']';
      if (!isObj(a0) || (!ents[a0.subject] && !rels[a0.subject])) { problem('error', ap + '.subject', 'unknown subject'); continue; }
      if (!isStr(a0.attribute) || !validValue(a0.value)) { problem('error', ap, 'missing attribute or value'); continue; }
      var at0 = parseTime(a0.decidedAt);
      if (at0 === null) { problem('error', ap + '.decidedAt', 'missing or malformed time'); continue; }
      var key = a0.subject + '\n' + a0.attribute;
      if (!adjud[key] || adjud[key].at <= at0) adjud[key] = { value: a0.value, at: at0, author: str(a0.author) };
    }

    var discrepancies = [];
    function addDisc(d) { d.id = 'd' + (discrepancies.length + 1); discrepancies.push(d); }

    /* One subject: its feeds, attributes, and per-feed freshness. */
    function describe(subjectId) {
      var claims = bySubject[subjectId] || [];
      var feedSeen = Object.create(null), feedList = [];
      var attrNames = [], perAttr = Object.create(null);
      for (var x = 0; x < claims.length; x++) {
        var cl = claims[x];
        if (feedSeen[cl.feed] === undefined) { feedSeen[cl.feed] = cl.at; feedList.push(cl.feed); }
        else if (cl.at > feedSeen[cl.feed]) feedSeen[cl.feed] = cl.at;
        if (cl.attribute === 'exists') continue;
        if (!perAttr[cl.attribute]) { perAttr[cl.attribute] = Object.create(null); attrNames.push(cl.attribute); }
        var cur = perAttr[cl.attribute][cl.feed];
        if (!cur || cl.at > cur.at || (cl.at === cur.at && cl.seq > cur.seq)) perAttr[cl.attribute][cl.feed] = cl;
      }
      feedList.sort(cmp); attrNames.sort(cmp);
      var declared = false, observed = false;
      for (x = 0; x < feedList.length; x++) {
        var fc = feeds[feedList[x]].cls;
        if (fc === 'declaredRecord') declared = true;
        if (isObserver(feedList[x])) observed = true;
      }
      var attributes = [], conflicts = [];
      for (x = 0; x < attrNames.length; x++) {
        var name = attrNames[x], pf = perAttr[name], order = authorityOrder(ds, name);
        var fl = Object.keys(pf).sort(cmp);
        var list = [], best = null, bestRank = 0;
        for (var y = 0; y < fl.length; y++) {
          var cc = pf[fl[y]], fd2 = feeds[cc.feed];
          var age = asOf - cc.at;
          list.push({ feed: cc.feed, value: cc.value, observedAt: cc.at, age: age, stale: fd2.refresh > 0 && age > fd2.refresh });
          var rk = rankOf(order, fd2.cls);
          if (best === null || rk < bestRank || (rk === bestRank && cc.at > best.at)) { best = cc; bestRank = rk; }
        }
        /* distinct values */
        var groups = [];
        for (y = 0; y < list.length; y++) {
          var g = null;
          for (var z = 0; z < groups.length; z++) if (sameValue(groups[z].value, list[y].value)) g = groups[z];
          if (!g) { g = { value: list[y].value, feeds: [] }; groups.push(g); }
          g.feeds.push(list[y].feed);
        }
        groups.sort(function (p, q) { return compareValues(p.value, q.value); });
        var ad = adjud[subjectId + '\n' + name];
        var value = ad ? ad.value : best.value;
        var by = ad ? 'adjudication' : best.feed;
        var status = ad ? 'adjudicated' : groups.length > 1 ? 'conflict' : list.length > 1 ? 'agreed' : 'single';
        /* independent observations among the feeds that assert the displayed value */
        var agreeing = [];
        for (y = 0; y < list.length; y++) if (sameValue(list[y].value, value)) agreeing.push(list[y].feed);
        var gid = [];
        for (y = 0; y < agreeing.length; y++) gid.push(y);
        function find(n) { while (gid[n] !== n) n = gid[n]; return n; }
        for (y = 0; y < agreeing.length; y++) {
          for (z = y + 1; z < agreeing.length; z++) {
            var fa = feeds[agreeing[y]], fb = feeds[agreeing[z]];
            var ra = rootsOf(fa.id, 0), rb = rootsOf(fb.id, 0), linked = false;
            for (var w = 0; w < ra.length; w++) if (has(rb, ra[w])) linked = true;
            if (fa.mechanism && fa.mechanism === fb.mechanism) linked = true;
            if (linked) { var p1 = find(y), p2 = find(z); if (p1 !== p2) gid[p2 > p1 ? p2 : p1] = p2 > p1 ? p1 : p2; }
          }
        }
        var corroboration = 0;
        for (y = 0; y < agreeing.length; y++) if (find(y) === y) corroboration++;
        attributes.push({ name: name, value: value, status: status, corroboration: corroboration, by: by, claims: list });
        if (groups.length > 1) conflicts.push({ attribute: name, values: groups, adjudicated: !!ad });
      }
      for (x = 0; x < rawA.length; x++) { /* adjudicated attributes with no claims */
        var aa = rawA[x];
        if (isObj(aa) && aa.subject === subjectId && isStr(aa.attribute) && !perAttr[aa.attribute] && adjud[subjectId + '\n' + aa.attribute]) {
          perAttr[aa.attribute] = Object.create(null);
          attributes.push({ name: aa.attribute, value: adjud[subjectId + '\n' + aa.attribute].value, status: 'adjudicated', corroboration: 0, by: 'adjudication', claims: [] });
        }
      }
      attributes.sort(function (p, q) { return cmp(p.name, q.name); });
      return { feeds: feedList, seen: feedSeen, declared: declared, observed: observed, attributes: attributes, conflicts: conflicts };
    }
    function attrValue(attributes, name) {
      for (var x = 0; x < attributes.length; x++) if (attributes[x].name === name) return attributes[x].value;
      return null;
    }

    var expectations = arr(ds.expectations);
    /* "Unregistered" is only raised for a type that declared records do cover somewhere. */
    /* "Ghost" is only raised for a type that some observing feed does see somewhere. */
    var described = Object.create(null), declaredEntityTypes = Object.create(null), declaredRelTypes = Object.create(null), observedEntityTypes = Object.create(null), observedRelTypes = Object.create(null);
    for (i = 0; i < entIds.length; i++) {
      described[entIds[i]] = describe(entIds[i]);
      if (described[entIds[i]].declared) declaredEntityTypes[ents[entIds[i]].type] = true;
      if (described[entIds[i]].observed) observedEntityTypes[ents[entIds[i]].type] = true;
    }
    for (i = 0; i < relIds.length; i++) {
      described[relIds[i]] = describe(relIds[i]);
      if (described[relIds[i]].declared) declaredRelTypes[rels[relIds[i]].type] = true;
      if (described[relIds[i]].observed) observedRelTypes[rels[relIds[i]].type] = true;
    }
    var outEntities = [], entOut = Object.create(null);
    var counts = { unregistered: 0, ghost: 0, attributeConflict: 0, staleness: 0, coverageGap: 0 };
    for (i = 0; i < entIds.length; i++) {
      var en = ents[entIds[i]];
      var d = described[en.id];
      var vf = parseTime(attrValue(d.attributes, 'validFrom'));
      var vt = parseTime(attrValue(d.attributes, 'validTo'));
      var lc = attrValue(d.attributes, 'lifecycle');
      var ephemeral = en.workload !== '' || (isStr(lc) && has(LIFECYCLES, lc)) ||
        (vf !== null && vt !== null && vt - vf < ephemeralSeconds);
      var ended = vt !== null && vt <= asOf;
      var staleFeeds = [], freshObserver = false, anyTimedObserver = false;
      for (j = 0; j < d.feeds.length; j++) {
        var fx = feeds[d.feeds[j]];
        if (fx.refresh <= 0) continue;
        var ageF = asOf - d.seen[fx.id];
        var st = ageF > fx.refresh;
        if (st) staleFeeds.push({ feed: fx.id, age: ageF });
        if (isObserver(fx.id)) { anyTimedObserver = true; if (!st) freshObserver = true; }
      }
      var state = ended ? 'ended' : !d.observed ? 'declared-only' : (anyTimedObserver && !freshObserver) ? 'stale' : 'current';
      var o = {
        id: en.id, type: en.type, name: en.name, boundary: en.boundary, workload: en.workload,
        layer: en.layer, c4: en.c4, ephemeral: ephemeral, state: state,
        validFrom: vf, validTo: vt, declared: d.declared, observed: d.observed,
        feeds: d.feeds, attributes: d.attributes, discrepancies: []
      };
      outEntities.push(o); entOut[en.id] = o;
      var before = discrepancies.length;
      if (d.observed && !d.declared && declaredEntityTypes[en.type] === true && !ephemeral) { addDisc({ kind: 'unregistered', subject: en.id }); counts.unregistered++; }
      if (d.declared && !d.observed && observedEntityTypes[en.type] === true) { addDisc({ kind: 'ghost', subject: en.id }); counts.ghost++; }
      for (j = 0; j < d.conflicts.length; j++) {
        addDisc({ kind: 'attributeConflict', subject: en.id, attribute: d.conflicts[j].attribute, values: d.conflicts[j].values, adjudicated: d.conflicts[j].adjudicated });
        counts.attributeConflict++;
      }
      if (!ended) {
        for (j = 0; j < staleFeeds.length; j++) {
          addDisc({ kind: 'staleness', subject: en.id, feed: staleFeeds[j].feed, age: staleFeeds[j].age }); counts.staleness++;
        }
        if (d.observed) {
          for (j = 0; j < expectations.length; j++) {
            var ex = expectations[j];
            if (!isObj(ex) || ex.type !== en.type) continue;
            var byFeed = isStr(ex.feed) && feeds[ex.feed] !== undefined;
            if (!byFeed && !has(CLASSES, ex['class'])) continue;
            var want = byFeed ? ex.feed : ex['class'], seenBy = false;
            for (k = 0; k < d.feeds.length; k++) {
              if (byFeed ? d.feeds[k] === want : feeds[d.feeds[k]].cls === want) seenBy = true;
            }
            if (!seenBy) { addDisc({ kind: 'coverageGap', subject: en.id, expected: want }); counts.coverageGap++; }
          }
        }
      }
      for (j = before; j < discrepancies.length; j++) o.discrepancies.push(discrepancies[j].id);
    }

    var outRels = [];
    for (i = 0; i < relIds.length; i++) {
      var rl = rels[relIds[i]];
      var dr = described[rl.id];
      var ro = {
        id: rl.id, from: rl.from, to: rl.to, type: rl.type,
        crosses: ents[rl.from].boundary !== ents[rl.to].boundary,
        declared: dr.declared, observed: dr.observed, feeds: dr.feeds, attributes: dr.attributes, discrepancies: []
      };
      var b2 = discrepancies.length;
      if (dr.feeds.length > 0) {
        if (dr.observed && !dr.declared && declaredRelTypes[rl.type] === true) { addDisc({ kind: 'unregistered', subject: rl.id }); counts.unregistered++; }
        if (dr.declared && !dr.observed && observedRelTypes[rl.type] === true) { addDisc({ kind: 'ghost', subject: rl.id }); counts.ghost++; }
      }
      for (j = 0; j < dr.conflicts.length; j++) {
        addDisc({ kind: 'attributeConflict', subject: rl.id, attribute: dr.conflicts[j].attribute, values: dr.conflicts[j].values, adjudicated: dr.conflicts[j].adjudicated });
        counts.attributeConflict++;
      }
      for (j = b2; j < discrepancies.length; j++) ro.discrepancies.push(discrepancies[j].id);
      outRels.push(ro);
    }

    var nEph = 0, nEnded = 0;
    for (i = 0; i < outEntities.length; i++) { if (outEntities[i].ephemeral) nEph++; if (outEntities[i].state === 'ended') nEnded++; }
    return {
      version: ENGINE_VERSION, asOf: asOf, problems: problems,
      entities: outEntities, relationships: outRels, discrepancies: discrepancies,
      summary: {
        entities: outEntities.length, relationships: outRels.length, ephemeral: nEph, ended: nEnded,
        discrepancies: discrepancies.length, unregistered: counts.unregistered, ghost: counts.ghost,
        attributeConflict: counts.attributeConflict, staleness: counts.staleness, coverageGap: counts.coverageGap
      }
    };
  }

  /* ------------------------------------------------------------------- layout */

  var GAP = 0.7, PAD = 0.6, HEAD = 0.5, NODE = 1;

  /* Nested shelf packing. `members` are analysed entities; returns nodes and boxes on one plane. */
  function packPlane(ds, members) {
    var boundaries = Object.create(null), rawB = arr(ds.boundaries), i;
    for (i = 0; i < rawB.length; i++) {
      if (isObj(rawB[i]) && validId(rawB[i].id) && !boundaries[rawB[i].id]) boundaries[rawB[i].id] = { id: rawB[i].id, parent: str(rawB[i].parent) };
    }
    for (var b in boundaries) if (boundaries[b].parent && !boundaries[boundaries[b].parent]) boundaries[b].parent = '';
    var memberSet = Object.create(null);
    for (i = 0; i < members.length; i++) memberSet[members[i].id] = members[i];
    /* tree items */
    var items = { '': { id: '', kind: 'root', boxes: [], nodes: [] } };
    function boundaryItem(id) {
      if (items['b:' + id]) return items['b:' + id];
      var it = { id: id, kind: 'boundary', boxes: [], nodes: [] };
      items['b:' + id] = it;
      var parent = boundaries[id].parent ? boundaryItem(boundaries[id].parent) : items[''];
      parent.boxes.push(it);
      return it;
    }
    function hostOf(e) { return e.boundary && boundaries[e.boundary] ? boundaryItem(e.boundary) : items['']; }
    /* workloads that have member instances become containers */
    var hasInstances = Object.create(null);
    for (i = 0; i < members.length; i++) if (members[i].workload && memberSet[members[i].workload]) hasInstances[members[i].workload] = true;
    for (i = 0; i < members.length; i++) {
      var e = members[i];
      if (hasInstances[e.id]) {
        var wi = { id: e.id, kind: 'workload', boxes: [], nodes: [e] };
        items['w:' + e.id] = wi;
        hostOf(e).boxes.push(wi);
      }
    }
    for (i = 0; i < members.length; i++) {
      var m = members[i];
      if (hasInstances[m.id]) continue;
      if (m.workload && items['w:' + m.workload]) items['w:' + m.workload].nodes.push(m);
      else hostOf(m).nodes.push(m);
    }
    var nodes = [], boxes = [];
    function measure(it) {
      it.boxes.sort(function (p, q) { return cmp(p.kind, q.kind) || cmp(p.id, q.id); });
      if (it.kind === 'workload') {
        var head = it.nodes[0];
        var rest = it.nodes.slice(1).sort(function (p, q) { return cmp(p.id, q.id); });
        it.nodes = [head].concat(rest);
      } else it.nodes.sort(function (p, q) { return cmp(p.type, q.type) || cmp(p.id, q.id); });
      var kids = [], area = 0, maxW = 0, x;
      for (x = 0; x < it.boxes.length; x++) {
        measure(it.boxes[x]);
        if (it.boxes[x].w === 0) continue;
        kids.push({ box: it.boxes[x], w: it.boxes[x].w, h: it.boxes[x].h });
      }
      for (x = 0; x < it.nodes.length; x++) kids.push({ node: it.nodes[x], w: NODE, h: NODE });
      if (kids.length === 0) { it.w = 0; it.h = 0; it.kids = []; return; }
      for (x = 0; x < kids.length; x++) { area += (kids[x].w + GAP) * (kids[x].h + GAP); if (kids[x].w > maxW) maxW = kids[x].w; }
      var target = Math.sqrt(area) * 1.3;
      if (target < maxW) target = maxW;
      var cx = 0, cy = 0, rowH = 0, usedW = 0;
      for (x = 0; x < kids.length; x++) {
        var kd = kids[x];
        if (cx > 0 && cx + kd.w > target) { cx = 0; cy = cy + rowH + GAP; rowH = 0; }
        kd.x = cx; kd.y = cy;
        cx = cx + kd.w + GAP;
        if (kd.h > rowH) rowH = kd.h;
        if (kd.x + kd.w > usedW) usedW = kd.x + kd.w;
      }
      var pad = it.kind === 'root' ? 0 : PAD, headH = it.kind === 'root' ? 0 : HEAD;
      it.kids = kids; it.w = usedW + pad * 2; it.h = cy + rowH + pad * 2 + headH;
      it.pad = pad; it.head = headH;
    }
    function place(it, ox, oy, depth) {
      if (it.kind !== 'root') boxes.push({ id: it.id, kind: it.kind, x: ox, y: oy, w: it.w, h: it.h, depth: depth });
      for (var x = 0; x < it.kids.length; x++) {
        var kd = it.kids[x], px = ox + it.pad + kd.x, py = oy + it.pad + it.head + kd.y;
        if (kd.box) place(kd.box, px, py, depth + 1);
        else nodes.push({ id: kd.node.id, x: px + NODE / 2, y: py + NODE / 2 });
      }
    }
    measure(items['']);
    place(items[''], 0, 0, 0);
    return { nodes: nodes, boxes: boxes, w: items[''].w, h: items[''].h };
  }

  function layout(ds, view) {
    var res = analyze(ds);
    if (!isObj(view)) view = Object.create(null);
    var kind = view.kind === 'stack' ? 'stack' : 'map';
    var axis = isStr(view.axis) ? view.axis : '';
    var includeEnded = view.includeEnded === true || axis === 'time';
    var all = [];
    for (var i = 0; i < res.entities.length; i++) if (includeEnded || res.entities[i].state !== 'ended') all.push(res.entities[i]);
    var out = { version: ENGINE_VERSION, kind: kind, axis: axis, planes: [], nodes: [], boxes: [], width: 0, height: 0 };
    function emit(plane, pk, dx, dy, only) {
      var x;
      for (x = 0; x < pk.nodes.length; x++) {
        var n = pk.nodes[x];
        if (only && !only[n.id]) continue;
        out.nodes.push({ id: n.id, plane: plane, x: n.x + dx, y: n.y + dy, z0: 0, z1: 0 });
      }
      for (x = 0; x < pk.boxes.length; x++) {
        var bx = pk.boxes[x];
        out.boxes.push({ id: bx.id, kind: bx.kind, plane: plane, x: bx.x + dx, y: bx.y + dy, w: bx.w, h: bx.h, depth: bx.depth });
      }
    }
    var p, j;
    if (kind === 'map' || axis === 'time') {
      p = packPlane(ds, all);
      out.planes.push({ index: 0, name: 'map' });
      emit(0, p, 0, 0, null);
      out.width = p.w; out.height = p.h;
      if (axis === 'time') {
        var t0 = res.asOf, t1 = res.asOf;
        for (j = 0; j < all.length; j++) if (all[j].validFrom !== null && all[j].validFrom < t0) t0 = all[j].validFrom;
        var span = t1 - t0;
        var byId = Object.create(null);
        for (j = 0; j < all.length; j++) byId[all[j].id] = all[j];
        for (j = 0; j < out.nodes.length; j++) {
          var en = byId[out.nodes[j].id];
          var a = en.validFrom === null ? t0 : en.validFrom, b = en.validTo === null ? t1 : en.validTo;
          if (a < t0) a = t0; if (b > t1) b = t1; if (b < a) b = a;
          out.nodes[j].z0 = span > 0 ? (a - t0) / span : 0;
          out.nodes[j].z1 = span > 0 ? (b - t0) / span : 1;
        }
        out.timeStart = t0; out.timeEnd = t1;
      }
      return out;
    }
    if (axis === 'source') {
      p = packPlane(ds, all);
      var dec = Object.create(null), obs = Object.create(null);
      for (j = 0; j < all.length; j++) { if (all[j].declared) dec[all[j].id] = true; if (all[j].observed) obs[all[j].id] = true; }
      out.planes.push({ index: 0, name: 'declared' }); out.planes.push({ index: 1, name: 'observed' });
      emit(0, p, 0, 0, dec); emit(1, p, 0, 0, obs);
      out.width = p.w; out.height = p.h;
      return out;
    }
    var names = axis === 'layer' ? LAYERS : C4_LEVELS;
    var field = axis === 'layer' ? 'layer' : 'c4';
    out.axis = axis === 'layer' ? 'layer' : 'c4';
    var packs = [], maxW = 0, maxH = 0;
    for (j = 0; j < names.length; j++) {
      var subset = [];
      for (var q = 0; q < all.length; q++) if (all[q][field] === names[j]) subset.push(all[q]);
      var pk = packPlane(ds, subset);
      packs.push(pk);
      if (pk.w > maxW) maxW = pk.w; if (pk.h > maxH) maxH = pk.h;
    }
    for (j = 0; j < names.length; j++) {
      out.planes.push({ index: j, name: names[j] });
      emit(j, packs[j], (maxW - packs[j].w) / 2, (maxH - packs[j].h) / 2, null);
    }
    out.width = maxW; out.height = maxH;
    return out;
  }

  /* -------------------------------------------------------------------- flows */

  function flow(ds, flowId) {
    var flows = arr(ds.flows), f = null, i, j;
    for (i = 0; i < flows.length; i++) if (isStr(flowId) && isObj(flows[i]) && flows[i].id === flowId) f = flows[i];
    var out = { version: ENGINE_VERSION, flow: isStr(flowId) ? flowId : '', steps: [], layers: 0 };
    if (!f) return out;
    var steps = arr(f.steps).filter(function (s) { return isObj(s) && validId(s.id); });
    var idx = Object.create(null);
    for (i = 0; i < steps.length; i++) idx[steps[i].id] = i;
    var layer = [];
    for (i = 0; i < steps.length; i++) layer.push(0);
    for (var pass = 0; pass < steps.length; pass++) {
      var changed = false;
      for (i = 0; i < steps.length; i++) {
        var fr = arr(steps[i].from);
        for (j = 0; j < fr.length; j++) {
          var pi = idx[fr[j]];
          if (pi !== undefined && pi !== i && layer[pi] + 1 > layer[i] && layer[pi] + 1 <= steps.length) { layer[i] = layer[pi] + 1; changed = true; }
        }
      }
      if (!changed) break;
    }
    var order = [];
    for (i = 0; i < steps.length; i++) order.push(i);
    order.sort(function (p, q) { return layer[p] - layer[q] || cmp(steps[p].id, steps[q].id); });
    var seen = Object.create(null), maxL = 0;
    for (i = 0; i < order.length; i++) {
      var s = steps[order[i]], L = layer[order[i]];
      var n = seen[L] === undefined ? 0 : seen[L];
      seen[L] = n + 1;
      if (L > maxL) maxL = L;
      out.steps.push({ id: s.id, layer: L, order: n, entity: str(s.entity), technique: str(s.technique), tactic: str(s.tactic) });
    }
    out.layers = steps.length ? maxL + 1 : 0;
    return out;
  }

  /* --------------------------------------------------------------------- path */

  function path(ds, from, to, directed) {
    var res = analyze(ds), i;
    var out = { version: ENGINE_VERSION, from: str(from), to: str(to), found: false, entities: [], relationships: [], crossings: 0 };
    var known = Object.create(null);
    for (i = 0; i < res.entities.length; i++) known[res.entities[i].id] = true;
    if (!known[from] || !known[to]) return out;
    var adj = Object.create(null);
    for (i = 0; i < res.relationships.length; i++) {
      var r = res.relationships[i];
      (adj[r.from] = adj[r.from] || []).push({ rel: r, next: r.to });
      if (directed !== true) (adj[r.to] = adj[r.to] || []).push({ rel: r, next: r.from });
    }
    var prev = Object.create(null), queue = [from], head = 0;
    prev[from] = { node: '', rel: null };
    while (head < queue.length) {
      var cur = queue[head++];
      if (cur === to) break;
      var list = adj[cur] || [];
      for (i = 0; i < list.length; i++) {
        if (prev[list[i].next] === undefined) { prev[list[i].next] = { node: cur, rel: list[i].rel }; queue.push(list[i].next); }
      }
    }
    if (prev[to] === undefined) return out;
    var n = to;
    while (n !== '') {
      out.entities.push(n);
      var pr = prev[n];
      if (pr.rel) { out.relationships.push(pr.rel.id); if (pr.rel.crosses) out.crossings++; }
      n = pr.node;
    }
    out.entities.reverse(); out.relationships.reverse();
    out.found = true;
    return out;
  }

  /* One entry point with the same shape as the WebAssembly engine's. */
  function run(request) {
    var ds = request && request.dataset;
    switch (request && request.op) {
      case 'analyze': return analyze(ds);
      case 'layout': return layout(ds, request.view);
      case 'flow': return flow(ds, request.flow);
      case 'path': return path(ds, request.from, request.to, request.directed);
      default: return { version: ENGINE_VERSION, error: 'unknown op' };
    }
  }

  /* The vocabulary the engine understands. docs/ontology.json is generated from this. */
  var vocabulary = {
    sourceClasses: CLASSES, lifecycles: LIFECYCLES, layers: LAYERS, c4Levels: C4_LEVELS,
    discrepancyKinds: ['unregistered', 'ghost', 'attributeConflict', 'staleness', 'coverageGap'],
    entityStates: ['current', 'stale', 'ended', 'declared-only'],
    attributeStatuses: ['single', 'agreed', 'conflict', 'adjudicated'],
    authority: { default: ORDER_DEFAULT, declaredFirst: { attributes: ATTR_DECLARED, order: ORDER_DECLARED }, runtimeFirst: { attributes: ATTR_RUNTIME, order: ORDER_RUNTIME }, identityFirst: { attributes: ATTR_IDENTITY, order: ORDER_IDENTITY } },
    typeDefaults: { c4: { context: C4_CONTEXT, deployment: C4_DEPLOYMENT, otherwise: 'container' }, layer: { identity: LAYER_IDENTITY, network: LAYER_NETWORK, data: LAYER_DATA, otherwise: 'workload' } },
    reservedAttributes: ['exists', 'validFrom', 'validTo', 'lifecycle'], operations: ['analyze', 'layout', 'flow', 'path']
  };

  return { name: 'JavaScript', version: ENGINE_VERSION, vocabulary: vocabulary, run: run, analyze: analyze, layout: layout, flow: flow, path: path, parseTime: parseTime };
});
