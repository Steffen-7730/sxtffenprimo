/* A300F.people: Figuren mit Gelenken. Reines THREE r128, keine Modell Dateien.
   Blick nach +x, oben +y, linke Körperseite ist minus z. Maße in Metern, Füße bei y = 0.
   Der Körper ist ein einziges SkinnedMesh mit weichen Gewichten. P.pose(o) ist eine reine Funktion von o.
   Eigene Knochenrechnung: pose() schreibt die Matrizen direkt in das Skeleton, es gibt keine Bone Objekte. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {};
  if (typeof THREE === 'undefined' || !A.kit) { A.people = null; return; }
  const kit = A.kit, CLS = kit.CLS, PI = Math.PI, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max;
  const clamp = kit.clamp, mix = kit.mix, smooth = kit.smooth, ease = kit.ease, C45 = Math.SQRT1_2;
  const H0 = 1.76; // alle Formen unten gelten für diese Größe und werden dann skaliert

  /* ---------- Knochen: Mitte 0 bis 4, dann je Seite 18 (links ab 5, rechts ab 23) ---------- */
  const BECKEN = 0, LENDE = 1, BRUST = 2, HALS = 3, KOPF = 4, L0 = 5, NS = 18, NB = L0 + 2 * NS;
  const CLAV = 5, OBA = 6, OBB = 7, ELL = 8, UNA = 9, UNB = 10, HAND = 11, FI1 = 12, FI2 = 13, ZE1 = 14, ZE2 = 15, DAU = 16, OSA = 17, OSB = 18, KNIE = 19, USB = 20, FUSS = 21, ZEHE = 22;

  function masse(def) {
    const h = def.h || H0, s = h / H0, br = clamp(def.breit || 1, 0.85, 1.2), w = def.figur ? def.figur === 'w' : !def.bart && /zopf|dutt|lang/.test(def.frisur || '');
    const sz = 0.178 * (0.45 + 0.55 * br) * (w ? 0.945 : 1), hz = 0.092 * (0.6 + 0.4 * br), hs = 1.04 * Math.pow(1 / s, 0.45) * (w ? 0.975 : 1);
    const D = {h, s, br, w, sz, hz, hs, kinn:H0 - 0.2335 * hs, l1:0.285, l2:0.25, l3:0.42, l4:0.41, knoechel:0.085};
    // Bindelage: Arme 45 Grad abgespreizt, Beine gerade. zo nach außen positiv
    const J = D.J = [];
    const set = (i, x, y, zo) => { J[i] = [x, y, zo]; };
    set(BECKEN, 0, 0.93, 0); set(LENDE, -0.006, 1.04, 0); set(BRUST, -0.012, 1.18, 0); set(HALS, -0.022, 1.455, 0); set(KOPF, -0.004, 1.545, 0);
    const a = t => [-0.012, 1.402 - C45 * t, sz + C45 * t], arm = (i, t) => { const p = a(t); set(i, p[0], p[1], p[2]); };
    D.arm = a;
    set(CLAV, -0.005, 1.402, 0.03); arm(OBA, 0); arm(OBB, 0); arm(ELL, D.l1); arm(UNA, D.l1); arm(UNB, D.l1 + 0.17); arm(HAND, D.l1 + D.l2);
    const hp = (x, y, z) => { const p = a(D.l1 + D.l2 + x); return [p[0] + y, p[1] - C45 * z, p[2] - C45 * z]; }; D.hp = hp; // Handraum: x Finger, y Daumenseite, z zur Handfläche
    const hset = (i, x, y, z) => { const p = hp(x, y, z); set(i, p[0], p[1], p[2]); };
    hset(FI1, 0.088, 0, 0); hset(FI2, 0.125, 0, 0); hset(ZE1, 0.088, 0.028, 0); hset(ZE2, 0.127, 0.028, 0); hset(DAU, 0.022, 0.026, 0.008);
    set(OSA, 0, 0.915, hz); set(OSB, 0, 0.915, hz); set(KNIE, 0, 0.495, hz); set(USB, 0, 0.495, hz); set(FUSS, 0, 0.085, hz); set(ZEHE, 0.125, 0.022, hz);
    // Bindeorte in m, links z negativ
    const b = D.b = new Float64Array(3 * NB);
    for (let i = 0; i < 23; i++) { const p = J[i]; b[i * 3] = p[0] * s; b[i * 3 + 1] = p[1] * s; b[i * 3 + 2] = -p[2] * s; if (i >= L0) { const k = (i + NS) * 3; b[k] = p[0] * s; b[k + 1] = p[1] * s; b[k + 2] = p[2] * s; } }
    return D;
  }

  /* ---------- Netz: Gitter mit Farbe je Feld, Knochen Gewichten und gemeinsamen glatten Normalen ---------- */
  let stilNr = 0;
  function stil(hex, cls, glow, f) { const c = new THREE.Color(hex), k = CLS[cls || 'fabric']; f = f || 1; stilNr = (stilNr + 1) % 250; return {id:stilNr, r:c.r * f, g:c.g * f, b:c.b * f, m:[k[0], k[1], k[2], glow != null ? glow : k[3]]}; }
  function mischHex(a, b, k) { const x = new THREE.Color(a).lerp(new THREE.Color(b), k); return x.getHex(); }
  function Netz() { this.p = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.i = []; this.kn = []; this.nn = []; this.map = new Map(); }
  Netz.prototype = {
    /* P: Reihen von Punkten [x, y, z nach außen]. W: je Reihe oder je Punkt [Knochen, Gewicht, ...]. st: Stil oder f(r, s), leer = Loch.
       Außen ist, wenn s von vorne über außen nach hinten läuft und r nach oben. Sonst o.um. o.m = rechte Seite */
    gitter:function (P, W, st, o) {
      o = o || {}; const R = P.length, C = P[0].length, S = o.zu ? C : C - 1, m = !!o.m, gr = o.gr || 1, um = !!o.um !== m, ids = new Map(), T = this;
      const ecke = (r, s, q) => {
        const key = (r * 64 + s) * 256 + q.id; let v = ids.get(key); if (v !== undefined) return v;
        const a = P[r][s], z = m ? a[2] : -a[2], g = o.ao ? o.ao(r, s, a) : 1, w = Array.isArray(W[r][0]) ? W[r][s] : W[r]; v = T.kn.length;
        T.p.push(a[0], a[1], z); T.c.push(q.r * g, q.g * g, q.b * g); T.m.push(q.m[0], q.m[1], q.m[2], q.m[3]);
        for (let k = 0; k < 4; k++) { const b = w[k * 2]; T.si.push(b === undefined ? 0 : b >= L0 && m ? b + NS : b); T.sw.push(w[k * 2 + 1] || 0); }
        const kk = (((Math.round(a[0] * 4000) + 4000) * 16384 + Math.round(a[1] * 4000) + 2000) * 16384 + Math.round(z * 4000) + 8000) * 64 + gr; let n = T.map.get(kk);
        if (n === undefined) { n = T.nn.length / 3; T.nn.push(0, 0, 0); T.map.set(kk, n); }
        T.kn.push(n); ids.set(key, v); return v;
      };
      for (let r = 0; r < R - 1; r++) for (let s = 0; s < S; s++) {
        const q = typeof st === 'function' ? st(r, s) : st; if (!q) continue; const s1 = (s + 1) % C, a = ecke(r, s, q), b = ecke(r, s1, q), c = ecke(r + 1, s1, q), d = ecke(r + 1, s, q);
        const ac = this.weite(a, c), bd = this.weite(b, d);
        if (ac <= bd + 1e-7) { if (um) { this.dreieck(a, c, b); this.dreieck(a, d, c); } else { this.dreieck(a, b, c); this.dreieck(a, c, d); } }
        else if (um) { this.dreieck(a, d, b); this.dreieck(b, d, c); } else { this.dreieck(a, b, d); this.dreieck(b, c, d); }
      }
      return this;
    },
    weite:function (a, b) { const p = this.p, x = p[a * 3] - p[b * 3], y = p[a * 3 + 1] - p[b * 3 + 1], z = p[a * 3 + 2] - p[b * 3 + 2]; return x * x + y * y + z * z; },
    dreieck:function (a, b, c) {
      const k = this.kn, A1 = k[a], B1 = k[b], C1 = k[c]; if (A1 === B1 || B1 === C1 || A1 === C1) return; const p = this.p, n = this.nn;
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      n[A1 * 3] += x; n[A1 * 3 + 1] += y; n[A1 * 3 + 2] += z; n[B1 * 3] += x; n[B1 * 3 + 1] += y; n[B1 * 3 + 2] += z; n[C1 * 3] += x; n[C1 * 3 + 1] += y; n[C1 * 3 + 2] += z;
      this.i.push(a, b, c);
    },
    geometrie:function (s) {
      const n = this.kn.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      for (let k = 0; k < n; k++) {
        const x = this.p[k * 3], y = this.p[k * 3 + 1], z = this.p[k * 3 + 2], q = this.kn[k] * 3, a = this.nn[q], b = this.nn[q + 1], c = this.nn[q + 2], l = sqrt(a * a + b * b + c * c) || 1;
        pos[k * 3] = x * s; pos[k * 3 + 1] = y * s; pos[k * 3 + 2] = z * s; nor[k * 3] = a / l; nor[k * 3 + 1] = b / l; nor[k * 3 + 2] = c / l; uv[k * 2] = x + z; uv[k * 2 + 1] = y;
      }
      const g = new THREE.BufferGeometry(), at = (name, arr, k) => g.setAttribute(name, new THREE.BufferAttribute(arr, k));
      at('position', pos, 3); at('normal', nor, 3); at('uv', uv, 2); at('color', new Float32Array(this.c), 3); at('aM', new Float32Array(this.m), 4);
      at('skinIndex', new Uint8Array(this.si), 4); at('skinWeight', new Float32Array(this.sw), 4); g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1)); return g;
    }
  };

  /* ---------- Körperteile ---------- */
  const beide = f => { f(0); f(1); };
  const G2R = PI / 180;

  function beine(N, D, S) {
    const hz = D.hz, bk = D.br * (D.w ? 1.02 : 1), dk = 0.35 + 0.65 * D.br;
    const OUT = [0, 26, 52, 78, 104, 130, 155, 180], BW = [-35, 0, 36, 72, 108, 144, 180, 215, 245, 270, 295];
    const oben = (y, a, f, b) => { const r = OUT.map(w => { const c = cos(w * G2R), q = sin(w * G2R); return [c > 0 ? f * dk * Math.pow(c, 0.85) : -b * dk * Math.pow(-c, 0.85), y, a * bk * Math.pow(q, 0.85)]; }); r.push([-b * 0.5, y, 0], [0, y, 0], [f * 0.5, y, 0]); return r; };
    const ring = (y, cx, rf, rb, ro, ri, dz) => BW.map(w => { const c = cos(w * G2R), q = sin(w * G2R); return [cx + (c > 0 ? rf : rb) * c * dk, y, hz + (dz || 0) + (q > 0 ? ro : ri) * q * dk]; });
    const P = [
      oben(1.0, 0.156, 0.102, 0.106), oben(0.93, 0.166, 0.104, 0.117), oben(0.865, 0.172, 0.103, 0.124), null,
      ring(0.735, 0, 0.090, 0.092, 0.080, 0.080), ring(0.63, 0.003, 0.082, 0.080, 0.074, 0.070), ring(0.55, 0.005, 0.072, 0.068, 0.067, 0.062), ring(0.495, 0.007, 0.070, 0.062, 0.063, 0.058), ring(0.44, 0.002, 0.064, 0.063, 0.061, 0.056),
      ring(0.33, -0.006, 0.062, 0.069, 0.060, 0.055), ring(0.28, -0.007, 0.060, 0.066, 0.058, 0.054), ring(0.17, -0.004, 0.058, 0.060, 0.055, 0.053), ring(0.07, 0.004, 0.072, 0.064, 0.058, 0.056), ring(0.074, 0.002, 0.052, 0.050, 0.045, 0.045)
    ];
    // Schritt: außen schon Bein, innen auf der Mittelebene
    const k = ring(0.80, 0, 0.096, 0.112, 0.084, 0.084); k[0] = [0.078 * dk, 0.812, 0]; k[7] = [-0.092 * dk, 0.80, 0]; k[8] = [-0.05, 0.787, 0]; k[9] = [0, 0.784, 0]; k[10] = [0.045, 0.792, 0]; P[3] = k;
    const M = [BECKEN, 1], W = [M, [], [], [], [], [OSB, 1], [OSB, 0.85, KNIE, 0.15], [KNIE, 1], [USB, 0.85, KNIE, 0.15], [USB, 1], [USB, 1], [USB, 1], [USB, 0.75, FUSS, 0.25], [USB, 0.75, FUSS, 0.25]];
    for (let s = 0; s < 11; s++) {
      const mitte = s === 0 || s >= 7, rand = s === 1 || s === 6 ? 0.55 : 1;
      W[1][s] = mitte ? M : [BECKEN, 1 - 0.28 * rand, OSA, 0.28 * rand]; W[2][s] = mitte ? M : [BECKEN, 1 - 0.68 * rand, OSA, 0.68 * rand];
      W[3][s] = mitte ? M : [BECKEN, 1 - 0.88 * rand, OSA, 0.56 * rand, OSB, 0.32 * rand]; W[4][s] = mitte ? [OSA, 0.35, OSB, 0.65] : [OSA, 0.2, OSB, 0.8];
    }
    const ao = (r, s, a) => (s >= 7 || s === 0 ? 0.8 : 1) * (r < 3 ? 0.82 : r === 3 ? 0.9 : 1) * (r >= 12 ? 0.85 : 1);
    beide(m => N.gitter(P, W, (r, s) => r < 3 ? (s < 7 ? S.hose : null) : r === 9 && !D.uni ? S.refl : r === 12 ? S.innen : (r === 6 || r === 7) && (s <= 2 || s === 10) ? S.knie : S.hose, {zu:true, um:true, m, ao, gr:1}));
    // Seitentasche am Oberschenkel
    if (!D.uni) beide(m => {
      const x0 = -0.045, x1 = 0.055, y0 = 0.60, y1 = 0.735, z = v => hz + (v > 0.67 ? 0.080 : 0.073) * dk, e = 0.009;
      const Q = [[[x1 + 0.004, y0 - 0.004, z(y0) - 0.012], [x1 + 0.004, y1 + 0.004, z(y1) - 0.014], [x0 - 0.004, y1 + 0.004, z(y1) - 0.012], [x0 - 0.004, y0 - 0.004, z(y0) - 0.012]], [[x1, y0, z(y0) + e], [x1, y1, z(y1) + e - 0.004], [x0, y1, z(y1) + e - 0.004], [x0, y0, z(y0) + e]]];
      N.gitter(Q, [[OSB, 1], [OSB, 1]], S.hoseD, {zu:true, um:true, m, gr:9}); N.gitter([[Q[1][0], Q[1][1]], [Q[1][3], Q[1][2]]].map(r => r), [[OSB, 1], [OSB, 1]], S.hose, {m, um:true, gr:10});
    });
  }

  function schuhe(N, D, S) {
    const O = [[0.208, 0.004], [0.186, 0.033], [0.135, 0.049], [0.07, 0.045], [-0.01, 0.037], [-0.066, 0.030], [-0.088, 0], [-0.066, -0.029], [-0.01, -0.033], [0.07, -0.038], [0.135, -0.046], [0.188, -0.031]], n = O.length, hz = D.hz;
    const reihe = (y, f, g) => O.map((o, k) => [0.055 + (o[0] - 0.055) * f, typeof y === 'function' ? y(o[0], k) : y, hz + o[1] * (g || f)]);
    const spann = [[0.150, 0.070, 0.004], [0.135, 0.076, 0.024], [0.085, 0.088, 0.034], [0.045, 0.098, 0.040], [-0.01, 0.104, 0.040], [-0.06, 0.106, 0.026], [-0.078, 0.108, 0], [-0.06, 0.106, -0.026], [-0.01, 0.104, -0.038], [0.045, 0.098, -0.036], [0.085, 0.088, -0.030], [0.135, 0.076, -0.021]];
    const P = [reihe(0, 0.965), reihe(0.03, 1), reihe(0.03, 0.965), reihe(x => 0.056 + (x > 0.1 ? 0.002 : 0.012), 0.955), spann.map(q => [q[0], q[1], hz + q[2]]), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(k => { const w = k / 12 * 2 * PI, c = cos(w); return [-0.012 + (c > 0 ? 0.062 : 0.052) * c, 0.135, hz + 0.040 * sin(w)]; })];
    const gw = P.map(r => r.map(a => { const k = smooth(0.085, 0.155, a[0]); return k <= 0 ? [FUSS, 1] : k >= 1 ? [ZEHE, 1] : [FUSS, 1 - k, ZEHE, k]; }));
    beide(m => {
      N.gitter([P[0], P[1]], [gw[0], gw[1]], S.sohle, {zu:true, m, gr:2}); N.gitter([P[2], P[3], P[4], P[5]], [gw[2], gw[3], gw[4], gw[5]], S.schuh, {zu:true, m, gr:3, ao:r => r === 3 ? 0.6 : 1});
      const c = O.map(() => [0.055, 0, hz]); N.gitter([c, P[0]], [[FUSS, 1], gw[0]], S.sohle, {zu:true, m, gr:4});
    });
  }

  // Weiche Gewichte am Rumpf nach Höhe, oben mit Schulter, unten mit Oberschenkel
  function wRumpf(a, ohneBein) {
    const y = a[1], z = abs(a[2]), k1 = smooth(0.96, 1.11, y), k2 = smooth(1.10, 1.27, y), c = smooth(0.05, 0.17, z) * smooth(1.27, 1.43, y) * 0.8, L = [];
    const h = 1 - k1, o = ohneBein ? 0 : h * smooth(0.95, 0.83, y) * smooth(0.02, 0.09, z) * 0.55; if (h - o > 0.001) L.push(BECKEN, h - o); if (o > 0.001) L.push(OSA, o);
    if (k1 * (1 - k2) > 0.001) L.push(LENDE, k1 * (1 - k2)); if (k1 * k2 * (1 - c) > 0.001) L.push(BRUST, k1 * k2 * (1 - c)); if (k1 * k2 * c > 0.001) L.push(CLAV, k1 * k2 * c); return L;
  }

  function rumpf(N, D, S) {
    const u = D.uni, bz = D.sz / 0.178, bd = 0.25 + 0.75 * D.br, bauch = max(0, D.br - 1.02) * 0.35;
    // Schnitt in der Höhe y: halbe Breite, Tiefe vorne, Tiefe hinten, Mitte
    const SY = u ? [[0.80, 0.190, 0.124, 0.140, 0], [0.87, 0.187, 0.122, 0.140, 0], [0.96, 0.176, 0.117, 0.122, 0], [1.08, 0.164, 0.113, 0.110, 0], [1.20, 0.172, 0.126, 0.118, -0.003], [1.30, 0.176, 0.128, 0.122, -0.006]]
      : [[0.86, 0.197, 0.130, 0.152, 0], [0.96, 0.189, 0.127, 0.134, 0], [1.08, 0.180, 0.124, 0.116, 0], [1.20, 0.181, 0.130, 0.120, -0.003], [1.30, 0.180, 0.130, 0.124, -0.006]];
    const sec = y => { let k = 0; while (k < SY.length - 2 && y > SY[k + 1][0]) k++; const a = SY[k], b = SY[k + 1], q = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), r = a.map((v, i) => mix(v, b[i], q)); if (D.w) { r[1] *= 1 - 0.05 * smooth(0.95, 1.08, y) * (1 - smooth(1.12, 1.3, y)); r[2] += 0.012 * smooth(1.12, 1.24, y); } r[2] += bauch * smooth(0.86, 1.02, y) * (1 - smooth(1.1, 1.3, y)); return r; };
    const zv = u ? y => [0.017, mix(0.020, 0.046, smooth(1.10, 1.32, y)), 0.086, 0.135] : () => [0.008, 0.044, 0.084, 0.133];
    const reihe = y => { const q = sec(y), a = q[1] * bz, n = 2.7, vx = z => q[4] + q[2] * bd * Math.pow(1 - Math.pow(min(1, z / a), n), 1 / n), hx = z => q[4] - q[3] * bd * Math.pow(1 - Math.pow(min(1, z / a), n), 1 / n), Z = zv(y), R = [];
      Z.forEach(z => { const zz = z < 0.03 ? z : z * bz; R.push([vx(zz), y, zz]); }); const e = w => { const c = cos(w), s = sin(w); return [q[4] + (c > 0 ? q[2] : q[3]) * bd * Math.sign(c) * Math.pow(abs(c), 2 / n), y, a * Math.pow(s, 2 / n)]; };
      R.push(e(56 * G2R), e(PI / 2), e(124 * G2R)); [0.133, 0.084, 0].forEach(z => R.push([hx(z * bz), y, z * bz])); return R; };
    const Y = u ? [0.80, 0.88, 0.97, 1.08, 1.16, 1.235] : [0.862, 0.935, 0.985, 1.112, 1.162, 1.235], U = Y.map(reihe), w = a => wRumpf(a);
    const naht = S.weste;
    const farbe = u ? (r, s) => r === 4 && s === 0 ? S.hemd : S.weste : (r, s) => r === 1 || r === 3 ? S.refl : naht;
    const ao = (r, s, a) => (s === 5 ? 0.84 : s === 4 || s === 6 ? 0.93 : 1) * (a[1] < 0.9 ? 0.93 : 1);
    // Oberteil vorne und hinten: Spalten wie unten, oben bis zur Schulter
    const X = (x, y, z) => [x > 0 ? x * bd : x * bd, y, z < 0.03 && !u ? z : z * bz], r5 = U[5];
    const V = [r5.slice(0, 5),
      [X(0.123, 1.278, u ? 0.019 : 0.008), X(0.121, 1.288, u ? 0.040 : 0.043), X(0.116, 1.300, 0.084), X(0.099, 1.305, 0.132), X(0.074, 1.305, 0.158)],
      [X(0.116, 1.312, u ? 0.020 : 0.008), X(0.110, 1.340, u ? 0.047 : 0.040), X(0.101, 1.366, 0.081), X(0.083, 1.368, 0.129), X(0.058, 1.366, 0.153)],
      [X(0.105, 1.346, u ? 0.018 : 0.008), X(0.088, 1.394, 0.036), X(0.058, 1.430, 0.079), X(0.046, 1.423, 0.127), X(0.030, 1.412, 0.158)],
      [X(0.105, 1.346, u ? 0.018 : 0.008), X(0.046, 1.443, 0.062), X(-0.010, 1.466, 0.077), X(-0.012, 1.456, 0.126), X(-0.014, 1.440, 0.168)]];
    const HI = [r5.slice(6), [X(-0.090, 1.305, 0.160), X(-0.112, 1.305, 0.130), X(-0.128, 1.305, 0.083), X(-0.132, 1.305, 0)], [X(-0.084, 1.365, 0.155), X(-0.108, 1.368, 0.127), X(-0.123, 1.370, 0.081), X(-0.128, 1.372, 0)],
      [X(-0.056, 1.412, 0.159), X(-0.074, 1.426, 0.126), X(-0.087, 1.437, 0.079), X(-0.103, 1.432, 0)], [V[4][4], V[4][3], V[4][2], X(-0.084, 1.464, 0)]];
    const wr = R => R.map(r => r.map(w)), WU = wr(U), WV = wr(V), WH = wr(HI);
    beide(m => {
      N.gitter(U, WU, farbe, {m, ao});
      N.gitter(V, WV, (r, s) => r === 3 && s === 0 ? null : u ? (s === 0 ? S.hemd : S.weste) : s === 2 ? S.refl : S.weste, {m, ao:(r, s) => s === 4 ? 0.86 : 1});
      N.gitter(HI, WH, (r, s) => !u && s === 1 ? S.refl : S.weste, {m, ao:(r, s) => s === 0 ? 0.86 : 1});
      // Saum unten nach innen
      const f = U[0], g = f.map(a => [a[0] * 0.86, a[1] + 0.012, a[2] * 0.88]); N.gitter([f, g], [WU[0], WU[0]], S.kante, {m, um:true, gr:5});
      // Kante am Armloch
      const A1 = [V[0][4], V[1][4], V[2][4], V[3][4], V[4][4], HI[3][0], HI[2][0], HI[1][0], HI[0][0], U[5][5]], A2 = A1.map(a => [mix(a[0], -0.01, 0.1), mix(a[1], 1.36, 0.1), a[2] - 0.016]), wa = A1.map(w);
      N.gitter([A1, A2], [wa, wa], S.kante, {zu:true, m, um:true, gr:5});
    });
    // Reißverschluss in der Mitte (Uniform: Hemd und Krawatte)
    const mitte = [].concat(U.map(r => r[0]), [V[1][0], V[2][0], V[3][0]], u ? [[0.068, 1.385, 0.015], [0.050, 1.432, 0.012]] : []), zP = mitte.map(a => [[a[0] + 0.002, a[1], -a[2] - 0.0025], [a[0] + 0.002, a[1], a[2] + 0.0025]]), zW = mitte.map(a => [w(a), w(a)]);
    N.gitter(zP, zW, u ? r => r < 4 ? S.weste : S.krawatte : S.reiss, {m:1, gr:6});
    // Kragen: stehendes Band um den Halsausschnitt
    const K = [V[3][0], V[3][1], V[4][1], V[4][2], X(-0.056, 1.470, 0.050), HI[4][3]], kw = K.map(a => w(a)), auf = K.map((a, k) => { const h = k > 3 ? 0.036 : k ? 0.026 : 0.004, r = k ? 1.05 : 1; return [-0.02 + (a[0] + 0.02) * r + (k < 3 && k ? 0.008 : 0), a[1] + h, a[2] * r]; }), inn = K.map((a, k) => [-0.02 + (a[0] + 0.02) * 0.93, a[1] + (k ? 0.012 : 0.002), a[2] * 0.93]);
    beide(m => { N.gitter([K, auf, inn], [kw, kw, kw], r => r ? S.kante : S.kragen, {m, gr:7}); });
    // Unterlage: Jacke oder T Shirt im Ausschnitt, bis an den Hals
    const HW = [0, 32, 62, 90, 122, 152, 180].map(x => x * G2R), rg = (y, cx, f, b, z, ne) => HW.map(q => { const c = cos(q); return [cx + (c > 0 ? f : b) * c, y + ne * c, z * sin(q)]; });
    const UL = [rg(1.33, -0.012, 0.108, 0.10, 0.10, -0.03), rg(1.420, -0.018, 0.074, 0.056, 0.074, -0.020), rg(1.456, -0.02, 0.060 * (D.w ? 0.94 : 1), 0.049, 0.057, -0.014), rg(S.stehkragen ? 1.487 : 1.462, -0.02, S.stehkragen ? 0.062 : 0.052, S.stehkragen ? 0.057 : 0.046, S.stehkragen ? 0.060 : 0.050, S.stehkragen ? -0.006 : -0.018)];
    if (S.stehkragen) UL.push(rg(1.480, -0.02, 0.050, 0.050, 0.050, -0.006));
    beide(m => N.gitter(UL, UL.map((r, k) => r.map(a => k < 1 ? w(a) : k < 2 ? [BRUST, 1] : [BRUST, 0.8, HALS, 0.2])), S.unten, {m, gr:8, ao:r => r < 2 ? 0.8 : 1}));
  }

  function arme(N, D, S) {
    const W9 = [0, 40, 80, 120, 160, 200, 240, 280, 320].map(x => x * G2R), dick = 0.45 + 0.55 * D.br, ar = D.arm, sz = D.sz;
    // Ring senkrecht zum Arm bei Länge t. ro außen oben, ri innen, rx Tiefe
    const quer = (t, ro, ri, rx) => { const c = ar(t); return W9.map(q => { const a = cos(q), b = sin(q), r = (b > 0 ? ro : ri) * dick * b; return [c[0] + rx * dick * a, c[1] + C45 * r, c[2] + C45 * r]; }); };
    // Ring zwischen oberem und unterem Punkt in der Frontebene
    const wurzel = (oy, oz, uy, uz, rx) => W9.map(q => { const a = cos(q), b = sin(q) * 0.5 + 0.5; return [-0.012 + rx * a, mix(uy, oy, b), mix(uz, oz, b) - 0.178 + sz]; });
    const nk = !S.lang, H = sin, wA1 = W9.map(q => { const b = H(q); return b > 0.3 ? [CLAV, 0.62, OBA, 0.38] : b < -0.3 ? [BRUST, 0.45, CLAV, 0.3, OBA, 0.25] : [CLAV, 0.45, BRUST, 0.2, OBA, 0.35]; });
    const wA2 = W9.map(q => { const b = H(q); return b > 0.3 ? [CLAV, 0.12, OBA, 0.66, OBB, 0.22] : b < -0.3 ? [BRUST, 0.1, OBA, 0.6, OBB, 0.3] : [CLAV, 0.05, OBA, 0.65, OBB, 0.3]; });
    const Rw = [wurzel(1.425, 0.120, 1.215, 0.128, 0.092), wurzel(1.439, 0.172, 1.222, 0.166, 0.086), wurzel(1.414, 0.232, 1.272, 0.196, 0.067), quer(0.095, 0.058, 0.050, 0.058)];
    const Ww = [[BRUST, 0.4, CLAV, 0.6], wA1, wA2, [OBA, 0.18, OBB, 0.82]], ao = (r, s) => (H(W9[s]) < -0.3 && r < 4 ? 0.78 : 1);
    let P, W, F;
    if (!nk) { // lange Jacke
      P = Rw.concat([quer(0.17, 0.052, 0.047, 0.053), quer(0.235, 0.049, 0.045, 0.050), quer(0.285, 0.049, 0.043, 0.048), quer(0.335, 0.047, 0.043, 0.048), quer(0.42, 0.044, 0.042, 0.045), quer(0.505, 0.037, 0.036, 0.039), quer(0.522, 0.036, 0.035, 0.038), quer(0.518, 0.028, 0.028, 0.030)]);
      W = Ww.concat([[OBB, 1], [OBB, 0.8, ELL, 0.2], [ELL, 1], [UNA, 0.8, ELL, 0.2], [UNA, 0.6, UNB, 0.4], [UNB, 0.9, HAND, 0.1], [UNB, 0.85, HAND, 0.15], [UNB, 0.85, HAND, 0.15]]);
      F = r => r === 9 ? S.jackeD : r === 10 ? S.innen : S.jacke;
      beide(m => N.gitter(P, W, F, {zu:true, um:true, m, ao, gr:11}));
      if (D.uni) beide(m => [0.452, 0.466, 0.480, 0.494].forEach(t => N.gitter([quer(t, 0.0435, 0.0425, 0.0455), quer(t + 0.008, 0.043, 0.042, 0.045)], [[UNA, 0.35, UNB, 0.65], [UNA, 0.35, UNB, 0.65]], S.gold, {zu:true, um:true, m, gr:12})));
    } else { // T Shirt und nackter Arm
      P = Rw.concat([quer(0.165, 0.058, 0.054, 0.060), quer(0.162, 0.040, 0.038, 0.042)]); W = Ww.concat([[OBB, 1], [OBB, 1]]);
      beide(m => N.gitter(P, W, r => r === 4 ? S.innen : S.jacke, {zu:true, um:true, m, ao, gr:11}));
      const Q = [quer(0.12, 0.044, 0.042, 0.045), quer(0.19, 0.043, 0.041, 0.044), quer(0.24, 0.039, 0.038, 0.041), quer(0.285, 0.039, 0.036, 0.040), quer(0.33, 0.041, 0.038, 0.041), quer(0.375, 0.040, 0.037, 0.041), quer(0.46, 0.031, 0.030, 0.033), quer(0.525, 0.025, 0.025, 0.030)];
      beide(m => N.gitter(Q, [[OBB, 1], [OBB, 1], [OBB, 0.8, ELL, 0.2], [ELL, 1], [UNA, 0.8, ELL, 0.2], [UNA, 0.85, UNB, 0.15], [UNA, 0.3, UNB, 0.7], [UNB, 0.85, HAND, 0.15]], S.haut, {zu:true, um:true, m, gr:13}));
    }
  }

  function haende(N, D, S) {
    const hp = D.hp, st = S.hand, hw = D.uni || !S.handschuh ? 0.92 : 1;
    const W6 = [90, 40, -40, -90, -140, 140].map(x => x * G2R); // um die Fingerachse, erster Punkt Daumenseite
    const ring = (x, y, ry, rz, cz) => W6.map(q => { const p = hp(x, (y + ry * sin(q)) * hw, (cz || 0) + rz * cos(q) * hw); return p; });
    // Handteller. Umlauf: Daumenseite, Handfläche, Kleinfinger, Handrücken
    const T = [ring(-0.018, 0, 0.030, 0.027), ring(0.004, 0, 0.029, 0.022), ring(0.040, 0.001, 0.038, 0.019), ring(0.086, 0, 0.041, 0.015), ring(0.092, 0, 0.034, 0.010)];
    beide(m => {
      N.gitter(T, [[UNB, 0.8, HAND, 0.2], [HAND, 0.75, UNB, 0.25], [HAND, 1], [HAND, 1], [HAND, 1]], st, {zu:true, um:false, m, gr:14});
      const finger = (y, l, r, a, b, sp) => { // vier Kanten, zwei Glieder
        const q = (x, k, cz) => [[0, 1], [1, 0], [0, -1], [-1, 0]].map(e => hp(x, (y + sp * (x - 0.088)) * hw + e[1] * r * k, cz + e[0] * r * k * 1.05)), spi = [0, 1, 2, 3].map(() => hp(0.088 + l, (y + sp * l) * hw, 0.006));
        N.gitter([q(0.080, 1, 0), q(0.088 + l * 0.48, 0.98, 0.002), q(0.088 + l * 0.9, 0.80, 0.004), spi], [[HAND, 0.55, a, 0.45], [a, 0.5, b, 0.5], [b, 1], [b, 1]], st, {zu:true, m, gr:15});
      };
      finger(0.0295, 0.074, 0.0102, ZE1, ZE2, 0.06); finger(0.0100, 0.082, 0.0106, FI1, FI2, 0.01); finger(-0.0100, 0.077, 0.0102, FI1, FI2, -0.03); finger(-0.0290, 0.060, 0.0092, FI1, FI2, -0.08);
      // Daumen
      const d = [0.74, 0.60, 0.30], q = (l, r) => { const x = 0.018 + d[0] * l, y = 0.026 + d[1] * l, z = 0.008 + d[2] * l; return [[-0.6, 0.8, 0], [0.12, 0.15, 0.98], [0.6, -0.8, 0], [-0.12, -0.15, -0.98]].map(e => hp(x + e[0] * r, y + e[1] * r, z + e[2] * r)); };
      N.gitter([q(0, 0.0145), q(0.030, 0.0125), q(0.056, 0.0095), q(0.066, 0.0005)], [[HAND, 0.6, DAU, 0.4], [DAU, 1], [DAU, 1], [DAU, 1]], st, {zu:true, m, gr:16});
    });
  }

  /* Kopf: Reihen von unten nach oben. [y vorne, y Seite, y hinten, x vorne, halbe Breite, x hinten, Form]. Nullpunkt: Kinn unten, Ohrachse */
  const KR = [[0.016, 0.046, 0.052, 0.034, 0.036, -0.045, 2], [0.002, 0.032, 0.045, 0.074, 0.050, -0.058, 2], [0.015, 0.044, 0.056, 0.0885, 0.0575, -0.070, 2], [0.034, 0.057, 0.066, 0.0835, 0.0620, -0.080, 2.1], [0.0445, 0.065, 0.074, 0.0905, 0.0640, -0.085, 2.15],
    [0.0515, 0.071, 0.080, 0.0880, 0.0655, -0.088, 2.2], [0.0595, 0.077, 0.087, 0.0935, 0.0665, -0.091, 2.2], [0.073, 0.087, 0.097, 0.0900, 0.0685, -0.094, 2.25], [0.083, 0.095, 0.106, 0.0905, 0.0700, -0.0965, 2.3], [0.101, 0.108, 0.118, 0.0905, 0.0710, -0.098, 2.35],
    [0.118, 0.121, 0.130, 0.0905, 0.0720, -0.0985, 2.4], [0.134, 0.135, 0.143, 0.0960, 0.0740, -0.098, 2.4], [0.160, 0.160, 0.160, 0.0935, 0.0765, -0.094, 2.35], [0.193, 0.191, 0.187, 0.0785, 0.0735, -0.084, 2.15], [0.2205, 0.2195, 0.217, 0.044, 0.0520, -0.055, 2], [0.2310, 0.2310, 0.2310, -0.008, 0, -0.008, 2]];
  const KW = [0, 10, 21, 34, 49, 67, 90, 118, 149, 180].map(x => x * G2R);
  // Nase, Augenhöhlen, Lippen, Kinn: [Reihe, Spalte, dx, dz]
  const KF = [[10, 0, 0.004, 0], [10, 1, -0.003, -0.002], [9, 0, 0.0125, 0], [9, 1, 0.002, -0.003], [8, 0, 0.0220, 0], [8, 1, 0.0075, 0.0005], [7, 0, 0.0095, 0], [7, 1, 0.003, 0], [10, 2, -0.0065, 0], [10, 3, -0.005, 0], [9, 2, -0.0015, 0], [9, 3, 0.0015, 0.001], [9, 4, 0.002, 0.0015], [8, 3, 0.002, 0.001], [8, 4, 0.001, 0.001],
    [11, 1, 0.002, 0], [11, 2, 0.002, 0], [6, 1, 0.001, 0], [6, 2, -0.004, 0], [5, 2, -0.0050, 0, 0.0032], [5, 1, 0, 0, 0.0004], [4, 1, -0.0005, 0, 0.0004], [4, 2, -0.0050, 0, 0.0042], [6, 2, 0, 0, 0.0012], [2, 0, 0.002, 0], [2, 1, 0.001, 0]];

  function kopf(N, D, S, def) {
    const hs = D.hs, w = D.w, xo = 0.002, V = D.var, K = [], bart = !!def.bart, fr = def.frisur || 'kurz', kd = def.kopf || 'ohne', hut = kd === 'helm' || kd === 'kappe' || kd === 'uniformkappe', glatze = fr === 'glatze';
    KR.forEach((q, r) => { const kiefer = r < 5 ? (w ? 0.93 : 1) * V.kiefer : 1, zw = V.kopfB; K.push(KW.map((a, j) => {
      const c = cos(a), s = sin(a), e = 2 / q[6], xc = -0.006, y = a < PI / 2 ? mix(q[0], q[1], smooth(0, 1.45, a)) : mix(q[1], q[2], smooth(1.6, 2.9, a));
      return [xc + (c > 0 ? (q[3] - xc) * Math.pow(c, e) : -(xc - q[5]) * Math.pow(-c, e)), y, q[4] * kiefer * zw * Math.pow(max(0, s), e)]; })); });
    KF.forEach(f => { const p = K[f[0]][f[1]], nase = f[0] >= 7 && f[0] <= 9 && f[1] < 2 ? (w ? 0.84 : 1) * V.nase : 1; p[0] += f[2] * nase; p[2] += f[3]; p[1] += f[4] || 0; });
    const raus = (p, d) => { const x = p[0] + 0.012, y = p[1] - 0.145, z = p[2], l = sqrt(x * x + y * y + z * z) || 1; return [p[0] + x / l * d, p[1] + y / l * d, p[2] + z / l * d]; };
    if (bart) for (let r = 1; r < 8; r++) for (let j = 0; j < 7; j++) { const drin = r <= 3 ? j < 7 : r <= 6 ? j > 1 && j < 7 : false; if (drin) K[r][j] = raus(K[r][j], j === 6 || r === 1 ? 0.002 : r === 6 ? 0.0025 : 0.005); }
    const ab = p => [xo + p[0] * hs, D.kinn + p[1] * hs, p[2] * hs], alle = R => R.map(r => r.map(ab)), WK = [KOPF, 1];
    const an = (j, t) => { const r = min(14, Math.floor(t)), k = t - r, a = K[r][j], b = K[r + 1][j]; return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };
    // Haaransatz je Spalte (Reihe) und Dicke
    const HL = {kurz:[12.9, 12.85, 12.7, 12.4, 11.7, 9.2, 11.2, 6.4, 3.0, 2.6], zopf:[13.1, 13.0, 12.75, 12.3, 11.5, 9.8, 11.3, 6.0, 3.2, 2.8], dutt:[13.1, 13.0, 12.75, 12.3, 11.5, 9.8, 11.3, 6.0, 3.2, 2.8], lang:[13.1, 12.9, 12.5, 12.0, 11.2, 9.0, 8.0, 6.0, 5.0, 5.0]}[fr] || null;
    const haut = (r, s) => {
      if (HL && !glatze) { const g = min(HL[s], HL[s + 1]), g2 = max(HL[s], HL[s + 1]); if (r >= g2 + 0.05 && r >= g) return null; }
      if (bart && ((r >= 1 && r <= 2 && s < 6) || (r === 3 && s < 6) || (r >= 4 && r <= 6 && s >= 2 && s < 6 && !(r === 6 && s > 2 && s < 5)) || (r === 6 || r === 5) && s < 2 || r > 6 && r < 10 && s === 5 && !glatze)) return S.bart;
      if ((r === 4 || r === 5) && s < 2) return S.lippe; return S.haut;
    };
    const ao = (r, s) => (r === 0 ? 0.62 : r === 1 && s < 7 ? 0.86 : 1) * (r === 10 && (s === 2 || s === 1) ? 0.84 : 1) * (r === 7 && s < 3 ? 0.9 : 1) * (r === 5 && s < 3 ? 0.72 : 1);
    const KA = alle(K); beide(m => N.gitter(KA, KA.map(() => WK), haut, {m, ao, gr:20}));
    // Hals
    const HW = [0, 32, 62, 90, 122, 152, 180].map(x => x * G2R), hr = w ? 0.90 : 1, dh = 0.7 + 0.3 * D.br, rg = (y, cx, f, b, z) => HW.map(q => { const c = cos(q); return [cx + (c > 0 ? f : b) * c * hr * dh, y, z * sin(q) * hr * dh]; });
    const HP = [rg(1.435, -0.022, 0.050, 0.040, 0.050), rg(1.475, -0.018, 0.053, 0.050, 0.053), rg(1.515, -0.014, 0.051, 0.054, 0.053), rg(D.kinn + 0.055, -0.006, 0.040, 0.056, 0.053)];
    beide(m => N.gitter(HP, [[BRUST, 0.75, HALS, 0.25], [HALS, 0.8, BRUST, 0.2], [HALS, 0.5, KOPF, 0.5], WK], S.haut, {m, gr:21, ao:r => r === 0 ? 0.6 : r === 1 ? 0.8 : r === 2 ? 0.74 : 0.6}));
    // Augen, Brauen
    beide(m => {
      const x = 0.0800, y = 0.1185, z = 0.0318, f = (dy, dz, dx) => ab([x + (dx || 0) - abs(dz) * (dz > 0 ? 0.42 : 0.10), y + dy, z + dz]), auf = V.auge;
      const li = [f(-0.001, -0.0145), f(0.0045 * auf, -0.008, 0.0012), f(0.0062 * auf, 0.001, 0.0016), f(0.0046 * auf, 0.009, 0.0012), f(0.0010, 0.0148)], un = [li[0], f(-0.0045 * auf, -0.007, 0.0010), f(-0.0055 * auf, 0.001, 0.0014), f(-0.0040 * auf, 0.009, 0.0010), li[4]], mi = [li[0], f(0, -0.0065, 0.0028), f(0.0002, 0.001, 0.0036), f(0.0004, 0.008, 0.0026), li[4]];
      N.gitter([un, mi, li], [WK, WK, WK], S.weiss, {m, gr:22});
      const ir = [0, 1, 2, 3, 4, 5].map(k => { const a = k / 6 * 2 * PI + 0.5; return f(0.0004 + 0.0056 * sin(a), 0.0005 - 0.0060 * cos(a), 0.0042); }), ic = ir.map(() => f(0.0004, 0.0005, 0.0052)); N.gitter([ir, ic], [WK, WK], S.iris, {zu:true, um:true, m, gr:23});
      const lo = li.map((a, k) => [a[0] + 0.0012 + (k === 2 ? 0.0006 : 0), a[1] + (k === 4 ? 0.0008 : 0.0030) * hs, a[2] + (k === 4 ? 0.0022 : 0)]), lu = li.map(a => [a[0] + 0.0026, a[1] - 0.0004, a[2]]); N.gitter([lu, lo], [WK, WK], S.lid, {m, gr:24});
      const bz = [0.0125, 0.024, 0.036, 0.0485], by = w ? [0.1375, 0.1415, 0.1425, 0.1375] : [0.1365, 0.1395, 0.1405, 0.1365], bh = (w ? 0.0036 : 0.0056) * V.braue, bx = v => { const q = mix(0.0905, 0.096, clamp((v - 0.118) / 0.016, 0, 1)); return q; };
      const br = d => bz.map((v, k) => ab([-0.006 + (bx(by[k]) + 0.006 + 0.002) * Math.pow(1 - Math.pow(v / 0.074, 2.4), 1 / 2.4) + 0.0032, by[k] + d * (k === 3 ? 0.4 : k === 0 ? 0.85 : 1), v])); N.gitter([br(-bh / 2), br(bh / 2)], [WK, WK], S.braue, {m, gr:25});
    });
    // Ohren
    if (kd !== 'ohren' && kd !== 'headset' && fr !== 'lang') beide(m => {
      const yy = [0.134, 0.139, 0.122, 0.100, 0.086], vo = [[0.006, 0.0735], [-0.002, 0.075], [-0.006, 0.073], [-0.004, 0.071], [0.004, 0.0695]], ra = [[0.004, 0.079], [-0.014, 0.089], [-0.026, 0.090], [-0.016, 0.082], [0.000, 0.0745]], hi = [[-0.004, 0.0745], [-0.012, 0.076], [-0.016, 0.0755], [-0.012, 0.0735], [-0.002, 0.070]];
      const P = [vo, ra, hi].map(q => q.map((a, k) => ab([a[0], yy[k], a[1] * V.kopfB]))).map(r => r); N.gitter(P[0].map((_, k) => [P[0][k], P[1][k], P[2][k]]), [WK, WK, WK, WK, WK], (r, s) => s ? S.haut : S.ohrI, {m, um:true, gr:26});
    });
    // Haar
    if (HL) {
      const dick = fr === 'kurz' ? [0.004, 0.0095, 0.0125, 0.0150, 0.0160, 0.0150] : [0.004, 0.0085, 0.010, 0.0115, 0.012, 0.012], TT = [0, 9.6, 12, 13.1, 14.1, 15], grenze = hut ? 2 : 5, H = [[], [], [], [], [], [], []];
      for (let j = 0; j < 10; j++) { const t0 = HL[j]; H[0].push(ab(raus(an(j, max(0, t0 - 0.25)), -0.002))); for (let k = 0; k < 6; k++) { const t = max(TT[k], t0 + (15 - t0) * k * 0.09), vorn = fr === 'kurz' && j < 4 && k > 0 && k < 5 ? 0.004 : 0; H[k + 1].push(ab(raus(an(j, t), dick[k] * (hut ? 0.45 : 1) + (hut ? 0 : vorn)))); } }
      beide(m => N.gitter(H, H.map(() => WK), (r, s) => r > grenze ? null : S.haar, {m, gr:27, ao:r => r === 0 ? 0.55 : r === 1 ? 0.8 : 1}));
      if (fr === 'zopf' || fr === 'dutt') {
        const W8 = [0, 1, 2, 3, 4, 5].map(k => k / 6 * 2 * PI);
        if (fr === 'zopf') { const Q = [[-0.098, 0.165, 0.012], [-0.118, 0.160, 0.020], [-0.134, 0.120, 0.024], [-0.134, 0.050, 0.022], [-0.126, -0.020, 0.018], [-0.120, -0.075, 0.006]], P = Q.map(q => W8.map(a => ab([q[0] - q[2] * sin(a) * (q[1] > 0.15 ? 0.3 : 1), q[1] + (q[1] > 0.15 ? q[2] * sin(a) : 0), q[2] * 1.15 * cos(a)])));
          N.gitter(P, [WK, WK, WK, [KOPF, 0.7, HALS, 0.3], [HALS, 0.6, BRUST, 0.4], [HALS, 0.4, BRUST, 0.6]], (r) => r === 0 ? S.band : S.haar, {zu:true, m:1, um:false, gr:28}); }
        else { const P = [0, 1, 2, 3, 4, 5].map(k => { const a = -PI / 2 + k / 5 * PI; return W8.map(b => ab([-0.112 - 0.036 * sin(a) * 0.9, 0.172 + 0.036 * cos(a) * sin(b), 0.036 * cos(a) * cos(b)])); }); N.gitter(P, P.map(() => WK), S.haar, {zu:true, m:1, um:false, gr:28}); }
      }
      if (fr === 'lang') {
        const q = [5, 6, 7, 8, 9], re = (y, f, d) => q.map(j => { const a = KW[j]; return [-0.010 + (cos(a) > 0 ? 0.080 : 0.100) * cos(a) * f, y, 0.082 * sin(a) * f + d]; }), L = [q.map(j => raus(an(j, 11.2), 0.0135)), re(0.10, 1.0, 0.004), re(0.045, 0.98, 0.004), re(-0.015, 1.0, 0.004), re(-0.040, 0.90, 0), re(-0.030, 0.74, 0), re(0.05, 0.74, 0)].map(r => r.map(ab));
        beide(m => N.gitter(L, [WK, WK, [KOPF, 0.85, HALS, 0.15], [KOPF, 0.4, HALS, 0.3, BRUST, 0.3], [KOPF, 0.35, HALS, 0.3, BRUST, 0.35], [KOPF, 0.35, HALS, 0.3, BRUST, 0.35], WK], S.haar, {m, um:true, gr:27, ao:r => r > 4 ? 0.5 : r === 4 ? 0.75 : 1}));
        // Kante vorne schließen
        const e = L.map(r => r[0]), i2 = e.map((a, k) => [a[0] - 0.012, a[1], a[2] - [0.012, 0.016, 0.026, 0.036, 0.030, 0, 0][k] * hs]); beide(m => N.gitter([e.slice(0, 5), i2.slice(0, 5)], [[KOPF, 1], [KOPF, 1]].map(() => [WK, WK, WK, [KOPF, 0.5, HALS, 0.5], [KOPF, 0.4, HALS, 0.3, BRUST, 0.3]]), S.haar, {m, um:true, gr:29, ao:() => 0.8}));
      }
    }
    kopfschmuck(N, D, S, kd, ab, WK, K, raus, an);
  }

  function kopfschmuck(N, D, S, kd, ab, WK, K, raus, an) {
    const W9 = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => k / 9 * 2 * PI);
    if (kd === 'ohren' || kd === 'headset') {
      const rot = kd === 'ohren', kr = rot ? 1 : 0.88, dose = (z, r) => W9.map(a => ab([-0.006 + r * 0.88 * kr * cos(a), 0.110 + r * 1.12 * kr * sin(a), z]));
      beide(m => {
        N.gitter([dose(0.066, 0.031), dose(0.078, 0.035), dose(0.082, 0.032)], [WK, WK, WK], S.polster, {zu:true, m, um:true, gr:30});
        N.gitter([dose(0.080, 0.034), dose(0.084, 0.037), dose(0.097, 0.035), dose(0.106, 0.020), dose(0.107, 0)], [WK, WK, WK, WK, WK], S.dose, {zu:true, m, um:true, gr:31});
        // Bügel über den Kopf
        const B = []; for (let k = 0; k <= 5; k++) { const a = k / 5 * PI / 2, z = 0.092 * cos(a), y = 0.138 + 0.114 * sin(a); B.push([[0.006, y, z], [0.007, y + 0.007 * sin(a), z + 0.006 * cos(a)], [-0.017, y + 0.007 * sin(a), z + 0.006 * cos(a)], [-0.016, y, z]].map(ab)); }
        N.gitter(B, B.map(() => WK), S.buegel, {m, gr:32});
      });
      if (!rot) { // Mikrofon links
        const M = [[0.018, 0.092, 0.094], [0.060, 0.066, 0.088], [0.094, 0.050, 0.066], [0.112, 0.044, 0.040]], P = M.map(p => [0, 1, 2].map(k => { const a = k / 3 * 2 * PI; return ab([p[0] + 0.0022 * cos(a), p[1] + 0.0028 * sin(a), p[2] + 0.0022 * cos(a)]); })); N.gitter(P, P.map(() => WK), S.buegel, {zu:true, m:0, um:true, gr:33});
        const q = (z, r) => [0, 1, 2, 3, 4].map(k => { const a = k / 5 * 2 * PI; return ab([0.112 + r * cos(a), 0.044 + r * sin(a), z]); }); N.gitter([q(0.046, 0.001), q(0.041, 0.0075), q(0.028, 0.0075), q(0.022, 0.001)], [WK, WK, WK, WK], S.polster, {zu:true, m:0, um:true, gr:34});
      }
      return;
    }
    const RW = [0, 18, 38, 60, 84, 110, 138, 162, 180].map(x => x * G2R), oval = (y, f, b, z, dy) => RW.map(a => { const c = cos(a); return ab([-0.008 + (c > 0 ? f : b) * c, y + (dy || 0) * c, z * sin(a)]); });
    if (kd === 'helm') beide(m => {
      N.gitter([oval(0.158, 0.100, 0.098, 0.080, 0.004), oval(0.157, 0.140, 0.116, 0.098, -0.004), oval(0.162, 0.112, 0.110, 0.092, 0.004)], [WK, WK, WK], S.helm, {m, gr:35, ao:r => r ? 1 : 0.5});
      N.gitter([oval(0.162, 0.112, 0.110, 0.092, 0.004), oval(0.200, 0.106, 0.106, 0.089, 0.003), oval(0.235, 0.086, 0.090, 0.075), oval(0.260, 0.050, 0.056, 0.045), oval(0.268, 0, 0, 0)], [WK, WK, WK, WK, WK], S.helm, {m, gr:36});
    });
    if (kd === 'kappe') beide(m => {
      N.gitter([oval(0.148, 0.098, 0.103, 0.081, 0.006), oval(0.151, 0.109, 0.110, 0.090, 0.006), oval(0.198, 0.103, 0.104, 0.086, 0.004), oval(0.230, 0.070, 0.078, 0.063), oval(0.241, 0, 0, 0)], WK5(WK), r => r ? S.kappe : S.kante, {m, gr:35});
      const s = [[0, 0], [0.032, 0.006], [0.060, 0.026], [0.085, 0.056]], P = [s.map(q => ab([-0.008 + 0.109 * cos(Math.asin(q[0] / 0.090)), 0.157 - q[1] * 0.1, q[0]])), s.map(q => ab([0.168 - q[1] * 1.35, 0.146 - q[1] * 0.25, q[0] * 0.98]))], t = P.map(r => r.map(a => [a[0], a[1] - 0.005, a[2]]));
      N.gitter([t[0], t[1], P[1], P[0]], [WK, WK, WK, WK], S.schirm, {m, gr:37});
    });
    if (kd === 'uniformkappe') beide(m => {
      N.gitter([oval(0.148, 0.098, 0.103, 0.081, 0.006), oval(0.151, 0.109, 0.110, 0.090, 0.006), oval(0.182, 0.106, 0.108, 0.088, 0.008)], [WK, WK, WK], r => r ? S.band : S.kante, {m, gr:35});
      N.gitter([oval(0.182, 0.107, 0.109, 0.089, 0.008), oval(0.190, 0.108, 0.110, 0.090, 0.008)], [WK, WK], S.gold, {m, gr:38});
      N.gitter([oval(0.190, 0.108, 0.110, 0.090, 0.008), oval(0.222, 0.128, 0.126, 0.112, 0.016), oval(0.236, 0.118, 0.116, 0.102, 0.016), oval(0.246, 0, 0, 0)], [WK, WK, WK, WK], S.kappe, {m, gr:36});
      const s = [[0, 0], [0.034, 0.006], [0.062, 0.026], [0.086, 0.060]], P = [s.map(q => ab([-0.008 + 0.109 * cos(Math.asin(min(1, q[0] / 0.090))), 0.159 - q[1] * 0.1, q[0]])), s.map(q => ab([0.150 - q[1] * 1.1, 0.136 - q[1] * 0.05, q[0]]))], t = P.map(r => r.map(a => [a[0], a[1] - 0.004, a[2]]));
      N.gitter([t[0], t[1], P[1], P[0]], [WK, WK, WK, WK], S.schirm, {m, gr:37});
    });
  }
  const WK5 = w => [w, w, w, w, w];

  /* ---------- Farben und Zusammenbau ---------- */
  function bauKoerper(def, D) {
    const u = !!def.uniform, rnd = kit.rng('figur' + (def.id || '') + (def.h || '')), pick = a => a[Math.floor(rnd() * a.length) % a.length]; D.uni = u;
    D.var = {kiefer:0.97 + rnd() * 0.08, kopfB:0.98 + rnd() * 0.05, nase:0.88 + rnd() * 0.28, auge:0.95 + rnd() * 0.15, braue:0.85 + rnd() * 0.4};
    const bart = !!def.bart, haut = def.skin != null ? def.skin : 0xc68642, haar = def.hair != null ? def.hair : 0x2b1b12, jacke = u ? 0x1a2338 : pick([0x2b3442, 0x333a44, 0x2a3a4a, 0x3a3f42]), hose = u ? 0x1a2338 : pick([0x2c3442, 0x34393f, 0x3b3d3c, 0x2a3038]), lang = u || (def.jacke != null ? !!def.jacke : rnd() > 0.35), hd = u ? haut : pick([0x8b9298, 0xb59b6c, 0x71797f, 0x9aa0a4]);
    const vest = def.vest || '#FFD60A', S = {
      haut:stil(haut, 'skin'), ohrI:stil(haut, 'skin', 0, 0.62), lippe:stil(mischHex(haut, 0xa8453f, bart ? 0.40 : D.w ? 0.36 : 0.24), 'skin'), bart:stil(haar, 'fabric', 0, 1.1), haar:stil(haar, 'plastic', 0), braue:stil(mischHex(haar, 0x1a120c, 0.35), 'fabric', 0), weiss:stil(0xd9d5cd, 'skin'), iris:stil(pick([0x2e1c10, 0x2e1c10, 0x3a5a70, 0x4a4a2a]), 'gloss', 0), lid:stil(mischHex(haut, 0x140c08, 0.80), 'skin'),
      weste:u ? stil(jacke, 'fabric', 0) : stil(vest, 'fabric', 0.10), kante:u ? stil(jacke, 'fabric', 0, 0.6) : stil(mischHex(new THREE.Color(vest).getHex(), 0x1c2126, 0.72), 'fabric', 0), kragen:u ? stil(jacke, 'fabric', 0, 1.15) : stil(vest, 'fabric', 0.06, 0.86), refl:stil(0xd6dce0, 'plastic', 0.10), reiss:stil(0x2a2f34, 'plastic', 0), krawatte:stil(0x11151d, 'fabric', 0), hemd:stil(0xeef1f4, 'fabric', 0.04),
      unten:u ? stil(0xeef1f4, 'fabric', 0.04) : stil(jacke, 'fabric', 0, 1.1), jacke:stil(jacke, 'fabric', 0), jackeD:stil(jacke, 'fabric', 0, 0.75), innen:stil(0x14171b, 'fabric', 0), gold:stil(0xe2b94a, 'metal', 0.05), hose:stil(hose, 'fabric'), hoseD:stil(hose, 'fabric', 0, 0.8), knie:u ? stil(hose, 'fabric') : stil(hose, 'fabric', 0, 0.72),
      schuh:stil(u ? 0x14161a : 0x23272b, u ? 'gloss' : 'plastic'), sohle:stil(u ? 0x101114 : 0x3a3f44, 'rubber'), hand:stil(hd, u ? 'skin' : 'fabric', 0), handschuh:!u, lang, stehkragen:u || lang,
      polster:stil(0x1b1e22, 'rubber', 0), dose:stil(kit && def.kopf === 'headset' ? 0x23282e : 0xc8102e, 'plastic', def.kopf === 'headset' ? 0 : 0.05), buegel:stil(0x24282d, 'plastic', 0), helm:stil(def.helm || 0xf2f4f5, 'plastic', 0.03), kappe:stil(u ? 0x1a2338 : 0x25344c, 'fabric', 0), schirm:stil(u ? 0x0c0e12 : 0x1d2a3e, u ? 'gloss' : 'fabric', 0), band:stil(u ? 0x10141c : 0x22262b, 'fabric', 0)
    };
    const N = new Netz(); beine(N, D, S); schuhe(N, D, S); rumpf(N, D, S); arme(N, D, S); haende(N, D, S); kopf(N, D, S, def);
    const g = N.geometrie(D.s); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.1, D.h * 0.55, 0), D.h * 0.95); D.dreiecke = N.i.length / 3; return g;
  }

  /* ---------- Haltung als Zahlenfeld ----------
     Becken: Versatz x y z, Drehung, Neigung nach vorne, Seite. Rumpf: Neigung, Drehung, Seite. Blick: Richtung, Kopf Seite.
     Last: 1 = liegt fest bei x y z. Füße je 8, Hände je 16 Werte */
  const PX = 0, PY = 1, PZ = 2, PG = 3, PN = 4, PR = 5, BN = 6, BG = 7, BR = 8, LX = 9, LY = 10, LZ = 11, LR = 12, KG = 13, KO = 14, FU = 18, HA = 34, SW = 66, NZ = 68; // SW: so weit schwingt der Fuß gerade vor
  const feld = () => new Float64Array(NZ), ZA = feld(), ZB = feld(), ZW = feld(), Z0 = feld();
  const R = new Float64Array(9 * NB + 9), T = new Float64Array(3 * NB), M1 = new Float64Array(9), H1 = new Float64Array(16), H2 = new Float64Array(16), H3 = new Float64Array(16), H4 = new Float64Array(16), SO = new Float64Array(3), QA = new Float64Array(4), QB = new Float64Array(4);

  // Drehung aus Gieren (nach links positiv), Heben (vorne hoch positiv), Rollen. Spaltenweise
  function rot(a, o, g, h, r) {
    const c = cos(g), s = sin(g), ch = cos(h), sh = sin(h), cr = cos(r), sr = sin(r), x1 = -c * sh, z1 = s * sh, x2 = s, z2 = c;
    a[o] = c * ch; a[o + 1] = sh; a[o + 2] = -s * ch; a[o + 3] = cr * x1 + sr * x2; a[o + 4] = cr * ch; a[o + 5] = cr * z1 + sr * z2; a[o + 6] = -sr * x1 + cr * x2; a[o + 7] = -sr * ch; a[o + 8] = -sr * z1 + cr * z2;
  }
  function mul(a, o, b, p, c, q) { for (let k = 0; k < 9; k += 3) { const x = c[q + k], y = c[q + k + 1], z = c[q + k + 2]; a[o + k] = b[p] * x + b[p + 3] * y + b[p + 6] * z; a[o + k + 1] = b[p + 1] * x + b[p + 4] * y + b[p + 7] * z; a[o + k + 2] = b[p + 2] * x + b[p + 5] * y + b[p + 8] * z; } }
  // Ort von Knochen i aus seinem Eltern Knochen v
  function ort(b, i, v) { const x = b[i * 3] - b[v * 3], y = b[i * 3 + 1] - b[v * 3 + 1], z = b[i * 3 + 2] - b[v * 3 + 2], r = v * 9, t = v * 3; T[i * 3] = T[t] + R[r] * x + R[r + 3] * y + R[r + 6] * z; T[i * 3 + 1] = T[t + 1] + R[r + 1] * x + R[r + 4] * y + R[r + 7] * z; T[i * 3 + 2] = T[t + 2] + R[r + 2] * x + R[r + 5] * y + R[r + 8] * z; }
  function rumpfFK(D, Z) {
    const b = D.b; rot(R, 0, Z[PG], -Z[PN], Z[PR]); T[0] = b[0] + Z[PX]; T[1] = b[1] + Z[PY]; T[2] = b[2] + Z[PZ];
    rot(M1, 0, Z[BG] * 0.4, -Z[BN] * 0.45, Z[BR] * 0.5); mul(R, 9, R, 0, M1, 0); ort(b, LENDE, BECKEN);
    rot(M1, 0, Z[BG] * 0.6, -Z[BN] * 0.55, Z[BR] * 0.5); mul(R, 18, R, 9, M1, 0); ort(b, BRUST, LENDE);
  }
  // Schultergelenk ohne Schlüsselbein Bewegung
  function schulter(D, sd) { const b = D.b, i = (OBA + sd * NS) * 3, x = b[i] - b[6], y = b[i + 1] - b[7], z = b[i + 2] - b[8]; SO[0] = T[6] + R[18] * x + R[21] * y + R[24] * z; SO[1] = T[7] + R[19] * x + R[22] * y + R[25] * z; SO[2] = T[8] + R[20] * x + R[23] * y + R[26] * z; }

  function quat(o, q) { // aus Drehmatrix R[o...]
    const a = R[o], b = R[o + 4], c = R[o + 8], t = a + b + c; let s;
    if (t > 0) { s = sqrt(t + 1) * 2; q[3] = s / 4; q[0] = (R[o + 5] - R[o + 7]) / s; q[1] = (R[o + 6] - R[o + 2]) / s; q[2] = (R[o + 1] - R[o + 3]) / s; }
    else if (a > b && a > c) { s = sqrt(1 + a - b - c) * 2; q[3] = (R[o + 5] - R[o + 7]) / s; q[0] = s / 4; q[1] = (R[o + 1] + R[o + 3]) / s; q[2] = (R[o + 2] + R[o + 6]) / s; }
    else if (b > c) { s = sqrt(1 + b - a - c) * 2; q[3] = (R[o + 6] - R[o + 2]) / s; q[0] = (R[o + 1] + R[o + 3]) / s; q[1] = s / 4; q[2] = (R[o + 5] + R[o + 7]) / s; }
    else { s = sqrt(1 + c - a - b) * 2; q[3] = (R[o + 1] - R[o + 3]) / s; q[0] = (R[o + 2] + R[o + 6]) / s; q[1] = (R[o + 5] + R[o + 7]) / s; q[2] = s / 4; }
  }
  // Halbe Drehung zwischen zwei Knochen, für weiche Schultern und Hüften
  function halb(i, j, k) {
    quat(j * 9, QA); quat(k * 9, QB); const f = QA[0] * QB[0] + QA[1] * QB[1] + QA[2] * QB[2] + QA[3] * QB[3] < 0 ? -1 : 1; let x = QA[0] + f * QB[0], y = QA[1] + f * QB[1], z = QA[2] + f * QB[2], w = QA[3] + f * QB[3]; const l = 1 / (sqrt(x * x + y * y + z * z + w * w) || 1); x *= l; y *= l; z *= l; w *= l; const o = i * 9;
    R[o] = 1 - 2 * (y * y + z * z); R[o + 1] = 2 * (x * y + z * w); R[o + 2] = 2 * (x * z - y * w); R[o + 3] = 2 * (x * y - z * w); R[o + 4] = 1 - 2 * (x * x + z * z); R[o + 5] = 2 * (y * z + x * w); R[o + 6] = 2 * (x * z + y * w); R[o + 7] = 2 * (y * z - x * w); R[o + 8] = 1 - 2 * (x * x + y * y);
  }

  /* Zwei Knochen Lösung. Ergebnis in K: 0 Mittelgelenk, 3 Richtung oben, 6 Richtung unten, 9 Achse, 12 Knickrichtung, 15 Ende */
  const K = new Float64Array(18);
  function zwei(sx, sy, sz, wx, wy, wz, l1, l2, px, py, pz, knie) {
    let dx = wx - sx, dy = wy - sy, dz = wz - sz, d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const lm = (l1 + l2) * 0.9992, li = abs(l1 - l2) + 0.02, e = d > lm ? lm : d < li ? li : d; dx /= d; dy /= d; dz /= d;
    const a = (l1 * l1 + e * e - l2 * l2) / (2 * e), h = sqrt(max(0, l1 * l1 - a * a)); let k = px * dx + py * dy + pz * dz, qx = px - k * dx, qy = py - k * dy, qz = pz - k * dz, l = sqrt(qx * qx + qy * qy + qz * qz);
    if (l < 1e-4) { qx = -dy; qy = dx; qz = 0; l = sqrt(qx * qx + qy * qy) || 1; } qx /= l; qy /= l; qz /= l;
    K[0] = sx + dx * a + qx * h; K[1] = sy + dy * a + qy * h; K[2] = sz + dz * a + qz * h; K[15] = sx + dx * e; K[16] = sy + dy * e; K[17] = sz + dz * e;
    K[3] = (K[0] - sx) / l1; K[4] = (K[1] - sy) / l1; K[5] = (K[2] - sz) / l1; K[6] = (K[15] - K[0]) / l2; K[7] = (K[16] - K[1]) / l2; K[8] = (K[17] - K[2]) / l2; const f = knie ? 1 : -1;
    K[9] = f * (dy * qz - dz * qy); K[10] = f * (dz * qx - dx * qz); K[11] = f * (dx * qy - dy * qx); K[12] = qx; K[13] = qy; K[14] = qz;
  }
  // Knochen aus Richtung d und Achse a. sg 0: Bein (Bindelage nach unten), -1 linker Arm, 1 rechter Arm (45 Grad)
  function rahmen(i, sg, dx, dy, dz, ax, ay, az) {
    const o = i * 9; R[o] = ay * dz - az * dy; R[o + 1] = az * dx - ax * dz; R[o + 2] = ax * dy - ay * dx;
    if (!sg) { R[o + 3] = -dx; R[o + 4] = -dy; R[o + 5] = -dz; R[o + 6] = ax; R[o + 7] = ay; R[o + 8] = az; return; }
    const c = C45, s = sg * C45; R[o + 3] = s * ax - c * dx; R[o + 4] = s * ay - c * dy; R[o + 5] = s * az - c * dz; R[o + 6] = s * dx + c * ax; R[o + 7] = s * dy + c * ay; R[o + 8] = s * dz + c * az;
  }
  const setzT = (i, x, y, z) => { T[i * 3] = x; T[i * 3 + 1] = y; T[i * 3 + 2] = z; };

  const FERSE = -0.083, BALLEN = 0.125, BALLY = 0.022; // Drehpunkte der Sohle
  const zehW = (h, fl) => h < 0 ? h * (1 - fl) + min(0, h + 1.15) * fl : h;
  // Tiefster Punkt der Sohle über dem Boden für Neigung h (in m bei 1.76 m Größe)
  function tiefP(h, fl) {
    const q = sin(h), c = cos(h); if (h >= 0) return 0; const z = zehW(h, fl), a = BALLY - BALLY * cos(z) + 0.080 * sin(z); return min(0, a, BALLY - 0.21 * q - BALLY * c);
  }
  function bein(D, Z, sd) {
    const b = D.b, s = D.s, sg = sd ? 1 : -1, n = sd * NS, o = FU + sd * 8, gier = -sg * Z[o + 4], h = Z[o + 3], piv = (h > 0 ? FERSE : BALLEN) * s, py = h > 0 ? 0 : BALLY * s, c = cos(gier), q = sin(gier), ch = cos(h), sh = sin(h);
    // Knöchel aus Sohle: bei Zehen hoch dreht der Fuß um die Ferse, bei Ferse hoch um den Ballen
    const kx = -piv, ky = D.knoechel * s - py, ax = piv + kx * ch - ky * sh, ay = py + kx * sh + ky * ch, wx = Z[o] + ax * c, wy = Z[o + 1] + ay, wz = sg * Z[o + 2] - ax * q;
    ort(b, OSB + n, BECKEN); const hi = (OSB + n) * 3, sp = gier * 0.8 - sg * Z[o + 5] + Z[PG] * 0.3;
    zwei(T[hi], T[hi + 1], T[hi + 2], wx, wy, wz, D.l3 * s, D.l4 * s, cos(sp), Z[o + 7], -sin(sp), true);
    rahmen(OSB + n, 0, K[3], K[4], K[5], K[9], K[10], K[11]); setzT(OSA + n, T[hi], T[hi + 1], T[hi + 2]); halb(OSA + n, BECKEN, OSB + n);
    let mx = K[3] + K[6], my = K[4] + K[7], mz = K[5] + K[8]; const l = sqrt(mx * mx + my * my + mz * mz) || 1, f = (1 - l * l / 4) * 0.016 * s; rahmen(KNIE + n, 0, mx / l, my / l, mz / l, K[9], K[10], K[11]);
    setzT(KNIE + n, K[0] + K[12] * f, K[1] + K[13] * f, K[2] + K[14] * f); rahmen(USB + n, 0, K[6], K[7], K[8], K[9], K[10], K[11]); setzT(USB + n, K[0], K[1], K[2]);
    rot(R, (FUSS + n) * 9, gier, h, 0); setzT(FUSS + n, K[15], K[16], K[17]); ort(b, ZEHE + n, FUSS + n); rot(R, (ZEHE + n) * 9, gier, zehW(h, Z[o + 6]), 0);
  }

  // Hand H (Raum von root): 0 Griff, 3 Finger, 6 Daumenseite, 9 Ellbogen, 12 Faust, 13 Zeigefinger, 14 Daumen
  function arm(D, H, sd) {
    const b = D.b, s = D.s, sg = sd ? 1 : -1, n = sd * NS, l1 = D.l1 * s, l2 = D.l2 * s, gr = 0.085 * s, pa = -sg * 0.028 * s;
    schulter(D, sd); let vx = H[0] - SO[0], vy = H[1] - SO[1], vz = H[2] - SO[2]; const vl = sqrt(vx * vx + vy * vy + vz * vz) || 1, vor = (R[18] * vx + R[19] * vy + R[20] * vz) / vl, auf = (R[21] * vx + R[22] * vy + R[23] * vz) / vl, aus = sg * (R[24] * vx + R[25] * vy + R[26] * vz) / vl, weit = smooth(0.7, 1.05, vl / (l1 + l2 + gr));
    rot(M1, 0, sg * (0.30 * max(0, vor) * weit + 0.22 * max(0, -aus)), 0, -sg * (0.66 * smooth(-0.15, 1.0, auf) + 0.05 * weit)); mul(R, (CLAV + n) * 9, R, 18, M1, 0); ort(b, CLAV + n, BRUST); ort(b, OBA + n, CLAV + n);
    const q = (OBA + n) * 3, sx = T[q], sy = T[q + 1], sz = T[q + 2]; let fx = H[3], fy = H[4], fz = H[5], tx = H[6], ty = H[7], tz = H[8], frei = abs(fx) + abs(fy) + abs(fz) < 1e-6, zx, zy, zz, l;
    if (frei) { zwei(sx, sy, sz, H[0], H[1], H[2], l1, l2 + gr, H[9], H[10], H[11], false); fx = K[6]; fy = K[7]; fz = K[8]; if (abs(tx) + abs(ty) + abs(tz) < 1e-6) { tx = K[10] * fz - K[11] * fy; ty = K[11] * fx - K[9] * fz; tz = K[9] * fy - K[10] * fx; } }
    l = 1 / (sqrt(fx * fx + fy * fy + fz * fz) || 1); fx *= l; fy *= l; fz *= l; l = tx * fx + ty * fy + tz * fz; tx -= l * fx; ty -= l * fy; tz -= l * fz; l = sqrt(tx * tx + ty * ty + tz * tz); if (l < 1e-3) { tx = -fy; ty = fx; tz = 0; l = sqrt(tx * tx + ty * ty) || 1; } tx /= l; ty /= l; tz /= l;
    zx = fy * tz - fz * ty; zy = fz * tx - fx * tz; zz = fx * ty - fy * tx;
    zwei(sx, sy, sz, H[0] - fx * gr - zx * pa, H[1] - fy * gr - zy * pa, H[2] - fz * gr - zz * pa, l1, l2, H[9], H[10], H[11], false);
    rahmen(OBB + n, sg, K[3], K[4], K[5], K[9], K[10], K[11]); setzT(OBB + n, sx, sy, sz); halb(OBA + n, CLAV + n, OBB + n);
    let mx = K[3] + K[6], my = K[4] + K[7], mz = K[5] + K[8]; l = sqrt(mx * mx + my * my + mz * mz) || 1; const f = (1 - l * l / 4) * 0.012 * s; rahmen(ELL + n, sg, mx / l, my / l, mz / l, K[9], K[10], K[11]); setzT(ELL + n, K[0] + K[12] * f, K[1] + K[13] * f, K[2] + K[14] * f);
    const dx = K[6], dy = K[7], dz = K[8], ax = K[9], ay = K[10], az = K[11]; rahmen(UNA + n, sg, dx, dy, dz, ax, ay, az); setzT(UNA + n, K[0], K[1], K[2]);
    // Unterarm dreht mit der Hand mit
    const ux = ay * dz - az * dy, uy = az * dx - ax * dz, uz = ax * dy - ay * dx, w = Math.atan2(tx * ax + ty * ay + tz * az, tx * ux + ty * uy + tz * uz) * 0.62, cw = cos(w), sw = sin(w); rahmen(UNB + n, sg, dx, dy, dz, ax * cw - ux * sw, ay * cw - uy * sw, az * cw - uz * sw); setzT(UNB + n, K[0] + dx * 0.17 * s, K[1] + dy * 0.17 * s, K[2] + dz * 0.17 * s);
    const wx = K[15], wy = K[16], wz = K[17]; rahmen(HAND + n, sg, fx, fy, fz, zx, zy, zz); setzT(HAND + n, wx, wy, wz);
    H[0] = wx + fx * gr + zx * pa; H[1] = wy + fy * gr + zy * pa; H[2] = wz + fz * gr + zz * pa; H[3] = fx; H[4] = fy; H[5] = fz; H[6] = tx; H[7] = ty; H[8] = tz;
    // Finger beugen sich zur Handfläche
    const hx = -sg * zx, hy = -sg * zy, hz = -sg * zz; finger(n + FI1, sg, H[12], 0, s, wx, wy, wz, fx, fy, fz, tx, ty, tz, hx, hy, hz); finger(n + ZE1, sg, H[13], 0.028 * s, s, wx, wy, wz, fx, fy, fz, tx, ty, tz, hx, hy, hz);
    const d = H[14], al = d < 0 ? -0.62 * d : -0.20 * d, be = d < 0 ? 0.15 * d : 1.0 * d, ca = cos(al), sa = sin(al), cb = cos(be), sb = sin(be), x1 = ca * fx + sa * tx, y1 = ca * fy + sa * ty, z1 = ca * fz + sa * tz, x2 = ca * tx - sa * fx, y2 = ca * ty - sa * fy, z2 = ca * tz - sa * fz;
    rahmen(DAU + n, sg, x1, y1, z1, -sg * (cb * hx - sb * x2), -sg * (cb * hy - sb * y2), -sg * (cb * hz - sb * z2)); setzT(DAU + n, wx + (0.022 * fx + 0.026 * tx + 0.008 * hx) * s, wy + (0.022 * fy + 0.026 * ty + 0.008 * hy) * s, wz + (0.022 * fz + 0.026 * tz + 0.008 * hz) * s);
  }
  function finger(i, sg, k, y, s, wx, wy, wz, fx, fy, fz, tx, ty, tz, hx, hy, hz) {
    const a = 0.12 + 1.35 * k, c = cos(a), q = sin(a), e = 0.20 + 2.75 * k, c2 = cos(e), q2 = sin(e), g = 0.088 * s, l = 0.037 * s, dx = c * fx + q * hx, dy = c * fy + q * hy, dz = c * fz + q * hz, px = wx + fx * g + tx * y, py = wy + fy * g + ty * y, pz = wz + fz * g + tz * y;
    rahmen(i, sg, dx, dy, dz, -sg * (c * hx - q * fx), -sg * (c * hy - q * fy), -sg * (c * hz - q * fz)); setzT(i, px, py, pz);
    rahmen(i + 1, sg, c2 * fx + q2 * hx, c2 * fy + q2 * hy, c2 * fz + q2 * hz, -sg * (c2 * hx - q2 * fx), -sg * (c2 * hy - q2 * fy), -sg * (c2 * hz - q2 * fz)); setzT(i + 1, px + dx * l, py + dy * l, pz + dz * l);
  }

  function kopfFK(D, Z) {
    const b = D.b; let x = Z[LX], y = Z[LY], z = Z[LZ]; const l = sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
    const a = R[18] * x + R[19] * y + R[20] * z, c = R[21] * x + R[22] * y + R[23] * z, e = R[24] * x + R[25] * y + R[26] * z, g = clamp(Math.atan2(-e, a), -1.22, 1.22), h = clamp(Math.asin(clamp(c, -1, 1)), -0.95, 0.85);
    rot(M1, 0, g * 0.42, h * 0.40, Z[LR] * 0.5); mul(R, 27, R, 18, M1, 0); ort(b, HALS, BRUST); rot(M1, 0, g, h, Z[LR]); mul(R, 36, R, 18, M1, 0); ort(b, KOPF, HALS);
  }

  /* ---------- Bausteine für Haltungen. Zahlen gelten für 1.76 m, zo ist nach außen positiv ---------- */
  function fuss(Z, D, sd, x, zo, h, aus, spreiz, flach, y) { const o = FU + sd * 8, s = D.s; Z[o] = x * s; Z[o + 1] = (y || 0) * s; Z[o + 2] = zo * s; Z[o + 3] = h || 0; Z[o + 4] = aus == null ? 0.14 : aus; Z[o + 5] = spreiz || 0; Z[o + 6] = flach == null ? 1 : flach; Z[o + 7] = 0; }
  // mo 0: Ziel im Raum von root, 1: Zahlen für den stehenden Körper, geht mit der Brust mit
  function hand(Z, D, sd, mo, x, y, zo, fx, fy, fo, tx, ty, to, faust, zeig, daum, px, py, po) {
    const o = HA + sd * 16, s = D.s, g = sd ? 1 : -1; Z[o] = x * s; Z[o + 1] = y * s; Z[o + 2] = g * zo * s; Z[o + 3] = fx; Z[o + 4] = fy; Z[o + 5] = g * fo; Z[o + 6] = tx; Z[o + 7] = ty; Z[o + 8] = g * to;
    Z[o + 9] = px || 0; Z[o + 10] = py || 0; Z[o + 11] = g * (po || 0); Z[o + 12] = faust; Z[o + 13] = zeig == null ? faust : zeig; Z[o + 14] = daum == null ? min(1, faust * 1.1) : daum; Z[o + 15] = mo;
  }
  // Arm hängt: Schwung nach vorne, Abstand zur Seite, Ellbogen, Drehung nach innen. Ort zählt ab Schulter
  function haeng(Z, D, sd, vor, ab, beug, dreh, faust) {
    const o = HA + sd * 16, s = D.s, g = sd ? 1 : -1, cv = cos(vor), sv = sin(vor), ca = cos(ab), sa = sin(ab), x = sv * ca, y = -cv * ca, z = g * sa, po = 0.30 * g, k = -x + z * po; let ux = 1 + k * x, uy = k * y, uz = -po + k * z; const l = sqrt(ux * ux + uy * uy + uz * uz); ux /= l; uy /= l; uz /= l;
    const cb = cos(beug), sb = sin(beug), dx = cb * x + sb * ux, dy = cb * y + sb * uy, dz = cb * z + sb * uz, vx = cb * ux - sb * x, vy = cb * uy - sb * y, vz = cb * uz - sb * z, ax = y * uz - z * uy, ay = z * ux - x * uz, az = x * uy - y * ux, cd = cos(dreh), sd2 = sin(dreh) * -g, tx = cd * vx + sd2 * ax, ty = cd * vy + sd2 * ay, tz = cd * vz + sd2 * az, w = (D.l2 + 0.085) * s, p = -g * 0.028 * s;
    Z[o] = x * D.l1 * s + dx * w + (dy * tz - dz * ty) * p; Z[o + 1] = y * D.l1 * s + dy * w + (dz * tx - dx * tz) * p; Z[o + 2] = z * D.l1 * s + dz * w + (dx * ty - dy * tx) * p;
    Z[o + 3] = dx; Z[o + 4] = dy; Z[o + 5] = dz; Z[o + 6] = tx; Z[o + 7] = ty; Z[o + 8] = tz; Z[o + 9] = -1; Z[o + 10] = 0; Z[o + 11] = 0.30 * g; Z[o + 12] = faust == null ? 0.24 : faust; Z[o + 13] = Z[o + 12] * 0.8; Z[o + 14] = 0.15; Z[o + 15] = 2;
  }
  // Stange in der Faust: zeigt nach u, Unterarm kommt aus Richtung d (z nach außen)
  const SCHR = 0.44; // Stange liegt schräg in der Faust
  function stock(Z, sd, ux, uy, uo, dx, dy, dout) {
    const o = HA + sd * 16, g = sd ? 1 : -1; let uz = uo * g, dz = dout * g, l = sqrt(ux * ux + uy * uy + uz * uz); ux /= l; uy /= l; uz /= l; const k = ux * dx + uy * dy + uz * dz; let ex = dx - k * ux, ey = dy - k * uy, ez = dz - k * uz; l = sqrt(ex * ex + ey * ey + ez * ez) || 1; ex /= l; ey /= l; ez /= l; const c = cos(SCHR), s = sin(SCHR);
    Z[o + 3] = ux * s + ex * c; Z[o + 4] = uy * s + ey * c; Z[o + 5] = uz * s + ez * c; Z[o + 6] = ux * c - ex * s; Z[o + 7] = uy * c - ey * s; Z[o + 8] = uz * c - ez * s; Z[o + 12] = Z[o + 13] = Z[o + 14] = 1;
  }
  const blickW = (Z, g, h) => { Z[LX] = cos(g) * cos(h); Z[LY] = sin(h); Z[LZ] = -sin(g) * cos(h); };
  const auf = (a, b, k) => ease((k - a) / (b - a));
  function grund(Z, D) { Z.fill(0); const s = D.s; Z[PY] = -0.008 * s; Z[BN] = 0.03; blickW(Z, 0, -0.04); fuss(Z, D, 0, 0.012, 0.105); fuss(Z, D, 1, -0.012, 0.105); haeng(Z, D, 0, 0.03, 0.15, 0.22, 0.35); haeng(Z, D, 1, 0.03, 0.15, 0.22, 0.35); }
  // Ruhiges Stehen: Gewicht wechselt, Atmung, Blick
  function ruhe(Z, D, t, a) {
    const p = D.ph, s = D.s, w0 = 0.7 * sin(t * 0.45 + p) + 0.3 * sin(t * 0.23 + 2 * p), w = w0 * (1.5 - 0.5 * w0 * w0) * a; Z[PZ] += 0.022 * s * w; Z[PR] -= 0.035 * w; Z[BR] += 0.045 * w; Z[PY] -= 0.004 * s * abs(w); Z[BN] += 0.010 * sin(t * 1.65 + p);
    return w;
  }
  const schau = (Z, D, t, a, h) => { const p = D.ph; blickW(Z, a * (0.70 * sin(t * 0.37 + p) + 0.30 * sin(t * 0.91 + 1.7 * p)), (h || -0.04) + 0.05 * sin(t * 0.53 + p)); };

  // In die Knie und vorbeugen, d 0..1
  function buecken(Z, D, d) { const s = D.s; Z[PY] -= 0.40 * s * d; Z[PX] -= 0.15 * s * d; Z[PN] += 0.50 * d; Z[BN] += 0.42 * d; fuss(Z, D, 0, mix(0.012, 0.06, d), mix(0.105, 0.16, d), 0, mix(0.14, 0.3, d), 0.1 * d); fuss(Z, D, 1, mix(-0.012, -0.05, d), mix(0.105, 0.16, d), -0.30 * d, mix(0.14, 0.3, d), 0.1 * d); }
  const LAST = [0.37, 1.10]; // Mitte vom Karton beim Tragen
  // Hände seitlich am Karton mit Mitte x, y (in m)
  function halten(Z, D, mo, x, y) { for (let i = 0; i < 2; i++) hand(Z, D, i, mo, x - 0.01, y - 0.08, 0.232 / D.s, 0.86, 0.22, -0.30, -0.30, 0.88, 0.34, 0.16, 0.12, 0.1, -0.6, -0.5, 0.55); }

  const ANTEIL = {}; // Anteil Armschwung beim Gehen je Handlung [links, rechts]
  const AKT = {
    stehen(Z, D, o, t) { grund(Z, D); const w = ruhe(Z, D, t, 1); schau(Z, D, t, 0.62); haeng(Z, D, 0, 0.03 + 0.02 * sin(t * 0.7), 0.15 + 0.02 * w, 0.22, 0.35); haeng(Z, D, 1, 0.03 + 0.02 * sin(t * 0.6 + 1), 0.15 - 0.02 * w, 0.24, 0.35); },
    warten(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.8); schau(Z, D, t, 0.5);
      if (D.art < 0.55) { hand(Z, D, 0, 1, 0.150, 0.985, 0.012, 0.25, -0.50, -0.80, 0.55, 0.72, -0.30, 0.30, 0.3, 0.2, -0.7, -0.4, 0.8); hand(Z, D, 1, 1, 0.188, 0.975, 0.004, 0.22, -0.52, -0.82, 0.55, 0.72, -0.30, 0.42, 0.42, 0.3, -0.7, -0.4, 0.8); }
      else { hand(Z, D, 0, 1, 0.055, 1.02, 0.190, 0.78, -0.42, -0.46, 0.42, 0.90, -0.05, 0.22, 0.2, -0.3, -0.7, 0, 1); hand(Z, D, 1, 1, 0.055, 1.02, 0.190, 0.78, -0.42, -0.46, 0.42, 0.90, -0.05, 0.22, 0.2, -0.3, -0.7, 0, 1); }
    },
    tablet(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.6); Z[BN] += 0.05; blickW(Z, 0.02, -0.92 + 0.05 * sin(t * 0.8)); platte(Z, D);
      const c = t * 0.9 + D.ph, i = Math.floor(c), q = c - i, r = n => { const v = sin((i + n) * 12.9898) * 43758.5453; return v - Math.floor(v); }, e = ease(q / 0.55), tip = smooth(0.62, 0.72, q) * smooth(0.90, 0.80, q), a = mix(r(0), r(1), e) - 0.5, b = mix(r(7), r(8), e) - 0.5; tippen(Z, D, a * 0.10 + 0.02, b * 0.13, (1 - tip) * 0.03);
    },
    klemmbrett(Z, D, o, t) { grund(Z, D); ruhe(Z, D, t, 0.6); Z[BN] += 0.05; blickW(Z, -0.02, -0.92); platte(Z, D); const c = t * 0.35, q = c - Math.floor(c); schreiben(Z, D, -0.035 + 0.075 * smooth(0, 0.85, q) - 0.075 * smooth(0.88, 1, q) + 0.004 * sin(t * 17), 0.04 - 0.03 * ((Math.floor(c) % 4) + smooth(0.86, 1, q)) / 1.5 * (Math.floor(c) % 4 === 3 ? 1 - smooth(0.86, 1, q) : 1) + 0.005 * sin(t * 21 + 1), 0.018 * smooth(0.85, 0.9, q) * smooth(1, 0.95, q)); },
    reden(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.8); const p = D.ph; blickW(Z, 0.12 * sin(t * 0.5 + p), -0.02 + 0.05 * sin(t * 2.3) * (0.5 + 0.5 * sin(t * 0.6)));
      hand(Z, D, 1, 1, 0.33 + 0.05 * sin(t * 1.9 + p), 1.15 + 0.06 * sin(t * 2.4 + 1 + p) + 0.02 * sin(t * 5.1), 0.20 + 0.06 * sin(t * 1.3), 0.90, 0.24, -0.20 + 0.2 * sin(t * 1.3), 0.12, 0.62 + 0.25 * sin(t * 1.1), 0.72, 0.12, 0.05, -0.2); hand(Z, D, 0, 1, 0.17, 1.03, 0.10, 0.52, -0.10, -0.84, 0.10, 0.98, -0.10, 0.35, 0.3, 0.2, -0.7, -0.3, 0.7);
    },
    headset(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.6); blickW(Z, 0.10 * sin(t * 0.4), 0.32 + 0.06 * sin(t * 0.7)); Z[LR] = 0.05;
      hand(Z, D, 1, 1, 0.030, 1.640, 0.128, -0.12, 0.96, -0.24, -0.98, -0.12, 0.05, 0.10, 0.08, 0.1, 0.25, -0.55, 0.9); hand(Z, D, 0, 1, 0.24, 1.08, 0.10, 0.72, 0.10, -0.60, 0.10, 0.95, 0.10, 0.85, 0.85, 0.9);
    },
    einwinken(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.3); fuss(Z, D, 0, 0.012, 0.15); fuss(Z, D, 1, -0.012, 0.15); blickW(Z, 0, 0.10); const q = 0.5 - 0.5 * cos(t * 2 * PI * 0.85), a = mix(-0.02, 1.08, q * q * (3 - 2 * q));
      for (let i = 0; i < 2; i++) { const dx = sin(a), dy = cos(a) * 0.97, dout = -0.14; hand(Z, D, i, 1, mix(-0.01, 0.10, q) + 0.335 * dx, mix(1.585, 1.53, q) + 0.335 * dy, 0.395 + 0.335 * dout, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, -0.25, 1); stock(Z, i, sin(a - 0.42), cos(a - 0.42), -0.05, dx, dy, dout); }
    },
    stopp(Z, D, o, t) { grund(Z, D); fuss(Z, D, 0, 0.012, 0.15); fuss(Z, D, 1, -0.012, 0.15); Z[BN] += 0.006 * sin(t * 1.65); blickW(Z, 0, 0.12); for (let i = 0; i < 2; i++) { hand(Z, D, i, 1, 0.10, 1.985 + 0.004 * sin(t * 1.65), 0.115, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0.1, -0.2, 1); stock(Z, i, i ? 0.10 : 0.02, 0.86, -0.52, 0.10, 0.80, -0.60); } },
    fluegel(Z, D, o, t) { grund(Z, D); ruhe(Z, D, t, 0.6); schau(Z, D, t, 0.35, 0.06); hand(Z, D, 1, 1, 0.045, 2.02, 0.215 + 0.008 * sin(t * 0.9), 1, 0, 0, 0, 1, 0, 1, 1, 1, 0.1, -0.2, 1); stock(Z, 1, 0.06, 1, 0.0, 0.12, 1, 0.02); },
    pult(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.5); Z[BN] += 0.06; const s = D.s, v = 0.5 + 0.5 * sin(t * 0.55 + D.ph), m = sin(t * 1.1 + D.ph); blickW(Z, 0.25 * sin(t * 0.4 + D.ph), mix(-0.75, -0.12, smooth(0.35, 0.75, v)));
      hand(Z, D, 0, 0, 0.41, (1.074 + 0.021 * s) / s, 0.17, 0.92, -0.30, -0.18, 0.05, 0.15, -1, 0.26, 0.15, 0.1); hand(Z, D, 1, 0, 0.41 + 0.05 * m, (1.155 - 0.015 * m * m) / s, 0.17, 0.80, -0.55, -0.12, 0.25, 0.35, -0.95, 0.72, 0.7, 0.8);
    },
    fahren(Z, D, o, t) { sitzen(Z, D, o, t); const l = clamp(o.lenk || 0, -1, 1); kranz(Z, D, o, 0, -1.10, l); kranz(Z, D, o, 1, 1.10, l); blickW(Z, 0.45 * l + 0.10 * sin(t * 0.5 + D.ph), -0.10 + 0.02 * sin(t * 1.3)); Z[BR] += 0.05 * l; lehnen(Z, D); },
    stapler(Z, D, o, t) {
      sitzen(Z, D, o, t); const l = clamp(o.lenk || 0, -1, 1), h = (o.sitz == null ? 0.95 : o.sitz) / D.s, m = sin(t * 0.9 + D.ph); kranz(Z, D, o, 0, -0.75, l); blickW(Z, 0.35 * l + 0.10 * sin(t * 0.5), 0.02 + 0.14 * sin(t * 0.6 + D.ph));
      const b = o.hebel, s = D.s; hand(Z, D, 1, 0, (b ? b[0] / s - 0.01 : 0.36) + 0.02 * m, (b ? b[1] / s + 0.035 : h + 0.30) - 0.008 * m, b ? b[2] / s : 0.27, 0.86, -0.42, -0.10, 0.20, 0.40, -0.90, 0.75, 0.7, 0.8); lehnen(Z, D);
    },
    mitfahren(Z, D, o, t) { sitzen(Z, D, o, t); schau(Z, D, t, 0.5); const h = (o.sitz == null ? 0.95 : o.sitz) / D.s; for (let i = 0; i < 2; i++) hand(Z, D, i, 0, 0.30, h + 0.185, 0.10, 0.90, -0.10, -0.25, 0.10, 0.10, -1, 0.15, 0.12, 0.1); },
    knien(Z, D, o, t) {
      grund(Z, D); const s = D.s, m = sin(t * 1.7 + D.ph), n = sin(t * 1.7 + D.ph + 1.9); Z[PY] = -0.438 * s; Z[PX] = 0.01 * s; Z[PN] = 0.14; Z[BN] = 0.36 + 0.02 * m; fuss(Z, D, 0, 0.33, 0.12, 0, 0.1, 0.08); fuss(Z, D, 1, -0.50, 0.11, -1.15, 0.02, 0, 1); blickW(Z, 0, -0.95);
      hand(Z, D, 0, 0, 0.47 + 0.02 * m, 0.33 + 0.02 * n, 0.09, 0.70, -0.70, -0.12, 0.62, 0.62, -0.48, 0.45, 0.35, 0.4); hand(Z, D, 1, 0, 0.45 + 0.03 * n, 0.30 + 0.03 * m, 0.09, 0.70, -0.70, -0.12, 0.62, 0.62, -0.48, 0.50, 0.40, 0.5);
    },
    // Auf Händen und Knien durch eine niedrige Klappe. Knie und Hand gehen über Kreuz. flach 1: ganz tief, die Knie gehen dabei nach außen
    krabbeln(Z, D, o, t) {
      grund(Z, D); const s = D.s, q = klemm(o.flach || 0), g = smooth(0, 1, klemm(o.gehen || 0)), C = 0.58, b = 0.6, p0 = (o.weg || 0) / (C * s), m = sin(t * 1.6 + D.ph); let l0 = 0;
      Z[PY] = (mix(0.480, 0.375, q) - 0.93) * s; Z[PN] = mix(1.20, 1.32, q); Z[BN] = mix(0.33, 0.24, q) + 0.015 * m * (1 - g);
      const bahn = p => { p -= Math.floor(p); if (p < b) return [0.5 * b - p, 0]; const u = (p - b) / (1 - b), u2 = u * u, u3 = u2 * u, v = -(1 - b); return [-0.5 * b * (2 * u3 - 3 * u2 + 1) + v * (u3 - 2 * u2 + u) + 0.5 * b * (-2 * u3 + 3 * u2) + v * (u3 - u2), sin(PI * u) * sin(PI * u)]; };
      for (let i = 0; i < 2; i++) { const k = bahn(p0 + i * 0.5), h = bahn(p0 + i * 0.5 + 0.5), r = i ? -0.03 : 0.03; if (!i) l0 = k[0] / (0.5 * b);
        fuss(Z, D, i, -0.557 + mix(r, k[0] * C, g), mix(0.10, 0.15, q), -1.35, mix(0.02, -0.10, q), mix(0.10, 0.62, q), 1, 0.045 * k[1] * g);
        hand(Z, D, i, 0, mix(0.560, 0.575, q) + mix(-r, h[0] * C, g), 0.026 + 0.07 * h[1] * g, mix(0.185, 0.225, q), 0.965, -0.24, 0.08, -0.05, -0.05, -1, 0.06, 0.05, -0.35, -0.55, 0.15, 0.80); }
      Z[PG] = 0.07 * l0 * g; Z[BG] = -0.13 * l0 * g; Z[PZ] = 0.014 * l0 * g * s; Z[PR] = 0.03 * l0 * g; blickW(Z, 0.05 * m * (1 - g), mix(-0.80, -1.25, q));
    },
    hocken(Z, D, o, t) {
      grund(Z, D); const s = D.s, q = 0.5 - 0.5 * cos(t * 1.9 + D.ph); Z[PY] = -0.545 * s; Z[PX] = -0.17 * s; Z[PN] = 0.52 + 0.05 * q; Z[BN] = 0.62; fuss(Z, D, 0, 0.05, 0.17, -0.16, 0.30, 0.18); fuss(Z, D, 1, -0.06, 0.17, -0.42, 0.30, 0.18); blickW(Z, 0.10 * sin(t * 0.6), -0.12 - 0.25 * (1 - q));
      for (let i = 0; i < 2; i++) hand(Z, D, i, 0, 0.46 + 0.13 * q, 0.50 + 0.10 * q, 0.20, 0.90, 0.10, -0.12, -0.10, 0.80, 0.58, 0.20, 0.15, 0, -0.3, -0.6, 0.8);
    },
    schieben(Z, D, o, t) {
      grund(Z, D); const s = D.s, q = sin(t * 2.2); Z[PY] = -0.075 * s; Z[PX] = 0.02 * s; Z[PN] = 0.20; Z[BN] = 0.18 + 0.02 * q; fuss(Z, D, 0, 0.17, 0.10); fuss(Z, D, 1, -0.50, 0.10, -0.55); blickW(Z, 0.05, -0.12);
      for (let i = 0; i < 2; i++) hand(Z, D, i, 0, 0.62, 1.24, 0.19, 0.40, 0.90, -0.10, 0.05, 0.05, -1, 0.06, 0.04, 0, -0.4, -0.75, 0.55);
    },
    tragen(Z, D, o, t) { grund(Z, D); ruhe(Z, D, t, 0.4); Z[PN] -= 0.03; Z[BN] -= 0.07; schau(Z, D, t, 0.25, -0.08); halten(Z, D, 1, LAST[0], LAST[1]); },
    // Wie tragen, aber für ein echtes Stück. Wo die Hände sind, sagen hl und hr
    fassen(Z, D, o, t) { AKT.tragen(Z, D, o, t); },
    // Ein Stück mit flachen Händen an der Vorderseite schieben. Liegt es tief, zeigen die Finger nach außen statt nach oben
    druecken(Z, D, o, t) { AKT.tragen(Z, D, o, t); const y = o.hl && o.hr ? (o.hl[1] + o.hr[1]) / 2 / D.s : 1.1, a = 1.15 * (1 - smooth(0.45, 0.95, y)), c = cos(a), n = sin(a); for (let i = 0; i < 2; i++) hand(Z, D, i, 0, 0.5, 1.1, 0.19, 0.30 * c, 0.95 * c, 0.95 * n, 0.05, n, -c, 0.06, 0.04, 0, -0.4, -0.6, 0.7); },
    heben(Z, D, o) {
      const k = D.k, s = D.s, d = k < 0.45 ? auf(0, 0.42, k) : 1 - auf(0.50, 0.92, k), h = auf(0.50, 0.94, k), bx = 0.45, by = 0.165 / s; grund(Z, D); buecken(Z, D, d); Z[PN] -= 0.03 * h; Z[BN] -= 0.07 * h; blickW(Z, 0, mix(-0.04, -0.75, max(d, 1 - h) * smooth(0, 0.25, k)));
      const x = mix(bx, LAST[0], h) + 0.03 * sin(PI * h), y = mix(by, LAST[1], h); halten(Z, D, 0, x, y); if (k < 0.42) { greif(Z, D, auf(0.04, 0.42, k)); }
      if (k > 0.94) halten(Z, D, 0, LAST[0], LAST[1]); Z[KG] = k < 0.46 ? 1 : 0; Z[KO] = bx * s; Z[KO + 1] = by * s; Z[KO + 2] = 0;
    },
    ablegen(Z, D, o) {
      const k = D.k, s = D.s, hh = (o.hr ? o.hr[1] : 0.8) / s, zx = o.hr && o.hr[0] > 0.2 ? clamp(o.hr[0] / s, 0.36, 0.62) : 0.52, by = hh + 0.165 / s, e = auf(0.06, 0.52, k), f = auf(0.62, 1, k), tief = smooth(1.02, 0.18, by), d = tief * (k < 0.57 ? e : 1 - f);
      grund(Z, D); buecken(Z, D, d); Z[PN] += -0.03 * (1 - e) + 0.10 * (e - f) * (1 - tief); Z[BN] += -0.07 * (1 - e) + 0.10 * (e - f) * (1 - tief); blickW(Z, 0, mix(-0.10, -0.70, e * (1 - f)));
      halten(Z, D, 0, mix(LAST[0], zx, e), mix(LAST[1], by, e) + 0.05 * sin(PI * e)); if (k > 0.62) greif(Z, D, 1 - f); Z[KG] = k > 0.57 ? 1 : 0; Z[KO] = zx * s; Z[KO + 1] = by * s; Z[KO + 2] = 0;
    },
    riegel(Z, D, o) {
      const k = D.k, d = k < 0.5 ? auf(0, 0.36, k) : 1 - auf(0.66, 1, k), q = auf(0.42, 0.62, k), w = q * PI / 2; grund(Z, D); buecken(Z, D, d); fuss(Z, D, 0, mix(0.012, 0.16, d), mix(0.105, 0.13, d), 0, 0.14, 0.05); fuss(Z, D, 1, mix(-0.012, -0.20, d), mix(0.105, 0.13, d), -0.55 * d, 0.1, 0.05); blickW(Z, 0, mix(-0.04, -0.95, d));
      hand(Z, D, 1, 0, 0.53 - 0.12 * cos(w), 0.055 + 0.12 * sin(w), 0.07, mix(0.62, 0.45, q), mix(-0.75, -0.85, q), -0.15, mix(0.6, 0.75, q), 0.55, -0.55, 0.6, 0.5, 0.6); hand(Z, D, 0, 0, 0.30, 0.545, 0.12, 0.72, -0.62, 0.05, 0.10, 0.10, -1, 0.22, 0.2, 0.2); if (d < 1) greif(Z, D, d);
    },
    gurt(Z, D, o, t) {
      const c = t * 0.72, q = c - Math.floor(c), p = q < 0.42 ? ease(q / 0.42) : 1 - ease((q - 0.42) / 0.58), s = D.s; grund(Z, D); Z[PY] = (-0.035 - 0.05 * p) * s; Z[PX] = -0.05 * s * p; Z[BN] = 0.07 + 0.10 * p; Z[PN] = 0.04 + 0.08 * p; fuss(Z, D, 0, 0.16, 0.12); fuss(Z, D, 1, -0.17, 0.12, -0.12); blickW(Z, 0, mix(-0.05, -0.55, p));
      const y = mix(1.50, 1.06, p), x = mix(0.42, 0.36, p); hand(Z, D, 0, 0, x, y + 0.10, 0.012, 0.92, 0.10, -0.40, 0.06, 0.99, 0, 1, 1, 1, -0.4, -0.7, 0.6); hand(Z, D, 1, 0, x + 0.01, y - 0.02, 0.012, 0.92, 0.10, -0.40, 0.06, 0.99, 0, 1, 1, 1, -0.4, -0.7, 0.6);
    },
    // Gurt über einem flachen Stapel leerer Paletten: in die Knie, beide Hände ziehen knapp über den Paletten
    gurttief(Z, D, o, t) {
      const c = t * 0.8 + D.ph, q = c - Math.floor(c), p = q < 0.42 ? ease(q / 0.42) : 1 - ease((q - 0.42) / 0.58), s = D.s; grund(Z, D); buecken(Z, D, 1); Z[PY] -= 0.02 * s * p; Z[BN] += 0.05 * p; blickW(Z, 0, -0.98);
      const y = mix(0.46, 0.33, p) / s, x = mix(0.49, 0.43, p); hand(Z, D, 0, 0, x, y + 0.08, 0.02, 0.84, -0.42, -0.34, 0.42, 0.90, 0, 1, 1, 1, -0.4, -0.5, 0.75); hand(Z, D, 1, 0, x + 0.01, y - 0.03, 0.02, 0.84, -0.42, -0.34, 0.42, 0.90, 0, 1, 1, 1, -0.4, -0.5, 0.75);
    },
    netz(Z, D, o) {
      const k = D.k, h = auf(0, 0.24, k), r = auf(0.28, 0.84, k), a = k < 0.5 ? h : 1 - auf(0.86, 1, k); grund(Z, D); fuss(Z, D, 0, 0.012, 0.13, -0.32 * h * (1 - r)); fuss(Z, D, 1, -0.05, 0.13, -0.32 * h * (1 - r)); Z[PY] += 0.035 * D.s * h * (1 - r); Z[BN] += mix(-0.10 * h, 0.16 * a, r); Z[PN] += 0.08 * r * a; blickW(Z, 0, mix(-0.04, mix(0.62, -0.62, r), a));
      const y = mix(2.03, 0.95, r), x = 0.36 + 0.12 * sin(PI * r) + 0.03 * r; for (let i = 0; i < 2; i++) hand(Z, D, i, 0, x, y, 0.25, mix(0.55, 0.92, r), mix(0.85, -0.25, r), -0.08, mix(-0.4, 0.1, r), mix(0.45, 0.55, r), -0.80, 0.9, 0.9, 0.9, -0.1, -0.5, 0.9); if (a < 1) greif(Z, D, a);
    },
    tanken(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.6); blickW(Z, 0.10 * sin(t * 0.4 + D.ph), 0.48 + 0.08 * sin(t * 0.6)); hand(Z, D, 1, 0, 0.40, 1.34 + 0.006 * sin(t * 1.4), 0.19, 0.95, 0.20, -0.18, -0.15, 0.96, -0.1, 0.8, 0.5, 0.7); hand(Z, D, 0, 1, 0.26, 1.06, 0.09, 0.74, 0.05, -0.60, 0.05, 0.98, 0.05, 0.85, 0.85, 0.9);
    },
    pruefen(Z, D, o, t) {
      const k = D.k, a = smooth(0, 0.12, k) * smooth(1, 0.88, k), g = 0.72 * cos(k * PI) * (1), h = 0.26 * sin(k * PI * 5) - 0.02; grund(Z, D); ruhe(Z, D, t, 0.4); Z[PG] = 0.12 * g * a; Z[BG] = 0.24 * g * a; blickW(Z, g * a, h * a - 0.04); const dg = clamp(g, -0.8, 0.5);
      const dx = cos(dg) * cos(h), dy = sin(h), dz = -sin(dg) * cos(h); hand(Z, D, 1, 0, 0.06 + dx * 0.44, 1.32 + dy * 0.44, 0.13 + dz * 0.44, dx, dy + 0.05, dz, -0.2, 0.75, -0.5, 0.75, 0, 0.5); if (a < 1) greif(Z, D, a, 1);
    },
    winken(Z, D, o, t) { grund(Z, D); ruhe(Z, D, t, 0.7); blickW(Z, 0, 0.02); const w = 0.38 * sin(t * 8.2), dx = 0.16, dy = cos(w), dout = sin(w); hand(Z, D, 1, 1, 0.08 + 0.335 * dx, 1.49 + 0.335 * dy, 0.375 + 0.335 * dout, dx, dy, dout, -0.05, 0.1, -1, 0.04, 0.0, -0.4, 0.05, -0.8, 0.6); },
    zeigen(Z, D, o, t) {
      grund(Z, D); ruhe(Z, D, t, 0.6); const s = D.s; let x = 1, y = 0.08, z = 0, sd = 1; if (o.blick) { x = o.blick[0]; y = o.blick[1] - 1.42 * s; z = o.blick[2]; } let l = sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; sd = z < -0.42 ? 0 : 1; blickW(Z, 0, 0); Z[LX] = x; Z[LY] = y; Z[LZ] = z;
      const g = sd ? 1 : -1; if (x < 0.1) { x = 0.1; } hand(Z, D, sd, 0, x * 0.565, 1.41 + y * 0.565, 0.165 + g * z * 0.565, x, y, g * z, -y, 1, -0.2, 0.95, 0, 0.9, -0.1, -0.9, 0.3); Z[HA + sd * 16 + 15] = 0;
    },
    daumen(Z, D, o, t) { grund(Z, D); ruhe(Z, D, t, 0.7); blickW(Z, 0, 0); hand(Z, D, 1, 1, 0.40, 1.27 + 0.008 * sin(t * 3), 0.15, 0.74, 0.06, -0.62, -0.05, 1, 0.02, 1, 1, -1, -0.5, -0.8, 0.5); }
  };
  Object.assign(ANTEIL, {fahren:[0, 0], mitfahren:[0, 0], stapler:[0, 0], knien:[0, 0], krabbeln:[0, 0], stehen:[1, 1], warten:[1, 1], tablet:[0, 1], klemmbrett:[0, 1], reden:[1, 0], headset:[0, 0], einwinken:[0, 0], stopp:[0, 0], fluegel:[1, 0], pult:[1, 1], schieben:[0, 0], tragen:[0, 0], fassen:[0, 0], druecken:[0, 0], hocken:[0, 0], heben:[0, 0], ablegen:[0, 0], riegel:[1, 1], gurt:[1, 1], gurttief:[0, 0], netz:[1, 1], tanken:[1, 1], pruefen:[1, 0], winken:[1, 0], zeigen:[1, 0], daumen:[1, 0]});
  const SITZT = {fahren:1, mitfahren:1, stapler:1, knien:1, krabbeln:1}, KNIET = {knien:1, krabbeln:1};

  // Weg der Hände vom Hängen zum Ziel (a = 1)
  function greif(Z, D, a, nur) { for (let i = 0; i < 2; i++) { if (nur != null && i !== nur) continue; const o = HA + i * 16; for (let k = 0; k < 16; k++) H3[k] = Z[o + k]; haeng(Z, D, i, 0.03, 0.15, 0.22, 0.35); rumpfFK(D, Z); schulter(D, i); inRoot(D, Z, o, i, H1); if (H3[15] !== 0) { for (let k = 0; k < 16; k++) Z[o + k] = H3[k]; inRoot(D, Z, o, i, H2); } else { for (let k = 0; k < 16; k++) H2[k] = H3[k]; polAuto(H2, i); } mischHand(H1, H2, a, i); for (let k = 0; k < 16; k++) Z[o + k] = H1[k]; Z[o + 15] = 0; } }
  // Tablet oder Brett liegt auf der linken Hand
  const PN0 = [0.335, 1.135], E1 = [0.862, 0.507], NP = [-0.507, 0.862];
  function platte(Z, D) { hand(Z, D, 0, 1, PN0[0] - 0.012 * NP[0], PN0[1] - 0.018 * NP[1], 0.070, 0.6 * E1[0], 0.6 * E1[1], -0.8, 0.8 * E1[0], 0.8 * E1[1], 0.6, 0.10, 0.08, -0.2, -0.75, -0.6, 0.45); }
  // Rechte Fingerspitze auf Punkt a (nach rechts), b (nach oben) der Platte, h darüber
  function tippen(Z, D, a, b, h) {
    const x = PN0[0] + E1[0] * b + NP[0] * (h + 0.012), y = PN0[1] + E1[1] * b + NP[1] * (h + 0.012), z = a, f = [0.42, -0.62, -0.66], q = [0.10, 0.55, -0.83]; ablage(Z, D, x, y, z, f, q, 0.62, 0.06, 0.4);
  }
  function schreiben(Z, D, a, b, h) { const x = PN0[0] + E1[0] * b + NP[0] * (h + 0.05), y = PN0[1] + E1[1] * b + NP[1] * (h + 0.05), z = a + 0.035, f = [0.55, -0.42, -0.72], q = [0.10, 0.80, -0.58]; ablage(Z, D, x, y, z, f, q, 0.62, 0.42, 0.75); }
  function ablage(Z, D, x, y, z, f, q, faust, zeig, daum) { // Griff so, dass die Zeigefingerspitze bei x, y, z liegt
    let l = Math.hypot(f[0], f[1], f[2]); const fx = f[0] / l, fy = f[1] / l, fz = f[2] / l; l = q[0] * fx + q[1] * fy + q[2] * fz; let tx = q[0] - l * fx, ty = q[1] - l * fy, tz = q[2] - l * fz; l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const px = -(fy * tz - fz * ty), py = -(fz * tx - fx * tz), pz = -(fx * ty - fy * tx), w = zeig < 0.2 ? 0.072 : 0.045;
    hand(Z, D, 1, 1, x - fx * w - tx * 0.03 + px * 0.018, y - fy * w - ty * 0.03 + py * 0.018, z - fz * w - tz * 0.03 + pz * 0.018, fx, fy, fz, tx, ty, tz, faust, zeig, daum, -0.55, -0.6, 0.6);
  }
  function sitzen(Z, D, o, t) {
    grund(Z, D); const s = D.s, h = o.sitz == null ? 0.95 : o.sitz; Z[PY] = h + 0.112 * s - 0.93 * s; Z[PX] = -0.02 * s; Z[PN] = -0.16; Z[BN] = 0.16 + 0.008 * sin(t * 1.6 + D.ph);
    if (o.dach != null) { const e = clamp(h + 0.548 * D.h + 0.025 - o.dach, 0, 0.12); Z[PN] += 3.2 * e; Z[BN] += 3.8 * e; } // große Leute machen sich unter dem Dach klein
    fuss(Z, D, 0, 0.44, 0.12, 0.05, 0.10, 0.05, 0); fuss(Z, D, 1, 0.47, 0.10, 0.22, 0.06, 0, 0); Z[FU + 1] = Z[FU + 9] = max(0, h - 0.42);
  }
  // Hand am Lenkrad. al: Winkel ab oben nach rechts. Rad dreht mit lenk (links positiv)
  function kranz(Z, D, o, sd, al, l) {
    const s = D.s, h = o.sitz == null ? 0.95 : o.sitz, c = o.rad, r = (o.radR || 0.18) / s, w = o.radW == null ? 0.60 : o.radW, cw = cos(w), sw = sin(w), a = al - l * LENK, ca = cos(a), sa = sin(a), x = (c ? c[0] : 0.42 * s) / s, y = (c ? c[1] : h + 0.27 * s) / s, z = (c ? c[2] : 0) / s, g = sd ? 1 : -1, vz = sd ? -1 : 1;
    const tx = -sa * cw * vz, ty = -sa * sw * vz, tz = ca * vz; hand(Z, D, sd, 0, x + r * ca * cw, y + r * ca * sw, g * (z + r * sa), 0.90, 0.20, -0.25, tx, ty, g * tz, 0.92, 0.9, 0.85, -0.35, -0.75, 0.55);
  }
  const G1P = new Float64Array(3), G2P = new Float64Array(3);
  function lehnen(Z, D) { for (let k = 0; k < 3; k++) { G1P[k] = Z[HA + k]; G2P[k] = Z[HA + 16 + k]; } rumpfFK(D, Z); reichen(D, Z, G1P, G2P, 1, 1, 1, 1); } // Oberkörper kommt mit, wenn der Arm nicht reicht
  const LENK = 0.9;

  /* ---------- Gehen und Laufen ---------- */
  // Periodische Kurve durch Stützwerte [Phase, Wert], weich
  function kurve(P, p) { const n = P.length; let i = 0; while (i < n - 1 && p >= P[i + 1][0]) i++; const a = P[i], b = P[i + 1] || [P[0][0] + 1, P[0][1]], z = i ? P[i - 1] : [P[n - 1][0] - 1, P[n - 1][1]], c = P[i + 2] || [P[(i + 2) % n][0] + 1, P[(i + 2) % n][1]], h = b[0] - a[0], q = (p - a[0]) / h, m0 = (b[1] - z[1]) / (b[0] - z[0]) * h, m1 = (c[1] - a[1]) / (c[0] - a[0]) * h, q2 = q * q, q3 = q2 * q; return (2 * q3 - 3 * q2 + 1) * a[1] + (q3 - 2 * q2 + q) * m0 + (-2 * q3 + 3 * q2) * b[1] + (q3 - q2) * m1; }
  // Fußneigung über die Phase (0 = Ferse setzt auf)
  const NG = [[0, 0.30], [0.05, 0.12], [0.10, 0], [0.22, 0], [0.34, 0], [0.42, -0.10], [0.52, -0.46], [0.62, -0.98], [0.70, -0.92], [0.80, -0.30], [0.88, 0.10], [0.95, 0.28]], NL = [[0, 0.10], [0.05, 0], [0.12, 0], [0.18, -0.06], [0.28, -0.50], [0.36, -1.00], [0.50, -1.35], [0.62, -1.10], [0.80, -0.20], [0.92, 0.14]];
  // Schrittlänge in festen Stufen, damit die Phase bei wechselndem tempo nicht springt
  function gang(D, act, tempo, takt) {
    const s = D.s; if (takt) return {C:takt, b:0.62, x0:0.22 * takt / s, lauf:0}; if (act === 'hocken') return {C:0.80 * s, b:0.68, x0:0.24, lauf:0}; if (act === 'schieben') return {C:(tempo < 0.7 ? 0.85 : 1.15) * s, b:0.66, x0:0.10, lauf:0};
    const v = tempo / sqrt(s); return v < 0.75 ? G1(D, 0.95, 0.66, 0.24) : v < 1.75 ? G1(D, 1.38, 0.62, 0.305) : v < 2.3 ? G1(D, 1.66, 0.58, 0.34) : v < 3.1 ? {C:2.25 * s, b:0.38, x0:0.32, lauf:1} : {C:2.7 * s, b:0.34, x0:0.33, lauf:1};
  }
  const G1 = (D, C, b, x0) => ({C:C * D.s, b, x0, lauf:0});
  // be: Richtung vom Weg im Vergleich zum Körper. 0 vorwärts, positiv nach links, PI rückwärts
  const GP = {g:null, cb:1, sb:0, hk:1, k:0, u:[0, 0]}; // letzter Gang für boden: u ist der Teil vom Schwung je Fuß, k der Anteil Gehen
  function schritt(Z, D, weg, tempo, act, be, takt) {
    const s = D.s, g = gang(D, act, tempo, takt), C = g.C / s, p0 = weg / g.C + g.x0 / C, lauf = g.lauf, gross = C / 1.38, tief = act === 'hocken', cb = be ? cos(be) : 1, sb = be ? sin(be) : 0, hb = be ? 0.35 + 0.65 * max(0, cb) : 1; Z.fill(0); GP.g = g; GP.cb = cb; GP.sb = sb; GP.hk = (lauf ? 1 : tief ? 0.6 : min(1.05, 0.35 + 0.65 * gross)) * hb;
    let pl = 0;
    for (let i = 0; i < 2; i++) {
      let p = p0 + i * 0.5; p -= Math.floor(p); if (!i) pl = p; const xr = -(1 - g.b) * C, x1 = g.x0 - g.b * C, u = (p - g.b) / (1 - g.b); let x, y = 0;
      if (p <= g.b) x = g.x0 - C * p; else { const u2 = u * u, u3 = u2 * u; x = (2 * u3 - 3 * u2 + 1) * x1 + (u3 - 2 * u2 + u) * xr + (-2 * u3 + 3 * u2) * g.x0 + (u3 - u2) * xr; const w = sin(PI * Math.pow(u, 0.75)); y = lauf ? 0.17 * w * sqrt(w) : (tief ? 0.07 : 0.045 * min(1, gross)) * w * w; }
      // Phase auf die Kurve abbilden (Standende bei 0.62 bzw. 0.36)
      const e = lauf ? 0.36 : 0.62, pk = p <= g.b ? p / g.b * e : e + u * (1 - e), h = kurve(lauf ? NL : NG, pk) * GP.hk; GP.u[i] = max(0, u); const fl = p <= g.b ? 1 : max(0, 1 - u * 3);
      if (p > g.b) { const q = sin(PI * u), m = 0.016 * q - y - tiefP(h, fl), e2 = 0.012 * q; y += (m + sqrt(m * m + e2 * e2)) / 2; } // Spitze schleift nicht
      fuss(Z, D, i, x * cb, (lauf ? 0.055 : 0.068) + 0.04 * abs(sb) - (i ? 1 : -1) * x * sb, h, 0.09, 0, fl, y); Z[SW + i] = u > 0 ? smooth(0, 0.22, u) * smooth(1, 0.78, u) : 0;
    }
    const c1 = cos(2 * PI * pl), c2 = cos(4 * PI * (pl - (lauf ? g.b / 2 : 0.05))), sq = cos(2 * PI * (pl - g.b / 2)); // Stand links in der Mitte: sq = 1
    Z[PY] = lauf ? (-0.062 - 0.032 * c2) * s : (-0.030 * gross - 0.021 * gross * c2) * s; Z[PZ] = (lauf ? -0.008 : -0.020) * s * sq; Z[PR] = (lauf ? 0.05 : 0.055) * sq; Z[PG] = -0.10 * c1 * min(1.2, gross); Z[PN] = lauf ? 0.10 : 0.03; Z[BN] = (lauf ? 0.12 : 0.04) + 0.015 * c2; Z[BG] = (lauf ? 0.26 : 0.20) * c1 * min(1.2, gross); Z[BR] = -0.06 * sq; blickW(Z, 0, lauf ? -0.02 : -0.05);
    for (let i = 0; i < 2; i++) { const c = i ? -c1 : c1, w = lauf ? 0.62 : 0.40 * min(1.2, gross); haeng(Z, D, i, -c * w + (lauf ? -0.12 : 0.02), 0.16, lauf ? 1.45 - 0.25 * c : 0.30 - 0.20 * c * min(1, gross), 0.30, lauf ? 0.62 : 0.30); }
    return g;
  }

  /* ---------- Zusammensetzen ---------- */
  // Ellbogen nach hinten unten, bei hohen Händen nach außen
  function polAuto(H, sd) { if (H[9] || H[10] || H[11]) return; const g = sd ? 1 : -1, x = H[0] - SO[0], y = H[1] - SO[1], z = H[2] - SO[2], l = sqrt(x * x + y * y + z * z) || 1, k = smooth(-0.1, 0.75, y / l); H[9] = mix(-0.55, 0.05, k); H[10] = mix(-0.75, -0.30, k); H[11] = g * mix(0.42, 1, k); }
  // Handwerte aus dem Feld in den Raum von root. schulter() muss vorher gerechnet sein
  function inRoot(D, Z, o, sd, H) {
    const m = Z[o + 15]; for (let k = 0; k < 16; k++) H[k] = Z[o + k]; H[15] = 0;
    if (m === 2) { H[0] += SO[0]; H[1] += SO[1]; H[2] += SO[2]; }
    else if (m === 1) { const b = D.b; dreh(H, 0, Z[o] - b[6], Z[o + 1] - b[7], Z[o + 2] - b[8]); H[0] += T[6]; H[1] += T[7]; H[2] += T[8]; dreh(H, 3, H[3], H[4], H[5]); dreh(H, 6, H[6], H[7], H[8]); dreh(H, 9, H[9], H[10], H[11]); }
    polAuto(H, sd);
  }
  function dreh(H, o, x, y, z) { H[o] = R[18] * x + R[21] * y + R[24] * z; H[o + 1] = R[19] * x + R[22] * y + R[25] * z; H[o + 2] = R[20] * x + R[23] * y + R[26] * z; }
  // Handlage (Finger, Daumenseite) als Quaternion und Mischen auf dem kürzesten Weg
  function handQ(H, q) {
    let fx = H[3], fy = H[4], fz = H[5], tx = H[6], ty = H[7], tz = H[8], l = 1 / (sqrt(fx * fx + fy * fy + fz * fz) || 1); fx *= l; fy *= l; fz *= l; l = tx * fx + ty * fy + tz * fz; tx -= l * fx; ty -= l * fy; tz -= l * fz; l = 1 / (sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= l; ty *= l; tz *= l;
    const o = 9 * NB; R[o] = fx; R[o + 1] = fy; R[o + 2] = fz; R[o + 3] = tx; R[o + 4] = ty; R[o + 5] = tz; R[o + 6] = fy * tz - fz * ty; R[o + 7] = fz * tx - fx * tz; R[o + 8] = fx * ty - fy * tx; quat(o, q);
  }
  const RA = new Float64Array(16), RB = new Float64Array(16), qd = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  // Drehsinn aus den festen Werten der beiden Handlungen, damit er sich beim Mischen nie umkehrt
  function drehsinn(o) { for (let k = 3; k < 9; k++) { RA[k] = ZA[o + k]; RB[k] = ZB[o + k]; } handQ(RA, QC); handQ(RB, QD); return qd(QC, QD) < 0 ? -1 : 1; }
  const QC = new Float64Array(4), QD = new Float64Array(4);
  function drehMisch(H, w, sinn) {
    let c = qd(QA, QB), f = 1; if (sinn ? qd(QA, QC) * qd(QB, QD) * sinn < 0 : c < 0) { c = -c; f = -1; } let a = 1 - w, b = w; if (c < 0.9995) { const g = Math.acos(max(-0.985, c)), s = sin(g); a = sin(a * g) / s; b = sin(b * g) / s; }
    b *= f; const x = a * QA[0] + b * QB[0], y = a * QA[1] + b * QB[1], z = a * QA[2] + b * QB[2], q = a * QA[3] + b * QB[3]; H[3] = 1 - 2 * (y * y + z * z); H[4] = 2 * (x * y + z * q); H[5] = 2 * (x * z - y * q); H[6] = 2 * (x * y - z * q); H[7] = 1 - 2 * (x * x + z * z); H[8] = 2 * (y * z + x * q);
  }
  // Mischen im Bogen um die Schulter, damit die Hand nie durch den Körper fährt
  function mischHand(A1, B1, w, sd, sinn) {
    if (w <= 0) return; if (w >= 1) { for (let k = 0; k < 16; k++) A1[k] = B1[k]; return; } const g = sd ? 1 : -1, sx = SO[0], sy = SO[1], sz = SO[2]; let ax = A1[0] - sx, ay = A1[1] - sy, az = A1[2] - sz, bx = B1[0] - sx, by = B1[1] - sy, bz = B1[2] - sz; const la = sqrt(ax * ax + ay * ay + az * az) || 1, lb = sqrt(bx * bx + by * by + bz * bz) || 1, dot = (ax * bx + ay * by + az * bz) / la / lb, v = 1 - w, q = 4 * w * v * clamp((0.35 - dot) / 1.35, 0, 1);
    const x = ax / la * v + bx / lb * w + q * 0.60, y = ay / la * v + by / lb * w, z = az / la * v + bz / lb * w + q * 0.60 * g, l = (la * v + lb * w) / (sqrt(x * x + y * y + z * z) || 1);
    A1[0] = sx + x * l; A1[1] = sy + y * l; A1[2] = sz + z * l; for (let k = 9; k < 15; k++) A1[k] = A1[k] * v + B1[k] * w; handQ(A1, QA); handQ(B1, QB); drehMisch(A1, w, sinn);
  }

  const klemm = v => v > 0 ? v < 1 ? v : 1 : 0;

  // Eine Handlung mit Gehen: Körper und Füße fertig in Z, Gang für die Arme in W. Gibt den Anteil Gehen zurück
  function lage(D, Z, W, o, act, t, k) {
    D.k = klemm(k || 0); AKT[act](Z, D, o, t); const g = SITZT[act] ? 0 : kit.smooth(0, 1, klemm(o.gehen || 0)), s = D.s; if (g <= 0) return 0;
    schritt(W, D, o.weg || 0, o.tempo == null ? 1.3 : o.tempo, act, o.richt || 0, o.takt || 0); const hock = act === 'hocken', schub = act === 'schieben', trag = ANTEIL[act][0] === 0 && ANTEIL[act][1] === 0;
    if (hock || schub) { W[PY] = Z[PY] + W[PY] * 0.4 + (schub ? -0.02 * s : 0); W[PX] = Z[PX]; W[PN] = Z[PN]; W[BN] = Z[BN]; W[BG] *= 0.3; for (let i = LX; i <= LR; i++) W[i] = Z[i]; if (hock) W[FU + 2] = W[FU + 10] = 0.13 * s; }
    else if (trag) { W[BN] += Z[BN] - 0.03; W[PN] += Z[PN]; W[BG] *= 0.4; for (let i = LX; i <= LR; i++) W[i] = Z[i]; }
    for (let i = KG; i < KO + 4; i++) W[i] = Z[i]; const v = 1 - g; for (let i = 0; i < HA; i++) Z[i] = Z[i] * v + W[i] * g; Z[SW] = W[SW] * g; Z[SW + 1] = W[SW + 1] * g; GP.k = o.takt ? g : 0; return g;
  }
  // Hand einer Handlung im Raum von root, mit Armschwung und Ziel hl oder hr
  // gf ist der Anteil Weg zum Ziel: 0 die Hand ist frei, 1 sie ist am Ziel
  function handLage(D, Z, W, g, act, i, ziel, H, gf) {
    const off = HA + i * 16, an = g * ANTEIL[act][i]; inRoot(D, Z, off, i, H); if (an > 0) { inRoot(D, W, off, i, H2); mischHand(H, H2, an, i); }
    if (!ziel || gf <= 0 || i && act === 'ablegen') return; if (gf >= 1) { anZiel(D, act, i, ziel, H); return; }
    for (let k = 0; k < 16; k++) H4[k] = H[k]; anZiel(D, act, i, ziel, H4); mischHand(H, H4, gf, i, 0);
  }
  function anZiel(D, act, i, ziel, H) {
    H[0] = ziel[0]; H[1] = ziel[1]; H[2] = ziel[2]; if (ANTEIL[act][i] !== 1) return;
    H[9] = H[10] = H[11] = 0; H[12] = H[13] = 0.32; H[14] = 0.3; polAuto(H, i); zwei(SO[0], SO[1], SO[2], H[0], H[1], H[2], D.l1 * D.s, (D.l2 + 0.085) * D.s, H[9], H[10], H[11], false);
    H[3] = K[6]; H[4] = K[7]; H[5] = K[8]; H[6] = K[10] * K[8] - K[11] * K[7]; H[7] = K[11] * K[6] - K[9] * K[8]; H[8] = K[9] * K[7] - K[10] * K[6];
  }
  // Zwei Lagen mischen. Die Füße gehen nacheinander und heben dabei ab, wenn sie den Ort wechseln
  function mischLage(D, Z, B, w, lang) {
    const v = 1 - w, s = D.s; for (let k = 0; k < FU; k++) Z[k] = Z[k] * v + B[k] * w; for (let k = SW; k < NZ; k++) Z[k] = Z[k] * v + B[k] * w;
    for (let i = 0; i < 2; i++) { const o = FU + i * 8, d = Math.hypot(Z[o] - B[o], Z[o + 2] - B[o + 2]) / s, u = mix(i ? smooth(0.42, 0.96, lang) : smooth(0.04, 0.58, lang), w, smooth(0.10, 0.02, d)); for (let k = 0; k < 8; k++) Z[o + k] += (B[o + k] - Z[o + k]) * u; Z[o + 1] += 4 * u * (1 - u) * 0.07 * s * smooth(0.02, 0.22, d); }
  }
  const WA = feld(), WB = feld();
  // Boden mit Stufen oder Gefälle. b(x) ist die Höhe vom Boden x Meter vor der Person. Im Stand steht der Fuß genau auf, beim Vorschwingen geht er über die Kanten
  // Neigung vom Boden unter dem Fuß. An einer Kante liegt die Mitte nicht auf der Linie, dort steht der Fuß flach
  const hang = (b, x) => { const b0 = b(x - 0.07), b1 = b(x + 0.11), n = (b1 - b0) / 0.18; return abs(n) < 0.6 && abs(b0 + b1 - 2 * b(x + 0.02)) < 0.02 ? n : 0; };
  function auftritt(Z, i, b, s, k) {
    const o = FU + i * 8, x = Z[o], w = Z[SW + i], n = hang(b, x), a = Math.atan(w > 0 ? (hang(b, x - 0.12) + hang(b, x - 0.06) + n + hang(b, x + 0.06) + hang(b, x + 0.12)) / 5 : n), t = Z[o + 3] + a * (1 - 0.7 * w) * k; let h = b(x + 0.03 * s);
    if (n) h = b(x + 0.02) + n * (mix(BALLEN, FERSE, smooth(-0.12, 0.12, t)) * s - 0.02); else { const l = max(b(x - 0.07), b(x + 0.11)); if (l > h && l < h + 0.06) h = l; }
    if (w > 0) { let m = 0; for (let q = -1; q < 2; q++) m += max(b(x - 0.10 + q * 0.05), b(x + 0.05 + q * 0.05), b(x + 0.20 + q * 0.05)); h = mix(h, m / 3 + 0.02, w); }
    Z[o + 1] += h * k; Z[o + 3] = t;
  }

  function pose(P, o) {
    o = o || {}; const D = P.D, s = D.s, t = o.t || 0; let act = AKT[o.act] ? o.act : 'stehen', act2 = o.act2 && AKT[o.act2] ? o.act2 : null; const lin = act2 ? klemm(o.mix || 0) : 0, mi = lin * lin * (3 - 2 * lin);
    GP.k = 0; const gf = o.griff == null ? 1 : klemm(o.griff), bk = o.blickK == null ? 1 : klemm(o.blickK); // Anteil für Hände und Blick
    const sw = o.schwung == null ? 1 : klemm(o.schwung); // Anteil vom Armschwung beim Gehen
    const Z = Z0, gA = sw * lage(D, ZA, WA, o, act, t, o.k), gB = mi > 0 ? sw * lage(D, ZB, WB, o, act2, t, o.k2 == null ? o.k : o.k2) : 0, sitzt = mix(SITZT[act] || 0, act2 ? SITZT[act2] || 0 : 0, mi); Z.set(ZA); if (mi > 0) { mischLage(D, Z, ZB, mi, lin); if (!KNIET[act] !== !KNIET[act2]) Z[PY] += 0.22 * mi * (1 - mi) * s; } // beim Hinknien bleibt das Knie über dem Boden
    for (let i = FU; i < FU + 16; i += 8) if (!sitzt) { const q = Z[i + 1] / s + tiefP(Z[i + 3], Z[i + 6]); if (q < 0) Z[i + 1] -= q * s; }
    if (o.boden && sitzt < 1) for (let i = 0; i < 2; i++) auftritt(Z, i, o.boden, s, 1 - sitzt);
    if (o.beuge) { Z[PN] += 0.42 * o.beuge; Z[BN] += 0.58 * o.beuge; Z[PX] -= 0.13 * s * sin(o.beuge) * (1 - sitzt); Z[LY] -= 0.5 * sin(o.beuge) * (o.blick ? 1 - bk : 1); }
    const hl = o.hl || null, hr = o.hr || null, wr = (act === 'ablegen' ? 0 : 1 - mi) + (act2 && act2 !== 'ablegen' ? mi : 0); let bx = 0, by = 0, bz = 0;
    if (o.blick) { // Oberkörper dreht etwas mit, hinter dem Rücken wieder weniger
      bx = o.blick[0]; by = o.blick[1]; bz = o.blick[2]; const y = Math.atan2(-bz, bx), w = y * smooth(PI, 2.3, abs(y)); Z[BG] += clamp(w * 0.26, -0.40, 0.40) * bk;
    }
    rumpfFK(D, Z); if (gf > 0 && (hl || hr && wr > 0)) reichen(D, Z, hl, wr > 0 ? hr : null, wr, sitzt, gf, o.knie == null ? 1 : o.knie);
    for (let i = 0; i < 2; i++) {
      const H = i ? P.hr : P.hl, ziel = i ? hr : hl; schulter(D, i); handLage(D, ZA, WA, gA, act, i, ziel, H, gf); if (mi > 0) { handLage(D, ZB, WB, gB, act2, i, ziel, H1, gf); mischHand(H, H1, mi, i, !ziel && gA * ANTEIL[act][i] < 0.5 && gB * ANTEIL[act2][i] < 0.5 ? drehsinn(HA + i * 16) : 0); } arm(D, H, i);
    }
    if (o.blick && bk > 0) {
      ort(D.b, HALS, BRUST); let gx = bx - T[9], gy = by - T[10] - 0.18 * s, gz = bz - T[11]; const y = Math.atan2(-gz, gx), w = smooth(PI, 2.3, abs(y)), h = sqrt(gx * gx + gz * gz); if (w < 1) { gx = cos(y * w) * h; gz = -sin(y * w) * h; }
      if (bk < 1) { const l0 = (1 - bk) / (sqrt(Z[LX] * Z[LX] + Z[LY] * Z[LY] + Z[LZ] * Z[LZ]) || 1), l1 = bk / (sqrt(gx * gx + gy * gy + gz * gz) || 1); gx = Z[LX] * l0 + gx * l1; gy = Z[LY] * l0 + gy * l1; gz = Z[LZ] * l0 + gz * l1; }
      Z[LX] = gx; Z[LY] = gy; Z[LZ] = gz;
    }
    kopfFK(D, Z); boden(D, Z, sitzt < 1 ? o.boden : null, 1 - sitzt); bein(D, Z, 0); bein(D, Z, 1); schreibe(P, Z);
  }
  // Reicht der Arm nicht, hilft der Körper: vorbeugen, in die Knie, strecken. kn 0: die Beine bleiben gerade, zum Beispiel vor einer Bordwand
  function reichen(D, Z, hl, hr, wr, sitzt, gf, kn) {
    const s = D.s, L = (D.l1 + D.l2 + 0.080) * s;
    for (let n = 0; n < 3; n++) {
      let e = 0, tief = 0, su = 0; for (let i = 0; i < 2; i++) { const h = i ? hr : hl; if (!h) continue; schulter(D, i); const x = h[0] - SO[0], y = h[1] - SO[1], z = h[2] - SO[2], d = (sqrt(x * x + y * y + z * z) - L) * (i ? wr : 1) * gf; if (d > 0) { if (d > e) e = d; su += d; tief += d * clamp(-y / (d + L), -1, 1); } }
      // hoch 1: das Ziel liegt über der Schulter, strecken. hoch 0: vorbeugen. Dazwischen weich gemischt, sonst springt der Kopf
      if (e <= 0) return; tief /= su; const hoch = smooth(0.12, -0.30, tief), vor = 1 - hoch, ab = max(0, tief), q = min(e, 0.35);
      Z[PY] += hoch * min(0.05 * s, e * 0.4) * max(0, -tief) - vor * (1 - sitzt) * q * 0.75 * ab * kn * smooth(-0.62, -0.30, Z[PY] / s); Z[PX] -= vor * (1 - sitzt) * q * 0.20 * ab;
      Z[BN] += vor * q * 0.95 - hoch * e * 0.2; Z[PN] += vor * q * 0.95 + hoch * e * 0.35 * (1 + min(0, tief)); rumpfFK(D, Z);
    }
  }
  // So hoch darf die Hüfte höchstens sein, damit das Bein den Fuß i erreicht
  function grenze(D, Z, i) {
    const s = D.s, L = (D.l3 + D.l4) * 0.9985 * s, o = FU + i * 8, sg = i ? 1 : -1, h = (OSB + i * NS) * 3, g = -sg * Z[o + 4], a = Z[o + 3], piv = (a > 0 ? FERSE : BALLEN) * s, py = a > 0 ? 0 : BALLY * s, ky = D.knoechel * s - py, ax = piv - piv * cos(a) - ky * sin(a), ay = py - piv * sin(a) + ky * cos(a), dx = Z[o] + ax * cos(g) - T[h], dz = sg * Z[o + 2] - ax * sin(g) - T[h + 2]; return Z[o + 1] + ay + sqrt(max(0, L * L - dx * dx - dz * dz));
  }
  // Dieselbe Grenze für den Augenblick, in dem der Fuß abhebt (ende 0) oder aufsetzt (ende 1). ab ist der Weg dorthin
  const ZC = feld();
  function auftrittBei(D, i, b, k, u, ende) {
    const g = GP.g, s = D.s, C = g.C / s, o = FU + i * 8, x = g.x0 - (ende ? 0 : C * g.b), h = kurve(g.lauf ? NL : NG, ende ? 0 : g.lauf ? 0.36 : 0.62) * GP.hk, ab = (ende ? 1 - u : -u) * (1 - g.b) * g.C * GP.cb;
    fuss(ZC, D, i, x * GP.cb, (g.lauf ? 0.055 : 0.068) + 0.04 * abs(GP.sb) - (i ? 1 : -1) * x * GP.sb, h, 0.09, 0, 1, 0); const q = tiefP(h, 1); if (q < 0) ZC[o + 1] -= q * s; ZC[SW + i] = 0; auftritt(ZC, i, d => b(d + ab), s, k); return grenze(D, ZC, i);
  }
  // Becken nur so hoch, dass beide Füße ihr Ziel erreichen. Auf Stufen gleitet die Grenze während des ganzen Schwungs vom alten zum neuen Auftritt, sonst hüpft die Figur
  function boden(D, Z, b, k) {
    let tief = 0;
    for (let i = 0; i < 2; i++) { ort(D.b, OSB + i * NS, BECKEN); const hy = T[(OSB + i * NS) * 3 + 1], u = GP.u[i]; let y = grenze(D, Z, i); if (b && GP.k > 0 && u > 0) y = mix(y, mix(min(hy, auftrittBei(D, i, b, k, u, 0)), min(hy, auftrittBei(D, i, b, k, u, 1)), u * u * (3 - 2 * u)), GP.k); if (hy - y > tief) tief = hy - y; }
    if (tief > 0) { P0 = tief; for (let k = 1; k < 3 * NB; k += 3) T[k] -= tief; } else P0 = 0;
  }
  let P0 = 0;

  function schreibe(P, Z) {
    const D = P.D, b = D.b, m = P.skel.boneMatrices;
    for (let i = 0, k = 0, j = 0, q = 0; i < NB; i++, k += 9, j += 3, q += 16) {
      const a0 = R[k], a1 = R[k + 1], a2 = R[k + 2], b0 = R[k + 3], b1 = R[k + 4], b2 = R[k + 5], c0 = R[k + 6], c1 = R[k + 7], c2 = R[k + 8], x = b[j], y = b[j + 1], z = b[j + 2];
      m[q] = a0; m[q + 1] = a1; m[q + 2] = a2; m[q + 4] = b0; m[q + 5] = b1; m[q + 6] = b2; m[q + 8] = c0; m[q + 9] = c1; m[q + 10] = c2; m[q + 12] = T[j] - a0 * x - b0 * y - c0 * z; m[q + 13] = T[j + 1] - a1 * x - b1 * y - c1 * z; m[q + 14] = T[j + 2] - a2 * x - b2 * y - c2 * z;
    }
    P.skel.neu = true; const pm = P.propSkel.boneMatrices; handObj(P.handL, P.hl, pm, 0); handObj(P.handR, P.hr, pm, 16);
    // Last zwischen den Händen
    const A1 = P.hl, B1 = P.hr; let x = (A1[0] + B1[0]) / 2, y = (A1[1] + B1[1]) / 2 + 0.08, z = (A1[2] + B1[2]) / 2, w = Math.atan2(-(A1[0] - B1[0]), -(A1[2] - B1[2])); if (Z[KG] > 0) { const k = Z[KG]; x = mix(x, Z[KO], k); y = mix(y, Z[KO + 1], k); z = mix(z, Z[KO + 2], k); w = mix(w, Z[KO + 3], k); }
    const c = cos(w), q = sin(w); pm[32] = c; pm[33] = 0; pm[34] = -q; pm[36] = 0; pm[37] = 1; pm[38] = 0; pm[40] = q; pm[41] = 0; pm[42] = c; pm[44] = x; pm[45] = y; pm[46] = z; P.propSkel.neu = true; P.last.position.set(x, y, z); P.last.rotation.set(0, w, 0);
  }
  const M4 = new THREE.Matrix4();
  function handObj(ob, H, pm, o) {
    const e = M4.elements, zx = H[4] * H[8] - H[5] * H[7], zy = H[5] * H[6] - H[3] * H[8], zz = H[3] * H[7] - H[4] * H[6]; e[0] = H[3]; e[1] = H[4]; e[2] = H[5]; e[4] = H[6]; e[5] = H[7]; e[6] = H[8]; e[8] = zx; e[9] = zy; e[10] = zz; e[12] = H[0]; e[13] = H[1]; e[14] = H[2]; ob.position.set(H[0], H[1], H[2]); ob.quaternion.setFromRotationMatrix(M4);
    for (let k = 0; k < 15; k++) pm[o + k] = e[k];
  }

  /* ---------- Figur ---------- */
  function skelett(n) {
    const kn = [], inv = []; for (let i = 0; i < n; i++) { kn.push({matrixWorld:new THREE.Matrix4()}); inv.push(new THREE.Matrix4()); } const sk = new THREE.Skeleton(kn, inv); for (let i = 0; i < n; i++) sk.boneMatrices[i * 16] = sk.boneMatrices[i * 16 + 5] = sk.boneMatrices[i * 16 + 10] = sk.boneMatrices[i * 16 + 15] = 1;
    sk.neu = true; sk.update = function () { if (this.boneTexture && this.neu) { this.boneTexture.needsUpdate = true; this.neu = false; } }; return sk;
  }
  let mat = null; const material = () => mat || (mat = kit.uber({skinning:true}));
  function haut(geo, sk) { const m = new THREE.SkinnedMesh(geo, material()); m.bindMode = 'detached'; m.bind(sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; return m; }

  /* Gegenstände. Knochen 0 linke Hand, 1 rechte Hand, 2 Last. Handraum: x Finger, y Daumenseite, z links zur Handfläche, rechts weg davon */
  const an3 = k => ({skinIndex:[k, 0, 0, 0], skinWeight:[1, 0, 0, 0]});
  const DINGE = {
    tablet(b) { const x = {extra:an3(0)}; b.at(0.050, -0.045, 0.010, {rz:-0.6435}, () => { b.box(0.178, 0.250, 0.010, 0, 0, 0, 0x23282d, Object.assign({m:'plastic', b:0.003}, x)); b.box(0.156, 0.222, 0.002, 0, 0, 0.0055, 0x9fd0ea, Object.assign({m:'lamp', glow:0.35, b:0}, x)); b.box(0.156, 0.026, 0.002, 0, 0.098, 0.0062, 0x2d6fb0, Object.assign({m:'lamp', glow:0.3, b:0}, x)); [-0.05, -0.01, 0.03].forEach(y => b.box(0.12, 0.010, 0.002, -0.008, y, 0.0062, 0x35556b, Object.assign({m:'plastic', b:0}, x))); }); },
    klemmbrett(b) { const x = {extra:an3(0)}; b.at(0.050, -0.045, 0.010, {rz:-0.6435}, () => { b.box(0.225, 0.315, 0.005, 0, -0.01, 0, 0x7a5a3a, Object.assign({m:'wood', b:0.001}, x)); b.box(0.205, 0.285, 0.003, 0, -0.018, 0.003, 0xf4f4ef, Object.assign({m:'card', b:0, dirt:0}, x)); b.box(0.10, 0.030, 0.014, 0, 0.135, 0.008, 0xb8bfc5, Object.assign({m:'metal', b:0.003}, x)); [0.07, 0.04, 0.01, -0.02, -0.05, -0.08].forEach((y, i) => b.box(i % 3 === 2 ? 0.10 : 0.165, 0.004, 0.001, i % 3 === 2 ? -0.032 : 0, y, 0.0048, 0x70787f, Object.assign({m:'card', b:0}, x))); });
      b.bar([0.082, 0.030, 0.030], [0.002, 0.075, -0.050], 0.0042, 0x1f3f8a, Object.assign({m:'gloss', rad:6}, {extra:an3(1)})); },
    kellen(b) { [0, 1].forEach(k => { const x = {extra:an3(k)}; b.at(0, 0, 0, {rz:-SCHR}, () => { b.cyl(0.015, 0.15, 0, 0.005, 0, 0x1b1e22, Object.assign({m:'rubber', seg:8}, x)); b.cyl([0.019, 0.016], 0.02, 0, 0.088, 0, 0x30353a, Object.assign({m:'plastic', seg:8}, x)); b.plate([[0.022, 0], [0.066, 0.045], [0.078, 0.12], [0.066, 0.195], [0.032, 0.235], [-0.032, 0.235], [-0.066, 0.195], [-0.078, 0.12], [-0.066, 0.045], [-0.022, 0]], 0.016, 0, 0.095, 0, 0xff6a13, Object.assign({m:'lamp', plane:'zy', glow:0.85}, x)); b.plate([[0.012, 0.045], [0.042, 0.075], [0.049, 0.12], [0.042, 0.165], [0.018, 0.190], [-0.018, 0.190], [-0.042, 0.165], [-0.049, 0.12], [-0.042, 0.075], [-0.012, 0.045]], 0.020, 0, 0.095, 0, 0xffd9b0, Object.assign({m:'lamp', plane:'zy', glow:0.9}, x)); }); }); },
    stab(b) { const x = {extra:an3(1)}; b.at(0, 0, 0, {rz:-SCHR}, () => { b.cyl(0.0155, 0.16, 0, 0.005, 0, 0x1b1e22, Object.assign({m:'rubber', seg:8}, x)); b.cyl([0.021, 0.019], 0.03, 0, 0.095, 0, 0x30353a, Object.assign({m:'plastic', seg:8}, x)); b.cyl([0.019, 0.016], 0.32, 0, 0.27, 0, 0xff4a12, Object.assign({m:'lamp', seg:10, b:0.006, glow:1}, x)); }); },
    lampe(b) { const x = {extra:an3(1)}; b.at(0, 0, 0, {rz:-SCHR}, () => { b.cyl(0.0165, 0.17, 0, 0.0, 0, 0x22262b, Object.assign({m:'metal', seg:10}, x)); b.cyl([0.018, 0.029], 0.045, 0, 0.105, 0, 0x22262b, Object.assign({m:'metal', seg:10}, x)); b.cyl(0.025, 0.006, 0, 0.128, 0, 0xfff3d0, Object.assign({m:'lamp', seg:10, b:0, glow:1.2}, x)); }); },
    scanner(b) { const x = {extra:an3(1)}; b.at(0, 0, 0, {rz:-0.25}, () => { b.box(0.034, 0.12, 0.030, 0, 0.0, 0, 0x23282d, Object.assign({m:'plastic', b:0.006}, x)); b.box(0.155, 0.050, 0.062, 0.035, 0.082, 0, 0xffcc00, Object.assign({m:'plastic', b:0.009}, x)); b.box(0.085, 0.012, 0.050, -0.002, 0.110, 0, 0x1a1d21, Object.assign({m:'gloss', b:0.003}, x)); b.box(0.006, 0.030, 0.044, 0.114, 0.082, 0, 0xd02020, Object.assign({m:'lamp', b:0, glow:0.6}, x)); }); }
  };
  const PROPS = Object.keys(DINGE), dingGeo = {};
  function dinge(key) { if (dingGeo[key]) return dingGeo[key]; const b = new kit.Batch(); key.split('|').forEach(n => DINGE[n](b)); const g = b.geometry(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.2, 1.1, 0), 1.9); return dingGeo[key] = g; }

  function create(def) {
    def = def || {}; const D = masse(def), P = {def, D, h:D.h, an:{}, ACTS}, rnd = kit.rng('phase' + (def.id || '')); D.ph = rnd() * 6.283; D.art = rnd();
    const g = P.root = new THREE.Group(); g.name = 'Figur ' + (def.id || ''); P.skel = skelett(NB); P.body = haut(bauKoerper(def, D), P.skel); g.add(P.body);
    P.kopfH = D.h; P.dreiecke = D.dreiecke; P.handL = new THREE.Object3D(); P.handR = new THREE.Object3D(); P.last = new THREE.Object3D(); g.add(P.handL, P.handR, P.last); P.hl = new Float64Array(16); P.hr = new Float64Array(16);
    P.propSkel = skelett(3); P.dinge = null;
    P.hand = w => w === 'l' || w === 'links' ? P.handL : P.handR;
    P.prop = (name, an) => { if (!DINGE[name]) return P; P.an[name] = an !== false; const key = PROPS.filter(n => P.an[n]).join('|'); if (!key) { if (P.dinge) P.dinge.visible = false; return P; } if (!P.dinge) { P.dinge = haut(dinge(key), P.propSkel); g.add(P.dinge); } else P.dinge.geometry = dinge(key); P.dinge.visible = true; return P; };
    P.pose = o => { pose(P, o); return P; };
    (def.props || []).forEach(n => P.prop(n, true)); P.pose({act:'stehen', t:0}); return P;
  }
  const ACTS = Object.keys(AKT);
  /* Fahrer im Fahrzeug. f: Gerät aus A300F.gse3d oder dessen Maße {sitz, rad, radR, radNeig, bodenY, hebel, beifahrer}.
     lenk: derselbe Wert wie bei drive(weg, lenk). wo: 'beifahrer' setzt auf den zweiten Sitz. frei: Sitz ohne Lenkrad.
     pos und pose gelten im Raum vom Fahrzeug: P.root als Kind einhängen oder pos mit der Fahrzeuglage umrechnen */
  function sitzPose(f, lenk, t, o) {
    o = o || {}; const m = f.sitz ? f : f.m || f.def || {}, zweit = o.wo === 'beifahrer' && m.beifahrer, bei = zweit || m.frei, q = zweit ? m.beifahrer : m.sitz, pos = [q[0], m.bodenY, q[2]], lok = a => a ? [a[0] - pos[0], a[1] - pos[1], a[2] - pos[2]] : null, dach = m.hoehe ? m.hoehe - 0.09 - m.bodenY : undefined;
    if (bei) return {pos, pose:{act:'mitfahren', t:t || 0, sitz:q[1] - m.bodenY, dach}};
    return {pos, pose:{act:m.hebel ? 'stapler' : 'fahren', t:t || 0, sitz:q[1] - m.bodenY, lenk:clamp((lenk || 0) * 2.4 / LENK, -1, 1), rad:lok(m.rad), radR:m.radR || 0.18, radW:m.radNeig == null ? 0.6 : m.radNeig, hebel:lok(m.hebel), dach}};
  }
  A.people = {create, sitzPose, ACTS, PROPS, LENK, schrittlaenge:(tempo, h, act) => gang({s:(h || H0) / H0}, act, tempo == null ? 1.3 : tempo).C};
})(typeof window !== 'undefined' ? window : this);
