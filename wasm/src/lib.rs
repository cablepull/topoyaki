// Topoyaki engine, WebAssembly build. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
// A line-for-line counterpart of src/engine.js, which is the reference. Change that first.
mod json;
use json::{n, obj, s, J};
use std::cmp::Ordering;
use std::collections::HashMap;

const VERSION: &str = "topoyaki-engine/1";
const CLASSES: [&str; 8] = ["controlPlane", "identityAndAccess", "runtimeSensor", "eventStore", "derivedAnalyzer", "declaredRecord", "humanAdjudication", "referenceKnowledge"];
const ORDER_DEFAULT: [&str; 6] = ["controlPlane", "identityAndAccess", "runtimeSensor", "eventStore", "derivedAnalyzer", "declaredRecord"];
const ORDER_DECLARED: [&str; 6] = ["declaredRecord", "controlPlane", "identityAndAccess", "runtimeSensor", "eventStore", "derivedAnalyzer"];
const ORDER_RUNTIME: [&str; 6] = ["runtimeSensor", "controlPlane", "identityAndAccess", "eventStore", "derivedAnalyzer", "declaredRecord"];
const ORDER_IDENTITY: [&str; 6] = ["identityAndAccess", "controlPlane", "runtimeSensor", "eventStore", "derivedAnalyzer", "declaredRecord"];
const ATTR_DECLARED: [&str; 7] = ["owner", "team", "businessService", "criticality", "environment", "costCenter", "dataClassification"];
const ATTR_RUNTIME: [&str; 8] = ["osVersion", "kernel", "listening", "process", "lastLogon", "agentVersion", "image", "firmware"];
const ATTR_IDENTITY: [&str; 6] = ["mfa", "privileged", "memberOf", "entitlement", "lastAuth", "keyAge"];
const LIFECYCLES: [&str; 7] = ["scaling-group", "pod", "preemptible", "serverless", "job", "container", "session"];
const C4_CONTEXT: [&str; 4] = ["businessService", "application", "actor", "externalSystem"];
const C4_DEPLOYMENT: [&str; 11] = ["host", "vm", "instance", "pod", "node", "device", "plc", "hmi", "endpoint", "workstation", "server"];
const LAYER_IDENTITY: [&str; 8] = ["user", "group", "role", "serviceAccount", "identity", "key", "token", "policy"];
const LAYER_NETWORK: [&str; 9] = ["network", "subnet", "firewall", "gateway", "loadBalancer", "vpn", "switch", "router", "dns"];
const LAYER_DATA: [&str; 8] = ["database", "bucket", "datastore", "queue", "secret", "vectorStore", "historian", "fileShare"];
const LAYERS: [&str; 4] = ["network", "workload", "data", "identity"];
const C4_LEVELS: [&str; 3] = ["deployment", "container", "context"];

/// String order as JavaScript's `<`: by UTF-16 code unit.
fn cmp16(a: &str, b: &str) -> Ordering {
    a.encode_utf16().cmp(b.encode_utf16())
}
fn has(list: &[&str], v: &str) -> bool {
    list.iter().any(|x| *x == v)
}
fn valid_id(v: &J) -> bool {
    match v.as_str() {
        Some(t) if !t.is_empty() => t.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'.' | b'_' | b':' | b'/')),
        _ => false,
    }
}

/// Strict "YYYY-MM-DDTHH:MM:SSZ" to seconds since 1970.
fn parse_time(v: &J) -> Option<f64> {
    let t = v.as_str()?;
    let u: Vec<u16> = t.encode_utf16().collect();
    if u.len() != 20 {
        return None;
    }
    let num = |a: usize, b: usize| -> i64 {
        let mut x: i64 = 0;
        for c in &u[a..b] {
            if *c < 48 || *c > 57 {
                return -1;
            }
            x = x * 10 + (*c as i64 - 48);
        }
        x
    };
    let ch = |i: usize, c: char| u[i] == c as u16;
    if !(ch(4, '-') && ch(7, '-') && ch(10, 'T') && ch(13, ':') && ch(16, ':') && ch(19, 'Z')) {
        return None;
    }
    let (y, mo, d, h, mi, se) = (num(0, 4), num(5, 7), num(8, 10), num(11, 13), num(14, 16), num(17, 19));
    if y < 0 || mo < 1 || mo > 12 || d < 1 || d > 31 || h < 0 || h > 23 || mi < 0 || mi > 59 || se < 0 || se > 59 {
        return None;
    }
    let yy = if mo <= 2 { y - 1 } else { y };
    let era = yy.div_euclid(400);
    let yoe = yy - era * 400;
    let mp = if mo > 2 { mo - 3 } else { mo + 9 };
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146097 + doe - 719468;
    Some((days * 86400 + h * 3600 + mi * 60 + se) as f64)
}

fn valid_value(v: &J) -> bool {
    matches!(v, J::Str(_) | J::Bool(_) | J::Num(_))
}
fn same_value(a: &J, b: &J) -> bool {
    match (a, b) {
        (J::Str(x), J::Str(y)) => x == y,
        (J::Bool(x), J::Bool(y)) => x == y,
        (J::Num(x), J::Num(y)) => x == y,
        _ => false,
    }
}
fn type_rank(v: &J) -> i32 {
    match v {
        J::Bool(_) => 0,
        J::Num(_) => 1,
        _ => 2,
    }
}
fn compare_values(a: &J, b: &J) -> Ordering {
    let (ta, tb) = (type_rank(a), type_rank(b));
    if ta != tb {
        return ta.cmp(&tb);
    }
    match (a, b) {
        (J::Bool(x), J::Bool(y)) => x.cmp(y),
        (J::Num(x), J::Num(y)) => x.partial_cmp(y).unwrap_or(Ordering::Equal),
        _ => cmp16(a.text(), b.text()),
    }
}

fn authority_order(ds: &J, attribute: &str) -> Vec<String> {
    let au = ds.get("authority");
    if au.is_obj() {
        if let J::Arr(a) = au.get(attribute) {
            return a.iter().map(|x| x.text().to_string()).collect();
        }
    }
    let base: &[&str] = if has(&ATTR_DECLARED, attribute) {
        &ORDER_DECLARED
    } else if has(&ATTR_RUNTIME, attribute) {
        &ORDER_RUNTIME
    } else if has(&ATTR_IDENTITY, attribute) {
        &ORDER_IDENTITY
    } else {
        &ORDER_DEFAULT
    };
    base.iter().map(|x| x.to_string()).collect()
}
fn rank_of(order: &[String], cls: &str) -> i32 {
    order.iter().position(|x| x == cls).map(|i| i as i32).unwrap_or(99)
}
fn default_c4(c4: &J, ty: &str) -> &'static str {
    if let Some(v) = c4.as_str() {
        if let Some(p) = C4_LEVELS.iter().find(|x| **x == v) {
            return p;
        }
    }
    if has(&C4_CONTEXT, ty) {
        "context"
    } else if has(&C4_DEPLOYMENT, ty) {
        "deployment"
    } else {
        "container"
    }
}
fn default_layer(layer: &J, ty: &str) -> &'static str {
    if let Some(v) = layer.as_str() {
        if let Some(p) = LAYERS.iter().find(|x| **x == v) {
            return p;
        }
    }
    if has(&LAYER_IDENTITY, ty) {
        "identity"
    } else if has(&LAYER_NETWORK, ty) {
        "network"
    } else if has(&LAYER_DATA, ty) {
        "data"
    } else {
        "workload"
    }
}

