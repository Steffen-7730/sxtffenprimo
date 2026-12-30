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
    rumpf:{c:GELB, m:'gloss', r:0.30, d:0.2, g:0.05, t:1}, blech:{c:0xaeb6bd, m:'gloss', r:0.36, d:0.35, t:2}, klappe:{c:0xa2abb3, m:'gloss', r:0.38, d:0.4, t:2}, gelb:{c:GELB, m:'gloss', r:0.30, d:0.18, g:0.05, t:2},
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
  // Röntgen: klares Glas, am Rand dichter, dazu feine Spante. a: [Mitte, Rand, Exponent, Anteil Lackfarbe]. blatt: Rand und Rippen einer Tür werden heller, je weiter sie auf ist
  function glasMat(u, a, key, doppelt, blatt) {
    const m = new THREE.MeshStandardMaterial({color:0xffffff, vertexColors:true, roughness:0.16, metalness:0, transparent:true, depthWrite:false, side:doppelt ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity:1.1});
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u, {uA:{value:a.isVector4 ? a : new THREE.Vector4(...a)}});
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aH; varying vec3 vH; varying vec2 vDuv;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vH = aH; vDuv = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vH; varying vec2 vDuv; uniform vec4 uA; float gLin(float d, float w, float f) { return (1.0 - smoothstep(w, w + f * 1.2, d)) * min(1.0, w * 2.4 / f); }')
        .replace('#include <color_fragment>', 'vec3 gC = mix(vec3(0.20, 0.36, 0.50), vColor, uA.w); float gO = ' + (blatt ? 'vH.x < 0.5 ? clamp((uA.y - 0.6) / 0.35, 0.0, 1.0) : 0.0' : '0.0') + '; gC = mix(gC, vec3(1.0, 0.80, 0.32), gO); diffuseColor.rgb = gC; float gFx = fwidth(vDuv.x) + 1e-5;')
        .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'float gV = 1.0 - abs(dot(normalize(vViewPosition), normal)), gR = pow(gV, uA.z), gK = smoothstep(0.80, 0.97, gV);\n float gL = vH.x > 0.5 && vH.x < 1.5 ? gLin(abs(fract(vDuv.x / 1.066 + 0.5) - 0.5) * 1.066, 0.018, gFx) : 0.0;\n float al = clamp(mix(uA.x, uA.y, gR) + gL * 0.13, 0.0, 1.0);\n outgoingLight = mix(outgoingLight, outgoingLight * 0.6 + vec3(0.62, 0.76, 0.86) * 0.5, gK) + gC * (0.05 + gO * 0.45);\n gl_FragColor = vec4(outgoingLight, max(al, gO * 0.95));'); };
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
    const X = schnitte([0, nl, ts, L].concat(tx), reihe(0, 1, 17).map(k => nl * k * k).concat(reihe(crew.x0, crew.x1, 3), reihe(F.bauch[0], F.bauch[1], Math.ceil((F.bauch[1] - F.bauch[0]) / (0.95 * F.mass))), reihe(nl, ts, Math.ceil((ts - nl) / 4.2)), reihe(ts, L, 15)), 0.14 * F.mass);
    const xi = 0.35, xa = L - 0.5, xc = AC.cockpit[1], XI = schnitte([xi, xc, ts, xa].concat(tx), reihe(0.27, 0.95, 6).map(k => nl * k * k).concat(reihe(nl, ts, Math.ceil((ts - nl) / 9)), reihe(ts, xa, 8)), 0.3);
    const knick = x => { const s = F.sec(x); return Math.asin(clamp((F.yc - s.c) / (s.o - F.dick), 0, 1)); };
    const inP = sd => (x, a) => { const n = F.nor(x, a, sd), p = F.innen(x, a, sd); return {p, n:[-n[0], -n[1], -n[2]], u:x, v:a * F.R}; };
    const art = i => { const x = (XI[i] + XI[i + 1]) / 2; return x < xc || x > ts ? S.roh : S.wand; };
    const innen = sd => { const Z = zeilen(F, T, sd, 0.19, knick), f = inP(sd), loch = imLoch(T, sd, XI);
      netz(b, XI.length - 1, Z.length - 1, (i, j) => f(XI[i], Z[j](XI[i])), (i, j) => loch(i, j) ? null : art(i));
      netz(b, XI.length - 1, 2, (i, j) => { const x = XI[i], a = mix(knick(x), HP, j / 2), p = F.innen(x, a, sd); return {p, n:[0, -1, 0], u:x, v:p[2]}; }, i => art(i) === S.wand ? S.decke : S.roh);
      T.filter(t => t.sd === sd).forEach(t => { zwickel(b, t, f, S.wand, t.wi); rahmen(b, t, F, sd); });
      // Querwände. In der Cockpitwand ist eine Tür frei: vom Rand geht jede Linie nur bis zum Türrahmen
      const tb = 0.44, y0 = AC.mainOff, th = Math.min(1.92, F.yc - y0 - 0.01), ym = y0 + th / 2;
      [[xc, -1, S.wand, 1], [xc + 0.05, 1, S.wand, 1], [ts - 0.08, -1, S.wand]].forEach(([x, r, s, tuer]) => { const W = Z.concat([() => HP]); netz(b, 1, W.length - 1, (i, j) => { const p = F.innen(x, W[j](x), sd), k = tuer ? Math.min(1, tb / Math.max(1e-6, Math.abs(p[2])), th / 2 / Math.max(1e-6, Math.abs(p[1] - ym))) : 0; return {p:i ? p : tuer ? [x, ym + (p[1] - ym) * k, p[2] * k] : [x, F.sec(x).c, 0], n:[r, 0, 0], u:p[1], v:p[2]}; }, s); });
      b.box(0.09, th, 0.05, xc + 0.025, ym, sd * (tb + 0.012), S.rahmen.c, {m:'clean', b:0.008}); b.box(0.09, 0.05, tb, xc + 0.025, y0 + th - 0.02, sd * tb / 2, S.rahmen.c, {m:'clean', b:0});
      for (let x = xc + 1.2; x < ts - 1.4; x += 2.132) b.box(1.25, 0.03, 0.09, x, F.yc - 0.012, sd * F.R * 0.3, S.lampe.c, {m:'lamp', glow:0.9, b:0}); };
    const aussen = sd => { const Z = zeilen(F, T, sd, 0.0982), loch = imLoch(T, sd, X); netz(b, X.length - 1, Z.length - 1, (i, j) => F.punkt(X[i], Z[j](X[i]), sd), (i, j) => loch(i, j) ? null : S.rumpf); T.filter(t => t.sd === sd).forEach(t => { zwickel(b, t, (x, a) => F.punkt(x, a, sd), S.rumpf, t.w); einfassung(b, t); }); cockpit(b, F, sd); };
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
    if (!crew) { const k = Math.max(2, Math.round(W / 0.45)); for (let i = 0; i < k; i++) { const p = t.pt(mix(t.x0 + 0.2, t.x1 - 0.2, i / (k - 1)), H, 0.018).p; if (t.id !== 'bulk') b.cyl(0.021, W / k * 0.62, ...p, 0x9aa2a8, {axis:'x', seg:8, m:'steel', b:0}); const v = t.pt(mix(t.x0 + 0.2, t.x1 - 0.2, i / (k - 1)), 0.07, -d - 0.02).p; b.box(0.07, 0.07, 0.05, ...v, 0x6d757c, {m:'steel', b:0}); } }
    const D = crew ? t.pt(t.xm, H / 2, -d).p : [0, ...t.pt(t.xm, H, t.id === 'bulk' ? -d : 0.018).p.slice(1)], G = b.geometry(); G.translate(-D[0], -D[1], -D[2]); G.computeBoundingSphere(); return {geo:G, dreh:D};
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
    const b = new kit.Batch(), m = F.mass, E = fl.eng, P = {spitze:[]}; let nR = 0;
    const Zf = schnittListe(fl.B, fl.K), Lf = kette([0, 0.004, 0.015, 0.04, 0.09, 0.2, 0.36, 0.52, 0.64, {f:0.73, g:fl.klappe}, 0.86, 1], [0, 0.004, 0.015, 0.045, 0.085, {f:0.14, g:[fl.s0 + 1.2 * m, fl.s1 - 0.5]}, 0.24, 0.36, 0.5, {f:0.61, g:fl.spoiler}, {f:0.73, g:fl.klappe}, 0.86, 1]);
    // Seitenleitwerk in Rumpffarbe und Anbauteile. Rechts kommt zuerst, links zuletzt, damit der Schnitt nur den Bereich kürzt
    const mitte = () => {
    const v = fl.seite, st = [0, 0.005, 0.02, 0.06, 0.15, 0.3, 0.5, {f:0.68, g:[0, v.B[v.B.length - 1].s - 0.25]}, 0.84, 1], sV = v.B[v.B.length - 2].s;
    tragwerk(b, schnittListe(v.B, [{s:sV * 0.62, f0:0.68, f1:1, o:0}, {s:sV - 0.25 * m, f0:0.68, f1:1, o:0}]), kette(st, st), (x, h, y) => [x, y, h], f => f < 0.035 ? S.kante : S.gelb, true);
    anbau(b, F, AC, fl, P); };
    [-1, 1].forEach(sd => {
      if (sd > 0) { mitte(); nR = b.solid.i.length; }
      const ort = (x, y, z) => [x, y, sd * z], Q = tragwerk(b, Zf, Lf, ort, (f, o, s) => f < (o > 0 ? 0.07 : 0.03) && s > fl.s0 + 1 ? S.kante : f > 0.73 && s > fl.klappe[0] && s < fl.klappe[1] ? S.klappe : S.blech);
      const W = Q[0].map(q => q.p); faecher(b, [W[0][0] - fl.B[0].c * 0.5, W[0][1], W[0][2]], W, [0, 0, -sd], S.dunkel);
      P.spitze.push(ort(fl.B[fl.B.length - 1].x + 0.5, fl.B[fl.B.length - 1].y, fl.B[fl.B.length - 1].s));
      const sz = P.spitze[P.spitze.length - 1]; b.ball(0.07, sz[0] - 0.35, sz[1] + 0.03, sz[2] - sd * 0.02, sd < 0 ? 0x0f9d4c : 0xc2202a, {m:'gloss', seg:8, rows:4, sx:2.4, glow:0.1});
      [0.62, 0.76, 0.9].forEach(k => { const z = zwischen(fl.B, mix(fl.s0, fl.s1, k)); b.bar([z.x + z.c - 0.03, z.y, sd * z.s], [z.x + z.c + 0.32, z.y - 0.02, sd * z.s], 0.008, 0x15181b, {m:'matte', rad:4}); });
      if (fl.zaun) { const z = fl.zaun, e = fl.B[fl.B.length - 1]; b.plate(z.map(q => [e.x + q[0], e.y + q[1]]), 0.05, 0, 0, sd * (e.s - 0.02), S.blech.c, {plane:'xy', bevel:0.012, m:'gloss', rough:0.36, extra:{aH:[2, 0, 0]}}); }
      // Verkleidungen der Klappenschienen
      fl.schienen.forEach(s => { const z = zwischen(fl.B, s), l = Math.min(3.4 * m, z.c * 0.62) , x = z.x + z.c * 0.56, k = l / 3.1, y = z.y - z.t * z.c * 0.30; b.lathe([[0, 0], [0.09, 0.12], [0.17, 0.5], [0.21, 1.1], [0.20, 1.8], [0.13, 2.5], [0.05, 2.95], [0, 3.1]].map(q => [q[0] * k * 1.1, q[1] * k]), x, y - 0.07 * k, sd * s, S.blech.c, {axis:'x', seg:10, sx:1.35, rz:-0.05, m:'gloss', rough:0.38, extra:{aH:[2, 0, 0]}}); });
      triebwerk(b, E, sd, m); pylon(b, E, fl, sd);
      // Höhenleitwerk
      const h = fl.hoehe, Zh = schnittListe(h.B, [{s:h.B[0].s + (h.B[1].s - h.B[0].s) * 0.24, f0:0.69, f1:1, o:0}, {s:h.B[1].s - 0.35 * m, f0:0.69, f1:1, o:0}]), er = [h.B[0].s, h.B[1].s - 0.35 * m], st = [0, 0.005, 0.02, 0.06, 0.15, 0.3, 0.5, {f:0.69, g:er}, 0.84, 1];
      const H = tragwerk(b, Zh, kette(st, st), ort, (f, o) => f < 0.05 ? S.kante : f > 0.69 ? S.klappe : S.blech, true); faecher(b, [h.B[0].x + h.B[0].c * 0.5, h.B[0].y, sd * h.B[0].s], H[0].map(q => q.p), [0, 0, -sd], S.dunkel);
    });
    P.spitze.reverse(); return {b, P, nR};
  }

  // Triebwerk als Drehkörper um die x Achse. Maße für Radius 1.32 und Länge 5.8
  function triebwerk(b, E, sd, m) {
    const k = E.r / 1.32, l = E.len / 5.8, ring = (P, s, o) => b.lathe(P.map(q => [q[0] * k, q[1] * l]), 0, 0, 0, s.c, Object.assign({axis:'x', seg:28, m:s.m, rough:s.r, metal:s.me, dirt:s.d, smooth:0.6, extra:{aH:[s.t || 0, 0, 0]}}, o));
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
    wand:{c:0xa7afb5, m:'plastic', r:0.64, d:0.2, g:0.13, tr:0.10}, decke:{c:0xb4bbc0, m:'plastic', r:0.66, d:0.1, g:0.18, tr:-1}, lampe:{c:0xfff6e0, m:'lamp', g:0.9, tr:-1}, kasten:{c:0x414c56, m:'paint', r:0.6, d:0.3, g:0.16, tr:0.42}, rippe:{c:0x5c6973, m:'paint', r:0.6, d:0.3, g:0.16, tr:0.42},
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
    if (!bz.length) return; const zs = bz.flatMap(z => [z, -z]), ort = []; for (let x = o.von + 0.15; x < o.bis - 0.05; x += o.teil || 0.4) if (!o.matten.some(q => x > q[0] - 0.05 && x < q[1] + 0.05)) zs.forEach(z => ort.push([x, o.y, z])); viele(b, rolle(0.028, 0.17, 2), ort, D.rolle);
    let a = o.von; o.matten.concat([[o.bis, o.bis]]).forEach(q => { if (q[0] - a > 0.2) zs.forEach(z => [-0.095, 0.095].forEach(e => quader(b, q[0] - a, 0.024, 0.012, (a + q[0]) / 2, o.y - 0.018, z + e, D.schiene))); a = q[1]; });
    const kug = []; o.matten.forEach(q => { const g = w((q[0] + q[1]) / 2, y) - 0.16, nx = Math.round((q[1] - q[0]) / 0.42), nz = Math.round(2 * g / 0.42); for (let i = 0; i < nx; i++) for (let j = 0; j <= nz; j++) kug.push([mix(q[0], q[1], (i + 0.5) / nx), o.y, mix(-g, g, j / nz)]); });
    viele(b, scheibe(0.062, 6), kug.map(q => [q[0], y + 0.003, q[2]]), D.bahn); viele(b, kugelForm(), kug, D.kugel);
  }
  // Führungsschiene längs mit Riegeln, an einer Tür unterbrochen
  function schiene(b, x0, x1, y, z, h, luecke) { [[x0, luecke ? luecke[0] : x1], luecke ? [luecke[1], x1] : null].forEach(q => { if (!q || q[1] - q[0] < 0.3) return; quader(b, q[1] - q[0], h + 0.03, 0.07, (q[0] + q[1]) / 2, y + (h - 0.03) / 2, z, D.schiene); const O = []; for (let x = q[0] + 0.4; x < q[1] - 0.2; x += 2.4) O.push([x, y + h + 0.012, z]); viele(b, kit.form.box(0.15, 0.025, 0.05, 0), O, D.riegel); }); }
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
      viele(h, kit.form.box(0.42, 0.02, 0.3, 0), an.map(q => [q[0], yH - 0.019, q[2]]), D.bahn); viele(h, rolle(0.05, 0.2, 3), an.flatMap(q => [[q[0] - 0.09, yH, q[2]], [q[0] + 0.09, yH, q[2]]]), D.gummi);
      if (AC.id === 'A300F') { gurtnetz(h, F, bar, yH, F.yc - 0.02, 0.4); quader(h, 0.1, 0.09, 2 * F.breite(bar, yH) - 0.06, bar, yH + 0.02, 0, D.schiene); quader(h, 0.1, 0.09, 2 * F.breite(bar, F.yc - 0.05) - 0.04, bar, F.yc - 0.05, 0, D.schiene); }
      else { querwand(h, F, bar - 0.03, yH, F.yc, -1, D.schrank); querwand(h, F, bar + 0.03, yH, F.yc, 1, D.schrank); [-1.9, -0.95, 0.35, 1.25, 2.1].forEach(z => quader(h, 0.05, F.yc - yH - 0.5, 0.07, bar + 0.05, (F.yc + yH) / 2 - 0.2, z, D.schiene)); [-1, 1].forEach(r => { quader(h, 0.03, 1.85, 0.75, bar + r * 0.045, yH + 0.96, 0.8, D.fach); quader(h, 0.03, 0.24, 0.18, bar + r * 0.055, yH + 1.45, 0.8, D.geraet); quader(h, 0.05, 0.03, 0.12, bar + r * 0.07, yH + 1.0, 1.08, D.gummi); }); }
      const v = D.schrank, xs = Math.max(3.45 * k + 0.55, AC.cockpit[1] + 0.58), xj = Math.min(xs + 1.25, bar - 0.4); quader(h, 1.0, 1.7, 0.75, xs, yH + 0.85, -1.3 * m, v, {b:0.02}); [0.32, 0.85, 1.38].forEach(y => quader(h, 0.9, 0.46, 0.02, xs, yH + y, -1.3 * m + 0.385, D.fach));
      sitze(h, [[xj, yH, -1.5 * m], [xj, yH, -0.85 * m]], 0.56);
    } else {
      bodenBauen(h, F, {x0:1.75 * k, x1:xe, y:yH + 0.03, d:dick, von:0, bis:0, matten:[], s:D.teppich}); const O = [], n = Math.floor((F.ts - 3.4 - F.nl - 1.9) / 0.81); for (let i = 0; i < n; i++) [0.98, -0.98].forEach(z => [-0.49, 0, 0.49].forEach(e => O.push([F.nl + 2.3 + i * 0.81, yH, z + e])));
      sitze(h, O, 0.47); [1, -1].forEach(sd => quader(h, n * 0.81, 0.36, 0.44, F.nl + 2.1 + n * 0.405, 1.34, sd * 0.93, D.fach, {b:0.08}));
      [[F.nl + 0.45, -0.95, 0.85], [F.ts - 1.0, 0.95, 1.1], [F.ts - 1.0, -0.95, 1.1]].forEach(([x, z, w]) => { quader(h, w, 1.28, 0.9, x, yH + 0.64, z, D.schrank, {b:0.02}); quader(h, w, 0.42, 0.44, x, yH + 1.49, Math.sign(z) * 0.70, D.schrank, {b:0.02}); });
    }
    // Cockpit
    const xc = AC.cockpit[0], dx = xc - 2.75 * k, yp = yH + (fracht ? 0.72 : 0.55) * m, bp = Math.min(2 * m, 2 * F.breite(1.55 * k + dx, yp + 0.24)) / 2; if (dx > 0.1) quader(h, dx + 0.1, 0.05, 1.7 * bp, 1.62 * k + dx / 2, yp + 0.20, 0, D.geraet, {b:0.015}); // Blendschutz bis zur Scheibe
    sitze(h, [[xc, yH - 0.05, AC.cockpit[2]], [xc, yH - 0.05, -AC.cockpit[2]]], 0.5); quader(h, 0.32 * k, 0.5, 2 * bp, 1.78 * k + dx, yp, 0, D.geraet, {rz:0.3, b:0.03}); { const v = xc - 0.875 * k, b = xc - 0.36; quader(h, b - v, 0.5, 0.34, (v + b) / 2, yH + 0.26, 0, D.geraet, {b:0.02}); } // Mittelkonsole, endet vor den Sitzen
    [-0.68, -0.34, 0, 0.34, 0.68].forEach(z => quader(h, 0.01, 0.2, 0.25 * bp, 1.945 * k + dx, yp, z * bp, D.schirm, {rz:0.3}));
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

  /* ---------- Fahrwerk. Ausgefahren, Boden bei gy. Reihenfolge im Index: Bug und rechts, dann links ---------- */
  function radForm(seg) { // Flugzeugrad mit Radius 1 und Breite 1, Achse z
    const b = new kit.Batch(), G = [[0.56, -0.36], [0.80, -0.5], [0.94, -0.45], [1, -0.30], [1, -0.14], [0.955, -0.10], [1, -0.06], [1, 0.06], [0.955, 0.10], [1, 0.14], [1, 0.30], [0.94, 0.45], [0.80, 0.5], [0.56, 0.36]];
    b.lathe(G, 0, 0, 0, 0x17191b, {axis:'z', seg, m:'rubber', smooth:0.7});
    b.lathe([[0, -0.35], [0.18, -0.34], [0.21, -0.20], [0.46, -0.22], [0.575, -0.38]], 0, 0, 0, 0xc6ccd1, {axis:'z', seg:12, m:'metal', smooth:0.6}); b.lathe([[0.575, 0.38], [0.46, 0.22], [0.21, 0.20], [0.18, 0.34], [0, 0.35]], 0, 0, 0, 0xc6ccd1, {axis:'z', seg:12, m:'metal', smooth:0.6});
    for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI; [-1, 1].forEach(s => b.lathe(s > 0 ? [[0.06, 0], [0, 0.004]] : [[0, -0.004], [0.06, 0]], Math.cos(a) * 0.33, Math.sin(a) * 0.33, s * 0.217, 0x23282c, {axis:'z', seg:5, m:'matte'})); }
    return b.geometry();
  }
  // Maße je Typ: s Stärke der Beine, ab Abstand der Achsen, sp halbe Spur, b Reifenbreite, rn bn sn dasselbe für den Bug
  const RAD = {A300F:{s:1, ab:1.40, n:2, sp:0.47, b:0.43, rn:0.45, bn:0.30, sn:0.27}, B777F:{s:1.2, ab:1.46, n:3, sp:0.70, b:0.50, rn:0.53, bn:0.36, sn:0.38}, A320:{s:0.74, ab:0, n:1, sp:0.46, b:0.42, rn:0.38, bn:0.24, sn:0.25}};
  function fahrwerkBauen(F, AC, fl, gy) {
    const G = AC.gear, K = RAD[AC.id] || RAD.A320, s = K.s, r = G.wr || 0.62, b = new kit.Batch(), v = new kit.Batch(), raeder = [], weiss = 0xd9dde0, grau = 0xa4acb3, tb = {m:'gloss', rough:0.36, extra:null};
    // Bug, fester Teil
    const xn = G.nose, un = (x, z) => { const q = F.sec(x), k = clamp(z / q.w, 0, 1); return q.c - q.u * Math.sqrt(1 - k * k); }, yb = un(xn, 0), an = gy + K.rn, yk = mix(yb, an, 0.52), zt = 0.40 * s + 0.06, la = 1.5 * s;
    b.cyl(0.125 * s, yb + 0.35 - yk, xn, (yb + 0.35 + yk) / 2, 0, weiss, {m:'gloss', seg:16}); b.cyl(0.16 * s, 0.14 * s, xn, yk + 0.07 * s, 0, grau, {m:'steel', seg:16}); b.bar([xn - 1.15 * s, yb + 0.1, 0.16 * s], [xn - 0.1 * s, mix(yb, yk, 0.7), 0.06 * s], 0.045 * s, weiss, {m:'gloss'}); b.bar([xn - 1.15 * s, yb + 0.1, -0.16 * s], [xn - 0.1 * s, mix(yb, yk, 0.7), -0.06 * s], 0.045 * s, weiss, {m:'gloss'});
    const lampen = [1, -1].map(q => { const p = [xn - 0.19 * s, mix(yb, yk, 0.45), q * 0.17 * s]; b.lathe([[0.03, -0.09], [0.085, -0.03], [0.1, 0.05]].map(e => [e[0] * s, -e[1] * s]).reverse(), ...p, 0x2a2f34, {axis:'x', seg:12, m:'metal'}); b.lathe([[0, -0.052 * s], [0.092 * s, -0.045 * s]], ...p, 0xf4f1e4, {axis:'x', seg:12, m:'gloss', glow:0.25}); return [p[0] - 0.06, p[1], p[2]]; });
    netz(b, 6, 4, (i, j) => { const x = mix(xn - la, xn + 0.28 * s, i / 6), z = mix(-zt, zt, j / 4); return {p:[x, un(x, Math.abs(z)) - 0.008, z], n:[0, -1, 0], u:x, v:z}; }, S.dunkel);
    [1, -1].forEach(q => { const X = reihe(xn - la, xn + 0.24 * s, 4), T = X.map(x => [x, un(x, zt) + 0.02]), t0 = 0.52 * s; b.plate(T.concat([[X[4], T[4][1] - t0 * 0.8], [X[4] - 0.12 * s, T[4][1] - t0], [X[0] + 0.25 * s, T[0][1] - t0 * 0.94], [X[0], T[0][1] - t0 * 0.6]]), 0.035, 0, 0, q * (zt + 0.02), GELB, {plane:'xy', bevel:0.01, m:'gloss', dirt:0.3, rough:0.32}); [0.25, 0.8].forEach(k => b.bar([mix(X[0], X[4], k), T[0][1] - 0.3 * s, q * zt], [mix(X[0], X[4], k) + 0.05, yb + 0.08, q * zt * 0.55], 0.018 * s, grau, {m:'steel', rad:5})); });
    // Bug, lenkbarer Teil, Nullpunkt auf dem Boden unter dem Bein
    const h1 = yk - gy; v.cyl(0.085 * s, h1 - K.rn + 0.1, 0, (h1 + K.rn) / 2, 0, 0xe3e7ea, {m:'chrome', seg:14}); v.cyl(0.15 * s, 0.10 * s, 0, h1 - 0.05 * s, 0, 0x7f878e, {m:'steel', seg:14}); v.cyl(0.055 * s + 0.01, K.sn * 2, 0, K.rn, 0, grau, {axis:'z', m:'steel', seg:12}); v.cyl(0.11 * s, 0.24 * s, 0, K.rn, 0, weiss, {m:'gloss', seg:12});
    const kn = [0.30 * s, (h1 + K.rn) / 2 + 0.03]; [-1, 1].forEach(q => { v.beam([0.09 * s, h1 - 0.08 * s, q * 0.05 * s], [kn[0], kn[1], q * 0.03 * s], 0.035 * s, 0.07 * s, weiss, {m:'gloss', b:0}); v.beam([kn[0], kn[1], q * 0.03 * s], [0.09 * s, K.rn + 0.11 * s, q * 0.05 * s], 0.035 * s, 0.07 * s, weiss, {m:'gloss', b:0}); });
    v.box(0.10 * s, 0.05, 0.12, -0.15 * s, K.rn, 0, ROT, {m:'paint', b:0.005}); [1, -1].forEach(q => raeder.push({x:xn, y:gy + K.rn, z:q * K.sn, r:K.rn, w:K.bn, bug:1}));
    // Hauptfahrwerk
    const haut = (x, z) => { const q = zwischen(fl.B, z), f = clamp((x - q.x) / q.c, 0, 1); return q.y - DICKE(f) * q.t * q.c * 0.8; }; // Unterseite vom Flügel
    let nR = 0; [-1, 1].forEach(sd => {
      if (sd > 0) nR = b.solid.i.length;
      const x = G.main, z = G.z, yT = haut(x, z), wy = gy + r, H = yT - wy, ym = yT - H * 0.56, q = (a, y, c) => [x + a, y, sd * (z + c)], gl = {m:'gloss'}, gb = {m:'gloss', b:0};
      netz(b, 4, 3, (i, j) => { const X = x + mix(-0.72, 0.6, i / 4) * s, Z = z + mix(-0.6, 0.3, j / 3) * s; return {p:[X, haut(X, Z) - 0.008, sd * Z], n:[0, -1, 0], u:X, v:Z}; }, S.dunkel); b.cyl(0.13 * s, 1.0 * s, ...q(0, yT - 0.10 * s, 0), grau, {axis:'x', m:'steel', seg:14});
      b.cyl([0.175 * s, 0.19 * s], yT + 0.05 - ym, ...q(0, (yT + 0.05 + ym) / 2, 0), weiss, {m:'gloss', seg:20}); b.cyl(0.215 * s, 0.15 * s, ...q(0, ym + 0.07 * s, 0), grau, {m:'steel', seg:20}); b.cyl(0.21 * s, 0.10 * s, ...q(0, mix(yT, ym, 0.45), 0), weiss, {m:'gloss', seg:20});
      b.cyl(0.115 * s, ym - wy + 0.05, ...q(0, (ym + wy) / 2, 0), 0xe3e7ea, {m:'chrome', seg:16});
      // Schere, Knickstreben, Zylinder
      const yu = wy + 0.24 * s, km = q(0.52 * s, (ym + yu) / 2, 0); [-1, 1].forEach(e => { b.beam(q(0.15 * s, ym - 0.02, e * 0.10 * s), [km[0], km[1], km[2] + e * 0.05 * s], 0.05 * s, 0.11 * s, weiss, gb); b.beam([km[0], km[1], km[2] + e * 0.05 * s], q(0.12 * s, yu, e * 0.10 * s), 0.05 * s, 0.11 * s, weiss, gb); }); b.cyl(0.05 * s, 0.22 * s, ...km, grau, {axis:'z', m:'steel', seg:8});
      const an_ = (a, c) => q(a, haut(x + a, z + c) + 0.17, c), Kn = q(0, mix(yT, ym, 0.45), -0.2 * s); b.bar(an_(-0.12 * s, -1.55 * s), Kn, 0.07 * s, weiss, gl); b.bar(an_(0.22 * s, -1.25 * s), q(0.05 * s, mix(yT, ym, 0.24), -0.18 * s), 0.05 * s, grau, {m:'steel'}); b.bar(an_(-1.25 * s, -0.1 * s), q(-0.15 * s, mix(yT, ym, 0.45), 0), 0.065 * s, weiss, gl);
      // Achsen und Schwinge
      const ax = Array.from({length:K.n}, (_, i) => (i - (K.n - 1) / 2) * K.ab), lg = (K.n - 1) * K.ab;
      if (K.n > 1) { b.box(lg + 0.34 * s, 0.25 * s, 0.24 * s, ...q(0, wy, 0), weiss, {m:'gloss', b:0.05 * s}); b.cyl(0.17 * s, 0.34 * s, ...q(0, wy + 0.08 * s, 0), grau, {m:'steel', seg:16}); b.bar(q(-0.16 * s, ym + 0.1 * s, 0), q(ax[0] + 0.2, wy + 0.13 * s, 0), 0.045 * s, 0xe3e7ea, {m:'chrome'}); b.bar(q(-0.16 * s, ym + 0.1 * s, 0), q(mix(ax[0], -0.12 * s, 0.45), mix(wy, ym, 0.6), 0), 0.07 * s, grau, {m:'steel'}); }
      else b.cyl(0.16 * s, 0.34 * s, ...q(0, wy, 0), weiss, {m:'gloss', seg:16});
      ax.forEach(a => { b.cyl(0.085 * s, K.sp * 2, ...q(a, wy, 0), grau, {axis:'z', m:'steel', seg:12}); [1, -1].forEach(e => { b.cyl(r * 0.50, K.b * 0.36, ...q(a, wy, e * (K.sp - K.b * 0.42)), 0x4c4844, {axis:'z', m:'metal', seg:12, b:0.02}); raeder.push({x:x + a, y:wy, z:sd * z + e * K.sp, r, w:K.b, links:sd > 0}); }); b.tube([q(-0.17 * s, ym + 0.02, 0.08 * s), q(-0.30 * s, mix(ym, wy, 0.45), 0.12 * s), q(a * 0.6 - 0.05, wy + 0.2 * s, 0.13 * s), q(a, wy + 0.1 * s, K.sp * 0.4)], 0.016, 0x17191b, {m:'rubber', rad:5, seg:10}); });
      // Klappe am Bein, folgt außen dem Flügel
      const tw = 0.62 * s, y1 = haut(x - tw, z + 0.36 * s) - 0.01, y2 = haut(x + tw * 0.9, z + 0.36 * s) - 0.01, yo = Math.min(y1, y2), yn = ym - 0.16 * s; b.plate([[x - tw, y1], [x + tw * 0.9, y2], [x + tw * 0.9, mix(yo, yn, 0.62)], [x + tw * 0.45, yn], [x - tw * 0.55, yn], [x - tw, mix(yo, yn, 0.7)]], 0.05, 0, 0, sd * (z + 0.36 * s), S.blech.c, Object.assign({}, tb, {plane:'xy', bevel:0.015})); [0.25, 0.7].forEach(k => b.bar(q(0, mix(yT, ym, k), 0.1 * s), q(0.02, mix(yT, ym, k), 0.35 * s), 0.035 * s, grau, {m:'steel', rad:6}));
    });
    return {b, v, nR, raeder:raeder.filter(q => !q.links).concat(raeder.filter(q => q.links)), nRad:raeder.filter(q => !q.links).length, xn, lampen};
  }

  // Schaufelrad mit 24 Schaufeln und Nabe, Achse x, Radius r
  function fanForm(r) {
    const b = new kit.Batch(), n = 24, s = {c:0x5c646b, m:'metal', r:0.34, me:0.8, d:0.15};
    for (let k = 0; k < n; k++) { const w = k / n * 2 * PI, c = Math.cos(w), q = Math.sin(w); netz(b, 3, 4, (i, j) => { const h = i / 3, R = r * mix(0.26, 0.985, h), t = mix(0.55, 1.12, h), l = r * mix(0.09, 0.15, h), e = [-1, 0.1, 1, 0.1, -1][j], d = [0, 0.022, 0, -0.012, 0][j] * r, x = -Math.cos(t) * l * e + Math.sin(t) * d - 0.06 * r * h * h, z = Math.sin(t) * l * e + Math.cos(t) * d; return {p:[x, R * c - z * q, R * q + z * c], u:h, v:j}; }, s); }
    const P = [[0, -0.46], [0.07, -0.42], [0.16, -0.30], [0.235, -0.15], [0.28, 0], [0.29, 0.1]].map(p => [p[0] * r, p[1] * r]); b.lathe(P, 0, 0, 0, 0x2a3036, {axis:'x', seg:20, m:'gloss', rough:0.35, smooth:0.5});
    const pr = kurve(P.map(p => [p[1], p[0]])); netz(b, 12, 1, (i, j) => { const x = mix(-0.40, -0.05, i / 12) * r, w = i / 12 * 5.4 + j * mix(0.9, 0.35, i / 12), R = pr(x) + 0.004; return {p:[x, R * Math.cos(w), R * Math.sin(w)], n:norm([-0.7, Math.cos(w), Math.sin(w)]), u:i, v:j}; }, {c:0xf1f3f4, m:'paint', d:0});
    return b.geometry();
  }

  // Lampen als weiche Lichtpunkte in einem Aufruf. L: [{p, c, g Größe, k Kanal 0 Blitz 1 Position 2 Landelicht, d Richtung}]
  function lichtBauen(L) {
    const g = new THREE.BufferGeometry(), a = {position:[], aE:[], aC:[], aD:[]}, ix = []; L.forEach((l, i) => { const c = new THREE.Color(l.c); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(e => { a.position.push(...l.p); a.aE.push(e[0], e[1], l.g, l.k); a.aC.push(c.r, c.g, c.b); a.aD.push(...(l.d || [0, 0, 0])); }); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(a.position, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(a.aE, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(a.aC, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(a.aD, 3)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, uniforms:{uK:{value:new THREE.Vector4(0, 0, 0, 0)}},
      vertexShader:'attribute vec4 aE; attribute vec3 aC, aD; uniform vec4 uK; varying vec2 vE; varying vec3 vC; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 z = normalize(-p.xyz); float k = aE.w < 0.5 ? uK.x : aE.w < 1.5 ? uK.y : uK.z; if (dot(aD, aD) > 0.5) k *= pow(max(0.0, dot(normalize(normalMatrix * aD), z)), 1.6); if (uK.w > 0.5 && position.z > 0.3) k = 0.0; vE = aE.xy; vC = aC * k; p.xyz += z * 0.22; p.xy += aE.xy * aE.z * (0.75 + 0.25 * k) * step(0.001, k); gl_Position = projectionMatrix * p; }',
      fragmentShader:'varying vec2 vE; varying vec3 vC; void main() { float r = length(vE), a = pow(max(0.0, 1.0 - r), 2.4) * 0.75 + smoothstep(0.20, 0.08, r); gl_FragColor = vec4(mix(vC, vec3(max(vC.r, max(vC.g, vC.b))), smoothstep(0.16, 0.03, r) * 0.7) * a, 1.0); }'});
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; return o;
  }

  /* ---------- Zusammenbau ---------- */
  const geoRad = {}; let geoStab = null;
  const tmp = new THREE.Vector3();
  function deckGlas() { return mitFragment(kit.uber({key:'deckx', defs:'attribute float aT; varying float vT;', vert:'vT = aT;', transparent:true}), 'deckx', [['#include <common>', '#include <common>\nvarying float vT;'], ['gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'if (vT < -0.5) discard; gl_FragColor = vec4(outgoingLight, vT > 0.001 ? vT : 0.95);']]); }

  function build(AC) {
    const fl = flugwerk(AC), F = rumpfForm(AC, fl), T = tuerDaten(AC, F), R = AC.R, m = F.mass, gy = -5 - AC.cy, P = {root:new THREE.Group(), id:AC.id}, root = P.root; root.name = 'plane3d';
    const V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d), pax = !AC.cargoMain, yH = AC.mainOff, crew = T.find(t => t.id === 'crew');
    // Fenster, gemalte Türen und Kennung
    const uTu = [], fe = [AC.noseLen + 2.4, F.ts - 1.4, 0.533, yH + 0.82]; uTu.push(V4(crew.xm, (crew.y0 + crew.y1) / 2, -(crew.x1 - crew.x0) / 2, (crew.y1 - crew.y0) / 2));
    if (pax) { uTu.push(V4(F.ts - 0.45, yH + 0.92, 0.405, 0.925)); const i0 = Math.round((AC.wing.le + 2.3 - fe[0]) / fe[2]); (AC.id === 'A320' ? [0, 2] : [1]).forEach(i => uTu.push(V4(fe[0] + (i0 + i) * fe[2], fe[3] - 0.21, 0.255, 0.51))); }
    while (uTu.length < 6) uTu.push(V4(0, 0, 0, 0));
    const txt = kit.textTex([AC.short], {w:256, h:64, bg:null, fg:'#000000', size:58}), kenn = pax ? [F.ts - 2.55, -0.32, 1.3, 0.325] : [F.ts - 4.4 * m, 0.9 * m, 2.4 * m, 0.6 * m];
    const u = {tBlech:{value:blechTex()}, tTxt:{value:txt}, uRot:{value:farbe(ROT)}, uR:{value:R}, uFe:{value:pax ? V4(...fe) : V4(1, 0, 1, 0)}, uTxB:{value:V4(...kenn)}, uTu:{value:uTu}};
    const mH = hautMat(u), gR = glasMat(u, [0.05, 0.62, 2.2, 0.25], 'rumpf'), gT = glasMat(u, [0.34, 0.72, 1.8, 0.55], 'teile'), mD = kit.solidMat(), mX = deckGlas();
    const mesh = (geo, mat, name, ro, zu) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; o.renderOrder = ro || 0; o.name = name; (zu || root).add(o); return o; };
    // Rumpf, Türrahmen, Flügel und Leitwerk
    const ru = rumpfBauen(F, T, AC), rumpf = mesh(ru.b.geometry(), mH, 'rumpf', 0), rb = new kit.Batch(); T.forEach(t => rahmen(rb, t, F, t.sd)); const rahm = mesh(rb.geometry(), mH, 'rahmen', 0);
    const te = teileBauen(F, AC, fl), teile = mesh(te.b.geometry(), mH, 'teile', 0);
    // Decks
    const dk = decksBauen(AC, F, T); P.deckHaupt = new THREE.Group(); P.deckUnten = new THREE.Group(); root.add(P.deckUnten, P.deckHaupt); const dH = mesh(dk.h.geometry(), mD, 'deckHaupt', 0, P.deckHaupt), dU = mesh(dk.l.geometry(), mD, 'deckUnten', 0, P.deckUnten);
    // Fahrwerk
    const fw = fahrwerkBauen(F, AC, fl, gy), beine = mesh(fw.b.geometry(), mD, 'fahrwerk'), lenk = mesh(fw.v.geometry(), mD, 'bugrad'); lenk.position.set(fw.xn, gy, 0);
    const M4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), vP = new THREE.Vector3(), vS = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vD = new THREE.Vector3(), eX = new THREE.Vector3(1, 0, 0), eY = new THREE.Vector3(0, 1, 0), eZ = new THREE.Vector3(0, 0, 1);
    const inst = (geo, n, name) => { const o = kit.weiss(new THREE.InstancedMesh(geo, mD, n)); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.name = name; root.add(o); return o; };
    const nSeg = fw.raeder.length > 10 ? 20 : 26, rad = inst(geoRad[nSeg] || (geoRad[nSeg] = radForm(nSeg)), fw.raeder.length, 'raeder'); let weg = 0, lenkW = 0;
    const raeder = () => { fw.raeder.forEach((w, i) => { q1.setFromAxisAngle(eZ, weg / w.r + i * 0.7); vP.set(w.x, w.y, w.z); if (w.bug) { q2.setFromAxisAngle(eY, lenkW); vP.set(w.x + Math.sin(lenkW) * w.z, w.y, Math.cos(lenkW) * w.z); q1.premultiply(q2); } M4.compose(vP, q1, vS.set(w.r, w.r, w.w)); rad.setMatrixAt(i, M4); }); rad.instanceMatrix.needsUpdate = true; };
    P.rollen = d => { weg = d; raeder(); }; P.bug = w => { lenkW = w; lenk.rotation.y = w; raeder(); }; P.bug(0);
    // Triebwerksschaufeln, zuerst rechts
    const E = fl.eng, fan = inst(fanForm(E.r * 0.80), 2, 'fan'); P.eng = E; P.fan = w => { q1.setFromAxisAngle(eX, w); [-1, 1].forEach((sd, i) => { M4.compose(vP.set(E.x - E.len / 2 + 1.28 * E.len / 5.8, E.y, sd * E.z), q1, vS.set(1, 1, 1)); fan.setMatrixAt(i, M4); }); fan.instanceMatrix.needsUpdate = true; }; P.fan(0);

    // Türen mit Zylindern und Scharnierarmen. Alle Stangen liegen in einem Aufruf
    if (!geoStab) { const b = new kit.Batch(); b.cyl(1, 1, 0, 0, 0, 0xffffff, {seg:6, m:'metal', b:0}); geoStab = b.geometry(); }
    const jeTuer = t => t.id === 'crew' ? 2 : t.id === 'bulk' ? 3 : 7, stab = inst(geoStab, T.reduce((s, t) => s + jeTuer(t), 0), 'stangen'), C1 = farbe(0x8a939a), C2 = farbe(0xe6eaec); let nS = 0, modus = '';
    const stange = (i, a, b, r) => { vD.subVectors(b, a); const l = vD.length() || 1e-6; q1.setFromUnitVectors(eY, vD.divideScalar(l)); M4.compose(vP.addVectors(a, b).multiplyScalar(0.5), q1, vS.set(r, l, r)); stab.setMatrixAt(i, M4); };
    P.tueren = {};
    T.forEach(t => {
      const o = tuerBlatt(t, F), blatt = mesh(o.geo, mH, 'tuer_' + t.id), D = o.dreh, H = t.H, d = t.d, i0 = nS, istCrew = t.id === 'crew', innen = t.id === 'bulk'; let rein = 0, unterDecke = 0; nS += jeTuer(t); for (let i = 0; i < jeTuer(t); i++) stab.setColorAt(i0 + i, !istCrew && i < 4 && i % 2 ? C2 : C1);
      const uG = new THREE.Vector4(0.13, 0.6, 2, 0.45), glas = glasMat(u, uG, 'tuer', false, true), n0 = t.pt(t.xm, istCrew ? H / 2 : H).n, raus = 0.06, hoch = d + 0.035, S3 = []; let auf = t.auf, k = 0, yaw = 0;
      const feld = (x, q, e, lokal) => { const p = t.pt(x, q, e).p; return lokal ? new THREE.Vector3(p[0] - D[0], p[1] - D[1], p[2] - D[2]) : new THREE.Vector3(...p); };
      if (istCrew) { const w = (t.x1 - t.x0) * 1.05, nb = F.nor(t.xm - w, t.w(t.xm - w, H / 2), t.sd), gw = n => Math.atan2(n[0], n[2]); yaw = gw(nb) - gw(n0); t.fahrt = [-w, 0, 0.02]; [0.3, 0.7].forEach(q => S3.push([feld(t.x0 + 0.03, H * q, -0.05), feld(t.xm - 0.1, H * q, -d - 0.03, true), 0.022])); }
      else if (innen) { // Die Bulk Tür geht von Hand nach innen auf und liegt dann flach unter der Decke
        const q = o.geo.attributes.position, b0 = t.pt(t.xm, 0, -d).p, yD = AC.mainOff - 0.172; auf = Math.atan2(D[1] - b0[1], -t.sd * (b0[2] - D[2])); const c = Math.cos(auf), s = Math.sin(auf) * -t.sd; let y1 = -9, y0 = 9; for (let i = 0; i < q.count; i++) { const y = q.getY(i) * c + q.getZ(i) * s; y1 = Math.max(y1, y); y0 = Math.min(y0, y); }
        rein = F.dick + 0.05; unterDecke = Math.max(t.y1 + 0.02 - y0 - D[1], yD - 0.03 - y1 - D[1]); [0.2, 0.8].forEach(k => S3.push([feld(t.x0 + (t.x1 - t.x0) * k, H + 0.12, -F.dick - 0.02), feld(t.x0 + (t.x1 - t.x0) * k, H * 0.72, -d - 0.05, true), 0.016])); }
      else { // Öffnungswinkel so weit, dass über der Schwelle die ganze Türhöhe frei bleibt
        const p = o.geo.attributes.position, zu = w => { const c = Math.cos(w), s = Math.sin(w) * t.sd; let y = 9; for (let i = 0; i < p.count; i++) y = Math.min(y, p.getY(i) * c + p.getZ(i) * s); return y + D[1] + hoch + n0[1] * raus; }; while (auf < 2.6 && zu(auf) < t.y1 + 0.005) auf += 0.02;
        const W = t.x1 - t.x0, xs = [t.x0 + 0.035, t.x1 - 0.035]; xs.forEach(x => S3.push([feld(x, H * 0.3, -d - 0.10), feld(x, H * 0.75, -d - 0.04, true), 0.03 * m + 0.008])); [0.12, 0.5, 0.88].forEach(q => S3.push([feld(t.x0 + W * q, H + 0.05, 0.012), feld(t.x0 + W * q, H - 0.07, 0.012, true), 0.02])); S3.slice(0, 2).forEach(s => { s[3] = s[0].distanceTo(vB.copy(s[1]).add(vA.set(...D))) * 0.95; }); }
      const stelle = () => { const an = !(modus === 'schnitt' && t.sd > 0), of = sm(0, 0.5, k); blatt.visible = an; uG.set(mix(0.13, 0.40, of), mix(0.6, 0.95, of), mix(2, 1.5, of), mix(0.45, 0.85, of)); // offen ist das Blatt im Röntgen dichter
        if (istCrew) { const a = sm(0, 0.45, k), c = sm(0.25, 1, k), e = 0.30 * a; blatt.position.set(D[0] + n0[0] * e + t.fahrt[0] * c, D[1], D[2] + n0[2] * e + t.fahrt[2] * c); blatt.rotation.y = yaw * c; }
        else if (innen) { const a = -rein * sm(0, 0.3, k); blatt.position.set(D[0], D[1] + n0[1] * a + unterDecke * sm(0.3, 1, k), D[2] + n0[2] * a); blatt.rotation.x = t.sd * auf * sm(0.12, 1, k); }
        else { const a = raus * sm(0, 0.12, k); blatt.position.set(D[0], D[1] + n0[1] * a + hoch * sm(0.08, 0.8, k), D[2] + n0[2] * a); blatt.rotation.x = -t.sd * auf * k; }
        blatt.updateMatrix(); S3.forEach((s, j) => { vB.copy(s[1]).applyMatrix4(blatt.matrix); vA.copy(s[0]); const r = an ? s[2] : 0;
          if (s[3]) { const l = vA.distanceTo(vB); stange(i0 + j * 2, vA, tmp.copy(vA).lerp(vB, s[3] / l), r); stange(i0 + j * 2 + 1, tmp.copy(vA).lerp(vB, 0.15), vB, r * 0.55); } else stange(i0 + (istCrew || innen ? j : j + 2), vA, vB, innen && k < 0.02 ? 0 : r); }); stab.instanceMatrix.needsUpdate = true; };
      const ya = t.pt(t.xm, 0).p, yo = t.pt(t.xm, H).p, tuer = {x0:t.x0, x1:t.x1, y0:t.y0, y1:t.y1, seite:t.sd, winkel:auf, schwelle:[t.xm, t.y0, ya[2]], schild:[t.xm, t.y1 + 0.55 * m, yo[2] + t.sd * 0.35], blatt, glas, k:0, set(v) { k = clamp(v, 0, 1); tuer.k = k; stelle(); }, stelle}; P.tueren[t.id] = tuer; });
    const cs = P.tueren.crew.schwelle; P.crewSchwelle = cs.slice();

    // Lampen
    P.blitzPos = te.P.blitz.map(q => q.slice()); const sp = te.P.spitze, fw0 = zwischen(fl.B, fl.s0 + 1.1 * m), li = lichtBauen([{p:P.blitzPos[0], c:0xff2418, g:1.5, k:0}, {p:P.blitzPos[1], c:0xff2418, g:1.5, k:0}, {p:[sp[0][0] - 0.4, sp[0][1] + 0.04, sp[0][2]], c:0xff2a20, g:0.55, k:1}, {p:[sp[1][0] - 0.4, sp[1][1] + 0.04, sp[1][2]], c:0x25ff70, g:0.55, k:1}, {p:te.P.heck, c:0xffffff, g:0.5, k:1}]
      .concat([1, -1].map(q => ({p:[fw0.x - 0.05, fw0.y, q * fw0.s], c:0xfff2d6, g:1.3, k:2, d:[-1, 0, 0]})), fw.lampen.map(p => ({p, c:0xfff2d6, g:0.9, k:2, d:[-1, 0, 0]})))); li.name = 'licht'; root.add(li); const uK = li.material.uniforms.uK.value;
    const zeigeLicht = () => { li.visible = modus !== 'aus' && uK.x + uK.y + uK.z > 0.001; };
    P.licht = o => { o = o || {}; uK.x = clamp(+o.blitz || 0, 0, 1); uK.y = clamp(+o.nav || 0, 0, 1); uK.z = clamp(+o.lande || 0, 0, 1); zeigeLicht(); };

    // Darstellung
    const teil = (o, a, c) => o.geometry.setDrawRange(a, c - a), nT = te.b.solid.i.length;
    P.setMode = n => { if (!/^(roentgen|lack|schnitt|aus)$/.test(n)) n = 'lack'; modus = P.modus = n; const x = n === 'roentgen', sn = n === 'schnitt', aus = n === 'aus', M = ru.M;
      rumpf.visible = teile.visible = fan.visible = beine.visible = lenk.visible = rad.visible = !aus; rahm.visible = aus || x; rahm.castShadow = !x;
      rumpf.material = x ? gR : mH; rumpf.renderOrder = x ? 5 : 0; rumpf.castShadow = !x; if (x) teil(rumpf, M[2], M[4]); else if (sn) teil(rumpf, 0, M[3]); else teil(rumpf, M[1], M[5]);
      teile.material = x ? gT : mH; teile.renderOrder = x ? 3 : 0; teile.castShadow = !x; teil(teile, 0, sn ? te.nR : nT); teil(beine, 0, sn ? fw.nR : fw.b.solid.i.length); rad.count = sn ? fw.nRad : fw.raeder.length; fan.count = sn ? 1 : 2; fan.castShadow = !x;
      [[dU, 1], [dH, 2]].forEach(([o, r]) => { o.material = x ? mX : mD; o.renderOrder = x ? r : 0; o.castShadow = !x; }); T.forEach(t => { const q = P.tueren[t.id]; q.blatt.material = x ? q.glas : mH; q.blatt.renderOrder = x ? 4 : 0; q.blatt.castShadow = !x; q.stelle(); }); stab.castShadow = !x; uK.w = sn ? 1 : 0; zeigeLicht(); };
    // Halbe Breite der Außenhaut in Höhe y. Ohne x gilt der gerade Teil des Rumpfs
    P.masse = {R, gy, L:AC.L, aussenZ:(y, x) => { const v = x == null ? (F.nl + F.ts) / 2 : clamp(x, 0.01, F.L - 0.01), s = F.sec(v), d = y - s.c, k = d / (d > 0 ? s.o : s.u); return Math.abs(k) >= 1 ? 0 : s.w * Math.sqrt(1 - k * k); }, innenZ:(y, x) => F.breite(x == null ? (F.nl + F.ts) / 2 : x, y)};
    P.setMode('lack'); return P;
  }
  A.plane3d = {build, rumpfForm, tuerDaten, rumpfBauen, tuerBlatt, hautMat, glasMat, blechTex, flugwerk, teileBauen, decksBauen};
})(typeof window !== 'undefined' ? window : this);
