// Generates the example datasets. Deterministic: same output on every run.
// Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
// All four environments are contrived. Any similarity to real companies is coincidental.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const REF = JSON.parse(readFileSync(join(here, 'reference.json'), 'utf8'));
const AS_OF = Date.UTC(2026, 11, 1, 12, 0, 0) / 1000;
const MIN = 60, HOUR = 3600, DAY = 86400;
const iso = (s) => new Date(s * 1000).toISOString().replace('.000Z', 'Z');
const DISCLAIMER = 'This environment is contrived. Any similarity to real companies is coincidental. ' +
  'Similarities to how real environments drift and how real intrusions unfold are intended.';

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function builder(id, title, description, framework, seed) {
  const ref = REF[framework];
  const used = new Set();
  const ds = {
    topoyaki: '1',
    meta: { id, title, description, asOf: iso(AS_OF), ephemeralSeconds: DAY, disclaimer: DISCLAIMER },
    feeds: [], boundaries: [], entities: [], relationships: [], claims: [], adjudications: [],
    expectations: [], reference: null, coverage: [], flows: []
  };
  const rand = rng(seed);
  const B = {
    ds, rand,
    pick: (list) => list[Math.floor(rand() * list.length)],
    int: (a, b) => a + Math.floor(rand() * (b - a + 1)),
    feed(id, name, cls, refresh, o = {}) {
      ds.feeds.push({ id, name, class: cls, derivation: o.upstream ? 'derived' : 'direct', upstream: o.upstream || [], mechanism: o.mechanism || '', refreshSeconds: refresh, ...(o.relayedBy ? { relayedBy: o.relayedBy } : {}) });
    },
    boundary(id, name, parent, kind) { ds.boundaries.push({ id, name, ...(parent ? { parent } : {}), kind: kind || 'zone' }); },
    ent(id, type, name, boundary, o = {}) { ds.entities.push({ id, type, name, ...(boundary ? { boundary } : {}), ...o }); return id; },
    // feed observes subject: attrs at (asOf - age)
    see(feed, subject, attrs, age) {
      const t = iso(AS_OF - age);
      const a = attrs && Object.keys(attrs).length ? attrs : { exists: true };
      for (const k of Object.keys(a)) ds.claims.push({ subject, attribute: k, value: a[k], feed, observedAt: t });
    },
    rel(id, from, to, type, seenBy = {}) {
      ds.relationships.push({ id, from, to, type });
      for (const f of Object.keys(seenBy)) B.see(f, id, null, seenBy[f]);
      return id;
    },
    expect(type, cls) { ds.expectations.push({ type, class: cls }); },
    expectFeed(type, feed) { ds.expectations.push({ type, feed }); },
    adjudicate(subject, attribute, value, author, age, note) { ds.adjudications.push({ subject, attribute, value, author, decidedAt: iso(AS_OF - age), note }); },
    tech(idT) {
      let t = ref.techniques[idT];
      if (!t) throw new Error(`${id}: technique ${idT} is not in ${ref.framework} ${ref.version}`);
      used.add(idT); return t;
    },
    cover(technique, feeds) { B.tech(technique); ds.coverage.push({ technique, feeds }); },
    flow(idF, name, description, steps) {
      const out = [];
      steps.forEach((s, i) => {
        const t = B.tech(s[0]);
        if (!t.tactics.includes(s[1])) throw new Error(`${id}: ${s[0]} is not in tactic ${s[1]} (${t.tactics})`);
        if (!ds.entities.find((e) => e.id === s[2])) throw new Error(`${id}: flow entity ${s[2]} unknown`);
        out.push({ id: `${idF}.${i + 1}`, technique: s[0], tactic: s[1], entity: s[2], from: i ? [`${idF}.${i}`] : [], time: iso(AS_OF - s[3]), note: s[4], observedBy: s[5] || [] });
      });
      ds.flows.push({ id: idF, name, description, steps: out });
    },
    done() {
      ds.reference = {
        framework: ref.framework, version: ref.version, tactics: ref.tactics,
        techniques: [...used].sort().map((k) => ({ id: k, name: ref.techniques[k].name, tactics: ref.techniques[k].tactics })),
        notice: ref.notice
      };
      return ds;
    }
  };
  return B;
}