struct Feed {
    id: String,
    cls: String,
    derived: bool,
    upstream: Vec<String>,
    mechanism: String,
    refresh: f64,
}
#[derive(Clone)]
struct Ent {
    id: String,
    ty: String,
    name: String,
    boundary: String,
    workload: String,
    layer: &'static str,
    c4: &'static str,
}
struct Rel {
    id: String,
    from: String,
    to: String,
    ty: String,
}
#[derive(Clone)]
struct Claim {
    attribute: String,
    value: J,
    feed: String,
    at: f64,
    seq: usize,
}
struct Adj {
    value: J,
    at: f64,
}
struct Attr {
    name: String,
    value: J,
    status: &'static str,
    corroboration: f64,
    by: String,
    claims: Vec<J>,
}
struct Conflict {
    attribute: String,
    values: J,
    adjudicated: bool,
}
struct Desc {
    feeds: Vec<String>,
    seen: HashMap<String, f64>,
    declared: bool,
    observed: bool,
    attributes: Vec<Attr>,
    conflicts: Vec<Conflict>,
}

/// An analysed entity, kept in typed form for layout and path.
#[derive(Clone)]
pub struct EntOut {
    id: String,
    ty: String,
    workload: String,
    boundary: String,
    layer: &'static str,
    c4: &'static str,
    state: &'static str,
    valid_from: Option<f64>,
    valid_to: Option<f64>,
    declared: bool,
    observed: bool,
}
pub struct RelOut {
    id: String,
    from: String,
    to: String,
    crosses: bool,
}
pub struct Analysis {
    json: J,
    as_of: f64,
    entities: Vec<EntOut>,
    relationships: Vec<RelOut>,
}

fn attrs_json(a: Vec<Attr>) -> J {
    J::Arr(
        a.into_iter()
            .map(|x| obj(vec![("name", J::Str(x.name)), ("value", x.value), ("status", s(x.status)), ("corroboration", n(x.corroboration)), ("by", J::Str(x.by)), ("claims", J::Arr(x.claims))]))
            .collect(),
    )
}
fn strs(v: &[String]) -> J {
    J::Arr(v.iter().map(|x| s(x)).collect())
}
fn opt(v: Option<f64>) -> J {
    match v {
        Some(x) => n(x),
        None => J::Null,
    }
}

