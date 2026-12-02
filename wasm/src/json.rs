// Minimal JSON value, parser and writer. No dependencies.
// Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0

#[derive(Clone, Debug)]
pub enum J {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Arr(Vec<J>),
    Obj(Vec<(String, J)>),
}

static NULL: J = J::Null;

impl J {
    pub fn get(&self, key: &str) -> &J {
        if let J::Obj(m) = self {
            // last occurrence wins, as in JavaScript
            for (k, v) in m.iter().rev() {
                if k == key {
                    return v;
                }
            }
        }
        &NULL
    }
    pub fn is_obj(&self) -> bool {
        matches!(self, J::Obj(_))
    }
    pub fn as_str(&self) -> Option<&str> {
        if let J::Str(s) = self {
            Some(s)
        } else {
            None
        }
    }
    /// The string, or "" when not a string.
    pub fn text(&self) -> &str {
        self.as_str().unwrap_or("")
    }
    pub fn num(&self) -> Option<f64> {
        if let J::Num(n) = self {
            Some(*n)
        } else {
            None
        }
    }
    pub fn arr(&self) -> &[J] {
        if let J::Arr(a) = self {
            a
        } else {
            &[]
        }
    }
    pub fn is_true(&self) -> bool {
        matches!(self, J::Bool(true))
    }
}

pub fn obj(pairs: Vec<(&str, J)>) -> J {
    J::Obj(pairs.into_iter().map(|(k, v)| (k.to_string(), v)).collect())
}
pub fn s(v: &str) -> J {
    J::Str(v.to_string())
}
pub fn n(v: f64) -> J {
    J::Num(v)
}

pub fn parse(src: &str) -> Option<J> {
    let b = src.as_bytes();
    let mut p = Parser { b, i: 0 };
    p.ws();
    let v = p.value(0)?;
    p.ws();
    if p.i == b.len() {
        Some(v)
    } else {
        None
    }
}

struct Parser<'a> {
    b: &'a [u8],
    i: usize,
}

