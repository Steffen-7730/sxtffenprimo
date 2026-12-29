/* A300F.motion: Wege mit runden Ecken, Schleppzüge und Zeitspuren.
   Alles ist eine reine Funktion von Weg oder Zeit. So stimmt der Film vorwärts, rückwärts und beim Springen.
   Richtung h ist rotation.y. h = 0 schaut nach +x, positiv dreht nach links. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}, M = A.motion = {}, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  M.wrap = wrap; M.heading = (dx, dz) => Math.atan2(-dz, dx);
  M.lerpA = (a, b, k) => a + wrap(b - a) * k;
  // Anfahren, gleichmäßig fahren, bremsen. a ist der Anteil zum Anfahren
  M.fahr = (k, a) => { k = clamp(k, 0, 1); a = a || 0.25; const v = 1 / (1 - a); return k < a ? v * k * k / (2 * a) : k < 1 - a ? v * (k - a / 2) : 1 - v * (1 - k) * (1 - k) / (2 * a); };
  M.weich = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  M.stufe = (k, a, b) => M.weich((k - a) / (b - a)); // 0 vor a, 1 nach b

  /* Weg aus Punkten [[x, z, Radius?], ...] */
  M.Path = function (pts, r) {
    const S = this.segs = []; let s = 0; const n = pts.length, P = pts.map(p => [p[0], p[1]]), cut = new Array(n).fill(0), tn = new Array(n).fill(0), rad = new Array(n).fill(0);
    const D = [], L = []; for (let i = 0; i < n - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz) || 1e-6; D.push([dx / l, dz / l]); L.push(l); }
    for (let i = 1; i < n - 1; i++) { const h0 = M.heading(D[i - 1][0], D[i - 1][1]), h1 = M.heading(D[i][0], D[i][1]), da = wrap(h1 - h0); if (Math.abs(da) < 1e-4) continue;
      const R = pts[i][2] != null ? pts[i][2] : (r || 0), tl = Math.min(R * Math.tan(Math.abs(da) / 2), L[i - 1] * (i === 1 ? 0.98 : 0.49), L[i] * (i === n - 2 ? 0.98 : 0.49)); tn[i] = da; cut[i] = tl; rad[i] = tl / Math.tan(Math.abs(da) / 2); }
    for (let i = 0; i < n - 1; i++) {
      const h = M.heading(D[i][0], D[i][1]), l = L[i] - cut[i] - cut[i + 1], x = P[i][0] + D[i][0] * cut[i], z = P[i][1] + D[i][1] * cut[i];
      if (l > 1e-6 || n === 2) { S.push({s0:s, len:Math.max(l, 1e-6), x, z, h, k:0}); s += Math.max(l, 0); }
      if (cut[i + 1] > 1e-6) { const len = rad[i + 1] * Math.abs(tn[i + 1]); S.push({s0:s, len, x:P[i + 1][0] - D[i][0] * cut[i + 1], z:P[i + 1][1] - D[i][1] * cut[i + 1], h, k:Math.sign(tn[i + 1]) / rad[i + 1]}); s += len; }
    }
    this.len = s; let hu = S.length ? S[0].h : 0; S.forEach((g, i) => { if (i) { const v = S[i - 1], e = v.h + v.k * v.len; hu += v.k * v.len + wrap(g.h - e); } g.hu = hu; g.su = i ? S[i - 1].su + S[i - 1].len * (S[i - 1].hu + S[i - 1].k * S[i - 1].len / 2) : 0; }); // hu: Richtung, die weiterzählt und nicht bei PI springt
  };
  M.Path.prototype = {
    // o bekommt x, z, h (Richtung), hu (Richtung ohne Sprung) und k (Krümmung). Vor dem Anfang und nach dem Ende geht es gerade weiter
    at:function (s, o) {
      o = o || {}; const S = this.segs; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (S[m].s0 <= s) a = m; else b = m - 1; } const g = S[a]; let u = s - g.s0;
      if (g.k === 0 || u < 0) { o.x = g.x + Math.cos(g.h) * u; o.z = g.z - Math.sin(g.h) * u; o.h = g.h; o.hu = g.hu; o.k = 0; return o; }
      const v = Math.min(u, g.len), h = g.h + g.k * v, q = 1 / g.k; o.x = g.x + q * (Math.sin(h) - Math.sin(g.h)); o.z = g.z + q * (Math.cos(h) - Math.cos(g.h)); o.h = h; o.hu = g.hu + g.k * v; o.k = g.k; if (u > g.len) { o.x += Math.cos(h) * (u - g.len); o.z -= Math.sin(h) * (u - g.len); o.k = 0; } return o; },
    // Mittlere Richtung zwischen s - w und s + w. So dreht man vor der Ecke ein und nicht erst in ihr
    richtung:function (s, w) { w = Math.min(w, s, this.len - s); const S = this.segs; if (w < 1e-4) { this.at(clamp(s, 0, this.len), _a); return _a.hu; } const f = s => { let a = 0, b = S.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (S[m].s0 <= s) a = m; else b = m - 1; } const g = S[a], u = s - g.s0; return g.su + u * (g.hu + g.k * u / 2); }; return (f(s + w) - f(s - w)) / (2 * w); },
    // Mittlere Krümmung zwischen s - w und s + w. Damit dreht ein Lenkrad ruhig und nicht auf einen Schlag
    kurve:function (s, w) { const L = this.len; this.at(clamp(s + w, 0, L), _a); const h = _a.hu; this.at(clamp(s - w, 0, L), _a); return (h - _a.hu) / (2 * w); },
    // Weglänge am nächsten Punkt zu x, z
    near:function (x, z, a, b) { let best = 0, bd = 1e9; const o = {}; a = a || 0; b = b == null ? this.len : b; const n = Math.max(20, Math.ceil((b - a) / 0.5)); for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; this.at(s, o); const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; best = s; } } let st = (b - a) / n; while (st > 0.002) { let c = false; [best - st, best + st].forEach(s => { if (s < a || s > b) return; this.at(s, o); const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; best = s; c = true; } }); if (!c) st /= 2; } return best; }
  };

  /* Schleppzug. tug und wagen kommen aus gse3d. Jede Deichsel sitzt genau auf der Kupplung davor. */
  M.Zug = function (tug, wagen) { this.tug = tug; this.wagen = wagen; this.pose = {x:0, z:0, h:0}; this.wp = wagen.map(() => ({x:0, z:0, h:0})); this.s = null; };
  M.Zug.prototype = {
    // s: Weg der hinteren Achse vom Schlepper. apply false rechnet nur
    set:function (path, s, y, apply) {
      const a = _a, b = _b, T = this.tug, ah = T.achseH != null ? T.achseH : -T.radstand / 2, rs = T.radstand; path.at(s, a); path.at(s + rs, b); let h = M.heading(b.x - a.x, b.z - a.z), c = Math.cos(h), d = -Math.sin(h);
      const p = this.pose; p.h = h; p.x = a.x - c * ah; p.z = a.z - d * ah; let ex = p.x + c * T.kupplung, ez = p.z + d * T.kupplung, se = s + (T.kupplung - ah);
      if (apply !== false) { T.root.position.set(p.x, y, p.z); T.root.rotation.y = h; T.drive(s, clamp(Math.atan(rs * path.kurve(s + rs / 2, rs / 2 + 1.2)), -0.7, 0.7)); }
      for (let i = 0; i < this.wagen.length; i++) {
        const W = this.wagen[i], d1 = W.oese - W.achseV, d2 = W.achseV - W.achseH; se -= d1; path.at(se, a); const h1 = M.heading(ex - a.x, ez - a.z), fx = ex - Math.cos(h1) * d1, fz = ez + Math.sin(h1) * d1;
        se -= d2; path.at(se, b); const h2 = M.heading(fx - b.x, fz - b.z), cx = Math.cos(h2), cz = -Math.sin(h2), q = this.wp[i]; q.h = h2; q.x = fx - cx * W.achseV; q.z = fz - cz * W.achseV;
        if (apply !== false) { W.root.position.set(q.x, y, q.z); W.root.rotation.y = h2; const w = wrap(h1 - h2); if (W.deichsel) W.deichsel(w); W.drive(s, w); }
        ex = q.x + cx * W.kupplung; ez = q.z + cz * W.kupplung; se -= W.achseH - W.kupplung;
      }
      this.s = s; return this; },
    // Weg s finden, bei dem Wagen j genau auf Höhe von Punkt x, z steht
    finde:function (path, j, x, z, von, bis) { const dir = {}; const ziel = path.near(x, z, von, bis); path.at(ziel, dir); const c = Math.cos(dir.h), d = -Math.sin(dir.h), f = s => { this.set(path, s, 0, false); const q = j < 0 ? this.pose : this.wp[j]; return (q.x - x) * c + (q.z - z) * d; }; let a = ziel - 4, b = ziel + 26; for (let i = 0; i < 44; i++) { const m = (a + b) / 2; if (f(m) > 0) b = m; else a = m; } return (a + b) / 2; },
    laenge:function () { let l = 1.6; this.wagen.forEach(w => { l += w.oese - w.kupplung; }); return l; }
  };
  const _a = {}, _b = {};

  /* Zeitspur: Stücke {t0, t1, f(k, o)}. at(t) ruft das Stück auf, das zuletzt begonnen hat. */
  M.Spur = function () { this.p = []; this.sorted = true; };
  M.Spur.prototype = {
    add:function (t0, t1, f) { this.p.push({t0, t1:Math.max(t1, t0 + 1e-4), f}); this.sorted = false; return this; },
    at:function (t, o) { const p = this.p; if (!p.length) return null; if (!this.sorted) { p.forEach((q, i) => { q.i = i; }); p.sort((a, b) => a.t0 - b.t0 || a.i - b.i); this.sorted = true; } let a = 0, b = p.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (p[m].t0 <= t) a = m; else b = m - 1; } const q = p[a]; return q.f(clamp((t - q.t0) / (q.t1 - q.t0), 0, 1), o, t); }
  };
  // Zahlenspur mit weichen Übergängen: keys [[t, wert, art], ...]. art 'fahr', 'weich', 'lin' oder eine Zahl (Anteil Anfahren) gilt für den Weg zum Schlüssel
  M.Zahl = function (v0) { this.k = [[-1e9, v0]]; };
  M.Zahl.prototype = {
    von:function (t) { this.k.push([t, this.k[this.k.length - 1][1]]); return this; },
    zu:function (t0, t1, v, art) { const l = this.k[this.k.length - 1]; this.k.push([Math.max(t0, l[0]), l[1]]); this.k.push([Math.max(t1, t0 + 1e-4), v, art || 'weich']); return this; },
    at:function (t) { const k = this.k; let a = 0, b = k.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (k[m][0] <= t) a = m; else b = m - 1; } if (a >= k.length - 1) return k[a][1]; const p = k[a], q = k[a + 1]; if (p[1] === q[1] || !q[2]) return p[1]; const e = (t - p[0]) / (q[0] - p[0]); return p[1] + (q[1] - p[1]) * (typeof q[2] === 'number' ? M.fahr(e, q[2]) : q[2] === 'fahr' ? M.fahr(e, 0.25) : q[2] === 'lin' ? clamp(e, 0, 1) : M.weich(e)); }
  };
})(typeof window !== 'undefined' ? window : this);