pub fn analyze(ds_in: &J) -> Analysis {
    let empty = J::Obj(vec![]);
    let ds = if ds_in.is_obj() { ds_in } else { &empty };
    let mut problems: Vec<J> = Vec::new();
    let mut problem = |level: &str, path: String, message: String| {
        problems.push(obj(vec![("level", s(level)), ("path", J::Str(path)), ("message", J::Str(message))]));
    };
    if ds.get("topoyaki").as_str() != Some("1") {
        problem("error", "topoyaki".into(), "contract version must be \"1\"".into());
    }
    let meta = ds.get("meta");
    let as_of = match parse_time(meta.get("asOf")) {
        Some(t) => t,
        None => {
            problem("error", "meta.asOf".into(), "missing or malformed time".into());
            0.0
        }
    };
    let ephemeral_seconds = meta.get("ephemeralSeconds").num().unwrap_or(86400.0);

    // feeds
    let mut feeds: Vec<Feed> = Vec::new();
    let mut feed_ix: HashMap<String, usize> = HashMap::new();
    for (i, f) in ds.get("feeds").arr().iter().enumerate() {
        let fp = format!("feeds[{}]", i);
        if !f.is_obj() || !valid_id(f.get("id")) {
            problem("error", format!("{}.id", fp), "missing or invalid id".into());
            continue;
        }
        let id = f.get("id").text().to_string();
        if feed_ix.contains_key(&id) {
            problem("error", format!("{}.id", fp), format!("duplicate id {}", id));
            continue;
        }
        let cls = f.get("class").text();
        if f.get("class").as_str().is_none() || !has(&CLASSES, cls) {
            problem("error", format!("{}.class", fp), "unknown source class".into());
            continue;
        }
        feed_ix.insert(id.clone(), feeds.len());
        feeds.push(Feed {
            id,
            cls: cls.to_string(),
            derived: f.get("derivation").as_str() == Some("derived"),
            upstream: f.get("upstream").arr().iter().filter_map(|x| x.as_str().map(|t| t.to_string())).collect(),
            mechanism: f.get("mechanism").text().to_string(),
            refresh: f.get("refreshSeconds").num().unwrap_or(0.0),
        });
    }
    for f in &feeds {
        for u in &f.upstream {
            if !feed_ix.contains_key(u) {
                problem("warning", format!("feeds.{}.upstream", f.id), format!("unknown feed {}", u));
            }
        }
    }
    fn roots_of(id: &str, depth: usize, feeds: &[Feed], ix: &HashMap<String, usize>) -> Vec<String> {
        let mut out: Vec<String> = Vec::new();
        match ix.get(id) {
            Some(&k) if feeds[k].derived && !feeds[k].upstream.is_empty() && depth <= 16 => {
                for u in &feeds[k].upstream {
                    let r = if ix.contains_key(u) { roots_of(u, depth + 1, feeds, ix) } else { vec![u.clone()] };
                    for x in r {
                        if !out.contains(&x) {
                            out.push(x);
                        }
                    }
                }
            }
            _ => out.push(id.to_string()),
        }
        out.sort_by(|a, b| cmp16(a, b));
        out
    }
    let observer_class = |cls: &str| cls != "declaredRecord" && cls != "humanAdjudication" && cls != "referenceKnowledge";
    let roots: Vec<Vec<String>> = feeds.iter().map(|f| roots_of(&f.id, 0, &feeds, &feed_ix)).collect();
    let mut observer: Vec<bool> = Vec::new();
    for (k, f) in feeds.iter().enumerate() {
        let mut ob = observer_class(&f.cls);
        if ob && f.derived && !f.upstream.is_empty() {
            let mut any_real = false;
            for r in &roots[k] {
                match feed_ix.get(r) {
                    None => any_real = true,
                    Some(&q) => {
                        if *r == f.id || observer_class(&feeds[q].cls) {
                            any_real = true
                        }
                    }
                }
            }
            ob = any_real;
        }
        observer.push(ob);
    }

    // boundaries
    let mut b_ids: Vec<String> = Vec::new();
    let mut b_parent: HashMap<String, String> = HashMap::new();
    for (i, bd) in ds.get("boundaries").arr().iter().enumerate() {
        let bp = format!("boundaries[{}]", i);
        if !bd.is_obj() || !valid_id(bd.get("id")) {
            problem("error", format!("{}.id", bp), "missing or invalid id".into());
            continue;
        }
        let id = bd.get("id").text().to_string();
        if b_parent.contains_key(&id) {
            problem("error", format!("{}.id", bp), format!("duplicate id {}", id));
            continue;
        }
        b_parent.insert(id.clone(), bd.get("parent").text().to_string());
        b_ids.push(id);
    }
    for id in &b_ids {
        let p = b_parent[id].clone();
        if !p.is_empty() && !b_parent.contains_key(&p) {
            problem("error", format!("boundaries.{}.parent", id), format!("unknown boundary {}", p));
            b_parent.insert(id.clone(), String::new());
        }
    }

    // entities
    let mut ents: Vec<Ent> = Vec::new();
    let mut ent_ix: HashMap<String, usize> = HashMap::new();
    for (i, e) in ds.get("entities").arr().iter().enumerate() {
        let ep = format!("entities[{}]", i);
        if !e.is_obj() || !valid_id(e.get("id")) {
            problem("error", format!("{}.id", ep), "missing or invalid id".into());
            continue;
        }
        let id = e.get("id").text().to_string();
        if ent_ix.contains_key(&id) {
            problem("error", format!("{}.id", ep), format!("duplicate id {}", id));
            continue;
        }
        let ty = e.get("type").text().to_string();
        let mut boundary = e.get("boundary").text().to_string();
        if ty.is_empty() {
            problem("warning", format!("{}.type", ep), "missing type".into());
        }
        if !boundary.is_empty() && !b_parent.contains_key(&boundary) {
            problem("error", format!("{}.boundary", ep), format!("unknown boundary {}", boundary));
            boundary = String::new();
        }
        ent_ix.insert(id.clone(), ents.len());
        ents.push(Ent { layer: default_layer(e.get("layer"), &ty), c4: default_c4(e.get("c4"), &ty), id, name: e.get("name").text().to_string(), boundary, workload: e.get("workload").text().to_string(), ty });
    }
    for k in 0..ents.len() {
        let w = ents[k].workload.clone();
        if !w.is_empty() && (!ent_ix.contains_key(&w) || w == ents[k].id) {
            problem("error", format!("entities.{}.workload", ents[k].id), format!("unknown workload {}", w));
            ents[k].workload = String::new();
        }
    }
    let mut ent_order: Vec<usize> = (0..ents.len()).collect();
    ent_order.sort_by(|a, b| cmp16(&ents[*a].id, &ents[*b].id));

    // relationships
    let mut rels: Vec<Rel> = Vec::new();
    let mut rel_ix: HashMap<String, usize> = HashMap::new();
    for (i, r) in ds.get("relationships").arr().iter().enumerate() {
        let rp = format!("relationships[{}]", i);
        if !r.is_obj() || !valid_id(r.get("id")) {
            problem("error", format!("{}.id", rp), "missing or invalid id".into());
            continue;
        }
        let id = r.get("id").text().to_string();
        if rel_ix.contains_key(&id) || ent_ix.contains_key(&id) {
            problem("error", format!("{}.id", rp), format!("duplicate id {}", id));
            continue;
        }
        let known = |v: &J| v.as_str().map(|t| ent_ix.contains_key(t)).unwrap_or(false);
        if !known(r.get("from")) || !known(r.get("to")) {
            problem("error", rp, "unknown endpoint".into());
            continue;
        }
        rel_ix.insert(id.clone(), rels.len());
        rels.push(Rel { id, from: r.get("from").text().to_string(), to: r.get("to").text().to_string(), ty: r.get("type").text().to_string() });
    }
    let mut rel_order: Vec<usize> = (0..rels.len()).collect();
    rel_order.sort_by(|a, b| cmp16(&rels[*a].id, &rels[*b].id));

    // claims by subject
    let is_subject = |v: &J| v.as_str().map(|t| ent_ix.contains_key(t) || rel_ix.contains_key(t)).unwrap_or(false);
    let mut by_subject: HashMap<String, Vec<Claim>> = HashMap::new();
    for (i, c) in ds.get("claims").arr().iter().enumerate() {
        let cp = format!("claims[{}]", i);
        if !c.is_obj() {
            problem("error", cp, "not an object".into());
            continue;
        }
        if !is_subject(c.get("subject")) {
            problem("error", format!("{}.subject", cp), "unknown subject".into());
            continue;
        }
        let feed = c.get("feed");
        if feed.as_str().map(|t| feed_ix.contains_key(t)) != Some(true) {
            problem("error", format!("{}.feed", cp), "unknown feed".into());
            continue;
        }
        if c.get("attribute").as_str().map(|t| !t.is_empty()) != Some(true) {
            problem("error", format!("{}.attribute", cp), "missing attribute".into());
            continue;
        }
        if !valid_value(c.get("value")) {
            problem("error", format!("{}.value", cp), "value must be a string, number or boolean".into());
            continue;
        }
        let t = match parse_time(c.get("observedAt")) {
            Some(t) => t,
            None => {
                problem("error", format!("{}.observedAt", cp), "missing or malformed time".into());
                continue;
            }
        };
        by_subject.entry(c.get("subject").text().to_string()).or_default().push(Claim { attribute: c.get("attribute").text().to_string(), value: c.get("value").clone(), feed: feed.text().to_string(), at: t, seq: i });
    }
    // adjudications
    let raw_a = ds.get("adjudications").arr();
    let mut adjud: HashMap<String, Adj> = HashMap::new();
    for (i, a) in raw_a.iter().enumerate() {
        let ap = format!("adjudications[{}]", i);
        if !a.is_obj() || !is_subject(a.get("subject")) {
            problem("error", format!("{}.subject", ap), "unknown subject".into());
            continue;
        }
        if a.get("attribute").as_str().is_none() || !valid_value(a.get("value")) {
            problem("error", ap, "missing attribute or value".into());
            continue;
        }
        let at = match parse_time(a.get("decidedAt")) {
            Some(t) => t,
            None => {
                problem("error", format!("{}.decidedAt", ap), "missing or malformed time".into());
                continue;
            }
        };
        let key = format!("{}\n{}", a.get("subject").text(), a.get("attribute").text());
        let replace = match adjud.get(&key) {
            Some(old) => old.at <= at,
            None => true,
        };
        if replace {
            adjud.insert(key, Adj { value: a.get("value").clone(), at });
        }
    }

    let describe = |subject: &str| -> Desc {
        let none: Vec<Claim> = Vec::new();
        let claims = by_subject.get(subject).unwrap_or(&none);
        let mut seen: HashMap<String, f64> = HashMap::new();
        let mut feed_list: Vec<String> = Vec::new();
        let mut attr_names: Vec<String> = Vec::new();
        let mut per_attr: HashMap<String, HashMap<String, Claim>> = HashMap::new();
        for cl in claims {
            match seen.get(&cl.feed) {
                None => {
                    seen.insert(cl.feed.clone(), cl.at);
                    feed_list.push(cl.feed.clone());
                }
                Some(&t) => {
                    if cl.at > t {
                        seen.insert(cl.feed.clone(), cl.at);
                    }
                }
            }
            if cl.attribute == "exists" {
                continue;
            }
            if !per_attr.contains_key(&cl.attribute) {
                per_attr.insert(cl.attribute.clone(), HashMap::new());
                attr_names.push(cl.attribute.clone());
            }
            let m = per_attr.get_mut(&cl.attribute).unwrap();
            let take = match m.get(&cl.feed) {
                None => true,
                Some(cur) => cl.at > cur.at || (cl.at == cur.at && cl.seq > cur.seq),
            };
            if take {
                m.insert(cl.feed.clone(), cl.clone());
            }
        }
        feed_list.sort_by(|a, b| cmp16(a, b));
        attr_names.sort_by(|a, b| cmp16(a, b));
        let (mut declared, mut observed) = (false, false);
        for f in &feed_list {
            let k = feed_ix[f];
            if feeds[k].cls == "declaredRecord" {
                declared = true;
            }
            if observer[k] {
                observed = true;
            }
        }
        let mut attributes: Vec<Attr> = Vec::new();
        let mut conflicts: Vec<Conflict> = Vec::new();
        for name in &attr_names {
            let pf = &per_attr[name];
            let order = authority_order(ds, name);
            let mut fl: Vec<&String> = pf.keys().collect();
            fl.sort_by(|a, b| cmp16(a, b));
            struct Item {
                feed: String,
                value: J,
                at: f64,
            }
            let mut list: Vec<Item> = Vec::new();
            let mut list_json: Vec<J> = Vec::new();
            let mut best: Option<usize> = None;
            let mut best_rank = 0;
            for f in fl {
                let cc = &pf[f];
                let fd = &feeds[feed_ix[&cc.feed]];
                let age = as_of - cc.at;
                list_json.push(obj(vec![("feed", s(&cc.feed)), ("value", cc.value.clone()), ("observedAt", n(cc.at)), ("age", n(age)), ("stale", J::Bool(fd.refresh > 0.0 && age > fd.refresh))]));
                let rk = rank_of(&order, &fd.cls);
                let better = match best {
                    None => true,
                    Some(b) => rk < best_rank || (rk == best_rank && cc.at > list[b].at),
                };
                list.push(Item { feed: cc.feed.clone(), value: cc.value.clone(), at: cc.at });
                if better {
                    best = Some(list.len() - 1);
                    best_rank = rk;
                }
            }
            let mut groups: Vec<(J, Vec<String>)> = Vec::new();
            for it in &list {
                // the last matching group, as in the reference
                let mut g: Option<usize> = None;
                for (z, gr) in groups.iter().enumerate() {
                    if same_value(&gr.0, &it.value) {
                        g = Some(z);
                    }
                }
                match g {
                    Some(z) => groups[z].1.push(it.feed.clone()),
                    None => groups.push((it.value.clone(), vec![it.feed.clone()])),
                }
            }
            groups.sort_by(|a, b| compare_values(&a.0, &b.0));
            let ad = adjud.get(&format!("{}\n{}", subject, name));
            let b = &list[best.unwrap()];
            let value = match ad {
                Some(a) => a.value.clone(),
                None => b.value.clone(),
            };
            let by = if ad.is_some() { "adjudication".to_string() } else { b.feed.clone() };
            let status = if ad.is_some() {
                "adjudicated"
            } else if groups.len() > 1 {
                "conflict"
            } else if list.len() > 1 {
                "agreed"
            } else {
                "single"
            };
            let agreeing: Vec<usize> = list.iter().filter(|it| same_value(&it.value, &value)).map(|it| feed_ix[&it.feed]).collect();
            let mut gid: Vec<usize> = (0..agreeing.len()).collect();
            fn find(gid: &[usize], mut x: usize) -> usize {
                while gid[x] != x {
                    x = gid[x];
                }
                x
            }
            for y in 0..agreeing.len() {
                for z in (y + 1)..agreeing.len() {
                    let (fa, fb) = (&feeds[agreeing[y]], &feeds[agreeing[z]]);
                    let mut linked = roots[agreeing[y]].iter().any(|r| roots[agreeing[z]].contains(r));
                    if !fa.mechanism.is_empty() && fa.mechanism == fb.mechanism {
                        linked = true;
                    }
                    if linked {
                        let (p1, p2) = (find(&gid, y), find(&gid, z));
                        if p1 != p2 {
                            if p2 > p1 {
                                gid[p2] = p1
                            } else {
                                gid[p1] = p2
                            }
                        }
                    }
                }
            }
            let corroboration = (0..agreeing.len()).filter(|y| find(&gid, *y) == *y).count() as f64;
            attributes.push(Attr { name: name.clone(), value, status, corroboration, by, claims: list_json });
            if groups.len() > 1 {
                let values = J::Arr(groups.into_iter().map(|(v, f)| obj(vec![("value", v), ("feeds", strs(&f))])).collect());
                conflicts.push(Conflict { attribute: name.clone(), values, adjudicated: ad.is_some() });
            }
        }
        for a in raw_a {
            let Some(attr) = a.get("attribute").as_str() else { continue };
            if !a.is_obj() || a.get("subject").as_str() != Some(subject) || per_attr.contains_key(attr) {
                continue;
            }
            if let Some(ad) = adjud.get(&format!("{}\n{}", subject, attr)) {
                per_attr.insert(attr.to_string(), HashMap::new());
                attributes.push(Attr { name: attr.to_string(), value: ad.value.clone(), status: "adjudicated", corroboration: 0.0, by: "adjudication".into(), claims: vec![] });
            }
        }
        attributes.sort_by(|a, b| cmp16(&a.name, &b.name));
        Desc { feeds: feed_list, seen, declared, observed, attributes, conflicts }
    };
    fn attr_value<'a>(a: &'a [Attr], name: &str) -> &'a J {
        static NULL: J = J::Null;
        a.iter().find(|x| x.name == name).map(|x| &x.value).unwrap_or(&NULL)
    }

    let mut described: HashMap<String, Desc> = HashMap::new();
    let (mut dec_e, mut obs_e, mut dec_r, mut obs_r): (Vec<String>, Vec<String>, Vec<String>, Vec<String>) = (vec![], vec![], vec![], vec![]);
    for &k in &ent_order {
        let d = describe(&ents[k].id);
        if d.declared {
            dec_e.push(ents[k].ty.clone());
        }
        if d.observed {
            obs_e.push(ents[k].ty.clone());
        }
        described.insert(ents[k].id.clone(), d);
    }
    for &k in &rel_order {
        let d = describe(&rels[k].id);
        if d.declared {
            dec_r.push(rels[k].ty.clone());
        }
        if d.observed {
            obs_r.push(rels[k].ty.clone());
        }
        described.insert(rels[k].id.clone(), d);
    }

    let expectations = ds.get("expectations").arr();
    let mut disc: Vec<J> = Vec::new();
    let mut counts = [0f64; 5]; // unregistered, ghost, attributeConflict, staleness, coverageGap
    let add = |mut pairs: Vec<(&str, J)>, disc: &mut Vec<J>| {
        pairs.push(("id", J::Str(format!("d{}", disc.len() + 1))));
        disc.push(obj(pairs));
    };
    let mut out_e: Vec<J> = Vec::new();
    let mut typed_e: Vec<EntOut> = Vec::new();
    let (mut n_eph, mut n_ended) = (0f64, 0f64);
    for &k in &ent_order {
        let en = &ents[k];
        let d = described.remove(&en.id).unwrap();
        let vf = parse_time(attr_value(&d.attributes, "validFrom"));
        let vt = parse_time(attr_value(&d.attributes, "validTo"));
        let lc = attr_value(&d.attributes, "lifecycle");
        let ephemeral = !en.workload.is_empty() || lc.as_str().map(|t| has(&LIFECYCLES, t)).unwrap_or(false) || matches!((vf, vt), (Some(a), Some(b)) if b - a < ephemeral_seconds);
        let ended = matches!(vt, Some(t) if t <= as_of);
        let mut stale: Vec<(String, f64)> = Vec::new();
        let (mut fresh_observer, mut any_timed) = (false, false);
        for f in &d.feeds {
            let q = feed_ix[f];
            if feeds[q].refresh <= 0.0 {
                continue;
            }
            let age = as_of - d.seen[f];
            let st = age > feeds[q].refresh;
            if st {
                stale.push((f.clone(), age));
            }
            if observer[q] {
                any_timed = true;
                if !st {
                    fresh_observer = true;
                }
            }
        }
        let state = if ended {
            "ended"
        } else if !d.observed {
            "declared-only"
        } else if any_timed && !fresh_observer {
            "stale"
        } else {
            "current"
        };
        let before = disc.len();
        if d.observed && !d.declared && dec_e.contains(&en.ty) && !ephemeral {
            add(vec![("kind", s("unregistered")), ("subject", s(&en.id))], &mut disc);
            counts[0] += 1.0;
        }
        if d.declared && !d.observed && obs_e.contains(&en.ty) {
            add(vec![("kind", s("ghost")), ("subject", s(&en.id))], &mut disc);
            counts[1] += 1.0;
        }
        for c in d.conflicts {
            add(vec![("kind", s("attributeConflict")), ("subject", s(&en.id)), ("attribute", J::Str(c.attribute)), ("values", c.values), ("adjudicated", J::Bool(c.adjudicated))], &mut disc);
            counts[2] += 1.0;
        }
        if !ended {
            for (f, age) in &stale {
                add(vec![("kind", s("staleness")), ("subject", s(&en.id)), ("feed", s(f)), ("age", n(*age))], &mut disc);
                counts[3] += 1.0;
            }
            if d.observed {
                for ex in expectations {
                    if !ex.is_obj() || ex.get("type").as_str() != Some(en.ty.as_str()) {
                        continue;
                    }
                    let by_feed = ex.get("feed").as_str().map(|t| feed_ix.contains_key(t)).unwrap_or(false);
                    let cls_ok = ex.get("class").as_str().map(|t| has(&CLASSES, t)).unwrap_or(false);
                    if !by_feed && !cls_ok {
                        continue;
                    }
                    let want = if by_feed { ex.get("feed").text() } else { ex.get("class").text() };
                    let seen_by = d.feeds.iter().any(|f| if by_feed { f == want } else { feeds[feed_ix[f]].cls == want });
                    if !seen_by {
                        add(vec![("kind", s("coverageGap")), ("subject", s(&en.id)), ("expected", s(want))], &mut disc);
                        counts[4] += 1.0;
                    }
                }
            }
        }
        let ids: Vec<J> = disc[before..].iter().map(|x| x.get("id").clone()).collect();
        if ephemeral {
            n_eph += 1.0;
        }
        if ended {
            n_ended += 1.0;
        }
        typed_e.push(EntOut { id: en.id.clone(), ty: en.ty.clone(), workload: en.workload.clone(), boundary: en.boundary.clone(), layer: en.layer, c4: en.c4, state, valid_from: vf, valid_to: vt, declared: d.declared, observed: d.observed });
        out_e.push(obj(vec![
            ("id", s(&en.id)), ("type", s(&en.ty)), ("name", s(&en.name)), ("boundary", s(&en.boundary)), ("workload", s(&en.workload)),
            ("layer", s(en.layer)), ("c4", s(en.c4)), ("ephemeral", J::Bool(ephemeral)), ("state", s(state)),
            ("validFrom", opt(vf)), ("validTo", opt(vt)), ("declared", J::Bool(d.declared)), ("observed", J::Bool(d.observed)),
            ("feeds", strs(&d.feeds)), ("attributes", attrs_json(d.attributes)), ("discrepancies", J::Arr(ids)),
        ]));
    }
    let mut out_r: Vec<J> = Vec::new();
    let mut typed_r: Vec<RelOut> = Vec::new();
    for &k in &rel_order {
        let rl = &rels[k];
        let d = described.remove(&rl.id).unwrap();
        let crosses = ents[ent_ix[&rl.from]].boundary != ents[ent_ix[&rl.to]].boundary;
        let before = disc.len();
        if !d.feeds.is_empty() {
            if d.observed && !d.declared && dec_r.contains(&rl.ty) {
                add(vec![("kind", s("unregistered")), ("subject", s(&rl.id))], &mut disc);
                counts[0] += 1.0;
            }
            if d.declared && !d.observed && obs_r.contains(&rl.ty) {
                add(vec![("kind", s("ghost")), ("subject", s(&rl.id))], &mut disc);
                counts[1] += 1.0;
            }
        }
        for c in d.conflicts {
            add(vec![("kind", s("attributeConflict")), ("subject", s(&rl.id)), ("attribute", J::Str(c.attribute)), ("values", c.values), ("adjudicated", J::Bool(c.adjudicated))], &mut disc);
            counts[2] += 1.0;
        }
        let ids: Vec<J> = disc[before..].iter().map(|x| x.get("id").clone()).collect();
        typed_r.push(RelOut { id: rl.id.clone(), from: rl.from.clone(), to: rl.to.clone(), crosses });
        out_r.push(obj(vec![
            ("id", s(&rl.id)), ("from", s(&rl.from)), ("to", s(&rl.to)), ("type", s(&rl.ty)), ("crosses", J::Bool(crosses)),
            ("declared", J::Bool(d.declared)), ("observed", J::Bool(d.observed)), ("feeds", strs(&d.feeds)),
            ("attributes", attrs_json(d.attributes)), ("discrepancies", J::Arr(ids)),
        ]));
    }
    let summary = obj(vec![
        ("entities", n(out_e.len() as f64)), ("relationships", n(out_r.len() as f64)), ("ephemeral", n(n_eph)), ("ended", n(n_ended)),
        ("discrepancies", n(disc.len() as f64)), ("unregistered", n(counts[0])), ("ghost", n(counts[1])),
        ("attributeConflict", n(counts[2])), ("staleness", n(counts[3])), ("coverageGap", n(counts[4])),
    ]);
    let json = obj(vec![
        ("version", s(VERSION)), ("asOf", n(as_of)), ("problems", J::Arr(problems)), ("entities", J::Arr(out_e)),
        ("relationships", J::Arr(out_r)), ("discrepancies", J::Arr(disc)), ("summary", summary),
    ]);
    Analysis { json, as_of, entities: typed_e, relationships: typed_r }
}