impl<'a> Parser<'a> {
    fn ws(&mut self) {
        while self.i < self.b.len() && matches!(self.b[self.i], b' ' | b'\n' | b'\r' | b'\t') {
            self.i += 1;
        }
    }
    fn lit(&mut self, word: &[u8]) -> bool {
        if self.b.len() >= self.i + word.len() && &self.b[self.i..self.i + word.len()] == word {
            self.i += word.len();
            true
        } else {
            false
        }
    }
    fn value(&mut self, depth: usize) -> Option<J> {
        if depth > 200 || self.i >= self.b.len() {
            return None;
        }
        match self.b[self.i] {
            b'n' => self.lit(b"null").then_some(J::Null),
            b't' => self.lit(b"true").then_some(J::Bool(true)),
            b'f' => self.lit(b"false").then_some(J::Bool(false)),
            b'"' => self.string().map(J::Str),
            b'[' => {
                self.i += 1;
                let mut out = Vec::new();
                self.ws();
                if self.i < self.b.len() && self.b[self.i] == b']' {
                    self.i += 1;
                    return Some(J::Arr(out));
                }
                loop {
                    self.ws();
                    out.push(self.value(depth + 1)?);
                    self.ws();
                    if self.i >= self.b.len() {
                        return None;
                    }
                    match self.b[self.i] {
                        b',' => self.i += 1,
                        b']' => {
                            self.i += 1;
                            return Some(J::Arr(out));
                        }
                        _ => return None,
                    }
                }
            }
            b'{' => {
                self.i += 1;
                let mut out = Vec::new();
                self.ws();
                if self.i < self.b.len() && self.b[self.i] == b'}' {
                    self.i += 1;
                    return Some(J::Obj(out));
                }
                loop {
                    self.ws();
                    if self.i >= self.b.len() || self.b[self.i] != b'"' {
                        return None;
                    }
                    let k = self.string()?;
                    self.ws();
                    if self.i >= self.b.len() || self.b[self.i] != b':' {
                        return None;
                    }
                    self.i += 1;
                    self.ws();
                    let v = self.value(depth + 1)?;
                    out.push((k, v));
                    self.ws();
                    if self.i >= self.b.len() {
                        return None;
                    }
                    match self.b[self.i] {
                        b',' => self.i += 1,
                        b'}' => {
                            self.i += 1;
                            return Some(J::Obj(out));
                        }
                        _ => return None,
                    }
                }
            }
            _ => self.number(),
        }
    }
    fn number(&mut self) -> Option<J> {
        let start = self.i;
        while self.i < self.b.len() && matches!(self.b[self.i], b'-' | b'+' | b'.' | b'e' | b'E' | b'0'..=b'9') {
            self.i += 1;
        }
        let t = core::str::from_utf8(&self.b[start..self.i]).ok()?;
        let v: f64 = t.parse().ok()?;
        if v.is_finite() {
            Some(J::Num(v))
        } else {
            None
        }
    }
    fn hex4(&mut self) -> Option<u32> {
        if self.i + 4 > self.b.len() {
            return None;
        }
        let t = core::str::from_utf8(&self.b[self.i..self.i + 4]).ok()?;
        self.i += 4;
        u32::from_str_radix(t, 16).ok()
    }
    fn string(&mut self) -> Option<String> {
        self.i += 1; // opening quote
        let mut units: Vec<u16> = Vec::new();
        let mut plain_start = self.i;
        let mut out = String::new();
        let flush = |units: &mut Vec<u16>, out: &mut String| {
            if !units.is_empty() {
                out.push_str(&String::from_utf16_lossy(units));
                units.clear();
            }
        };
        loop {
            if self.i >= self.b.len() {
                return None;
            }
            let c = self.b[self.i];
            if c == b'"' {
                out.push_str(core::str::from_utf8(&self.b[plain_start..self.i]).ok()?);
                flush(&mut units, &mut out);
                self.i += 1;
                return Some(out);
            }
            if c == b'\\' {
                out.push_str(core::str::from_utf8(&self.b[plain_start..self.i]).ok()?);
                self.i += 1;
                if self.i >= self.b.len() {
                    return None;
                }
                let e = self.b[self.i];
                self.i += 1;
                if e == b'u' {
                    units.push(self.hex4()? as u16);
                } else {
                    flush(&mut units, &mut out);
                    out.push(match e {
                        b'"' => '"',
                        b'\\' => '\\',
                        b'/' => '/',
                        b'b' => '\u{8}',
                        b'f' => '\u{c}',
                        b'n' => '\n',
                        b'r' => '\r',
                        b't' => '\t',
                        _ => return None,
                    });
                }
                plain_start = self.i;
                // a run of \u escapes is decoded together so surrogate pairs join
                if !(self.i + 1 < self.b.len() && self.b[self.i] == b'\\' && self.b[self.i + 1] == b'u') {
                    flush(&mut units, &mut out);
                }
                continue;
            }
            self.i += 1;
        }
    }
}

pub fn write(v: &J, out: &mut String) {
    match v {
        J::Null => out.push_str("null"),
        J::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        J::Num(x) => {
            if x.fract() == 0.0 && x.abs() < 1e15 {
                out.push_str(&format!("{}", *x as i64));
            } else {
                out.push_str(&format!("{}", x));
            }
        }
        J::Str(t) => write_str(t, out),
        J::Arr(a) => {
            out.push('[');
            for (i, x) in a.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write(x, out);
            }
            out.push(']');
        }
        J::Obj(m) => {
            out.push('{');
            for (i, (k, x)) in m.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_str(k, out);
                out.push(':');
                write(x, out);
            }
            out.push('}');
        }
    }
}

fn write_str(t: &str, out: &mut String) {
    out.push('"');
    for c in t.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
}