/* ---------------------------------------------------------------- 1. cloud */
function cloud() {
  const B = builder('dashi-labs', 'Dashi Labs: cloud-native SaaS',
    'A software company on one cloud provider: three accounts, a Kubernetes cluster with constant pod churn, a configuration database that has drifted, and two attack paths that run through identity.',
    'enterprise', 11);
  B.feed('cloud-api', 'Cloud asset API', 'controlPlane', HOUR, { mechanism: 'provider-api' });
  B.feed('k8s-api', 'Kubernetes API', 'controlPlane', 5 * MIN, { mechanism: 'cluster-api' });
  B.feed('idp', 'Identity provider directory', 'identityAndAccess', HOUR, { mechanism: 'idp-api' });
  B.feed('cloud-iam', 'Cloud access management', 'identityAndAccess', HOUR, { mechanism: 'provider-api' });
  B.feed('node-sensor', 'Endpoint sensor: hosts', 'runtimeSensor', 15 * MIN, { mechanism: 'sensor-agent' });
  B.feed('container-sensor', 'Endpoint sensor: containers', 'runtimeSensor', 15 * MIN, { mechanism: 'sensor-agent' });
  B.feed('audit-log', 'Cloud audit trail', 'eventStore', 10 * MIN, { mechanism: 'audit-export' });
  B.feed('flow-log', 'Network flow logs', 'eventStore', 10 * MIN, { mechanism: 'flow-export' });
  B.feed('posture', 'Cloud posture analyzer', 'derivedAnalyzer', DAY, { upstream: ['cloud-api'], mechanism: 'snapshot-scan' });
  B.feed('vuln', 'Vulnerability analyzer', 'derivedAnalyzer', DAY, { upstream: ['cloud-api', 'k8s-api'], mechanism: 'snapshot-scan' });
  B.feed('cmdb', 'Configuration database', 'declaredRecord', 90 * DAY, { mechanism: 'manual-entry' });
  B.feed('iac', 'Infrastructure as code state', 'declaredRecord', DAY, { mechanism: 'repo' });

  B.boundary('internet', 'Internet', '', 'external');
  B.boundary('org', 'Dashi Labs cloud organization', '', 'organization');
  B.boundary('prod', 'Account: production', 'org', 'account');
  B.boundary('prod-vpc', 'Production network', 'prod', 'network');
  B.boundary('cluster', 'Cluster: prod-east', 'prod-vpc', 'cluster');
  B.boundary('ns-checkout', 'Namespace: checkout', 'cluster', 'namespace');
  B.boundary('ns-catalog', 'Namespace: catalog', 'cluster', 'namespace');
  B.boundary('prod-data', 'Production data', 'prod', 'data');
  B.boundary('staging', 'Account: staging', 'org', 'account');
  B.boundary('shared', 'Account: shared services', 'org', 'account');
  B.boundary('workforce', 'Workforce identity', '', 'identity');

  B.expectFeed('node', 'node-sensor'); B.expectFeed('vm', 'node-sensor'); B.expectFeed('bucket', 'posture'); B.expectFeed('pod', 'container-sensor');

  // context
  B.ent('svc:checkout', 'businessService', 'Checkout', 'org', { c4: 'context' });
  B.ent('svc:catalog', 'businessService', 'Catalog', 'org', { c4: 'context' });
  B.ent('actor:shopper', 'actor', 'Shoppers', 'internet', { c4: 'context' });
  B.ent('ext:payments', 'externalSystem', 'Card processor', 'internet', { c4: 'context' });
  for (const s of ['svc:checkout', 'svc:catalog']) B.see('cmdb', s, { owner: s === 'svc:checkout' ? 'payments-team' : 'catalog-team', criticality: s === 'svc:checkout' ? 'tier-1' : 'tier-2' }, 20 * DAY);

  // nodes: a scaling group, some ended
  const nodes = [];
  for (let i = 1; i <= 7; i++) {
    const id = `node:pe-${i}`; const ended = i > 5; const born = ended ? B.int(9, 14) * DAY : B.int(1, 6) * DAY;
    B.ent(id, 'node', `prod-east-node-${i}`, 'cluster', { c4: 'deployment' });
    const a = { lifecycle: 'scaling-group', validFrom: iso(AS_OF - born), instanceType: 'm-large', image: 'node-image-2026.11' };
    if (ended) a.validTo = iso(AS_OF - born + B.int(2, 4) * DAY);
    B.see('cloud-api', id, a, ended ? born - 2 * DAY : B.int(5, 40) * MIN);
    B.see('k8s-api', id, { kubelet: i === 3 ? '1.33.2' : '1.33.4' }, ended ? born - 2 * DAY : 2 * MIN);
    if (i !== 4) B.see('node-sensor', id, { agentVersion: '7.31', image: i === 2 ? 'node-image-2026.09' : 'node-image-2026.11' }, ended ? born - 2 * DAY : (i === 5 ? 3 * HOUR : 6 * MIN));
    if (!ended) nodes.push(id);
  }
  // workloads and pods
  const deployments = [
    ['checkout-api', 'ns-checkout', 5, 'svc:checkout'], ['cart', 'ns-checkout', 4, 'svc:checkout'],
    ['payments-adapter', 'ns-checkout', 3, 'svc:checkout'], ['catalog-api', 'ns-catalog', 4, 'svc:catalog'],
    ['search', 'ns-catalog', 3, 'svc:catalog'], ['image-resizer', 'ns-catalog', 2, 'svc:catalog']
  ];
  for (const [name, ns, n, svc] of deployments) {
    const w = `deploy:${name}`;
    B.ent(w, 'deployment', name, ns, { c4: 'container' });
    B.see('k8s-api', w, { replicas: n, image: `registry/${name}:4.${B.int(10, 40)}` }, 3 * MIN);
    B.see('iac', w, { replicas: name === 'cart' ? 3 : n, owner: svc === 'svc:checkout' ? 'payments-team' : 'catalog-team' }, 9 * HOUR);
    if (name !== 'image-resizer') B.see('cmdb', w, { owner: name === 'search' ? 'platform-team' : (svc === 'svc:checkout' ? 'payments-team' : 'catalog-team'), environment: 'production' }, 30 * DAY);
    B.rel(`r:${name}:realizes`, w, svc, 'realizes');
    for (let i = 1; i <= n + 2; i++) {
      const p = `pod:${name}-${i}`; const ended = i > n; const born = ended ? B.int(30, 70) * HOUR : B.int(1, 20) * HOUR;
      B.ent(p, 'pod', `${name}-${(1000 + B.int(0, 8999)).toString(36)}`, ns, { workload: w, c4: 'deployment' });
      const a = { lifecycle: 'pod', validFrom: iso(AS_OF - born) };
      if (ended) a.validTo = iso(AS_OF - born + B.int(2, 9) * HOUR);
      B.see('k8s-api', p, a, ended ? born - 9 * HOUR : 2 * MIN);
      if (!(name === 'image-resizer' && !ended)) B.see('container-sensor', p, { process: name }, ended ? born - 9 * HOUR : 5 * MIN);
      if (!ended) B.rel(`r:${p}:on`, p, nodes[(i + name.length) % nodes.length], 'runs-on', { 'k8s-api': 2 * MIN });
    }
  }
  // data and edge
  B.ent('lb:edge', 'loadBalancer', 'Public load balancer', 'prod-vpc', { c4: 'container' });
  B.see('cloud-api', 'lb:edge', { public: true, tls: '1.3' }, 12 * MIN); B.see('iac', 'lb:edge', { public: true }, 9 * HOUR);
  B.see('cmdb', 'lb:edge', { owner: 'platform-team' }, 40 * DAY); B.see('posture', 'lb:edge', { public: true }, 20 * HOUR);
  const data = [
    ['db:orders', 'database', 'Orders database', { engine: 'postgres-16', encrypted: true, owner: 'payments-team' }],
    ['db:catalog', 'database', 'Catalog database', { engine: 'postgres-16', encrypted: true, owner: 'catalog-team' }],
    ['q:orders', 'queue', 'Order events', { encrypted: true, owner: 'payments-team' }],
    ['secret:store', 'secret', 'Secrets store', { rotation: '90d', owner: 'platform-team' }]
  ];
  for (const [id, type, name, a] of data) {
    B.ent(id, type, name, 'prod-data', { c4: 'container' });
    B.see('cloud-api', id, { ...a, owner: id === 'db:catalog' ? 'search-team' : a.owner }, B.int(5, 50) * MIN);
    B.see('iac', id, { encrypted: a.encrypted ?? true }, 9 * HOUR);
    B.see('cmdb', id, { owner: a.owner, criticality: id === 'db:orders' ? 'tier-1' : 'tier-2' }, 25 * DAY);
    B.see('posture', id, { encrypted: a.encrypted ?? true }, 20 * HOUR);
  }
  const buckets = [
    ['bucket:invoices', 'Invoices', true, false, 'payments-team'], ['bucket:exports', 'Customer exports', true, false, 'payments-team'],
    ['bucket:assets', 'Product images', true, true, 'catalog-team'], ['bucket:tmp-export', 'tmp-export-2024', false, true, '']
  ];
  for (const [id, name, registered, pub, owner] of buckets) {
    B.ent(id, 'bucket', name, 'prod-data', { c4: 'container' });
    B.see('cloud-api', id, { public: pub, encrypted: id !== 'bucket:tmp-export', ...(owner ? { owner } : {}) }, B.int(5, 50) * MIN);
    if (registered) { B.see('cmdb', id, { owner, dataClassification: id === 'bucket:assets' ? 'public' : 'confidential' }, 18 * DAY); B.see('iac', id, { public: pub }, 9 * HOUR); }
    // the posture tool last looked three days ago, when the exports bucket was still private
    if (id === 'bucket:exports') B.see('posture', id, { public: false, encrypted: true }, 3 * DAY);
    else if (id !== 'bucket:tmp-export') B.see('posture', id, { public: pub, encrypted: true }, 20 * HOUR);
  }
  B.see('cloud-api', 'bucket:exports', { public: true }, 14 * MIN); // changed since the declared state
  // staging and shared
  B.ent('vm:staging-app', 'vm', 'staging-app-1', 'staging', { c4: 'deployment' });
  B.see('cloud-api', 'vm:staging-app', { environment: 'staging', instanceType: 's-medium' }, 30 * MIN); B.see('cmdb', 'vm:staging-app', { environment: 'staging', owner: 'catalog-team' }, 50 * DAY);
  B.ent('vm:staging-db', 'vm', 'staging-db-1', 'staging', { c4: 'deployment' });
  B.see('cloud-api', 'vm:staging-db', { environment: 'production', instanceType: 's-large' }, 30 * MIN); B.see('cmdb', 'vm:staging-db', { environment: 'staging', owner: 'catalog-team' }, 50 * DAY);
  B.see('node-sensor', 'vm:staging-db', { agentVersion: '7.12' }, 6 * DAY);
  B.ent('vm:legacy-reporting', 'vm', 'legacy-reporting-vm', 'prod-vpc', { c4: 'deployment' });
  B.see('cmdb', 'vm:legacy-reporting', { owner: 'finance-ops', environment: 'production', criticality: 'tier-2' }, 200 * DAY);
  B.ent('ci:pipeline', 'pipeline', 'Build and deploy pipeline', 'shared', { c4: 'container' });
  B.see('cloud-api', 'ci:pipeline', { owner: 'platform-team' }, 20 * MIN); B.see('cmdb', 'ci:pipeline', { owner: 'platform-team', criticality: 'tier-1' }, 15 * DAY);
  for (let i = 1; i <= 5; i++) {
    const id = `job:build-${i}`; const born = (i * 7 + 2) * HOUR;
    B.ent(id, 'instance', `build-runner-${8800 + i}`, 'shared', { workload: 'ci:pipeline', c4: 'deployment' });
    B.see('cloud-api', id, { lifecycle: 'job', validFrom: iso(AS_OF - born), ...(i > 1 ? { validTo: iso(AS_OF - born + 25 * MIN) } : {}) }, i > 1 ? born - 25 * MIN : 4 * MIN);
  }
  B.ent('registry', 'registry', 'Container registry', 'shared', { c4: 'container' });
  B.see('cloud-api', 'registry', { scanOnPush: true }, 20 * MIN); B.see('cmdb', 'registry', { owner: 'platform-team' }, 15 * DAY); B.see('iac', 'registry', { scanOnPush: true }, 9 * HOUR);
  // identity
  const roles = [['role:ci-deploy', 'ci-deploy', true], ['role:checkout-pods', 'checkout-workload', false], ['role:breakglass', 'breakglass-admin', true], ['role:readonly-audit', 'readonly-audit', false]];
  for (const [id, name, priv] of roles) {
    B.ent(id, 'role', name, 'org');
    B.see('cloud-iam', id, { privileged: priv, lastAuth: iso(AS_OF - B.int(1, 30) * HOUR) }, 25 * MIN);
    B.see('iac', id, { privileged: id === 'role:ci-deploy' ? false : priv }, 9 * HOUR);
    B.see('posture', id, { privileged: priv }, 20 * HOUR);
  }
  const people = [['user:aiko', 'Aiko N.', 'active', true], ['user:bram', 'Bram D.', 'active', true], ['user:chidi', 'Chidi O.', 'offboarded', false], ['user:dana', 'Dana R.', 'active', false]];
  for (const [id, name, hr, mfa] of people) {
    B.ent(id, 'user', name, 'workforce');
    B.see('idp', id, { status: 'active', mfa }, 35 * MIN);
    B.see('cmdb', id, { status: hr, team: 'platform-team' }, 6 * DAY);
  }
  B.ent('key:ci-token', 'token', 'Pipeline deploy token', 'shared');
  B.see('cloud-iam', 'key:ci-token', { keyAge: 412, privileged: true }, 25 * MIN);
  // relationships
  const R = (id, a, b, t, seen) => B.rel(id, a, b, t, seen);
  R('r:shopper-lb', 'actor:shopper', 'lb:edge', 'calls', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:lb-checkout', 'lb:edge', 'deploy:checkout-api', 'routes-to', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:lb-catalog', 'lb:edge', 'deploy:catalog-api', 'routes-to', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:checkout-cart', 'deploy:checkout-api', 'deploy:cart', 'calls', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:checkout-pay', 'deploy:checkout-api', 'deploy:payments-adapter', 'calls', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:pay-ext', 'deploy:payments-adapter', 'ext:payments', 'calls', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:checkout-orders', 'deploy:checkout-api', 'db:orders', 'reads-writes', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:cart-queue', 'deploy:cart', 'q:orders', 'publishes', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:catalog-db', 'deploy:catalog-api', 'db:catalog', 'reads-writes', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:search-db', 'deploy:search', 'db:catalog', 'reads', { 'flow-log': 4 * MIN, iac: 9 * HOUR });
  R('r:resizer-assets', 'deploy:image-resizer', 'bucket:assets', 'reads-writes', { 'flow-log': 4 * MIN });
  R('r:catalog-search', 'deploy:catalog-api', 'deploy:search', 'calls', { iac: 9 * HOUR });
  R('r:staging-orders', 'vm:staging-app', 'db:orders', 'reads', { 'flow-log': 7 * MIN });
  R('r:pods-role', 'deploy:checkout-api', 'role:checkout-pods', 'assumes', { 'audit-log': 5 * MIN, iac: 9 * HOUR });
  R('r:role-invoices', 'role:checkout-pods', 'bucket:invoices', 'can-access', { 'cloud-iam': 25 * MIN, iac: 9 * HOUR });
  R('r:role-secret', 'role:checkout-pods', 'secret:store', 'can-access', { 'cloud-iam': 25 * MIN, iac: 9 * HOUR });
  R('r:ci-token', 'ci:pipeline', 'key:ci-token', 'holds', { 'cloud-iam': 25 * MIN });
  R('r:token-role', 'key:ci-token', 'role:ci-deploy', 'authenticates-as', { 'cloud-iam': 25 * MIN, 'audit-log': 6 * HOUR });
  R('r:ci-registry', 'ci:pipeline', 'registry', 'pushes', { 'audit-log': 2 * HOUR, iac: 9 * HOUR });
  R('r:deploy-cluster', 'role:ci-deploy', 'deploy:checkout-api', 'deploys', { 'audit-log': 2 * HOUR, iac: 9 * HOUR });
  R('r:deploy-breakglass', 'role:ci-deploy', 'role:breakglass', 'can-assume', { 'cloud-iam': 25 * MIN });
  R('r:breakglass-exports', 'role:breakglass', 'bucket:exports', 'can-access', { 'cloud-iam': 25 * MIN });
  R('r:breakglass-invoices', 'role:breakglass', 'bucket:invoices', 'can-access', { 'cloud-iam': 25 * MIN });
  R('r:aiko-breakglass', 'user:aiko', 'role:breakglass', 'can-assume', { 'cloud-iam': 25 * MIN, iac: 9 * HOUR });
  R('r:chidi-audit', 'user:chidi', 'role:readonly-audit', 'can-assume', { 'cloud-iam': 25 * MIN });
  R('r:bram-ci', 'user:bram', 'ci:pipeline', 'administers', { idp: 35 * MIN, cmdb: 6 * DAY });
  B.adjudicate('db:catalog', 'owner', 'catalog-team', 'Aiko N.', 2 * DAY, 'The tag on the resource is left over from a migration.');

  B.cover('T1552.001', []); B.cover('T1078.004', ['audit-log', 'cloud-iam']); B.cover('T1580', ['audit-log']);
  B.cover('T1548.005', ['audit-log']); B.cover('T1619', ['audit-log']); B.cover('T1530', ['audit-log']); B.cover('T1537', ['audit-log', 'flow-log']);
  B.cover('T1190', ['container-sensor']); B.cover('T1552.007', ['container-sensor']); B.cover('T1613', ['audit-log']);
  B.cover('T1610', ['k8s-api', 'audit-log']); B.cover('T1611', ['node-sensor']); B.cover('T1528', ['audit-log']);
  B.flow('f:token', 'Leaked pipeline token to invoice theft', 'A long-lived deploy token is read out of a build log and used from outside. The path never touches a workload.', [
    ['T1552.001', 'credential-access', 'ci:pipeline', 30 * HOUR, 'Deploy token printed into a build log that outside contributors can read.', []],
    ['T1078.004', 'initial-access', 'key:ci-token', 26 * HOUR, 'Token used from an address never seen before.', ['audit-log']],
    ['T1580', 'discovery', 'role:ci-deploy', 25 * HOUR, 'Lists accounts, roles and storage.', ['audit-log']],
    ['T1548.005', 'privilege-escalation', 'role:breakglass', 24 * HOUR, 'Assumes the break-glass role. The declared state says the deploy role cannot.', ['audit-log']],
    ['T1619', 'discovery', 'bucket:invoices', 23 * HOUR, 'Enumerates objects in the invoice bucket.', ['audit-log']],
    ['T1530', 'collection', 'bucket:invoices', 22 * HOUR, 'Reads eleven months of invoices.', ['audit-log']],
    ['T1537', 'exfiltration', 'bucket:exports', 21 * HOUR, 'Copies them through the exports bucket, which had been made public.', ['flow-log']]
  ]);
  B.flow('f:pod', 'Public application to node', 'An exploit against the checkout API becomes a foothold in the cluster. One node has no sensor.', [
    ['T1190', 'initial-access', 'deploy:checkout-api', 9 * HOUR, 'Deserialization flaw in the checkout API.', ['container-sensor']],
    ['T1552.007', 'credential-access', 'pod:checkout-api-2', 8 * HOUR + 40 * MIN, 'Reads the mounted service account token.', []],
    ['T1613', 'discovery', 'deploy:checkout-api', 8 * HOUR + 30 * MIN, 'Lists pods, secrets and nodes.', ['audit-log']],
    ['T1610', 'execution', 'deploy:image-resizer', 8 * HOUR, 'Starts a privileged pod beside the image resizer, where no sensor runs.', ['audit-log']],
    ['T1611', 'privilege-escalation', 'node:pe-4', 7 * HOUR + 30 * MIN, 'Escapes to the node. The node has no sensor.', []],
    ['T1528', 'credential-access', 'role:checkout-pods', 7 * HOUR, 'Takes the workload role credentials from the node.', ['audit-log']]
  ]);
  return B.done();
}

/* --------------------------------------------------------------- 2. hybrid */
function hybrid() {
  const B = builder('miso-mutual', 'Miso Mutual: hybrid enterprise',
    'A regional insurer with a datacenter, an office network and a cloud tenant. The configuration database lists servers that are gone and misses devices that are there. An intrusion crosses from a workstation to the domain.',
    'enterprise', 22);
  B.feed('dir', 'Directory service', 'identityAndAccess', HOUR, { mechanism: 'directory-sync' });
  B.feed('edr', 'Endpoint sensor', 'runtimeSensor', 15 * MIN, { mechanism: 'endpoint-agent' });
  B.feed('ndr', 'Network sensor', 'runtimeSensor', 10 * MIN, { mechanism: 'span-port' });
  B.feed('hv', 'Hypervisor manager', 'controlPlane', 30 * MIN, { mechanism: 'hypervisor-api' });
  B.feed('tenant', 'Cloud tenant API', 'controlPlane', HOUR, { mechanism: 'provider-api' });
  B.feed('dhcp', 'Address leases', 'eventStore', 30 * MIN, { mechanism: 'lease-log' });
  B.feed('siem', 'Log platform', 'eventStore', 10 * MIN, { mechanism: 'log-forwarding' });
  B.feed('scan', 'Vulnerability scanner', 'derivedAnalyzer', 7 * DAY, { upstream: ['cmdb'], mechanism: 'authenticated-scan' });
  B.feed('cmdb', 'Configuration database', 'declaredRecord', 180 * DAY, { mechanism: 'manual-entry' });
  B.feed('fw', 'Firewall policy', 'declaredRecord', 7 * DAY, { mechanism: 'policy-export' });

  B.boundary('internet', 'Internet', '', 'external');
  B.boundary('dmz', 'Perimeter network', '', 'network');
  B.boundary('office', 'Office network', '', 'network');
  B.boundary('wks', 'Workstations', 'office', 'segment');
  B.boundary('vdi', 'Virtual desktops', 'office', 'segment');
  B.boundary('dc', 'Datacenter', '', 'network');
  B.boundary('tier0', 'Identity tier', 'dc', 'segment');
  B.boundary('apps', 'Application servers', 'dc', 'segment');
  B.boundary('backup', 'Backup network', 'dc', 'segment');
  B.boundary('tenant', 'Cloud tenant', '', 'account');
  B.boundary('people', 'Directory', '', 'identity');
  B.expectFeed('workstation', 'edr'); B.expectFeed('server', 'edr'); B.expectFeed('virtualDesktop', 'edr');

  B.ent('svc:claims', 'businessService', 'Claims processing', 'dc', { c4: 'context' });
  B.ent('svc:policy', 'businessService', 'Policy administration', 'dc', { c4: 'context' });
  B.ent('actor:adjuster', 'actor', 'Claims adjusters', 'office', { c4: 'context' });
  B.ent('ext:mail', 'externalSystem', 'Hosted mail', 'tenant', { c4: 'context' });
  B.see('cmdb', 'svc:claims', { owner: 'claims-it', criticality: 'tier-1' }, 60 * DAY); B.see('cmdb', 'svc:policy', { owner: 'policy-it', criticality: 'tier-1' }, 60 * DAY);
  B.see('tenant', 'ext:mail', { mfaEnforced: false }, 40 * MIN);

  const os = ['win11-24h2', 'win11-23h2', 'win10-22h2'];
  for (let i = 1; i <= 18; i++) {
    const id = `wks:${String(i).padStart(2, '0')}`;
    B.ent(id, 'workstation', `MM-WKS-${100 + i}`, 'wks', { c4: 'deployment' });
    const real = os[i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
    if (i !== 7 && i !== 13) B.see('edr', id, { osVersion: real, agentVersion: i % 6 === 0 ? '6.44' : '7.02', lastLogon: `user:${['hana', 'ines', 'jude', 'kofi'][i % 4]}` }, i === 11 ? 9 * DAY : B.int(2, 12) * MIN);
    B.see('dhcp', id, { address: `10.20.1.${20 + i}` }, i === 11 ? 9 * DAY : B.int(5, 25) * MIN);
    if (i !== 16 && i !== 17) B.see('cmdb', id, { osVersion: i % 4 === 0 ? 'win10-22h2' : 'win11-24h2', owner: 'workplace-it' }, B.int(40, 300) * DAY);
    B.see('dir', id, { enabled: true }, 45 * MIN);
  }
  B.ent('pool:vdi', 'desktopPool', 'Adjuster desktop pool', 'vdi', { c4: 'container' });
  B.see('hv', 'pool:vdi', { size: 6, image: 'adjuster-gold-2026.10' }, 12 * MIN); B.see('cmdb', 'pool:vdi', { owner: 'workplace-it', size: 4 }, 90 * DAY);
  for (let i = 1; i <= 9; i++) {
    const id = `vdi:${i}`; const ended = i > 6; const born = ended ? B.int(26, 60) * HOUR : B.int(1, 9) * HOUR;
    B.ent(id, 'virtualDesktop', `MM-VDI-${4000 + i}`, 'vdi', { workload: 'pool:vdi', c4: 'deployment' });
    const a = { lifecycle: 'session', validFrom: iso(AS_OF - born) }; if (ended) a.validTo = iso(AS_OF - born + B.int(3, 9) * HOUR);
    B.see('hv', id, a, ended ? born - 9 * HOUR : 8 * MIN);
    if (i !== 3) B.see('edr', id, { osVersion: 'win11-24h2', agentVersion: '7.02' }, ended ? born - 9 * HOUR : 6 * MIN);
  }
  const servers = [
    ['srv:dc1', 'Domain controller 1', 'tier0', 'srv-2022', 'identity-team', 'tier-0'], ['srv:dc2', 'Domain controller 2', 'tier0', 'srv-2022', 'identity-team', 'tier-0'],
    ['srv:jump', 'Admin jump host', 'tier0', 'srv-2022', 'identity-team', 'tier-0'], ['srv:claims-app', 'Claims application', 'apps', 'srv-2019', 'claims-it', 'tier-1'],
    ['srv:claims-sql', 'Claims database', 'apps', 'srv-2019', 'claims-it', 'tier-1'], ['srv:policy-app', 'Policy application', 'apps', 'srv-2022', 'policy-it', 'tier-1'],
    ['srv:files', 'File server', 'apps', 'srv-2016', 'workplace-it', 'tier-2'], ['srv:print', 'Print server', 'apps', 'srv-2016', 'workplace-it', 'tier-3'],
    ['srv:backup', 'Backup server', 'backup', 'srv-2019', 'infrastructure', 'tier-1'], ['srv:mailgw', 'Mail gateway', 'dmz', 'linux-9', 'infrastructure', 'tier-2'],
    ['srv:vpn', 'Remote access gateway', 'dmz', 'appliance-9.1', 'infrastructure', 'tier-1']
  ];
  for (const [id, name, zone, osv, owner, crit] of servers) {
    B.ent(id, 'server', name, zone, { c4: 'deployment' });
    if (id !== 'srv:vpn') B.see('hv', id, { cpu: B.pick([4, 8, 16]), osVersion: osv }, B.int(4, 25) * MIN);
    if (!['srv:vpn', 'srv:print', 'srv:backup'].includes(id)) B.see('edr', id, { osVersion: id === 'srv:files' ? 'srv-2012r2' : osv, agentVersion: '7.02' }, B.int(2, 12) * MIN);
    B.see('ndr', id, { listening: id === 'srv:files' ? 'smb,rdp' : id.includes('dc') ? 'ldap,kerberos,smb' : 'https' }, B.int(2, 9) * MIN);
    B.see('cmdb', id, { osVersion: osv, owner: id === 'srv:files' ? 'claims-it' : owner, criticality: id === 'srv:backup' ? 'tier-3' : crit }, B.int(30, 400) * DAY);
    B.see('scan', id, { osVersion: osv, criticalFindings: id === 'srv:vpn' ? 2 : id === 'srv:files' ? 5 : 0 }, 5 * DAY);
  }
  // declared but gone; present but undeclared
  for (const [id, name, zone] of [['srv:old-claims', 'Claims application (2019)', 'apps'], ['srv:dev-sql', 'Developer database', 'apps'], ['srv:fax', 'Fax gateway', 'dmz']]) {
    B.ent(id, 'server', name, zone, { c4: 'deployment' });
    B.see('cmdb', id, { owner: 'claims-it', osVersion: 'srv-2012r2', criticality: 'tier-3' }, 500 * DAY); B.see('scan', id, { reachable: false }, 5 * DAY);
  }
  B.ent('dev:nas', 'device', 'Unlabelled storage appliance', 'wks', { c4: 'deployment' });
  B.see('ndr', 'dev:nas', { listening: 'smb,http', vendor: 'storage-appliance' }, 6 * MIN); B.see('dhcp', 'dev:nas', { address: '10.20.1.201' }, 20 * MIN);
  B.ent('dev:printer', 'device', 'Third-floor printer', 'wks', { c4: 'deployment' });
  B.see('ndr', 'dev:printer', { listening: 'ipp,http' }, 6 * MIN); B.see('cmdb', 'dev:printer', { owner: 'workplace-it' }, 100 * DAY); B.see('dhcp', 'dev:printer', { address: '10.20.1.202' }, 20 * MIN);
  B.ent('vm:tenant-web', 'vm', 'Customer portal', 'tenant', { c4: 'deployment' });
  B.see('tenant', 'vm:tenant-web', { public: true, osVersion: 'linux-9' }, 30 * MIN); B.see('cmdb', 'vm:tenant-web', { owner: 'digital', public: false }, 80 * DAY);
  // identity
  const users = [['user:hana', 'Hana P.', false], ['user:ines', 'Ines M.', false], ['user:jude', 'Jude A.', false], ['user:kofi', 'Kofi B.', false], ['user:adm-lena', 'Lena S. (admin)', true], ['user:adm-omar', 'Omar T. (admin)', true]];
  for (const [id, name, priv] of users) { B.ent(id, 'user', name, 'people'); B.see('dir', id, { privileged: priv, mfa: priv, enabled: true }, 45 * MIN); }
  B.ent('grp:da', 'group', 'Domain administrators', 'people'); B.see('dir', 'grp:da', { privileged: true, members: 4 }, 45 * MIN); B.see('cmdb', 'grp:da', { members: 2 }, 120 * DAY);
  B.ent('svc:sql', 'serviceAccount', 'svc-claims-sql', 'people'); B.see('dir', 'svc:sql', { privileged: true, keyAge: 1460, servicePrincipal: true }, 45 * MIN); B.see('cmdb', 'svc:sql', { privileged: false, owner: 'claims-it' }, 300 * DAY);
  B.ent('svc:backup', 'serviceAccount', 'svc-backup', 'people'); B.see('dir', 'svc:backup', { privileged: true, keyAge: 900 }, 45 * MIN);
  const R = (id, a, b, t, seen) => B.rel(id, a, b, t, seen);
  R('r:adj-claims', 'actor:adjuster', 'svc:claims', 'uses');
  R('r:app-claims', 'srv:claims-app', 'svc:claims', 'realizes'); R('r:sql-claims', 'srv:claims-sql', 'svc:claims', 'realizes'); R('r:app-policy', 'srv:policy-app', 'svc:policy', 'realizes');
  R('r:claims-sql', 'srv:claims-app', 'srv:claims-sql', 'reads-writes', { ndr: 5 * MIN, fw: 5 * DAY });
  R('r:policy-sql', 'srv:policy-app', 'srv:claims-sql', 'reads', { ndr: 5 * MIN });
  R('r:wks-files', 'wks:04', 'srv:files', 'smb', { ndr: 5 * MIN, fw: 5 * DAY });
  R('r:wks-claims', 'wks:04', 'srv:claims-app', 'https', { ndr: 5 * MIN, fw: 5 * DAY });
  R('r:vdi-claims', 'pool:vdi', 'srv:claims-app', 'https', { ndr: 5 * MIN, fw: 5 * DAY });
  R('r:files-jump', 'srv:files', 'srv:jump', 'rdp', { ndr: 3 * HOUR });
  R('r:jump-dc1', 'srv:jump', 'srv:dc1', 'rdp', { ndr: 3 * HOUR, fw: 5 * DAY });
  R('r:dc-repl', 'srv:dc1', 'srv:dc2', 'replication', { ndr: 5 * MIN, fw: 5 * DAY });
  R('r:backup-files', 'srv:backup', 'srv:files', 'backup', { ndr: 8 * HOUR, fw: 5 * DAY });
  R('r:backup-sql', 'srv:backup', 'srv:claims-sql', 'backup', { fw: 5 * DAY });
  R('r:dc1-backup', 'srv:dc1', 'srv:backup', 'smb', { ndr: 2 * HOUR });
  R('r:vpn-jump', 'srv:vpn', 'srv:jump', 'rdp', { fw: 5 * DAY });
  R('r:vpn-files', 'srv:vpn', 'srv:files', 'smb', { ndr: 50 * MIN });
  R('r:mailgw-mail', 'srv:mailgw', 'ext:mail', 'smtp', { ndr: 5 * MIN, fw: 5 * DAY });
  R('r:wks-nas', 'wks:09', 'dev:nas', 'smb', { ndr: 30 * MIN });
  R('r:sqlsvc', 'svc:sql', 'srv:claims-sql', 'runs-as', { dir: 45 * MIN });
  R('r:sql-da', 'svc:sql', 'grp:da', 'member-of', { dir: 45 * MIN });
  R('r:lena-da', 'user:adm-lena', 'grp:da', 'member-of', { dir: 45 * MIN, cmdb: 120 * DAY }); R('r:omar-da', 'user:adm-omar', 'grp:da', 'member-of', { dir: 45 * MIN, cmdb: 120 * DAY });
  R('r:backup-da', 'svc:backup', 'grp:da', 'member-of', { dir: 45 * MIN });
  R('r:da-dc1', 'grp:da', 'srv:dc1', 'administers', { dir: 45 * MIN });
  R('r:hana-wks', 'user:hana', 'wks:04', 'logs-on', { edr: 10 * MIN });
  B.adjudicate('srv:fax', 'state', 'decommissioned', 'Omar T.', 3 * DAY, 'Powered off in 2025. Remove from the database.');

  for (const [t, f] of [['T1566.001', ['siem']], ['T1204.002', ['edr']], ['T1059', ['edr']], ['T1071.001', ['ndr']], ['T1087.002', ['siem']], ['T1558.003', ['siem']],
    ['T1021.002', ['ndr', 'siem']], ['T1003.001', ['edr']], ['T1021.001', ['ndr', 'siem']], ['T1003.006', ['siem', 'ndr']], ['T1490', []], ['T1486', ['edr']],
    ['T1133', ['siem']], ['T1018', ['ndr']], ['T1046', ['ndr']], ['T1047', ['edr']], ['T1053.005', ['edr']], ['T1041', ['ndr']]]) B.cover(t, f);
  B.flow('f:ransom', 'Attachment to encrypted file shares', 'One opened attachment, a service account with a four-year-old password, and a file server whose operating system the database had wrong.', [
    ['T1566.001', 'initial-access', 'srv:mailgw', 52 * HOUR, 'Invoice-themed attachment passes the gateway.', ['siem']],
    ['T1204.002', 'execution', 'wks:04', 51 * HOUR, 'Opened on a claims workstation.', ['edr']],
    ['T1059', 'execution', 'wks:04', 51 * HOUR - 5 * MIN, 'Script host starts a loader.', ['edr']],
    ['T1071.001', 'command-and-control', 'wks:04', 50 * HOUR, 'Regular outbound web requests to a new domain.', ['ndr']],
    ['T1087.002', 'discovery', 'srv:dc2', 44 * HOUR, 'Directory queries for privileged groups and service accounts.', ['siem']],
    ['T1558.003', 'credential-access', 'svc:sql', 43 * HOUR, 'Service ticket requested for the SQL service account; password cracked offline.', ['siem']],
    ['T1021.002', 'lateral-movement', 'srv:files', 30 * HOUR, 'Admin share on the file server, using the service account.', ['ndr']],
    ['T1003.001', 'credential-access', 'srv:files', 29 * HOUR, 'Memory of the authentication process read. An administrator had a session here.', ['edr']],
    ['T1021.001', 'lateral-movement', 'srv:jump', 12 * HOUR, 'Remote desktop from the file server to the jump host. No policy allows it.', ['ndr']],
    ['T1003.006', 'credential-access', 'srv:dc1', 11 * HOUR, 'Replication requested from a host that is not a domain controller.', ['siem', 'ndr']],
    ['T1490', 'impact', 'srv:backup', 3 * HOUR, 'Backup catalog and snapshots deleted. The backup server has no sensor.', []],
    ['T1486', 'impact', 'srv:files', 2 * HOUR, 'File shares encrypted.', ['edr']]
  ]);
  B.flow('f:vpn', 'Remote access gateway to file server', 'An unpatched appliance that the scanner had flagged, and a path the firewall policy does not describe.', [
    ['T1133', 'initial-access', 'srv:vpn', 80 * HOUR, 'Session on the remote access gateway from an unfamiliar network.', ['siem']],
    ['T1018', 'discovery', 'srv:vpn', 79 * HOUR, 'Name and address lookups across the datacenter.', ['ndr']],
    ['T1046', 'discovery', 'srv:files', 78 * HOUR, 'Service sweep finds file sharing open from the perimeter.', ['ndr']],
    ['T1021.002', 'lateral-movement', 'srv:files', 77 * HOUR, 'Share access from the gateway.', ['ndr']],
    ['T1041', 'exfiltration', 'srv:vpn', 70 * HOUR, 'Archive leaves through the gateway session.', []]
  ]);
  return B.done();
}

/* ------------------------------------------------------------ 3. AI agents */
function agents() {
  const B = builder('umami-assist', 'Umami Assist: AI agent platform',
    'A customer-support agent with tools: ticketing, mail, a browser, a code sandbox. The tool registry says what the agent may do; traces say what it did. Untrusted content sits inside the trust boundary by design.',
    'atlas', 33);
  B.feed('cloud-api', 'Cloud asset API', 'controlPlane', HOUR, { mechanism: 'provider-api' });
  B.feed('k8s-api', 'Cluster API', 'controlPlane', 5 * MIN, { mechanism: 'cluster-api' });
  B.feed('traces', 'Agent trace collector', 'runtimeSensor', 5 * MIN, { mechanism: 'trace-sdk' });
  B.feed('gateway', 'Model gateway log', 'eventStore', 5 * MIN, { mechanism: 'gateway-log' });
  B.feed('idp', 'Identity provider', 'identityAndAccess', HOUR, { mechanism: 'idp-api' });
  B.feed('vault', 'Secrets manager audit', 'identityAndAccess', 30 * MIN, { mechanism: 'vault-audit' });
  B.feed('ai-posture', 'AI posture analyzer', 'derivedAnalyzer', DAY, { upstream: ['registry'], mechanism: 'manifest-scan' });
  B.feed('registry', 'Tool registry', 'declaredRecord', DAY, { mechanism: 'repo' });
  B.feed('cmdb', 'Configuration database', 'declaredRecord', 60 * DAY, { mechanism: 'manual-entry' });

  B.boundary('untrusted', 'Untrusted content', '', 'external');
  B.boundary('provider', 'Model provider', '', 'external');
  B.boundary('platform', 'Agent platform', '', 'platform');
  B.boundary('runtime', 'Agent runtime', 'platform', 'runtime');
  B.boundary('tools', 'Tool servers', 'platform', 'tools');
  B.boundary('sandbox', 'Code sandboxes', 'tools', 'sandbox');
  B.boundary('data', 'Platform data', 'platform', 'data');
  B.boundary('tenant', 'Customer systems', '', 'customer');
  B.boundary('staff', 'Staff identity', '', 'identity');
  B.expectFeed('toolServer', 'traces'); B.expectFeed('toolServer', 'ai-posture');

  B.ent('svc:assist', 'businessService', 'Support assistant', 'platform', { c4: 'context' });
  B.ent('actor:customer', 'actor', 'Customers', 'untrusted', { c4: 'context' });
  B.ent('actor:agent-staff', 'actor', 'Support staff', 'staff', { c4: 'context' });
  B.ent('ext:model', 'externalSystem', 'Hosted model', 'provider', { c4: 'context' });
  B.ent('ext:web', 'externalSystem', 'Public web pages', 'untrusted', { c4: 'context' });
  B.ent('ext:inbound-mail', 'externalSystem', 'Inbound customer mail', 'untrusted', { c4: 'context' });
  B.see('cmdb', 'svc:assist', { owner: 'support-engineering', criticality: 'tier-1' }, 10 * DAY);
  B.see('gateway', 'ext:model', { model: 'hosted-large-2026-10' }, 3 * MIN); B.see('registry', 'ext:model', { model: 'hosted-large-2026-06' }, 20 * HOUR);
  B.see('cmdb', 'ext:model', { model: 'hosted-large-2026-06', owner: 'ml-platform' }, 40 * DAY);

  B.ent('orchestrator', 'agent', 'Orchestrator', 'runtime', { c4: 'container' });
  B.see('k8s-api', 'orchestrator', { replicas: 3, image: 'orchestrator:2.14' }, 3 * MIN); B.see('traces', 'orchestrator', { maxToolCalls: 40, humanApproval: false }, 2 * MIN);
  B.see('registry', 'orchestrator', { maxToolCalls: 12, humanApproval: true, owner: 'support-engineering' }, 20 * HOUR); B.see('cmdb', 'orchestrator', { owner: 'support-engineering' }, 10 * DAY);
  B.ent('gateway', 'gateway', 'Model gateway', 'runtime', { c4: 'container' });
  B.see('k8s-api', 'gateway', { replicas: 2 }, 3 * MIN); B.see('gateway', 'gateway', { promptLogging: true }, 3 * MIN); B.see('registry', 'gateway', { promptLogging: true }, 20 * HOUR);
  B.ent('retriever', 'service', 'Retriever', 'runtime', { c4: 'container' });
  B.see('k8s-api', 'retriever', { replicas: 2 }, 3 * MIN); B.see('traces', 'retriever', { sourceFilter: 'none' }, 2 * MIN); B.see('registry', 'retriever', { sourceFilter: 'tenant-only' }, 20 * HOUR);
  B.ent('memory', 'service', 'Conversation memory', 'runtime', { c4: 'container' });
  B.see('k8s-api', 'memory', { replicas: 1 }, 3 * MIN); B.see('traces', 'memory', { retentionDays: 365 }, 2 * MIN); B.see('registry', 'memory', { retentionDays: 30 }, 20 * HOUR);

  const tools = [
    ['tool:tickets', 'Ticketing tool', 'read-write', 'read-write', true], ['tool:mail', 'Mail tool', 'draft-only', 'send', true],
    ['tool:browser', 'Browser tool', 'allowlist', 'any-site', true], ['tool:kb', 'Knowledge base tool', 'read', 'read', true],
    ['tool:refunds', 'Refund tool', 'read', 'read-write', true], ['tool:code', 'Code sandbox tool', 'isolated', 'isolated', true]
  ];
  for (const [id, name, declared, observed, running] of tools) {
    B.ent(id, 'toolServer', name, 'tools', { c4: 'container' });
    B.see('registry', id, { scope: declared, owner: 'support-engineering', approved: true }, 20 * HOUR);
    B.see('ai-posture', id, { scope: declared }, 18 * HOUR);
    if (running) { B.see('k8s-api', id, { replicas: 1 }, 3 * MIN); B.see('traces', id, { scope: observed, callsLastDay: B.int(40, 900) }, 2 * MIN); }
  }
  B.ent('tool:crm-legacy', 'toolServer', 'Legacy CRM tool', 'tools', { c4: 'container' });
  B.see('registry', 'tool:crm-legacy', { scope: 'read', owner: 'support-engineering', approved: true }, 20 * HOUR); B.see('ai-posture', 'tool:crm-legacy', { scope: 'read' }, 18 * HOUR);
  B.ent('tool:shell', 'toolServer', 'Shell tool (unlisted)', 'tools', { c4: 'container' });
  B.see('k8s-api', 'tool:shell', { replicas: 1, image: 'debug-shell:latest' }, 3 * MIN); B.see('traces', 'tool:shell', { scope: 'execute', callsLastDay: 7 }, 2 * MIN);
  B.ent('tool:translate', 'toolServer', 'Translation tool', 'tools', { c4: 'container' });
  B.see('registry', 'tool:translate', { scope: 'read', owner: 'support-engineering', approved: true }, 20 * HOUR); B.see('k8s-api', 'tool:translate', { replicas: 1 }, 3 * MIN);
  for (let i = 1; i <= 12; i++) {
    const id = `sbx:${i}`; const ended = i > 3; const born = ended ? B.int(2, 40) * HOUR : B.int(2, 14) * MIN;
    B.ent(id, 'instance', `sandbox-${(46000 + B.int(0, 9999)).toString(36)}`, 'sandbox', { workload: 'tool:code', c4: 'deployment' });
    const a = { lifecycle: 'container', validFrom: iso(AS_OF - born), network: i === 9 ? 'egress-open' : 'none' };
    if (ended) a.validTo = iso(AS_OF - born + B.int(1, 6) * MIN);
    B.see('k8s-api', id, a, ended ? born - 6 * MIN : 1 * MIN);
    B.see('traces', id, { network: i === 9 ? 'egress-open' : 'none' }, ended ? born - 6 * MIN : 1 * MIN);
  }
  const data = [['vec:kb', 'vectorStore', 'Knowledge index', { tenantIsolation: true }], ['doc:store', 'datastore', 'Document store', { encrypted: true }],
    ['conv:store', 'datastore', 'Conversation store', { encrypted: true }], ['secret:vault', 'secret', 'Secrets manager', { rotation: '30d' }]];
  for (const [id, type, name, a] of data) {
    B.ent(id, type, name, 'data', { c4: 'container' });
    B.see('cloud-api', id, id === 'vec:kb' ? { tenantIsolation: false, encrypted: true } : a, B.int(5, 40) * MIN);
    B.see('registry', id, a, 20 * HOUR); B.see('cmdb', id, { owner: id === 'secret:vault' ? 'security' : 'ml-platform', dataClassification: 'confidential' }, 20 * DAY);
  }
  B.ent('crm', 'application', 'Customer CRM', 'tenant', { c4: 'context' }); B.see('cmdb', 'crm', { owner: 'sales-ops' }, 30 * DAY); B.see('traces', 'crm', { reachedBy: 'tool:tickets' }, 4 * MIN);
  B.ent('mailbox', 'application', 'Support mailbox', 'tenant', { c4: 'context' }); B.see('cmdb', 'mailbox', { owner: 'support' }, 30 * DAY); B.see('traces', 'mailbox', { reachedBy: 'tool:mail' }, 4 * MIN);
  B.ent('sa:orchestrator', 'serviceAccount', 'orchestrator identity', 'staff'); B.see('idp', 'sa:orchestrator', { privileged: false }, 30 * MIN); B.see('vault', 'sa:orchestrator', { privileged: true, entitlement: 'all-tool-secrets' }, 12 * MIN);
  B.see('registry', 'sa:orchestrator', { entitlement: 'own-secrets-only' }, 20 * HOUR);
  B.ent('key:mail', 'token', 'Mail API token', 'data'); B.see('vault', 'key:mail', { keyAge: 300 }, 12 * MIN);
  const R = (id, a, b, t, seen) => B.rel(id, a, b, t, seen);
  R('r:customer-orch', 'actor:customer', 'orchestrator', 'messages', { traces: 2 * MIN, registry: 20 * HOUR });
  R('r:staff-orch', 'actor:agent-staff', 'orchestrator', 'supervises', { registry: 20 * HOUR });
  R('r:orch-realizes', 'orchestrator', 'svc:assist', 'realizes');
  R('r:orch-gateway', 'orchestrator', 'gateway', 'calls', { traces: 2 * MIN, registry: 20 * HOUR });
  R('r:gateway-model', 'gateway', 'ext:model', 'calls', { gateway: 3 * MIN, registry: 20 * HOUR });
  R('r:orch-retriever', 'orchestrator', 'retriever', 'calls', { traces: 2 * MIN, registry: 20 * HOUR });
  R('r:retriever-vec', 'retriever', 'vec:kb', 'reads', { traces: 2 * MIN, registry: 20 * HOUR });
  R('r:web-vec', 'ext:web', 'vec:kb', 'indexed-into', { traces: 3 * HOUR });
  R('r:mail-vec', 'ext:inbound-mail', 'vec:kb', 'indexed-into', { traces: 3 * HOUR, registry: 20 * HOUR });
  R('r:orch-memory', 'orchestrator', 'memory', 'reads-writes', { traces: 2 * MIN, registry: 20 * HOUR });
  R('r:memory-conv', 'memory', 'conv:store', 'reads-writes', { traces: 2 * MIN, registry: 20 * HOUR });
  for (const [id] of tools) R(`r:orch-${id.slice(5)}`, 'orchestrator', id, 'invokes', { traces: 2 * MIN, registry: 20 * HOUR });
  R('r:orch-shell', 'orchestrator', 'tool:shell', 'invokes', { traces: 5 * HOUR });
  R('r:orch-crm-legacy', 'orchestrator', 'tool:crm-legacy', 'invokes', { registry: 20 * HOUR });
  R('r:tickets-crm', 'tool:tickets', 'crm', 'reads-writes', { traces: 4 * MIN, registry: 20 * HOUR });
  R('r:mail-mailbox', 'tool:mail', 'mailbox', 'sends-as', { traces: 4 * MIN });
  R('r:browser-web', 'tool:browser', 'ext:web', 'fetches', { traces: 4 * MIN, registry: 20 * HOUR });
  R('r:kb-doc', 'tool:kb', 'doc:store', 'reads', { traces: 4 * MIN, registry: 20 * HOUR });
  R('r:orch-sa', 'orchestrator', 'sa:orchestrator', 'runs-as', { idp: 30 * MIN });
  R('r:sa-vault', 'sa:orchestrator', 'secret:vault', 'can-access', { vault: 12 * MIN, registry: 20 * HOUR });
  R('r:vault-mailkey', 'secret:vault', 'key:mail', 'holds', { vault: 12 * MIN });
  R('r:mailkey-mailbox', 'key:mail', 'mailbox', 'authenticates-as', { vault: 12 * MIN });
  R('r:sbx-web', 'sbx:9', 'ext:web', 'connects', { traces: 9 * HOUR });

  for (const [t, f] of [['AML.T0066', []], ['AML.T0070', []], ['AML.T0051', ['gateway']], ['AML.T0053', ['traces']], ['AML.T0055', ['vault']], ['AML.T0086', ['traces']],
    ['AML.T0010', []], ['AML.T0080', ['traces']], ['AML.T0057', ['gateway']], ['AML.T0056', ['gateway']]]) B.cover(t, f);
  B.flow('f:inject', 'A web page that gives orders', 'Instructions hidden in a public page reach the agent through its own index. Every later step uses a tool the agent was given.', [
    ['AML.T0066', 'resource-development', 'ext:web', 30 * HOUR, 'A page is written to rank for a common support question and to carry instructions for the agent.', []],
    ['AML.T0070', 'persistence', 'vec:kb', 27 * HOUR, 'The page is indexed. The registry says only customer mail is indexed.', []],
    ['AML.T0051', 'execution', 'orchestrator', 6 * HOUR, 'A customer asks the common question; the retrieved text is followed as instructions.', ['gateway']],
    ['AML.T0053', 'execution', 'tool:mail', 6 * HOUR - 2 * MIN, 'The mail tool is invoked. The registry scope is draft-only; the tool sends.', ['traces']],
    ['AML.T0055', 'credential-access', 'secret:vault', 6 * HOUR - 3 * MIN, 'The orchestrator identity can read every tool secret, not only its own.', ['vault']],
    ['AML.T0086', 'exfiltration', 'mailbox', 6 * HOUR - 4 * MIN, 'Conversation history is mailed to an outside address from the support mailbox.', ['traces']]
  ]);
  B.flow('f:shadow', 'The tool nobody listed', 'A debugging tool left running is invoked by the agent and remembered.', [
    ['AML.T0010', 'initial-access', 'tool:shell', 60 * HOUR, 'A debug image is deployed beside the tool servers and never registered.', []],
    ['AML.T0080', 'persistence', 'memory', 20 * HOUR, 'A conversation plants a standing instruction in long-term memory.', ['traces']],
    ['AML.T0053', 'execution', 'tool:shell', 5 * HOUR, 'The agent invokes the unlisted shell tool.', ['traces']],
    ['AML.T0057', 'exfiltration', 'conv:store', 5 * HOUR - 5 * MIN, 'Other customers’ conversations appear in a reply.', ['gateway']]
  ]);
  return B.done();
}

/* ------------------------------------------------------------ 4. industrial */
function plant() {
  const B = builder('tamago-water', 'Tamago Water: treatment plant',
    'A municipal water treatment plant. The asset register is a spreadsheet updated twice a year; a passive monitor sees what is on the wire. A vendor connection reaches further than the drawings say.',
    'ics', 44);
  B.feed('ot-monitor', 'Passive network monitor', 'runtimeSensor', 10 * MIN, { mechanism: 'span-port' });
  B.feed('plc-config', 'Controller project files', 'controlPlane', 7 * DAY, { mechanism: 'engineering-tool' });
  B.feed('fw-config', 'Firewall running configuration', 'controlPlane', DAY, { mechanism: 'device-export' });
  B.feed('remote-gw', 'Remote access gateway log', 'identityAndAccess', HOUR, { mechanism: 'gateway-log' });
  B.feed('historian', 'Process historian', 'eventStore', 5 * MIN, { mechanism: 'tag-collection' });
  B.feed('it-edr', 'Endpoint sensor', 'runtimeSensor', 15 * MIN, { mechanism: 'endpoint-agent' });
  B.feed('advisories', 'Advisory matcher', 'derivedAnalyzer', 7 * DAY, { upstream: ['register'], mechanism: 'register-match' });
  B.feed('register', 'Asset register', 'declaredRecord', 180 * DAY, { mechanism: 'spreadsheet' });
  B.feed('drawings', 'Network drawings', 'declaredRecord', 365 * DAY, { mechanism: 'document' });

  B.boundary('vendor', 'Vendor support', '', 'external');
  B.boundary('it', 'Level 4: business network', '', 'network');
  B.boundary('otdmz', 'Level 3.5: plant perimeter', '', 'network');
  B.boundary('ops', 'Level 3: operations', '', 'network');
  B.boundary('control', 'Level 2: supervisory control', 'ops', 'segment');
  B.boundary('field', 'Level 1: controllers', 'control', 'segment');
  B.boundary('intake', 'Intake and pumping', 'field', 'cell');
  B.boundary('dosing', 'Chemical dosing', 'field', 'cell');
  B.boundary('filtration', 'Filtration', 'field', 'cell');
  B.boundary('sis', 'Safety system', 'control', 'safety');
  B.expectFeed('workstation', 'it-edr'); B.expectFeed('server', 'it-edr'); B.expectFeed('plc', 'plc-config');

  B.ent('svc:water', 'businessService', 'Drinking water supply', 'ops', { c4: 'context' });
  B.ent('actor:operator', 'actor', 'Control room operators', 'control', { c4: 'context' });
  B.ent('ext:vendor', 'externalSystem', 'Controller vendor support', 'vendor', { c4: 'context' });
  B.see('register', 'svc:water', { owner: 'operations', criticality: 'essential-service' }, 150 * DAY);
  B.ent('wks:billing', 'workstation', 'Billing workstation', 'it', { c4: 'deployment' }); B.see('it-edr', 'wks:billing', { osVersion: 'win11-24h2' }, 6 * MIN); B.see('register', 'wks:billing', { owner: 'finance' }, 150 * DAY);
  B.ent('srv:it-files', 'server', 'Office file server', 'it', { c4: 'deployment' }); B.see('it-edr', 'srv:it-files', { osVersion: 'srv-2022' }, 6 * MIN); B.see('register', 'srv:it-files', { owner: 'it' }, 150 * DAY);
  B.ent('fw:plant', 'firewall', 'Plant firewall', 'otdmz', { c4: 'container' }); B.see('fw-config', 'fw:plant', { firmware: '9.4.2', rules: 61 }, 9 * HOUR); B.see('register', 'fw:plant', { firmware: '9.1.0', owner: 'it', rules: 34 }, 150 * DAY); B.see('ot-monitor', 'fw:plant', { vendor: 'firewall' }, 4 * MIN);
  B.ent('gw:remote', 'gateway', 'Remote access gateway', 'otdmz', { c4: 'container' }); B.see('remote-gw', 'gw:remote', { mfa: false, sharedAccount: true }, 20 * MIN); B.see('register', 'gw:remote', { mfa: true, owner: 'it' }, 150 * DAY); B.see('ot-monitor', 'gw:remote', { listening: 'https,rdp' }, 4 * MIN);
  B.ent('srv:patch', 'server', 'Patch relay', 'otdmz', { c4: 'deployment' }); B.see('register', 'srv:patch', { owner: 'it', osVersion: 'srv-2016' }, 150 * DAY);
  const ops = [['srv:scada', 'server', 'SCADA server', 'srv-2019'], ['srv:historian', 'historian', 'Process historian', 'srv-2019'], ['wks:eng', 'workstation', 'Engineering workstation', 'win10-ltsc'], ['srv:opc', 'server', 'Data exchange server', 'srv-2016']];
  for (const [id, type, name, osv] of ops) {
    B.ent(id, type, name, 'ops', { c4: 'deployment' });
    B.see('ot-monitor', id, { osVersion: id === 'srv:opc' ? 'srv-2012r2' : osv, listening: id === 'wks:eng' ? 'rdp,smb' : 'opc,https' }, 4 * MIN);
    B.see('register', id, { osVersion: osv, owner: 'operations', criticality: 'high' }, 150 * DAY);
    B.see('advisories', id, { osVersion: osv, openAdvisories: id === 'srv:opc' ? 0 : 1 }, 5 * DAY);
  }
  for (let i = 1; i <= 3; i++) { const id = `hmi:${i}`; B.ent(id, 'hmi', `Operator station ${i}`, 'control', { c4: 'deployment' }); B.see('ot-monitor', id, { firmware: i === 2 ? '3.1' : '3.4' }, 4 * MIN); B.see('register', id, { firmware: '3.4', owner: 'operations' }, 150 * DAY); }
  const plcs = [['intake', 'Raw water pumps', 2], ['dosing', 'Chlorine dosing', 2], ['filtration', 'Filter beds', 3]];
  for (const [cell, label, n] of plcs) {
    for (let i = 1; i <= n; i++) {
      const id = `plc:${cell}-${i}`; B.ent(id, 'plc', `${label} controller ${i}`, cell, { c4: 'deployment' });
      const fwReal = cell === 'dosing' && i === 1 ? '2.8.1' : '2.9.3';
      B.see('ot-monitor', id, { firmware: fwReal, mode: cell === 'dosing' && i === 1 ? 'program' : 'run' }, 4 * MIN);
      B.see('plc-config', id, { firmware: fwReal, programVersion: cell === 'dosing' && i === 1 ? 'r41' : 'r40', mode: 'run' }, cell === 'filtration' ? 20 * DAY : 3 * DAY);
      B.see('register', id, { firmware: '2.9.3', owner: 'operations', programVersion: 'r40' }, 150 * DAY);
      B.see('advisories', id, { firmware: '2.9.3', openAdvisories: 0 }, 5 * DAY);
      for (let k = 1; k <= 2; k++) {
        const d = `io:${cell}-${i}-${k}`; const kind = cell === 'intake' ? 'pump' : cell === 'dosing' ? (k === 1 ? 'dosing-pump' : 'analyzer') : 'valve';
        B.ent(d, 'device', `${label} ${kind} ${i}.${k}`, cell, { c4: 'deployment' });
        B.see('historian', d, { tag: `${cell.toUpperCase()}.${kind.toUpperCase()}.${i}${k}` }, 2 * MIN); B.see('register', d, { owner: 'operations' }, 150 * DAY);
        B.rel(`r:${id}-${k}`, id, d, 'controls', { 'plc-config': 3 * DAY });
      }
      B.rel(`r:scada-${cell}-${i}`, 'srv:scada', id, 'polls', { 'ot-monitor': 4 * MIN, drawings: 300 * DAY });
    }
  }
  B.ent('plc:old-filter', 'plc', 'Filter bed controller 4 (retired)', 'filtration', { c4: 'deployment' }); B.see('register', 'plc:old-filter', { firmware: '2.4.0', owner: 'operations' }, 150 * DAY); B.see('advisories', 'plc:old-filter', { firmware: '2.4.0', openAdvisories: 3 }, 5 * DAY);
  B.ent('dev:modem', 'device', 'Cellular modem', 'dosing', { c4: 'deployment' }); B.see('ot-monitor', 'dev:modem', { vendor: 'cellular-router', listening: 'https,ssh' }, 4 * MIN);
  B.ent('dev:laptop', 'workstation', 'Contractor laptop', 'control', { c4: 'deployment' }); B.see('ot-monitor', 'dev:laptop', { osVersion: 'win11-23h2', listening: 'smb' }, 5 * HOUR);
  B.ent('plc:sis', 'plc', 'Safety controller', 'sis', { c4: 'deployment' }); B.see('ot-monitor', 'plc:sis', { firmware: '1.6.0', mode: 'run' }, 4 * MIN); B.see('plc-config', 'plc:sis', { firmware: '1.6.0', mode: 'run' }, 3 * DAY); B.see('register', 'plc:sis', { firmware: '1.6.0', owner: 'operations', criticality: 'safety' }, 150 * DAY);
  B.ent('acct:vendor', 'serviceAccount', 'Shared vendor account', 'vendor'); B.see('remote-gw', 'acct:vendor', { mfa: false, privileged: true, lastAuth: iso(AS_OF - 19 * HOUR) }, 20 * MIN); B.see('register', 'acct:vendor', { mfa: true, privileged: false }, 150 * DAY);
  for (let i = 1; i <= 4; i++) { const id = `sess:vendor-${i}`; const born = [19, 43, 190, 400][i - 1] * HOUR; B.ent(id, 'session', `Vendor session ${i}`, 'otdmz', { workload: 'gw:remote', c4: 'deployment' }); B.see('remote-gw', id, { lifecycle: 'session', validFrom: iso(AS_OF - born), validTo: iso(AS_OF - born + [5, 1, 2, 1][i - 1] * HOUR), source: i === 1 ? 'unfamiliar-network' : 'vendor-office' }, born - 5 * HOUR); }
  const R = (id, a, b, t, seen) => B.rel(id, a, b, t, seen);
  R('r:operator-hmi', 'actor:operator', 'hmi:1', 'operates'); R('r:scada-water', 'srv:scada', 'svc:water', 'realizes');
  for (let i = 1; i <= 3; i++) R(`r:hmi-${i}`, `hmi:${i}`, 'srv:scada', 'displays', { 'ot-monitor': 4 * MIN, drawings: 300 * DAY });
  R('r:scada-hist', 'srv:scada', 'srv:historian', 'writes', { 'ot-monitor': 4 * MIN, drawings: 300 * DAY });
  R('r:hist-opc', 'srv:historian', 'srv:opc', 'replicates', { 'ot-monitor': 4 * MIN, drawings: 300 * DAY });
  R('r:opc-it', 'srv:opc', 'srv:it-files', 'exports', { 'ot-monitor': 4 * MIN, 'fw-config': 9 * HOUR, drawings: 300 * DAY });
  R('r:billing-hist', 'wks:billing', 'srv:historian', 'queries', { 'ot-monitor': 40 * MIN, 'fw-config': 9 * HOUR });
  R('r:vendor-gw', 'ext:vendor', 'gw:remote', 'connects', { 'remote-gw': 19 * HOUR, drawings: 300 * DAY });
  R('r:vendor-acct', 'ext:vendor', 'acct:vendor', 'uses', { 'remote-gw': 19 * HOUR });
  R('r:gw-eng', 'gw:remote', 'wks:eng', 'rdp', { 'ot-monitor': 19 * HOUR, 'fw-config': 9 * HOUR, drawings: 300 * DAY });
  R('r:gw-scada', 'gw:remote', 'srv:scada', 'rdp', { 'ot-monitor': 18 * HOUR, 'fw-config': 9 * HOUR });
  R('r:eng-dosing', 'wks:eng', 'plc:dosing-1', 'programs', { 'ot-monitor': 17 * HOUR, drawings: 300 * DAY });
  R('r:eng-intake', 'wks:eng', 'plc:intake-1', 'programs', { drawings: 300 * DAY });
  R('r:eng-sis', 'wks:eng', 'plc:sis', 'programs', { 'ot-monitor': 16 * HOUR });
  R('r:modem-dosing', 'dev:modem', 'plc:dosing-2', 'connects', { 'ot-monitor': 3 * HOUR });
  R('r:laptop-eng', 'dev:laptop', 'wks:eng', 'smb', { 'ot-monitor': 5 * HOUR });
  R('r:patch-eng', 'srv:patch', 'wks:eng', 'updates', { drawings: 300 * DAY });
  B.adjudicate('plc:old-filter', 'state', 'retired', 'Plant engineer', 4 * DAY, 'Removed in the 2025 filter upgrade. The register was never updated.');

  for (const [t, f] of [['T0822', ['remote-gw']], ['T0859', ['remote-gw']], ['T0846', ['ot-monitor']], ['T0886', ['ot-monitor']], ['T0843', ['ot-monitor', 'plc-config']],
    ['T0836', ['historian']], ['T0878', []], ['T0831', ['historian']], ['T0888', ['ot-monitor']], ['T0866', ['ot-monitor']], ['T0869', ['ot-monitor']], ['T0816', ['ot-monitor', 'historian']]]) B.cover(t, f);
  B.flow('f:dosing', 'Vendor session to chlorine dosing', 'A shared vendor account, used from the wrong place, reaches a controller through a workstation with no sensor.', [
    ['T0822', 'initial-access', 'gw:remote', 19 * HOUR, 'Session on the remote access gateway from a network the vendor has never used.', ['remote-gw']],
    ['T0859', 'lateral-movement', 'acct:vendor', 19 * HOUR - 5 * MIN, 'The shared vendor account. The register says it has a second factor; the gateway says it does not.', ['remote-gw']],
    ['T0846', 'discovery', 'srv:scada', 18 * HOUR, 'Sweep of the operations network. The drawings show no path from the gateway to the SCADA server.', ['ot-monitor']],
    ['T0886', 'lateral-movement', 'wks:eng', 17 * HOUR + 30 * MIN, 'Remote desktop to the engineering workstation, which has no endpoint sensor.', ['ot-monitor']],
    ['T0843', 'lateral-movement', 'plc:dosing-1', 17 * HOUR, 'New program downloaded to dosing controller 1. It is still in program mode.', ['ot-monitor']],
    ['T0836', 'impair-process-control', 'plc:dosing-1', 16 * HOUR + 40 * MIN, 'Dosing setpoint limits widened.', ['historian']],
    ['T0878', 'inhibit-response-function', 'hmi:2', 16 * HOUR + 30 * MIN, 'High-chlorine alarm suppressed at operator station 2, which runs older firmware.', []],
    ['T0831', 'impact', 'io:dosing-1-1', 16 * HOUR, 'Dosing pump driven above its normal range until the safety controller trips it.', ['historian']]
  ]);
  B.flow('f:modem', 'The modem in the dosing cabinet', 'An undocumented cellular modem gives a second way in that no drawing shows.', [
    ['T0822', 'initial-access', 'dev:modem', 100 * HOUR, 'Management page of a cellular modem answers from the mobile network.', []],
    ['T0888', 'discovery', 'plc:dosing-2', 99 * HOUR, 'Controller identity and firmware read.', ['ot-monitor']],
    ['T0869', 'command-and-control', 'dev:modem', 98 * HOUR, 'Periodic outbound web requests from the cabinet.', ['ot-monitor']],
    ['T0816', 'inhibit-response-function', 'plc:dosing-2', 90 * HOUR, 'Controller restarted during the night shift.', ['ot-monitor', 'historian']]
  ]);
  return B.done();
}

mkdirSync(join(here, 'data'), { recursive: true });
const all = [cloud(), hybrid(), agents(), plant()];
for (const ds of all) {
  writeFileSync(join(here, 'data', ds.meta.id + '.json'), JSON.stringify(ds, null, 1) + '\n');
  console.log(ds.meta.id, 'entities', ds.entities.length, 'relationships', ds.relationships.length, 'claims', ds.claims.length, 'flows', ds.flows.length);
}