/* ------------------------------------------------------------------- layout */

const GAP: f64 = 0.7;
const PAD: f64 = 0.6;
const HEAD: f64 = 0.5;
const NODE: f64 = 1.0;

#[derive(Clone, Copy, PartialEq)]
enum Kind {
    Root,
    Boundary,
    Workload,
}
impl Kind {
    fn name(self) -> &'static str {
        match self {
            Kind::Root => "root",
            Kind::Boundary => "boundary",
            Kind::Workload => "workload",
        }
    }
}
struct Kid {
    is_box: bool,
    ix: usize, // item index, or member index
    w: f64,
    h: f64,
    x: f64,
    y: f64,
}
struct Item {
    id: String,
    kind: Kind,
    boxes: Vec<usize>,
    nodes: Vec<usize>,
    kids: Vec<Kid>,
    w: f64,
    h: f64,
    pad: f64,
    head: f64,
}
struct PNode {
    id: String,
    x: f64,
    y: f64,
}
struct PBox {
    id: String,
    kind: &'static str,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    depth: f64,
}
struct Pack {
    nodes: Vec<PNode>,
    boxes: Vec<PBox>,
    w: f64,
    h: f64,
}

fn pack_plane(ds: &J, members: &[&EntOut]) -> Pack {
    let mut parent: HashMap<String, String> = HashMap::new();
    for b in ds.get("boundaries").arr() {
        if b.is_obj() && valid_id(b.get("id")) && !parent.contains_key(b.get("id").text()) {
            parent.insert(b.get("id").text().to_string(), b.get("parent").text().to_string());
        }
    }
    let keys: Vec<String> = parent.keys().cloned().collect();
    for k in keys {
        let p = parent[&k].clone();
        if !p.is_empty() && !parent.contains_key(&p) {
            parent.insert(k, String::new());
        }
    }
    let mut member_ix: HashMap<&str, usize> = HashMap::new();
    for (i, m) in members.iter().enumerate() {
        member_ix.insert(m.id.as_str(), i);
    }
    let mk = |id: &str, kind: Kind| Item { id: id.to_string(), kind, boxes: vec![], nodes: vec![], kids: vec![], w: 0.0, h: 0.0, pad: 0.0, head: 0.0 };
    let mut items: Vec<Item> = vec![mk("", Kind::Root)];
    let mut b_item: HashMap<String, usize> = HashMap::new();
    fn boundary_item(id: &str, items: &mut Vec<Item>, b_item: &mut HashMap<String, usize>, parent: &HashMap<String, String>) -> usize {
        if let Some(&i) = b_item.get(id) {
            return i;
        }
        let ix = items.len();
        items.push(Item { id: id.to_string(), kind: Kind::Boundary, boxes: vec![], nodes: vec![], kids: vec![], w: 0.0, h: 0.0, pad: 0.0, head: 0.0 });
        b_item.insert(id.to_string(), ix);
        let p = &parent[id];
        let pi = if p.is_empty() { 0 } else { boundary_item(p, items, b_item, parent) };
        items[pi].boxes.push(ix);
        ix
    }
    let mut has_instances = vec![false; members.len()];
    for m in members {
        if !m.workload.is_empty() {
            if let Some(&w) = member_ix.get(m.workload.as_str()) {
                has_instances[w] = true;
            }
        }
    }
    let mut w_item: HashMap<usize, usize> = HashMap::new();
    for (i, e) in members.iter().enumerate() {
        if has_instances[i] {
            let ix = items.len();
            let mut it = mk(&e.id, Kind::Workload);
            it.nodes.push(i);
            items.push(it);
            w_item.insert(i, ix);
            let host = if !e.boundary.is_empty() && parent.contains_key(&e.boundary) { boundary_item(&e.boundary, &mut items, &mut b_item, &parent) } else { 0 };
            items[host].boxes.push(ix);
        }
    }
    for (i, m) in members.iter().enumerate() {
        if has_instances[i] {
            continue;
        }
        let wi = if m.workload.is_empty() { None } else { member_ix.get(m.workload.as_str()).and_then(|w| w_item.get(w)).copied() };
        match wi {
            Some(ix) => items[ix].nodes.push(i),
            None => {
                let host = if !m.boundary.is_empty() && parent.contains_key(&m.boundary) { boundary_item(&m.boundary, &mut items, &mut b_item, &parent) } else { 0 };
                items[host].nodes.push(i);
            }
        }
    }
    fn measure(ix: usize, items: &mut Vec<Item>, members: &[&EntOut]) {
        let mut boxes = std::mem::take(&mut items[ix].boxes);
        boxes.sort_by(|a, b| cmp16(items[*a].kind.name(), items[*b].kind.name()).then_with(|| cmp16(&items[*a].id, &items[*b].id)));
        let mut nodes = std::mem::take(&mut items[ix].nodes);
        if items[ix].kind == Kind::Workload {
            let head = nodes[0];
            let mut rest: Vec<usize> = nodes[1..].to_vec();
            rest.sort_by(|a, b| cmp16(&members[*a].id, &members[*b].id));
            nodes = vec![head];
            nodes.extend(rest);
        } else {
            nodes.sort_by(|a, b| cmp16(&members[*a].ty, &members[*b].ty).then_with(|| cmp16(&members[*a].id, &members[*b].id)));
        }
        let mut kids: Vec<Kid> = Vec::new();
        for &b in &boxes {
            measure(b, items, members);
            if items[b].w == 0.0 {
                continue;
            }
            kids.push(Kid { is_box: true, ix: b, w: items[b].w, h: items[b].h, x: 0.0, y: 0.0 });
        }
        for &nd in &nodes {
            kids.push(Kid { is_box: false, ix: nd, w: NODE, h: NODE, x: 0.0, y: 0.0 });
        }
        items[ix].boxes = boxes;
        items[ix].nodes = nodes;
        if kids.is_empty() {
            items[ix].w = 0.0;
            items[ix].h = 0.0;
            items[ix].kids = kids;
            return;
        }
        let (mut area, mut max_w) = (0.0f64, 0.0f64);
        for k in &kids {
            area += (k.w + GAP) * (k.h + GAP);
            if k.w > max_w {
                max_w = k.w;
            }
        }
        let mut target = area.sqrt() * 1.3;
        if target < max_w {
            target = max_w;
        }
        let (mut cx, mut cy, mut row_h, mut used_w) = (0.0f64, 0.0f64, 0.0f64, 0.0f64);
        for k in kids.iter_mut() {
            if cx > 0.0 && cx + k.w > target {
                cx = 0.0;
                cy = cy + row_h + GAP;
                row_h = 0.0;
            }
            k.x = cx;
            k.y = cy;
            cx = cx + k.w + GAP;
            if k.h > row_h {
                row_h = k.h;
            }
            if k.x + k.w > used_w {
                used_w = k.x + k.w;
            }
        }
        let root = items[ix].kind == Kind::Root;
        let (pad, head) = (if root { 0.0 } else { PAD }, if root { 0.0 } else { HEAD });
        let it = &mut items[ix];
        it.kids = kids;
        it.w = used_w + pad * 2.0;
        it.h = cy + row_h + pad * 2.0 + head;
        it.pad = pad;
        it.head = head;
    }
    fn place(ix: usize, ox: f64, oy: f64, depth: f64, items: &[Item], members: &[&EntOut], out: &mut Pack) {
        let it = &items[ix];
        if it.kind != Kind::Root {
            out.boxes.push(PBox { id: it.id.clone(), kind: it.kind.name(), x: ox, y: oy, w: it.w, h: it.h, depth });
        }
        for k in &it.kids {
            let px = ox + it.pad + k.x;
            let py = oy + it.pad + it.head + k.y;
            if k.is_box {
                place(k.ix, px, py, depth + 1.0, items, members, out);
            } else {
                out.nodes.push(PNode { id: members[k.ix].id.clone(), x: px + NODE / 2.0, y: py + NODE / 2.0 });
            }
        }
    }
    measure(0, &mut items, members);
    let mut out = Pack { nodes: vec![], boxes: vec![], w: items[0].w, h: items[0].h };
    place(0, 0.0, 0.0, 0.0, &items, members, &mut out);
    out
}

