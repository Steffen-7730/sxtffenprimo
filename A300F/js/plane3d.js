/* A300F.plane3d: A300F, 777F, A320 und A319 von außen und innen. Reines THREE r128, nur mit A300F.kit.
   x = 0 Nase, x wächst zum Heck, y = 0 Rumpfmitte, links ist z positiv. Der Boden liegt bei y = -5 - AC.cy.
   Alle Maße kommen aus A300F.FLEET. Alle Setter sind reine Funktionen ihrer Werte. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {};
  if (typeof THREE === 'undefined' || !A.kit) { A.plane3d = null; return; }
  const kit = A.kit, PI = Math.PI, HP = PI / 2, clamp = kit.clamp, mix = kit.mix, sm = kit.smooth;
  const GELB = 0xffcc00, ROT = 0xc8102e;

  /* ---------- Farben und Oberflächen. t: 1 Rumpf mit Streifen, 2 Blech ohne Streifen, 3 Verkleidung innen, 4 offene Struktur ---------- */
  const S = {
    rumpf:{c:GELB, m:'gloss', r:0.30, d:0.2, t:1}, blech:{c:0xaeb6bd, m:'gloss', r:0.36, d:0.35, t:2}, klappe:{c:0xa2abb3, m:'gloss', r:0.38, d:0.4, t:2}, gelb:{c:GELB, m:'gloss', r:0.30, d:0.18, t:2},
    fuge:{c:0x33393e, m:'matte', d:0.1}, kante:{c:0xd3d8dc, m:'metal', r:0.24, me:0.92, d:0.2}, stahl:{c:0x8d959c, m:'steel'}, dunkel:{c:0x1b1f23, m:'matte', d:0.1}, gummi:{c:0x1d2023, m:'rubber', d:0.2},
    wand:{c:0xb9c0c5, m:'plastic', r:0.62, d:0.12, g:0.16, t:3}, decke:{c:0xc6ccd0, m:'plastic', r:0.66, d:0.05, g:0.2, t:3}, roh:{c:0x7f8a72, m:'matte', d:0.2, g:0.1, t:4}, rahmen:{c:0x9aa2a8, m:'paint', d:0.3, g:0.1}, schnitt:{c:0xd9443a, m:'matte', d:0, g:0.12},
    glas:{c:0x0e151b, m:'gloss', r:0.05, d:0}, lampe:{c:0xfff6e0, m:'lamp'}
  };

  /* ---------- Rechenhilfen ---------- */
  // Glatte Kurve durch Punkte, ohne Überschwingen
  function kurve(P) {
    const n = P.length, h = [], d = [], m = []; for (let i = 0; i < n - 1; i++) { h.push(P[i + 1][0] - P[i][0]); d.push((P[i + 1][1] - P[i][1]) / h[i]); }
    m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i])); m.push(0);
    return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const t = (x - P[i][0]) / h[i], a = t * t, b = a * t;
      return P[i][1] * (2 * b - 3 * a + 1) + h[i] * m[i] * (b - 2 * a + t) + P[i + 1][1] * (3 * a - 2 * b) + h[i] * m[i + 1] * (b - a); };
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  function rein(b, f, s, h, d) { // Form mit Oberfläche s einfügen, h Lackhöhe und d Schmutz je Ecke
    const B = b.solid, k0 = B.p.length / 3; b.add(f, 0, 0, 0, s.c, {m:s.m, dirt:s.d, glow:s.g, rough:s.r, metal:s.me, extra:b.deck ? {aT:[s.tr || 0]} : {aH:[s.t || 0, 0, 0]}});
    if (h && !b.deck) for (let k = 0; k < h.length; k++) if (h[k] != null) B.x.aH.v[(k0 + k) * 3 + 1] = h[k];
    if (d) for (let k = 0; k < d.length; k++) if (d[k] != null) B.m[(k0 + k) * 4 + 2] = d[k];
  }
  /* Fläche aus einem Punktgitter. f(i, j) gibt {p, n, u, v, h, d}. Ohne n wird die Normale aus den Nachbarn gerechnet und zeigt von der Mitte der Reihe weg.
     wahl: Oberfläche oder Funktion (i, j), null lässt das Feld weg. Die Drehrichtung der Dreiecke folgt immer der Normale. */
  function netz(b, ni, nj, f, wahl, o) {
    o = o || {}; const w = nj + 1, Q = []; for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) Q.push(f(i, j));
    if (!Q[0].n) {
      let s = 0; for (let i = 0; i <= ni; i++) { const c = [0, 0, 0]; for (let j = 0; j <= nj; j++) for (let k = 0; k < 3; k++) c[k] += Q[i * w + j].p[k] / w;
        for (let j = 0; j <= nj; j++) { const q = Q[i * w + j]; q.n = norm(kreuz(sub(Q[Math.min(ni, i + 1) * w + j].p, Q[Math.max(0, i - 1) * w + j].p), sub(Q[i * w + Math.min(nj, j + 1)].p, Q[i * w + Math.max(0, j - 1)].p))); s += dot(q.n, sub(q.p, c)); } }
      if (s < 0 !== !!o.um) Q.forEach(q => { q.n = [-q.n[0], -q.n[1], -q.n[2]]; });
    }
    const G = new Map();
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
      const s = typeof wahl === 'function' ? wahl(i, j) : wahl; if (!s) continue; let g = G.get(s); if (!g) G.set(s, g = {p:[], n:[], uv:[], i:[], h:[], d:[], m:new Map()});
      const e = [i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1], v = e.map(k => { let x = g.m.get(k); if (x == null) { const q = Q[k]; x = g.p.length / 3; g.m.set(k, x); g.p.push(q.p[0], q.p[1], q.p[2]); g.n.push(q.n[0], q.n[1], q.n[2]); g.uv.push(q.u || 0, q.v || 0); g.h.push(q.h); g.d.push(q.d); } return x; });
      const P = e.map(k => Q[k].p), nn = [0, 1, 2].map(k => Q[e[0]].n[k] + Q[e[1]].n[k] + Q[e[2]].n[k] + Q[e[3]].n[k]), dreh = dot(kreuz(sub(P[2], P[0]), sub(P[3], P[1])), nn) < 0;
      const tri = (a, c, d) => { const x = kreuz(sub(P[c], P[a]), sub(P[d], P[a])); if (dot(x, x) > 1e-14) { if (dreh) g.i.push(v[a], v[d], v[c]); else g.i.push(v[a], v[c], v[d]); } }; tri(0, 1, 2); tri(0, 2, 3);
    }
    G.forEach((g, s) => rein(b, g, s, g.h, g.d));
  }
  // Geschlossenes Band zwischen zwei Punktlisten, n(k) gibt die Normale
  const band = (b, P, Q, n, s) => netz(b, P.length, 1, (i, j) => { const k = i % P.length, p = (j ? Q : P)[k]; return {p, n:n(k), u:p[0], v:p[1]}; }, s);
  // Leiste mit Rechteck Querschnitt. q: [{p, n nach oben, s zur Seite}]
  function leiste(b, q, w, h, s) {
    [[-0.5, 0, -0.5, 1, 's', -1], [-0.5, 1, 0.5, 1, 'n', 1], [0.5, 1, 0.5, 0, 's', 1]].forEach(([a0, h0, a1, h1, r, vz]) => netz(b, q.length - 1, 1, (i, j) => { const k = q[i]; return {p:plus(plus(k.p, k.s, (j ? a1 : a0) * w), k.n, (j ? h1 : h0) * h), n:[k[r][0] * vz, k[r][1] * vz, k[r][2] * vz], u:i * 0.2, v:j * w}; }, s));
  }
  // Fächer um einen Punkt
  function faecher(b, m, P, n, s, h, d) { const f = {p:m.concat(...P), n:[], uv:[], i:[]}; for (let k = 0; k <= P.length; k++) { f.n.push(...n); f.uv.push(f.p[k * 3], f.p[k * 3 + 1]); }
    for (let k = 1; k < P.length; k++) { const v = dot(kreuz(sub(P[k - 1], m), sub(P[k], m)), n); if (v > 0) f.i.push(0, k, k + 1); else f.i.push(0, k + 1, k); } rein(b, f, s, h && f.n.map(() => h), d); }
  // Umriss mit runden Ecken gegen den Uhrzeigersinn in (x, q)
  function umriss(x0, x1, q0, q1, r, na, nq, nx) {
    const P = [], ecke = (cx, cq, w) => { for (let k = 0; k <= na; k++) P.push([cx + r * Math.cos(w + k / na * HP), cq + r * Math.sin(w + k / na * HP)]); };
    const gerade = (a, c, n) => { for (let k = 1; k < n; k++) P.push([mix(a[0], c[0], k / n), mix(a[1], c[1], k / n)]); };
    ecke(x0 + r, q0 + r, PI); gerade([x0 + r, q0], [x1 - r, q0], nx); ecke(x1 - r, q0 + r, PI * 1.5); gerade([x1, q0 + r], [x1, q1 - r], nq); ecke(x1 - r, q1 - r, 0); gerade([x1 - r, q1], [x0 + r, q1], nx); ecke(x0 + r, q1 - r, HP); gerade([x0, q1 - r], [x0, q0 + r], nq); return P;
  }

  /* ---------- Texturen ---------- */
  let tBlech = null; // RG Neigung, B dunkle Fuge. Kachel 2.133 m, Spante alle 0.53 m, Stringer alle 0.27 m
  function blechTex() {
    if (tBlech) return tBlech; const N = 512, H = new Float32Array(N * N), D = new Float32Array(N * N), W = v => (v + N) % N;
    const niet = (x, y) => { for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const r = Math.hypot(a, c), k = W(y + c) * N + W(x + a); H[k] += Math.max(0, 1 - r / 1.7); D[k] = Math.max(D[k], 0.5 * Math.max(0, 1 - Math.abs(r - 1.4) / 1.3)); } };
    for (let g = 0; g < 4; g++) for (let y = 4; y < N; y += 8) { niet(g * 128 + 4, y); if (g === 0) niet(g * 128 + 12, y); }
    for (let g = 0; g < 8; g++) for (let x = 4; x < N; x += 8) niet(x, g * 64 + 4);
    return tBlech = kit.canvasTex(N, N, x => { const im = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4; im.data[k] = 128 + 110 * (H[j * N + W(i - 1)] - H[j * N + W(i + 1)]) / 2; im.data[k + 1] = 128 + 110 * (H[W(j - 1) * N + i] - H[W(j + 1) * N + i]) / 2; im.data[k + 2] = 255 * D[j * N + i]; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); }, {data:true, aniso:8});
  }

  /* ---------- Materialien ---------- */
  const farbe = h => new THREE.Color(h);
  function mitFragment(m, key, L) { const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); L.forEach(([a, c]) => { sh.fragmentShader = sh.fragmentShader.replace(a, c); }); }; m.customProgramCacheKey = () => 'plane|' + key; return m; }
  const DEFS = 'attribute vec3 aH; varying vec3 vH; varying vec3 vTx; varying float vSd;', VERT = 'vH = aH; vTx = normalMatrix * vec3(1.0, 0.0, 0.0); vSd = position.z;';
  // Außenhaut: Streifen, Fenster, Türlinien, Kennung, Blechstöße und Nieten
  const LACK = [
    'vec3 hB = texture2D(tBlech, vDuv * 0.46875).xyz; float hSt = vH.y, hF = fwidth(vH.y) * 0.8 + 1e-5, hGl = 0.0; vec2 hW = fwidth(vDuv) + 1e-5; float hYm = vH.y * uR, hYf = fwidth(hYm) + 1e-5; vec2 hTu = vec2((vDuv.x - uTxB.x) / uTxB.z, (hYm - uTxB.y) / uTxB.w); if (vSd < 0.0) hTu.x = 1.0 - hTu.x; float hTa = texture2D(tTxt, clamp(hTu, 0.0, 1.0)).a;',
    'if (vH.x > 0.5 && vH.x < 1.5) {',
    '  float r = 1.0 - smoothstep(-0.62 - hF, -0.62 + hF, hSt); r = max(r, hBand(hSt, -0.53, -0.47, hF)); r = max(r, hBand(hSt, -0.42, -0.36, hF)); diffuseColor.rgb = mix(diffuseColor.rgb, uRot, r);',
    '  float f = min(hW.x + hYf, 0.4) * 0.6;',
    '  if (uFe.y > uFe.x) { float i = clamp(floor((vDuv.x - uFe.x) / uFe.z + 0.5), 0.0, floor((uFe.y - uFe.x) / uFe.z + 0.5)); float d = hBox(vec2(vDuv.x - uFe.x - i * uFe.z, hYm - uFe.w), vec2(0.115, 0.165), 0.095);',
    '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.46), 1.0 - smoothstep(0.025 - f, 0.025 + f, d)); hGl = 1.0 - smoothstep(-f, f, d); }',
    '  for (int k = 0; k < 6; k++) { vec4 t = uTu[k]; if (t.w <= 0.0 || (t.z < 0.0 && vSd > 0.0)) continue; vec2 p = vec2(vDuv.x - t.x, hYm - t.y); float d = hBox(p, vec2(abs(t.z), t.w), 0.12);',
    '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.57, 0.6), hBand(d, 0.012, 0.05, f) * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), hBand(d, -0.008, 0.008, f) * 0.85); hGl = max(hGl, 1.0 - smoothstep(-f, f, hBox(p - vec2(0.0, t.w * 0.42), vec2(0.09, 0.12), 0.07))); }',
    '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.026), hGl);',
    '  if (uTxB.z > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.02, 0.024), hTa * step(0.0, hTu.x) * step(hTu.x, 1.0) * step(0.0, hTu.y) * step(hTu.y, 1.0) * 0.92);',
    '}',
    'float hBl = 0.0; if (vH.x > 0.5 && vH.x < 2.5) { vec2 g = vec2(3.2, 2.215); vec2 q = abs(fract(vDuv / g + 0.5) - 0.5) * g; float l = max(hLin(q.x, 0.006, hW.x), hLin(q.y, 0.005, hW.y)); hBl = (1.0 - hGl); diffuseColor.rgb *= 1.0 - hBl * (l * 0.55 + hB.z * 0.35); }',
    'else if (vH.x > 2.5) { vec2 g = vH.x > 3.5 ? vec2(0.533, 0.8) : vec2(1.066, 1.3); vec2 q = abs(fract(vDuv / g + 0.5) - 0.5) * g; float l = max(hLin(q.x, vH.x > 3.5 ? 0.04 : 0.008, hW.x), hLin(q.y, 0.008, hW.y)); diffuseColor.rgb *= 1.0 - l * 0.45; }'
  ].join('\n');
  const LACKPARS = 'varying vec3 vH; varying vec3 vTx; varying float vSd; uniform sampler2D tBlech, tTxt; uniform vec3 uRot; uniform float uR; uniform vec4 uFe, uTxB; uniform vec4 uTu[6];\nfloat hBand(float s, float a, float b, float f) { return smoothstep(a - f, a + f, s) * (1.0 - smoothstep(b - f, b + f, s)); }\nfloat hLin(float d, float w, float f) { return (1.0 - smoothstep(w, w + f * 1.2, d)) * min(1.0, w * 2.4 / f); }\nfloat hBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }';
  function hautMat(u) {
    return mitFragment(kit.uber({key:'haut', defs:DEFS, vert:VERT, uniforms:u}), 'haut', [['#include <common>', '#include <common>\n' + LACKPARS], ['#include <color_fragment>', '#include <color_fragment>\n' + LACK],
      ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n roughnessFactor = mix(roughnessFactor, 0.06, hGl); vec3 hT = normalize(vTx - normal * dot(vTx, normal) + 1e-5), hBy = cross(normal, hT); vec2 hN = (hB.xy * 2.0 - 1.0) * hBl * 0.55; normal = normalize(normal + hT * hN.x + hBy * hN.y);']]);
  }
  // Röntgen: klares Glas, am Rand dichter, dazu feine Spante. a: [Mitte, Rand, Exponent, Anteil Lackfarbe]
  function glasMat(u, a, key, doppelt) {
    const m = new THREE.MeshStandardMaterial({color:0xffffff, vertexColors:true, roughness:0.16, metalness:0, transparent:true, depthWrite:false, side:doppelt ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity:1.1});
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u, {uA:{value:new THREE.Vector4(...a)}});
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aH; varying vec3 vH; varying vec2 vDuv;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vH = aH; vDuv = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vH; varying vec2 vDuv; uniform vec4 uA; float gLin(float d, float w, float f) { return (1.0 - smoothstep(w, w + f * 1.2, d)) * min(1.0, w * 2.4 / f); }')
        .replace('#include <color_fragment>', 'vec3 gC = mix(vec3(0.20, 0.36, 0.50), vColor, uA.w); diffuseColor.rgb = gC; float gFx = fwidth(vDuv.x) + 1e-5;')
        .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'float gV = 1.0 - abs(dot(normalize(vViewPosition), normal)), gR = pow(gV, uA.z), gK = smoothstep(0.80, 0.97, gV);\n float gL = vH.x > 0.5 && vH.x < 1.5 ? gLin(abs(fract(vDuv.x / 1.066 + 0.5) - 0.5) * 1.066, 0.018, gFx) : 0.0;\n float al = clamp(mix(uA.x, uA.y, gR) + gL * 0.13, 0.0, 1.0);\n outgoingLight = mix(outgoingLight, outgoingLight * 0.6 + vec3(0.62, 0.76, 0.86) * 0.5, gK) + gC * 0.05;\n gl_FragColor = vec4(outgoingLight, al);'); };
    m.customProgramCacheKey = () => 'plane|glas' + key; return m;
  }

  /* ---------- Rumpfform. Werte für R = 2.82 und Bug 5.4 m, werden je Typ gestreckt ---------- */
  const BX = [0, 0.08, 0.25, 0.5, 0.9, 1.35, 1.85, 2.35, 3.0, 3.7, 4.5, 5.4].map(x => Math.sqrt(x / 5.4)), bugK = L => kurve(L.map((y, i) => [BX[i], y / 2.82]));
  const BO = bugK([-0.72, -0.42, -0.18, 0.06, 0.36, 0.66, 1.17, 1.62, 2.10, 2.46, 2.715, 2.82]), BU = bugK([-0.72, -1.02, -1.26, -1.49, -1.76, -1.98, -2.18, -2.35, -2.53, -2.67, -2.78, -2.82]);
  const BW = bugK([0, 0.36, 0.66, 0.96, 1.32, 1.64, 1.92, 2.14, 2.38, 2.58, 2.75, 2.82]), BC = bugK([-0.72, -0.72, -0.72, -0.71, -0.68, -0.62, -0.52, -0.42, -0.28, -0.15, -0.05, 0]);
  const HU = kurve([[0, 0], [0.1, 0.035], [0.2, 0.115], [0.35, 0.28], [0.5, 0.47], [0.7, 0.715], [0.85, 0.875], [1, 1]]), HW = kurve([[0, 1], [0.1, 0.985], [0.2, 0.94], [0.35, 0.82], [0.5, 0.655], [0.7, 0.42], [0.85, 0.26], [1, 0.11]]);

  function rumpfForm(AC, fl) {
    const R = AC.R, nl = AC.noseLen, ts = AC.tailStart, mass = R / 2.82, L = AC.L - 0.2 * mass, F = {R, nl, ts, L, mass, dick:R > 2.5 ? 0.12 : 0.1, yc:0.86 * R}, cache = new Map();
    F.sec = x => { let s = cache.get(x); if (s) return s;
      if (x < nl) { const v = Math.sqrt(Math.max(0, x) / nl), c = BC(v) * R; s = {c, o:BO(v) * R - c, u:c - BU(v) * R, w:BW(v) * R}; }
      else if (x <= ts) s = {c:0, o:R, u:R, w:R};
      else { const u = Math.min(1, (x - ts) / (L - ts)), o = R * (1 - 0.16 * u * u), y = R * (1.603 * HU(u) - 1); s = {c:(o + y) / 2, o:(o - y) / 2, u:(o - y) / 2, w:R * HW(u)}; }
      cache.set(x, s); return s; };
    // Bauchverkleidung am Flügel, läuft vor der hinteren Unterdeck Tür aus
    const b0 = fl.le - 2.6 * mass, b1 = Math.min(fl.te + 3.6 * mass, AC.doors.laft.x0 - 0.3); F.bauch = [b0, b1];
    const beule = (x, a) => x <= b0 || x >= b1 || a > -0.08 ? 0 : 0.34 * mass * sm(b0, fl.le + 0.9 * mass, x) * sm(b1, Math.max(b1 - 4.6 * mass, fl.te - 2.2 * mass), x) * sm(-0.08, -0.72, a) * (1 - 0.4 * sm(-0.85, -1.5, a));
    F.pos = (x, a, sd) => { const s = F.sec(x), sa = Math.sin(a), ca = Math.cos(a), k = beule(x, a); return [x, s.c + (sa > 0 ? s.o : s.u) * sa + k * sa, sd * (s.w * ca + k * ca)]; };
    F.nor = (x, a, sd) => { const e = 2e-3, x0 = Math.max(0, x - e), a0 = Math.max(-HP, a - e), a1 = Math.min(HP, a + e); if (x < 1e-6) return [-1, 0, 0]; const n = kreuz(sub(F.pos(x + e, a, sd), F.pos(x0, a, sd)), sub(F.pos(x, a1, sd), F.pos(x, a0, sd))); if (Math.abs(a) > HP - 1e-6) n[2] = 0; return norm([n[0] * sd, n[1] * sd, n[2] * sd]); };
    F.lack = (x, a) => x < nl ? F.pos(x, a, 1)[1] / R : Math.sin(a);
    F.innen = (x, a, sd) => { const s = F.sec(x), sa = Math.sin(a), g = F.dick, y = s.c + (Math.max(0.03, (sa > 0 ? s.o : s.u) - g)) * sa; return [x, Math.min(y, F.yc), sd * Math.max(0.02, s.w - g) * Math.cos(a)]; };
    F.winkel = (x, y) => { const s = F.sec(x), d = y - s.c; return Math.asin(clamp(d / (d > 0 ? s.o : s.u), -1, 1)); };
    F.winkelI = (x, y) => { const s = F.sec(x), d = y - s.c; return Math.asin(clamp(d / Math.max(0.03, (d > 0 ? s.o : s.u) - F.dick), -1, 1)); }; // dasselbe für die Verkleidung
    F.schmutz = a => 0.08 + 0.34 * sm(-0.1, -1, Math.sin(a));
    F.breite = (x, y) => { const s = F.sec(x), g = F.dick + 0.01, d = y - s.c; return Math.sqrt(Math.max(0, 1 - Math.pow(d / ((d > 0 ? s.o : s.u) - g), 2))) * (s.w - g); }; // halbe Innenbreite in Höhe y
    F.punkt = (x, a, sd, e) => { const n = F.nor(x, a, sd), p = F.pos(x, a, sd); return {p:e ? plus(p, n, e) : p, n, u:x, v:a * R, h:F.lack(x, a), d:F.schmutz(a)}; };
    return F;
  }

  /* ---------- Türen. q läuft als Bogenlänge von der Unterkante (0) zur Oberkante (H) ---------- */
  const CREW = {A300F:[3.70, 1.0, -0.25, 1.80], B777F:[4.95, 1.07, null, 1.88], A320:[4.50, 0.81, null, 1.85], A319:[4.50, 0.81, null, 1.85]};
  function tuerDaten(AC, F) {
    const D = AC.doors, T = [], neu = (id, x0, w, y0, h, sd, r, auf, d) => {
      const x1 = x0 + w, y1 = y0 + h, xm = x0 + w / 2, t = {id, x0, x1, y0, y1, xm, sd, r, auf, d, A0:x => F.winkel(x, y0), A1:x => F.winkel(x, y1)}; t.H = (t.A1(xm) - t.A0(xm)) * F.R;
      t.wi = (x, q) => { const a = F.winkelI(x, y0); return a + (F.winkelI(x, y1) - a) * q / t.H; };
      t.w = (x, q) => { const a = t.A0(x); return a + (t.A1(x) - a) * q / t.H; }; t.pt = (x, q, e) => F.punkt(x, t.w(x, q), sd, e); T.push(t); };
    if (D.main) neu('main', D.main.x0, D.main.w, AC.mainOff, D.main.h, 1, 0.24, 1.85, 0.11);
    neu('lfwd', D.lfwd.x0, D.lfwd.w, AC.lowOff, D.lfwd.h, -1, 0.17 * F.mass + 0.02, 1.5, 0.085); neu('laft', D.laft.x0, D.laft.w, AC.lowOff, D.laft.h, -1, 0.17 * F.mass + 0.02, 1.5, 0.085);
    if (AC.id === 'A300F') neu('bulk', D.bulk.x0, D.bulk.w, -1.90, 0.64, -1, 0.1, 1.5, 0.07); else neu('bulk', D.bulk.x0, D.bulk.w, AC.lowOff + 0.15, D.bulk.h, -1, 0.1, 1.5, 0.07);
    const c = CREW[AC.id] || CREW.A320; neu('crew', c[0], c[1], c[2] == null ? AC.mainOff : c[2], c[3], 1, 0.13, 0, 0.09); return T;
  }
  // Zeilen einer Rumpfseite: Linien laufen genau durch die Türkanten, dazwischen gleichmäßig gefüllt
  function zeilen(F, T, sd, schritt, knick) {
    const L = [], W = knick ? F.winkelI : F.winkel; T.filter(t => t.sd === sd).forEach(t => [0, 1].forEach(o => { const y = o ? t.y1 : t.y0, w = W(t.xm, y); let l = L.find(m => Math.abs(m.w - w) < 0.03 && m.st.every(z => z.x1 < t.x0 || z.x0 > t.x1)); if (!l) L.push(l = {w, st:[]}); l.st.push({x0:t.x0, x1:t.x1, y}); l.st.sort((a, c) => a.x0 - c.x0); t[o ? 'lo' : 'lu'] = l; }));
    const lauf = l => x => { for (let i = 0; i < l.st.length; i++) { const q = l.st[i]; if (x < q.x0) { const a = W(q.x0, q.y); if (!i) return a; const p = l.st[i - 1]; return mix(W(p.x1, p.y), a, (x - p.x1) / (q.x0 - p.x1)); } if (x <= q.x1) return W(x, q.y); } const z = l.st[l.st.length - 1]; return W(z.x1, z.y); };
    const E = [{w:-HP, f:() => -HP}].concat(L.sort((a, c) => a.w - c.w).map(l => ({w:l.w, f:lauf(l), l}))); E.push(knick ? {w:knick(F.nl + 1), f:knick, k:1} : {w:HP, f:() => HP});
    const Z = [E[0].f]; for (let i = 1; i < E.length; i++) { const n = Math.max(1, Math.ceil((E[i].w - E[i - 1].w) / schritt - 0.2)), a = E[i - 1].f, c = E[i].f; for (let k = 1; k <= n; k++) Z.push(k === n ? c : x => mix(a(x), c(x), k / n)); if (E[i].l) E[i].l.j = Z.length - 1; }
    T.filter(t => t.sd === sd).forEach(t => { t.j0 = t.lu.j; t.j1 = t.lo.j; }); return Z;
  }
  function schnitte(pflicht, frei, ab) { const P = pflicht.slice().sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-4); frei.forEach(x => { if (P.every(p => Math.abs(p - x) > (x < 1 ? 0.012 : ab))) P.push(x); }); return P.sort((a, b) => a - b); }
  const reihe = (a, b, n) => Array.from({length:n + 1}, (_, k) => a + (b - a) * k / n);
  const imLoch = (T, sd, X) => (i, j) => { const x = (X[i] + X[i + 1]) / 2; return T.some(t => t.sd === sd && x > t.x0 && x < t.x1 && j >= t.j0 && j < t.j1); };
  // Runde Ecken im Loch: kleine Zwickel in den vier Ecken. f(x, a) gibt den Punkt der Haut
  function zwickel(b, t, f, s, wq) { const E = [[t.x0, 0, 1, 1, PI], [t.x1, 0, -1, 1, PI * 1.5], [t.x1, t.H, -1, -1, 0], [t.x0, t.H, 1, -1, HP]];
    E.forEach(([x, q, dx, dq, w]) => { const P = reihe(0, 1, 6).map(k => f(x + dx * t.r + t.r * Math.cos(w + k * HP), wq(x + dx * t.r + t.r * Math.cos(w + k * HP), q + dq * t.r + t.r * Math.sin(w + k * HP)))), m = f(x, wq(x, q)), F2 = {p:[], n:[], uv:[], i:[]}, V = [m].concat(P);
      V.forEach(v => { F2.p.push(...v.p); F2.n.push(...v.n); F2.uv.push(v.u, v.v); }); for (let k = 1; k < V.length - 1; k++) { const d = dot(kreuz(sub(V[k].p, m.p), sub(V[k + 1].p, m.p)), m.n) > 0; F2.i.push(0, d ? k : k + 1, d ? k + 1 : k); } rein(b, F2, s, V.map(v => v.h), V.map(v => v.d)); }); }

  /* ---------- Rumpf. Reihenfolge im Index: Schnittkante, innen rechts, außen rechts, außen links, innen links ---------- */
  function rumpfBauen(F, T, AC) {
    const b = new kit.Batch(), M = [0], ende = () => M.push(b.solid.i.length), {nl, ts, L} = F, tx = T.flatMap(t => [t.x0, t.x1]), crew = T.find(t => t.id === 'crew');
    const X = schnitte([0, nl, ts, L].concat(tx), reihe(0, 1, 17).map(k => nl * k * k).concat(reihe(crew.x0, crew.x1, 3), reihe(F.bauch[0], F.bauch[1], Math.ceil((F.bauch[1] - F.bauch[0]) / (0.95 * F.mass))), reihe(nl, ts, Math.ceil((ts - nl) / 3.2)), reihe(ts, L, 15)), 0.14 * F.mass);
    const xi = 0.35, xa = L - 0.5, xc = 3.3 / 5.4 * nl, XI = schnitte([xi, xc, ts, xa].concat(tx), reihe(0.27, 0.95, 6).map(k => nl * k * k).concat(reihe(nl, ts, Math.ceil((ts - nl) / 6)), reihe(ts, xa, 8)), 0.3);
    const knick = x => { const s = F.sec(x); return Math.asin(clamp((F.yc - s.c) / (s.o - F.dick), 0, 1)); };
    const inP = sd => (x, a) => { const n = F.nor(x, a, sd), p = F.innen(x, a, sd); return {p, n:[-n[0], -n[1], -n[2]], u:x, v:a * F.R}; };
    const art = i => { const x = (XI[i] + XI[i + 1]) / 2; return x < xc || x > ts ? S.roh : S.wand; };
    const innen = sd => { const Z = zeilen(F, T, sd, 0.15, knick), f = inP(sd), loch = imLoch(T, sd, XI);
      netz(b, XI.length - 1, Z.length - 1, (i, j) => f(XI[i], Z[j](XI[i])), (i, j) => loch(i, j) ? null : art(i));
      netz(b, XI.length - 1, 2, (i, j) => { const x = XI[i], a = mix(knick(x), HP, j / 2), p = F.innen(x, a, sd); return {p, n:[0, -1, 0], u:x, v:p[2]}; }, i => art(i) === S.wand ? S.decke : S.roh);
      T.filter(t => t.sd === sd).forEach(t => { zwickel(b, t, f, S.wand, t.wi); rahmen(b, t, F, sd); });
      [[xc, -1, S.wand], [xc + 0.05, 1, S.wand], [ts - 0.08, -1, S.wand]].forEach(([x, r, s]) => { const W = Z.concat([() => HP]); netz(b, 1, W.length - 1, (i, j) => { const p = F.innen(x, W[j](x), sd); return {p:i ? p : [x, F.sec(x).c, 0], n:[r, 0, 0], u:p[1], v:p[2]}; }, s); });
      for (let x = xc + 1.2; x < ts - 1.4; x += 2.132) b.box(1.25, 0.03, 0.09, x, F.yc - 0.012, sd * F.R * 0.3, S.lampe.c, {m:'lamp', glow:0.9, b:0}); };
    const aussen = sd => { const Z = zeilen(F, T, sd, 0.0873), loch = imLoch(T, sd, X); netz(b, X.length - 1, Z.length - 1, (i, j) => F.punkt(X[i], Z[j](X[i]), sd), (i, j) => loch(i, j) ? null : S.rumpf); T.filter(t => t.sd === sd).forEach(t => { zwickel(b, t, (x, a) => F.punkt(x, a, sd), S.rumpf, t.w); einfassung(b, t); }); cockpit(b, F, sd); };
    // Schnittkante auf der Mittellinie
    const O = X.filter(x => x > 0), kante = (f, g) => netz(b, O.length - 1, 1, (i, j) => ({p:[O[i], j ? g(O[i]) : f(O[i]), 0], n:[0, 0, 1], u:O[i], v:j}), S.schnitt);
    kante(x => F.pos(x, HP, 1)[1], x => x < xi || x > xa ? F.sec(x).c : F.innen(x, HP, 1)[1]); kante(x => F.pos(x, -HP, 1)[1], x => x < xi || x > xa ? F.sec(x).c : F.innen(x, -HP, 1)[1]); ende();
    innen(-1); ende(); aussen(-1); ende(); aussen(1); ende(); innen(1); ende(); return {b, M};
  }
  // Laibung mit Rahmen innen. Die Schwelle reicht waagrecht bis über den Boden
  function rahmen(b, t, F, sd) {
    const nx = t.id === 'crew' ? 3 : 1, nq = Math.ceil(t.H / 0.3), U = umriss(t.x0, t.x1, 0, t.H, t.r, 5, nq, nx), V = umriss(t.x0 - 0.07, t.x1 + 0.07, -0.05, t.H + 0.07, t.r + 0.06, 5, nq, nx), innen = (u, e) => { const a = t.wi(u[0], u[1]), n = F.nor(u[0], a, sd); return plus(F.innen(u[0], a, sd), n, -e); };
    const P = U.map(u => t.pt(u[0], u[1])), Q = U.map(u => innen(u, 0.008)), W = V.map(u => innen(u, 0.008)), n = P.length, m = plus(t.pt(t.xm, t.H / 2).p, t.pt(t.xm, t.H / 2).n, -F.dick / 2), tief = U.map((u, k) => u[1] < 0.02 ? [Q[k][0], P[k].p[1], Q[k][2] - sd * 0.1] : Q[k]);
    band(b, P.map(q => q.p), tief, k => { const d = norm(kreuz(sub(P[(k + 1) % n].p, P[(k + n - 1) % n].p), sub(tief[k], P[k].p))); return dot(d, sub(m, P[k].p)) < 0 ? [-d[0], -d[1], -d[2]] : d; }, i => U[i][1] < 0.02 && U[(i + 1) % n][1] < 0.02 ? S.stahl : S.rahmen);
    band(b, Q, W, k => [-P[k].n[0], -P[k].n[1], -P[k].n[2]], S.rahmen);
  }
  // Dunkle Linie um die Tür und Schwellenblech darunter
  function einfassung(b, t) {
    const nx = t.id === 'crew' ? 3 : 1, nq = Math.ceil(t.H / 0.25), U = umriss(t.x0, t.x1, 0, t.H, t.r, 5, nq, nx), V = umriss(t.x0 - 0.035, t.x1 + 0.035, -0.035, t.H + 0.035, t.r + 0.03, 5, nq, nx), P = U.map(u => t.pt(u[0], u[1], 0.006)), Q = V.map(u => t.pt(u[0], u[1], 0.006));
    band(b, P.map(q => q.p), Q.map(q => q.p), k => P[k].n, S.fuge); if (t.id !== 'crew') netz(b, 1, 3, (i, j) => t.pt(mix(t.x0 + 0.1, t.x1 - 0.1, i), -0.05 - j * 0.075 * Math.min(1, t.H / 1.6), 0.01), S.kante);
  }
  /* Cockpit Scheiben. Vorne zählt die Ansicht von vorne (z, y), an der Seite die Ansicht von der Seite (x, y). Maße für R = 2.82 und Bug 5.4 m */
  function cockpit(b, F, sd) {
    const kx = F.nl / 5.4, ky = F.mass, vorn = (z, y) => { let lo = 0, hi = F.nl; for (let k = 0; k < 26; k++) { const x = (lo + hi) / 2, s = F.sec(x), d = (y - s.c) / s.o; if (d >= 1 || s.w * Math.sqrt(1 - d * d) < z) lo = x; else hi = x; } return [hi, F.winkel(hi, y)]; };
    const V = [{v:1, e:[[0.045, 0.76], [0.90, 0.72], [0.80, 1.46], [0.045, 1.56]]}, {e:[[1.86, 0.71], [2.64, 0.71], [2.86, 1.39], [2.50, 1.47]]}, {e:[[2.74, 0.72], [3.24, 0.78], [3.40, 1.16], [2.97, 1.38]]}];
    V.forEach(w => { const e = w.e.map(q => [q[0] * (w.v ? ky : kx), q[1] * ky]), m = [0, 1].map(k => (e[0][k] + e[1][k] + e[2][k] + e[3][k]) / 4), ort = q => w.v ? vorn(Math.max(0.004, q[0]), q[1]) : [q[0], F.winkel(q[0], q[1])];
      const rand = d => { const R = [], n = 4; for (let k = 0; k < 4; k++) { const a = e[k], c = e[(k + 1) % 4], z = e[(k + 3) % 4], ein = p => { const l = Math.hypot(p[0] - a[0], p[1] - a[1]); return [a[0] + (p[0] - a[0]) / l * 0.09 * ky, a[1] + (p[1] - a[1]) / l * 0.09 * ky]; }, u = ein(z), v = ein(c); for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; R.push([s * s * u[0] + 2 * s * t * a[0] + t * t * v[0], s * s * u[1] + 2 * s * t * a[1] + t * t * v[1]]); }
          const v2 = (p, q2, t) => [mix(p[0], q2[0], t), mix(p[1], q2[1], t)], l = Math.hypot(a[0] - c[0], a[1] - c[1]), c2 = [c[0] + (a[0] - c[0]) / l * 0.09 * ky, c[1] + (a[1] - c[1]) / l * 0.09 * ky]; for (let i = 1; i < 4; i++) R.push(v2(v, c2, i / 4)); }
        return R.map(p => { const l = Math.hypot(p[0] - m[0], p[1] - m[1]); return [p[0] + (p[0] - m[0]) / l * d, p[1] + (p[1] - m[1]) / l * d]; }); };
      const scheibe = (R, h, s) => netz(b, 4, R.length, (i, j) => { const p = R[j % R.length], k = i / 4, o = ort([mix(m[0], p[0], k), mix(m[1], p[1], k)]); return F.punkt(o[0], o[1], sd, h); }, s);
      scheibe(rand(0.05 * ky), 0.006, S.fuge); scheibe(rand(0), 0.013, S.glas); w.ort = ort; });
    const f = V[0].ort, W = [[0.10, 0.72], [0.42, 0.78], [0.72, 1.12]].map(q => { const o = f([q[0] * ky, q[1] * ky]); return F.punkt(o[0], o[1], sd, 0.035).p; }); b.tube(W, 0.012, 0x15181b, {m:'matte', straight:true, rad:5});
    for (let k = 0; k < 2; k++) { const x = (2.05 + k * 0.45) * kx, a = F.winkel(x, (-0.35 - k * 0.12) * ky), p = F.punkt(x, a, sd), q = plus(p.p, p.n, 0.14); b.tube([p.p, q, [q[0] - 0.22, q[1], q[2]]], 0.016, 0xb9c0c5, {m:'metal', straight:true, rad:5}); }
  }

  /* ---------- Türblatt mit Dicke, Rippen und Scharnier. Drehpunkt ist die Oberkante, bei der Crew Tür die Mitte ---------- */
  function tuerBlatt(t, F) {
    const b = new kit.Batch(), g = 0.012, crew = t.id === 'crew', nx = crew ? 5 : 1, r = t.r - g, H = t.H, d = t.d, x0 = t.x0 + g, x1 = t.x1 - g, nq = Math.ceil(H / 0.25);
    const Qs = schnitte([g, g + r, H - g - r, H - g].concat(reihe(0, 1, 5).flatMap(k => [g + r * (1 - Math.cos(k * HP)), H - g - r * (1 - Math.cos(k * HP))])), reihe(g + r, H - g - r, nq), 0.01), ein = q => { const u = Math.min(q - g, H - g - q); return u >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - u) * (r - u))); };
    const flaeche = (e, um, s) => netz(b, nx, Qs.length - 1, (i, j) => { const q = Qs[j], w = ein(q), p = t.pt(mix(x0 + w, x1 - w, i / nx), q, e); if (um) p.n = [-p.n[0], -p.n[1], -p.n[2]]; return p; }, s);
    flaeche(0, false, S.rumpf); flaeche(-d, true, S.wand);
    const U = umriss(x0, x1, g, H - g, r, 5, nq, crew ? 4 : 1), P = U.map(u => t.pt(u[0], u[1])), Q = U.map(u => t.pt(u[0], u[1], -d).p), m = t.pt(t.xm, H / 2, -d / 2).p, n = P.length;
    band(b, P.map(q => q.p), Q, k => { const v = norm(kreuz(sub(P[(k + 1) % n].p, P[(k + n - 1) % n].p), P[k].n)); return dot(v, sub(P[k].p, m)) < 0 ? [-v[0], -v[1], -v[2]] : v; }, S.gummi);
    const spant = (x, w, h) => leiste(b, reihe(0.1, H - 0.1, Math.max(3, nq)).map(q => { const p = t.pt(x, q, -d + 0.004); return {p:p.p, n:[-p.n[0], -p.n[1], -p.n[2]], s:[1, 0, 0]}; }), w, h, S.rahmen);
    const quer = (q, w, h) => leiste(b, reihe(x0 + 0.1, x1 - 0.1, crew ? 4 : 1).map(x => { const p = t.pt(x, q, -d + 0.004), n1 = [-p.n[0], -p.n[1], -p.n[2]]; return {p:p.p, n:n1, s:norm(kreuz([1, 0, 0], n1))}; }), w, h, S.rahmen);
    const W = t.x1 - t.x0, ns = Math.max(2, Math.round(W / 0.62)); for (let k = 0; k < ns; k++) spant(mix(t.x0 + 0.16, t.x1 - 0.16, ns > 1 ? k / (ns - 1) : 0.5), 0.05, 0.05); for (let k = 1; k <= (H > 1 ? 2 : 1); k++) quer(H * k / (H > 1 ? 3 : 2), 0.07, 0.035);
    const griff = t.pt(crew ? t.x0 + W * 0.3 : t.xm, crew ? H * 0.5 : 0.16, 0.012); b.box(0.2, 0.09, 0.02, ...griff.p, 0x2a2f34, {m:'metal', rx:-t.sd * Math.asin(griff.n[1]), b:0.004});
    if (!crew) { const k = Math.max(2, Math.round(W / 0.45)); for (let i = 0; i < k; i++) { const p = t.pt(mix(t.x0 + 0.2, t.x1 - 0.2, i / (k - 1)), H, 0.018).p; b.cyl(0.021, W / k * 0.62, ...p, 0x9aa2a8, {axis:'x', seg:8, m:'steel', b:0}); const v = t.pt(mix(t.x0 + 0.2, t.x1 - 0.2, i / (k - 1)), 0.07, -d - 0.02).p; b.box(0.07, 0.07, 0.05, ...v, 0x6d757c, {m:'steel', b:0}); } }
    const D = crew ? t.pt(t.xm, H / 2, -d).p : [0, ...t.pt(t.xm, H, 0.018).p.slice(1)], G = b.geometry(); G.translate(-D[0], -D[1], -D[2]); G.computeBoundingSphere(); return {geo:G, dreh:D};
  }


  /* ---------- Flügel und Leitwerk. Schnitt {s Spannweite, x Vorderkante, c Tiefe, y Bezug, t Dicke}. Die Fugen liegen im Netz, darum flimmert nichts ---------- */
  const DICKE = f => 5 * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f * f * f - 0.1036 * f * f * f * f);
  const zwischen = (B, s) => { let i = 0; while (i < B.length - 2 && s > B[i + 1].s) i++; const a = B[i], c = B[i + 1], k = (s - a.s) / (c.s - a.s), q = {s}; ['x', 'c', 'y', 't'].forEach(n => { q[n] = mix(a[n], c[n], k); }); return q; };
  // K: Fugen quer [{s, f0, f1, o}], o: 1 nur oben, -1 nur unten, 0 beide
  function schnittListe(B, K) { const Z = B.map(q => Object.assign({}, q)); K.forEach(k => { const a = zwischen(B, k.s - 0.012), c = zwischen(B, k.s + 0.012); a.fuge = k; Z.push(a, c); }); return Z.sort((a, c) => a.s - c.s); }
  /* L: Kette vom hinteren Ende unten über die Vorderkante nach oben hinten [{f, o, g}], g: ab hier Fuge mit 24 mm */
  function kette(unten, oben) { const L = []; unten.slice().reverse().forEach(q => { if (q.g) L.push({f:q.f, d:0.012, o:-1, g:q.g}, {f:q.f, d:-0.012, o:-1}); else L.push({f:q, d:0, o:-1}); }); oben.slice(1).forEach(q => { if (q.g) L.push({f:q.f, d:-0.012, o:1, g:q.g}, {f:q.f, d:0.012, o:1}); else L.push({f:q, d:0, o:1}); }); return L; }
  function tragwerk(b, Z, L, ort, art, sym) {
    const P = Z.map(z => L.map(l => { const f = clamp(l.f + l.d / z.c, 0, 1), h = DICKE(f) * z.t * z.c; return {p:ort(z.x + f * z.c, (l.o > 0 ? h * (sym ? 1 : 1.2) : -h * (sym ? 1 : 0.8)) + z.y, z.s), u:z.x + f * z.c, v:z.s * 1.0, f}; }));
    netz(b, Z.length - 1, L.length - 1, (i, j) => P[i][j], (i, j) => { const f = (P[i][j].f + P[i][j + 1].f) / 2, o = L[j].o, k = Z[i].fuge, s = (Z[i].s + Z[i + 1].s) / 2; if (k && f > k.f0 && f < k.f1 && (!k.o || k.o === o)) return S.fuge; if (L[j].g && s > L[j].g[0] && s < L[j].g[1]) return S.fuge; return art(f, o, s); });
    return P;
  }

  /* Alles Feste außen: Flügel, Triebwerke, Leitwerk, Anbauteile */
  function teileBauen(F, AC, fl) {
    const b = new kit.Batch(), m = F.mass, E = fl.eng, P = {spitze:[]};
    const Zf = schnittListe(fl.B, fl.K), Lf = kette([0, 0.004, 0.015, 0.04, 0.09, 0.2, 0.36, 0.52, 0.64, {f:0.73, g:fl.klappe}, 0.86, 1], [0, 0.004, 0.015, 0.045, 0.085, {f:0.14, g:[fl.s0 + 1.2 * m, fl.s1 - 0.5]}, 0.24, 0.36, 0.5, {f:0.61, g:fl.spoiler}, {f:0.73, g:fl.klappe}, 0.86, 1]);
    [1, -1].forEach(sd => {
      const ort = (x, y, z) => [x, y, sd * z], Q = tragwerk(b, Zf, Lf, ort, (f, o, s) => f < (o > 0 ? 0.07 : 0.03) && s > fl.s0 + 1 ? S.kante : f > 0.73 && s > fl.klappe[0] && s < fl.klappe[1] ? S.klappe : S.blech);
      const W = Q[0].map(q => q.p); faecher(b, [W[0][0] - fl.B[0].c * 0.5, W[0][1], W[0][2]], W, [0, 0, -sd], S.dunkel);
      P.spitze.push(ort(fl.B[fl.B.length - 1].x + 0.5, fl.B[fl.B.length - 1].y, fl.B[fl.B.length - 1].s));
      if (fl.zaun) { const z = fl.zaun, e = fl.B[fl.B.length - 1]; b.plate(z.map(q => [e.x + q[0], e.y + q[1]]), 0.05, 0, 0, sd * (e.s - 0.02), S.blech.c, {plane:'xy', bevel:0.012, m:'gloss', rough:0.36, extra:{aH:[2, 0, 0]}}); }
      // Verkleidungen der Klappenschienen
      fl.schienen.forEach(s => { const z = zwischen(fl.B, s), l = Math.min(3.4 * m, z.c * 0.62) , x = z.x + z.c * 0.56, k = l / 3.1, y = z.y - z.t * z.c * 0.30; b.lathe([[0, 0], [0.09, 0.12], [0.17, 0.5], [0.21, 1.1], [0.20, 1.8], [0.13, 2.5], [0.05, 2.95], [0, 3.1]].map(q => [q[0] * k * 1.1, q[1] * k]), x, y - 0.07 * k, sd * s, S.blech.c, {axis:'x', seg:10, sx:1.35, rz:-0.05, m:'gloss', rough:0.38, extra:{aH:[2, 0, 0]}}); });
      triebwerk(b, E, sd, m); pylon(b, E, fl, sd);
      // Höhenleitwerk
      const h = fl.hoehe, Zh = schnittListe(h.B, [{s:h.B[0].s + (h.B[1].s - h.B[0].s) * 0.24, f0:0.69, f1:1, o:0}, {s:h.B[1].s - 0.35 * m, f0:0.69, f1:1, o:0}]), er = [h.B[0].s, h.B[1].s - 0.35 * m], st = [0, 0.005, 0.02, 0.06, 0.15, 0.3, 0.5, {f:0.69, g:er}, 0.84, 1];
      const H = tragwerk(b, Zh, kette(st, st), ort, (f, o) => f < 0.05 ? S.kante : f > 0.69 ? S.klappe : S.blech, true); faecher(b, [h.B[0].x + h.B[0].c * 0.5, h.B[0].y, sd * h.B[0].s], H[0].map(q => q.p), [0, 0, -sd], S.dunkel);
    });
    // Seitenleitwerk in Rumpffarbe
    const v = fl.seite, st = [0, 0.005, 0.02, 0.06, 0.15, 0.3, 0.5, {f:0.68, g:[0, v.B[v.B.length - 1].s - 0.25]}, 0.84, 1], sV = v.B[v.B.length - 2].s;
    tragwerk(b, schnittListe(v.B, [{s:sV * 0.62, f0:0.68, f1:1, o:0}, {s:sV - 0.25 * m, f0:0.68, f1:1, o:0}]), kette(st, st), (x, h, y) => [x, y, h], f => f < 0.035 ? S.kante : S.gelb, true);
    anbau(b, F, AC, fl, P); return {b, P};
  }

  // Triebwerk als Drehkörper um die x Achse. Maße für Radius 1.32 und Länge 5.8
  function triebwerk(b, E, sd, m) {
    const k = E.r / 1.32, l = E.len / 5.8, ring = (P, s, o) => b.lathe(P.map(q => [q[0] * k, q[1] * l]), 0, 0, 0, s.c, Object.assign({axis:'x', seg:36, m:s.m, rough:s.r, metal:s.me, dirt:s.d, smooth:0.6, extra:{aH:[s.t || 0, 0, 0]}}, o));
    b.at(E.x - E.len / 2, E.y, sd * E.z, {}, () => {
      const innen = {c:0x8f979e, m:'plastic', d:0.2}, heiss = {c:0x77706a, m:'metal', r:0.42, d:0.5};
      ring([[1.0, 0.44], [1.012, 0.26], [1.045, 0.10], [1.085, 0.022], [1.125, 0], [1.165, 0.022], [1.205, 0.10], [1.243, 0.25], [1.265, 0.42]], S.kante);
      ring([[1.265, 0.42], [1.265, 0.44]], S.fuge); ring([[1.267, 0.44], [1.30, 0.9], [1.32, 1.5], [1.322, 2.2], [1.306, 2.76]], S.gelb); ring([[1.304, 2.76], [1.302, 2.785]], S.fuge); ring([[1.304, 2.785], [1.27, 3.4], [1.19, 4.0], [1.10, 4.5]], S.blech); ring([[1.10, 4.5], [1.095, 4.53], [1.08, 4.53], [1.09, 4.1], [1.12, 3.5]], S.kante);
      ring([[1.075, 1.6], [1.06, 1.1], [1.02, 0.7], [1.0, 0.44]], innen); ring([[0, 1.62], [1.075, 1.62]], S.dunkel); ring([[1.12, 3.55], [0.8, 3.55]], S.dunkel);
      ring([[0.87, 3.5], [0.86, 4.1], [0.79, 4.7], [0.69, 5.2]], S.blech); ring([[0.69, 5.2], [0.62, 5.5], [0.60, 5.5], [0.62, 5.15]], heiss); ring([[0.62, 5.18], [0.3, 5.18]], S.dunkel); ring([[0.42, 5.1], [0.37, 5.5], [0.22, 5.85], [0.05, 6.1], [0, 6.12]], heiss, {seg:20});
      for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; b.box(0.02 * k, 1.02 * k, 0.12 * k, 1.58 * l, Math.cos(a) * 0.55 * k, Math.sin(a) * 0.55 * k, 0x3a4147, {m:'steel', rx:a, b:0}); }
      b.plate([[1.0, 1.29], [1.9, 1.31], [1.9, 1.62], [1.62, 1.58]].map(q => [q[0] * l, q[1] * k]), 0.03, 0, 0, 0, S.blech.c, {plane:'xy', rx:-sd * 0.95});
    });
  }
  function pylon(b, E, fl, sd) {
    const z = zwischen(fl.B, E.z), yF = z.y - z.t * z.c * 0.1, y0 = E.y + E.r * 0.72, xa = E.x - E.len * 0.30, xe = E.x + E.len * 0.52, xv = z.x + z.c * 0.10, xh = z.x + z.c * 0.62, w = 0.21 * E.r / 1.32 + 0.03;
    const H = [[y0, xa + 0.1, xe], [mix(y0, yF, 0.35), xa + 0.25, xe + 0.3], [mix(y0, yF, 0.72), mix(xa, xv, 0.5), mix(xe, xh, 0.6)], [yF + 0.05, xv - 0.5, xh], [yF + z.t * z.c * 0.16, xv, xh]], n = 8;
    netz(b, H.length - 1, 2 * n, (i, j) => { const f = j <= n ? 1 - j / n : j / n - 1, h = H[i], q = f * f, o = j <= n ? -1 : 1; return {p:[mix(h[1], h[2], q), h[0], sd * E.z + o * w * 2 * DICKE(q)], u:mix(h[1], h[2], q), v:h[0]}; }, S.blech);
  }
  // Antennen, Lampengehäuse, Hilfsturbine, Entstatiker
  function anbau(b, F, AC, fl, P) {
    const {R, L, mass:m} = F, an = (x, o, h) => b.plate([[0, 0], [0.42, 0], [0.5, h], [0.3, h]].map(q => [q[0], q[1] * o]), 0.035, x, o * (R - 0.01), 0, 0xe6e9ec, {plane:'xy', bevel:0.01, m:'gloss'}), xb = (F.bauch[0] + F.bauch[1]) / 2;
    an(F.nl + 2.6, 1, 0.34); an(F.ts * 0.62, 1, 0.34); an(F.nl + 5.4 * m, -1, 0.3); an(F.bauch[1] + 1.6 * m, -1, 0.3);
    const yb = F.pos(xb, -HP, 1)[1]; P.blitz = [[xb, R + 0.1, 0], [xb, yb - 0.1, 0]]; b.lathe([[0.1, 0], [0.1, 0.05], [0.075, 0.13], [0, 0.17]], xb, R - 0.02, 0, 0xb3131f, {seg:12, m:'gloss', glow:0.12}); b.lathe([[0, -0.17], [0.075, -0.13], [0.1, -0.05], [0.1, 0]], xb, yb + 0.02, 0, 0xb3131f, {seg:12, m:'gloss', glow:0.12});
    const e = F.sec(L), r = e.o; b.lathe([[r * 0.98, -0.02], [r * 0.9, 0.2 * m], [r * 0.8, 0.2 * m], [r * 0.76, -0.12]], L, e.c, 0, 0x7d7671, {axis:'x', seg:20, m:'metal', rough:0.4, dirt:0.6, smooth:0.6}); b.lathe([[r * 0.78, 0], [0, 0]], L - 0.1, e.c, 0, 0x0c0e10, {axis:'x', seg:16, m:'matte'}); P.heck = [L + 0.2 * m, e.c, 0];
    P.spitze.forEach((q, i) => b.ball(0.07, q[0] - 0.35, q[1] + 0.03, q[2] - (i ? -1 : 1) * 0.02, i ? 0x0f9d4c : 0xc2202a, {m:'gloss', seg:8, rows:4, sx:2.4, glow:0.1}));
    [1, -1].forEach(sd => [0.62, 0.76, 0.9].forEach(k => { const z = zwischen(fl.B, mix(fl.s0, fl.s1, k)); b.bar([z.x + z.c - 0.03, z.y, sd * z.s], [z.x + z.c + 0.32, z.y - 0.02, sd * z.s], 0.008, 0x15181b, {m:'matte', rad:4}); }));
  }

  /* Lage der Flügel je Typ. Umriss nach den alten Werten der App, nur feiner */
  function flugwerk(AC) {
    const id = AC.id, m = AC.R / 2.82, f = {}, sch = (s, x, c, y, t) => ({s, x, c, y, t}); let B, yU, dih, H, V;
    if (id === 'A300F') { yU = -1.6; dih = 0.09; B = [[2.0, 18.2, 26.8, 0.135], [9.2, 21.94, 27.8, 0.115], [22.3, 28.74, 30.67, 0.10], [22.42, 28.95, 30.66, 0.03]]; H = [47.0, 51.4, 0.6, 51.7, 53.4, 8.1, 1.05]; V = [43.6, 2.7, 50.6, 52.9, 11.5, 53.4, 2.3]; f.eng = {x:18.4, y:-3.05, z:9.25, r:1.32, len:5.8}; }
    else { const W = AC.wing, hs = AC.span / 2, R = AC.R, S0 = AC.stab, G = AC.fin, z0 = R * 0.7, zk = R + (hs - R) * 0.33, le = z => W.le + (W.tipLe - W.le) * (z - z0) / (hs - z0), te = W.le + W.chord, tt = z => mix(te, W.tipLe + W.tipChord, (z - zk) / (hs - zk)); yU = W.y; dih = W.dih;
      B = [[z0, W.le, te, 0.135], [zk, le(zk), te, 0.115]]; if (id === 'B777F') { const a = hs - 3.2; B.push([a, le(a), tt(a), 0.10], [hs - 2.0, le(a) + 1.35, tt(a) + 0.72, 0.095], [hs - 0.9, le(a) + 3.0, tt(a) + 1.28, 0.09], [hs - 0.05, le(a) + 4.75, tt(a) + 1.72, 0.07], [hs, le(a) + 5.1, tt(a) + 1.74, 0.02]); } else B.push([hs - 0.1, le(hs - 0.1), tt(hs - 0.1), 0.10], [hs, le(hs) + 0.15, tt(hs), 0.03]);
      H = [S0.x0, S0.x0 + S0.chord, 0.4, S0.tipLe, S0.tipLe + S0.tipChord, S0.span, S0.y]; const yt = -5 + AC.H - AC.cy; V = [G.x0, R * 0.95, G.tipLe, G.tipLe + G.tipChord, yt, AC.L - 0.5, R * 0.84]; f.eng = {x:AC.eng.x, y:AC.eng.y, z:AC.eng.z, r:AC.eng.r, len:AC.eng.len}; }
    f.B = B.map(q => { const c = q[2] - q[1]; return sch(q[0], q[1], c, yU + dih * (q[0] - B[0][0]) + 0.4 * q[3] * c, q[3]); }); f.s0 = B[0][0]; f.s1 = B[B.length - 1][0]; f.le = B[0][1]; f.te = B[0][2]; f.yU = yU; f.dih = dih; f.unten = s => yU + dih * (s - B[0][0]);
    const K = (s, f0, f1, o) => ({s, f0, f1, o}), hin = L => L.map(s => K(s, 0.73, 1, 0)), sp = L => L.map(s => K(s, 0.61, 0.73, 1));
    if (id === 'A300F') { f.klappe = [3.2, 18.8]; f.spoiler = [4.6, 17.6]; f.K = hin([3.2, 8.2, 10.3, 18.8]).concat(sp([4.6, 7.0, 10.9, 13.1, 15.3, 17.6])); f.schienen = [5.6, 11.9, 15.2, 18.1]; f.zaun = [[0.02, 0.02], [1.25, 0.82], [1.98, 0.86], [1.96, 0], [2.02, -0.5], [1.5, -0.52]]; }
    else if (id === 'B777F') { f.klappe = [3.6, 28.6]; f.spoiler = [4.8, 22.6]; f.K = hin([3.6, 10.6, 12.95, 22.8, 28.6]).concat(sp([4.8, 7.6, 10.3, 13.4, 16.4, 19.5, 22.6])); f.schienen = [6.4, 13.8, 17.6, 21.3]; }
    else { f.klappe = [2.5, 16.4]; f.spoiler = [3.4, 13.4]; f.K = hin([2.5, 6.7, 13.6, 16.4]).concat(sp([3.4, 5.4, 7.6, 9.5, 11.4, 13.4])); f.schienen = [4.6, 8.4, 11.6]; f.zaun = [[0.02, 0.02], [0.95, 0.62], [1.62, 0.66], [1.62, 0], [1.66, -0.62], [1.2, -0.64]]; }
    f.hoehe = {B:[sch(H[2], H[0], H[1] - H[0], H[6], 0.10), sch(H[5] - 0.08, H[3] - 0.05, H[4] - H[3], H[6] + 0.06 * (H[5] - H[2]), 0.09), sch(H[5], H[3] + 0.25, H[4] - H[3] - 0.4, H[6] + 0.06 * (H[5] - H[2]), 0.02)]};
    const vk = y => V[0] + (V[2] - V[0]) * (y - V[1]) / (V[4] - V[1]), hk = y => mix(V[5], V[3], (y - V[6]) / (V[4] - V[6])), R = AC.R, vs = (y, x, t) => sch(y, x, hk(y) - x, 0, t);
    f.seite = {B:[vs(R * 0.8, vk(R * 0.8) - 2.6 * m, 0.075), vs(R + 0.02, vk(R) - 1.7 * m, 0.082), vs(R + 0.28 * m, vk(R + 0.28 * m) - 0.55 * m, 0.092), vs(R + 0.85 * m, vk(R + 0.85 * m), 0.10), vs(V[4] - 0.12, vk(V[4] - 0.12), 0.10), sch(V[4], vk(V[4]) + 0.35, hk(V[4]) - vk(V[4]) - 0.45, 0, 0.02)]}; return f;
  }

  /* ---------- Innenausbau. tr ist die Deckkraft im Röntgen Modus, 0 heißt fast voll, kleiner 0 heißt dort unsichtbar ---------- */
  const D = {
    boden:{c:0x5b656d, m:'matte', r:0.66, d:0.4, g:0.05, tr:0.40}, bahn:{c:0x343b41, m:'matte', d:0.3, g:0.04, tr:0.5}, matte:{c:0x79838a, m:'metal', r:0.5, me:0.55, d:0.35, g:0.04, tr:0.5}, rolle:{c:0xaeb6bc, m:'metal', r:0.36, d:0.3, tr:0.85}, kugel:{c:0xd5dadd, m:'metal', r:0.2, me:0.9, d:0.1, tr:0.9},
    schiene:{c:0x929ba2, m:'steel', d:0.4, tr:0.8}, riegel:{c:0xb98f1c, m:'paint', d:0.4, tr:0.8}, gummi:{c:0x1c1f22, m:'rubber', d:0.2, tr:0.8}, kante:{c:0x7f8990, m:'paint', d:0.4, g:0.06, tr:0.4}, loch:{c:0x2b3136, m:'matte', d:0.2, tr:0.4}, unten:{c:0x59626a, m:'matte', d:0.3, g:0.05, tr:0.3},
    wand:{c:0xa7afb5, m:'plastic', r:0.64, d:0.2, g:0.13, tr:0.10}, decke:{c:0xb4bbc0, m:'plastic', r:0.66, d:0.1, g:0.18, tr:-1}, lampe:{c:0xfff6e0, m:'lamp', g:0.9, tr:-1}, kasten:{c:0x2f373e, m:'paint', r:0.6, d:0.3, g:0.06, tr:0.42}, rippe:{c:0x46515a, m:'paint', r:0.6, d:0.3, g:0.06, tr:0.42},
    gurt:{c:0xc3a53a, m:'fabric', d:0.3, g:0.05, tr:0.8}, stoff:{c:0x34506b, m:'fabric', g:0.05, tr:0.5}, schale:{c:0x59646d, m:'plastic', tr:0.5}, fach:{c:0xc3c9cd, m:'plastic', g:0.12, tr:0.12}, geraet:{c:0x23282d, m:'matte', tr:0.6}, schirm:{c:0x4fb3c9, m:'lamp', g:0.5, tr:0.8}, schrank:{c:0x9ba3a9, m:'plastic', g:0.08, tr:0.35}, teppich:{c:0x4a545e, m:'fabric', g:0.05, tr:0.32}
  };
  const quader = (b, w, h, l, x, y, z, s, o) => b.box(w, h, l, x, y, z, s.c, Object.assign({m:s.m, rough:s.r, metal:s.me, dirt:s.d, glow:s.g, b:0, extra:{aT:[s.tr || 0]}}, o));
  // Eine kleine Form an vielen Orten
  function viele(b, f, O, s) { if (!O.length) return; const g = {p:[], n:[], uv:[], i:[]}, m = f.p.length / 3; O.forEach((o, k) => { for (let j = 0; j < m; j++) g.p.push(f.p[j * 3] + o[0], f.p[j * 3 + 1] + o[1], f.p[j * 3 + 2] + o[2]); g.n.push(...f.n); g.uv.push(...f.uv); f.i.forEach(j => g.i.push(j + k * m)); }); rein(b, g, s); }
  const kipp = (f, w) => { const c = Math.cos(w), q = Math.sin(w); [f.p, f.n].forEach(a => { for (let k = 0; k < a.length; k += 3) { const x = a[k], y = a[k + 1]; a[k] = x * c - y * q; a[k + 1] = x * q + y * c; } }); return f; };
  // Halbe Rolle quer zum Rumpf, Oberkante genau auf 0
  const rolle = (r, l, n) => { const f = {p:[], n:[], uv:[], i:[]}; for (let k = 0; k <= n; k++) { const a = PI * (1 - k / n), c = Math.cos(a), q = Math.sin(a), j = k * 2; f.p.push(c * r, q * r - r, -l / 2, c * r, q * r - r, l / 2); f.n.push(c, q, 0, c, q, 0); f.uv.push(k * 0.02, 0, k * 0.02, l); if (k < n) f.i.push(j, j + 1, j + 3, j, j + 3, j + 2); } return f; };
  const kugelForm = () => { const f = {p:[], n:[], uv:[], i:[]}; [[0.034, -0.03, 0.95, 0.3], [0.025, -0.008, 0.6, 0.8]].forEach(([r, y, a, c]) => { for (let k = 0; k < 6; k++) { const w = k / 3 * PI; f.p.push(Math.cos(w) * r, y, Math.sin(w) * r); f.n.push(Math.cos(w) * a, c, Math.sin(w) * a); f.uv.push(0, 0); } }); f.p.push(0, 0, 0); f.n.push(0, 1, 0); f.uv.push(0, 0);
    for (let k = 0; k < 6; k++) { const j = (k + 1) % 6; f.i.push(k, k + 6, j, j, k + 6, j + 6, k + 6, 12, j + 6); } return f; };
  const scheibe = (r, n) => { const f = {p:[], n:[], uv:[], i:[]}; for (let k = 0; k < n; k++) { const w = -k / n * 2 * PI; f.p.push(Math.cos(w) * r, 0, Math.sin(w) * r); f.n.push(0, 1, 0); f.uv.push(0, 0); if (k > 1) f.i.push(0, k - 1, k); } return f; };

  /* Boden mit Rollenbahnen. o: {x0, x1, y Lauffläche, d Dicke, bahnen [z], von, bis, matten [[a, b]], s Oberfläche} */
  function bodenBauen(b, F, o) {
    const y = o.y - 0.03, bz = o.bahnen || [], in_ = x => o.matten.some(q => x > q[0] && x < q[1]), w = (x, h) => Math.max(0.05, F.breite(x, h) - 0.005), s0 = o.s || D.boden;
    const X = schnitte([o.x0, o.x1].concat(o.matten.flat(), bz.length ? [o.von, o.bis] : []), reihe(o.x0, o.x1, Math.ceil((o.x1 - o.x0) / (o.x0 < F.nl ? 0.9 : 3))), 0.2), Zp = bz.flatMap(z => [z - 0.1, z + 0.1]), Z = Zp.map(z => -z).reverse().concat(Zp); Z.unshift(-9); Z.push(9);
    netz(b, X.length - 1, Z.length - 1, (i, j) => { const g = w(X[i], y), z = clamp(Z[j], -g, g); return {p:[X[i], y, z], n:[0, 1, 0], u:X[i], v:z}; }, (i, j) => { const x = (X[i] + X[i + 1]) / 2; return in_(x) ? D.matte : x > o.von && x < o.bis && j % 2 === 1 ? D.bahn : s0; });
    netz(b, X.length - 1, 1, (i, j) => { const g = w(X[i], y - o.d); return {p:[X[i], y - o.d, j ? g : -g], n:[0, -1, 0], u:X[i], v:j}; }, D.unten);
    const n = Math.round((o.x1 - o.x0) / 0.533), Q = []; for (let k = 0; k <= n; k++) { const x = mix(o.x0, o.x1, k / n); Q.push(Math.max(o.x0, x - 0.05), Math.min(o.x1, x + 0.05)); }
    [1, -1].forEach(sd => netz(b, Q.length - 1, 1, (i, j) => ({p:[Q[i], y - (j ? o.d : 0), sd * w(Q[i], y - (j ? o.d : 0))], n:[0, 0, sd], u:Q[i], v:j * o.d}), i => i % 2 ? D.loch : D.kante));
    [[o.x0, -1], [o.x1, 1]].forEach(([x, r]) => netz(b, 1, 1, (i, j) => ({p:[x, y - (j ? o.d : 0), (i ? 1 : -1) * w(x, y - (j ? o.d : 0))], n:[r, 0, 0], u:i, v:j}), D.kante));
    if (!bz.length) return; const zs = bz.flatMap(z => [z, -z]), ort = []; for (let x = o.von + 0.15; x < o.bis - 0.05; x += o.teil || 0.32) if (!o.matten.some(q => x > q[0] - 0.05 && x < q[1] + 0.05)) zs.forEach(z => ort.push([x, o.y, z])); viele(b, rolle(0.028, 0.17, 3), ort, D.rolle);
    let a = o.von; o.matten.concat([[o.bis, o.bis]]).forEach(q => { if (q[0] - a > 0.2) zs.forEach(z => [-0.095, 0.095].forEach(e => quader(b, q[0] - a, 0.024, 0.012, (a + q[0]) / 2, o.y - 0.018, z + e, D.schiene))); a = q[1]; });
    const kug = []; o.matten.forEach(q => { const g = w((q[0] + q[1]) / 2, y) - 0.16, nx = Math.round((q[1] - q[0]) / 0.36), nz = Math.round(2 * g / 0.36); for (let i = 0; i < nx; i++) for (let j = 0; j <= nz; j++) kug.push([mix(q[0], q[1], (i + 0.5) / nx), o.y, mix(-g, g, j / nz)]); });
    viele(b, scheibe(0.062, 6), kug.map(q => [q[0], y + 0.003, q[2]]), D.bahn); viele(b, kugelForm(), kug, D.kugel);
  }
  // Führungsschiene längs mit Riegeln, an einer Tür unterbrochen
  function schiene(b, x0, x1, y, z, h, luecke) { [[x0, luecke ? luecke[0] : x1], luecke ? [luecke[1], x1] : null].forEach(q => { if (!q || q[1] - q[0] < 0.3) return; quader(b, q[1] - q[0], h + 0.03, 0.07, (q[0] + q[1]) / 2, y + (h - 0.03) / 2, z, D.schiene); const O = []; for (let x = q[0] + 0.4; x < q[1] - 0.2; x += 1.6) O.push([x, y + h + 0.012, z]); viele(b, kit.form.box(0.15, 0.025, 0.05, 0), O, D.riegel); }); }
  // Netz oder Wand quer im Rumpf von y0 bis y1
  function querwand(b, F, x, y0, y1, r, s) { const n = 8, g = y => F.breite(x, y); netz(b, n, 1, (i, j) => { const y = mix(y0, y1, i / n); return {p:[x, y, (j ? 1 : -1) * g(y)], n:[r, 0, 0], u:y, v:j * 2 * g(y)}; }, s); }
  function gurtnetz(b, F, x, y0, y1, t) { const g = y => F.breite(x, y) - 0.02, B = g(clamp(0, y0, y1)), n = Math.round(2 * B / t); for (let k = 0; k <= n; k++) { const z = mix(-B, B, k / n) * 0.985; let a = y0, c = y1; while (a < c && g(a) < Math.abs(z)) a += 0.02; while (c > a && g(c) < Math.abs(z)) c -= 0.02; if (c - a > 0.1) quader(b, 0.016, c - a, 0.045, x, (a + c) / 2, z, D.gurt); }
    for (let y = y0 + 0.04; y <= y1; y += t) quader(b, 0.02, 0.045, 2 * g(y), x, y, 0, D.gurt); }

  function decksBauen(AC, F, T) {
    const h = new kit.Batch(), l = new kit.Batch(); h.deck = l.deck = true; const m = F.mass, k = F.nl / 5.4, yH = AC.mainOff, yU = AC.lowOff, tuer = id => T.find(t => t.id === id), fracht = !!AC.cargoMain, breit = F.R > 2.5;
    const d = tuer('main'), bahnen = AC.id === 'A300F' ? [0.32, 1.17, 2.02] : [0.36, 1.27, 2.18], rand = AC.id === 'A300F' ? 2.4 : 2.59, xe = F.ts - 0.1, dick = 0.13, bar = AC.barrier || F.nl + 0.6;
    // Hauptdeck
    if (fracht) {
      bodenBauen(h, F, {x0:1.75 * k, x1:xe, y:yH, d:dick, bahnen, von:bar + 0.2, bis:F.ts - 0.35, matten:[[d.x0 - 0.3, d.x1 + 0.3]]});
      schiene(h, bar + 0.2, F.ts - 0.3, yH, rand, 0.06, [d.x0 - 0.1, d.x1 + 0.1]); schiene(h, bar + 0.2, F.ts - 0.3, yH, -rand, 0.06); quader(h, F.ts - bar - 0.6, 0.026, 0.07, (F.ts + bar) / 2, yH - 0.016, 0, D.schiene);
      const an = [], za = (bahnen[0] + bahnen[1]) / 2; for (let x = bar + 1.1; x < F.ts - 0.8; x += 2.1) if (x < d.x0 - 0.6 || x > d.x1 + 0.6) an.push([x, yH, za], [x, yH, -za]);
      viele(h, kit.form.box(0.42, 0.02, 0.3, 0), an.map(q => [q[0], yH - 0.019, q[2]]), D.bahn); viele(h, rolle(0.05, 0.2, 5), an.flatMap(q => [[q[0] - 0.09, yH, q[2]], [q[0] + 0.09, yH, q[2]]]), D.gummi);
      if (AC.id === 'A300F') { gurtnetz(h, F, bar, yH, F.yc - 0.02, 0.4); quader(h, 0.1, 0.09, 2 * F.breite(bar, yH) - 0.06, bar, yH + 0.02, 0, D.schiene); quader(h, 0.1, 0.09, 2 * F.breite(bar, F.yc - 0.05) - 0.04, bar, F.yc - 0.05, 0, D.schiene); }
      else { querwand(h, F, bar - 0.03, yH, F.yc, -1, D.schrank); querwand(h, F, bar + 0.03, yH, F.yc, 1, D.schrank); [-1.9, -0.95, 0.35, 1.25, 2.1].forEach(z => quader(h, 0.05, F.yc - yH - 0.5, 0.07, bar + 0.05, (F.yc + yH) / 2 - 0.2, z, D.schiene)); [-1, 1].forEach(r => { quader(h, 0.03, 1.85, 0.75, bar + r * 0.045, yH + 0.96, 0.8, D.fach); quader(h, 0.03, 0.24, 0.18, bar + r * 0.055, yH + 1.45, 0.8, D.geraet); quader(h, 0.05, 0.03, 0.12, bar + r * 0.07, yH + 1.0, 1.08, D.gummi); }); }
      const v = D.schrank, xs = 3.45 * k + 0.55; quader(h, 1.0, 1.95, 0.75, xs, yH + 0.95, -1.75 * m, v, {b:0.02}); [0.35, 0.95, 1.55].forEach(y => quader(h, 0.9, 0.5, 0.02, xs, yH + y, -1.75 * m + 0.385, D.fach));
      sitze(h, [[xs + 1.25, yH, -1.5 * m], [xs + 1.25, yH, -0.85 * m]], 0.56);
    } else {
      bodenBauen(h, F, {x0:1.75 * k, x1:xe, y:yH + 0.03, d:dick, von:0, bis:0, matten:[], s:D.teppich}); const O = [], n = Math.floor((F.ts - 3.4 - F.nl - 1.9) / 0.81); for (let i = 0; i < n; i++) [0.98, -0.98].forEach(z => [-0.49, 0, 0.49].forEach(e => O.push([F.nl + 2.3 + i * 0.81, yH, z + e])));
      sitze(h, O, 0.47); [1, -1].forEach(sd => quader(h, n * 0.81, 0.36, 0.44, F.nl + 2.1 + n * 0.405, 1.34, sd * 0.93, D.fach, {b:0.08}));
      [[F.nl + 0.45, -0.95, 0.85], [F.ts - 1.0, 0.95, 1.1], [F.ts - 1.0, -0.95, 1.1]].forEach(([x, z, w]) => quader(h, w, 1.75, 0.95, x, yH + 0.87, z, D.schrank, {b:0.02}));
    }
    // Cockpit
    const xc = 2.75 * k; sitze(h, [[xc, yH, 0.52 * m], [xc, yH, -0.52 * m]], 0.5); quader(h, 0.32 * k, 0.5, 2.0 * m, 1.78 * k, yH + 0.72 * m, 0, D.geraet, {rz:0.3, b:0.03}); quader(h, 0.95 * k, 0.5, 0.34, 2.35 * k, yH + 0.26, 0, D.geraet, {b:0.02}); [-0.68, -0.34, 0, 0.34, 0.68].forEach(z => quader(h, 0.01, 0.2, 0.22, 1.945 * k, yH + 0.72 * m, z * m, D.schirm, {rz:0.3}));
    // Unterdeck
    const f = AC.fwdX, a = AC.aftX, raum = AC.id === 'A300F' ? [[8.5, 18.1, 1], [26.8, 34.85, 1], [34.85, 38.5, 0]] : AC.id === 'B777F' ? [[8.6, 24.2, 1], [33.8, 44.4, 1], [44.4, 48.2, 0]] : [[f - 0.2, f + AC.nF * 1.56 + 0.1, 1], [a - 0.2, a + AC.nA * 1.56 + 0.1, 1], [a + AC.nA * 1.56 + 0.1, a + AC.nA * 1.56 + 2.9, 0]];
    const zr = breit ? 1.645 : 0.87, yD = yH - 0.03 - dick - 0.012;
    raum.forEach(([x0, x1, roll], i) => {
      const t = i ? tuer('laft') : tuer('lfwd'), mt = roll ? [[Math.max(x0 + 0.05, t.x0 - 0.12), Math.min(x1 - 0.05, t.x1 + 0.12)]] : [];
      bodenBauen(l, F, {x0, x1, y:yU, d:0.07, bahnen:roll ? (breit ? [0.4, 1.25] : [0.55]) : null, von:x0 + 0.08, bis:x1 - 0.08, matten:mt}); if (roll) { schiene(l, x0 + 0.05, x1 - 0.05, yU, zr, 0.045); schiene(l, x0 + 0.05, x1 - 0.05, yU, -zr, 0.045, [t.x0 - 0.05, t.x1 + 0.05]); }
      netz(l, Math.ceil((x1 - x0) / 3), 1, (p, j) => { const x = mix(x0, x1, p / Math.ceil((x1 - x0) / 3)), g = F.breite(x, yD) - 0.01; return {p:[x, yD, j ? g : -g], n:[0, -1, 0], u:x, v:j * g}; }, D.decke); for (let x = x0 + 1; x < x1 - 0.4; x += 2.6) quader(l, 0.6, 0.02, 0.1, x, yD - 0.012, breit ? -0.7 : -0.4, D.lampe);
      if (i < 2) querwand(l, F, x0 - 0.02, yU - 0.03, yD, 1, D.wand); if (i !== 1) querwand(l, F, x1 + 0.02, yU - 0.03, yD, -1, D.wand);
      if (i === 1) gurtnetz(l, F, x1 + 0.01, yU, yD, breit ? 0.42 : 0.36);
    });
    // Flügelkasten
    const [w0, w1] = AC.wingBox, nx = Math.round((w1 - w0 - 0.2) / 1.1), X = [w0 + 0.1]; for (let i = 1; i < nx; i++) { const x = mix(w0 + 0.1, w1 - 0.1, i / nx); X.push(x - 0.04, x + 0.04); } X.push(w1 - 0.1); const y0 = yU - 0.22 * m, Y = reihe(y0, yD, 6), g = y => Math.min(F.breite(w0, y) - 0.03, 2.35 * m);
    [1, -1].forEach(sd => netz(l, X.length - 1, 6, (i, j) => ({p:[X[i], Y[j], sd * g(Y[j])], n:norm([0, -(g(Y[Math.min(6, j + 1)]) - g(Y[Math.max(0, j - 1)])), sd * (Y[Math.min(6, j + 1)] - Y[Math.max(0, j - 1)])]), u:X[i], v:Y[j]}), i => i % 2 ? D.rippe : D.kasten)); [[yD, 1], [y0, -1]].forEach(([y, r]) => netz(l, X.length - 1, 1, (i, j) => ({p:[X[i], y, (j ? 1 : -1) * g(y)], n:[0, r, 0], u:X[i], v:j}), i => i % 2 ? D.rippe : D.kasten));
    [[X[0], -1], [X[X.length - 1], 1]].forEach(([x, r]) => netz(l, 6, 1, (i, j) => ({p:[x, Y[i], (j ? 1 : -1) * g(Y[i])], n:[r, 0, 0], u:Y[i], v:j}), D.kasten));
    return {h, l};
  }
  // Einzelne Sitze, Blick nach vorne
  function sitze(b, O, w) { const f = kit.form.box; viele(b, f(0.46, 0.13, w * 0.94, 0.03), O.map(q => [q[0], q[1] + 0.42, q[2]]), D.stoff); viele(b, kipp(f(0.11, 0.66, w * 0.92, 0.03), -0.17), O.map(q => [q[0] + 0.29, q[1] + 0.8, q[2]]), D.stoff); viele(b, f(0.36, 0.34, w * 0.5, 0), O.map(q => [q[0] + 0.02, q[1] + 0.17, q[2]]), D.schale); }
  A.plane3d = {rumpfForm, tuerDaten, rumpfBauen, tuerBlatt, hautMat, glasMat, blechTex, flugwerk, teileBauen, decksBauen};
})(typeof window !== 'undefined' ? window : this);
