/* A300F.hand: Leute, die ein Stück greifen, tragen und ablegen. Reine Rechnung ohne Bild.
   Lauf     ein Weg aus Abschnitten mit Drehung. Die Füße gehen mit, auch zur Seite und rückwärts
   traeger  macht aus einer Liste von Aufträgen die Spur einer Person und die Lage der Stücke
   Alles hängt nur von der Zeit ab. So stimmt es vorwärts, rückwärts und beim Springen. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}, M = A.motion, W = M.weich, wrap = M.wrap, PI = Math.PI, T = A.hand = {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, nah = (h, zu) => zu + wrap(h - zu);
  const WX = T.WX = 0.5; // so lange dauert der Wechsel von einer Haltung zur nächsten
  // Punkt der Welt im Raum der Person: x nach vorn, y hoch, z nach rechts
  const zuPerson = T.zuPerson = (o, x, y, z) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.h), s = Math.sin(o.h); return [dx * c - dz * s, y - o.y, dx * s + dz * c]; };
  /* Wie man von a nach b geht (x, z, h). Lange Wege geht man vorwärts, kurze mit ein, zwei Schritten zur Seite.
     hr Richtung vom Weg, ht Richtung vom Körper unterwegs (null: dreht einfach mit), dh Drehung zusammen */
  const art = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, D = Math.hypot(dx, dz), q = {dx, dz, D, hr:null, ht:null, dh:Math.abs(b.h - a.h)}; if (D > 0.02) { q.hr = nah(M.heading(dx, dz), (a.h + b.h) / 2); const dh = Math.abs(q.hr - a.h) + Math.abs(b.h - q.hr); if (D > 0.95 + 0.7 * (dh - q.dh)) { q.ht = q.hr; q.dh = dh; } } return q; };
  // Zeit für diesen Weg. v ist das Gehtempo in m je Sekunde
  const dauer = T.dauer = (a, b, v) => { const q = art(a, b); return clamp(0.42 + q.D / v, Math.max(0.9, q.dh / 2.7), 9); };

  /* ---------- Lauf ----------
     h zählt weiter und springt nicht bei PI. So ist klar, wie herum sich die Person dreht */
  const Lauf = T.Lauf = function (x, z, h) { this.l = []; this.x = this.ax = x; this.z = this.az = z; this.h = this.ah = h; this.weg = 0; };
  Lauf.prototype = {
    zu:function (t0, t1, x, z, h) {
      const q = Object.assign(art(this, {x, z, h}), {t0, t1:Math.max(t1, t0 + 1e-3), x:this.x, z:this.z, h0:this.h, h1:h, w0:this.weg}); if (q.ht != null) q.k1 = 0.34 + 0.32 * Math.abs(q.ht - q.h0) / Math.max(q.dh, 1e-3); q.len = q.D + 0.22 * q.dh; q.g = W(q.len / 0.3); q.v = clamp(q.len / (q.t1 - q.t0) * 1.2, 0.5, 2.25);
      this.l.push(q); this.x = x; this.z = z; this.h = h; this.weg += q.len; return this; },
    at:function (t, o) {
      const l = this.l; let a = 0, b = l.length - 1; o.gehen = 0; o.schwung = 1; o.richt = 0; if (b < 0 || t <= l[0].t0) { o.x = this.ax; o.z = this.az; o.h = this.ah; o.weg = 0; o.tempo = 1.3; return o; }
      while (a < b) { const m = (a + b + 1) >> 1; if (l[m].t0 <= t) a = m; else b = m - 1; } const q = l[a], d = q.t1 - q.t0, k = clamp((t - q.t0) / d, 0, 1); let e = W(k), r;
      if (q.ht == null) { o.h = lerp(q.h0, q.h1, e); r = Math.abs(q.h1 - q.h0) * e; } else { const u = Math.abs(q.ht - q.h0) > 1.4 ? 0.1 : 0, e1 = W(k / q.k1), e2 = W((k - q.k1) / (1 - q.k1)); e = W((k - u) / (1 - u)); o.h = q.h0 + (q.ht - q.h0) * e1 + (q.h1 - q.ht) * e2; r = Math.abs(q.ht - q.h0) * e1 + Math.abs(q.h1 - q.ht) * e2; }
      o.x = q.x + q.dx * e; o.z = q.z + q.dz * e; o.weg = q.w0 + q.D * e + 0.22 * r; o.tempo = q.v; o.gehen = q.g * W(Math.min(k, 1 - k) * d / 0.22); o.schwung = W(Math.min(k, 1 - k) * d / 0.55); // die Arme kommen langsamer nach als die Füße
      if (q.hr != null) o.richt = wrap(q.hr - o.h); return o; }
  };

  /* ---------- Träger ----------
     Auftrag j: t Zeit zum Zugreifen, gr greifen, tr tragen, ab ablegen (Sekunden), A und B Standorte {x, z, h}, von und nach Lage vom Stück {x, y, z, ry, rz},
     w h d Größe, vor Abstand vom Körper, hoch Höhe der Mitte beim Tragen, heb so lange dauert das Anheben, los wie lange vor dem Ende die Hände loslassen, zug und zugE so weit greifen die Hände am Anfang und am Ende näher am Körper, nahe: die ganze Zeit,
     schub: am Ende steht das Stück erst auf, dann schieben es die flachen Hände an der Vorderseite bis an seinen Platz. schraeg 0 bis 1: ein tiefes Stück geht schon beim Senken nach vorn, damit die Knie frei bleiben
     opt: heim {x, z, h}, ende dorthin geht es nach dem letzten Stück (sonst heim, false: sie bleibt dort stehen), hoehe(x, z) Höhe vom Körper, ruhe Handlung davor und danach, frei Handlung ohne Last, last Handlung mit Last, vL und vF Gehtempo mit und ohne Last, knie: so weit geht sie beim Bücken in die Knie (0 bis 1) */
  T.traeger = (jobs, opt) => {
    const heim = opt.heim, L = new Lauf(heim.x, heim.z, heim.h), n = jobs.length, _p = {}, _a = {}, _b = {};
    jobs.forEach((j, i) => {
      j.e = j.t + j.gr + j.tr + j.ab; const dh = j.B.h - j.A.h, frei = i ? jobs[i - 1].e + 0.04 : -1e9, bis = j.t - 0.1, d = dauer(L, j.A, opt.vF), t0 = Math.max(frei, i ? frei : bis - d);
      L.zu(t0, Math.min(bis, Math.max(t0 + d, t0 + 0.3)), j.A.x, j.A.z, j.A.h); L.zu(j.t + j.gr, j.t + j.gr + j.tr, j.B.x, j.B.z, j.B.h);
      // Drehung vom Stück: es dreht mit der Person mit. Eine Kiste sieht nach einer halben Drehung gleich aus
      const ziel = j.von.ry + dh; let best = 1e9; for (let m = -4; m <= 4; m++) { const r = j.nach.ry + m * PI, w = Math.abs(r - ziel) + 0.01 * Math.abs(r - j.von.ry); if (w < best - 1e-9) { best = w; j.ryE = r; j.rzE = (m & 1 ? -1 : 1) * (j.nach.rz || 0); } } j.los = j.los == null ? 0.12 : j.los; j.zug = j.zug || 0; j.zugE = j.zugE || 0;
    });
    const letzte = n ? jobs[n - 1].e + 0.04 : 0; if (n) { const da = opt.ende === false, e = da ? L : opt.ende || heim, z = {x:e.x, z:e.z, h:da ? L.h : nah(e.h, L.h)}; L.zu(letzte, letzte + (da ? 0.22 : dauer(L, z, opt.vF)), z.x, z.z, z.h); }
    const S = {jobs, lauf:L, t0:n ? L.l[0].t0 : 0, t1:n ? L.l[L.l.length - 1].t1 : 0};
    // Lage vom Stück j zur Zeit t. Gibt zurück: 0 liegt noch, 1 in der Hand, 2 abgelegt
    const lage = S.lage = (j, t, a) => {
      const v = t - j.t - j.gr, von = j.von, zu = j.nach; if (v <= 0) { a.x = von.x; a.y = von.y; a.z = von.z; a.ry = von.ry; a.rz = von.rz || 0; return 0; } if (v >= j.tr + j.ab) { a.x = zu.x; a.y = zu.y; a.z = zu.z; a.ry = j.ryE; a.rz = j.rzE; return 2; }
      const p = L.at(t, _p), del = j.ryE - von.ry - j.B.h + j.A.h, e1 = W((v - 0.1) / 0.5), y1 = W(v / (j.heb || 0.34)), sb = j.schub, ss = 0.42 - 0.62 * (j.schraeg || 0), e2 = sb ? W((v - j.tr - ss * j.ab) / ((1 - ss) * j.ab)) : W((v - j.tr + 0.3) / (j.ab + 0.16)), y2 = sb ? W((v - j.tr + 0.14) / (0.44 * j.ab + 0.14)) : W((v - j.tr - 0.2 * j.ab) / (0.8 * j.ab)), er = Math.abs(del) > 0.95 ? W(v / (sb ? j.tr : j.tr + j.ab)) : sb ? W((v - j.tr + 0.5) / 0.4) : e2;
      a.x = lerp(lerp(von.x, p.x + Math.cos(p.h) * j.vor, e1), zu.x, e2); a.z = lerp(lerp(von.z, p.z - Math.sin(p.h) * j.vor, e1), zu.z, e2); a.y = lerp(lerp(von.y, j.hoch, y1), zu.y, y2); a.ry = von.ry + p.h - j.A.h + del * er; a.rz = lerp((von.rz || 0) * (1 - e1), j.rzE, e2); return 1; };
    const aktuell = t => { let i = 0; while (i < n - 1 && t >= jobs[i].e + 0.45) i++; return i; };
    const griff = (j, t) => W((t - j.t + 0.32) / 0.36) * (1 - W((t - j.e + j.los) / 0.34));
    // Setzt Ort, Schritte, Haltung, Hände und Blick. Davor muss o frisch sein (setz). Gibt false, wenn die Person noch oder schon in Ruhe ist
    S.person = (t, o) => {
      if (!n) return false; L.at(t, o); if (opt.hoehe) o.y = opt.hoehe(o.x, o.z); if (t <= S.t0) { o.act = opt.ruhe; return false; }
      if (t >= S.t1) { o.act = opt.ruhe; if (t < S.t1 + WX) { o.act2 = opt.frei; o.k2 = 0; o.mix = 1 - (t - S.t1) / WX; } return false; }
      const i = aktuell(t), j = jobs[i], g = griff(j, t), u = j.schub ? W((t - j.t - j.gr - j.tr - 0.14 * j.ab) / (0.32 * j.ab)) : 0; o.act = opt.frei; if (t < S.t0 + WX) { o.act2 = opt.ruhe; o.k2 = 0; o.mix = 1 - (t - S.t0) / WX; } else if (g > 0 && opt.last !== opt.frei) { o.act = u >= 1 ? 'druecken' : opt.last; if (g < 1) { o.act2 = opt.frei; o.k2 = 0; o.mix = 1 - g; } else if (u > 0 && u < 1) { o.act2 = 'druecken'; o.k2 = 0; o.mix = u; } }
      lage(j, t, _a); if (opt.knie != null) o.knie = opt.knie;
      if (g > 0) { // Hände links und rechts an die Seiten vom Stück, quer zur Blickrichtung
        const dx = _a.x - o.x, dz = _a.z - o.z, l = Math.hypot(dx, dz), q = l > 0.15 ? M.heading(dx, dz) : o.h, b = q - _a.ry, half = Math.min(j.w / 2 / Math.max(Math.abs(Math.sin(b)), 1e-3), j.d / 2 / Math.max(Math.abs(Math.cos(b)), 1e-3)) + 0.012, v = t - j.t - j.gr, an = 1 - W(v / 0.45), ab = W((v - j.tr) / (0.7 * j.ab)), z = Math.max(j.zug * an + j.zugE * ab, j.nahe || 0), x = _a.x - Math.cos(q) * z, zz = _a.z + Math.sin(q) * z, y = _a.y + j.h * (0.05 + 0.19 * Math.max(an, ab)), sx = Math.sin(q) * half, sz = Math.cos(q) * half;
        o.hl = zuPerson(o, x - sx, y, zz - sz); o.hr = zuPerson(o, x + sx, y, zz + sz); o.griff = g;
        if (u > 0) { const tf = Math.min(j.w / 2 / Math.max(Math.abs(Math.cos(b)), 1e-3), j.d / 2 / Math.max(Math.abs(Math.sin(b)), 1e-3)) + 0.028, lat = Math.min(0.6 * half, 0.2), bo = 0.05 * Math.sin(PI * u), fx = _a.x - Math.cos(q) * tf, fz = _a.z + Math.sin(q) * tf, fy = _a.y + clamp(o.y + 0.95 - _a.y, 0, 0.3) * j.h; [o.hl, o.hr].forEach((H, k) => { const s = k ? 1 : -1, F = zuPerson(o, fx + s * Math.sin(q) * lat, fy, fz + s * Math.cos(q) * lat); H[0] = lerp(H[0], F[0], u) - bo; H[1] = lerp(H[1], F[1], u); H[2] = lerp(H[2], F[2], u) + s * bo; }); } }
      // Blick: erst zum Stück, nach dem Ablegen weiter zum nächsten
      let bx = _a.x, by = _a.y, bz = _a.z, w = 0; if (i && t < jobs[i - 1].e + 0.95) { lage(jobs[i - 1], t, _b); w = 1 - W((t - jobs[i - 1].e - 0.05) / 0.6); } else if (i < n - 1 && t > j.e + 0.05) { lage(jobs[i + 1], t, _b); w = W((t - j.e - 0.05) / 0.6); } if (w > 0) { bx = lerp(bx, _b.x, w); by = lerp(by, _b.y, w); bz = lerp(bz, _b.z, w); }
      o.blick = zuPerson(o, bx, by, bz); o.blickK = W((t - S.t0) / 0.6) * (1 - W((t - jobs[n - 1].e) / 0.5)); return true; };
    return S;
  };
})(typeof window !== 'undefined' ? window : this);