pub fn layout(ds: &J, view: &J) -> J {
    let res = analyze(ds);
    let kind = if view.get("kind").as_str() == Some("stack") { "stack" } else { "map" };
    let axis = view.get("axis").text();
    let include_ended = view.get("includeEnded").is_true() || axis == "time";
    let all: Vec<&EntOut> = res.entities.iter().filter(|e| include_ended || e.state != "ended").collect();
    let mut nodes: Vec<J> = Vec::new();
    let mut boxes: Vec<J> = Vec::new();
    let mut planes: Vec<J> = Vec::new();
    let mut node_ids: Vec<String> = Vec::new();
    let emit = |plane: f64, pk: &Pack, dx: f64, dy: f64, only: Option<&dyn Fn(&str) -> bool>, nodes: &mut Vec<J>, boxes: &mut Vec<J>, node_ids: &mut Vec<String>| {
        for nd in &pk.nodes {
            if let Some(f) = only {
                if !f(&nd.id) {
                    continue;
                }
            }
            node_ids.push(nd.id.clone());
            nodes.push(obj(vec![("id", s(&nd.id)), ("plane", n(plane)), ("x", n(nd.x + dx)), ("y", n(nd.y + dy)), ("z0", n(0.0)), ("z1", n(0.0))]));
        }
        for b in &pk.boxes {
            boxes.push(obj(vec![("id", s(&b.id)), ("kind", s(b.kind)), ("plane", n(plane)), ("x", n(b.x + dx)), ("y", n(b.y + dy)), ("w", n(b.w)), ("h", n(b.h)), ("depth", n(b.depth))]));
        }
    };
    let plane = |i: usize, name: &str| obj(vec![("index", n(i as f64)), ("name", s(name))]);
    let finish = |kind: &str, axis: &str, planes: Vec<J>, nodes: Vec<J>, boxes: Vec<J>, w: f64, h: f64, extra: Vec<(&str, J)>| {
        let mut p = vec![("version", s(VERSION)), ("kind", s(kind)), ("axis", s(axis)), ("planes", J::Arr(planes)), ("nodes", J::Arr(nodes)), ("boxes", J::Arr(boxes)), ("width", n(w)), ("height", n(h))];
        p.extend(extra);
        obj(p)
    };
    if kind == "map" || axis == "time" {
        let p = pack_plane(ds, &all);
        planes.push(plane(0, "map"));
        emit(0.0, &p, 0.0, 0.0, None, &mut nodes, &mut boxes, &mut node_ids);
        let mut extra: Vec<(&str, J)> = Vec::new();
        if axis == "time" {
            let (mut t0, t1) = (res.as_of, res.as_of);
            for e in &all {
                if let Some(v) = e.valid_from {
                    if v < t0 {
                        t0 = v;
                    }
                }
            }
            let span = t1 - t0;
            let by: HashMap<&str, &EntOut> = all.iter().map(|e| (e.id.as_str(), *e)).collect();
            for (j, id) in node_ids.iter().enumerate() {
                let en = by[id.as_str()];
                let mut a = en.valid_from.unwrap_or(t0);
                let mut b = en.valid_to.unwrap_or(t1);
                if a < t0 {
                    a = t0;
                }
                if b > t1 {
                    b = t1;
                }
                if b < a {
                    b = a;
                }
                let z0 = if span > 0.0 { (a - t0) / span } else { 0.0 };
                let z1 = if span > 0.0 { (b - t0) / span } else { 1.0 };
                if let J::Obj(m) = &mut nodes[j] {
                    for (k, v) in m.iter_mut() {
                        if k == "z0" {
                            *v = n(z0)
                        } else if k == "z1" {
                            *v = n(z1)
                        }
                    }
                }
            }
            extra.push(("timeStart", n(t0)));
            extra.push(("timeEnd", n(t1)));
        }
        return finish(kind, axis, planes, nodes, boxes, p.w, p.h, extra);
    }
    if axis == "source" {
        let p = pack_plane(ds, &all);
        let dec: Vec<&str> = all.iter().filter(|e| e.declared).map(|e| e.id.as_str()).collect();
        let obs: Vec<&str> = all.iter().filter(|e| e.observed).map(|e| e.id.as_str()).collect();
        planes.push(plane(0, "declared"));
        planes.push(plane(1, "observed"));
        emit(0.0, &p, 0.0, 0.0, Some(&|id: &str| dec.contains(&id)), &mut nodes, &mut boxes, &mut node_ids);
        emit(1.0, &p, 0.0, 0.0, Some(&|id: &str| obs.contains(&id)), &mut nodes, &mut boxes, &mut node_ids);
        return finish(kind, axis, planes, nodes, boxes, p.w, p.h, vec![]);
    }
    let by_layer = axis == "layer";
    let names: &[&str] = if by_layer { &LAYERS } else { &C4_LEVELS };
    let mut packs: Vec<Pack> = Vec::new();
    let (mut max_w, mut max_h) = (0.0f64, 0.0f64);
    for name in names {
        let subset: Vec<&EntOut> = all.iter().filter(|e| (if by_layer { e.layer } else { e.c4 }) == *name).copied().collect();
        let pk = pack_plane(ds, &subset);
        if pk.w > max_w {
            max_w = pk.w;
        }
        if pk.h > max_h {
            max_h = pk.h;
        }
        packs.push(pk);
    }
    for (j, name) in names.iter().enumerate() {
        planes.push(plane(j, name));
        emit(j as f64, &packs[j], (max_w - packs[j].w) / 2.0, (max_h - packs[j].h) / 2.0, None, &mut nodes, &mut boxes, &mut node_ids);
    }
    finish(kind, if by_layer { "layer" } else { "c4" }, planes, nodes, boxes, max_w, max_h, vec![])
}

