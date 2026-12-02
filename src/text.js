/*! topoyaki text and export. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* Turns an analysed dataset into text for a language model, and into a corrections file. No DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TopoyakiText = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function age(seconds) {
    if (seconds < 0) seconds = 0;
    if (seconds < 90) return Math.round(seconds) + 's';
    if (seconds < 5400) return Math.round(seconds / 60) + 'm';
    if (seconds < 129600) return Math.round(seconds / 3600) + 'h';
    return Math.round(seconds / 86400) + 'd';
  }
  function iso(seconds) { return new Date(seconds * 1000).toISOString().replace('.000Z', 'Z'); }
  function show(v) { return typeof v === 'string' ? v : String(v); }
  function index(list) { var m = Object.create(null); for (var i = 0; i < (list || []).length; i++) if (list[i] && list[i].id) m[list[i].id] = list[i]; return m; }

  var KIND_TEXT = {
    unregistered: 'observed but not in any declared record',
    ghost: 'declared but not observed by any source',
    attributeConflict: 'sources disagree',
    staleness: 'source has not reported within its refresh interval',
    coverageGap: 'a source that should see this does not'
  };

  function attributeLine(a, feeds) {
    var s = '  ' + a.name + ' = ' + show(a.value);
    if (a.status === 'adjudicated') s += ' [decided by a person';
    else if (a.status === 'conflict') s += ' [DISPUTED; shown value from ' + a.by;
    else if (a.status === 'agreed') s += ' [agreed, ' + a.corroboration + ' independent';
    else s += ' [one source: ' + a.by;
    var parts = [];
    for (var i = 0; i < a.claims.length; i++) {
      var c = a.claims[i], f = feeds[c.feed] || {};
      parts.push(c.feed + (f['class'] ? ' (' + f['class'] + ')' : '') + '=' + show(c.value) + ' ' + age(c.age) + ' old' + (c.stale ? ' STALE' : ''));
    }
    return s + (parts.length ? '; ' + parts.join('; ') : '') + ']';
  }

  /* scope: undefined for the whole environment, or an entity id. */
  function describe(ds, res, engineName, scope) {
    var feeds = index(ds.feeds), ents = index(res.entities), names = index(ds.entities), out = [], i, j;
    var meta = ds.meta || {};
    function nm(id) { var e = names[id]; return e && e.name ? id + ' "' + e.name + '"' : id; }
    out.push('# ' + (meta.title || 'Environment') + ', as of ' + iso(res.asOf));
    out.push('Every value below names its source and its age. DISPUTED means sources disagree; STALE means the source is overdue. Treat declared records as intent, not observation.');
    if (meta.disclaimer) out.push('Note: ' + meta.disclaimer);
    out.push('Computed by the ' + engineName + ' engine (' + res.version + ').');
    var list = res.entities, rels = res.relationships;
    if (scope && ents[scope]) {
      list = [ents[scope]];
      rels = res.relationships.filter(function (r) { return r.from === scope || r.to === scope; });
      out.push('Scope: ' + nm(scope) + ' and its direct relationships.');
    }
    out.push('', '## Sources');
    for (i = 0; i < (ds.feeds || []).length; i++) {
      var f = ds.feeds[i];
      out.push('source ' + f.id + ': ' + (f.name || '') + '; class ' + f['class'] + '; ' + (f.derivation === 'derived' ? 'derived from ' + (f.upstream || []).join(', ') : 'direct') +
        (f.refreshSeconds ? '; refreshes every ' + age(f.refreshSeconds) : '') + (f.mechanism ? '; collected by ' + f.mechanism : ''));
    }
    var s = res.summary;
    out.push('', '## Entities (' + list.length + (scope ? '' : '; ' + s.ephemeral + ' ephemeral; ' + s.ended + ' ended') + ')');
    for (i = 0; i < list.length; i++) {
      var e = list[i];
      var flags = [e.state];
      if (e.ephemeral) flags.push('ephemeral');
      if (e.declared && !e.observed) flags.push('declared only');
      if (e.observed && !e.declared) flags.push('observed only');
      out.push('entity ' + nm(e.id) + ': type ' + e.type + (e.boundary ? '; in ' + e.boundary : '') + (e.workload ? '; instance of ' + e.workload : '') +
        '; ' + flags.join(', ') + '; seen by ' + (e.feeds.join(', ') || 'no source') +
        (e.validFrom !== null ? '; from ' + iso(e.validFrom) : '') + (e.validTo !== null ? ' to ' + iso(e.validTo) : ''));
      for (j = 0; j < e.attributes.length; j++) {
        if (e.attributes[j].name === 'validFrom' || e.attributes[j].name === 'validTo') continue;
        out.push(attributeLine(e.attributes[j], feeds));
      }
    }
    out.push('', '## Relationships (' + rels.length + ')');
    for (i = 0; i < rels.length; i++) {
      var r = rels[i];
      out.push('relationship ' + r.id + ': ' + r.from + ' ' + (r.type || 'relates-to') + ' ' + r.to + (r.crosses ? '; CROSSES a boundary' : '') +
        '; ' + (r.feeds.length ? (r.declared ? 'declared' : 'not declared') + ', ' + (r.observed ? 'observed' : 'not observed') + '; seen by ' + r.feeds.join(', ') : 'structural, no source'));
    }
    var ids = Object.create(null);
    for (i = 0; i < list.length; i++) ids[list[i].id] = true;
    for (i = 0; i < rels.length; i++) ids[rels[i].id] = true;
    var ds2 = res.discrepancies.filter(function (d) { return ids[d.subject]; });
    out.push('', '## Discrepancies (' + ds2.length + ')');
    for (i = 0; i < ds2.length; i++) {
      var d = ds2[i], line = 'discrepancy ' + d.id + ': ' + d.kind + ' on ' + d.subject + ': ' + KIND_TEXT[d.kind];
      if (d.kind === 'attributeConflict') {
        line += '; attribute ' + d.attribute + '; ' + d.values.map(function (v) { return show(v.value) + ' per ' + v.feeds.join(', '); }).join(' vs ') + (d.adjudicated ? '; a person has decided' : '');
      } else if (d.kind === 'staleness') line += '; source ' + d.feed + ', last report ' + age(d.age) + ' ago';
      else if (d.kind === 'coverageGap') line += '; expected ' + d.expected;
      out.push(line);
    }
    var flows = (ds.flows || []).filter(function (fl) { return !scope || (fl.steps || []).some(function (st) { return st.entity === scope; }); });
    if (flows.length) {
      var tech = index(ds.reference && ds.reference.techniques);
      out.push('', '## Attack paths (' + (ds.reference ? ds.reference.framework + ' ' + ds.reference.version : 'no reference') + ')');
      for (i = 0; i < flows.length; i++) {
        out.push('path ' + flows[i].id + ': ' + (flows[i].name || '') + '. ' + (flows[i].description || ''));
        for (j = 0; j < (flows[i].steps || []).length; j++) {
          var st = flows[i].steps[j], t = tech[st.technique];
          out.push('  ' + (j + 1) + '. ' + st.technique + (t ? ' ' + t.name : '') + ' [' + st.tactic + '] at ' + st.entity + (st.time ? ' ' + st.time : '') + '; ' +
            ((st.observedBy || []).length ? 'recorded by ' + st.observedBy.join(', ') : 'NOT recorded by any source') + (st.note ? '; ' + st.note : ''));
        }
      }
    }
    return out.join('\n') + '\n';
  }

  /* -------------------------------------------------------------- corrections */

  var COLUMNS = ['record_type', 'id', 'kind', 'subject', 'subject_name', 'subject_type', 'attribute', 'shown_value', 'shown_from', 'competing_values',
    'source', 'age_seconds', 'expected', 'decided_value', 'author', 'decided_at', 'note', 'setting', 'value'];
  function cell(v) {
    if (v === undefined || v === null) return '';
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // a spreadsheet must not run it as a formula
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function records(ds, res, engineName) {
    var names = index(ds.entities), ents = index(res.entities), rels = index(res.relationships), rows = [], i;
    function setting(k, v) { rows.push({ record_type: 'export', setting: k, value: v }); }
    setting('format', 'topoyaki-corrections/1');
    setting('dataset', (ds.meta && (ds.meta.id || ds.meta.title)) || '');
    setting('as_of', iso(res.asOf));
    setting('engine', engineName + ' ' + res.version);
    setting('discrepancies', res.discrepancies.length);
    function base(subject) {
      var e = names[subject];
      return { subject: subject, subject_name: e && e.name ? e.name : '', subject_type: e ? e.type : (rels[subject] ? 'relationship:' + rels[subject].type : '') };
    }
    for (i = 0; i < res.discrepancies.length; i++) {
      var d = res.discrepancies[i], row = base(d.subject);
      row.record_type = 'discrepancy'; row.id = d.id; row.kind = d.kind;
      if (d.kind === 'attributeConflict') {
        var holder = ents[d.subject] || rels[d.subject], a = null;
        for (var k = 0; holder && k < holder.attributes.length; k++) if (holder.attributes[k].name === d.attribute) a = holder.attributes[k];
        row.attribute = d.attribute;
        if (a) { row.shown_value = a.value; row.shown_from = a.by; }
        row.competing_values = d.values.map(function (v) { return String(v.value) + ' <' + v.feeds.join('+') + '>'; }).join(' | ');
      } else if (d.kind === 'staleness') { row.source = d.feed; row.age_seconds = d.age; }
      else if (d.kind === 'coverageGap') row.expected = d.expected;
      rows.push(row);
    }
    for (i = 0; i < (ds.adjudications || []).length; i++) {
      var ad = ds.adjudications[i], r2 = base(ad.subject);
      r2.record_type = 'decision'; r2.id = 'a' + (i + 1); r2.attribute = ad.attribute; r2.decided_value = ad.value;
      r2.author = ad.author; r2.decided_at = ad.decidedAt; r2.note = ad.note;
      rows.push(r2);
    }
    return rows;
  }
  function correctionsCSV(ds, res, engineName) {
    var rows = records(ds, res, engineName), lines = [COLUMNS.join(',')];
    for (var i = 0; i < rows.length; i++) lines.push(COLUMNS.map(function (c) { return cell(rows[i][c]); }).join(','));
    return '﻿' + lines.join('\r\n') + '\r\n';
  }
  function correctionsJSON(ds, res, engineName) {
    return JSON.stringify({
      format: 'topoyaki-corrections/1', dataset: (ds.meta && (ds.meta.id || ds.meta.title)) || '', asOf: iso(res.asOf),
      engine: engineName + ' ' + res.version, discrepancies: res.discrepancies, decisions: ds.adjudications || []
    }, null, 1) + '\n';
  }

  return { describe: describe, correctionsCSV: correctionsCSV, correctionsJSON: correctionsJSON, age: age, iso: iso, KIND_TEXT: KIND_TEXT, COLUMNS: COLUMNS };
});