/* -------------------------------------------------------------------- flows */

pub fn flow(ds: &J, flow_id: &J) -> J {
    let fid = flow_id.as_str();
    let mut found: Option<&J> = None;
    for f in ds.get("flows").arr() {
        if f.is_obj() && fid.is_some() && f.get("id").as_str() == fid {
            found = Some(f);
        }
    }
    let mut out_steps: Vec<J> = Vec::new();
    let mut layers = 0f64;
    if let Some(f) = found {
        let steps: Vec<&J> = f.get("steps").arr().iter().filter(|x| x.is_obj() && valid_id(x.get("id"))).collect();
        let mut idx: HashMap<&str, usize> = HashMap::new();
        for (i, st) in steps.iter().enumerate() {
            idx.insert(st.get("id").text(), i);
        }
        let mut layer = vec![0usize; steps.len()];
        for _ in 0..steps.len() {
            let mut changed = false;
            for i in 0..steps.len() {
                for fr in steps[i].get("from").arr() {
                    if let Some(&pi) = fr.as_str().and_then(|t| idx.get(t)) {
                        if pi != i && layer[pi] + 1 > layer[i] && layer[pi] + 1 <= steps.len() {
                            layer[i] = layer[pi] + 1;
                            changed = true;
                        }
                    }
                }
            }
            if !changed {
                break;
            }
        }
        let mut order: Vec<usize> = (0..steps.len()).collect();
        order.sort_by(|a, b| layer[*a].cmp(&layer[*b]).then_with(|| cmp16(steps[*a].get("id").text(), steps[*b].get("id").text())));
        let mut seen: HashMap<usize, usize> = HashMap::new();
        let mut max_l = 0usize;
        for &o in &order {
            let l = layer[o];
            let c = seen.entry(l).or_insert(0);
            let nth = *c;
            *c += 1;
            if l > max_l {
                max_l = l;
            }
            let st = steps[o];
            out_steps.push(obj(vec![("id", s(st.get("id").text())), ("layer", n(l as f64)), ("order", n(nth as f64)), ("entity", s(st.get("entity").text())), ("technique", s(st.get("technique").text())), ("tactic", s(st.get("tactic").text()))]));
        }
        layers = if steps.is_empty() { 0.0 } else { (max_l + 1) as f64 };
    }
    obj(vec![("version", s(VERSION)), ("flow", s(fid.unwrap_or(""))), ("steps", J::Arr(out_steps)), ("layers", n(layers))])
}

/* --------------------------------------------------------------------- path */

pub fn path(ds: &J, from: &J, to: &J, directed: &J) -> J {
    let res = analyze(ds);
    let (f, t) = (from.text(), to.text());
    let done = |found: bool, e: Vec<String>, r: Vec<String>, c: f64| obj(vec![("version", s(VERSION)), ("from", s(f)), ("to", s(t)), ("found", J::Bool(found)), ("entities", strs(&e)), ("relationships", strs(&r)), ("crossings", n(c))]);
    let known = |v: &J| v.as_str().map(|x| res.entities.iter().any(|e| e.id == x)).unwrap_or(false);
    if !known(from) || !known(to) {
        return done(false, vec![], vec![], 0.0);
    }
    let mut adj: HashMap<&str, Vec<(usize, &str)>> = HashMap::new();
    for (i, r) in res.relationships.iter().enumerate() {
        adj.entry(r.from.as_str()).or_default().push((i, r.to.as_str()));
        if !directed.is_true() {
            adj.entry(r.to.as_str()).or_default().push((i, r.from.as_str()));
        }
    }
    let mut prev: HashMap<&str, (&str, Option<usize>)> = HashMap::new();
    let mut queue: Vec<&str> = vec![f];
    prev.insert(f, ("", None));
    let mut head = 0;
    while head < queue.len() {
        let cur = queue[head];
        head += 1;
        if cur == t {
            break;
        }
        if let Some(list) = adj.get(cur) {
            for (ri, next) in list {
                if !prev.contains_key(next) {
                    prev.insert(next, (cur, Some(*ri)));
                    queue.push(next);
                }
            }
        }
    }
    if !prev.contains_key(t) {
        return done(false, vec![], vec![], 0.0);
    }
    let (mut es, mut rs, mut crossings) = (Vec::new(), Vec::new(), 0.0);
    let mut cur = t;
    while !cur.is_empty() {
        es.push(cur.to_string());
        let (p, r) = prev[cur];
        if let Some(ri) = r {
            rs.push(res.relationships[ri].id.clone());
            if res.relationships[ri].crosses {
                crossings += 1.0;
            }
        }
        cur = p;
    }
    es.reverse();
    rs.reverse();
    done(true, es, rs, crossings)
}

pub fn run(request: &J) -> J {
    let ds = request.get("dataset");
    match request.get("op").as_str() {
        Some("analyze") => analyze(ds).json,
        Some("layout") => layout(ds, request.get("view")),
        Some("flow") => flow(ds, request.get("flow")),
        Some("path") => path(ds, request.get("from"), request.get("to"), request.get("directed")),
        _ => obj(vec![("version", s(VERSION)), ("error", s("unknown op"))]),
    }
}

pub fn run_text(request: &str) -> String {
    let out = match json::parse(request) {
        Some(req) => run(&req),
        None => obj(vec![("version", s(VERSION)), ("error", s("request is not valid JSON"))]),
    };
    let mut text = String::new();
    json::write(&out, &mut text);
    text
}

/* ---------------------------------------------------------- WebAssembly ABI */
// The host writes a UTF-8 request into memory from topoyaki_alloc, calls topoyaki_run, and reads
// the result: four bytes of little-endian length, then UTF-8. It frees both buffers.

use std::alloc::{alloc, dealloc, Layout};

#[no_mangle]
pub extern "C" fn topoyaki_alloc(len: usize) -> *mut u8 {
    unsafe { alloc(Layout::from_size_align_unchecked(len.max(1), 1)) }
}
/// # Safety
/// `ptr` and `len` must come from `topoyaki_alloc`, or from `topoyaki_run` (length plus four).
#[no_mangle]
pub unsafe extern "C" fn topoyaki_free(ptr: *mut u8, len: usize) {
    dealloc(ptr, Layout::from_size_align_unchecked(len.max(1), 1));
}
/// # Safety
/// `ptr` must point at `len` bytes of UTF-8 written by the host.
#[no_mangle]
pub unsafe extern "C" fn topoyaki_run(ptr: *const u8, len: usize) -> *mut u8 {
    let bytes = std::slice::from_raw_parts(ptr, len);
    let text = match std::str::from_utf8(bytes) {
        Ok(t) => run_text(t),
        Err(_) => String::from("{\"version\":\"topoyaki-engine/1\",\"error\":\"request is not valid UTF-8\"}"),
    };
    let body = text.as_bytes();
    let p = topoyaki_alloc(body.len() + 4);
    std::ptr::copy_nonoverlapping((body.len() as u32).to_le_bytes().as_ptr(), p, 4);
    std::ptr::copy_nonoverlapping(body.as_ptr(), p.add(4), body.len());
    p
}
